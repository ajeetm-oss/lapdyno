/**
 * Paddock solving: always uses the in-browser TypeScript engine (never the Python backend),
 * so every number in the WTCC comparison comes from the same engine as lapdyno.web.app.
 */
import { generateDynoSheetPdfBytes } from '../dynoSheetPdf';
import { getCorrectionModeMeta, getCorrectionScale, resolveCorrectionFactor } from '../exportDynoCsv';
import {
  expandUploadedTelemetryFiles,
  getOfflineCatalog,
  MIN_WOT_DURATION_S,
  parseAndSolveUploadedFile,
} from '../offlineEngine';
import type {
  AnalysisResponse,
  ChassisProfile,
  CircuitWeatherRecognition,
  CorrectionDisplayMode,
  FrontierProviderConfig,
  SolveParams,
} from '../types';
import { getVehicleCategoryOption } from '../types';
import { recognizeWeatherAndCircuitFromFile } from '../weatherCircuitEngine';
import { paddockApi } from './paddockApi';
import type {
  PaddockCar,
  PaddockComparison,
  PaddockEvent,
  PaddockResult,
  PaddockWeather,
} from './paddockTypes';
import { AERO_TRIM_OPTIONS, bestDynoPull } from './paddockTypes';

/** Forces client-side helpers to stay strictly local (prevents stale-key Gemini 401 console spam). */
export const PADDOCK_OFFLINE_PROVIDER: FrontierProviderConfig = {
  mode: 'offline_edge',
  apiKey: '',
  modelName: '',
};

/** Clean stock-body CdA (before aftermarket wing/splitter) for race catalog profiles that include aero. */
const CATALOG_STOCK_BASE_CDA: Record<string, number> = {
  bmw_e36_e46_m3: 0.76,
  bmw_spec_e46: 0.72,
  chevy_c5_z06: 0.66,
  porsche_981_cayman: 0.68,
  honda_s2000_cr: 0.68,
  mazda_nd_mx5_cup: 0.67,
  toyota_gr86: 0.66,
  mazda_nb_miata: 0.68,
};

export function stockBaseCdaForCar(car: PaddockCar): number {
  const v = car.vehicle;
  if (v?.mode === 'stock' && v.stock?.cdaM2) return v.stock.cdaM2;
  if (v?.mode === 'catalog' && v.chassis_id) {
    if (CATALOG_STOCK_BASE_CDA[v.chassis_id]) return CATALOG_STOCK_BASE_CDA[v.chassis_id];
    const c = catalogChassis().find((x) => x.id === v.chassis_id);
    if (c) return Math.min(c.cda_ref_m2, 0.78);
  }
  return 0.74;
}

export function effectiveAeroForCar(car: PaddockCar): { cdaM2: number | null; boundPct: number | null; label: string | null } {
  const a = car.aero;
  const trim = a?.trim || 'default';
  if (trim === 'default') return { cdaM2: null, boundPct: null, label: null };
  if (trim === 'manual' && a?.cda_m2 && a.cda_m2 >= 0.4 && a.cda_m2 <= 1.8) {
    return { cdaM2: Number(a.cda_m2.toFixed(3)), boundPct: 0.05, label: `Manual Aero (${a.cda_m2.toFixed(2)} m²)` };
  }
  if (trim === 'photo' && a?.cda_m2 && a.cda_m2 >= 0.4 && a.cda_m2 <= 1.8) {
    return { cdaM2: Number(a.cda_m2.toFixed(3)), boundPct: 0.07, label: a.label || `Photo Aero (${a.cda_m2.toFixed(2)} m²)` };
  }
  const opt = AERO_TRIM_OPTIONS.find((o) => o.value === trim);
  if (!opt) return { cdaM2: null, boundPct: null, label: null };
  const cda = Number(Math.max(0.45, Math.min(1.65, stockBaseCdaForCar(car) + opt.deltaM2)).toFixed(3));
  const bound = trim === 'big_aero' ? 0.08 : 0.07;
  return { cdaM2: cda, boundPct: bound, label: `Aero Trim: ${opt.label}` };
}

