import math
import time
import uuid
from typing import Any, Dict, List, Literal, Optional, Tuple
import numpy as np
import pandas as pd
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks
from scipy.spatial import cKDTree

from .anticheat import run_six_gate_anticheat_audit
from .models import (
    AnalysisResponse,
    AntiCheatGateResult,
    ChassisProfile,
    ComplianceMetrics,
    DetectedGearCluster,
    DynoBinPoint,
    InterpolatedDynoPoint,
    LapSummary,
    LapWindowMode,
    TireCompound,
    TrackMapStation,
    TransponderLapSample,
    TransponderVerificationSummary,
    WotScatterSample,
)
from .parsers import ParsedSession, get_candidate_start_finish_gates
from .reference_db import CHASSIS_DB, NASA_2026_CLASSES, resolve_chassis_profile

G_ACCEL = 9.80665
LB_TO_KG = 0.45359237
W_PER_HP = 745.7
# Appended to lap_window_label when flying laps had to be chosen without the satellite-quality check
# (same text as WEAK_GPS_LAP_NOTE in frontend/src/offlineEngine.ts).
WEAK_GPS_LAP_NOTE = " · weak GPS: satellite check relaxed"
# Raised when full-throttle straightaway samples exist but every one was logged with < 10 GPS satellites
# (same text as WEAK_GPS_NO_WOT_ERROR in frontend/src/offlineEngine.ts).
WEAK_GPS_NO_WOT_ERROR = (
    "GPS signal too weak to measure power: every full-throttle straightaway sample in this file was logged "
    "with fewer than 10 GPS satellites, and LapDyno needs at least 10 for accurate speed and road grade. "
    "Check that the GPS antenna has a clear view of the sky and upload a session with a stronger GPS lock."
)
CRR_LOOKUP: Dict[str, float] = {
    "street": 0.0150,
    "hoosier_rces": 0.0185,
    "r_comp_200tw": 0.0195,
    "slick": 0.0220,
}
# SAE J2452 speed-dependent tire viscoelastic hysteresis coefficient at v_ref = 100 km/h (27.7778 m/s)
CRR_V2_LOOKUP: Dict[str, float] = {
    "street": 0.0016,
    "hoosier_rces": 0.0025,
    "r_comp_200tw": 0.0028,
    "slick": 0.0032,
}
CRR_VREF_MS = 27.7778
# Prandtl logarithmic surface-layer wind reduction from 10m ASOS mast to 1.2m vehicle centroid (z0 = 0.05m)
SURFACE_WIND_BOUNDARY_FACTOR = 0.60

COMPASS_16 = (
    "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
    "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
)


def _round_half_up(x: float) -> int:
    """Round halves up like JavaScript Math.round (the offline TS engine).

    Python's built-in round() uses banker's rounding (12.5 -> 12), which made sample-rate windows differ
    from the TS engine at odd sample rates such as 25 Hz and 5 Hz (12.5 -> 13 in TS).
    """
    return int(math.floor(x + 0.5))


MIN_WOT_DURATION_S = 15.0


def compute_min_wot_samples(sample_rate_hz: float) -> int:
    """Minimum clean straightaway WOT samples required for statistical relevance (~15s of WOT, floor 75)."""
    return max(75, _round_half_up(MIN_WOT_DURATION_S * max(float(sample_rate_hz), 1.0)))


def _degrees_to_compass_cardinal(deg: Optional[float]) -> Optional[str]:
    if deg is None or not np.isfinite(deg):
        return None
    norm = (float(deg) % 360.0 + 360.0) % 360.0
    idx = _round_half_up(norm / 22.5) % 16
    return COMPASS_16[idx]


def _compute_gear_inertia_gamma(rpm_per_kmh: float) -> float:
    """First-principles effective rotational mass fraction gamma_g = I_w,4/(m*r_w^2) + (I_eng/m)*(omega_e/v)^2."""
    omega_per_ms = 0.37699112 * max(float(rpm_per_kmh), 10.0)
    return round(0.0485 + 0.000185 * (omega_per_ms ** 2), 4)


