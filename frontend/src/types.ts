export interface NasaClassRule {
  id: string;
  label: string;
  st_class: string;
  tt_class: string;
  min_wt_hp: number;
  pass_with_rounding: number;
  description: string;
}

export type TireCompound = 'street' | 'hoosier_rces' | 'r_comp_200tw' | 'slick';

export interface TireCompoundOption {
  value: TireCompound;
  label: string;
  shortLabel: string;
  crr: number;
  specNote: string;
}

export const TIRE_COMPOUND_OPTIONS: TireCompoundOption[] = [
  {
    value: 'hoosier_rces',
    label: 'Hoosier RCES Endurance Spec (P245/40ZR17)',
    shortLabel: 'Hoosier RCES Spec',
    crr: 0.0185,
    specNote: 'Rolling resistance Crr 0.0185 • P245/40ZR17 Endurance',
  },
  {
    value: 'r_comp_200tw',
    label: '200TW Track / R-Compound (Maxxis VR2, Toyo RR)',
    shortLabel: '200TW / R-Comp',
    crr: 0.0195,
    specNote: 'Rolling resistance Crr 0.0195 • Maxxis VR2 / Toyo RR',
  },
  {
    value: 'slick',
    label: 'Full Racing Slick (Hoosier R7 / Slick)',
    shortLabel: 'Racing Slick',
    crr: 0.0220,
    specNote: 'Rolling resistance Crr 0.0220 • Hoosier R7 / Slick',
  },
  {
    value: 'street',
    label: 'Street Tire (300TW+ Summer / Touring)',
    shortLabel: 'Street Tire (300TW+)',
    crr: 0.015,
    specNote: 'Rolling resistance Crr 0.0150 • 300TW+ Touring',
  },
];

export function getTireCompoundOption(
  compound?: TireCompound | null
): TireCompoundOption | undefined {
  return TIRE_COMPOUND_OPTIONS.find((opt) => opt.value === compound);
}

export type VehicleCategory =
  | 'mid_engine_compact'
  | 'sports_coupe'
  | 'sedan_hatch'
  | 'open_top_roadster'
  | 'prototype_open_wheel'
  | 'catalog_preset';

export type CustomVehicleCategory = Exclude<VehicleCategory, 'catalog_preset'>;

export interface VehicleCategoryOption {
  value: CustomVehicleCategory;
  label: string;
  shortLabel: string;
  cdaRefM2: number;
  frontalAreaM2: number;
  drivetrainLossPct: number;
  fuelTankLbs: number;
  defaultClass: string;
  defaultModFactor: number;
  examples: string;
}

export const VEHICLE_CATEGORY_OPTIONS: VehicleCategoryOption[] = [
  {
    value: 'mid_engine_compact',
    label: 'Lightweight Mid-Engine / Compact Sports',
    shortLabel: 'Mid-Engine / Compact',
    cdaRefM2: 0.65,
    frontalAreaM2: 1.78,
    drivetrainLossPct: 13.0,
    fuelTankLbs: 70.0,
    defaultClass: 'ST4',
    defaultModFactor: 0.0,
    examples: 'Lotus Elise/Exige, Alfa 4C, MR2, Cayman/Boxster',
  },
  {
    value: 'sports_coupe',
    label: 'Sports Coupe / GT',
    shortLabel: 'Sports Coupe / GT',
    cdaRefM2: 0.735,
    frontalAreaM2: 2.06,
    drivetrainLossPct: 14.0,
    fuelTankLbs: 100.0,
    defaultClass: 'ST3',
    defaultModFactor: 0.0,
    examples: 'Supra, Mustang, Camaro, M2/M4, 911, 350Z/370Z',
  },
  {
    value: 'sedan_hatch',
    label: 'Sport Sedan / Hot Hatch',
    shortLabel: 'Sedan / Hot Hatch',
    cdaRefM2: 0.765,
    frontalAreaM2: 2.18,
    drivetrainLossPct: 14.5,
    fuelTankLbs: 90.0,
    defaultClass: 'ST4',
    defaultModFactor: 0.2,
    examples: 'Civic Type R, WRX STI, Evo, Golf R/GTI, Elantra N',
  },
  {
    value: 'open_top_roadster',
    label: 'Open-Top Roadster / Convertible',
    shortLabel: 'Open-Top Roadster',
    cdaRefM2: 0.74,
    frontalAreaM2: 1.82,
    drivetrainLossPct: 13.5,
    fuelTankLbs: 75.0,
    defaultClass: 'ST5',
    defaultModFactor: 0.3,
    examples: 'Open-top Miata/S2000/Boxster, Caterham, Exocet',
  },
  {
    value: 'prototype_open_wheel',
    label: 'Track Prototype / Radical / Open-Wheel',
    shortLabel: 'Prototype / Open-Wheel',
    cdaRefM2: 0.82,
    frontalAreaM2: 1.55,
    drivetrainLossPct: 11.5,
    fuelTankLbs: 65.0,
    defaultClass: 'ST1',
    defaultModFactor: -0.6,
    examples: 'Radical SR3/SR8, Rush SR, Spec Racer Ford, Formula',
  },
];