export function catalogChassis(): ChassisProfile[] {
  return getOfflineCatalog().chassis_list.filter((c) => c.id !== 'other');
}

export function vehicleLabel(car: PaddockCar): string {
  const v = car.vehicle || {};
  if (v.mode === 'stock' && v.stock) return v.stock.makeModel;
  if (v.mode === 'catalog' && v.chassis_id) {
    const c = catalogChassis().find((x) => x.id === v.chassis_id);
    return c ? chassisDisplayName(c) : v.chassis_id;
  }
  return '';
}

/** Problems that block a solve, in plain words. In Trackside mode, dyno correction defaults to SAE so you can test files before dyno sheets arrive. */
export function solveBlockers(car: PaddockCar, requireDynoCorrection = true): string[] {
  const out: string[] = [];
  if (!car.selected_files?.length) out.push('Attach a logger file');
  if (!car.vehicle?.mode) out.push('Pick the car model (or upload a car photo)');
  if (!car.tires) out.push('Pick tires');
  if (!car.weight_lbs || car.weight_lbs < 1200 || car.weight_lbs > 5500) {
    out.push('Enter weight with driver');
  } else if (car.weight_confirmed === false) {
    out.push('Confirm weight with driver above');
  }
  if (requireDynoCorrection && !car.dyno?.correction) out.push('Pick SAE or STD (as printed on the dyno sheet)');
  return out;
}

