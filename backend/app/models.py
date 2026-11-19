from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class NasaClassRule(BaseModel):
    id: str
    label: str
    st_class: str
    tt_class: str
    min_wt_hp: float
    pass_with_rounding: float
    description: str


TireCompound = Literal["street", "hoosier_rces", "r_comp_200tw", "slick"]
VehicleCategory = Literal[
    "mid_engine_compact",
    "sports_coupe",
    "sedan_hatch",
    "open_top_roadster",
    "prototype_open_wheel",
    "catalog_preset",
]


class ChassisProfile(BaseModel):
    id: str
    car_number: str
    name: str
    make_model: str
    default_class: str
    default_weight_lbs: float
    default_mod_factor: float
    cda_ref_m2: float
    ref_mass_kg: float
    drivetrain_loss_pct: float
    fuel_tank_lbs: float
    declared_gear_ratios: Dict[str, float]  # relative to top direct gear or RPM/kmh
    default_tire_compound: Optional[TireCompound] = None
    default_cda_bound_pct: Optional[float] = None


class ChannelMappingInfo(BaseModel):
    canonical_name: str
    source_column: str
    source_unit: str
    target_unit: str
    status: Literal["mapped", "derived", "fallback"]


class DetectedGearCluster(BaseModel):
    gear: int
    rpm_per_kmh: float
    relative_ratio: float
    sample_count: int
    inertia_gamma: float


class DynoBinPoint(BaseModel):
    rpm: int
    p_spec_w_kg: float
    p_spec_se_w_kg: float
    whp: float
    whp_ci_low: float
    whp_ci_high: float
    bhp: float
    wtq_lbft: Optional[float] = None
    wtq_ci_low: Optional[float] = None
    wtq_ci_high: Optional[float] = None
    ctq_lbft: Optional[float] = None
    sample_count: int
    is_nasa_6pt: bool
    v_mean_ms: Optional[float] = None
    v_cube_mean: Optional[float] = None
    hdg_sin: Optional[float] = None
    hdg_cos: Optional[float] = None
    gear3_whp: Optional[float] = None
    gear3_wtq: Optional[float] = None
    gear3_count: int = 0
    gear3_hdg_sin: Optional[float] = None
    gear3_hdg_cos: Optional[float] = None
    gear4_whp: Optional[float] = None
    gear4_wtq: Optional[float] = None
    gear4_count: int = 0
    gear4_hdg_sin: Optional[float] = None
    gear4_hdg_cos: Optional[float] = None
    gear5_whp: Optional[float] = None
    gear5_wtq: Optional[float] = None
    gear5_count: int = 0
    gear5_hdg_sin: Optional[float] = None
    gear5_hdg_cos: Optional[float] = None


class InterpolatedDynoPoint(BaseModel):
    rpm: int
    p_spec_w_kg: float
    whp: float
    whp_ci_low: float
    whp_ci_high: float
    bhp: float
    wtq_lbft: Optional[float] = None
    wtq_ci_low: Optional[float] = None
    wtq_ci_high: Optional[float] = None
    ctq_lbft: Optional[float] = None
    is_nasa_6pt: bool


class TrackMapStation(BaseModel):
    s_m: float
    x_m: float
    y_m: float
    lat_deg: float
    lon_deg: float
    altitude_m: float
    grade_pct: float
    wot_count: int
    is_wot_zone: bool
    dominant_gear: Optional[int] = None


class LapSummary(BaseModel):
    lap_number: int
    is_flying: bool
    is_golden: bool
    lap_time_s: float
    lap_time_formatted: str
    gps_distance_m: float
    integrated_v_distance_m: float
    distance_error_pct: float
    avg_satellites: float
    fuel_level_pct: Optional[float] = None
    estimated_mass_lbs: float
    wot_sample_count: int
    top_speed_kmh: float
    top_speed_mph: float


class AntiCheatGateResult(BaseModel):
    gate_id: str
    name: str
    exploit_vector: str
    countermeasure: str
    status: Literal["PASS", "WARN", "FAIL"]
    metric_label: str
    metric_value: str
    threshold_label: str
    detail: str