export function getVehicleCategoryOption(
  category?: string | null
): VehicleCategoryOption | undefined {
  return VEHICLE_CATEGORY_OPTIONS.find((opt) => opt.value === category);
}

export function buildCustomChassisProfile(
  baseOther: ChassisProfile,
  customMakeModel?: string | null,
  customVehicleCategory?: string | null,
  customDrivetrainLossPct?: number | null,
  customFuelTankLbs?: number | null
): ChassisProfile {
  const catOpt = getVehicleCategoryOption(customVehicleCategory);
  const cleanedModel = (customMakeModel || '').trim().slice(0, 120);
  const dtLoss =
    typeof customDrivetrainLossPct === 'number' &&
    Number.isFinite(customDrivetrainLossPct) &&
    customDrivetrainLossPct >= 5 &&
    customDrivetrainLossPct <= 35
      ? Number(customDrivetrainLossPct.toFixed(1))
      : catOpt
        ? catOpt.drivetrainLossPct
        : baseOther.drivetrain_loss_pct;
  const fuelTank =
    typeof customFuelTankLbs === 'number' &&
    Number.isFinite(customFuelTankLbs) &&
    customFuelTankLbs >= 25 &&
    customFuelTankLbs <= 220
      ? Number(customFuelTankLbs.toFixed(1))
      : catOpt
        ? catOpt.fuelTankLbs
        : baseOther.fuel_tank_lbs;
  return {
    ...baseOther,
    id: 'other',
    car_number: 'OTH',
    name: cleanedModel || 'Other (Unlisted Vehicle)',
    make_model: cleanedModel || 'Unlisted Vehicle',
    default_class: catOpt ? catOpt.defaultClass : baseOther.default_class,
    default_mod_factor: catOpt ? catOpt.defaultModFactor : baseOther.default_mod_factor,
    cda_ref_m2: catOpt ? catOpt.cdaRefM2 : baseOther.cda_ref_m2,
    drivetrain_loss_pct: dtLoss,
    fuel_tank_lbs: fuelTank,
    declared_gear_ratios: {},
    default_cda_bound_pct: 0.18,
  };
}

export interface ChassisProfile {
  id: string;
  car_number: string;
  name: string;
  make_model: string;
  default_class: string;
  default_weight_lbs: number;
  default_mod_factor: number;
  cda_ref_m2: number;
  ref_mass_kg: number;
  drivetrain_loss_pct: number;
  fuel_tank_lbs: number;
  declared_gear_ratios: Record<string, number>;
  default_tire_compound?: TireCompound | null;
  default_cda_bound_pct?: number | null;
}

export interface SamplePresetInfo {
  id: string;
  label: string;
  platform: string;
  category: 'baseline' | 'logger_platform' | 'anticheat_demo';
  description: string;
  filename: string;
}

export interface MetadataCatalogResponse {
  classes: NasaClassRule[];
  chassis_list: ChassisProfile[];
  presets: SamplePresetInfo[];
}