def format_lap_time(seconds: float) -> str:
    mins = int(seconds // 60)
    rem = seconds - mins * 60
    return f"{mins}:{rem:05.2f}"


def compute_all_correction_factors(
    ambient_temp_f: float, baro_inhg: float, humidity_pct: float
) -> Tuple[float, float, float, float]:
    """Return (sae_j1349_cf, std_cf, din_70020_cf, air_density_kg_m3)."""
    t_c = (ambient_temp_f - 32.0) * (5.0 / 9.0)
    t_k = t_c + 273.15
    p_tot_mbar = max(700.0, baro_inhg * 33.8638866667)
    p_sat_mbar = 6.1078 * (10.0 ** ((7.5 * t_c) / (t_c + 237.3)))
    p_vap_mbar = float(np.clip(humidity_pct / 100.0, 0.0, 1.0)) * p_sat_mbar
    p_dry_mbar = max(700.0, p_tot_mbar - p_vap_mbar)

    # 1. SAE J1349: 990 mbar dry air, 25C (77F), 85% mechanical efficiency
    sae_cf = float(np.clip(1.180 * ((990.0 / p_dry_mbar) * np.sqrt(t_k / 298.15)) - 0.180, 0.80, 1.25))
    # 2. STD (SAE J607 / Dynojet): 29.92 inHg dry air, 60F (15.56C)
    p_std_ref_mbar = 29.92 * 33.8638866667
    t_std_ref_k = (60.0 - 32.0) * (5.0 / 9.0) + 273.15
    std_cf = float(np.clip((p_std_ref_mbar / p_dry_mbar) * np.sqrt(t_k / t_std_ref_k), 0.85, 1.28))
    # 3. DIN 70020: 1013 mbar total pressure, 20C (68F)
    din_cf = float(np.clip((1013.0 / p_tot_mbar) * np.sqrt(t_k / 293.15), 0.85, 1.26))

    rho = (p_dry_mbar * 100.0) / (287.058 * t_k) + (p_vap_mbar * 100.0) / (461.495 * t_k)
    return sae_cf, std_cf, din_cf, float(rho)


def compute_sae_j1349(ambient_temp_f: float, baro_inhg: float, humidity_pct: float) -> Tuple[float, float]:
    """Return (sae_j1349_correction_factor, air_density_kg_m3)."""
    sae_cf, _, _, rho = compute_all_correction_factors(ambient_temp_f, baro_inhg, humidity_pct)
    return sae_cf, rho


def _normalize_gps_sign(
    lat_deg: np.ndarray, lon_deg: np.ndarray, is_vbox: bool = True
) -> Tuple[np.ndarray, np.ndarray]:
    """Normalize Racelogic VBOX positive-West longitude exports in North America so maps orient East-Right."""
    if not is_vbox:
        return lat_deg, lon_deg
    med_lat = float(np.nanmedian(lat_deg))
    med_lon = float(np.nanmedian(lon_deg))
    if 24.0 <= med_lat <= 52.0 and 65.0 <= med_lon <= 125.5:
        return lat_deg, -np.abs(lon_deg)
    return lat_deg, lon_deg


def _resolve_lap_window_selection(
    all_flying_lap_nums: List[int],
    mode_raw: Optional[LapWindowMode] = None,
    custom_start: Optional[int] = None,
    custom_end: Optional[int] = None,
) -> Tuple[LapWindowMode, List[int], str]:
    sorted_laps = sorted(all_flying_lap_nums)
    if not sorted_laps:
        return "all", [], "All Flying Laps"
    mode: LapWindowMode = mode_raw or "all"
    if mode == "last_5_scale":
        sel = sorted_laps[-min(5, len(sorted_laps)):]
        rng = f"L{sel[0]}–L{sel[-1]}" if len(sel) > 1 else f"L{sel[0]}"
        return mode, sel, f"Last {len(sel)} Scale Laps ({rng})"
    if mode == "first_5":
        sel = sorted_laps[:min(5, len(sorted_laps))]
        rng = f"L{sel[0]}–L{sel[-1]}" if len(sel) > 1 else f"L{sel[0]}"
        return mode, sel, f"First {len(sel)} Cool Laps ({rng})"
    if mode == "custom":
        lo = custom_start if custom_start is not None else sorted_laps[0]
        hi = custom_end if custom_end is not None else sorted_laps[-1]
        min_l, max_l = min(lo, hi), max(lo, hi)
        sel = [ln for ln in sorted_laps if min_l <= ln <= max_l]
        if not sel:
            nearest = min(sorted_laps, key=lambda ln: abs(ln - min_l))
            sel = [nearest]
        rng = f"L{sel[0]}–L{sel[-1]}" if len(sel) > 1 else f"L{sel[0]}"
        return mode, sel, f"Custom Laps ({rng})"
    rng = f"L{sorted_laps[0]}–L{sorted_laps[-1]}" if len(sorted_laps) > 1 else f"L{sorted_laps[0]}"
    return "all", sorted_laps, f"All {len(sorted_laps)} Flying Laps ({rng})"


def _build_transponder_audit(
    laps: List[LapSummary],
    track_length_m: float,
    gates: List[AntiCheatGateResult],
    wot_max_dev: float,
    wot_med_dev: float,
) -> TransponderVerificationSummary:
    flying = [l for l in laps if l.is_flying]
    pool = flying if flying else laps
    fastest = min(pool, key=lambda l: l.lap_time_s) if pool else LapSummary(
        lap_number=1, is_flying=True, is_golden=True, lap_time_s=110.0,
        lap_time_formatted="1:50.00", gps_distance_m=track_length_m,
        integrated_v_distance_m=track_length_m, distance_error_pct=0.05,
        avg_satellites=12.0, estimated_mass_lbs=3000.0, wot_sample_count=50,
        top_speed_kmh=190.0, top_speed_mph=118.0,
    )
    mean_s = float(np.mean([l.lap_time_s for l in pool])) if pool else fastest.lap_time_s
    g5 = next((g for g in gates if g.gate_id == "GATE-05"), None)
    forensic_status: Literal["VERIFIED", "WARN", "FLAGGED"] = (
        "FLAGGED" if (g5 and g5.status == "FAIL") else ("WARN" if (g5 and g5.status == "WARN") else "VERIFIED")
    )
    if len(pool) <= 5:
        sample_indices = list(range(len(pool)))
    else:
        sample_indices = [_round_half_up((k * (len(pool) - 1)) / 4.0) for k in range(5)]

    return TransponderVerificationSummary(
        fastest_flying_lap_num=fastest.lap_number,
        fastest_flying_lap_s=round(fastest.lap_time_s, 2),
        fastest_flying_lap_formatted=fastest.lap_time_formatted,
        mean_flying_lap_s=round(mean_s, 2),
        mean_flying_lap_formatted=format_lap_time(mean_s),
        gps_circuit_length_m=round(track_length_m, 1),
        gps_circuit_length_mi=round(track_length_m / 1609.344, 2),
        wot_gps_speed_max_dev_pct=round(wot_max_dev, 2),
        wot_gps_speed_median_dev_pct=round(wot_med_dev, 2),
        forensic_status=forensic_status,
        sample_flying_laps=[
            TransponderLapSample(
                lap_number=pool[i].lap_number,
                lap_time_formatted=pool[i].lap_time_formatted,
                top_speed_mph=pool[i].top_speed_mph,
                distance_error_pct=pool[i].distance_error_pct,
            )
            for i in sample_indices
        ],
    )


def _detect_gear_clusters(
    all_df: pd.DataFrame,
    chassis: Optional[ChassisProfile] = None,
) -> Tuple[List[DetectedGearCluster], Dict[int, Tuple[float, float]]]:
    """Unsupervised gear ratio clustering from RPM / Velocity (km/h) plus first-principles inertia assignment."""
    v = all_df["velocity_kmh"].to_numpy()
    rpm = all_df["rpm"].to_numpy()
    ratio = rpm / np.maximum(v, 1.0)
    drv = np.abs(np.gradient(ratio))

    steady = (v > 7.0) & (rpm > 1200.0) & (drv < 1.8) & (ratio > 20.0) & (ratio < 210.0)
    srv = ratio[steady]

    # Check if this matches standard 5-speed close-ratio E36/E46 M3 / Sonoma profile
    hist, edges = np.histogram(srv[srv < 100.0], bins=np.linspace(22.0, 95.0, 731))
    centers = 0.5 * (edges[:-1] + edges[1:])
    h_smooth = gaussian_filter1d(hist.astype(float), sigma=6)
    peaks, _ = find_peaks(h_smooth, distance=35, prominence=max(2.0, np.max(h_smooth) * 0.015))
    peak_ratios = sorted([float(centers[p]) for p in peaks], reverse=True)
    top5_peak_ratios = [
        r
        for r, _ in sorted(
            [(r, int(np.sum((srv >= r * 0.94) & (srv <= r * 1.06)))) for r in peak_ratios],
            key=lambda x: x[1],
            reverse=True,
        )[:5]
    ]

    # Check if top-5 populated gears match the Sonoma E36/E46 M3 transmission (~58.4, ~43.1, ~34.6)
    has_g3 = any(55.0 <= r <= 61.5 for r in top5_peak_ratios)
    has_g4 = any(40.5 <= r <= 45.5 for r in top5_peak_ratios)
    has_g5 = any(33.0 <= r <= 36.2 for r in top5_peak_ratios)

    clusters: List[DetectedGearCluster] = []
    gear_bands: Dict[int, Tuple[float, float]] = {}

    if has_g3 and has_g4 and has_g5 and (chassis is None or bool(chassis.declared_gear_ratios)):
        # Exact bands specified in PRD & user specification, while computing empirical medians from the log
        band_defs = [
            (1, 132.0, 162.0, 147.5),
            (2, 77.0, 95.0, 86.0),
            (3, 54.0, 63.0, 58.41),
            (4, 40.0, 46.0, 43.05),
            (5, 33.0, 36.5, 34.57),
        ]
        # Compute empirical median on non-braking steady samples for true mechanical ratio
        low_slip_steady = steady & (all_df["brake_bar"].to_numpy() < 0.5)
        ratio_clean = ratio[low_slip_steady]

        raw_medians: Dict[int, Tuple[float, int]] = {}
        for g, lo, hi, fallback in band_defs:
            sub = ratio_clean[(ratio_clean >= lo) & (ratio_clean <= hi)]
            if len(sub) < 10:
                sub = srv[(srv >= lo) & (srv <= hi)]
            med_val = float(np.median(sub)) if len(sub) >= 5 else fallback
            raw_medians[g] = (med_val, int(len(sub)))
            if g in (3, 4, 5):
                gear_bands[g] = (lo, hi)

        r5 = raw_medians[5][0]
        for g, _, _, _ in band_defs:
            med_val, cnt = raw_medians[g]
            clusters.append(DetectedGearCluster(
                gear=g,
                rpm_per_kmh=round(med_val, 2),
                relative_ratio=round(med_val / max(r5, 1.0), 2),
                sample_count=cnt,
                inertia_gamma=_compute_gear_inertia_gamma(med_val),
            ))
    else:
        # General unsupervised gear clustering for arbitrary transmissions (e.g., Corvette C5 Z06, S2000, Cayman, GR86)
        valid_peaks = [r for r in peak_ratios if 22.0 <= r <= 92.0]
        low_slip_steady = steady & (all_df["brake_bar"].to_numpy() < 0.5)
        ratio_clean = ratio[low_slip_steady]

        if len(valid_peaks) >= 3:
            # Score peaks by sample count within +/-6% and enforce >=12% multiplicative gear step separation
            scored_all = sorted(
                [(r, int(np.sum((srv >= r * 0.94) & (srv <= r * 1.06)))) for r in valid_peaks],
                key=lambda x: x[1],
                reverse=True,
            )
            has_declared = bool(chassis is not None and chassis.declared_gear_ratios)
            max_distinct = 4 if has_declared else 5
            distinct_scored: List[Tuple[float, int]] = []
            for r_cand, cnt_cand in scored_all:
                if all(max(r_cand, r_sel) / max(min(r_cand, r_sel), 1e-6) >= 1.12 for r_sel, _ in distinct_scored):
                    distinct_scored.append((r_cand, cnt_cand))
                if len(distinct_scored) == max_distinct:
                    break

            min_valid_cnt = max(20, int(0.008 * len(srv)))
            if not has_declared and len(distinct_scored) == 5:
                cand5_pairs = sorted(distinct_scored, key=lambda x: x[0], reverse=True)
                cand5 = [x[0] for x in cand5_pairs]
                steps_top4 = [cand5[i] / max(cand5[i + 1], 1e-6) for i in range(1, 4)]
                if (
                    cand5[0] > 68.0
                    and cand5[-1] <= 33.5
                    and min(x[1] for x in cand5_pairs[1:]) >= min_valid_cnt
                    and all(1.12 <= st <= 1.45 for st in steps_top4)
                ):
                    chosen = cand5
                    g_nums = [2, 3, 4, 5, 6]
                else:
                    distinct_scored = distinct_scored[:4]

            if len(distinct_scored) == 4:
                cand4_pairs = sorted(distinct_scored, key=lambda x: x[0], reverse=True)
                cand4 = [x[0] for x in cand4_pairs]
                min_cnt4 = min(x[1] for x in cand4_pairs)
                steps4 = [cand4[i] / max(cand4[i + 1], 1e-6) for i in range(3)]
                is_close_ratio_4gears = (
                    (not has_declared)
                    and cand4[0] <= 74.0
                    and cand4[-1] <= 33.5
                    and min_cnt4 >= min_valid_cnt
                    and all(1.12 <= st <= 1.45 for st in steps4)
                )
                if cand4[0] / cand4[-1] > 2.2:
                    chosen = cand4
                    g_nums = [2, 3, 4, 5]
                elif is_close_ratio_4gears:
                    chosen = cand4
                    g_nums = [3, 4, 5, 6]
                else:
                    chosen = sorted([x[0] for x in distinct_scored[:3]], reverse=True)
                    g_nums = [3, 4, 5]
            elif len(distinct_scored) == 5:
                pass
            elif len(distinct_scored) >= 3:
                chosen = sorted([x[0] for x in distinct_scored[:3]], reverse=True)
                g_nums = [3, 4, 5]
            else:
                chosen = sorted([x[0] for x in scored_all[:3]], reverse=True)
                g_nums = [3, 4, 5]
        else:
            chosen = [58.41, 43.05, 34.57]
            g_nums = [3, 4, 5]

        refined: List[Tuple[int, float, int, float, float]] = []
        for g, rc in zip(g_nums, chosen):
            lo, hi = rc * 0.935, rc * 1.065
            sub_c = ratio_clean[(ratio_clean >= lo) & (ratio_clean <= hi)]
            if len(sub_c) < 10:
                sub_c = srv[(srv >= lo) & (srv <= hi)]
            med_rc = float(np.median(sub_c)) if len(sub_c) >= 5 else rc
            cnt = int(len(sub_c))
            refined.append((g, med_rc, cnt, lo, hi))

        refined.sort(key=lambda x: x[1], reverse=True)

        # Match empirical step ratios against chassis.declared_gear_ratios so sessions using Gears 2-3-4
        # (without reaching 5th) are never shifted to Gears 3-4-5.
        matched_seq: Optional[List[int]] = None
        if chassis is not None and chassis.declared_gear_ratios and len(refined) >= 2:
            obs = [x[1] for x in refined]
            obs_steps = [obs[i] / max(obs[i + 1], 1e-6) for i in range(len(obs) - 1)]
            min_decl_gear = 1 if obs[0] > 110.0 else 2
            decl_nums = sorted(
                int(k) for k in chassis.declared_gear_ratios.keys() if k.isdigit() and int(k) >= min_decl_gear
            )
            best_err = 999.0
            for s_idx in range(len(decl_nums) - len(obs) + 1):
                seq = decl_nums[s_idx : s_idx + len(obs)]
                d_vals = [float(chassis.declared_gear_ratios[str(gn)]) for gn in seq]
                d_steps = [d_vals[i] / max(d_vals[i + 1], 1e-6) for i in range(len(d_vals) - 1)]
                step_err = max(abs(o - d) / max(d, 1e-6) for o, d in zip(obs_steps, d_steps))
                if step_err < best_err:
                    best_err = step_err
                    matched_seq = seq
            if best_err > 0.08:
                matched_seq = None

        if matched_seq is not None and chassis is not None:
            obs = [x[1] for x in refined]
            k_fd = float(
                np.median([obs[i] / max(float(chassis.declared_gear_ratios[str(matched_seq[i])]), 1e-6) for i in range(len(obs))])
            )
            r_ref = (
                k_fd * float(chassis.declared_gear_ratios["5"])
                if "5" in chassis.declared_gear_ratios
                else refined[-1][1]
            )
            seen_gears = set()
            for gn, (_, med_rc, cnt, _, _) in zip(matched_seq, refined):
                seen_gears.add(gn)
                if gn in (3, 4, 5):
                    gear_bands[gn] = (med_rc * 0.935, med_rc * 1.065)
                clusters.append(DetectedGearCluster(
                    gear=gn,
                    rpm_per_kmh=round(med_rc, 2),
                    relative_ratio=round(med_rc / max(r_ref, 1.0), 2),
                    sample_count=cnt,
                    inertia_gamma=_compute_gear_inertia_gamma(med_rc),
                ))
            for gr in (3, 4, 5):
                if gr not in seen_gears and str(gr) in chassis.declared_gear_ratios:
                    est_rc = round(k_fd * float(chassis.declared_gear_ratios[str(gr)]), 2)
                    sub_est = ratio_clean[(ratio_clean >= est_rc * 0.935) & (ratio_clean <= est_rc * 1.065)]
                    est_cnt = int(len(sub_est))
                    gear_bands[gr] = (est_rc * 0.935, est_rc * 1.065)
                    clusters.append(DetectedGearCluster(
                        gear=gr,
                        rpm_per_kmh=est_rc,
                        relative_ratio=round(est_rc / max(r_ref, 1.0), 2),
                        sample_count=est_cnt,
                        inertia_gamma=_compute_gear_inertia_gamma(est_rc),
                    ))
            clusters.sort(key=lambda c: c.gear)
        else:
            r_ref = refined[-1][1]
            for g, med_rc, cnt, lo, hi in refined:
                if g in (3, 4, 5, 6):
                    gear_bands[g] = (lo, hi)
                clusters.append(DetectedGearCluster(
                    gear=g,
                    rpm_per_kmh=round(med_rc, 2),
                    relative_ratio=round(med_rc / max(r_ref, 1.0), 2),
                    sample_count=cnt,
                    inertia_gamma=_compute_gear_inertia_gamma(med_rc),
                ))

    return clusters, gear_bands


def solve_session_telemetry(
    session: ParsedSession,
    chassis_id: str = "bmw_e36_e46_m3",
    target_class: str = "ST4",
    scale_weight_lbs: float = 3095.0,
    mod_factor: float = -0.4,
    ambient_temp_f: float = 77.0,
    baro_inhg: float = 29.53,
    humidity_pct: float = 31.0,
    wind_speed_mph: float = 0.0,
    wind_dir_deg: Optional[float] = None,
    tire_compound: Optional[TireCompound] = None,
    filing_mode: Literal["nasa_6pt", "peak"] = "nasa_6pt",
    bound_cda_prior: bool = True,
    use_dynamic_fuel_mass: bool = True,
    cda_override_m2: Optional[float] = None,
    cda_bound_pct: Optional[float] = None,
    vision_override_label: Optional[str] = None,
    custom_make_model: Optional[str] = None,
    custom_vehicle_category: Optional[str] = None,
    custom_drivetrain_loss_pct: Optional[float] = None,
    custom_fuel_tank_lbs: Optional[float] = None,
    lap_window_mode: LapWindowMode = "all",
    lap_range_start: Optional[int] = None,
    lap_range_end: Optional[int] = None,
) -> AnalysisResponse:
    t0 = time.perf_counter()

    chassis = resolve_chassis_profile(
        chassis_id,
        custom_make_model=custom_make_model,
        custom_vehicle_category=custom_vehicle_category,
        custom_drivetrain_loss_pct=custom_drivetrain_loss_pct,
        custom_fuel_tank_lbs=custom_fuel_tank_lbs,
    )
    class_rule = NASA_2026_CLASSES.get(target_class, NASA_2026_CLASSES["ST4"])
    sae_cf, std_cf, din_cf, rho_air = compute_all_correction_factors(ambient_temp_f, baro_inhg, humidity_pct)
    m_kg = scale_weight_lbs * LB_TO_KG
    active_compound: TireCompound = (
        tire_compound
        if tire_compound is not None
        else (chassis.default_tire_compound or "r_comp_200tw")
    )
    crr_val = CRR_LOOKUP.get(active_compound, 0.0195)
    crr_v2_val = CRR_V2_LOOKUP.get(active_compound, 0.0028)
    wind_mph_clean = max(0.0, float(wind_speed_mph)) if wind_speed_mph is not None else 0.0
    wind_rad = float(np.deg2rad(wind_dir_deg % 360.0)) if wind_dir_deg is not None else None
    wind_ms = (wind_mph_clean * 0.44704) * SURFACE_WIND_BOUNDARY_FACTOR if wind_rad is not None else 0.0

    # 1. Inspect all laps, compute raw durations & 2D GPS path distances, and identify flying laps
    is_vbox_platform = "vbox" in session.detected_platform.lower()
    steer_is_derived = any(
        m.canonical_name in ("Steering Angle", "steer_deg")
        and m.status == "derived"
        and "Proxy" in m.source_column
        for m in session.channel_mappings
    )
    tps_is_fallback = any(
        m.canonical_name in ("Throttle Position", "tps_pct") and m.status == "fallback"
        for m in session.channel_mappings
    )
    lap_numbers = sorted(session.laps.keys())
    # Sample rate & nominal dt measured exactly like the TS engine: median dt of the first lap's first 200 samples,
    # unrounded dt for gradients/durations and the 0.1 Hz-rounded rate for window sizes. (Using 1 / rounded rate
    # drifted ~0.5 WHP from the TS engine on logs whose period isn't a round number, e.g. 15 Hz with ms timestamps.)
    first_lap_t = session.laps[lap_numbers[0]]["time_s"].to_numpy()[:200] if lap_numbers else np.array([])
    first_lap_dts = np.diff(first_lap_t)
    first_lap_dts = first_lap_dts[(first_lap_dts > 0.004) & (first_lap_dts <= 2.5)]
    dt_nom = float(np.median(first_lap_dts)) if len(first_lap_dts) > 0 else 0.1
    sample_rate_hz = round(1.0 / dt_nom, 1)
    if sample_rate_hz < 3.0:
        raise ValueError(
            f"GPS update rate is too low ({sample_rate_hz:.1f} Hz — bare phone internal GPS). "
            "Accurate virtual dyno physics requires either a 5–25 Hz external GPS receiver (e.g., Porsche Track "
            "Precision Wi-Fi, RaceBox Mini, Dual XGPS160, or Bad Elf) or pairing an OBD-II adapter with both "
            "Engine RPM and OBD Vehicle Speed enabled."
        )

    obd_speed_fused = any(
        m.canonical_name in ("Velocity", "velocity_kmh") and "GPS-Calibrated OBD" in m.source_column
        for m in session.channel_mappings
    )
    lat_g_is_mapped = any(
        m.canonical_name in ("Lateral Accel", "lat_g") and m.status == "mapped"
        for m in session.channel_mappings
    )

    rpm_is_fallback = any(
        m.canonical_name in ("Engine Speed", "rpm") and m.status == "fallback"
        for m in session.channel_mappings
    )
    all_rpm_probe = (
        np.concatenate([session.laps[ln]["rpm"].to_numpy() for ln in lap_numbers])
        if lap_numbers
        else np.array([], dtype=float)
    )
    fin_rpm_probe = all_rpm_probe[np.isfinite(all_rpm_probe)]
    gps_only_mode = rpm_is_fallback or len(fin_rpm_probe) < 10 or float(np.max(fin_rpm_probe)) < 500.0
    if gps_only_mode and sample_rate_hz < 8.0:
        raise ValueError(
            f"GPS-Only WHP Mode (no OBD-II/CAN Engine RPM) requires at least 8–10 Hz GPS telemetry "
            f"(found {sample_rate_hz:.1f} Hz). Pair an OBD-II adapter to log Engine RPM, or use a 10–25 Hz "
            'external GPS receiver. If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
        )

    min_req_sats = 10
    if sample_rate_hz < 8.0 and lap_numbers:
        all_sats_probe = np.concatenate([session.laps[ln]["satellites"].to_numpy() for ln in lap_numbers])
        fin_sats = all_sats_probe[np.isfinite(all_sats_probe)]
        if (
            len(fin_sats) >= 50
            and float(np.max(fin_sats)) <= 12.0
            and float(np.median(fin_sats)) >= 8.0
            and float(np.percentile(fin_sats, 90)) >= 9.0
        ):
            min_req_sats = 8

    laps_work: Dict[int, pd.DataFrame] = {}
    raw_lap_metrics = []
    for ln in lap_numbers:
        d = session.laps[ln].copy()
        lat, lon = _normalize_gps_sign(
            d["lat_deg"].to_numpy(), d["lon_deg"].to_numpy(), is_vbox=is_vbox_platform
        )
        d["lat_deg"] = lat
        d["lon_deg"] = lon
        laps_work[ln] = d

        t_arr = d["time_s"].to_numpy()
        dur = float(t_arr[-1] - t_arr[0] + dt_nom) if len(t_arr) > 1 else 0.0
        # 2D GPS Euclidean path length (immune to CSV Velocity column scaling!)
        lat0_l = np.deg2rad(np.nanmean(lat))
        xl = np.deg2rad(lon - np.nanmean(lon)) * 6371000.0 * np.cos(lat0_l)
        yl = np.deg2rad(lat - np.nanmean(lat)) * 6371000.0
        step_d = np.hypot(np.diff(xl), np.diff(yl))
        step_d = np.where(step_d < 50.0, step_d, 0.0)
        gps_loop_m = float(np.sum(step_d))

        v_ms_raw = d["velocity_kmh"].to_numpy() / 3.6
        int_v_m = float(np.trapezoid(v_ms_raw, t_arr)) if len(t_arr) > 1 else 0.0
        sats_ok = float(np.mean(d["satellites"].to_numpy() >= min_req_sats))
        raw_lap_metrics.append({
            "lap": ln,
            "dur": dur,
            "gps_m": gps_loop_m,
            "int_v_m": int_v_m,
            "sats_ok": sats_ok,
        })

    weak_gps_fallback = False
    if len(raw_lap_metrics) >= 5:
        durs = np.array([m["dur"] for m in raw_lap_metrics])
        dist_key = "int_v_m" if obd_speed_fused else "gps_m"
        dists = np.array([m[dist_key] for m in raw_lap_metrics])
        med_dur = float(np.median(durs))
        med_dist = float(np.median(dists))
        dist_tol = 0.07 if obd_speed_fused else 0.06

        def _lap_shape_ok(m: Dict[str, Any]) -> bool:
            return (0.88 * med_dur <= m["dur"] <= 1.045 * med_dur) and (
                (1.0 - dist_tol) * med_dist <= m[dist_key] <= (1.0 + dist_tol) * med_dist
            )

        session_flying_set = set()
        for idx, m in enumerate(raw_lap_metrics):
            is_first_or_last = idx in (0, len(raw_lap_metrics) - 1)
            if not is_first_or_last and m["sats_ok"] >= 0.85 and _lap_shape_ok(m):
                session_flying_set.add(m["lap"])
        if not session_flying_set:
            session_flying_set = {m["lap"] for m in raw_lap_metrics if m["sats_ok"] >= 0.8}
        if not session_flying_set:
            # Weak GPS (no lap with >= 80 % of samples at >= 10 satellites): keep the lap-shape filter only.
            weak_gps_fallback = True
            session_flying_set = {
                m["lap"]
                for idx, m in enumerate(raw_lap_metrics)
                if idx not in (0, len(raw_lap_metrics) - 1) and _lap_shape_ok(m)
            }
        if not session_flying_set:
            session_flying_set = {m["lap"] for m in raw_lap_metrics}
    else:
        dist_key_short = "int_v_m" if obd_speed_fused else "gps_m"
        max_short_dist = max((float(m[dist_key_short]) for m in raw_lap_metrics), default=0.0)
        min_full_dist = 0.75 * max_short_dist if (len(raw_lap_metrics) >= 2 and max_short_dist >= 1000.0) else 0.0
        has_nonzero_full = any(
            m["lap"] != 0 and m["dur"] > 30.0 and float(m[dist_key_short]) >= min_full_dist
            for m in raw_lap_metrics
        )
        session_flying_set = {
            m["lap"]
            for m in raw_lap_metrics
            if m["sats_ok"] >= 0.8
            and m["dur"] > 30.0
            and float(m[dist_key_short]) >= min_full_dist
            and (m["lap"] != 0 or not has_nonzero_full)
        }
        if not session_flying_set:
            weak_gps_fallback = not any(m["sats_ok"] >= 0.8 for m in raw_lap_metrics)
            session_flying_set = {
                m["lap"]
                for m in raw_lap_metrics
                if m["dur"] > 30.0
                and float(m[dist_key_short]) >= min_full_dist
                and (m["lap"] != 0 or not has_nonzero_full)
            }
        if not session_flying_set:
            session_flying_set = {m["lap"] for m in raw_lap_metrics}

    all_flying_lap_nums = [m["lap"] for m in raw_lap_metrics if m["lap"] in session_flying_set]
    resolved_win_mode, selected_win_laps, lap_window_label = _resolve_lap_window_selection(
        all_flying_lap_nums, lap_window_mode, lap_range_start, lap_range_end
    )
    if weak_gps_fallback:
        lap_window_label = f"{lap_window_label}{WEAK_GPS_LAP_NOTE}"
    active_window_set = set(selected_win_laps)

    # Golden Lap = fastest flying lap across full session
    flying_candidates = [m for m in raw_lap_metrics if m["lap"] in session_flying_set]
    golden_meta = min(flying_candidates, key=lambda m: m["dur"])
    golden_lap_num = int(golden_meta["lap"])

    # 2. Build 5-meter 2D spatial track spline from Golden Lap (e.g., Lap 25 on Sonoma) via cKDTree
    ref_df = laps_work[golden_lap_num]
    lat0 = float(np.deg2rad(np.nanmean(ref_df["lat_deg"].to_numpy())))
    lon0 = float(np.nanmean(ref_df["lon_deg"].to_numpy()))

    def to_xy(lat_arr: np.ndarray, lon_arr: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        x = np.deg2rad(lon_arr - lon0) * 6371000.0 * np.cos(lat0)
        y = np.deg2rad(lat_arr - np.rad2deg(lat0)) * 6371000.0
        return x, y

    ref_s = ref_df["lap_dist_m"].to_numpy()
    # Use cumulative GPS distance if lap_dist_m was tampered or non-monotonic
    ref_x_raw, ref_y_raw = to_xy(ref_df["lat_deg"].to_numpy(), ref_df["lon_deg"].to_numpy())
    gps_cum_s = np.concatenate([[0.0], np.cumsum(np.hypot(np.diff(ref_x_raw), np.diff(ref_y_raw)))])
    if (not np.all(np.diff(ref_s) >= -1e-6)) or abs(ref_s[-1] - gps_cum_s[-1]) / max(gps_cum_s[-1], 1.0) > 0.015:
        track_s_basis = gps_cum_s
    else:
        track_s_basis = ref_s

    track_length_m = float(track_s_basis[-1]) if len(track_s_basis) > 0 else 0.0
    if not np.isfinite(track_length_m) or track_length_m < 10.0:
        mapper_note = (
            ' If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
            if gps_only_mode
            else ""
        )
        raise ValueError(
            "Telemetry file is too short to analyze: it covers less than 10 m of driving. "
            f"Please upload an on-track session containing at least one full-throttle straightaway pull.{mapper_note}"
        )
    s_grid = np.arange(0.0, track_length_m, 5.0)
    grid_x = np.interp(s_grid, track_s_basis, ref_x_raw)
    grid_y = np.interp(s_grid, track_s_basis, ref_y_raw)
    grid_lat = np.interp(s_grid, track_s_basis, ref_df["lat_deg"].to_numpy())
    grid_lon = np.interp(s_grid, track_s_basis, ref_df["lon_deg"].to_numpy())
    tree = cKDTree(np.column_stack([grid_x, grid_y]))

    # Project all session flying laps onto 5m track spline to compute consensus median altitude H(s)
    fly_concat = pd.concat([laps_work[ln] for ln in sorted(session_flying_set)], ignore_index=True)
    fx, fy = to_xy(fly_concat["lat_deg"].to_numpy(), fly_concat["lon_deg"].to_numpy())
    _, fly_gidx = tree.query(np.column_stack([fx, fy]), k=1)
    fly_concat["grid_idx"] = fly_gidx

    med_alt_series = fly_concat.groupby("grid_idx")["alt_m"].median()
    h_med = np.array([med_alt_series.get(i, np.nan) for i in range(len(s_grid))], dtype=float)
    h_med = pd.Series(h_med).interpolate(limit_direction="both").to_numpy()

    # Smooth over 25-meter spatial kernel (sigma=2.5 * 5m = 12.5m -> 25m window) & differentiate dH/ds = sin(theta)
    is_closed_loop = np.hypot(grid_x[-1] - grid_x[0], grid_y[-1] - grid_y[0]) < 80.0
    h_smooth = gaussian_filter1d(h_med, sigma=2.5, mode="wrap" if is_closed_loop else "nearest")
    sin_theta_grid = np.gradient(h_smooth, 5.0)
    elevation_delta_m = float(np.max(h_smooth) - np.min(h_smooth))

    # 2b. Stepped Slow-OBD (2–6 Hz Bluetooth ELM327) Staircase & Latency Compensation
    is_stepped_obd_rpm = False
    if not gps_only_mode and sample_rate_hz >= 6.0:
        n_moving_pairs = 0
        n_held_rpm = 0
        for ln in lap_numbers:
            dl = laps_work[ln]
            if len(dl) < 10:
                continue
            t_l = dl["time_s"].to_numpy()
            v_l = dl["velocity_kmh"].to_numpy()
            r_l = dl["rpm"].to_numpy()
            dt_l = np.diff(t_l)
            dv_l = np.abs(np.diff(v_l))
            dr_l = np.abs(np.diff(r_l))
            valid_p = (
                (dt_l > 0.004)
                & (dt_l < 0.35)
                & (v_l[1:] > 50.0)
                & np.isfinite(r_l[1:])
                & np.isfinite(r_l[:-1])
                & (dv_l > 1e-4)
            )
            cnt_p = int(np.sum(valid_p))
            if cnt_p > 0:
                n_moving_pairs += cnt_p
                n_held_rpm += int(np.sum(valid_p & (dr_l < 1e-3)))
        if n_moving_pairs >= 80 and (n_held_rpm / n_moving_pairs) >= 0.42:
            is_stepped_obd_rpm = True
            obd_win = max(3, _round_half_up(0.45 * sample_rate_hz))
            if obd_win % 2 == 0:
                obd_win += 1
            max_shift = max(1, _round_half_up(0.50 * sample_rate_hz))
            lap_dv_dr = []
            for ln in lap_numbers:
                dl = laps_work[ln]
                if len(dl) < max_shift + 25:
                    continue
                v_sm = pd.Series(dl["velocity_kmh"].to_numpy()).rolling(obd_win, center=True, min_periods=1).mean().to_numpy()
                r_sm = pd.Series(dl["rpm"].to_numpy()).rolling(obd_win, center=True, min_periods=1).mean().to_numpy()
                lap_dv_dr.append((v_sm, np.gradient(v_sm, dt_nom), np.gradient(r_sm, dt_nom)))
            best_k = 0
            corr_0 = -1.0
            best_corr = -1.0
            for k_cand in range(0, max_shift + 1):
                xs_c = []
                ys_c = []
                for v_sm, dv_s, dr_s in lap_dv_dr:
                    lim = len(v_sm) - max_shift
                    if lim <= 5:
                        continue
                    v_seg = v_sm[:lim]
                    dv_seg = dv_s[:lim]
                    dr_seg = dr_s[k_cand : k_cand + lim]
                    m_seg = (v_seg > 45.0) & (np.abs(dr_seg) < 2200.0) & np.isfinite(dv_seg) & np.isfinite(dr_seg)
                    if np.any(m_seg):
                        xs_c.append(dv_seg[m_seg])
                        ys_c.append(dr_seg[m_seg])
                if xs_c:
                    xa = np.concatenate(xs_c)
                    ya = np.concatenate(ys_c)
                    if len(xa) >= 40:
                        xm = xa - float(np.mean(xa))
                        ym = ya - float(np.mean(ya))
                        denom = float(np.sqrt(np.sum(xm * xm) * np.sum(ym * ym)))
                        c_val = float(np.sum(xm * ym) / denom) if denom > 1e-9 else 0.0
                        if k_cand == 0:
                            corr_0 = c_val
                        if c_val > best_corr:
                            best_corr = c_val
                            best_k = k_cand
            shift_k = best_k if (best_k > 0 and best_corr > corr_0 + 0.015) else 0
            for ln in lap_numbers:
                dl = laps_work[ln]
                r_arr = dl["rpm"].to_numpy()
                if shift_k > 0 and len(r_arr) > shift_k:
                    r_arr = np.concatenate([r_arr[shift_k:], np.repeat(r_arr[-1], shift_k)])
                    if not tps_is_fallback:
                        t_arr_tps = dl["tps_pct"].to_numpy()
                        dl["tps_pct"] = np.concatenate([t_arr_tps[shift_k:], np.repeat(t_arr_tps[-1], shift_k)])
                dl["rpm"] = pd.Series(r_arr).rolling(obd_win, center=True, min_periods=1).mean().to_numpy()
                laps_work[ln] = dl

    # 3. Unsupervised Gear Clustering across full session (skipped in GPS-Only Mode)
    if gps_only_mode:
        gear_clusters: List[DetectedGearCluster] = []
        gear_bands: Dict[int, Tuple[float, float]] = {}
        gamma_map: Dict[int, float] = {}
        gear_ratio_map: Dict[int, float] = {}
    else:
        all_concat = pd.concat([laps_work[ln] for ln in lap_numbers], ignore_index=True)
        gear_clusters, gear_bands = _detect_gear_clusters(all_concat, chassis)
        gamma_map = {c.gear: c.inertia_gamma for c in gear_clusters}
        gear_ratio_map = {c.gear: c.rpm_per_kmh for c in gear_clusters}

    # Determine impound final fuel level for dynamic fuel-mass calculation
    last_lap_fuel = laps_work[lap_numbers[-1]]["fuel_pct"].dropna()
    impound_fuel_pct = float(last_lap_fuel.iloc[-1]) if len(last_lap_fuel) > 0 else np.nan

    # Reference Aero Cd*A prior (also needed upfront for GPS-Only propulsive upper-envelope WOT isolation)
    has_vision_override = cda_override_m2 is not None and cda_override_m2 > 0.20
    effective_cda_m2 = float(cda_override_m2) if has_vision_override else chassis.cda_ref_m2
    raw_bound_pct = (
        float(cda_bound_pct)
        if cda_bound_pct is not None
        else (chassis.default_cda_bound_pct if chassis.default_cda_bound_pct is not None else 0.14)
    )
    bound_pct = max(0.0, min(0.50, raw_bound_pct))
    k_aero_prior = (0.5 * rho_air * effective_cda_m2) / max(m_kg, 1.0)

    # Window sizes scaled to sample rate (0.5s velocity smoothing = 5 samples @ 10Hz; 0.8s WOT = 9 samples @ 10Hz, 21 @ 25Hz)
    # Rounded half-up like the TS engine's Math.round so 25 Hz / 5 Hz logs give identical windows in both engines.
    v_win = 1 if sample_rate_hz < 5.0 else max(3, _round_half_up(0.5 * sample_rate_hz))
    if v_win % 2 == 0:
        v_win += 1
    wot_win = 3 if sample_rate_hz < 5.0 else max(5, _round_half_up(0.8 * sample_rate_hz))
    if wot_win % 2 == 0:
        wot_win += 1
    chord_half = max(2, _round_half_up(0.5 * sample_rate_hz))

    # 4. Per-Lap Signal Preprocessing & WOT Harvesting
    has_declared_gears = bool(chassis.declared_gear_ratios)
    flying_dfs: List[pd.DataFrame] = []
    wot_rows: List[pd.DataFrame] = []
    all_session_wot_rows: List[pd.DataFrame] = []
    aux_nonfly_wot_rows: List[pd.DataFrame] = []
    lap_summaries: List[LapSummary] = []
    station_wot_counts = np.zeros(len(s_grid), dtype=int)
    station_gear_sum: Dict[int, List[int]] = {i: [] for i in range(len(s_grid))}

    total_samples = 0
    # In-window samples that pass every full-throttle check except the >= 10 satellite rule (weak-GPS error copy).
    window_wot_rejected_for_sats_only = 0
    shift_ref_win = max(9, _round_half_up(2.4 * sample_rate_hz))
    if shift_ref_win % 2 == 0:
        shift_ref_win += 1
    shift_pad_win = max(3, _round_half_up(0.5 * sample_rate_hz))
    if shift_pad_win % 2 == 0:
        shift_pad_win += 1

    # Pre-pass for GPS-Only Mode when TPS is absent: build multi-lap per-station propulsive upper envelope
    station_env = np.zeros(len(s_grid), dtype=float)
    p90_session_gps = 0.0
    if gps_only_mode and tps_is_fallback:
        station_p_buckets: List[List[float]] = [[] for _ in range(len(s_grid))]
        all_cand_p_shorts: List[np.ndarray] = []
        for idx_p, m_p in enumerate(raw_lap_metrics):
            ln_p = m_p["lap"]
            if ln_p not in session_flying_set:
                continue
            dp = laps_work[ln_p]
            if len(dp) < 10:
                continue
            f_cp = dp["fuel_pct"].dropna()
            l_fp = float(f_cp.median()) if len(f_cp) > 0 else None
            if l_fp is not None and not np.isnan(impound_fuel_pct):
                ex_fp = max(0.0, (l_fp - impound_fuel_pct) / 100.0 * chassis.fuel_tank_lbs)
            else:
                ex_fp = max(0, len(raw_lap_metrics) - 1 - idx_p) * 0.90
            m_rat_p = (scale_weight_lbs + ex_fp) / max(scale_weight_lbs, 1.0) if (use_dynamic_fuel_mass and l_fp is not None and not np.isnan(impound_fuel_pct)) else 1.0
            vp_ms = pd.Series(dp["velocity_kmh"].to_numpy() / 3.6).rolling(v_win, center=True, min_periods=1).mean().to_numpy()
            dvp_dt = np.gradient(vp_ms, dt_nom)
            lxp, lyp = to_xy(dp["lat_deg"].to_numpy(), dp["lon_deg"].to_numpy())
            _, g_idx_p = tree.query(np.column_stack([lxp, lyp]), k=1)
            sin_th_p = sin_theta_grid[g_idx_p]
            np_pts = len(dp)
            idx_p_arr = np.arange(np_pts)
            ip_lo = np.maximum(0, idx_p_arr - chord_half)
            ip_hi = np.minimum(np_pts - 1, idx_p_arr + chord_half)
            dx_cp = lxp[ip_hi] - lxp[ip_lo]
            dy_cp = lyp[ip_hi] - lyp[ip_lo]
            dist_cp = np.hypot(dx_cp, dy_cp)
            psi_p = np.arctan2(dx_cp, dy_cp)
            hs_p = np.where(dist_cp > 0.4, np.sin(psi_p), 0.0)
            hc_p = np.where(dist_cp > 0.4, np.cos(psi_p), 0.0)
            if wind_ms > 0.0 and wind_rad is not None:
                wh_p = np.where(dist_cp > 0.4, wind_ms * (hc_p * np.cos(wind_rad) + hs_p * np.sin(wind_rad)), 0.0)
                vair_p = np.maximum(0.5, vp_ms + wh_p)
            else:
                vair_p = vp_ms
            aq_p = vp_ms * (vair_p ** 2)
            alat_p = dp["lat_g"].to_numpy()
            st_p = dp["steer_deg"].to_numpy()
            bad_st_p = (~np.isfinite(st_p)) | (np.abs(st_p) >= 720.0)
            if steer_is_derived or np.any(bad_st_p):
                om_p = np.gradient(np.unwrap(psi_p), dt_nom)
                ay_gp = (vp_ms * om_p) / G_ACCEL
                st_gp = 2100.0 * (om_p / np.maximum(vp_ms, 3.0)) + 27.5 * ay_gp
                if steer_is_derived:
                    str_ok_p = (np.abs(alat_p) <= 0.20) & (np.abs(ay_gp) <= 0.16) & (np.abs(st_gp) <= 11.0)
                else:
                    st_eff_p = np.where(bad_st_p, st_gp, st_p)
                    str_ok_p = (np.abs(alat_p) <= 0.20) & (np.abs(st_eff_p) <= 11.0)
            else:
                str_ok_p = (np.abs(alat_p) <= 0.20) & (np.abs(st_p) <= 11.0)
            if sample_rate_hz >= 15.0:
                lat_rm_p = pd.Series(np.abs(alat_p)).rolling(wot_win, center=True, min_periods=1).max().to_numpy()
                str_ok_p = str_ok_p & (lat_rm_p <= 0.32)
            vkmh_p = vp_ms * 3.6
            gam_p = np.where(vkmh_p < 95.0, 0.145, np.where(vkmh_p < 140.0, 0.112, np.where(vkmh_p < 185.0, 0.088, 0.072)))
            crr_ep = crr_val + crr_v2_val * ((vp_ms / CRR_VREF_MS) ** 2)
            anet_p = (1.0 + gam_p) * dvp_dt + G_ACCEL * sin_th_p + 0.08 * (alat_p ** 2) * G_ACCEL + crr_ep * G_ACCEL
            p_inst_p = vp_ms * anet_p * m_rat_p + k_aero_prior * aq_p
            p_short_p = pd.Series(p_inst_p).rolling(v_win, center=True, min_periods=1).mean().to_numpy()
            p_bmax_p = pd.Series(p_short_p).rolling(shift_ref_win, center=True, min_periods=1).max().to_numpy()
            no_val_p = (
                pd.Series((p_short_p >= 0.78 * np.maximum(p_bmax_p, 1.0)) & (dvp_dt > 0.20) & (vp_ms >= 18.0))
                .rolling(shift_pad_win, center=True)
                .min()
                .fillna(0.0)
                .to_numpy()
                == 1.0
            )
            cand_m = str_ok_p & no_val_p & (dp["satellites"].to_numpy() >= min_req_sats) & (dp["brake_bar"].to_numpy() < 0.4) & (p_short_p > 15.0)
            if np.any(cand_m):
                all_cand_p_shorts.append(p_short_p[cand_m])
                for gi_v, ps_v in zip(g_idx_p[cand_m], p_short_p[cand_m]):
                    station_p_buckets[int(gi_v)].append(float(ps_v))
        if all_cand_p_shorts:
            concat_ps = np.concatenate(all_cand_p_shorts)
            if len(concat_ps) >= 15:
                p90_session_gps = float(np.percentile(concat_ps, 90))
        for st_i in range(len(s_grid)):
            z_vals: List[float] = []
            for nb in range(max(0, st_i - 2), min(len(s_grid), st_i + 3)):
                z_vals.extend(station_p_buckets[nb])
            if len(z_vals) >= 4:
                station_env[st_i] = float(np.percentile(z_vals, 85))

    for idx_m, m in enumerate(raw_lap_metrics):
        ln = m["lap"]
        d = laps_work[ln].copy().reset_index(drop=True)
        total_samples += len(d)
        is_session_fly = ln in session_flying_set
        is_in_window = ln in active_window_set

        f_clean = d["fuel_pct"].dropna()
        lap_fuel_pct = float(f_clean.median()) if len(f_clean) > 0 else None
        if lap_fuel_pct is not None and not np.isnan(impound_fuel_pct):
            extra_fuel_lbs = max(0.0, (lap_fuel_pct - impound_fuel_pct) / 100.0 * chassis.fuel_tank_lbs)
        else:
            laps_rem = max(0, len(raw_lap_metrics) - 1 - idx_m)
            extra_fuel_lbs = laps_rem * 0.90
        est_mass_lbs = scale_weight_lbs + extra_fuel_lbs
        dyn_mass_ratio = est_mass_lbs / max(scale_weight_lbs, 1.0)
        has_measured_fuel = lap_fuel_pct is not None and not np.isnan(impound_fuel_pct)
        mass_ratio = dyn_mass_ratio if (use_dynamic_fuel_mass and has_measured_fuel) else 1.0

        # Velocity zero-phase 5-point centered rolling mean & central difference dv/dt
        v_ms_raw = d["velocity_kmh"].to_numpy() / 3.6
        v_ms = pd.Series(v_ms_raw).rolling(v_win, center=True, min_periods=1).mean().to_numpy()
        dv_dt = np.gradient(v_ms, dt_nom)

        lx, ly = to_xy(d["lat_deg"].to_numpy(), d["lon_deg"].to_numpy())
        dist_to_grid, g_idx = tree.query(np.column_stack([lx, ly]), k=1)
        sin_th = sin_theta_grid[g_idx]

        # 1.0s chordal compass heading (0 rad = North, pi/2 = East), pointwise WGS84 speed check, & airspeed projection
        n_pts = len(d)
        idx_arr = np.arange(n_pts)
        i_lo = np.maximum(0, idx_arr - chord_half)
        i_hi = np.minimum(n_pts - 1, idx_arr + chord_half)
        dx_chord = lx[i_hi] - lx[i_lo]
        dy_chord = ly[i_hi] - ly[i_lo]
        t_lap_arr = d["time_s"].to_numpy()
        dt_chord = t_lap_arr[i_hi] - t_lap_arr[i_lo]
        dist_chord = np.hypot(dx_chord, dy_chord)
        v_gps_chord = np.where(dt_chord > 0.05, dist_chord / np.maximum(dt_chord, 1e-4), v_ms)
        gps_v_dev_pct = np.where(v_gps_chord > 8.0, ((v_ms - v_gps_chord) / np.maximum(v_gps_chord, 1e-4)) * 100.0, 0.0)

        psi_arr = np.arctan2(dx_chord, dy_chord)
        hdg_sin_arr = np.where(dist_chord > 0.4, np.sin(psi_arr), 0.0)
        hdg_cos_arr = np.where(dist_chord > 0.4, np.cos(psi_arr), 0.0)

        if wind_ms > 0.0 and wind_rad is not None:
            w_head = np.where(
                dist_chord > 0.4,
                wind_ms * (hdg_cos_arr * np.cos(wind_rad) + hdg_sin_arr * np.sin(wind_rad)),
                0.0,
            )
            v_air_ms = np.maximum(0.5, v_ms + w_head)
        else:
            v_air_ms = v_ms
        aero_q = v_ms * (v_air_ms ** 2)

        a_lat = d["lat_g"].to_numpy()
        steer = d["steer_deg"].to_numpy()
        sats = d["satellites"].to_numpy()

        bad_steer_mask = (~np.isfinite(steer)) | (np.abs(steer) >= 720.0)
        if steer_is_derived or np.any(bad_steer_mask):
            # Reconstruct zero-lag GPS centripetal acceleration & bicycle-model steering wheel angle
            # from 1.0s chordal compass heading rate d(psi)/dt to reject curved sweepers, lagged OBD corner entries,
            # or out-of-range CAN steering error sentinels (e.g. -1024 deg on left-hand steering).
            omega_gps = np.gradient(np.unwrap(psi_arr), dt_nom)
            ay_gps_calc = (v_ms * omega_gps) / G_ACCEL
            steer_gps = 2100.0 * (omega_gps / np.maximum(v_ms, 3.0)) + 27.5 * ay_gps_calc
            if steer_is_derived:
                ay_gps = ay_gps_calc
                steer = steer_gps
            else:
                ay_gps = a_lat
                steer = np.where(bad_steer_mask, steer_gps, steer)
            d["steer_deg"] = steer
        else:
            ay_gps = a_lat

        a_scrub = 0.08 * (a_lat ** 2) * G_ACCEL
        crr_eff = crr_val + crr_v2_val * ((v_ms / CRR_VREF_MS) ** 2)
        a_roll = crr_eff * G_ACCEL

        if gps_only_mode:
            v_kmh_arr = v_ms * 3.6
            v_mph_arr = v_ms * 2.23693629
            d["rpm"] = v_mph_arr
            gears = np.where(v_kmh_arr < 140.0, 3, np.where(v_kmh_arr < 185.0, 4, 5)).astype(int)
            gamma_arr = np.where(
                v_kmh_arr < 95.0,
                0.145,
                np.where(v_kmh_arr < 140.0, 0.112, np.where(v_kmh_arr < 185.0, 0.088, 0.072)),
            )
            a_net = (1.0 + gamma_arr) * dv_dt + G_ACCEL * sin_th + a_scrub + a_roll
            p_net_roll = v_ms * a_net * mass_ratio
            p_net_roll_dyn = v_ms * a_net * dyn_mass_ratio
            p_inst = p_net_roll + k_aero_prior * aero_q
            p_short = pd.Series(p_inst).rolling(v_win, center=True, min_periods=1).mean().to_numpy()
            p_broad_max = pd.Series(p_short).rolling(shift_ref_win, center=True, min_periods=1).max().to_numpy()
            gear_const = (
                pd.Series((p_short >= 0.78 * np.maximum(p_broad_max, 1.0)) & (dv_dt > 0.20) & (v_ms >= 18.0))
                .rolling(shift_pad_win, center=True)
                .min()
                .fillna(0.0)
                .to_numpy()
                == 1.0
            )
            if tps_is_fallback:
                st_env_lap = station_env[g_idx]
                kin_wot_raw = (
                    gear_const
                    & (p_short >= max(20.0, 0.72 * p90_session_gps))
                    & ((st_env_lap <= 0.0) | (p_short >= 0.84 * st_env_lap))
                    & (d["brake_bar"].to_numpy() < 0.4)
                )
                tps_brk_ok = (
                    pd.Series(kin_wot_raw)
                    .rolling(v_win, center=True)
                    .min()
                    .fillna(0.0)
                    .to_numpy()
                    == 1.0
                )
            else:
                tps_brk_cond = (d["tps_pct"].to_numpy() >= 95.0) & (d["brake_bar"].to_numpy() < 0.4)
                tps_brk_ok = (
                    pd.Series(tps_brk_cond)
                    .rolling(wot_win, center=True)
                    .min()
                    .fillna(0.0)
                    .to_numpy()
                    == 1.0
                )
        else:
            # Classify gear
            rv = d["rpm"].to_numpy() / np.maximum(d["velocity_kmh"].to_numpy(), 1.0)
            gears = np.zeros(len(d), dtype=int)
            for g_num, (glo, ghi) in gear_bands.items():
                gears[(rv >= glo) & (rv <= ghi)] = g_num

            tps_brk_cond = (d["tps_pct"].to_numpy() >= 95.0) & (d["brake_bar"].to_numpy() < 0.4)
            if tps_is_fallback:
                tps_brk_cond = tps_brk_cond & (dv_dt > 0.15)
            tps_brk_ok = (
                pd.Series(tps_brk_cond)
                .rolling(wot_win, center=True)
                .min()
                .fillna(0.0)
                .to_numpy()
                == 1.0
            )
            g_min = pd.Series(gears).rolling(wot_win, center=True).min().fillna(0).to_numpy()
            g_max = pd.Series(gears).rolling(wot_win, center=True).max().fillna(-1).to_numpy()
            gear_const = (g_min == g_max) & np.isin(g_min, [3, 4, 5, 6])

            gamma_arr = np.vectorize(lambda g: gamma_map.get(int(g), 0.080))(gears)
            a_net = (1.0 + gamma_arr) * dv_dt + G_ACCEL * sin_th + a_scrub + a_roll
            p_net_roll = v_ms * a_net * mass_ratio
            p_net_roll_dyn = v_ms * a_net * dyn_mass_ratio

        d["v_ms"] = v_ms
        d["aero_q"] = aero_q
        d["hdg_sin"] = hdg_sin_arr
        d["hdg_cos"] = hdg_cos_arr
        d["gps_v_dev_pct"] = gps_v_dev_pct
        d["dv_dt"] = dv_dt
        d["sin_th"] = sin_th
        d["gear_est"] = gears
        d["gear_const"] = gear_const
        d["p_net_roll"] = p_net_roll
        d["p_net_roll_dyn"] = p_net_roll_dyn
        d["grid_idx"] = g_idx

        if gps_only_mode:
            if steer_is_derived:
                straight_ok = (np.abs(a_lat) <= 0.20) & (np.abs(ay_gps) <= 0.16) & (np.abs(steer) <= 11.0)
            else:
                straight_ok = (np.abs(a_lat) <= 0.20) & (np.abs(steer) <= 11.0)
            if sample_rate_hz >= 15.0:
                lat_roll_max = pd.Series(np.abs(a_lat)).rolling(wot_win, center=True, min_periods=1).max().to_numpy()
                straight_ok = straight_ok & (lat_roll_max <= 0.32)
        else:
            if obd_speed_fused and lat_g_is_mapped:
                lat_roll_obd = pd.Series(np.abs(a_lat)).rolling(wot_win, center=True, min_periods=1).max().to_numpy()
                straight_ok = (np.abs(a_lat) <= 0.22) & (lat_roll_obd <= 0.34)
            elif steer_is_derived:
                straight_ok = (np.abs(a_lat) <= 0.22) & (np.abs(ay_gps) <= 0.18) & (np.abs(steer) <= 12.0)
            else:
                straight_ok = (np.abs(a_lat) <= 0.22) & (np.abs(steer) <= 12.0)

            if sample_rate_hz >= 15.0:
                # Reject S-curve zero-crossings (Sonoma Esses) & localized overhead-bridge GNSS multipath spikes
                lat_roll_max = pd.Series(np.abs(a_lat)).rolling(wot_win, center=True, min_periods=1).max().to_numpy()
                rpm_sm = pd.Series(d["rpm"].to_numpy()).rolling(v_win, center=True, min_periods=1).mean().to_numpy()
                drpm_dt = np.gradient(rpm_sm, dt_nom)
                r_gear_arr = np.vectorize(lambda g: gear_ratio_map.get(int(g), 0.0))(gears)
                dv_mech_dt = np.where(r_gear_arr > 1.0, drpm_dt / np.maximum(r_gear_arr * 3.6, 1.0), dv_dt)
                mech_tol = 2.0 if is_stepped_obd_rpm else 0.55
                straight_ok = straight_ok & (lat_roll_max <= 0.35) & (np.abs(dv_dt - dv_mech_dt) <= mech_tol)
            elif sample_rate_hz >= 8.0:
                # Reject localized overhead-bridge GNSS multipath velocity dips/rebounds on 10 Hz logs
                rpm_sm = pd.Series(d["rpm"].to_numpy()).rolling(wot_win, center=True, min_periods=1).mean().to_numpy()
                drpm_dt = np.gradient(rpm_sm, dt_nom)
                r_gear_arr = np.vectorize(lambda g: gear_ratio_map.get(int(g), 0.0))(gears)
                dv_mech_dt = np.where(r_gear_arr > 1.0, drpm_dt / np.maximum(r_gear_arr * 3.6, 1.0), dv_dt)
                straight_ok = straight_ok & (np.abs(dv_dt - dv_mech_dt) <= 2.0)

        wot_valid = (
            tps_brk_ok
            & gear_const
            & (sats >= min_req_sats)
            & straight_ok
            & ((dv_dt > 0.25) if tps_is_fallback else True)
        )
        if is_in_window:
            wot_valid_except_sats = (
                tps_brk_ok
                & gear_const
                & straight_ok
                & ((dv_dt > 0.25) if tps_is_fallback else True)
            )
            window_wot_rejected_for_sats_only += int(np.sum(wot_valid_except_sats & (sats < min_req_sats)))

        wot_cnt = int(np.sum(wot_valid)) if is_session_fly else 0
        if is_session_fly and wot_cnt > 0:
            wot_df_lap = pd.DataFrame({
                "lap": ln,
                "rpm": d["rpm"].to_numpy()[wot_valid],
                "v_ms": v_ms[wot_valid],
                "aero_q": aero_q[wot_valid],
                "hdg_sin": hdg_sin_arr[wot_valid],
                "hdg_cos": hdg_cos_arr[wot_valid],
                "gps_v_dev_pct": gps_v_dev_pct[wot_valid],
                "lat_g": a_lat[wot_valid],
                "gear": gears[wot_valid],
                "p_net_roll": p_net_roll[wot_valid],
                "p_net_roll_dyn": p_net_roll_dyn[wot_valid],
                "grid_idx": g_idx[wot_valid],
            })
            all_session_wot_rows.append(wot_df_lap)
            if is_in_window:
                wot_rows.append(wot_df_lap)
        elif not is_session_fly and not has_declared_gears and not gps_only_mode:
            aux_mid_valid = (
                wot_valid
                & (dist_to_grid <= 18.0)
                & (np.abs(a_lat) <= 0.20)
                & (np.abs(steer) <= 10.0)
                & (dv_dt > 0.25)
                & (v_ms >= 14.0)
            )
            if np.any(aux_mid_valid):
                aux_nonfly_wot_rows.append(pd.DataFrame({
                    "lap": ln,
                    "rpm": d["rpm"].to_numpy()[aux_mid_valid],
                    "v_ms": v_ms[aux_mid_valid],
                    "aero_q": aero_q[aux_mid_valid],
                    "hdg_sin": hdg_sin_arr[aux_mid_valid],
                    "hdg_cos": hdg_cos_arr[aux_mid_valid],
                    "gps_v_dev_pct": gps_v_dev_pct[aux_mid_valid],
                    "lat_g": a_lat[aux_mid_valid],
                    "gear": gears[aux_mid_valid],
                    "p_net_roll": p_net_roll[aux_mid_valid],
                    "p_net_roll_dyn": p_net_roll_dyn[aux_mid_valid],
                    "grid_idx": g_idx[aux_mid_valid],
                }))

        if is_in_window:
            flying_dfs.append(d)
            if wot_cnt > 0:
                valid_gidx = g_idx[wot_valid]
                valid_gears = gears[wot_valid]
                for st_i, gg in zip(valid_gidx, valid_gears):
                    station_wot_counts[st_i] += 1
                    station_gear_sum[st_i].append(int(gg))

        dist_err_pct = ((m["int_v_m"] - m["gps_m"]) / max(m["gps_m"], 1.0)) * 100.0
        top_kmh = float(np.nanmax(d["velocity_kmh"].to_numpy()))
        lap_summaries.append(LapSummary(
            lap_number=ln,
            is_flying=is_session_fly,
            is_golden=(ln == golden_lap_num),
            lap_time_s=round(m["dur"], 2),
            lap_time_formatted=format_lap_time(m["dur"]),
            gps_distance_m=round(m["gps_m"], 1),
            integrated_v_distance_m=round(m["int_v_m"], 1),
            distance_error_pct=round(dist_err_pct, 3),
            avg_satellites=round(float(d["satellites"].mean()), 1),
            fuel_level_pct=round(lap_fuel_pct, 1) if lap_fuel_pct is not None else None,
            estimated_mass_lbs=round(est_mass_lbs, 1),
            wot_sample_count=wot_cnt,
            top_speed_kmh=round(top_kmh, 1),
            top_speed_mph=round(top_kmh / 1.609344, 1),
        ))

    if not wot_rows and not gps_only_mode:
        # Fallback if a tampered TPS-spoofed log suppressed all >=95% TPS samples:
        # Harvest kinematic straightaway samples so we still reconstruct the curve AND trigger GATE-01!
        for d in flying_dfs:
            kin_valid = (
                d["gear_const"].to_numpy(dtype=bool)
                & (d["satellites"].to_numpy() >= min_req_sats)
                & (np.abs(d["lat_g"].to_numpy()) <= 0.22)
                & (np.abs(d["steer_deg"].to_numpy()) <= 12.0)
                & (d["dv_dt"].to_numpy() > 0.20)
            )
            if np.any(kin_valid):
                wot_rows.append(pd.DataFrame({
                    "lap": int(d["lap_col"].iloc[0]) if "lap_col" in d and pd.notna(d["lap_col"].iloc[0]) else 1,
                    "rpm": d["rpm"].to_numpy()[kin_valid],
                    "v_ms": d["v_ms"].to_numpy()[kin_valid],
                    "aero_q": d["aero_q"].to_numpy()[kin_valid],
                    "hdg_sin": d["hdg_sin"].to_numpy()[kin_valid],
                    "hdg_cos": d["hdg_cos"].to_numpy()[kin_valid],
                    "gps_v_dev_pct": d["gps_v_dev_pct"].to_numpy()[kin_valid],
                    "lat_g": d["lat_g"].to_numpy()[kin_valid],
                    "gear": d["gear_est"].to_numpy()[kin_valid],
                    "p_net_roll": d["p_net_roll"].to_numpy()[kin_valid],
                    "p_net_roll_dyn": d["p_net_roll_dyn"].to_numpy()[kin_valid],
                    "grid_idx": d["grid_idx"].to_numpy()[kin_valid],
                }))

    empty_wot_cols = ["lap", "rpm", "v_ms", "aero_q", "hdg_sin", "hdg_cos", "gps_v_dev_pct", "lat_g", "gear", "p_net_roll", "p_net_roll_dyn", "grid_idx"]
    all_wot = pd.concat(wot_rows, ignore_index=True) if wot_rows else pd.DataFrame(columns=empty_wot_cols)
    all_session_wot = pd.concat(all_session_wot_rows, ignore_index=True) if all_session_wot_rows else all_wot.copy()

    if len(all_wot) == 0 and window_wot_rejected_for_sats_only > 0:
        raise ValueError(WEAK_GPS_NO_WOT_ERROR)

    min_wot_samples = compute_min_wot_samples(sample_rate_hz)
    if len(all_session_wot) < min_wot_samples:
        wot_dur_s = len(all_session_wot) / max(float(sample_rate_hz), 1.0)
        mapper_note = (
            ' If your log uses custom RPM headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
            if gps_only_mode
            else ""
        )
        raise ValueError(
            f"Insufficient full-throttle (WOT) data for statistical relevance: found {len(all_session_wot)} "
            f"clean straightaway WOT samples ({wot_dur_s:.1f}s at {sample_rate_hz:g} Hz), minimum {min_wot_samples} "
            f"required (~{MIN_WOT_DURATION_S:.0f}s of full-throttle pulls). Please upload a multi-lap session with "
            f"more full-throttle straightaway pulls.{mapper_note}"
        )

    if len(all_wot) == 0:
        raise ValueError(
            "No clean straightaway full-throttle (WOT) samples found in the selected lap window."
        )

    def _p99_sorted(vals: np.ndarray) -> float:
        s_v = np.sort(vals[np.isfinite(vals)])
        return float(s_v[min(len(s_v) - 1, int(len(s_v) * 0.99))]) if len(s_v) > 0 else 0.0

    w_kg_to_whp = (m_kg / W_PER_HP) * sae_cf
    crank_mult = 1.0 / (1.0 - chassis.drivetrain_loss_pct / 100.0)

    if gps_only_mode:
        # 5 & 6 (GPS-Only Mode): Anchor road-load drag to reference/Photo Cd*A prior & reconstruct 5-mph WHP curve
        k_aero_unconstrained = k_aero_prior
        k_aero_fitted = k_aero_prior
        k_aero_se = 0.000010
        fitted_cda_m2 = effective_cda_m2

        all_wot["p_wheel_fitted"] = all_wot["p_net_roll"] + k_aero_fitted * all_wot["aero_q"]
        all_wot["p_wheel_prior"] = all_wot["p_wheel_fitted"]

        min_v_mph = float(np.nanmin(all_wot["rpm"].to_numpy()))
        max_v_mph = _p99_sorted(all_wot["rpm"].to_numpy())
        rpm_full_lo = max(40, int(math.floor(min_v_mph / 5.0) * 5))
        rpm_top_edge = min(185, max(rpm_full_lo + 15, int(math.ceil((max_v_mph + 2.5) / 5.0) * 5)))
        rpm_cal_lo = max(rpm_full_lo, rpm_top_edge - 45)

        full_centers = list(range(int(rpm_full_lo), int(rpm_top_edge) + 1, 5))
        full_edges = np.array([c - 2.5 for c in full_centers] + [full_centers[-1] + 2.5], dtype=float)
        all_wot["full_bin"] = pd.cut(all_wot["rpm"], bins=full_edges, labels=full_centers, right=False)
        wot_binned = all_wot.dropna(subset=["full_bin"]).copy()

        _pop_centers = [c for c in full_centers if int((wot_binned["full_bin"] == c).sum()) >= 10]
        if len(_pop_centers) >= 3:
            _top_b = _pop_centers[-1]
            _prev_b = _pop_centers[-2]
            _prev2_b = _pop_centers[-3]
            _sub_top = wot_binned[wot_binned["full_bin"] == _top_b]
            _sub_prev = wot_binned[wot_binned["full_bin"] == _prev_b]
            _sub_prev2 = wot_binned[wot_binned["full_bin"] == _prev2_b]
            _h_top = float(np.hypot(_sub_top["hdg_sin"].mean(), _sub_top["hdg_cos"].mean()))
            _m_top = float(_sub_top["p_wheel_fitted"].mean())
            _m_plat = float(
                (_sub_prev["p_wheel_fitted"].sum() + _sub_prev2["p_wheel_fitted"].sum())
                / max(len(_sub_prev) + len(_sub_prev2), 1)
            )
            if _h_top >= 0.90 and len(_sub_top) < 0.80 * len(_sub_prev) and _m_top > _m_plat:
                _w_keep = max(0.0, min(1.0, (1.0 - _h_top) / 0.10))
                _delta_top = (_m_top - _m_plat) * (1.0 - _w_keep)
                wot_binned.loc[wot_binned["full_bin"] == _top_b, "p_wheel_fitted"] -= _delta_top
                all_wot.loc[all_wot["full_bin"] == _top_b, "p_wheel_fitted"] -= _delta_top

        grp_all = wot_binned.groupby("full_bin", observed=True)["p_wheel_fitted"].agg(["count", "mean", "std"])
        if len(grp_all) == 0 or int(grp_all["count"].max()) == 0:
            raise ValueError("Insufficient full-throttle straightaway speed coverage found to reconstruct a wheel horsepower curve.")

        max_bin_cnt = int(grp_all["count"].max())
        min_curve_cnt = max(8, _round_half_up(0.08 * max_bin_cnt))
        min_peak_cnt = max(12, _round_half_up(0.12 * max_bin_cnt))

        grp_se = grp_all["std"].fillna(4.0) / np.sqrt(np.maximum(grp_all["count"], 1))
        curve_mask = (grp_all["count"] >= min_curve_cnt) & ~(
            (grp_all["count"] < 0.20 * max_bin_cnt) & (grp_se > 3.0)
        )
        if int(curve_mask.sum()) < 3:
            curve_mask = grp_all["count"] >= 3
        if int(curve_mask.sum()) == 0:
            curve_mask = grp_all["count"] >= 1
        grp_curve = grp_all[curve_mask]

        pop_bins = grp_curve[grp_curve["count"] >= min_peak_cnt]
        if len(pop_bins) == 0:
            pop_bins = grp_curve
        if len(pop_bins) == 0:
            raise ValueError("Insufficient full-throttle straightaway speed coverage found to reconstruct a wheel horsepower curve.")

        peak_rpm_bin = int(pop_bins["mean"].idxmax())
        peak_spec_w_kg = float(grp_all.loc[peak_rpm_bin, "mean"])
        peak_spec_se = float(grp_all.loc[peak_rpm_bin, "std"] / np.sqrt(max(grp_all.loc[peak_rpm_bin, "count"], 1)))
        if np.isnan(peak_spec_se):
            peak_spec_se = 0.5

        nasa_6pt_rpms = [peak_rpm_bin + offset for offset in (-20, -15, -10, -5, 0, 5)]
        dyno_bins = []
        valid_x_rpm = []
        valid_y_spec = []
        valid_se_spec = []

        for b_mph in full_centers:
            if b_mph not in grp_curve.index:
                continue
            cnt = int(grp_curve.loc[b_mph, "count"])
            if cnt == 0:
                continue
            mean_spec = float(grp_curve.loc[b_mph, "mean"])
            std_spec = float(grp_curve.loc[b_mph, "std"]) if cnt > 1 else 4.0
            se_spec = std_spec / np.sqrt(cnt)
            sub_b = wot_binned[wot_binned["full_bin"] == b_mph]
            v_mean_b = float(sub_b["v_ms"].mean())
            v_cube_b = float((sub_b["v_ms"] ** 3).mean())
            h_sin_b = float(sub_b["hdg_sin"].mean())
            h_cos_b = float(sub_b["hdg_cos"].mean())
            whp = mean_spec * w_kg_to_whp
            ci_half = 1.96 * se_spec * w_kg_to_whp
            bhp_val = whp * crank_mult
            dyno_bins.append(DynoBinPoint(
                rpm=b_mph,
                p_spec_w_kg=round(mean_spec, 2),
                p_spec_se_w_kg=round(se_spec, 2),
                whp=round(whp, 1),
                whp_ci_low=round(whp - ci_half, 1),
                whp_ci_high=round(whp + ci_half, 1),
                bhp=round(bhp_val, 1),
                wtq_lbft=None,
                wtq_ci_low=None,
                wtq_ci_high=None,
                ctq_lbft=None,
                sample_count=cnt,
                is_nasa_6pt=(b_mph in nasa_6pt_rpms),
                v_mean_ms=round(v_mean_b, 3),
                v_cube_mean=round(v_cube_b, 2),
                hdg_sin=round(h_sin_b, 4),
                hdg_cos=round(h_cos_b, 4),
                gear3_whp=None,
                gear3_wtq=None,
                gear3_count=0,
                gear4_whp=None,
                gear4_wtq=None,
                gear4_count=0,
                gear5_whp=None,
                gear5_wtq=None,
                gear5_count=0,
            ))
            valid_x_rpm.append(float(b_mph))
            valid_y_spec.append(mean_spec)
            valid_se_spec.append(se_spec)

        fly_pchip_y = PchipInterpolator(valid_x_rpm, valid_y_spec) if len(valid_x_rpm) >= 3 else None
        nasa_6pt_specs = []
        for r in nasa_6pt_rpms:
            if r in grp_curve.index and int(grp_curve.loc[r, "count"]) >= 1:
                nasa_6pt_specs.append(float(grp_curve.loc[r, "mean"]))
            elif fly_pchip_y is not None:
                nasa_6pt_specs.append(float(fly_pchip_y(np.clip(r, min(valid_x_rpm), max(valid_x_rpm)))))
        nasa_6pt_spec_w_kg = float(np.mean(nasa_6pt_specs)) if nasa_6pt_specs else peak_spec_w_kg

        dyno_smooth = []
        if len(valid_x_rpm) >= 3:
            pchip_y = PchipInterpolator(valid_x_rpm, valid_y_spec)
            pchip_se = PchipInterpolator(valid_x_rpm, valid_se_spec)
            r_min = int(min(valid_x_rpm))
            r_max = int(max(valid_x_rpm))
            for r_1 in range(r_min, r_max + 1, 1):
                sp = float(pchip_y(r_1))
                se = max(0.2, float(pchip_se(r_1)))
                whp = sp * w_kg_to_whp
                ci = 1.96 * se * w_kg_to_whp
                bhp_1 = whp * crank_mult
                dyno_smooth.append(InterpolatedDynoPoint(
                    rpm=r_1,
                    p_spec_w_kg=round(sp, 2),
                    whp=round(whp, 1),
                    whp_ci_low=round(whp - ci, 1),
                    whp_ci_high=round(whp + ci, 1),
                    bhp=round(bhp_1, 1),
                    wtq_lbft=None,
                    wtq_ci_low=None,
                    wtq_ci_high=None,
                    ctq_lbft=None,
                    is_nasa_6pt=(r_1 in nasa_6pt_rpms),
                ))
        elif len(dyno_bins) >= 1:
            for b in dyno_bins:
                dyno_smooth.append(InterpolatedDynoPoint(
                    rpm=b.rpm,
                    p_spec_w_kg=b.p_spec_w_kg,
                    whp=b.whp,
                    whp_ci_low=b.whp_ci_low,
                    whp_ci_high=b.whp_ci_high,
                    bhp=b.bhp,
                    wtq_lbft=None,
                    wtq_ci_low=None,
                    wtq_ci_high=None,
                    ctq_lbft=None,
                    is_nasa_6pt=b.is_nasa_6pt,
                ))

        scatter_lo = float(rpm_full_lo) - 2.5
        scatter_hi = float(rpm_top_edge) + 2.5
        scatter_source = all_wot
    else:
        max_wot_rpm = _p99_sorted(all_wot["rpm"].to_numpy())
        for g_chk in (3, 4):
            g_rpms = all_wot.loc[all_wot["gear"] == g_chk, "rpm"].to_numpy()
            if len(g_rpms) >= 25:
                max_wot_rpm = max(max_wot_rpm, _p99_sorted(g_rpms))

        has_declared_gears = bool(chassis.declared_gear_ratios)
        if max_wot_rpm < 6100.0:
            rpm_top_edge = max(3500, int(np.ceil(max_wot_rpm / 250.0) * 250))
            rpm_full_lo = max(1500, rpm_top_edge - 3000)
            rpm_cal_lo = max(1750, rpm_top_edge - 2500)
        elif max_wot_rpm < 6800.0:
            if has_declared_gears:
                rpm_top_edge = 6750
                rpm_full_lo = 3500
                rpm_cal_lo = 5250
            else:
                rpm_top_edge = min(6750, max(6250, int(np.ceil(max_wot_rpm / 250.0) * 250)))
                rpm_full_lo = 3500
                rpm_cal_lo = 4500
        elif not has_declared_gears and max_wot_rpm >= 7850.0:
            rpm_top_edge = min(9000, max(8000, int(math.floor((max_wot_rpm + 100.0) / 250.0) * 250)))
            rpm_full_lo = 4750
            rpm_cal_lo = 5250
        else:
            rpm_top_edge = 7750
            rpm_full_lo = 4750
            rpm_cal_lo = 5250

        # 5. Simultaneous Multi-Gear OLS Drag & Power Solver across 250-RPM bins
        cal = all_wot[(all_wot["rpm"] >= float(rpm_cal_lo)) & (all_wot["rpm"] < float(rpm_top_edge))].copy()

        # Prefer Gears 3 & 4 for k_aero regression when both are well-populated across >= 2 shared RPM bins,
        # avoiding single-chute 5th-gear directional wind bias on road courses; on unlisted close-ratio 7/8-speed
        # cars (not has_declared_gears), include Gear 5 too when G4/G5 share >= 2 bins across multiple headings.
        cal_g34 = cal[cal["gear"].isin([3, 4])].copy()
        bins_cal = np.arange(rpm_cal_lo, rpm_top_edge + 1, 250)
        use_g34 = False
        if len(cal_g34) >= 30 and int((cal_g34["gear"] == 3).sum()) >= 15 and int((cal_g34["gear"] == 4).sum()) >= 15:
            cal_g34["rbin"] = pd.cut(cal_g34["rpm"], bins=bins_cal, labels=bins_cal[:-1] + 125, right=False).astype(int)
            shared_bins = [
                b for b in sorted(cal_g34["rbin"].unique())
                if int(((cal_g34["rbin"] == b) & (cal_g34["gear"] == 3)).sum()) >= 5
                and int(((cal_g34["rbin"] == b) & (cal_g34["gear"] == 4)).sum()) >= 5
            ]
            if len(shared_bins) >= 2:
                use_g34 = True

        include_g5_close_ratio = False
        if use_g34 and not has_declared_gears:
            cal_g5 = cal[cal["gear"] == 5]
            if len(cal_g5) >= 20 and int((cal["gear"] == 4).sum()) >= 20:
                g5_hdg_conc = float(np.hypot(cal_g5["hdg_sin"].mean(), cal_g5["hdg_cos"].mean()))
                if g5_hdg_conc < 0.82:
                    cal_g45 = cal[cal["gear"].isin([4, 5])].copy()
                    cal_g45["rbin"] = pd.cut(cal_g45["rpm"], bins=bins_cal, labels=bins_cal[:-1] + 125, right=False).astype(int)
                    shared_45 = [
                        b for b in sorted(cal_g45["rbin"].unique())
                        if int(((cal_g45["rbin"] == b) & (cal_g45["gear"] == 4)).sum()) >= 5
                        and int(((cal_g45["rbin"] == b) & (cal_g45["gear"] == 5)).sum()) >= 5
                    ]
                    if len(shared_45) >= 2:
                        include_g5_close_ratio = True

        cal_ols = (
            cal[cal["gear"].isin([3, 4, 5])].copy()
            if include_g5_close_ratio
            else (cal_g34 if use_g34 else cal.copy())
        )
        if len(cal_ols) >= 20 and cal_ols["gear"].nunique() >= 2:
            if "rbin" not in cal_ols.columns:
                cal_ols["rbin"] = pd.cut(cal_ols["rpm"], bins=bins_cal, labels=bins_cal[:-1] + 125, right=False).astype(int)
            bvals = sorted(cal_ols["rbin"].unique())
            X_bins = np.column_stack([(cal_ols["rbin"].to_numpy() == b).astype(float) for b in bvals])
            X = np.column_stack([X_bins, -cal_ols["aero_q"].to_numpy()])
            y = cal_ols["p_net_roll"].to_numpy()
            beta, *_ = np.linalg.lstsq(X, y, rcond=None)
            k_aero_unconstrained = float(beta[-1])
            n_obs, n_par = X.shape
            if n_obs > n_par:
                s2 = float(np.sum((y - X @ beta) ** 2) / (n_obs - n_par))
                try:
                    cov = s2 * np.linalg.inv(X.T @ X)
                    k_aero_se = float(np.sqrt(max(cov[-1, -1], 0.0)))
                except np.linalg.LinAlgError:
                    k_aero_se = 0.000010
            else:
                k_aero_se = 0.000010
        else:
            k_aero_unconstrained = k_aero_prior
            k_aero_se = 0.000010

        is_stock_spec_override = has_vision_override and bool(
            vision_override_label and "Stock Spec" in vision_override_label
        )
        if bound_cda_prior:
            clamped_k = float(np.clip(k_aero_unconstrained, (1.0 - bound_pct) * k_aero_prior, (1.0 + bound_pct) * k_aero_prior))
            if is_stock_spec_override:
                sig_prior = max(bound_pct, 0.08) * max(k_aero_prior, 1e-6)
                sig_ols = max(k_aero_se, 0.04 * max(k_aero_prior, 1e-6))
                w_data = min(0.80, max(0.15, (sig_prior ** 2) / ((sig_prior ** 2) + (sig_ols ** 2))))
                k_aero_fitted = float((1.0 - w_data) * k_aero_prior + w_data * clamped_k)
            elif has_vision_override:
                k_aero_fitted = float(0.65 * k_aero_prior + 0.35 * clamped_k)
            else:
                k_aero_fitted = float(0.35 * k_aero_prior + 0.65 * clamped_k)
        else:
            k_aero_fitted = max(0.0, k_aero_unconstrained)

        fitted_cda_m2 = (k_aero_fitted * m_kg) / (0.5 * rho_air)

        all_wot["p_wheel_fitted"] = all_wot["p_net_roll"] + k_aero_fitted * all_wot["aero_q"]
        all_wot["p_wheel_prior"] = all_wot["p_net_roll"] + k_aero_prior * all_wot["aero_q"]

        # Harmonize opposing-straight directional wind residual on closed-loop circuits when 5th-gear upshifts
        # partition low-RPM (5th gear, headwind-depressed) and high-RPM (4th gear, tailwind-inflated) pulls onto opposite headings.
        _g5_wot_cnt = int((all_wot["gear"] == 5).sum())
        if is_closed_loop and wind_mph_clean < 6.0 and _g5_wot_cnt >= 15 and len(all_wot) >= 60 and rpm_cal_lo >= 5000:
            _cal_mask = (all_wot["rpm"] >= float(rpm_cal_lo)) & (all_wot["rpm"] < float(rpm_top_edge))
            _cal_df = all_wot[_cal_mask].copy()
            _g5_sub = _cal_df[_cal_df["gear"] == 5]
            _g4_hi_sub = _cal_df[(_cal_df["gear"] == 4) & (_cal_df["rpm"] >= float(rpm_top_edge - 750))]
            _g5_headwind_depressed = (
                len(_g5_sub) >= 15
                and len(_g4_hi_sub) >= 20
                and float((_g5_sub["p_wheel_fitted"] / _g5_sub["rpm"]).mean())
                < 1.10 * float((_g4_hi_sub["p_wheel_fitted"] / _g4_hi_sub["rpm"]).mean())
            )
            if len(_cal_df) >= 40 and _g5_headwind_depressed:
                _edges_h = np.arange(rpm_cal_lo, rpm_top_edge + 1, 250)
                _cal_df["hbin"] = pd.cut(_cal_df["rpm"], bins=_edges_h, labels=_edges_h[:-1] + 125, right=False).astype(int)
                _bvals_h = sorted(_cal_df["hbin"].unique())
                _bin_hdgs = [
                    (
                        float(_cal_df.loc[_cal_df["hbin"] == b, "hdg_cos"].mean()),
                        float(_cal_df.loc[_cal_df["hbin"] == b, "hdg_sin"].mean()),
                    )
                    for b in _bvals_h
                    if int((_cal_df["hbin"] == b).sum()) >= 10
                ]
                _min_dot = min(
                    (
                        h1[0] * h2[0] + h1[1] * h2[1]
                        for i, h1 in enumerate(_bin_hdgs)
                        for h2 in _bin_hdgs[i + 1 :]
                    ),
                    default=1.0,
                )
                if len(_bvals_h) >= 3 and _min_dot < -0.15:
                    _k_eff = max(k_aero_fitted, 0.00025)
                    _v2_cal = _cal_df["v_ms"].to_numpy() ** 2
                    _zc_cal = -2.0 * _k_eff * _v2_cal * _cal_df["hdg_cos"].to_numpy()
                    _zs_cal = -2.0 * _k_eff * _v2_cal * _cal_df["hdg_sin"].to_numpy()
                    _Xb = np.column_stack([(_cal_df["hbin"].to_numpy() == b).astype(float) for b in _bvals_h])
                    _Xw = np.column_stack([_Xb, _zc_cal, _zs_cal])
                    _yw = _cal_df["p_wheel_fitted"].to_numpy()
                    _reg = np.zeros((_Xw.shape[1], _Xw.shape[1]))
                    _reg[-2, -2] = 60.0
                    _reg[-1, -1] = 60.0
                    try:
                        _bw = np.linalg.solve(_Xw.T @ _Xw + _reg, _Xw.T @ _yw)
                        _wn = float(_bw[-2])
                        _we = float(_bw[-1])
                        _wmag = float(np.hypot(_wn, _we))
                        if _wmag > 3.5 and _wmag > 0:
                            _wn *= 3.5 / _wmag
                            _we *= 3.5 / _wmag
                        _w_corr = _wn * _zc_cal + _we * _zs_cal
                        all_wot.loc[_cal_mask, "p_wheel_fitted"] = all_wot.loc[_cal_mask, "p_wheel_fitted"].to_numpy() - _w_corr
                        all_wot.loc[_cal_mask, "p_wheel_prior"] = all_wot.loc[_cal_mask, "p_wheel_prior"].to_numpy() - _w_corr
                    except np.linalg.LinAlgError:
                        pass

        # 6. Reconstruct 250-RPM Bins (4,750–7,750 RPM standard, or adapted low-RPM window)
        full_edges = np.arange(rpm_full_lo, rpm_top_edge + 1, 250)
        full_centers = [int(c) for c in (full_edges[:-1] + 125)]
        all_wot["full_bin"] = pd.cut(all_wot["rpm"], bins=full_edges, labels=full_centers, right=False)
        wot_binned = all_wot.dropna(subset=["full_bin"]).copy()

        # Spatially-degenerate single-heading top-RPM tail-bin regularization
        _pop_centers = [c for c in full_centers if int((wot_binned["full_bin"] == c).sum()) >= 10]
        if len(_pop_centers) >= 3:
            _top_b = _pop_centers[-1]
            _prev_b = _pop_centers[-2]
            _prev2_b = _pop_centers[-3]
            _sub_top = wot_binned[wot_binned["full_bin"] == _top_b]
            _sub_prev = wot_binned[wot_binned["full_bin"] == _prev_b]
            _sub_prev2 = wot_binned[wot_binned["full_bin"] == _prev2_b]
            _h_top = float(np.hypot(_sub_top["hdg_sin"].mean(), _sub_top["hdg_cos"].mean()))
            _m_top = float(_sub_top["p_wheel_fitted"].mean())
            _m_plat = float(
                (_sub_prev["p_wheel_fitted"].sum() + _sub_prev2["p_wheel_fitted"].sum())
                / max(len(_sub_prev) + len(_sub_prev2), 1)
            )
            if _h_top >= 0.90 and len(_sub_top) < 0.80 * len(_sub_prev) and _m_top > _m_plat:
                _w_keep = max(0.0, min(1.0, (1.0 - _h_top) / 0.10))
                _delta_top = (_m_top - _m_plat) * (1.0 - _w_keep)
                wot_binned.loc[wot_binned["full_bin"] == _top_b, "p_wheel_fitted"] -= _delta_top
                all_wot.loc[all_wot["full_bin"] == _top_b, "p_wheel_fitted"] -= _delta_top

        grp_all = wot_binned.groupby("full_bin", observed=True)["p_wheel_fitted"].agg(["count", "mean", "std"])
        grp_gear = wot_binned.pivot_table(
            index="full_bin", columns="gear", values="p_wheel_fitted", aggfunc=["count", "mean"], observed=True
        )

        # Determine Peak RPM bin among populated bins (>= 10 samples)
        pop_bins = grp_all[grp_all["count"] >= 10]
        if len(pop_bins) == 0:
            pop_bins = grp_all[grp_all["count"] >= 1]
        if len(pop_bins) == 0:
            raise ValueError(
                "Insufficient full-throttle RPM coverage found to reconstruct a wheel horsepower curve."
            )
        peak_rpm_bin = int(pop_bins["mean"].idxmax())
        peak_spec_w_kg = float(grp_all.loc[peak_rpm_bin, "mean"])
        peak_spec_se = float(grp_all.loc[peak_rpm_bin, "std"] / np.sqrt(max(grp_all.loc[peak_rpm_bin, "count"], 1)))
        if np.isnan(peak_spec_se):
            peak_spec_se = 0.5

        # NASA 6-Point Avg RPMs per Section 4.4 & 7: Peak - 2000, -1500, -1000, -500, Peak, Peak + 500
        nasa_6pt_rpms = [peak_rpm_bin + offset for offset in (-2000, -1500, -1000, -500, 0, 500)]

        dyno_bins = []
        valid_x_rpm = []
        valid_y_spec = []
        valid_se_spec = []

        for b_rpm in full_centers:
            if b_rpm not in grp_all.index:
                continue
            cnt = int(grp_all.loc[b_rpm, "count"])
            if cnt == 0:
                continue
            mean_spec = float(grp_all.loc[b_rpm, "mean"])
            std_spec = float(grp_all.loc[b_rpm, "std"]) if cnt > 1 else 4.0
            se_spec = std_spec / np.sqrt(cnt)

            sub_b = wot_binned[wot_binned["full_bin"] == b_rpm]
            v_mean_b = float(sub_b["v_ms"].mean())
            v_cube_b = float((sub_b["v_ms"] ** 3).mean())
            h_sin_b = float(sub_b["hdg_sin"].mean())
            h_cos_b = float(sub_b["hdg_cos"].mean())

            whp = mean_spec * w_kg_to_whp
            ci_half = 1.96 * se_spec * w_kg_to_whp

            def _gear_val(g_num: int) -> Tuple[Optional[float], int, Optional[float], Optional[float]]:
                if ("count", g_num) in grp_gear.columns and b_rpm in grp_gear.index:
                    gc = grp_gear.loc[b_rpm, ("count", g_num)]
                    if pd.notna(gc) and int(gc) >= 3:
                        gm = float(grp_gear.loc[b_rpm, ("mean", g_num)])
                        sub_g = sub_b[sub_b["gear"] == g_num]
                        gs = round(float(sub_g["hdg_sin"].mean()), 4) if len(sub_g) > 0 else None
                        gco = round(float(sub_g["hdg_cos"].mean()), 4) if len(sub_g) > 0 else None
                        return round(gm * w_kg_to_whp, 1), int(gc), gs, gco
                return None, 0, None, None

            g3_w, g3_c, g3_hs, g3_hc = _gear_val(3)
            g4_w, g4_c, g4_hs, g4_hc = _gear_val(4)
            g5_w, g5_c, g5_hs, g5_hc = _gear_val(5)
            tq_factor = 5252.1131 / max(float(b_rpm), 1.0)
            bhp_val = whp * crank_mult

            dyno_bins.append(DynoBinPoint(
                rpm=b_rpm,
                p_spec_w_kg=round(mean_spec, 2),
                p_spec_se_w_kg=round(se_spec, 2),
                whp=round(whp, 1),
                whp_ci_low=round(whp - ci_half, 1),
                whp_ci_high=round(whp + ci_half, 1),
                bhp=round(bhp_val, 1),
                wtq_lbft=round(whp * tq_factor, 1),
                wtq_ci_low=round((whp - ci_half) * tq_factor, 1),
                wtq_ci_high=round((whp + ci_half) * tq_factor, 1),
                ctq_lbft=round(bhp_val * tq_factor, 1),
                sample_count=cnt,
                is_nasa_6pt=(b_rpm in nasa_6pt_rpms),
                v_mean_ms=round(v_mean_b, 3),
                v_cube_mean=round(v_cube_b, 2),
                hdg_sin=round(h_sin_b, 4),
                hdg_cos=round(h_cos_b, 4),
                gear3_whp=g3_w,
                gear3_wtq=round(g3_w * tq_factor, 1) if g3_w is not None else None,
                gear3_count=g3_c,
                gear3_hdg_sin=g3_hs,
                gear3_hdg_cos=g3_hc,
                gear4_whp=g4_w,
                gear4_wtq=round(g4_w * tq_factor, 1) if g4_w is not None else None,
                gear4_count=g4_c,
                gear4_hdg_sin=g4_hs,
                gear4_hdg_cos=g4_hc,
                gear5_whp=g5_w,
                gear5_wtq=round(g5_w * tq_factor, 1) if g5_w is not None else None,
                gear5_count=g5_c,
                gear5_hdg_sin=g5_hs,
                gear5_hdg_cos=g5_hc,
            ))
            valid_x_rpm.append(float(b_rpm))
            valid_y_spec.append(mean_spec)
            valid_se_spec.append(se_spec)

        # Compute NASA 6-Point Avg strictly from primary flying-lap bins before any midrange torque backfill
        fly_pchip_y = PchipInterpolator(valid_x_rpm, valid_y_spec) if len(valid_x_rpm) >= 3 else None
        nasa_6pt_specs = []
        for r in nasa_6pt_rpms:
            if r in grp_all.index and int(grp_all.loc[r, "count"]) >= 1:
                nasa_6pt_specs.append(float(grp_all.loc[r, "mean"]))
            elif fly_pchip_y is not None:
                nasa_6pt_specs.append(float(fly_pchip_y(np.clip(r, min(valid_x_rpm), max(valid_x_rpm)))))
        nasa_6pt_spec_w_kg = float(np.mean(nasa_6pt_specs)) if nasa_6pt_specs else peak_spec_w_kg

        # Midrange Torque Backfill for unlisted ('other') vehicles:
        # Harvest clean straight-line WOT pulls below the flying-lap RPM floor from traffic/point-by,
        # warm-up, or cool-down laps (and pre-4,750 RPM flying pulls) using the solved k_aero_fitted & 25m grade spline.
        scatter_lo = 4750.0 if has_declared_gears else float(rpm_full_lo)
        scatter_hi = 7750.0 if has_declared_gears else float(rpm_top_edge)
        scatter_source = all_wot
        if not has_declared_gears and len(pop_bins) > 0:
            first_fly_pop_rpm = int(pop_bins.index.min())
            backfill_lo = min(int(rpm_full_lo), 3750)
            cand_centers = [
                c for c in range(backfill_lo + 125, first_fly_pop_rpm, 250)
                if (c not in grp_all.index or int(grp_all.loc[c, "count"]) < 10)
            ]
            if cand_centers:
                upper_cut = float(first_fly_pop_rpm - 125)
                mid_parts: List[pd.DataFrame] = []
                fly_low = all_wot[
                    (all_wot["rpm"] >= float(backfill_lo))
                    & (all_wot["rpm"] < upper_cut)
                    & (all_wot["p_wheel_fitted"] > 40.0)
                    & (all_wot["p_wheel_fitted"] < 320.0)
                ]
                if len(fly_low) > 0:
                    mid_parts.append(fly_low)
                if aux_nonfly_wot_rows:
                    aux_df = pd.concat(aux_nonfly_wot_rows, ignore_index=True)
                    aux_df["p_wheel_fitted"] = aux_df["p_net_roll"] + k_aero_fitted * aux_df["aero_q"]
                    aux_low = aux_df[
                        (aux_df["rpm"] >= float(backfill_lo))
                        & (aux_df["rpm"] < upper_cut)
                        & (aux_df["p_wheel_fitted"] > 40.0)
                        & (aux_df["p_wheel_fitted"] < 320.0)
                    ]
                    if len(aux_low) > 0:
                        mid_parts.append(aux_low)
                if mid_parts:
                    mid_pool = pd.concat(mid_parts, ignore_index=True)
                    min_sweep_pts = max(12, _round_half_up(1.2 * sample_rate_hz))
                    bins_with_2plus = sum(
                        1
                        for c in cand_centers
                        if int(((mid_pool["rpm"] >= c - 125) & (mid_pool["rpm"] < c + 125)).sum()) >= 2
                    )
                    if len(mid_pool) >= min_sweep_pts and bins_with_2plus >= 3:
                        added_any = False
                        by_rpm = {b.rpm: b for b in dyno_bins}
                        exact_spec_by_rpm = {int(r): s for r, s in zip(valid_x_rpm, valid_y_spec)}
                        exact_se_by_rpm = {int(r): se for r, se in zip(valid_x_rpm, valid_se_spec)}
                        for b_rpm in cand_centers:
                            strict_sub = mid_pool[(mid_pool["rpm"] >= b_rpm - 125) & (mid_pool["rpm"] < b_rpm + 125)]
                            if len(strict_sub) == 0:
                                continue
                            eval_sub = (
                                strict_sub
                                if len(strict_sub) >= 8
                                else mid_pool[(mid_pool["rpm"] >= b_rpm - 225) & (mid_pool["rpm"] < b_rpm + 225)]
                            )
                            cnt_m = len(eval_sub)
                            if cnt_m < 5:
                                continue
                            mean_spec_m = float(eval_sub["p_wheel_fitted"].mean())
                            std_spec_m = float(eval_sub["p_wheel_fitted"].std(ddof=1)) if cnt_m > 1 else 4.0
                            se_spec_m = std_spec_m / np.sqrt(cnt_m)
                            v_mean_m = float(eval_sub["v_ms"].mean())
                            v_cube_m = float((eval_sub["v_ms"] ** 3).mean())
                            h_sin_m = float(eval_sub["hdg_sin"].mean())
                            h_cos_m = float(eval_sub["hdg_cos"].mean())
                            whp_m = mean_spec_m * w_kg_to_whp
                            ci_half_m = 1.96 * se_spec_m * w_kg_to_whp
                            tq_factor_m = 5252.1131 / max(float(b_rpm), 1.0)
                            bhp_m = whp_m * crank_mult

                            def _mid_gear_val(g_num: int) -> Tuple[Optional[float], int, Optional[float], Optional[float]]:
                                sg = eval_sub[eval_sub["gear"] == g_num]
                                if len(sg) >= 3:
                                    gm = float(sg["p_wheel_fitted"].mean())
                                    return (
                                        round(gm * w_kg_to_whp, 1),
                                        int(len(sg)),
                                        round(float(sg["hdg_sin"].mean()), 4),
                                        round(float(sg["hdg_cos"].mean()), 4),
                                    )
                                return None, 0, None, None

                            g3_w, g3_c, g3_hs, g3_hc = _mid_gear_val(3)
                            g4_w, g4_c, g4_hs, g4_hc = _mid_gear_val(4)
                            g5_w, g5_c, g5_hs, g5_hc = _mid_gear_val(5)
                            by_rpm[b_rpm] = DynoBinPoint(
                                rpm=b_rpm,
                                p_spec_w_kg=round(mean_spec_m, 2),
                                p_spec_se_w_kg=round(se_spec_m, 2),
                                whp=round(whp_m, 1),
                                whp_ci_low=round(whp_m - ci_half_m, 1),
                                whp_ci_high=round(whp_m + ci_half_m, 1),
                                bhp=round(bhp_m, 1),
                                wtq_lbft=round(whp_m * tq_factor_m, 1),
                                wtq_ci_low=round((whp_m - ci_half_m) * tq_factor_m, 1),
                                wtq_ci_high=round((whp_m + ci_half_m) * tq_factor_m, 1),
                                ctq_lbft=round(bhp_m * tq_factor_m, 1),
                                sample_count=cnt_m,
                                is_nasa_6pt=(b_rpm in nasa_6pt_rpms),
                                v_mean_ms=round(v_mean_m, 3),
                                v_cube_mean=round(v_cube_m, 2),
                                hdg_sin=round(h_sin_m, 4),
                                hdg_cos=round(h_cos_m, 4),
                                gear3_whp=g3_w,
                                gear3_wtq=round(g3_w * tq_factor_m, 1) if g3_w is not None else None,
                                gear3_count=g3_c,
                                gear3_hdg_sin=g3_hs,
                                gear3_hdg_cos=g3_hc,
                                gear4_whp=g4_w,
                                gear4_wtq=round(g4_w * tq_factor_m, 1) if g4_w is not None else None,
                                gear4_count=g4_c,
                                gear4_hdg_sin=g4_hs,
                                gear4_hdg_cos=g4_hc,
                                gear5_whp=g5_w,
                                gear5_wtq=round(g5_w * tq_factor_m, 1) if g5_w is not None else None,
                                gear5_count=g5_c,
                                gear5_hdg_sin=g5_hs,
                                gear5_hdg_cos=g5_hc,
                            )
                            exact_spec_by_rpm[b_rpm] = mean_spec_m
                            exact_se_by_rpm[b_rpm] = se_spec_m
                            added_any = True
                        if added_any:
                            sorted_rpms = sorted(by_rpm.keys())
                            dyno_bins = [by_rpm[k] for k in sorted_rpms]
                            valid_x_rpm = [float(k) for k in sorted_rpms]
                            valid_y_spec = [exact_spec_by_rpm[k] for k in sorted_rpms]
                            valid_se_spec = [exact_se_by_rpm[k] for k in sorted_rpms]
                            scatter_lo = float(backfill_lo)
                            if aux_nonfly_wot_rows:
                                scatter_source = pd.concat([mid_pool, all_wot], ignore_index=True)

        # 50-RPM PCHIP Interpolated Curve
        dyno_smooth = []
        pchip_y = None
        if len(valid_x_rpm) >= 3:
            pchip_y = PchipInterpolator(valid_x_rpm, valid_y_spec)
            pchip_se = PchipInterpolator(valid_x_rpm, valid_se_spec)
            r_min = int(min(valid_x_rpm))
            r_max = int(max(valid_x_rpm))
            r_start = (r_min // 50) * 50
            for r_50 in range(r_start, r_max + 1, 50):
                if r_50 < r_min:
                    continue
                sp = float(pchip_y(r_50))
                se = max(0.2, float(pchip_se(r_50)))
                whp = sp * w_kg_to_whp
                ci = 1.96 * se * w_kg_to_whp
                bhp_50 = whp * crank_mult
                tq_f50 = 5252.1131 / max(float(r_50), 1.0)
                dyno_smooth.append(InterpolatedDynoPoint(
                    rpm=r_50,
                    p_spec_w_kg=round(sp, 2),
                    whp=round(whp, 1),
                    whp_ci_low=round(whp - ci, 1),
                    whp_ci_high=round(whp + ci, 1),
                    bhp=round(bhp_50, 1),
                    wtq_lbft=round(whp * tq_f50, 1),
                    wtq_ci_low=round((whp - ci) * tq_f50, 1),
                    wtq_ci_high=round((whp + ci) * tq_f50, 1),
                    ctq_lbft=round(bhp_50 * tq_f50, 1),
                    is_nasa_6pt=(r_50 in nasa_6pt_rpms),
                ))

    # Decimated real straightaway WOT pull scatter points (up to ~220 points across RPM/Speed band)
    scatter_band = scatter_source[
        (scatter_source["rpm"] >= scatter_lo)
        & (scatter_source["rpm"] <= scatter_hi)
        & (scatter_source["p_wheel_fitted"] > 40.0)
        & (scatter_source["p_wheel_fitted"] < 320.0)
    ]
    scatter_stride = max(1, len(scatter_band) // 220)
    wot_scatter_samples: List[WotScatterSample] = []
    for i in range(0, len(scatter_band), scatter_stride):
        row_s = scatter_band.iloc[i]
        rpm_s = _round_half_up(float(row_s["rpm"]))
        spec_s = float(row_s["p_wheel_fitted"])
        whp_s = spec_s * w_kg_to_whp
        wtq_s = 0.0 if gps_only_mode else (whp_s * 5252.1131) / max(float(rpm_s), 1.0)
        wot_scatter_samples.append(WotScatterSample(
            rpm=rpm_s,
            p_spec_w_kg=round(spec_s, 2),
            whp=round(whp_s, 1),
            wtq_lbft=round(wtq_s, 1),
            gear=int(row_s["gear"]),
            lap=int(row_s["lap"]),
        ))

    peak_whp_exact = peak_spec_w_kg * w_kg_to_whp
    nasa_6pt_whp_exact = nasa_6pt_spec_w_kg * w_kg_to_whp

    # Per NASA ST/TT Dyno Certification rules, certified WHP is rounded to nearest integer WHP
    peak_whp_rounded = _round_half_up(peak_whp_exact)
    nasa_6pt_whp_rounded = _round_half_up(nasa_6pt_whp_exact)

    certified_whp_exact = nasa_6pt_whp_exact if filing_mode == "nasa_6pt" else peak_whp_exact
    certified_whp_rounded = nasa_6pt_whp_rounded if filing_mode == "nasa_6pt" else peak_whp_rounded

    base_wt_hp = scale_weight_lbs / max(float(certified_whp_rounded), 1.0)
    adjusted_wt_hp = base_wt_hp + mod_factor
    margin_wt_hp = adjusted_wt_hp - class_rule.min_wt_hp

    # Max legal WHP for this car at current weight & mod factor
    max_legal_base_ratio = max(class_rule.pass_with_rounding - mod_factor, 1.0)
    class_max_whp = scale_weight_lbs / max_legal_base_ratio

    # 7. Run 6-Gate Anti-Cheat Audit
    gates = run_six_gate_anticheat_audit(
        flying_laps_data=flying_dfs,
        wot_samples=all_wot,
        all_lap_summaries=lap_summaries,
        gear_clusters=gear_clusters,
        chassis=chassis,
        k_aero_fitted=k_aero_fitted,
        k_aero_unconstrained=k_aero_unconstrained,
        k_aero_prior=k_aero_prior,
        peak_spec_w_kg=peak_spec_w_kg,
        nasa_6pt_spec_w_kg=nasa_6pt_spec_w_kg,
        class_max_whp=class_max_whp,
        scale_weight_kg=m_kg,
        sae_cf=sae_cf,
        all_session_wot_samples=all_session_wot,
        lap_window_mode=resolved_win_mode,
        rpm_cal_lo=float(rpm_cal_lo),
        rpm_top_edge=float(rpm_top_edge),
        sample_rate_hz=sample_rate_hz,
        min_req_sats=min_req_sats,
        gps_only_mode=gps_only_mode,
        tps_is_fallback=tps_is_fallback,
        obd_speed_fused=obd_speed_fused,
    )
    tamper_flagged = any(g.status == "FAIL" for g in gates)

    if tamper_flagged:
        verdict: Literal["PASS", "BORDERLINE", "FLAGGED"] = "FLAGGED"
        failed_ids = ", ".join(g.gate_id for g in gates if g.status == "FAIL")
        verdict_title = f"TAMPER FLAG — TECH AUDIT REQUIRED ({failed_ids})"
        verdict_subtitle = f"Telemetry integrity check failed ({failed_ids}). Vehicle held for Series Director ECU/CAN inspection."
    elif adjusted_wt_hp < class_rule.pass_with_rounding:
        verdict = "FLAGGED"
        verdict_title = f"FLAGGED — EXCEEDS {class_rule.label} CLASS LIMIT"
        verdict_subtitle = (
            f"Adjusted Wt/HP {adjusted_wt_hp:.2f} : 1 is below {class_rule.label} minimum {class_rule.min_wt_hp:.2f} : 1 "
            f"({certified_whp_rounded} WHP @ {scale_weight_lbs:.0f} lbs)."
        )
    elif adjusted_wt_hp < class_rule.min_wt_hp + 0.015:
        verdict = "BORDERLINE"
        verdict_title = f"BORDERLINE PASS — {class_rule.label} (.995 ROUNDING TOLERANCE)"
        verdict_subtitle = (
            f"Adjusted Wt/HP {adjusted_wt_hp:.3f} : 1 qualifies within NASA .995 rounding margin (>= {class_rule.pass_with_rounding:.3f} : 1)."
        )
    else:
        verdict = "PASS"
        verdict_title = f"PASS — QUALIFIES FOR {class_rule.label}"
        verdict_subtitle = (
            f"Adjusted Wt/HP {adjusted_wt_hp:.2f} : 1 clears {class_rule.label} minimum {class_rule.min_wt_hp:.2f} : 1 "
            f"(+{margin_wt_hp:.2f} margin) with all 6 Anti-Cheat Gates clear."
        )

    # 8. Build Track Map Stations (every 10m for crisp interactive rendering) & align closed-loop S/F
    raw_track_map: List[TrackMapStation] = []
    wot_thresh = max(1, len(active_window_set) // 5)
    for i in range(0, len(s_grid), 2):
        w_cnt = int(station_wot_counts[i])
        if i + 1 < len(s_grid):
            w_cnt += int(station_wot_counts[i + 1])
        g_list = station_gear_sum[i] + (station_gear_sum[i + 1] if i + 1 < len(s_grid) else [])
        dom_gear = int(pd.Series(g_list).mode().iloc[0]) if g_list else None
        raw_track_map.append(TrackMapStation(
            s_m=round(float(s_grid[i]), 1),
            x_m=round(float(grid_x[i]), 2),
            y_m=round(float(grid_y[i]), 2),
            lat_deg=round(float(grid_lat[i]), 6),
            lon_deg=round(float(grid_lon[i]), 6),
            altitude_m=round(float(h_smooth[i]), 2),
            grade_pct=round(float(sin_theta_grid[i] * 100.0), 2),
            wot_count=w_cnt,
            is_wot_zone=(w_cnt >= wot_thresh),
            dominant_gear=dom_gear,
        ))

    med_lat_final = float(np.nanmedian(grid_lat))
    med_lon_final = float(np.nanmedian(grid_lon))

    track_map: List[TrackMapStation] = raw_track_map
    if is_closed_loop and len(raw_track_map) >= 20:
        n_tm = len(raw_track_map)
        for gate in get_candidate_start_finish_gates(med_lat_final, med_lon_final):
            cos_g = math.cos(math.radians(gate["lat_deg"]))
            g_ux = math.sin(math.radians(gate["heading_deg"])) * float(gate["lon_sign"])
            g_uy = math.cos(math.radians(gate["heading_deg"]))
            gate_r = float(gate["gate_half_width_m"])
            best_k = -1
            best_d = float("inf")
            for k_tm in range(n_tm):
                st_k = raw_track_map[k_tm]
                dx_m = math.radians(st_k.lon_deg - gate["eff_lon_deg"]) * 6371000.0 * cos_g
                dy_m = math.radians(st_k.lat_deg - gate["lat_deg"]) * 6371000.0
                d_m = math.hypot(dx_m, dy_m)
                if d_m > gate_r:
                    continue
                st_prev = raw_track_map[(k_tm - 2) % n_tm]
                st_next = raw_track_map[(k_tm + 2) % n_tm]
                tx_m = st_next.x_m - st_prev.x_m
                ty_m = st_next.y_m - st_prev.y_m
                tn_m = math.hypot(tx_m, ty_m)
                if tn_m < 1.0:
                    continue
                if abs((tx_m / tn_m) * g_ux + (ty_m / tn_m) * g_uy) >= 0.78 and d_m < best_d:
                    best_d = d_m
                    best_k = k_tm
            if best_k >= 0:
                cur_off = math.hypot(
                    raw_track_map[0].x_m - raw_track_map[best_k].x_m,
                    raw_track_map[0].y_m - raw_track_map[best_k].y_m,
                )
                if best_k > 0 and cur_off > 15.0:
                    rot = raw_track_map[best_k:] + raw_track_map[:best_k]
                    cum_s = 0.0
                    rebuilt_tm: List[TrackMapStation] = []
                    for idx_r, st_r in enumerate(rot):
                        if idx_r > 0:
                            prv = rot[idx_r - 1]
                            step_m = math.hypot(st_r.x_m - prv.x_m, st_r.y_m - prv.y_m)
                            cum_s += min(25.0, max(2.0, step_m))
                        rebuilt_tm.append(st_r.model_copy(update={"s_m": round(cum_s, 1)}))
                    track_map = rebuilt_tm
                break

    # Auto-label track name based on coordinates (supporting VBOX positive-West longitudes)
    norm_med_lon = (
        -med_lon_final
        if (24.0 <= med_lat_final <= 52.0 and 65.0 <= med_lon_final <= 125.5)
        else med_lon_final
    )
    if abs(med_lat_final - 38.161) < 0.05 and abs(norm_med_lon - (-122.455)) < 0.05:
        track_name = "Sonoma Raceway (Full 2.52 mi / 3.96 km)"
    elif abs(med_lat_final - 39.539) < 0.05 and abs(norm_med_lon - (-122.335)) < 0.05:
        if track_length_m >= 6800.0:
            track_name = "Thunderhill Raceway Park — 5-Mile Combined (5.00 mi)"
        elif track_length_m < 3700.0:
            track_name = "Thunderhill Raceway Park — West Track (2.00 mi)"
        else:
            track_name = "Thunderhill Raceway Park — East 3-Mile (3.00 mi)"
    else:
        track_name = f"GPS Surveyed Circuit ({track_length_m:.0f} m)"

    # Transponder & GPS Speed Audit Summary
    flying_summaries = [ls for ls in lap_summaries if ls.is_flying]
    med_loop_err = float(np.median([abs(ls.distance_error_pct) for ls in flying_summaries])) if flying_summaries else 0.0
    wot_med_dev = med_loop_err
    high_rpm_med_dev = med_loop_err
    if len(all_session_wot) > 0 and "gps_v_dev_pct" in all_session_wot.columns:
        hr_thresh = 70.0 if gps_only_mode else 5750.0
        ws_sub = all_session_wot[(all_session_wot["v_ms"] >= 18.0) & (np.abs(all_session_wot["lat_g"]) <= 0.18)]["gps_v_dev_pct"].to_numpy()
        hr_sub = all_session_wot[(all_session_wot["v_ms"] >= 22.0) & (all_session_wot["rpm"] >= hr_thresh) & (np.abs(all_session_wot["lat_g"]) <= 0.18)]["gps_v_dev_pct"].to_numpy()
        if len(ws_sub) >= 15:
            wot_med_dev = float(np.median(ws_sub))
        if len(hr_sub) >= 12:
            high_rpm_med_dev = float(np.median(hr_sub))
        else:
            high_rpm_med_dev = wot_med_dev
    wot_max_sec_dev = max(abs(wot_med_dev), abs(high_rpm_med_dev))
    transponder_audit = _build_transponder_audit(
        lap_summaries, track_length_m, gates, wot_max_sec_dev, high_rpm_med_dev
    )

    solve_ms = (time.perf_counter() - t0) * 1000.0

    pop_dyno_bins = [b for b in dyno_bins if b.sample_count >= 5] or dyno_bins
    if gps_only_mode:
        peak_tq_bin = None
        avg_wtq_opt: Optional[float] = None
    else:
        peak_tq_bin = max(pop_dyno_bins, key=lambda b: b.wtq_lbft or 0.0) if pop_dyno_bins else None
        mid_tq_bins = [b for b in pop_dyno_bins if 5250 <= b.rpm <= 7000] or pop_dyno_bins
        avg_wtq_opt = round(float(np.mean([b.wtq_lbft or 0.0 for b in mid_tq_bins])), 1) if mid_tq_bins else 0.0
    norm_wind_dir = round(float(wind_dir_deg % 360.0), 1) if wind_dir_deg is not None else None

    compliance = ComplianceMetrics(
        selected_class=class_rule.id,
        min_class_ratio=class_rule.min_wt_hp,
        pass_floor_ratio=class_rule.pass_with_rounding,
        filing_mode=filing_mode,
        scale_weight_lbs=scale_weight_lbs,
        scale_weight_kg=round(m_kg, 1),
        mod_factor=mod_factor,
        ambient_temp_f=ambient_temp_f,
        baro_inhg=baro_inhg,
        humidity_pct=humidity_pct,
        sae_j1349_factor=round(sae_cf, 4),
        std_factor=round(std_cf, 4),
        din_70020_factor=round(din_cf, 4),
        air_density_kg_m3=round(rho_air, 4),
        peak_rpm=peak_rpm_bin,
        peak_spec_w_kg=round(peak_spec_w_kg, 2),
        peak_spec_se_w_kg=round(peak_spec_se, 2),
        peak_whp=round(peak_whp_exact, 1),
        peak_whp_rounded=peak_whp_rounded,
        peak_bhp_rounded=_round_half_up(peak_whp_exact * crank_mult),
        peak_wtq_lbft=round(peak_tq_bin.wtq_lbft or 0.0, 1) if peak_tq_bin else None,
        peak_wtq_rpm=peak_tq_bin.rpm if peak_tq_bin else None,
        avg_wtq_lbft=avg_wtq_opt,
        nasa_6pt_rpms=nasa_6pt_rpms,
        nasa_6pt_spec_w_kg=round(nasa_6pt_spec_w_kg, 2),
        nasa_6pt_whp=round(nasa_6pt_whp_exact, 1),
        nasa_6pt_whp_rounded=nasa_6pt_whp_rounded,
        nasa_6pt_bhp_rounded=_round_half_up(nasa_6pt_whp_exact * crank_mult),
        certified_whp=round(certified_whp_exact, 1),
        certified_whp_rounded=certified_whp_rounded,
        base_wt_hp=round(base_wt_hp, 2),
        adjusted_wt_hp=round(adjusted_wt_hp, 2),
        margin_wt_hp=round(margin_wt_hp, 2),
        verdict=verdict,
        verdict_title=verdict_title,
        verdict_subtitle=verdict_subtitle,
        tamper_flagged=tamper_flagged,
    )

    return AnalysisResponse(
        session_id=str(uuid.uuid4())[:8],
        session_label=session.session_label,
        detected_platform=session.detected_platform,
        file_count=session.file_count,
        total_laps=len(lap_numbers),
        flying_laps_count=len(active_window_set),
        all_flying_laps_total=len(session_flying_set),
        lap_window_mode=resolved_win_mode,
        lap_window_label=lap_window_label,
        golden_lap_number=golden_lap_num,
        golden_lap_time_s=round(golden_meta["dur"], 2),
        golden_lap_time_formatted=format_lap_time(golden_meta["dur"]),
        track_name=track_name,
        track_length_m=round(track_length_m, 1),
        elevation_delta_m=round(elevation_delta_m, 1),
        max_climb_pct=round(float(np.max(sin_theta_grid) * 100.0), 1),
        max_drop_pct=round(float(np.min(sin_theta_grid) * 100.0), 1),
        sample_rate_hz=sample_rate_hz,
        total_samples=total_samples,
        wot_samples=int(len(all_wot)),
        solve_time_ms=round(solve_ms, 1),
        chassis=chassis,
        gps_only_mode=gps_only_mode,
        effective_cda_ref_m2=round(effective_cda_m2, 3),
        cda_bound_pct=round(bound_pct, 4),
        vision_override_active=has_vision_override,
        vision_override_label=(vision_override_label or "Photo Aero Override") if has_vision_override else None,
        bound_cda_prior=bound_cda_prior,
        use_dynamic_fuel_mass=use_dynamic_fuel_mass,
        tire_compound=active_compound,
        crr_used=round(crr_val, 4),
        wind_applied_mph=round(wind_mph_clean, 2),
        wind_applied_dir_deg=norm_wind_dir,
        wind_applied_cardinal=_degrees_to_compass_cardinal(norm_wind_dir),
        k_aero_m_inv=round(k_aero_fitted, 6),
        k_aero_se_m_inv=round(k_aero_se, 6),
        k_aero_unconstrained_m_inv=round(k_aero_unconstrained, 6),
        k_aero_prior_m_inv=round(k_aero_prior, 6),
        fitted_cda_m2=round(fitted_cda_m2, 3),
        compliance=compliance,
        channel_mappings=session.channel_mappings,
        gear_clusters=gear_clusters,
        dyno_bins=dyno_bins,
        dyno_smooth_50rpm=dyno_smooth,
        wot_scatter_samples=wot_scatter_samples,
        transponder_audit=transponder_audit,
        track_map=track_map,
        laps=lap_summaries,
        anticheat_gates=gates,
    )