/** Plain display name for a catalog car profile (drops the internal "#036" prefix). */
export function chassisDisplayName(c: ChassisProfile): string {
  return (c.name || c.make_model).replace(/^#\d+\s*/, '');
}

export function buildSolveParams(car: PaddockCar, weather: PaddockWeather): Omit<SolveParams, 'preset_id' | 'use_last_upload'> {
  const v = car.vehicle;
  const base: Omit<SolveParams, 'preset_id' | 'use_last_upload'> = {
    chassis_id: 'bmw_e36_e46_m3',
    target_class: 'ST4',
    scale_weight_lbs: Number(car.weight_lbs),
    mod_factor: 0,
    ambient_temp_f: Number(weather.ambient_temp_f),
    baro_inhg: Number(weather.baro_inhg),
    humidity_pct: Number(weather.humidity_pct ?? 40),
    wind_speed_mph: Number(weather.wind_speed_mph ?? 0),
    wind_dir_deg: weather.wind_dir_deg ?? null,
    lap_window_mode: 'all',
    lap_range_start: null,
    lap_range_end: null,
    filing_mode: 'nasa_6pt',
    bound_cda_prior: true,
    use_dynamic_fuel_mass: true,
    tire_compound: car.tires || undefined,
    cda_override_m2: null,
    cda_bound_pct: 0.14,
    vision_override_label: null,
    custom_make_model: null,
    custom_vehicle_category: null,
    custom_drivetrain_loss_pct: null,
    custom_fuel_tank_lbs: null,
  };
  if (v.mode === 'catalog' && v.chassis_id) {
    const c = catalogChassis().find((x) => x.id === v.chassis_id);
    if (c) {
      base.chassis_id = c.id;
      base.target_class = c.default_class;
      base.mod_factor = c.default_mod_factor;
      base.cda_bound_pct = c.default_cda_bound_pct ?? 0.14;
    }
  } else if (v.mode === 'stock' && v.stock) {
    const cat = getVehicleCategoryOption(v.stock.category);
    base.chassis_id = 'other';
    base.target_class = cat?.defaultClass || 'ST4';
    base.mod_factor = cat?.defaultModFactor ?? 0;
    base.cda_override_m2 = v.stock.cdaM2;
    base.cda_bound_pct = 0.1;
    base.vision_override_label = `Stock Spec: ${v.stock.makeModel}`;
    base.custom_make_model = v.stock.makeModel;
    base.custom_vehicle_category = v.stock.category;
    base.custom_drivetrain_loss_pct = v.stock.drivetrainLossPct;
    base.custom_fuel_tank_lbs = v.stock.fuelTankLbs;
  }
  const effAero = effectiveAeroForCar(car);
  if (effAero.cdaM2 != null) {
    base.cda_override_m2 = effAero.cdaM2;
    base.cda_bound_pct = effAero.boundPct ?? 0.07;
    base.bound_cda_prior = true;
    base.vision_override_label = effAero.label;
  }
  return base;
}

export function weatherComplete(w: PaddockWeather | undefined): boolean {
  return Boolean(w && Number(w.ambient_temp_f) > -20 && Number(w.baro_inhg) > 20 && Number(w.baro_inhg) < 32);
}

async function loadTelemetryFile(car: PaddockCar): Promise<File> {
  const files = await Promise.all(car.selected_files.map((n) => paddockApi.fetchCarFile(car.id, n)));
  // Handles .zip archives, per-lap VBOX CSVs (stitched into one session) and MoTeC .ld + .ldx pairs.
  const expanded = await expandUploadedTelemetryFiles(files);
  if (!expanded.files.length) throw new Error('No readable telemetry in the selected file(s).');
  if (expanded.files.length > 1) {
    throw new Error(
      `${expanded.files.length} separate sessions are ticked (${expanded.files
        .map((f) => f.name)
        .join(', ')}). Tick just one session in step 2. (Per-lap files from one session are combined automatically.)`
    );
  }
  return expanded.files[0];
}

/** Weather is only trusted when it came from a real observation for the session time. */
function recognitionIsReal(rec: CircuitWeatherRecognition): boolean {
  return rec.weather_source !== 'isa_climatology_fallback' && rec.timestamp_precision !== 'climatology_no_date';
}

function weatherFromRecognition(rec: CircuitWeatherRecognition): PaddockWeather {
  return {
    ambient_temp_f: Number(rec.ambient_temp_f.toFixed(1)),
    baro_inhg: Number(rec.baro_inhg.toFixed(2)),
    humidity_pct: Math.round(rec.humidity_pct),
    wind_speed_mph: rec.wind_mph != null ? Number(rec.wind_mph.toFixed(1)) : 0,
    wind_dir_deg: rec.wind_dir_deg ?? null,
    source: 'auto',
    source_label: `${rec.source_badge || 'Auto'} · ${rec.circuit_name || ''} ${rec.session_time_label || ''}`.trim(),
  };
}

const NO_REAL_WEATHER_MSG =
  "Couldn't get real weather for this session (no internet, or the file has no date/time). Type the track temperature and barometer in step 5, then solve again.";

export async function autoWeatherForCar(car: PaddockCar): Promise<{ weather: PaddockWeather; sessionTime: string; sessionDate: string | null }> {
  const file = await loadTelemetryFile(car);
  const rec = await recognizeWeatherAndCircuitFromFile(file, undefined, PADDOCK_OFFLINE_PROVIDER);
  if (!rec) throw new Error('Could not read GPS position / time from this file. Enter track weather by hand.');
  if (!recognitionIsReal(rec)) throw new Error(NO_REAL_WEATHER_MSG);
  return {
    weather: weatherFromRecognition(rec),
    sessionTime: rec.session_time_label || '',
    sessionDate: rec.session_local_ymd ?? (rec.session_timestamp_utc ? rec.session_timestamp_utc.slice(0, 10) : null),
  };
}

export interface SolveOutcome {
  analysis: AnalysisResponse;
  result: PaddockResult;
  comparison: PaddockComparison | null;
  weather: PaddockWeather;
}

export function correctionFor(car: PaddockCar, ev: PaddockEvent | null): CorrectionDisplayMode {
  return car.dyno?.correction || ev?.default_correction || 'sae_j1349';
}

export function computeComparison(car: PaddockCar, result: PaddockResult, ev: PaddockEvent | null): PaddockComparison | null {
  const best = bestDynoPull(car.dyno);
  if (!best) return null;
  const dynoWhp = Number(best.whp);
  const delta = result.peak_whp - dynoWhp;
  const pct = (delta / dynoWhp) * 100;
  const six = Number(car.dyno?.six_pt_whp);
  const threshold = ev?.flag_threshold_pct ?? 5;
  return {
    dyno_best_whp: dynoWhp,
    delta_whp: Number(delta.toFixed(1)),
    delta_pct: Number(pct.toFixed(2)),
    six_pt_delta_pct: six > 0 ? Number((((result.six_pt_whp - six) / six) * 100).toFixed(2)) : null,
    flagged: Math.abs(pct) > threshold,
    threshold_pct: threshold,
  };
}

export async function solveCar(car: PaddockCar, ev: PaddockEvent | null, requireDynoCorrection = true): Promise<SolveOutcome> {
  const blockers = solveBlockers(car, requireDynoCorrection);
  if (blockers.length) throw new Error(blockers.join(' · '));
  const file = await loadTelemetryFile(car);

  let weather = car.track_weather || {};
  let sessionTime = '';
  let sessionDate: string | null = null;
  let circuitName = '';
  let realWeatherFailed = false;
  try {
    const rec = await recognizeWeatherAndCircuitFromFile(file, undefined, PADDOCK_OFFLINE_PROVIDER);
    if (rec) {
      sessionTime = rec.session_time_label || '';
      sessionDate = rec.session_local_ymd ?? (rec.session_timestamp_utc ? rec.session_timestamp_utc.slice(0, 10) : null);
      circuitName = rec.circuit_name || '';
      if (!weatherComplete(weather)) {
        if (recognitionIsReal(rec)) weather = weatherFromRecognition(rec);
        else realWeatherFailed = true;
      }
    }
  } catch {
    /* offline or no GPS time — fall through to manual weather check */
  }
  if (!weatherComplete(weather)) {
    throw new Error(realWeatherFailed ? NO_REAL_WEATHER_MSG : 'Track weather is missing (auto weather unavailable). Type the track temperature and barometer in step 5.');
  }

  const params = buildSolveParams(car, weather);
  const analysis = await parseAndSolveUploadedFile(file, params);
  const mode = correctionFor(car, ev);
  const scale = getCorrectionScale(analysis.compliance, mode);
  const cf = mode === 'uncorrected' ? 1 : resolveCorrectionFactor(analysis.compliance, mode);
  const c = analysis.compliance;
  const wotSeconds = analysis.sample_rate_hz > 0 ? analysis.wot_samples / analysis.sample_rate_hz : 0;

  const warnings: string[] = [];
  if (wotSeconds < MIN_WOT_DURATION_S) warnings.push(`Only ${wotSeconds.toFixed(0)} s of clean full-throttle running`);
  if (analysis.gps_only_mode) warnings.push('No engine RPM in this file — power from GPS only, no torque curve');
  if (ev?.date && sessionDate && sessionDate !== ev.date) warnings.push(`Session date ${sessionDate} is not the event day (${ev.date})`);
  if (!sessionDate) warnings.push('Session date unknown (file has no date)');
  const trackKey = (ev?.track || '').trim().split(/\s+/)[0]?.toLowerCase() || '';
  const wrongTrack = Boolean(trackKey && circuitName && !circuitName.toLowerCase().includes(trackKey));
  if (wrongTrack) warnings.push(`Session looks like ${circuitName}, not ${ev?.track}`);
  if (c.tamper_flagged) warnings.push('Log consistency check raised a flag (often a false alarm on clean logs) — note only');
  // The engine reports a blended CdA, so test the raw (unconstrained) drag fit against the bound.
  // Only the HIGH side lined up with over-reads in QA (VBOX +7-9%); LOW-side hits were the accurate AiM runs.
  const kU = analysis.k_aero_unconstrained_m_inv;
  const kP = analysis.k_aero_prior_m_inv;
  const cdaBound = analysis.cda_bound_pct ?? 0.14;
  if (analysis.bound_cda_prior && kU > 0 && kP > 0 && kU >= (1 + cdaBound) * kP) {
    warnings.push('Aero drag estimate hit its upper limit — this number may read high; get a 2nd review before sending');
  }
  if (weather.source !== 'manual' && weather.source !== 'auto') warnings.push('Weather source unknown');

  const result: PaddockResult = {
    peak_whp: Number((c.peak_whp * scale).toFixed(1)),
    peak_wtq: c.peak_wtq_lbft != null && !analysis.gps_only_mode ? Number((c.peak_wtq_lbft * scale).toFixed(1)) : null,
    six_pt_whp: Number((c.nasa_6pt_whp * scale).toFixed(1)),
    peak_rpm: Math.round(c.peak_rpm),
    correction: mode,
    correction_cf: Number(cf.toFixed(4)),
    solved_at: new Date().toISOString(),
    platform: analysis.detected_platform,
    laps: analysis.total_laps,
    flying_laps: analysis.flying_laps_count,
    wot_seconds: Number(wotSeconds.toFixed(1)),
    gps_only: Boolean(analysis.gps_only_mode),
    session_time: sessionTime,
    session_date: sessionDate,
    files: [...car.selected_files],
    weight_lbs: Number(car.weight_lbs),
    vehicle_label: vehicleLabel(car),
    warnings,
  };
  return { analysis, result, comparison: computeComparison(car, result, ev), weather };
}

export function buildSheetPdf(analysis: AnalysisResponse, mode: CorrectionDisplayMode): Uint8Array {
  return generateDynoSheetPdfBytes({ data: analysis, correctionMode: mode });
}

export function sheetFilename(car: PaddockCar): string {
  const n = (car.car_number || 'car').replace(/[^A-Za-z0-9]/g, '');
  const d = (car.driver_name || '').replace(/[^A-Za-z0-9]+/g, '_');
  return `LapDyno_${n}_${d}.pdf`;
}

/** Review checks shown before a car can be marked Reviewed. */
export function reviewChecks(car: PaddockCar, ev: PaddockEvent | null): { label: string; ok: boolean }[] {
  const r = car.result;
  const corrLabel = getCorrectionModeMeta(correctionFor(car, ev)).shortLabel;
  return [
    { label: `Dyno sheet on file with correction recorded (${car.dyno?.correction ? corrLabel : 'not set'})`, ok: Boolean(car.dyno?.correction && (car.photos?.length || car.dyno?.sheet_date)) },
    { label: 'LapDyno uses the same correction as the dyno sheet', ok: Boolean(r && car.dyno?.correction && r.correction === car.dyno.correction) },
    { label: 'Session is from the event day', ok: Boolean(r && r.session_date && (!ev?.date || r.session_date === ev.date)) },
    { label: 'Session is from the event track', ok: Boolean(r && !r.warnings.some((w) => w.startsWith('Session looks like'))) },
    { label: 'Car not changed since dyno sheet', ok: !car.car_changed },
    { label: 'Number not likely reading high (drag check)', ok: Boolean(r && !r.warnings.some((w) => w.startsWith('Aero drag estimate hit its upper limit'))) },
    { label: 'Enough full-throttle running', ok: Boolean(r && r.wot_seconds >= MIN_WOT_DURATION_S) },
    {
      label: `Weight with driver entered (${
        car.weight_source === 'scaled'
          ? 'scaled today'
          : car.weight_source === 'comp_weight'
            ? 'recent comp weight'
            : 'rough guess'
      })`,
      ok: Boolean(car.weight_lbs && car.weight_lbs >= 1200),
    },
    {
      label: `Gap within ±${car.comparison?.threshold_pct ?? ev?.flag_threshold_pct ?? 5}% (else get a 2nd review)`,
      ok: Boolean(car.comparison && !car.comparison.flagged),
    },
  ];
}

/** Turns engine error text into plain words for the operator. */
export function friendlySolveError(raw: string): string {
  const m = raw || '';
  if (/full-throttle|WOT|statistical relevance/i.test(m)) {
    return 'Not enough full-throttle running in this file (need about 15 seconds of flat-out straights). Pick a longer session file for this car, or note it and move on.';
  }
  if (/RPM/i.test(m) && /missing|no engine|not found|detect/i.test(m)) {
    return 'This file has no engine RPM and not enough GPS detail to work without it. Ask the driver for a file from a logger connected to the car (AiM with ECU/OBD), or note it and move on.';
  }
  if (/latitude|longitude|GPS/i.test(m) && /missing|no |not found/i.test(m)) {
    return 'This file has no GPS position data, so LapDyno can\'t work out speed on track. Ask for a different export that includes GPS.';
  }
  if (/encrypted|MoTeC/i.test(m)) {
    return 'This MoTeC file is locked. Ask the driver to export a CSV from MoTeC i2 (File → Export Data → CSV) and email it.';
  }
  if (/empty|0 bytes|corrupt|not a valid/i.test(m)) {
    return 'This file is empty or damaged. Re-download it from the logger or ask the driver to send it again.';
  }
  return m;
}

const MAKE_FAMILIES: { key: string; re: RegExp }[] = [
  { key: 'bmw_m3', re: /\bm3\b/i },
  { key: 'bmw_spec_e46', re: /\b(?:spec\s*e46|330c?i)\b/i },
  { key: 'bmw', re: /\b(?:bmw|e36|e46|e92|f80|f82|g80)\b/i },
  { key: 'lotus', re: /\b(?:lotus|elise|exige|evora)\b/i },
  { key: 'porsche', re: /\b(?:porsche|cayman|boxster|911|gt3|gt4|981|987)\b/i },
  { key: 'honda', re: /\b(?:honda|s2000|civic|acura|integra|nsx)\b/i },
  { key: 'corvette', re: /\b(?:corvette|chevy|chevrolet|z06|c5|c6|c7|c8|camaro)\b/i },
  { key: 'mazda', re: /\b(?:mazda|miata|mx-?5|rx-?7|rx-?8)\b/i },
  { key: 'toyota_subaru', re: /\b(?:toyota|gr86|gt86|frs|brz|subaru|wrx|sti|supra)\b/i },
  { key: 'audi', re: /\b(?:audi|rs3|s3|s4|tt\s*rs|r8)\b/i },
  { key: 'ford', re: /\b(?:ford|mustang|gt350|gt500|shelby)\b/i },
  { key: 'nissan', re: /\b(?:nissan|350z|370z|gt-?r|240sx)\b/i },
];

function extractFamily(text: string): { brand: string | null; sub: string | null } {
  if (!text) return { brand: null, sub: null };
  const sub = /\bm3\b/i.test(text) ? 'bmw_m3' : /\b(?:spec\s*e46|330c?i)\b/i.test(text) ? 'bmw_spec_e46' : null;
  for (const f of MAKE_FAMILIES) {
    if (f.key === 'bmw_m3' || f.key === 'bmw_spec_e46') continue;
    if (f.re.test(text)) return { brand: f.key, sub };
  }
  return { brand: sub ? 'bmw' : null, sub };
}

export interface AlignmentIssue {
  level: 'error' | 'warn';
  text: string;
}

/** Cross-checks car photo, selected model, telemetry files, dyno sheet, and solve result for mismatches. */
export function alignmentIssues(car: PaddockCar, ev: PaddockEvent | null): AlignmentIssue[] {
  const issues: AlignmentIssue[] = [];
  const photoVeh = car.aero?.detected_vehicle || '';
  const modelVeh = vehicleLabel(car);
  const fileNames = (car.selected_files || []).join(' ');

  const pFam = extractFamily(photoVeh);
  const mFam = extractFamily(modelVeh);
  const fFam = extractFamily(fileNames);

  if (pFam.brand && mFam.brand && pFam.brand !== mFam.brand) {
    issues.push({
      level: 'error',
      text: `Car photo looks like "${photoVeh}", but Car model is set to "${modelVeh}". Check you attached the right photo or model.`,
    });
  } else if (pFam.sub && mFam.sub && pFam.sub !== mFam.sub) {
    issues.push({
      level: 'warn',
      text: `Car photo looks like "${photoVeh}", while Car model is "${modelVeh}" (different BMW trim/aero).`,
    });
  }

  if (pFam.brand && fFam.brand && pFam.brand !== fFam.brand) {
    issues.push({
      level: 'error',
      text: `Car photo looks like "${photoVeh}", but telemetry filename mentions a different car (${car.selected_files.join(', ')}).`,
    });
  } else if (mFam.brand && fFam.brand && mFam.brand !== fFam.brand) {
    issues.push({
      level: 'error',
      text: `Car model is "${modelVeh}", but telemetry filename mentions a different car (${car.selected_files.join(', ')}).`,
    });
  }

  const best = bestDynoPull(car.dyno);
  if (car.result && best) {
    if (car.dyno?.correction && car.result.correction !== car.dyno.correction) {
      issues.push({
        level: 'error',
        text: `Dyno sheet is ${getCorrectionModeMeta(car.dyno.correction).shortLabel} but LapDyno solved in ${getCorrectionModeMeta(car.result.correction).shortLabel} — click Re-test to align.`,
      });
    }
    const cmp = car.comparison || computeComparison(car, car.result, ev);
    if (cmp) {
      const absPct = Math.abs(cmp.delta_pct);
      if (absPct > 15) {
        issues.push({
          level: 'error',
          text: `Big power mismatch: Dyno sheet is ${cmp.dyno_best_whp.toFixed(1)} WHP vs LapDyno ${car.result.peak_whp.toFixed(1)} WHP (${cmp.delta_pct >= 0 ? '+' : ''}${cmp.delta_pct.toFixed(1)}%). Verify the dyno sheet, telemetry file, and car weight belong together.`,
        });
      } else if (cmp.flagged) {
        issues.push({
          level: 'warn',
          text: `Dyno (${cmp.dyno_best_whp.toFixed(1)} WHP) vs LapDyno (${car.result.peak_whp.toFixed(1)} WHP) is ${cmp.delta_pct >= 0 ? '+' : ''}${cmp.delta_pct.toFixed(1)}% (over ±${cmp.threshold_pct}% threshold).`,
        });
      }
    }
  }

  if (car.result?.warnings?.length) {
    for (const w of car.result.warnings) {
      if (w.startsWith('Session looks like') || w.startsWith('Session date')) {
        issues.push({ level: 'warn', text: w });
      }
    }
  }

  return issues;
}

export function defaultEmail(car: PaddockCar, ev: PaddockEvent | null): { subject: string; body_md: string } {
  const r = car.result;
  const cmp = car.comparison;
  const best = bestDynoPull(car.dyno);
  const corr = getCorrectionModeMeta(correctionFor(car, ev)).shortLabel;
  const first = (car.driver_name || '').split(' ')[0] || 'there';
  const evName = ev?.name || 'the test day';
  const lines: string[] = [];
  lines.push(`Hi ${first},`);
  lines.push('');
  lines.push(
    `Thanks for letting us pull your logger data at ${evName}. We compared LapDyno (our virtual dyno that works from logger data) against your dyno sheet. Here's how car #${car.car_number} came out (${corr} corrected):`
  );
  lines.push('');
  if (r && best) {
    lines.push(`- **Dyno peak:** ${Number(best.whp).toFixed(1)} WHP${best.wtq ? ` / ${Number(best.wtq).toFixed(1)} lb-ft` : ''}`);
    lines.push(`- **LapDyno peak:** ${r.peak_whp.toFixed(1)} WHP${r.peak_wtq ? ` / ${r.peak_wtq.toFixed(1)} lb-ft` : ''} @ ${r.peak_rpm} RPM`);
    if (cmp) lines.push(`- **Difference:** ${cmp.delta_whp >= 0 ? '+' : ''}${cmp.delta_whp.toFixed(1)} WHP (${cmp.delta_pct >= 0 ? '+' : ''}${cmp.delta_pct.toFixed(1)}%)`);
    if (car.dyno?.six_pt_whp) lines.push(`- **6-point average:** dyno ${Number(car.dyno.six_pt_whp).toFixed(1)} vs LapDyno ${r.six_pt_whp.toFixed(1)} WHP`);
  }
  lines.push('');
  if (car.review?.status === 'ok_with_note' && car.review.notes) {
    lines.push(`**A note on your result:** ${car.review.notes}`);
    lines.push('');
  }
  lines.push('Your full LapDyno sheet is attached.');
  lines.push('');
  lines.push(
    "This is an early beta test, so the numbers are for comparison only. If anything looks off or you have feedback, just reply. It really helps."
  );
  lines.push('');
  lines.push('Thanks,');
  lines.push('AJ');
  return {
    subject: `Your LapDyno vs dyno results — car #${car.car_number}, ${evName}`,
    body_md: lines.join('\n'),
  };
}