export interface ChannelMappingInfo {
  canonical_name: string;
  source_column: string;
  source_unit: string;
  target_unit: string;
  status: 'mapped' | 'derived' | 'fallback';
}

export interface DetectedGearCluster {
  gear: number;
  rpm_per_kmh: number;
  relative_ratio: number;
  sample_count: number;
  inertia_gamma: number;
}

export interface DynoBinPoint {
  rpm: number;
  p_spec_w_kg: number;
  p_spec_se_w_kg: number;
  whp: number;
  whp_ci_low: number;
  whp_ci_high: number;
  bhp: number;
  wtq_lbft?: number;
  wtq_ci_low?: number;
  wtq_ci_high?: number;
  ctq_lbft?: number;
  sample_count: number;
  is_nasa_6pt: boolean;
  v_mean_ms?: number;
  v_cube_mean?: number;
  hdg_sin?: number;
  hdg_cos?: number;
  gear3_whp: number | null;
  gear3_wtq?: number | null;
  gear3_count: number;
  gear3_hdg_sin?: number | null;
  gear3_hdg_cos?: number | null;
  gear4_whp: number | null;
  gear4_wtq?: number | null;
  gear4_count: number;
  gear4_hdg_sin?: number | null;
  gear4_hdg_cos?: number | null;
  gear5_whp: number | null;
  gear5_wtq?: number | null;
  gear5_count: number;
  gear5_hdg_sin?: number | null;
  gear5_hdg_cos?: number | null;
}

export interface InterpolatedDynoPoint {
  rpm: number;
  p_spec_w_kg: number;
  whp: number;
  whp_ci_low: number;
  whp_ci_high: number;
  bhp: number;
  wtq_lbft?: number;
  wtq_ci_low?: number;
  wtq_ci_high?: number;
  ctq_lbft?: number;
  is_nasa_6pt: boolean;
}

export interface TrackMapStation {
  s_m: number;
  x_m: number;
  y_m: number;
  lat_deg: number;
  lon_deg: number;
  altitude_m: number;
  grade_pct: number;
  wot_count: number;
  is_wot_zone: boolean;
  dominant_gear: number | null;
}

export interface LapSummary {
  lap_number: number;
  is_flying: boolean;
  is_golden: boolean;
  lap_time_s: number;
  lap_time_formatted: string;
  gps_distance_m: number;
  integrated_v_distance_m: number;
  distance_error_pct: number;
  avg_satellites: number;
  fuel_level_pct: number | null;
  estimated_mass_lbs: number;
  wot_sample_count: number;
  top_speed_kmh: number;
  top_speed_mph: number;
}

export interface AntiCheatGateResult {
  gate_id: string;
  name: string;
  exploit_vector: string;
  countermeasure: string;
  status: 'PASS' | 'WARN' | 'FAIL';
  metric_label: string;
  metric_value: string;
  threshold_label: string;
  detail: string;
}

export type FilingMode = 'nasa_6pt' | 'peak';

export interface ComplianceMetrics {
  selected_class: string;
  min_class_ratio: number;
  pass_floor_ratio: number;
  filing_mode: FilingMode;
  scale_weight_lbs: number;
  scale_weight_kg: number;
  mod_factor: number;
  ambient_temp_f: number;
  baro_inhg: number;
  humidity_pct: number;
  sae_j1349_factor: number;
  std_factor?: number;
  din_70020_factor?: number;
  air_density_kg_m3: number;
  peak_rpm: number;
  peak_spec_w_kg: number;
  peak_spec_se_w_kg: number;
  peak_whp: number;
  peak_whp_rounded: number;
  peak_bhp_rounded: number;
  peak_wtq_lbft?: number;
  peak_wtq_rpm?: number;
  avg_wtq_lbft?: number;
  nasa_6pt_rpms: number[];
  nasa_6pt_spec_w_kg: number;
  nasa_6pt_whp: number;
  nasa_6pt_whp_rounded: number;
  nasa_6pt_bhp_rounded: number;
  certified_whp: number;
  certified_whp_rounded: number;
  base_wt_hp: number;
  adjusted_wt_hp: number;
  margin_wt_hp: number;
  verdict: 'PASS' | 'BORDERLINE' | 'FLAGGED';
  verdict_title: string;
  verdict_subtitle: string;
  tamper_flagged: boolean;
}