class ComplianceMetrics(BaseModel):
    selected_class: str
    min_class_ratio: float
    pass_floor_ratio: float
    filing_mode: Literal["nasa_6pt", "peak"]
    scale_weight_lbs: float
    scale_weight_kg: float
    mod_factor: float
    ambient_temp_f: float
    baro_inhg: float
    humidity_pct: float
    sae_j1349_factor: float
    std_factor: Optional[float] = None
    din_70020_factor: Optional[float] = None
    air_density_kg_m3: float
    peak_rpm: int
    peak_spec_w_kg: float
    peak_spec_se_w_kg: float
    peak_whp: float
    peak_whp_rounded: int
    peak_bhp_rounded: int
    peak_wtq_lbft: Optional[float] = None
    peak_wtq_rpm: Optional[int] = None
    avg_wtq_lbft: Optional[float] = None
    nasa_6pt_rpms: List[int]
    nasa_6pt_spec_w_kg: float
    nasa_6pt_whp: float
    nasa_6pt_whp_rounded: int
    nasa_6pt_bhp_rounded: int
    certified_whp: float
    certified_whp_rounded: int
    base_wt_hp: float
    adjusted_wt_hp: float
    margin_wt_hp: float
    verdict: Literal["PASS", "BORDERLINE", "FLAGGED"]
    verdict_title: str
    verdict_subtitle: str
    tamper_flagged: bool


LapWindowMode = Literal["all", "first_5", "last_5_scale", "custom"]


class WotScatterSample(BaseModel):
    rpm: int
    p_spec_w_kg: float
    whp: float
    wtq_lbft: float
    gear: int
    lap: int


class TransponderLapSample(BaseModel):
    lap_number: int
    lap_time_formatted: str
    top_speed_mph: float
    distance_error_pct: float


class TransponderVerificationSummary(BaseModel):
    fastest_flying_lap_num: int
    fastest_flying_lap_s: float
    fastest_flying_lap_formatted: str
    mean_flying_lap_s: float
    mean_flying_lap_formatted: str
    gps_circuit_length_m: float
    gps_circuit_length_mi: float
    wot_gps_speed_max_dev_pct: float
    wot_gps_speed_median_dev_pct: float
    forensic_status: Literal["VERIFIED", "WARN", "FLAGGED"]
    sample_flying_laps: List[TransponderLapSample]


class AnalysisResponse(BaseModel):
    session_id: str
    session_label: str
    detected_platform: str
    file_count: int
    total_laps: int
    flying_laps_count: int
    all_flying_laps_total: Optional[int] = None
    lap_window_mode: Optional[LapWindowMode] = None
    lap_window_label: Optional[str] = None
    golden_lap_number: int
    golden_lap_time_s: float
    golden_lap_time_formatted: str
    track_name: str
    track_length_m: float
    elevation_delta_m: float
    max_climb_pct: float
    max_drop_pct: float
    sample_rate_hz: float
    total_samples: int
    wot_samples: int
    solve_time_ms: float
    chassis: ChassisProfile
    gps_only_mode: bool = False
    effective_cda_ref_m2: Optional[float] = None
    cda_bound_pct: Optional[float] = None
    vision_override_active: bool = False
    vision_override_label: Optional[str] = None
    bound_cda_prior: bool
    use_dynamic_fuel_mass: bool
    tire_compound: TireCompound = "r_comp_200tw"
    crr_used: float = 0.0195
    wind_applied_mph: float = 0.0
    wind_applied_dir_deg: Optional[float] = None
    wind_applied_cardinal: Optional[str] = None
    k_aero_m_inv: float
    k_aero_se_m_inv: float
    k_aero_unconstrained_m_inv: float
    k_aero_prior_m_inv: float
    fitted_cda_m2: float
    compliance: ComplianceMetrics
    channel_mappings: List[ChannelMappingInfo]
    gear_clusters: List[DetectedGearCluster]
    dyno_bins: List[DynoBinPoint]
    dyno_smooth_50rpm: List[InterpolatedDynoPoint]
    wot_scatter_samples: Optional[List[WotScatterSample]] = None
    transponder_audit: Optional[TransponderVerificationSummary] = None
    track_map: List[TrackMapStation]
    laps: List[LapSummary]
    anticheat_gates: List[AntiCheatGateResult]

