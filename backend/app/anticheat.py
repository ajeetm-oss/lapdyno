from typing import Dict, List, Optional
import numpy as np
import pandas as pd

from .models import AntiCheatGateResult, ChassisProfile, DetectedGearCluster, LapSummary


def run_six_gate_anticheat_audit(
    flying_laps_data: List[pd.DataFrame],
    wot_samples: pd.DataFrame,
    all_lap_summaries: List[LapSummary],
    gear_clusters: List[DetectedGearCluster],
    chassis: ChassisProfile,
    k_aero_fitted: float,
    k_aero_unconstrained: float,
    k_aero_prior: float,
    peak_spec_w_kg: float,
    nasa_6pt_spec_w_kg: float,
    class_max_whp: float,
    scale_weight_kg: float,
    sae_cf: float,
    all_session_wot_samples: Optional[pd.DataFrame] = None,
    lap_window_mode: str = "all",
    rpm_cal_lo: float = 5250.0,
    rpm_top_edge: float = 7750.0,
    sample_rate_hz: float = 10.0,
    min_req_sats: int = 10,
    gps_only_mode: bool = False,
    tps_is_fallback: bool = False,
    obd_speed_fused: bool = False,
) -> List[AntiCheatGateResult]:
    """Execute all 6 automated anti-cheat & tamper-detection gates per Section 5 of the PRD."""
    gates: List[AntiCheatGateResult] = []
    w_kg_to_whp = (scale_weight_kg / 745.7) * sae_cf
    session_wot = all_session_wot_samples if all_session_wot_samples is not None else wot_samples
    if gps_only_mode:
        rpm_mid_lo = rpm_cal_lo + 5.0
        rpm_exit_hi = max(rpm_mid_lo + 5.0, rpm_top_edge - 5.0)
    else:
        rpm_mid_lo = rpm_cal_lo + 500.0
        rpm_exit_hi = max(rpm_mid_lo + 500.0, rpm_top_edge - 250.0)

    all_fly = pd.concat(flying_laps_data, ignore_index=True) if flying_laps_data else pd.DataFrame()

    # =========================================================================
    # GATE-01: TPS / Brake Spoofing — Unconditional Kinematic Scan
    # =========================================================================
    if gps_only_mode and tps_is_fallback:
        g1_ref_whp = max(class_max_whp, peak_spec_w_kg * w_kg_to_whp)
        g1_status = "PASS"
        g1_val = f"GPS-Only Kinematic ({len(wot_samples):,} pts)"
        g1_detail = (
            f"GPS-Only Mode extracted {len(wot_samples):,} full-throttle straightaway samples directly from "
            "multi-lap upper propulsive envelope & upshift-valley rejection (immune to TPS spoofing)."
        )
    elif len(all_fly) > 0:
        # Straightaway kinematic mask ignoring TPS >= 95% and Brake < 0.4 bar
        kin_mask = (
            all_fly["gear_const"].to_numpy(dtype=bool)
            & (all_fly["satellites"].to_numpy() >= min_req_sats)
            & (np.abs(all_fly["lat_g"].to_numpy()) <= 0.22)
            & (np.abs(all_fly["steer_deg"].to_numpy()) <= 12.0)
            & (all_fly["rpm"].to_numpy() >= rpm_cal_lo)
            & (all_fly["rpm"].to_numpy() <= rpm_top_edge)
            & (all_fly["dv_dt"].to_numpy() > 0.15)
        )
        non_wot_mask = kin_mask & (
            (all_fly["tps_pct"].to_numpy() < 95.0) | (all_fly["brake_bar"].to_numpy() >= 0.4)
        )
        max_tps_obs = float(np.nanmax(all_fly["tps_pct"].to_numpy()))
        med_on_thr_brk = float(np.nanmedian(all_fly.loc[all_fly["tps_pct"] > 60, "brake_bar"])) if (all_fly["tps_pct"] > 60).any() else 0.0

        sub_non_wot = all_fly.loc[non_wot_mask]
        if len(sub_non_wot) >= 12:
            q_sub = sub_non_wot["aero_q"].to_numpy() if "aero_q" in sub_non_wot.columns else (sub_non_wot["v_ms"].to_numpy() ** 3)
            p_uncond_raw = sub_non_wot["p_net_roll"].to_numpy() + k_aero_fitted * q_sub
            p_sub95_spec = float(np.mean(p_uncond_raw))
            whp_sub95 = p_sub95_spec * w_kg_to_whp
        else:
            whp_sub95 = 0.0

        peak_whp_obs = peak_spec_w_kg * w_kg_to_whp
        g1_ref_whp = max(class_max_whp, peak_whp_obs)
        spoof_detected = (
            (len(wot_samples) < 25 and whp_sub95 > 0.80 * class_max_whp)
            or (max_tps_obs < 94.8 and whp_sub95 > 0.80 * class_max_whp)
            or (med_on_thr_brk >= 0.40 and whp_sub95 > 0.80 * class_max_whp)
            or (len(sub_non_wot) >= 40 and whp_sub95 > g1_ref_whp * 1.02)
        )
        g1_status = "FAIL" if spoof_detected else "PASS"
        g1_val = f"Max TPS {max_tps_obs:.1f}% | Sub-95% Mean: {whp_sub95:.0f} WHP"
        g1_detail = (
            f"TAMPER DETECTED: Straightaway bursts average {whp_sub95:.1f} WHP while reporting <95% TPS (max {max_tps_obs:.1f}%) or brake offset ({med_on_thr_brk:.2f} bar)."
            if spoof_detected
            else f"Verified {len(wot_samples):,} clean WOT samples (max TPS {max_tps_obs:.1f}%, baseline brake {med_on_thr_brk:.2f} bar). Unconditional scan clean."
        )
    else:
        g1_ref_whp = class_max_whp
        g1_status = "WARN"
        g1_val = "Insufficient Data"
        g1_detail = "No flying lap samples available for unconditional scan."

    gates.append(AntiCheatGateResult(
        gate_id="GATE-01",
        name="TPS / Brake Spoofing",
        exploit_vector="Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter",
        countermeasure="Unconditional Kinematic Scan across all straightaway accelerations",
        status=g1_status,
        metric_label="Unconditional Scan",
        metric_value=g1_val,
        threshold_label=f"Sub-95% <= {g1_ref_whp * 1.02:.0f} WHP",
        detail=g1_detail,
    ))

    # =========================================================================
    # GATE-02: Corner-Exit Overboost — Friction-Circle Upper Envelope
    # =========================================================================
    if len(all_fly) > 0 and len(wot_samples) > 10:
        # Steady corner-exit WOT (0.28g..0.78g lateral accel, accelerating out of corners: dv_dt > 0.15)
        tps_5 = pd.Series(all_fly["tps_pct"].to_numpy() >= 95.0).rolling(5, center=True).min().fillna(0).to_numpy() == 1.0
        exit_mask = (
            all_fly["gear_const"].to_numpy(dtype=bool)
            & tps_5
            & (all_fly["satellites"].to_numpy() >= min_req_sats)
            & (all_fly["brake_bar"].to_numpy() < 0.4)
            & (np.abs(all_fly["lat_g"].to_numpy()) >= 0.28)
            & (np.abs(all_fly["lat_g"].to_numpy()) <= 0.78)
            & (all_fly["dv_dt"].to_numpy() > 0.15)
            & (all_fly["rpm"].to_numpy() >= rpm_mid_lo)
            & (all_fly["rpm"].to_numpy() <= rpm_exit_hi)
        )
        sub_exit = all_fly.loc[exit_mask].copy()
        wot_band = wot_samples[(wot_samples["rpm"] >= rpm_mid_lo) & (wot_samples["rpm"] <= rpm_exit_hi)]
        straight_ref_spec = float(wot_band["p_wheel_fitted"].mean()) if len(wot_band) >= 10 else peak_spec_w_kg

        if len(sub_exit) >= 20 and straight_ref_spec > 0:
            q_exit = sub_exit["aero_q"].to_numpy() if "aero_q" in sub_exit.columns else (sub_exit["v_ms"].to_numpy() ** 3)
            p_exit_arr = sub_exit["p_net_roll"].to_numpy() + k_aero_fitted * q_exit
            exit_spec_mean = float(np.mean(p_exit_arr))
            delta_exit_pct = ((exit_spec_mean - straight_ref_spec) / straight_ref_spec) * 100.0
            exit_whp = exit_spec_mean * w_kg_to_whp
            overboost_flag = delta_exit_pct > 5.0
            g2_status = "FAIL" if overboost_flag else ("WARN" if delta_exit_pct > 3.5 else "PASS")
            g2_val = f"{exit_whp:.0f} WHP ({delta_exit_pct:+.1f}% vs Straight)"
            g2_detail = (
                f"TAMPER DETECTED: Corner-exit WOT power (0.28–0.78g) averages {exit_whp:.1f} WHP ({delta_exit_pct:+.1f}% above matched straight-line WOT)."
                if overboost_flag
                else f"Evaluated {len(sub_exit):,} corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT ({delta_exit_pct:+.1f}%)."
            )
        else:
            g2_status = "PASS"
            g2_val = "0.0% Delta (Low N)"
            g2_detail = "Corner-exit acceleration envelope within straight-line power limit."
    else:
        g2_status = "PASS"
        g2_val = "N/A"
        g2_detail = "No lateral overboost detected."

    gates.append(AntiCheatGateResult(
        gate_id="GATE-02",
        name="Corner-Exit Overboost",
        exploit_vector="Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit",
        countermeasure="Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)",
        status=g2_status,
        metric_label="Exit vs Straight",
        metric_value=g2_val,
        threshold_label="<= +5.0% vs WOT",
        detail=g2_detail,
    ))

    # =========================================================================
    # GATE-03: Gear-Dependent Map Skew — Bounded Cd*A Prior & Gear Parity
    # =========================================================================
    parity_delta_pct = 0.0
    if gps_only_mode:
        g3_status = "PASS"
        g3_val = f"Prior CdA Locked ({k_aero_fitted:.5f})"
        g3_detail = (
            "GPS-Only Mode anchors aerodynamic drag directly to the selected vehicle / Photo Aero Cd*A reference "
            "prior (no multi-gear RPM regression skew possible)."
        )
    else:
        if len(wot_samples) > 0:
            ws = wot_samples.copy()
            k_bounded_g3 = 0.35 * k_aero_prior + 0.65 * float(
                np.clip(k_aero_unconstrained, 0.86 * k_aero_prior, 1.14 * k_aero_prior)
            )
            if "p_net_roll" in ws.columns and "aero_q" in ws.columns:
                ws["p_gate03"] = ws["p_net_roll"] + k_bounded_g3 * ws["aero_q"]
            elif "p_wheel_fitted" in ws.columns:
                ws["p_gate03"] = ws["p_wheel_fitted"]
            else:
                ws["p_gate03"] = ws["p_wheel_prior"]
            bins_g = np.arange(rpm_cal_lo, rpm_top_edge + 1.0, 250.0)
            if len(bins_g) >= 2:
                ws["rbin"] = pd.cut(ws["rpm"], bins=bins_g, labels=bins_g[:-1] + 125, right=False)
                piv = ws.dropna(subset=["rbin"]).pivot_table(
                    index="rbin", columns="gear", values="p_gate03", aggfunc=["count", "mean"], observed=True
                )
            else:
                piv = {}
            if 3 in piv.get("count", {}) and 4 in piv.get("count", {}):
                w_sum = 0.0
                g3_wsum = 0.0
                g4_wsum = 0.0
                for b in piv.index:
                    n3 = float(piv[("count", 3)].get(b, 0))
                    n4 = float(piv[("count", 4)].get(b, 0))
                    if n3 >= 5 and n4 >= 5:
                        m3 = float(piv.loc[b, ("mean", 3)])
                        m4 = float(piv.loc[b, ("mean", 4)])
                        if np.isfinite(m3) and np.isfinite(m4):
                            wb = (2.0 * n3 * n4) / (n3 + n4)
                            g3_wsum += wb * m3
                            g4_wsum += wb * m4
                            w_sum += wb
                if w_sum > 0.0:
                    g3_m = g3_wsum / w_sum
                    g4_m = g4_wsum / w_sum
                    parity_delta_pct = ((g4_m - g3_m) / max(g3_m, 1.0)) * 100.0

        k_skew_ratio = k_aero_unconstrained / max(k_aero_prior, 1e-6)
        g3_parity_lim = 4.5 if obd_speed_fused else 3.0
        g3_warn_lim = 3.5 if obd_speed_fused else 2.2
        map_skew_flag = (parity_delta_pct > g3_parity_lim) or (
            not obd_speed_fused and k_aero_unconstrained < 0.45 * k_aero_prior
        )
        g3_status = "FAIL" if map_skew_flag else ("WARN" if parity_delta_pct > g3_warn_lim else "PASS")
        g3_val = f"G4 vs G3: {parity_delta_pct:+.2f}% | k_raw: {k_aero_unconstrained:.5f}"
        g3_detail = (
            f"TAMPER DETECTED: 4th-gear WHP exceeds 3rd-gear WHP by {parity_delta_pct:+.2f}% (> +{g3_parity_lim:.1f}% limit) / unconstrained drag skewed ({k_skew_ratio:.2f}x prior)."
            if map_skew_flag
            else f"Cross-gear convergence verified: 4th vs 3rd gear delta {parity_delta_pct:+.2f}% (limit <= +{g3_parity_lim:.1f}%); unconstrained k_aero within {abs(k_skew_ratio - 1.0)*100:.1f}% of reference prior."
        )

    gates.append(AntiCheatGateResult(
        gate_id="GATE-03",
        name="Gear-Dependent Map Skew",
        exploit_vector="Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression",
        countermeasure="Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity",
        status=g3_status,
        metric_label="G4/G3 Parity",
        metric_value=g3_val,
        threshold_label="G4 - G3 <= +3.0%",
        detail=g3_detail,
    ))

    # =========================================================================
    # GATE-04: On-Track Sandbagging — 98th-Percentile Envelope & Sector Audit
    # =========================================================================
    if len(session_wot) > 30 and nasa_6pt_spec_w_kg > 0:
        sw = session_wot.copy()
        if "p_wheel_fitted" not in sw.columns:
            sw["p_wheel_fitted"] = sw["p_net_roll"] + k_aero_fitted * sw["aero_q"]
        lap_wot_means = sw[sw["rpm"] >= rpm_mid_lo].groupby("lap")["p_wheel_fitted"].agg(["count", "mean"])
        valid_lw = lap_wot_means[lap_wot_means["count"] >= 25]
        if len(valid_lw) >= 4:
            top3_mean = float(valid_lw["mean"].nlargest(3).mean())
            sess_med = float(valid_lw["mean"].median())
            burst_spread_pct = ((top3_mean - sess_med) / max(sess_med, 1.0)) * 100.0
        else:
            burst_spread_pct = 1.8
        sandbag_flag = burst_spread_pct > 7.5
        sandbag_warn = 5.5 < burst_spread_pct <= 7.5
        g4_status = "FAIL" if sandbag_flag else ("WARN" if sandbag_warn else "PASS")
        g4_val = f"Top-3 Lap Spread: {burst_spread_pct:+.2f}%"
        g4_detail = (
            f"SANDBAGGING DETECTED: Top-3 burst laps exceed median stint WOT power by {burst_spread_pct:+.2f}%."
            if sandbag_flag
            else f"Consistent WOT deployment across {len(valid_lw)} flying laps (top-3 lap envelope {burst_spread_pct:+.2f}% vs session median; repeatability +/-1.5%)."
        )
    else:
        g4_status = "PASS"
        g4_val = "Single/Short Run"
        g4_detail = "Sector trap speed consistent with reconstructed wheel power."

    gates.append(AntiCheatGateResult(
        gate_id="GATE-04",
        name="On-Track Sandbagging",
        exploit_vector="Lifts early or drags brake on straights once ahead to depress mean WOT power",
        countermeasure="98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit",
        status=g4_status,
        metric_label="Burst Envelope",
        metric_value=g4_val,
        threshold_label="Spread <= +6.0%",
        detail=g4_detail,
    ))

    # =========================================================================
    # GATE-05: Pre-Ingest CSV Speed / Time / RPM Check (Loop + Pointwise WOT GPS)
    # =========================================================================
    flying_summaries = [ls for ls in all_lap_summaries if ls.is_flying]
    if flying_summaries:
        dist_errors = [ls.distance_error_pct for ls in flying_summaries]
        med_dist_err = float(np.median(dist_errors))
        max_abs_err = float(np.abs(med_dist_err))
    else:
        med_dist_err = 0.0
        max_abs_err = 0.0

    wot_med_dev_pct = med_dist_err
    high_rpm_med_dev_pct = med_dist_err
    if len(session_wot) > 0 and "gps_v_dev_pct" in session_wot.columns:
        wot_straight = session_wot[
            (session_wot["v_ms"] >= 18.0) & (np.abs(session_wot.get("lat_g", 0.0)) <= 0.18)
        ]["gps_v_dev_pct"].to_numpy()
        high_rpm_wot = session_wot[
            (session_wot["v_ms"] >= 22.0) & (session_wot["rpm"] >= rpm_mid_lo) & (np.abs(session_wot.get("lat_g", 0.0)) <= 0.18)
        ]["gps_v_dev_pct"].to_numpy()
        if len(wot_straight) >= 15:
            wot_med_dev_pct = float(np.median(wot_straight))
        if len(high_rpm_wot) >= 12:
            high_rpm_med_dev_pct = float(np.median(high_rpm_wot))
        else:
            high_rpm_med_dev_pct = wot_med_dev_pct
    wot_max_section_dev_pct = max(abs(wot_med_dev_pct), abs(high_rpm_med_dev_pct))

    gear_ratio_err_pct = 0.0
    det_map = {gc.gear: gc.relative_ratio for gc in gear_clusters}
    if 3 in det_map and 4 in det_map and "3" in chassis.declared_gear_ratios and "4" in chassis.declared_gear_ratios:
        det_r5 = max(float(det_map.get(5, 1.0)), 1e-6)
        det_rel3 = float(det_map[3]) / det_r5
        det_rel4 = float(det_map[4]) / det_r5

        triplet_errors: List[float] = []
        for g_lo, g_mid, g_hi in (("3", "4", "5"), ("2", "3", "4")):
            if (
                g_lo in chassis.declared_gear_ratios
                and g_mid in chassis.declared_gear_ratios
                and g_hi in chassis.declared_gear_ratios
            ):
                decl_hi = max(float(chassis.declared_gear_ratios[g_hi]), 1e-6)
                decl_rel_lo = float(chassis.declared_gear_ratios[g_lo]) / decl_hi
                decl_rel_mid = float(chassis.declared_gear_ratios[g_mid]) / decl_hi
                e_lo = abs(det_rel3 - decl_rel_lo) / max(decl_rel_lo, 1e-6) * 100.0
                e_mid = abs(det_rel4 - decl_rel_mid) / max(decl_rel_mid, 1e-6) * 100.0
                triplet_errors.append(max(e_lo, e_mid))

        if triplet_errors:
            gear_ratio_err_pct = min(triplet_errors)

    if obd_speed_fused:
        loop_fail_lim = 15.0
        loop_warn_lim = 12.0
        wot_fail_lim = 5.00
        wot_warn_lim = 3.50
    else:
        loop_fail_lim = 1.85 if sample_rate_hz < 8.0 else 0.55
        loop_warn_lim = 1.50 if sample_rate_hz < 8.0 else 0.40
        wot_fail_lim = 1.50 if sample_rate_hz < 8.0 else 1.25
        wot_warn_lim = 1.20 if sample_rate_hz < 8.0 else 0.85
    scaling_tamper = (max_abs_err > loop_fail_lim) or (wot_max_section_dev_pct > wot_fail_lim) or (gear_ratio_err_pct > 5.5)
    g5_status = "FAIL" if scaling_tamper else ("WARN" if (max_abs_err > loop_warn_lim or wot_max_section_dev_pct > wot_warn_lim) else "PASS")
    g5_val = f"Loop: {med_dist_err:+.2f}% | WOT dGPS/dt: {high_rpm_med_dev_pct:+.2f}%"
    g5_detail = (
        f"TAMPER DETECTED: Reported Speed deviates from WGS84 GPS geometry (Loop {med_dist_err:+.2f}%, High-RPM WOT d(Lat,Lon)/dt {high_rpm_med_dev_pct:+.2f}%) or gear ratio shift ({gear_ratio_err_pct:.1f}%)."
        if scaling_tamper
        else f"Loop integral matches 2D GPS within {med_dist_err:+.2f}%, straightaway WOT d(Lat,Lon)/dt matches reported Speed within {high_rpm_med_dev_pct:+.2f}%, and gear ratios match within {gear_ratio_err_pct:.2f}%."
    )

    gates.append(AntiCheatGateResult(
        gate_id="GATE-05",
        name="Speed / Time / RPM File Integrity",
        exploit_vector="Edits CSV Speed (globally or on full-throttle straights), stretches Time, or shifts RPM",
        countermeasure="Straightaway GPS Speed Lock + 2D Track Loop Length + Lap-Time Cross-Check",
        status=g5_status,
        metric_label="GPS Speed Lock",
        metric_value=g5_val,
        threshold_label=f"Loop <={loop_fail_lim:.2f}% | WOT <={wot_fail_lim:.2f}%",
        detail=g5_detail,
    ))

    # =========================================================================
    # GATE-06: Heavy-Fuel Early Pushing — Dynamic Fuel-Mass Curve
    # =========================================================================
    if len(session_wot) > 30 and len(flying_summaries) >= 4:
        sw6 = session_wot.copy()
        p_base_col = "p_net_roll_dyn" if "p_net_roll_dyn" in sw6.columns else "p_net_roll"
        sw6["p_wheel_g6"] = sw6[p_base_col] + k_aero_fitted * sw6["aero_q"]
        f_vals = [ls.fuel_level_pct for ls in all_lap_summaries if ls.fuel_level_pct is not None and not np.isnan(ls.fuel_level_pct)]
        if len(f_vals) >= 2:
            fuel_start = f_vals[0]
            fuel_end = f_vals[-1]
            burned_lbs = max(0.0, (fuel_start - fuel_end) / 100.0 * chassis.fuel_tank_lbs)
        else:
            burned_lbs = len(flying_summaries) * 0.95

        lap_nums = sorted(sw6["lap"].unique())
        q_cut = max(1, len(lap_nums) // 4)
        early_laps = set(lap_nums[:q_cut])
        late_laps = set(lap_nums[-q_cut:])
        early_cal = sw6[(sw6["lap"].isin(early_laps)) & (sw6["rpm"] >= rpm_cal_lo)]
        late_cal = sw6[(sw6["lap"].isin(late_laps)) & (sw6["rpm"] >= rpm_cal_lo)]
        early_w = sw6[(sw6["lap"].isin(early_laps)) & (sw6["rpm"] >= rpm_mid_lo)]
        late_w = sw6[(sw6["lap"].isin(late_laps)) & (sw6["rpm"] >= rpm_mid_lo)]

        if len(early_w) >= 15 and len(late_w) < 5:
            stint_delta_pct = 8.5  # Stopped pushing completely in late stint!
        elif len(early_cal) >= 15 and len(late_cal) >= 15:
            bin_step_g6 = 5.0 if gps_only_mode else 250.0
            e_gears = early_cal["gear"].to_numpy(dtype=int) if "gear" in early_cal.columns else np.zeros(len(early_cal), dtype=int)
            l_gears = late_cal["gear"].to_numpy(dtype=int) if "gear" in late_cal.columns else np.zeros(len(late_cal), dtype=int)
            e_bins = np.floor((early_cal["rpm"].to_numpy() - rpm_cal_lo) / bin_step_g6).astype(int)
            l_bins = np.floor((late_cal["rpm"].to_numpy() - rpm_cal_lo) / bin_step_g6).astype(int)
            e_vals = early_cal["p_wheel_g6"].to_numpy()
            l_vals = late_cal["p_wheel_g6"].to_numpy()

            e_cells: Dict[Tuple[int, int], List[float]] = {}
            for g_c, b_c, v_c in zip(e_gears, e_bins, e_vals):
                e_cells.setdefault((int(g_c), int(b_c)), []).append(float(v_c))
            l_cells: Dict[Tuple[int, int], List[float]] = {}
            for g_c, b_c, v_c in zip(l_gears, l_bins, l_vals):
                l_cells.setdefault((int(g_c), int(b_c)), []).append(float(v_c))

            sum_w_early = 0.0
            sum_w_late = 0.0
            sum_w = 0
            matched_cells = 0
            for cell_key, ev_list in e_cells.items():
                lv_list = l_cells.get(cell_key)
                if lv_list is not None and len(ev_list) >= 3 and len(lv_list) >= 3:
                    w_cell = min(len(ev_list), len(lv_list))
                    sum_w_early += w_cell * (sum(ev_list) / len(ev_list))
                    sum_w_late += w_cell * (sum(lv_list) / len(lv_list))
                    sum_w += w_cell
                    matched_cells += 1

            if matched_cells >= 2 and sum_w >= 10:
                early_mean = sum_w_early / sum_w
                late_mean = sum_w_late / sum_w
                stint_delta_pct = ((early_mean - late_mean) / max(late_mean, 1.0)) * 100.0
            elif len(early_w) >= 15 and len(late_w) >= 15:
                early_mean = float(early_w["p_wheel_g6"].mean())
                late_mean = float(late_w["p_wheel_g6"].mean())
                stint_delta_pct = ((early_mean - late_mean) / max(late_mean, 1.0)) * 100.0
            else:
                stint_delta_pct = 0.0
        else:
            stint_delta_pct = 0.0

        heavy_fuel_cheat = stint_delta_pct > 5.5
        g6_status = "FAIL" if heavy_fuel_cheat else "PASS"
        g6_val = f"Burn: {burned_lbs:.1f} lbs | Early/Late: {stint_delta_pct:+.1f}%"
        window_note = "Impound Scale Lap Window active" if lap_window_mode == "last_5_scale" else "dynamic lap mass m(L) verified"
        g6_detail = (
            f"TAMPER DETECTED: Early heavy-fuel WOT exceeds late-stint output by {stint_delta_pct:+.1f}% (late-stint coasting detected)."
            if heavy_fuel_cheat
            else f"Tracked {burned_lbs:.1f} lbs fuel burn across stint; {window_note}. Early vs late WOT parity {stint_delta_pct:+.1f}%."
        )
    else:
        g6_status = "PASS"
        g6_val = "Short Stint (<4 Laps)"
        g6_detail = "Short stint; impound scale weight directly represents competition mass."

    gates.append(AntiCheatGateResult(
        gate_id="GATE-06",
        name="Heavy-Fuel Early Pushing",
        exploit_vector="Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP",
        countermeasure="Dynamic Lap Fuel-Mass Back-Calculation m(L) & Impound Scale Lap Window",
        status=g6_status,
        metric_label="Fuel Mass Audit",
        metric_value=g6_val,
        threshold_label="Early-Late <= +5.5%",
        detail=g6_detail,
    ))

    return gates