export type LapWindowMode = 'all' | 'first_5' | 'last_5_scale' | 'custom';

export type CorrectionDisplayMode = 'sae_j1349' | 'std' | 'din_70020' | 'uncorrected';

export interface WotScatterSample {
  rpm: number;
  p_spec_w_kg: number;
  whp: number;
  wtq_lbft?: number;
  gear: number;
  lap: number;
}

export interface TransponderVerificationSummary {
  fastest_flying_lap_num: number;
  fastest_flying_lap_s: number;
  fastest_flying_lap_formatted: string;
  mean_flying_lap_s: number;
  mean_flying_lap_formatted: string;
  gps_circuit_length_m: number;
  gps_circuit_length_mi: number;
  wot_gps_speed_max_dev_pct: number;
  wot_gps_speed_median_dev_pct: number;
  forensic_status: 'VERIFIED' | 'WARN' | 'FLAGGED';
  sample_flying_laps: {
    lap_number: number;
    lap_time_formatted: string;
    top_speed_mph: number;
    distance_error_pct: number;
  }[];
}

export interface PinnedBaselineRun {
  pinned_at_iso: string;
  label: string;
  vehicle_name: string;
  scale_weight_lbs: number;
  ambient_temp_f: number;
  baro_inhg: number;
  humidity_pct: number;
  sae_j1349_factor: number;
  std_factor?: number;
  din_70020_factor?: number;
  lap_window_label: string;
  peak_whp_sae: number;
  peak_rpm: number;
  peak_wtq_sae?: number;
  powerband_avg_whp_sae: number;
  dyno_smooth_50rpm: InterpolatedDynoPoint[];
}

export interface AnalysisResponse {
  session_id: string;
  session_label: string;
  detected_platform: string;
  file_count: number;
  total_laps: number;
  flying_laps_count: number;
  all_flying_laps_total?: number;
  lap_window_mode?: LapWindowMode;
  lap_window_label?: string;
  golden_lap_number: number;
  golden_lap_time_s: number;
  golden_lap_time_formatted: string;
  track_name: string;
  track_length_m: number;
  elevation_delta_m: number;
  max_climb_pct: number;
  max_drop_pct: number;
  sample_rate_hz: number;
  total_samples: number;
  wot_samples: number;
  solve_time_ms: number;
  chassis: ChassisProfile;
  effective_cda_ref_m2?: number;
  cda_bound_pct?: number;
  vision_override_active?: boolean;
  vision_override_label?: string | null;
  bound_cda_prior: boolean;
  use_dynamic_fuel_mass: boolean;
  tire_compound?: TireCompound;
  crr_used?: number;
  wind_applied_mph?: number;
  wind_applied_dir_deg?: number | null;
  wind_applied_cardinal?: string | null;
  k_aero_m_inv: number;
  k_aero_se_m_inv: number;
  k_aero_unconstrained_m_inv: number;
  k_aero_prior_m_inv: number;
  fitted_cda_m2: number;
  compliance: ComplianceMetrics;
  channel_mappings: ChannelMappingInfo[];
  gear_clusters: DetectedGearCluster[];
  dyno_bins: DynoBinPoint[];
  dyno_smooth_50rpm: InterpolatedDynoPoint[];
  wot_scatter_samples?: WotScatterSample[];
  transponder_audit?: TransponderVerificationSummary;
  track_map: TrackMapStation[];
  laps: LapSummary[];
  anticheat_gates: AntiCheatGateResult[];
  gps_only_mode?: boolean;
}

export interface ChannelOverrideSpec {
  column: string;
  unit?: string;
}

