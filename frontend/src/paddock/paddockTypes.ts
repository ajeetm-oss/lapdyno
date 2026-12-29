import type { CorrectionDisplayMode, CustomVehicleCategory, TireCompound } from '../types';

export type LoggerKind = 'aim' | 'aim_drk' | 'vbox' | 'motec' | 'phone' | 'other' | 'none' | '';

export interface PaddockFileEntry {
  name: string;
  size: number;
  mtime: string;
  source: string;
  origin: string;
  added_at: string;
}

export interface PaddockVehicle {
  mode?: 'catalog' | 'stock';
  chassis_id?: string;
  label?: string;
  stock?: {
    makeModel: string;
    category: CustomVehicleCategory;
    cdaM2: number;
    drivetrainLossPct: number;
    fuelTankLbs: number;
  };
}

export interface PaddockWeather {
  ambient_temp_f?: number | null;
  baro_inhg?: number | null;
  humidity_pct?: number | null;
  wind_speed_mph?: number | null;
  wind_dir_deg?: number | null;
  source?: 'auto' | 'manual';
  source_label?: string;
}

export interface DynoPull {
  whp?: number | null;
  wtq?: number | null;
  note?: string;
}

export interface PaddockDyno {
  make?: string;
  sheet_date?: string;
  correction?: CorrectionDisplayMode;
  cf?: number | null;
  gear?: string;
  six_pt_whp?: number | null;
  pulls: DynoPull[];
  notes?: string;
}

export interface PaddockResult {
  peak_whp: number;
  peak_wtq: number | null;
  six_pt_whp: number;
  peak_rpm: number;
  correction: CorrectionDisplayMode;
  correction_cf: number;
  solved_at: string;
  platform: string;
  laps: number;
  flying_laps: number;
  wot_seconds: number;
  gps_only: boolean;
  session_time: string;
  session_date: string | null;
  files: string[];
  weight_lbs: number;
  vehicle_label: string;
  warnings: string[];
}

export interface PaddockComparison {
  dyno_best_whp: number;
  delta_whp: number;
  delta_pct: number;
  six_pt_delta_pct: number | null;
  flagged: boolean;
  threshold_pct: number;
}

export type ReviewStatus = 'pending' | 'ok' | 'ok_with_note' | 'needs_tony' | 'hold';
export type EmailStatus = 'none' | 'ready' | 'drafted' | 'sent';

export type AeroTrimLevel = 'default' | 'stock' | 'mild' | 'club_race' | 'big_aero' | 'photo' | 'manual';

export interface PaddockAero {
  trim?: AeroTrimLevel;
  cda_m2?: number | null;
  base_shell_cda_m2?: number | null;
  feature_ids?: string[];
  detected_vehicle?: string;
  label?: string;
}

export interface AeroFeatureDef {
  id: string;
  label: string;
  delta_cda_m2: number;
}

export interface SmartIngestResponse {
  car: PaddockCar;
  classified: { name: string; kind: 'telemetry' | 'car_photo' | 'dyno_sheet' | 'ignored' }[];
  aero_result: AeroPhotoAnalysisResponse | null;
  dyno_result: DynoSheetScanResponse | null;
  notices: string[];
}

export interface DynoSheetScanResponse {
  status: 'ok' | 'no_key' | 'no_photos' | 'cap_reached' | 'offline_or_error';
  message?: string;
  calls_used?: number;
  calls_cap?: number;
  make?: string;
  correction?: CorrectionDisplayMode | '';
  cf?: number | null;
  sheet_date?: string;
  gear?: string;
  six_pt_whp?: number | null;
  pulls?: DynoPull[];
  summary?: string;
  model_used?: string;
  car?: PaddockCar;
}

export interface AeroPhotoAnalysisResponse {
  status: 'ok' | 'no_key' | 'no_photos' | 'cap_reached' | 'offline_or_error';
  message?: string;
  calls_used?: number;
  calls_cap?: number;
  detected_vehicle?: string;
  matched_chassis_id?: string;
  vehicle_category?: CustomVehicleCategory;
  curb_weight_lbs?: number | null;
  drivetrain?: 'RWD' | 'FWD' | 'AWD';
  drivetrain_loss_pct?: number;
  fuel_tank_lbs?: number;
  base_shell_cda_m2?: number;
  camera_views_visible?: string[];
  detected_feature_ids?: string[];
  occluded_feature_ids?: string[];
  suggested_cda_m2?: number;
  reasoning?: string;
  model_used?: string;
  features?: AeroFeatureDef[];
  car?: PaddockCar;
}

export const AERO_TRIM_OPTIONS: { value: AeroTrimLevel; label: string; deltaM2: number }[] = [
  { value: 'default', label: 'Profile default', deltaM2: 0 },
  { value: 'stock', label: 'Stock / No Aero', deltaM2: 0 },
  { value: 'mild', label: 'Mild (lip / spoiler)', deltaM2: 0.06 },
  { value: 'club_race', label: 'Club Race (splitter + wing)', deltaM2: 0.25 },
  { value: 'big_aero', label: 'Big Aero / Time Attack', deltaM2: 0.37 },
  { value: 'photo', label: 'From car photo', deltaM2: 0 },
  { value: 'manual', label: 'Manual Cd·A', deltaM2: 0 },
];