export interface SolveParams {
  preset_id?: string;
  use_last_upload: boolean;
  chassis_id: string;
  target_class: string;
  scale_weight_lbs: number;
  mod_factor: number;
  ambient_temp_f: number;
  baro_inhg: number;
  humidity_pct: number;
  wind_speed_mph?: number | null;
  wind_dir_deg?: number | null;
  lap_window_mode?: LapWindowMode;
  lap_range_start?: number | null;
  lap_range_end?: number | null;
  filing_mode: FilingMode;
  bound_cda_prior: boolean;
  use_dynamic_fuel_mass: boolean;
  tire_compound?: TireCompound;
  cda_override_m2?: number | null;
  cda_bound_pct?: number;
  vision_override_label?: string | null;
  custom_make_model?: string | null;
  custom_vehicle_category?: VehicleCategory | null;
  custom_drivetrain_loss_pct?: number | null;
  custom_fuel_tank_lbs?: number | null;
  channel_overrides?: Record<string, ChannelOverrideSpec>;
}

export type FrontierProviderMode = 'offline_edge' | 'gemini' | 'openai';

export interface FrontierProviderConfig {
  mode: FrontierProviderMode;
  apiKey: string;
  modelName: string;
}

export interface VisionAeroFeature {
  id: string;
  label: string;
  detected: boolean;
  delta_cda_m2: number;
  delta_mod_factor: number;
  rule_ref: string;
}

export interface VisionPhotoViewpoint {
  photo_index: number;
  photo_name: string;
  viewpoint:
    | 'front'
    | 'front_3_4'
    | 'side'
    | 'rear_3_4'
    | 'rear'
    | 'overhead_or_detail'
    | 'non_vehicle';
  detected_make_model: string;
  color_livery_summary: string;
}

export interface VisionPriorAssessment {
  engine_badge: string;
  detected_vehicle: string;
  confidence_pct: number;
  static_cda_m2: number;
  estimated_cd: number;
  estimated_frontal_area_m2: number;
  overwritten_cda_m2: number;
  recommended_bound_pct: number;
  static_mod_factor: number;
  recommended_mod_factor: number;
  aero_features: VisionAeroFeature[];
  reasoning_summary: string;
  nasa_rule_citations: string[];
  photo_thumbnails: string[];
  photo_count?: number;
  same_vehicle_verified?: boolean;
  same_vehicle_confidence_pct?: number;
  same_vehicle_summary?: string;
  chassis_match_verified?: boolean;
  chassis_match_summary?: string;
  expected_make_model?: string;
  detected_make_model?: string;
  open_identification_mode?: boolean;
  matched_catalog_chassis_id?: string | null;
  inferred_vehicle_category?: CustomVehicleCategory;
  make_model_identified?: boolean;
  photo_viewpoints?: VisionPhotoViewpoint[];
  occluded_feature_ids?: string[];
}

export interface ZeroShotChannelMapItem {
  canonical_key: string;
  canonical_label: string;
  source_column: string | null;
  inferred_unit: string;
  confidence_pct: number;
  rationale: string;
  /** True once the user has picked the column/unit by hand in the Custom Column Mapper. */
  user_selected?: boolean;
}

export interface ZeroShotSchemaResult {
  engine_badge: string;
  filename: string;
  total_columns: number;
  extracted_columns: string[];
  sample_rows_inspected: number;
  mappings: ZeroShotChannelMapItem[];
  warnings: string[];
  kinematic_proof: string;
}

export interface CounterfactualSweepRow {
  scenario_label: string;
  cda_m2: number;
  certified_whp: number;
  adjusted_wt_hp: number;
  verdict: 'PASS' | 'BORDERLINE' | 'FLAGGED';
}

export interface StewardDiagnosticBrief {
  engine_badge: string;
  generated_at_iso: string;
  headline_assessment: string;
  verdict_robustness: 'ROBUST' | 'PRIOR_SENSITIVE' | 'TAMPER_CONFIRMED';
  aero_sweep: CounterfactualSweepRow[];
  diagnostic_checks: {
    check_name: string;
    status: 'PASS' | 'WARN' | 'FLAG';
    evidence: string;
  }[];
  narrative_brief: string;
  rule_citations: string[];
}

export type WeatherSourceKind =
  | 'live_metar_archive'
  | 'live_forecast_obs'
  | 'firebase_ai_metar'
  | 'isa_climatology_fallback';