export const AERO_FEATURE_OPTIONS: AeroFeatureDef[] = [
  { id: 'front_splitter', label: 'Extended front splitter', delta_cda_m2: 0.065 },
  { id: 'dive_planes', label: 'Front dive planes / canards', delta_cda_m2: 0.032 },
  { id: 'gt_wing', label: 'High-mount rear GT wing', delta_cda_m2: 0.185 },
  { id: 'rear_diffuser', label: 'Underbody rear diffuser', delta_cda_m2: 0.03 },
  { id: 'open_top', label: 'Open top / hardtop removed', delta_cda_m2: 0.075 },
  { id: 'open_race_windows', label: 'Open side windows / nets', delta_cda_m2: 0.055 },
  { id: 'r_compound_wide', label: 'Wide slicks / R-comps (≥275mm)', delta_cda_m2: 0.055 },
];

export type WeightSource = 'scaled' | 'comp_weight' | 'estimated';

export const WEIGHT_SOURCE_OPTIONS: { value: WeightSource; label: string }[] = [
  { value: 'scaled', label: 'Scaled today' },
  { value: 'comp_weight', label: 'Recent comp weight' },
  { value: 'estimated', label: 'Rough guess' },
];

export interface PaddockCar {
  id: string;
  car_number: string;
  driver_name: string;
  email: string;
  logger: LoggerKind;
  consent: boolean;
  created_at: string;
  updated_at?: string;
  files: PaddockFileEntry[];
  selected_files: string[];
  photos: { name: string; added_at: string }[];
  car_photos?: { name: string; added_at: string }[];
  vehicle: PaddockVehicle;
  aero?: PaddockAero;
  tires?: TireCompound | '';
  weight_lbs?: number | null;
  weight_source?: WeightSource;
  weight_confirmed?: boolean;
  track_weather: PaddockWeather;
  dyno: PaddockDyno;
  result?: PaddockResult | null;
  comparison?: PaddockComparison | null;
  car_changed?: boolean;
  review: { status: ReviewStatus; notes: string };
  email_status: EmailStatus;
  email_draft?: { subject: string; body_md: string };
  sheet_pdf?: string;
  last_solve_error?: string | null;
  notes: string;
}

export interface PaddockEvent {
  name: string;
  date: string;
  track: string;
  drop_pin: string;
  flag_threshold_pct: number;
  default_correction: CorrectionDisplayMode;
  dyno_make: string;
  lookback_hours: number;
  aero_photo_calls?: number;
  aero_photo_cap?: number;
  watch_folders: string[];
  _event_dir?: string;
  _platform?: string;
  _gemini_configured?: boolean;
}

export interface InboxItem {
  key: string;
  name: string;
  folder: string;
  kind: 'inbox' | 'watch' | 'usb';
  size: number;
  mtime: string;
  stable: boolean;
  assigned_to: string | null;
  unsupported_hint: string | null;
}

export interface InboxResponse {
  items: InboxItem[];
  drives: { path: string; label: string }[];
  watch_folders: string[];
  watch_folders_found: boolean[];
}

export type CarStage = 'signed_up' | 'data_in' | 'sheet_in' | 'problem' | 'solved' | 'reviewed' | 'flagged' | 'ready' | 'drafted' | 'sent';

export const STAGE_META: Record<CarStage, { label: string; tone: string }> = {
  signed_up: { label: 'Signed up', tone: 'slate' },
  data_in: { label: 'Data in', tone: 'sky' },
  sheet_in: { label: 'Dyno sheet in', tone: 'sky' },
  problem: { label: 'Problem', tone: 'red' },
  solved: { label: 'Solved', tone: 'violet' },
  flagged: { label: 'Flagged', tone: 'red' },
  reviewed: { label: 'Reviewed', tone: 'emerald' },
  ready: { label: 'Email ready', tone: 'amber' },
  drafted: { label: 'Draft in Gmail', tone: 'amber' },
  sent: { label: 'Sent', tone: 'emerald' },
};

export function bestDynoPull(dyno: PaddockDyno | undefined): DynoPull | null {
  const pulls = (dyno?.pulls || []).filter((p) => Number(p.whp) > 0);
  if (!pulls.length) return null;
  return pulls.reduce((a, b) => (Number(b.whp) > Number(a.whp) ? b : a));
}

export function hasDynoNumbers(car: PaddockCar): boolean {
  return bestDynoPull(car.dyno) !== null;
}

export function carStage(car: PaddockCar): CarStage {
  if (car.email_status === 'sent') return 'sent';
  if (car.email_status === 'drafted') return 'drafted';
  if (car.email_status === 'ready') return 'ready';
  const rs = car.review?.status;
  if (rs === 'ok' || rs === 'ok_with_note') return 'reviewed';
  if (car.last_solve_error) return 'problem';
  if (car.result && hasDynoNumbers(car)) {
    if (car.comparison?.flagged || rs === 'needs_tony' || rs === 'hold') return 'flagged';
    return 'solved';
  }
  if (hasDynoNumbers(car)) return car.files.length ? 'sheet_in' : 'signed_up';
  if (car.files.length) return 'data_in';
  return 'signed_up';
}

export const LOGGER_OPTIONS: { value: LoggerKind; label: string }[] = [
  { value: 'aim', label: 'AiM' },
  { value: 'aim_drk', label: 'AiM (old, .drk)' },
  { value: 'vbox', label: 'VBOX / SD card' },
  { value: 'motec', label: 'MoTeC' },
  { value: 'phone', label: 'Phone app' },
  { value: 'other', label: 'Other' },
  { value: 'none', label: 'None' },
];

export const DYNO_CORRECTION_OPTIONS: { value: CorrectionDisplayMode; label: string }[] = [
  { value: 'sae_j1349', label: 'SAE' },
  { value: 'std', label: 'STD' },
  { value: 'uncorrected', label: 'Uncorrected' },
  { value: 'din_70020', label: 'DIN' },
];