export interface CircuitWeatherRecognition {
  circuit_id: string;
  circuit_name: string;
  circuit_config: string;
  region_label: string;
  icao_station: string;
  station_name: string;
  lat_deg: number;
  lon_deg: number;
  elevation_m: number;
  elevation_ft: number;
  session_timestamp_utc: string | null;
  session_local_ymd?: string | null;
  session_time_label: string;
  weather_timestamp_local?: string | null;
  weather_timestamp_utc?: string | null;
  metar_obs_window?: string | null;
  timestamp_precision?: 'exact_telemetry' | 'date_midday_est' | 'climatology_no_date';
  gps_clock_utc?: string | null;
  telemetry_omits_date?: boolean;
  session_date_override?: string | null;
  ambient_temp_f: number;
  baro_inhg: number;
  sea_level_altimeter_inhg: number;
  humidity_pct: number;
  wind_mph: number | null;
  wind_dir_deg?: number | null;
  wind_cardinal?: string | null;
  sae_j1349_factor: number;
  std_factor?: number;
  din_70020_factor?: number;
  air_density_kg_m3: number;
  weather_source: WeatherSourceKind;
  source_badge: string;
  auto_applied: boolean;
}

export type CalibrationEngineArch = 'na_vvt' | 'turbo_wastegate' | 'dbw_electronic';

export interface RpmCalibrationZone {
  zone_id: string;
  zone_label: string;
  rpm_range_label: string;
  rpm_min: number;
  rpm_max: number;
  measured_avg_wtq_lbft: number;
  target_avg_wtq_lbft: number;
  delta_wtq_lbft: number;
  measured_avg_whp: number;
  target_avg_whp: number;
  recommended_trim_pct: number;
  ecu_lever: string;
  calibration_action: string;
}

export interface TargetCurvePoint {
  rpm: number;
  target_whp: number;
  target_wtq_lbft: number;
}

export interface ShiftDropPoint {
  transition_label: string;
  shift_from_rpm: number;
  landing_rpm: number;
  landing_headroom_lbft: number;
}

export interface StraightawayGainSummary {
  wot_sector_count: number;
  total_wot_distance_m: number;
  baseline_wot_time_s: number;
  optimized_wot_time_s: number;
  lap_time_delta_s: number; // negative = faster lap time (e.g. -0.38s)
  max_trap_speed_gain_mph: number;
  baseline_max_trap_mph: number;
  optimized_max_trap_mph: number;
}

export interface TeamCalibrationPlan {
  engine_badge: string;
  generated_at_iso: string;
  solve_duration_ms: number;
  engine_arch: CalibrationEngineArch;
  accepted_whp_limit: number;
  guardband_whp: number;
  guarded_ceiling_whp: number;
  headline_strategy: string;
  shift_drops: ShiftDropPoint[];
  straightaway_sim: StraightawayGainSummary;
  rpm_zones: RpmCalibrationZone[];
  target_curve_50rpm: TargetCurvePoint[];
  calibration_checklist: string[];
  guardrail_note: string;
}

/** Accepted total scale weight (car + driver) in lbs — shared by the weight input and the solve-params guard. */
export const SCALE_WEIGHT_MIN_LBS = 1200;
export const SCALE_WEIGHT_MAX_LBS = 5500;

/** Typed scale weight → lbs, or null when blank / not a number / outside the accepted range. */
export function parseScaleWeightLbs(raw: string): number | null {
  if (raw.trim() === '') return null;
  const v = Number(raw);
  if (!Number.isFinite(v) || v < SCALE_WEIGHT_MIN_LBS || v > SCALE_WEIGHT_MAX_LBS) return null;
  return v;
}

/**
 * True while a partly typed whole number could still reach the accepted range by typing more
 * digits (e.g. "2", "29", "290" on the way to "2908"), so it isn't flagged red mid-keystroke.
 */
export function canStillBecomeValidScaleWeight(raw: string): boolean {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return false;
  const v = Number(s);
  for (let scale = 10; v * scale <= SCALE_WEIGHT_MAX_LBS; scale *= 10) {
    if ((v + 1) * scale - 1 >= SCALE_WEIGHT_MIN_LBS) return true;
  }
  return false;
}
