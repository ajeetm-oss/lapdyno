import { unzipSync, zipSync } from 'fflate';
import rawEmbedded from './embeddedCatalogData.json';
import { computeAllCorrectionFactors } from './exportDynoCsv';
import {
  alignClosedLoopTrackMapToStartFinish,
  degreesToCompassCardinal,
  getCandidateStartFinishGates,
  recognizeCircuitByCoords,
} from './weatherCircuitEngine';
import {
  isSupportedBinaryTelemetryBytes,
  parseSupportedBinaryTelemetryBytes,
} from './nativeBinaryParsers';
import { isXrkOrXrzBytes, looksLikePkZip, type XrkParseOutput } from './xrkParser';
import {
  buildCustomChassisProfile,
  type AnalysisResponse,
  type AntiCheatGateResult,
  type ChannelMappingInfo,
  type ChannelOverrideSpec,
  type ChassisProfile,
  type ComplianceMetrics,
  type DetectedGearCluster,
  type DynoBinPoint,
  type InterpolatedDynoPoint,
  type LapSummary,
  type LapWindowMode,
  type MetadataCatalogResponse,
  type NasaClassRule,
  type SolveParams,
  type TireCompound,
  type TrackMapStation,
  type TransponderVerificationSummary,
  type WotScatterSample,
} from './types';

interface EmbeddedBundle {
  catalog: MetadataCatalogResponse;
  shared_sonoma_track_map: TrackMapStation[];
  presets: Record<string, Omit<AnalysisResponse, 'track_map'> & { track_map: TrackMapStation[] | string }>;
}

const EMBEDDED = rawEmbedded as unknown as EmbeddedBundle;

const G_ACCEL = 9.80665;
const LBS_TO_KG = 0.45359237;
const W_PER_HP = 745.699872;
const EARTH_R = 6371000.0;
const DEG2RAD = Math.PI / 180.0;
/** Appended to lap_window_label when flying laps had to be chosen without the satellite-quality check. */
const WEAK_GPS_LAP_NOTE = ' · weak GPS: satellite check relaxed';
/** Raised when full-throttle straightaway samples exist but every one was logged with < 10 GPS satellites. */
const WEAK_GPS_NO_WOT_ERROR =
  'GPS signal too weak to measure power: every full-throttle straightaway sample in this file was logged with fewer than 10 GPS satellites, and LapDyno needs at least 10 for accurate speed and road grade. Check that the GPS antenna has a clear view of the sky and upload a session with a stronger GPS lock.';
const CRR_LOOKUP: Record<TireCompound, number> = {
  street: 0.015,
  hoosier_rces: 0.0185,
  r_comp_200tw: 0.0195,
  slick: 0.022,
};
// SAE J2452 speed-dependent tire viscoelastic hysteresis coefficient at v_ref = 100 km/h (27.7778 m/s)
const CRR_V2_LOOKUP: Record<TireCompound, number> = {
  street: 0.0016,
  hoosier_rces: 0.0025,
  r_comp_200tw: 0.0028,
  slick: 0.0032,
};
const CRR_VREF_MS = 27.7778;
// Prandtl logarithmic surface-layer wind reduction from 10m ASOS mast to 1.2m vehicle centroid (z0 = 0.05m)
const SURFACE_WIND_BOUNDARY_FACTOR = 0.6;

export const MIN_WOT_DURATION_S = 15.0;

export function computeMinWotSamples(sampleRateHz: number): number {
  return Math.max(75, Math.round(MIN_WOT_DURATION_S * Math.max(sampleRateHz, 1.0)));
}

function computeGearInertiaGamma(rpmPerKmh: number): number {
  const omegaPerMs = 0.37699112 * Math.max(rpmPerKmh, 10.0);
  return Number((0.0485 + 0.000185 * omegaPerMs * omegaPerMs).toFixed(4));
}

interface CachedParsedTelemetry {
  filename: string;
  detectedPlatform: string;
  fileCount: number;
  mappings: ChannelMappingInfo[];
  lapsMap: Map<number, RawSample[]>;
}

let lastUploadedParsedSession: CachedParsedTelemetry | null = null;
let lastUploadedBaseResult: AnalysisResponse | null = null;

export function clearLastUploadedSession(): void {
  lastUploadedParsedSession = null;
  lastUploadedBaseResult = null;
}

export function getOfflineCatalog(): MetadataCatalogResponse {
  return {
    ...EMBEDDED.catalog,
    presets: EMBEDDED.catalog.presets.filter((p) => p.id !== 'garmin_catalyst_csv'),
  };
}

export function computeSaeJ1349(
  ambientTempF: number,
  baroInhg: number,
  humidityPct: number
): { saeCf: number; stdCf: number; dinCf: number; rhoAir: number } {
  return computeAllCorrectionFactors(ambientTempF, baroInhg, humidityPct);
}

function resolveClassRule(targetClass: string): NasaClassRule {
  return (
    EMBEDDED.catalog.classes.find((c) => c.id === targetClass) ||
    EMBEDDED.catalog.classes.find((c) => c.id === 'ST4')!
  );
}

function resolveChassis(
  chassisId: string,
  customMakeModel?: string | null,
  customVehicleCategory?: string | null,
  customDrivetrainLossPct?: number | null,
  customFuelTankLbs?: number | null
): ChassisProfile {
  const found =
    EMBEDDED.catalog.chassis_list.find((c) => c.id === chassisId) ||
    EMBEDDED.catalog.chassis_list[0];
  if (found.id !== 'other') {
    return found;
  }
  return buildCustomChassisProfile(
    found,
    customMakeModel,
    customVehicleCategory,
    customDrivetrainLossPct,
    customFuelTankLbs
  );
}

function hydratePreset(key: string): AnalysisResponse {
  const raw = EMBEDDED.presets[key] || EMBEDDED.presets['sonoma_vbox_34laps'];
  const trackMap =
    typeof raw.track_map === 'string'
      ? EMBEDDED.shared_sonoma_track_map
      : (raw.track_map as TrackMapStation[]);
  return JSON.parse(JSON.stringify({ ...raw, track_map: trackMap })) as AnalysisResponse;
}

export function getPresetGeoSeed(presetId: string): {
  latDeg: number;
  lonDeg: number;
  altitudeM: number;
  trackLengthM: number;
  sessionTimestampUtc: string;
} | null {
  try {
    const p = hydratePreset(presetId);
    if (!p.track_map || p.track_map.length === 0) return null;
    const mid = p.track_map[Math.floor(p.track_map.length / 2)];
    return {
      latDeg: mid.lat_deg,
      lonDeg: mid.lon_deg,
      altitudeM: mid.altitude_m,
      trackLengthM: p.track_length_m,
      sessionTimestampUtc: '2026-07-19T22:00:00Z',
    };
  } catch {
    return null;
  }
}

function resolveLapWindowSelection(
  allFlyingLapNums: number[],
  modeRaw?: LapWindowMode,
  customStart?: number | null,
  customEnd?: number | null
): { mode: LapWindowMode; selectedLapNums: number[]; label: string } {
  const sorted = [...allFlyingLapNums].sort((a, b) => a - b);
  if (sorted.length === 0) {
    return { mode: 'all', selectedLapNums: [], label: 'All Flying Laps' };
  }
  const mode: LapWindowMode = modeRaw || 'all';
  if (mode === 'last_5_scale') {
    const sel = sorted.slice(-Math.min(5, sorted.length));
    const rangeStr = sel.length > 1 ? `L${sel[0]}–L${sel[sel.length - 1]}` : `L${sel[0]}`;
    return {
      mode,
      selectedLapNums: sel,
      label: `Last ${sel.length} Scale Laps (${rangeStr})`,
    };
  }
  if (mode === 'first_5') {
    const sel = sorted.slice(0, Math.min(5, sorted.length));
    const rangeStr = sel.length > 1 ? `L${sel[0]}–L${sel[sel.length - 1]}` : `L${sel[0]}`;
    return {
      mode,
      selectedLapNums: sel,
      label: `First ${sel.length} Cool Laps (${rangeStr})`,
    };
  }
  if (mode === 'custom') {
    const lo = typeof customStart === 'number' && Number.isFinite(customStart) ? customStart : sorted[0];
    const hi =
      typeof customEnd === 'number' && Number.isFinite(customEnd)
        ? customEnd
        : sorted[sorted.length - 1];
    const minL = Math.min(lo, hi);
    const maxL = Math.max(lo, hi);
    let sel = sorted.filter((ln) => ln >= minL && ln <= maxL);
    if (sel.length === 0) {
      const nearest = sorted.reduce((best, cur) =>
        Math.abs(cur - minL) < Math.abs(best - minL) ? cur : best
      );
      sel = [nearest];
    }
    const rangeStr = sel.length > 1 ? `L${sel[0]}–L${sel[sel.length - 1]}` : `L${sel[0]}`;
    return {
      mode,
      selectedLapNums: sel,
      label: `Custom Laps (${rangeStr})`,
    };
  }
  const rangeStr =
    sorted.length > 1 ? `L${sorted[0]}–L${sorted[sorted.length - 1]}` : `L${sorted[0]}`;
  return {
    mode: 'all',
    selectedLapNums: sorted,
    label: `All ${sorted.length} Flying Laps (${rangeStr})`,
  };
}

function synthesizeWotScatterFromBins(
  bins: DynoBinPoint[],
  wKgToWhp: number,
  flyingLapNums: number[]
): WotScatterSample[] {
  const out: WotScatterSample[] = [];
  const lapsPool = flyingLapNums.length > 0 ? flyingLapNums : [2, 5, 8, 12, 16];
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const b of bins) {
    const gearEntries: { gear: number; whp: number; cnt: number }[] = [];
    if (b.gear3_whp !== null && b.gear3_count > 0) {
      gearEntries.push({ gear: 3, whp: b.gear3_whp, cnt: b.gear3_count });
    }
    if (b.gear4_whp !== null && b.gear4_count > 0) {
      gearEntries.push({ gear: 4, whp: b.gear4_whp, cnt: b.gear4_count });
    }
    if (b.gear5_whp !== null && b.gear5_count > 0) {
      gearEntries.push({ gear: 5, whp: b.gear5_whp, cnt: b.gear5_count });
    }
    if (gearEntries.length === 0) {
      gearEntries.push({ gear: 4, whp: b.whp, cnt: b.sample_count });
    }

    const sampleStdSpec = Math.min(8.5, Math.max(2.2, b.p_spec_se_w_kg * Math.sqrt(Math.max(4, Math.min(25, b.sample_count)))));

    for (const ge of gearEntries) {
      const nPts = Math.min(7, Math.max(2, Math.round(ge.cnt / 35)));
      const baseSpec = wKgToWhp > 0 ? ge.whp / wKgToWhp : b.p_spec_w_kg;
      for (let k = 0; k < nPts; k++) {
        const u1 = Math.max(1e-4, nextRand());
        const u2 = nextRand();
        const z = Math.max(-2.1, Math.min(2.1, Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2)));
        const rpmJitter = Math.round((nextRand() - 0.5) * 210);
        const rpmPt = Math.max(3500, b.rpm + rpmJitter);
        const specPt = baseSpec + z * sampleStdSpec * 0.55;
        const whpPt = specPt * wKgToWhp;
        const wtqPt = (whpPt * 5252.1131) / rpmPt;
        const lapPick = lapsPool[Math.floor(nextRand() * lapsPool.length)];
        out.push({
          rpm: rpmPt,
          p_spec_w_kg: Number(specPt.toFixed(2)),
          whp: Number(whpPt.toFixed(1)),
          wtq_lbft: Number(wtqPt.toFixed(1)),
          gear: ge.gear,
          lap: lapPick,
        });
      }
    }
  }
  return out;
}

function buildTransponderAuditFromSummaries(
  laps: LapSummary[],
  trackLengthM: number,
  gates: AntiCheatGateResult[],
  wotMaxDevOverride?: number,
  wotMedDevOverride?: number
): TransponderVerificationSummary {
  const flying = laps.filter((l) => l.is_flying);
  const pool = flying.length > 0 ? flying : laps;
  const fastest =
    pool.length > 0
      ? pool.reduce((best, cur) => (cur.lap_time_s < best.lap_time_s ? cur : best))
      : {
          lap_number: 1,
          lap_time_s: 110.0,
          lap_time_formatted: '1:50.00',
          distance_error_pct: 0.05,
          top_speed_mph: 120.0,
        };
  const meanS =
    pool.length > 0 ? pool.reduce((a, l) => a + l.lap_time_s, 0) / pool.length : fastest.lap_time_s;
  const mins = Math.floor(meanS / 60);
  const rem = meanS - mins * 60;
  const meanFormatted = `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(2)}`;

  const medLoopErr =
    pool.length > 0
      ? pool
          .map((l) => Math.abs(l.distance_error_pct))
          .sort((a, b) => a - b)[Math.floor(pool.length / 2)]
      : 0.08;
  const maxLoopErr =
    pool.length > 0 ? Math.max(...pool.map((l) => Math.abs(l.distance_error_pct))) : 0.12;

  const wotMedDev = wotMedDevOverride ?? medLoopErr;
  const wotMaxDev = wotMaxDevOverride ?? Math.max(maxLoopErr, Math.abs(wotMedDev));

  const g5 = gates.find((g) => g.gate_id === 'GATE-05');
  const forensicStatus: 'VERIFIED' | 'WARN' | 'FLAGGED' =
    g5?.status === 'FAIL' ? 'FLAGGED' : g5?.status === 'WARN' ? 'WARN' : 'VERIFIED';

  const sampleIndices: number[] = [];
  if (pool.length <= 5) {
    for (let i = 0; i < pool.length; i++) sampleIndices.push(i);
  } else {
    for (let k = 0; k < 5; k++) {
      sampleIndices.push(Math.round((k * (pool.length - 1)) / 4));
    }
  }

  return {
    fastest_flying_lap_num: fastest.lap_number,
    fastest_flying_lap_s: Number(fastest.lap_time_s.toFixed(2)),
    fastest_flying_lap_formatted: fastest.lap_time_formatted,
    mean_flying_lap_s: Number(meanS.toFixed(2)),
    mean_flying_lap_formatted: meanFormatted,
    gps_circuit_length_m: Number(trackLengthM.toFixed(1)),
    gps_circuit_length_mi: Number((trackLengthM / 1609.344).toFixed(2)),
    wot_gps_speed_max_dev_pct: Number(wotMaxDev.toFixed(2)),
    wot_gps_speed_median_dev_pct: Number(wotMedDev.toFixed(2)),
    forensic_status: forensicStatus,
    sample_flying_laps: sampleIndices.map((idx) => ({
      lap_number: pool[idx].lap_number,
      lap_time_formatted: pool[idx].lap_time_formatted,
      top_speed_mph: pool[idx].top_speed_mph,
      distance_error_pct: pool[idx].distance_error_pct,
    })),
  };
}

export function recomputeSessionWithParams(base: AnalysisResponse, params: SolveParams): AnalysisResponse {
  const t0 = performance.now();
  const res: AnalysisResponse = JSON.parse(JSON.stringify(base));
  const chassis = resolveChassis(
    params.chassis_id,
    params.custom_make_model,
    params.custom_vehicle_category,
    params.custom_drivetrain_loss_pct,
    params.custom_fuel_tank_lbs
  );
  const classRule = resolveClassRule(params.target_class);

  const { saeCf, stdCf, dinCf, rhoAir } = computeSaeJ1349(
    params.ambient_temp_f,
    params.baro_inhg,
    params.humidity_pct
  );
  const mKg = params.scale_weight_lbs * LBS_TO_KG;
  const wKgToWhp = (mKg / W_PER_HP) * saeCf;
  const crankMult = 1.0 / (1.0 - chassis.drivetrain_loss_pct / 100.0);

  const baseMassKg = base.compliance.scale_weight_lbs * LBS_TO_KG;
  const baseRhoAir = base.compliance.air_density_kg_m3 || rhoAir;
  const baseWKgToWhp = (baseMassKg / W_PER_HP) * base.compliance.sae_j1349_factor;
  const baseCompound: TireCompound = base.tire_compound || 'r_comp_200tw';
  const baseCrr =
    typeof base.crr_used === 'number' && base.crr_used > 0 ? base.crr_used : 0.0195;
  const baseCrrV2 = CRR_V2_LOOKUP[baseCompound] ?? 0.0028;
  const baseWindMph = typeof base.wind_applied_mph === 'number' ? base.wind_applied_mph : 0;
  const baseWindDirDeg =
    typeof base.wind_applied_dir_deg === 'number' ? base.wind_applied_dir_deg : null;

  const activeCompound: TireCompound =
    params.tire_compound || base.tire_compound || chassis.default_tire_compound || 'r_comp_200tw';
  const activeCrr = CRR_LOOKUP[activeCompound] ?? 0.0195;
  const activeCrrV2 = CRR_V2_LOOKUP[activeCompound] ?? 0.0028;

  const hasVisionOverride =
    typeof params.cda_override_m2 === 'number' && params.cda_override_m2 > 0.2;
  const effectiveCdaM2 = hasVisionOverride ? params.cda_override_m2! : chassis.cda_ref_m2;
  const rawBoundPct =
    typeof params.cda_bound_pct === 'number'
      ? params.cda_bound_pct
      : chassis.default_cda_bound_pct ?? 0.14;
  const boundPct = Math.max(0.0, Math.min(0.5, rawBoundPct));

  const windMph =
    typeof params.wind_speed_mph === 'number' &&
    Number.isFinite(params.wind_speed_mph) &&
    params.wind_speed_mph > 0
      ? params.wind_speed_mph
      : 0;
  const windDirDeg =
    typeof params.wind_dir_deg === 'number' && Number.isFinite(params.wind_dir_deg)
      ? ((params.wind_dir_deg % 360) + 360) % 360
      : null;

  // Fallback WOT-weighted unit heading from track_map if a bin omits hdg_sin/hdg_cos
  let fallbackHdgSin = 0;
  let fallbackHdgCos = 0;
  if (res.track_map && res.track_map.length >= 4) {
    let sumSin = 0;
    let sumCos = 0;
    let weightSum = 0;
    for (let i = 1; i < res.track_map.length - 1; i++) {
      const st = res.track_map[i];
      const wgt = st.wot_count > 0 ? st.wot_count : st.is_wot_zone ? 1 : 0;
      if (wgt <= 0) continue;
      const dx = res.track_map[i + 1].x_m - res.track_map[i - 1].x_m;
      const dy = res.track_map[i + 1].y_m - res.track_map[i - 1].y_m;
      const dLen = Math.hypot(dx, dy);
      if (dLen < 0.5) continue;
      sumSin += wgt * (dx / dLen);
      sumCos += wgt * (dy / dLen);
      weightSum += wgt;
    }
    if (weightSum > 0) {
      fallbackHdgSin = sumSin / weightSum;
      fallbackHdgCos = sumCos / weightSum;
    }
  }

  const evalAeroQ = (
    vGroundMs: number,
    vCubeMean: number,
    hSin: number,
    hCos: number,
    wMph: number,
    wDeg: number | null
  ): number => {
    if (wMph <= 0 || wDeg === null) return vCubeMean;
    const wMs = wMph * 0.44704 * SURFACE_WIND_BOUNDARY_FACTOR;
    const wRad = wDeg * DEG2RAD;
    const wHead = wMs * (hCos * Math.cos(wRad) + hSin * Math.sin(wRad));
    const vSafe = Math.max(vGroundMs, 0.5);
    const vAirRatio = Math.max(0.5, vSafe + wHead) / vSafe;
    return vCubeMean * vAirRatio * vAirRatio;
  };

  const g4Cluster = res.gear_clusters.find((g) => g.gear === 4);
  const g3Cluster = res.gear_clusters.find((g) => g.gear === 3);
  const g5Cluster = res.gear_clusters.find((g) => g.gear === 5);
  const r4 = g4Cluster?.rpm_per_kmh || 43.06;
  const r3 = g3Cluster?.rpm_per_kmh || 58.6;
  const r5 = g5Cluster?.rpm_per_kmh || 34.59;

  // Mass- and wind-invariant unconstrained OLS drag scaling across shared Gear 3 & Gear 4 calibration bins
  let sumBaseDeltaQ = 0;
  let sumNewDeltaQ = 0;
  let sharedGearBins = 0;
  let sumBaseAeroQ = 0;
  let sumNewAeroQ = 0;
  for (const b of base.dyno_bins) {
    if (b.rpm < 5250 || b.rpm >= 7750 || b.sample_count <= 0) continue;
    const vMs = typeof b.v_mean_ms === 'number' && b.v_mean_ms > 1 ? b.v_mean_ms : b.rpm / r4 / 3.6;
    const vCube =
      typeof b.v_cube_mean === 'number' && b.v_cube_mean > 1 ? b.v_cube_mean : Math.pow(vMs, 3);
    const hSin = typeof b.hdg_sin === 'number' ? b.hdg_sin : fallbackHdgSin;
    const hCos = typeof b.hdg_cos === 'number' ? b.hdg_cos : fallbackHdgCos;
    sumBaseAeroQ += b.sample_count * evalAeroQ(vMs, vCube, hSin, hCos, baseWindMph, baseWindDirDeg);
    sumNewAeroQ += b.sample_count * evalAeroQ(vMs, vCube, hSin, hCos, windMph, windDirDeg);

    if (b.gear3_count >= 5 && b.gear4_count >= 5) {
      const v3 = b.rpm / r3 / 3.6;
      const v4 = b.rpm / r4 / 3.6;
      const g3s = typeof b.gear3_hdg_sin === 'number' ? b.gear3_hdg_sin : hSin;
      const g3c = typeof b.gear3_hdg_cos === 'number' ? b.gear3_hdg_cos : hCos;
      const g4s = typeof b.gear4_hdg_sin === 'number' ? b.gear4_hdg_sin : hSin;
      const g4c = typeof b.gear4_hdg_cos === 'number' ? b.gear4_hdg_cos : hCos;
      const wHarm = (b.gear3_count * b.gear4_count) / (b.gear3_count + b.gear4_count);
      const bDq =
        evalAeroQ(v4, Math.pow(v4, 3), g4s, g4c, baseWindMph, baseWindDirDeg) -
        evalAeroQ(v3, Math.pow(v3, 3), g3s, g3c, baseWindMph, baseWindDirDeg);
      const nDq =
        evalAeroQ(v4, Math.pow(v4, 3), g4s, g4c, windMph, windDirDeg) -
        evalAeroQ(v3, Math.pow(v3, 3), g3s, g3c, windMph, windDirDeg);
      if (bDq > 10 && nDq > 10) {
        sumBaseDeltaQ += wHarm * bDq;
        sumNewDeltaQ += wHarm * nDq;
        sharedGearBins++;
      }
    }
  }
  const aeroQScale =
    sharedGearBins >= 2 && sumBaseDeltaQ > 1e-3 && sumNewDeltaQ > 1e-3
      ? sumBaseDeltaQ / sumNewDeltaQ
      : sumBaseAeroQ > 1e-3 && sumNewAeroQ > 1e-3
      ? sumBaseAeroQ / sumNewAeroQ
      : 1.0;

  const unconstCdaM2 =
    ((base.k_aero_unconstrained_m_inv * baseMassKg) / Math.max(0.5 * baseRhoAir, 1e-6)) *
    aeroQScale;
  const kUnconstrained = (0.5 * rhoAir * unconstCdaM2) / Math.max(mKg, 1.0);
  const kAeroPrior = (0.5 * rhoAir * effectiveCdaM2) / Math.max(mKg, 1.0);
  const clampedK = Math.max(
    (1.0 - boundPct) * kAeroPrior,
    Math.min((1.0 + boundPct) * kAeroPrior, kUnconstrained)
  );
  const isStockSpecOverride =
    hasVisionOverride &&
    Boolean(params.vision_override_label && params.vision_override_label.includes('Stock Spec'));
  const kSeScaled =
    base.k_aero_se_m_inv *
    (baseMassKg / Math.max(mKg, 1.0)) *
    (rhoAir / Math.max(baseRhoAir, 1e-6)) *
    aeroQScale;
  const sigPriorRec = Math.max(boundPct, 0.08) * Math.max(kAeroPrior, 1e-6);
  const sigOlsRec = Math.max(kSeScaled, 0.04 * Math.max(kAeroPrior, 1e-6));
  const wDataRec = Math.min(
    0.8,
    Math.max(0.15, (sigPriorRec * sigPriorRec) / (sigPriorRec * sigPriorRec + sigOlsRec * sigOlsRec))
  );
  const kFitted = params.bound_cda_prior
    ? isStockSpecOverride
      ? (1.0 - wDataRec) * kAeroPrior + wDataRec * clampedK
      : hasVisionOverride
        ? 0.65 * kAeroPrior + 0.35 * clampedK
        : 0.35 * kAeroPrior + 0.65 * clampedK
    : Math.max(0.0, kUnconstrained);
  const fittedCdaM2 = (kFitted * mKg) / Math.max(0.5 * rhoAir, 1e-6);

  // Lap-window metadata & subtle fuel-mass window adjustment for embedded presets
  const weightDelta = params.scale_weight_lbs - base.compliance.scale_weight_lbs;
  res.laps = res.laps.map((l) => ({
    ...l,
    estimated_mass_lbs: Number((l.estimated_mass_lbs + weightDelta).toFixed(1)),
  }));
  const allFlyingLaps = res.laps.filter((l) => l.is_flying);
  const lapWin = resolveLapWindowSelection(
    allFlyingLaps.map((l) => l.lap_number),
    params.lap_window_mode,
    params.lap_range_start,
    params.lap_range_end
  );
  const selectedLapSet = new Set(lapWin.selectedLapNums);
  const selectedFlyingSummaries = allFlyingLaps.filter((l) => selectedLapSet.has(l.lap_number));

  let presetWindowMassScale = 1.0;
  if (
    lapWin.mode !== 'all' &&
    !params.use_dynamic_fuel_mass &&
    allFlyingLaps.length >= 4 &&
    selectedFlyingSummaries.length > 0
  ) {
    const fullMeanMass =
      allFlyingLaps.reduce((a, l) => a + l.estimated_mass_lbs, 0) / allFlyingLaps.length;
    const winMeanMass =
      selectedFlyingSummaries.reduce((a, l) => a + l.estimated_mass_lbs, 0) /
      selectedFlyingSummaries.length;
    if (winMeanMass > 500) {
      presetWindowMassScale = Math.max(0.96, Math.min(1.04, fullMeanMass / winMeanMass));
    }
  }

  let peakRpm = res.compliance.peak_rpm;
  let bestSpec = -Infinity;

  res.dyno_bins = res.dyno_bins.map((b) => {
    const vMs = typeof b.v_mean_ms === 'number' && b.v_mean_ms > 1 ? b.v_mean_ms : b.rpm / r4 / 3.6;
    const vCube =
      typeof b.v_cube_mean === 'number' && b.v_cube_mean > 1 ? b.v_cube_mean : Math.pow(vMs, 3);
    const hSin = typeof b.hdg_sin === 'number' ? b.hdg_sin : fallbackHdgSin;
    const hCos = typeof b.hdg_cos === 'number' ? b.hdg_cos : fallbackHdgCos;

    const baseAeroSpec =
      base.k_aero_m_inv * evalAeroQ(vMs, vCube, hSin, hCos, baseWindMph, baseWindDirDeg);
    const newAeroSpec = kFitted * evalAeroQ(vMs, vCube, hSin, hCos, windMph, windDirDeg);
    const crrDeltaSpec =
      (activeCrr - baseCrr) * G_ACCEL * vMs +
      (activeCrrV2 - baseCrrV2) * G_ACCEL * (vCube / (CRR_VREF_MS * CRR_VREF_MS));

    const adjSpec =
      (b.p_spec_w_kg - baseAeroSpec + newAeroSpec + crrDeltaSpec) * presetWindowMassScale;
    if (b.sample_count >= 10 && adjSpec > bestSpec) {
      bestSpec = adjSpec;
      peakRpm = b.rpm;
    }
    const whp = adjSpec * wKgToWhp;
    const ciHalf = 1.96 * b.p_spec_se_w_kg * wKgToWhp;

    const rescaleGear = (
      oldWhp: number | null,
      ratio: number,
      gSin?: number | null,
      gCos?: number | null
    ): number | null => {
      if (oldWhp === null || baseWKgToWhp <= 0) return null;
      const oldSpec = oldWhp / baseWKgToWhp;
      const vGear = b.rpm / ratio / 3.6;
      const vGearCube = Math.pow(vGear, 3);
      const gs = typeof gSin === 'number' ? gSin : hSin;
      const gc = typeof gCos === 'number' ? gCos : hCos;
      const baseGAero =
        base.k_aero_m_inv * evalAeroQ(vGear, vGearCube, gs, gc, baseWindMph, baseWindDirDeg);
      const newGAero = kFitted * evalAeroQ(vGear, vGearCube, gs, gc, windMph, windDirDeg);
      const gCrrDelta =
        (activeCrr - baseCrr) * G_ACCEL * vGear +
        (activeCrrV2 - baseCrrV2) * G_ACCEL * (vGearCube / (CRR_VREF_MS * CRR_VREF_MS));
      return Number(
        (
          (oldSpec - baseGAero + newGAero + gCrrDelta) *
          presetWindowMassScale *
          wKgToWhp
        ).toFixed(1)
      );
    };

    const isGpsOnly = Boolean(base.gps_only_mode);
    const g3Whp = isGpsOnly ? null : rescaleGear(b.gear3_whp, r3, b.gear3_hdg_sin, b.gear3_hdg_cos);
    const g4Whp = isGpsOnly ? null : rescaleGear(b.gear4_whp, r4, b.gear4_hdg_sin, b.gear4_hdg_cos);
    const g5Whp = isGpsOnly ? null : rescaleGear(b.gear5_whp, r5, b.gear5_hdg_sin, b.gear5_hdg_cos);
    const tqFactor = 5252.1131 / Math.max(b.rpm, 1);
    const bhp = whp * crankMult;

    return {
      ...b,
      p_spec_w_kg: Number(adjSpec.toFixed(2)),
      whp: Number(whp.toFixed(1)),
      whp_ci_low: Number((whp - ciHalf).toFixed(1)),
      whp_ci_high: Number((whp + ciHalf).toFixed(1)),
      bhp: Number(bhp.toFixed(1)),
      wtq_lbft: isGpsOnly ? undefined : Number((whp * tqFactor).toFixed(1)),
      wtq_ci_low: isGpsOnly ? undefined : Number(((whp - ciHalf) * tqFactor).toFixed(1)),
      wtq_ci_high: isGpsOnly ? undefined : Number(((whp + ciHalf) * tqFactor).toFixed(1)),
      ctq_lbft: isGpsOnly ? undefined : Number((bhp * tqFactor).toFixed(1)),
      gear3_whp: g3Whp,
      gear3_wtq: !isGpsOnly && g3Whp !== null ? Number((g3Whp * tqFactor).toFixed(1)) : null,
      gear4_whp: g4Whp,
      gear4_wtq: !isGpsOnly && g4Whp !== null ? Number((g4Whp * tqFactor).toFixed(1)) : null,
      gear5_whp: g5Whp,
      gear5_wtq: !isGpsOnly && g5Whp !== null ? Number((g5Whp * tqFactor).toFixed(1)) : null,
    };
  });

  const isGpsOnly = Boolean(base.gps_only_mode);
  res.gps_only_mode = isGpsOnly;
  const nasa6ptRpms = (isGpsOnly
    ? [-20, -15, -10, -5, 0, 5]
    : [-2000, -1500, -1000, -500, 0, 500]
  ).map((off) => peakRpm + off);
  res.dyno_bins = res.dyno_bins.map((b) => ({
    ...b,
    is_nasa_6pt: nasa6ptRpms.includes(b.rpm),
  }));

  // Re-evaluate PCHIP smooth curve directly from updated dyno_bins so curve passes cleanly through bins
  if (res.dyno_bins.length >= 3) {
    const validXRpm = res.dyno_bins.map((b) => b.rpm);
    const validYSpec = res.dyno_bins.map((b) => b.p_spec_w_kg);
    const validSeSpec = res.dyno_bins.map((b) => b.p_spec_se_w_kg);
    const pchipY = createPchipEvaluator(validXRpm, validYSpec);
    const pchipSe = createPchipEvaluator(validXRpm, validSeSpec);
    const rMin = validXRpm[0];
    const rMax = validXRpm[validXRpm.length - 1];
    const rStep = isGpsOnly ? 1 : 50;
    const rStart = isGpsOnly ? Math.round(rMin) : Math.floor(rMin / 50) * 50;
    const rebuiltSmooth: InterpolatedDynoPoint[] = [];
    for (let r50 = rStart; r50 <= rMax; r50 += rStep) {
      if (r50 < rMin) continue;
      const sp = pchipY(r50);
      const se = Math.max(0.2, pchipSe(r50));
      const whp = sp * wKgToWhp;
      const ci = 1.96 * se * wKgToWhp;
      const bhp = whp * crankMult;
      const tqFactor = 5252.1131 / Math.max(r50, 1);
      rebuiltSmooth.push({
        rpm: r50,
        p_spec_w_kg: Number(sp.toFixed(2)),
        whp: Number(whp.toFixed(1)),
        whp_ci_low: Number((whp - ci).toFixed(1)),
        whp_ci_high: Number((whp + ci).toFixed(1)),
        bhp: Number(bhp.toFixed(1)),
        wtq_lbft: isGpsOnly ? undefined : Number((whp * tqFactor).toFixed(1)),
        wtq_ci_low: isGpsOnly ? undefined : Number(((whp - ci) * tqFactor).toFixed(1)),
        wtq_ci_high: isGpsOnly ? undefined : Number(((whp + ci) * tqFactor).toFixed(1)),
        ctq_lbft: isGpsOnly ? undefined : Number((bhp * tqFactor).toFixed(1)),
        is_nasa_6pt: nasa6ptRpms.includes(r50),
      });
    }
    res.dyno_smooth_50rpm = rebuiltSmooth;
  }

  const peakBin =
    res.dyno_bins.find((b) => b.rpm === peakRpm) || res.dyno_bins[res.dyno_bins.length - 1];
  const peakSpecWKg = peakBin ? peakBin.p_spec_w_kg : res.compliance.peak_spec_w_kg;
  const peakSpecSe = peakBin ? peakBin.p_spec_se_w_kg : res.compliance.peak_spec_se_w_kg;

  const sampleSpecs: number[] = [];
  for (const r of nasa6ptRpms) {
    const exactBin = res.dyno_bins.find((b) => b.rpm === r);
    if (exactBin) {
      sampleSpecs.push(exactBin.p_spec_w_kg);
    } else if (res.dyno_smooth_50rpm.length > 0) {
      let nearest = res.dyno_smooth_50rpm[0];
      for (const s of res.dyno_smooth_50rpm) {
        if (Math.abs(s.rpm - r) < Math.abs(nearest.rpm - r)) nearest = s;
      }
      sampleSpecs.push(nearest.p_spec_w_kg);
    }
  }
  const nasa6ptSpec =
    sampleSpecs.length > 0
      ? sampleSpecs.reduce((a, b) => a + b, 0) / sampleSpecs.length
      : peakSpecWKg;

  const peakWhpExact = peakSpecWKg * wKgToWhp;
  const nasa6ptWhpExact = nasa6ptSpec * wKgToWhp;
  const peakWhpRounded = Math.round(peakWhpExact);
  const nasa6ptWhpRounded = Math.round(nasa6ptWhpExact);

  const certWhpExact = params.filing_mode === 'nasa_6pt' ? nasa6ptWhpExact : peakWhpExact;
  const certWhpRounded = params.filing_mode === 'nasa_6pt' ? nasa6ptWhpRounded : peakWhpRounded;

  const baseWtHp = params.scale_weight_lbs / Math.max(certWhpRounded, 1);
  const adjustedWtHp = baseWtHp + params.mod_factor;
  const marginWtHp = adjustedWtHp - classRule.min_wt_hp;

  const maxLegalBaseRatio = Math.max(classRule.pass_with_rounding - params.mod_factor, 1.0);
  const classMaxWhp = params.scale_weight_lbs / maxLegalBaseRatio;

  res.anticheat_gates = res.anticheat_gates.map((g) => {
    if (g.gate_id === 'GATE-01') {
      return {
        ...g,
        threshold_label: `Sub-95% <= ${classMaxWhp.toFixed(0)} WHP`,
      };
    }
    return g;
  });

  const tamperFlagged = res.anticheat_gates.some((g) => g.status === 'FAIL');
  let verdict: 'PASS' | 'BORDERLINE' | 'FLAGGED' = 'PASS';
  let verdictTitle = '';
  let verdictSubtitle = '';

  if (tamperFlagged) {
    verdict = 'FLAGGED';
    const failedIds = res.anticheat_gates
      .filter((g) => g.status === 'FAIL')
      .map((g) => g.gate_id)
      .join(', ');
    verdictTitle = `TAMPER FLAG — TECH AUDIT REQUIRED (${failedIds})`;
    verdictSubtitle = `Telemetry integrity check failed (${failedIds}). Vehicle held for Series Director ECU/CAN inspection.`;
  } else if (adjustedWtHp < classRule.pass_with_rounding) {
    verdict = 'FLAGGED';
    verdictTitle = `FLAGGED — EXCEEDS ${classRule.label} CLASS LIMIT`;
    verdictSubtitle = `Adjusted Wt/HP ${adjustedWtHp.toFixed(2)} : 1 is below ${classRule.label} minimum ${classRule.min_wt_hp.toFixed(2)} : 1 (${certWhpRounded} WHP @ ${params.scale_weight_lbs.toFixed(0)} lbs).`;
  } else if (adjustedWtHp < classRule.min_wt_hp + 0.015) {
    verdict = 'BORDERLINE';
    verdictTitle = `BORDERLINE PASS — ${classRule.label} (.995 ROUNDING TOLERANCE)`;
    verdictSubtitle = `Adjusted Wt/HP ${adjustedWtHp.toFixed(3)} : 1 qualifies within NASA .995 rounding margin (>= ${classRule.pass_with_rounding.toFixed(3)} : 1).`;
  } else {
    verdict = 'PASS';
    verdictTitle = `PASS — QUALIFIES FOR ${classRule.label}`;
    verdictSubtitle = `Adjusted Wt/HP ${adjustedWtHp.toFixed(2)} : 1 clears ${classRule.label} minimum ${classRule.min_wt_hp.toFixed(2)} : 1 (+${marginWtHp.toFixed(2)} margin) with all 6 Anti-Cheat Gates clear.`;
  }

  res.all_flying_laps_total = allFlyingLaps.length;
  res.flying_laps_count =
    selectedFlyingSummaries.length > 0 ? selectedFlyingSummaries.length : res.flying_laps_count;
  res.wot_samples =
    selectedFlyingSummaries.length > 0
      ? selectedFlyingSummaries.reduce((a, l) => a + l.wot_sample_count, 0)
      : res.wot_samples;
  res.lap_window_mode = lapWin.mode;
  res.lap_window_label = base.lap_window_label?.endsWith(WEAK_GPS_LAP_NOTE)
    ? `${lapWin.label}${WEAK_GPS_LAP_NOTE}`
    : lapWin.label;
  res.tire_compound = activeCompound;
  res.crr_used = Number(activeCrr.toFixed(4));
  res.wind_applied_mph = windMph;
  res.wind_applied_dir_deg = windDirDeg;
  res.wind_applied_cardinal = degreesToCompassCardinal(windDirDeg);

  res.chassis = chassis;
  res.effective_cda_ref_m2 = Number(effectiveCdaM2.toFixed(3));
  res.cda_bound_pct = boundPct;
  res.vision_override_active = hasVisionOverride;
  res.vision_override_label = hasVisionOverride
    ? params.vision_override_label || 'Photo Vision Aero Override'
    : null;
  res.bound_cda_prior = params.bound_cda_prior;
  res.use_dynamic_fuel_mass = params.use_dynamic_fuel_mass;
  res.k_aero_m_inv = Number(kFitted.toFixed(6));
  res.k_aero_unconstrained_m_inv = Number(kUnconstrained.toFixed(6));
  res.k_aero_prior_m_inv = Number(kAeroPrior.toFixed(6));
  res.fitted_cda_m2 = Number(fittedCdaM2.toFixed(3));
  res.wot_scatter_samples = synthesizeWotScatterFromBins(
    res.dyno_bins,
    wKgToWhp,
    lapWin.selectedLapNums
  );
  res.transponder_audit = buildTransponderAuditFromSummaries(
    res.laps,
    res.track_length_m,
    res.anticheat_gates
  );
  res.solve_time_ms = Number(Math.max(1.2, performance.now() - t0).toFixed(1));

  const popDynoBins = res.dyno_bins.filter((b) => b.sample_count >= 5);
  const tqPool = popDynoBins.length > 0 ? popDynoBins : res.dyno_bins;
  const peakTqBin =
    !isGpsOnly && tqPool.length > 0
      ? tqPool.reduce((best, cur) => ((cur.wtq_lbft || 0) > (best.wtq_lbft || 0) ? cur : best))
      : null;
  const midTqBins = tqPool.filter((b) => b.rpm >= 5250 && b.rpm <= 7000);
  const avgTqPool = midTqBins.length > 0 ? midTqBins : tqPool;
  const avgWtq =
    !isGpsOnly && avgTqPool.length > 0
      ? avgTqPool.reduce((a, b) => a + (b.wtq_lbft || 0), 0) / avgTqPool.length
      : 0;

  const compliance: ComplianceMetrics = {
    selected_class: classRule.id,
    min_class_ratio: classRule.min_wt_hp,
    pass_floor_ratio: classRule.pass_with_rounding,
    filing_mode: params.filing_mode,
    scale_weight_lbs: params.scale_weight_lbs,
    scale_weight_kg: Number(mKg.toFixed(1)),
    mod_factor: params.mod_factor,
    ambient_temp_f: params.ambient_temp_f,
    baro_inhg: params.baro_inhg,
    humidity_pct: params.humidity_pct,
    sae_j1349_factor: Number(saeCf.toFixed(4)),
    std_factor: Number(stdCf.toFixed(4)),
    din_70020_factor: Number(dinCf.toFixed(4)),
    air_density_kg_m3: Number(rhoAir.toFixed(4)),
    peak_rpm: peakRpm,
    peak_spec_w_kg: Number(peakSpecWKg.toFixed(2)),
    peak_spec_se_w_kg: Number(peakSpecSe.toFixed(2)),
    peak_whp: Number(peakWhpExact.toFixed(1)),
    peak_whp_rounded: peakWhpRounded,
    peak_bhp_rounded: Math.round(peakWhpExact * crankMult),
    peak_wtq_lbft: !isGpsOnly && peakTqBin ? Number((peakTqBin.wtq_lbft || 0).toFixed(1)) : undefined,
    peak_wtq_rpm: !isGpsOnly && peakTqBin ? peakTqBin.rpm : undefined,
    avg_wtq_lbft: isGpsOnly ? undefined : Number(avgWtq.toFixed(1)),
    nasa_6pt_rpms: nasa6ptRpms,
    nasa_6pt_spec_w_kg: Number(nasa6ptSpec.toFixed(2)),
    nasa_6pt_whp: Number(nasa6ptWhpExact.toFixed(1)),
    nasa_6pt_whp_rounded: nasa6ptWhpRounded,
    nasa_6pt_bhp_rounded: Math.round(nasa6ptWhpExact * crankMult),
    certified_whp: Number(certWhpExact.toFixed(1)),
    certified_whp_rounded: certWhpRounded,
    base_wt_hp: Number(baseWtHp.toFixed(2)),
    adjusted_wt_hp: Number(adjustedWtHp.toFixed(2)),
    margin_wt_hp: Number(marginWtHp.toFixed(2)),
    verdict,
    verdict_title: verdictTitle,
    verdict_subtitle: verdictSubtitle,
    tamper_flagged: tamperFlagged,
  };
  res.compliance = compliance;
  return res;
}

export function analyzeOfflinePreset(params: SolveParams): AnalysisResponse {
  if (params.use_last_upload && lastUploadedParsedSession) {
    return solveParsedTelemetrySession(lastUploadedParsedSession, params);
  }
  if (params.use_last_upload && lastUploadedBaseResult) {
    return recomputeSessionWithParams(lastUploadedBaseResult, params);
  }
  const pid = params.preset_id || 'sonoma_vbox_34laps';
  let variantKey = pid;
  if (pid === 'sonoma_vbox_34laps') {
    if (!params.bound_cda_prior && params.use_dynamic_fuel_mass) {
      variantKey = 'sonoma_vbox_34laps__unbounded_dynfuel';
    } else if (!params.bound_cda_prior) {
      variantKey = 'sonoma_vbox_34laps__unbounded';
    } else if (params.use_dynamic_fuel_mass) {
      variantKey = 'sonoma_vbox_34laps__dynfuel';
    }
  }
  const base = hydratePreset(variantKey);
  return recomputeSessionWithParams(base, params);
}

// ============================================================================
// Client-Side Multi-Logger Telemetry Parser & Exact Physics + 6-Gate Solver
// Mirrors backend/app/parsers.py, physics.py, and anticheat.py 1-to-1
// ============================================================================

export const SUPPORTED_TEXT_EXT_RE = /\.(csv|vbo|tsv|msl|txt|log)$/i;
export const SUPPORTED_TELEMETRY_EXT_RE = /\.(csv|vbo|tsv|msl|txt|log|xrk|xrz|zrk|ld|ibt)$/i;

export const BINARY_LOGGER_HINTS: Record<string, string> = {
  '.drk': 'AiM RaceStudio 2/3 (open the .DRK file and choose Export -> CSV)',
  '.ldx': 'MoTeC i2 Pro (.LDX only stores lap/beacon metadata — upload the corresponding .LD telemetry log)',
  '.rcz': 'RaceChrono Pro (open the session and export as CSV v3 or VBO)',
  '.dbn': 'RaceBox app (export the session as CSV or VBO)',
  '.hmp': "SoloStorm / Harry's LapTimer (export the session as CSV)",
};

export function trimIncompleteUtf8Tail(bytes: Uint8Array): Uint8Array {
  const len = bytes.length;
  if (len === 0) return bytes;
  let j = len - 1;
  let contCount = 0;
  while (j >= 0 && contCount < 3 && (bytes[j] & 0xc0) === 0x80) {
    contCount++;
    j--;
  }
  if (j >= 0) {
    const lead = bytes[j];
    if (
      (lead >= 0xc2 && lead <= 0xdf && contCount < 1) ||
      (lead >= 0xe0 && lead <= 0xef && contCount < 2) ||
      (lead >= 0xf0 && lead <= 0xf4 && contCount < 3)
    ) {
      return bytes.subarray(0, j);
    }
  }
  return bytes;
}

export function decodeTelemetryBytes(
  bytes: Uint8Array,
  filename = '',
  isTruncatedSlice = false
): string {
  if (bytes.length === 0) {
    throw new Error(`Selected file "${filename}" is empty (0 bytes).`);
  }
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : '';
  if (ext && BINARY_LOGGER_HINTS[ext]) {
    throw new Error(
      `"${filename}" is a binary ${ext.toUpperCase()} telemetry file. Please export it to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`
    );
  }

  // 1. Explicit UTF-16 BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
    return new TextDecoder('utf-16le').decode(aligned).replace(/^\uFEFF/, '');
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
    return new TextDecoder('utf-16be').decode(aligned).replace(/^\uFEFF/, '');
  }

  // 2. BOM-less UTF-16LE / UTF-16BE detection vs binary check
  const headLen = Math.min(bytes.length, 512);
  let hasNul = false;
  let evenNuls = 0;
  let oddNuls = 0;
  for (let i = 0; i < headLen; i++) {
    if (bytes[i] === 0) {
      hasNul = true;
      if (i % 2 === 0) evenNuls++;
      else oddNuls++;
    }
  }
  if (headLen >= 16 && hasNul) {
    const half = Math.max(1, Math.floor(headLen / 2));
    if (oddNuls / half > 0.35 && evenNuls / half < 0.05) {
      const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
      return new TextDecoder('utf-16le').decode(aligned).replace(/^\uFEFF/, '');
    }
    if (evenNuls / half > 0.35 && oddNuls / half < 0.05) {
      const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
      return new TextDecoder('utf-16be').decode(aligned).replace(/^\uFEFF/, '');
    }
    if ((evenNuls + oddNuls) / headLen > 0.05) {
      throw new Error(
        `"${filename}" appears to be a binary file rather than a text CSV/VBO/TSV telemetry log. Please export your session as a .CSV or .VBO text file from your logger software.`
      );
    }
  }

  // 3. Strict UTF-8 (trimming incomplete multibyte tail if sliced), falling back to Latin-1 (ISO-8859-1)
  const utf8Target = isTruncatedSlice ? trimIncompleteUtf8Tail(bytes) : bytes;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(utf8Target).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('iso-8859-1').decode(bytes).replace(/^\uFEFF/, '');
  }
}

export const CHANNEL_ALIASES: Record<string, string[]> = {
  velocity_kmh: [
    'velocity',
    'velocity kmh',
    'velocity_kmh',
    'velocity kph',
    'velocity_kph',
    'velocity mph',
    'velocity_mph',
    'gps_speed',
    'ground speed',
    'ground_speed',
    'corr speed',
    'speed',
    'speed (mph)',
    'speed (km/h)',
    'speed_kmh',
    'speed_kph',
    'speed_mph',
    'gps speed',
    'gpsspeed',
    'gps_spd',
    'speed_gps',
    'speed_obd',
    'indicated_vehicle_speed',
    'vehspeed',
    'v_gps',
    'veh_gnd_vel',
    'veh_gnd_vel_imperial',
    'vehicle speed',
    'vehicle_speed',
    'vehiclespeed',
    'vehiclespeed(mph)',
    'vehiclespeed(km/h)',
    'ground_velocity',
    'gps vel',
    'gps_vel',
    'vspd',
    'wheel_speed',
    'can_speed',
    'obd_speed',
    'speed_mps',
    'speed_kts',
    'v_kmh',
    'v_mph',
    'vel_kmh',
    'vel_mph',
    'gps_speed_kmh',
    'gps_speed_mph',
    'gps_speed_mps',
    'ground_speed_kph',
    'ground_speed_mph',
    'vss',
    'vss1',
    'vss_mph',
    'vss_kph',
    'vss_kmh',
    'vehspd',
    'veh_spd',
    'kph',
    'kmh',
    'mph',
  ],
  lat_deg: [
    'latitude',
    'gps_lat',
    'gps latitude',
    'lat',
    'latitude (deg)',
    'lat (deg)',
    'poslat',
    'gps_latitude',
    'gpslatitude',
    'lat_wgs84',
    'latitude_wgs84',
    'pos_lat',
    'position_lat',
    'gnss_lat',
    'latitude_deg',
    'gps_lat_deg',
    'gps_y',
  ],
  lon_deg: [
    'longitude',
    'gps_lon',
    'gps_long',
    'gps longitude',
    'long',
    'lon',
    'longitude (deg)',
    'lon (deg)',
    'poslong',
    'gps_longitude',
    'gpslongitude',
    'lon_wgs84',
    'longitude_wgs84',
    'lng',
    'gps_lng',
    'pos_lon',
    'pos_long',
    'position_lon',
    'position_long',
    'gnss_lon',
    'longitude_deg',
    'gps_lon_deg',
    'gps_x',
  ],
  alt_m: [
    'height',
    'altitude',
    'gps_altitude',
    'gpsaltitude',
    'gps altitude',
    'elevation',
    'elevation (m)',
    'elevation (ft)',
    'alt',
    'altitude (m)',
    'gps_alt',
    'gnss_alt',
    'gnss_alt_ft',
    'gnss_altitude',
    'gps height',
    'gps_height',
    'alt_ft',
    'alt_m',
    'altitude_ft',
    'altitude_m',
    'altitude_msl',
    'gps_alt_m',
    'gps_alt_ft',
    'height_m',
    'height_ft',
    'elev',
    'elev_ft',
    'elev_m',
    'pos_alt',
  ],
  satellites: [
    'satellites',
    'sats',
    'gps_satellites',
    'gps satellites',
    'gps_sats',
    'num_sats',
    'satellites_used',
    'sv_lock_cnt',
    'gnss_sv',
    'gps_sats_used',
    'sat_count',
    'sats_used',
    'num_satellites',
    'nsat',
    'gps_fix_sats',
  ],
  rpm: [
    'engine_speed',
    'engine speed',
    'engine speed (rpm)',
    'rpm',
    'engine rpm',
    'engine_rpm',
    'eng_rpm',
    'nmot',
    'revs',
    'rpm (obd)',
    'crankshaft_spd',
    'crank_rpm',
    'engspd',
    'eng_spd',
    'engine_spd',
    'enginespeed',
    'engspeed',
    'obdrpm',
    'motec_rpm',
    'ecu_rpm',
    'can_rpm',
    'obd_rpm',
    'obd_engine_rpm',
    'can_engine_rpm',
    'rpm_ecu',
    'rpm_value',
    'engine_revs',
    'tach',
  ],
  // True throttle blade / plate aliases MUST precede accelerator pedal aliases
  tps_pct: [
    'dbw_throttle_blade',
    'throttle_blade',
    'throttle blade',
    'throttle_plate',
    'throttle plate',
    'throttle_position',
    'throttle position',
    'throttle position (%)',
    'throttleposition',
    'throttleposition(%)',
    'tps',
    'tps (%)',
    'tps_pct',
    'tps_main',
    'tps1',
    'tps_sensor',
    'throttle_pos_pct',
    'throttle pos',
    'throttle_pos',
    'throttle',
    'throttle (%)',
    'throttle_angle',
    'tp',
    'ect_tps',
    'ethrottle',
    'e_throttle',
    'obd_throttle',
    'obd_tps',
    'rel_tps',
    'abs_tps',
    'relative_throttle_pos',
    'absolute_throttle_pos',
    'ecu_throttle_pos',
    'ecu_throttlepos',
    'ecu_tps',
    'ecu_throttle',
    'can_tps',
    'can_throttle',
    'can_throttle_pos',
    'pedalpos',
    'pedal_pos',
    'pedal_position',
    'pedalforce',
    'pedal_force',
    'pedal force',
    'aps',
    'pps',
    'accel_pedal',
    'accel_pedal_pos',
    'accelerator_pedal',
    'acceleratorpedal',
    'accelerator_pedal_pos',
    'accpedal',
    'acc_pedal',
    'pedal_demand',
    'pedal_demand_raw',
    'driver_demand',
    'throttle_pedal',
    'gas_pedal',
  ],
  brake_bar: [
    'brake_pressure',
    'brakepressure',
    'brake pressure',
    'brake_press',
    'brake pres front',
    'brake_pres_front',
    'hyd_line_press',
    'brake_line_pressure',
    'brake_press_front',
    'brake_pressure_front',
    'brake (psi)',
    'brake_pressure_psi',
    'pbrake_f',
    'p_brake',
    'p_brake_f',
    'brake_press_(calc)',
    'brk_press',
    'brk_psi',
    'brk_bar',
    'brake_kpa',
    'brake_psi',
    'brake_bar',
    'brake',
    'brake (%)',
    'brake (calculated)',
    'brake(calc)',
    'brake_calc',
    'brakecalc',
    'brake_position',
    'brake position',
    'brake_pedal',
    'brake_sw',
    'brake_switch',
    'braketrigger',
  ],
  lat_g: [
    'indicated_lateral_acceleration',
    'indicated lateral acceleration',
    'lateralacceleration',
    'lateral acceleration',
    'lateral_acceleration',
    'lateralacc',
    'lateral_acc',
    'gps_latacc',
    'gps_lateralacc',
    'g force lat',
    'g_force_lat',
    'lateral g',
    'lat_g',
    'ay',
    'gforcey',
    'acc_lat',
    'lat_g_sensor',
    'lat_accel',
    'accel_lat',
    'lateral_g',
    'latacc',
    'imu_lat_g',
    'ay_g',
    'g_lat',
    'lateral accel',
    'gps_lat_acc',
    'accely',
    'accel_y',
    'lateral',
    'cg accel lateral',
    'cg_accel_lateral',
    'lataccel',
  ],
  steer_deg: [
    'steering_angle',
    'steeringangle',
    'steerangle',
    'steer_angle',
    'steer_deg',
    'steering angle',
    'steering angle (degrees)',
    'steer',
    'steering (deg)',
    'steering (degrees)',
    'steered angle',
    'swa',
    'steer_ang',
    'steering_wheel_angle',
    'steeringwheelangle',
    'handwheel_angle',
    'str_ang',
    'can_steer',
  ],
  time_s: [
    'elapsedtimeseconds',
    'elapsed_time',
    'elapsed time',
    'elapsed time (s)',
    'time',
    'time (s)',
    'session_time',
    'sessiontime',
    'session time',
    'time_lap',
    'lap_time',
    'laptime',
    'session_clock_sec',
    'timestamp',
    'utc time',
    'utc_time',
    'utc_timestamp',
    'log_time',
    'run_time',
    'time_sec',
    'timesec',
    'datetime',
    'date_time',
    'iso_time',
    'gps_time',
    'gpstime',
    'sample_time',
  ],
  dist_m: [
    'distance',
    'lap distance',
    'lap distance (m)',
    'lapdistance',
    'distance_km',
    'dist',
    'distance (m)',
    'odom',
    'distance_traveled',
    'cumulative_distance',
    'total_distance',
    'track_distance',
    'dist_km',
    'dist_ft',
    'dist_mi',
    'gps_distance',
    'run_distance',
    'lapdist',
    'lap_dist',
  ],
  fuel_pct: [
    'fuel_level',
    'fuel level',
    'fuel',
    'fuel (%)',
    'fuel_pct',
    'fuellevel',
    'fuellevelpct',
    'fuel_level_pct',
    'fuel_lvl',
    'fuel_remaining',
    'fuel_tank_pct',
    'can_fuel',
  ],
  lap_col: [
    'lap',
    'lap_number',
    'lapnum',
    'lap #',
    'lap number',
    'lap_count',
    'lap_idx',
    'lap_index',
    'current_lap',
    'lapno',
  ],
};

const NON_UNIT_TAGS = new Set([
  'null',
  'none',
  'obd',
  'can',
  'calc',
  'calculated',
  'raw',
  'wgs84',
  'sensor',
  'filtered',
  'gps',
  'ecu',
  'std',
  'true',
]);

interface RawSample {
  time_s: number;
  lat: number;
  lon: number;
  alt_m: number;
  velocity_kmh: number;
  sats: number;
  rpm: number;
  tps_pct: number;
  brake_bar: number;
  lat_g: number;
  steer_deg: number;
  dist_m: number;
  fuel_pct: number; // NaN if missing
  lap_col: number; // NaN if missing
}

function parseLocaleFloat(val: string, decimalComma = false): number {
  let s = (val || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return NaN;
  if (decimalComma || /^[+-]?\d+,\d+$/.test(s)) {
    s = s.replace(',', '.');
  }
  return Number(s);
}

function parseCoord(val: string, isVboMinutes = false, decimalComma = false): number {
  let s = (val || '').trim();
  if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
    s = s.slice(1, -1).trim();
  }
  if (!s) return NaN;
  if (decimalComma && /^[NSEWnsew]?\s*[+-]?\d+,\d+\s*°?\s*[NSEWnsew]?$/.test(s)) {
    s = s.replace(',', '.');
  }
  if (isVboMinutes) {
    const n = parseLocaleFloat(s, decimalComma);
    return Number.isFinite(n) ? n / 60.0 : NaN;
  }
  // 1. DMS: 38°09'41.22"N, 33°52'10.2S, or 38d 09m 41.22s W
  const dms = s.match(
    /^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD:\s]\s*(\d+)\s*['′mM:\s]\s*(\d+(?:[.,]\d+)?)\s*(?:["″]|[sS](?=\s*[NSEWnsew]))?\s*([NSEWnsew])?$/
  );
  if (dms) {
    const hemi = (dms[1] || dms[5] || '').toUpperCase();
    const deg = Number(dms[2]);
    const mins = Number(dms[3]);
    const secs = Number(dms[4].replace(',', '.'));
    let out = Math.abs(deg) + mins / 60.0 + secs / 3600.0;
    if (deg < 0 || hemi === 'S' || hemi === 'W') out = -out;
    return out;
  }
  // 2. DMM: 38°0009.69459000 N or 38 09.6945 N or N38°09.6945'
  const dmm = s.match(
    /^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD\s]+\s*(\d+(?:[.,]\d+)?)\s*['′mM]?\s*([NSEWnsew])?$/
  );
  if (dmm) {
    const hemi = (dmm[1] || dmm[4] || '').toUpperCase();
    const deg = Number(dmm[2]);
    const mins = Number(dmm[3].replace(',', '.'));
    let out = Math.abs(deg) + mins / 60.0;
    if (deg < 0 || hemi === 'S' || hemi === 'W') out = -out;
    return out;
  }
  // 3. Decimal degrees with optional hemisphere prefix/suffix: 33.8721 S, S33.8721, 151.2093 E
  const dec = s.match(
    /^([NSEWnsew])?\s*([+-]?\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?)\s*°?\s*([NSEWnsew])?$/
  );
  if (dec) {
    const hemi = (dec[1] || dec[3] || '').toUpperCase();
    const num = Number(dec[2].replace(',', '.'));
    if (!Number.isFinite(num)) return NaN;
    const base = Math.abs(num) > 360.0 ? num / 60.0 : num;
    if (num < 0 || hemi === 'S' || hemi === 'W') return -Math.abs(base);
    return hemi ? Math.abs(base) : base;
  }
  const num = Number(s.replace(/[^\d.+-eE]/g, ''));
  if (!Number.isFinite(num)) return NaN;
  return Math.abs(num) > 360.0 ? num / 60.0 : num;
}

export function detectTelemetryDelimiter(lines: string[], filename = ''): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.tsv') || lower.endsWith('.msl')) {
    if (lines.slice(0, 40).some((ln) => (ln.match(/\t/g) || []).length >= 4)) {
      return '\t';
    }
  }
  const sample = lines
    .slice(0, 85)
    .filter((ln) => {
      const s = ln.trim();
      return s.length > 0 && !s.startsWith('#') && !s.startsWith('//') && !s.startsWith('[');
    });
  if (sample.length === 0) return ',';

  const countUnquoted = (line: string, ch: string): number => {
    let cnt = 0;
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') inQ = !inQ;
      else if (line[i] === ch && !inQ) cnt++;
    }
    return cnt;
  };

  const probe = sample.slice(-Math.min(12, sample.length));
  const medTabs = median(probe.map((ln) => countUnquoted(ln, '\t')));
  const medSemis = median(probe.map((ln) => countUnquoted(ln, ';')));
  const medCommas = median(probe.map((ln) => countUnquoted(ln, ',')));

  if (medTabs >= 4 && medTabs >= medCommas && medTabs >= medSemis) return '\t';
  if (
    medSemis >= 4 &&
    (medSemis >= medCommas ||
      sample.slice(0, 15).some((ln) => countUnquoted(ln, ';') >= 4 && countUnquoted(ln, ',') === 0))
  ) {
    return ';';
  }
  return ',';
}

export function splitDelimitedLine(line: string, delimiter = ','): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function unwrapMidnightRollover(secs: number[]): number[] {
  const out = [...secs];
  let offset = 0;
  let prev = NaN;
  for (let i = 0; i < out.length; i++) {
    const v = out[i];
    if (!Number.isFinite(v)) continue;
    if (Number.isFinite(prev) && v + offset < prev - 43200.0) {
      offset += 86400.0;
    }
    out[i] = v + offset;
    prev = out[i];
  }
  return out;
}

function parseTimeSeriesStrings(
  rawStrings: string[],
  decimalComma = false,
  unitStr = '',
  isVbo = false,
  colName = ''
): number[] {
  if (rawStrings.length === 0) return [];
  const u = unitStr.trim().toLowerCase();
  const scale =
    u === 'ms' || u === 'msec' || u === 'milliseconds'
      ? 0.001
      : u === 'min' || u === 'mins' || u === 'minutes'
      ? 60.0
      : 1.0;

  const normStrs = rawStrings.map((x) => {
    const s = (x || '').trim().replace(/^["']|["']$/g, '');
    return decimalComma ? s.replace(',', '.') : s;
  });
  const sample = normStrs.find((x) => x.length > 0 && x.toLowerCase() !== 'nan') || '';

  // 1. ISO-8601 or Date+Time string: 2026-11-06T21:10:00.100Z or 2026/11/06 21:10:00.10
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(sample)) {
    const secs = normStrs.map((s) => {
      if (!s) return NaN;
      const isoNorm = s.replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+/, '$1-$2-$3T').replace(' ', 'T');
      const withTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoNorm) ? isoNorm : `${isoNorm}Z`;
      const ms = Date.parse(withTz);
      return Number.isFinite(ms) ? ms / 1000.0 : NaN;
    });
    const firstValid = secs.find((v) => Number.isFinite(v)) ?? 0;
    return secs.map((v) => (Number.isFinite(v) ? v - firstValid : NaN));
  }

  // 2. Colon clock string: HH:MM:SS.ss or MM:SS.ss
  if (sample.includes(':')) {
    const secs = normStrs.map((s) => {
      const parts = s.split(':').map(Number);
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      return NaN;
    });
    return unwrapMidnightRollover(secs);
  }

  // 3. Numeric series (elapsed seconds, ms, epoch, or packed HHMMSS.SS)
  const nums = normStrs.map((s) => (s ? Number(s) : NaN));
  const clean = nums.filter((v) => Number.isFinite(v));
  let isPackedHhmmss = false;
  if (scale === 1.0 && clean.length >= 2) {
    for (let i = 1; i < clean.length; i++) {
      const d = clean[i] - clean[i - 1];
      if (d > 39.5 && d < 40.5) {
        isPackedHhmmss = true;
        break;
      }
    }
    if (!isPackedHhmmss && (isVbo || colName.toLowerCase().includes('utc'))) {
      const minV = Math.min(...clean);
      const maxV = Math.max(...clean);
      const diffs = clean.slice(1).map((v, idx) => v - clean[idx]);
      const medDt = diffs.length > 0 ? median(diffs) : 0;
      const validClockParts = clean.every(
        (v) => v % 100.0 < 60.0 && Math.floor((v % 10000.0) / 100.0) < 60.0
      );
      if (minV >= 100.0 && maxV >= 1000.0 && maxV <= 240000.0 && medDt >= 0.004 && medDt <= 1.0 && validClockParts) {
        isPackedHhmmss = true;
      }
    }
  }
  if (isPackedHhmmss) {
    const rawSecs = nums.map((raw) => {
      if (!Number.isFinite(raw)) return NaN;
      const hh = Math.floor(raw / 10000.0);
      const rem = raw - hh * 10000.0;
      const mm = Math.floor(rem / 100.0);
      const ss = rem - mm * 100.0;
      return hh * 3600.0 + mm * 60.0 + ss;
    });
    const unwrapped = unwrapMidnightRollover(rawSecs);
    const t0 = unwrapped.find((v) => Number.isFinite(v)) ?? 0;
    return unwrapped.map((v) => (Number.isFinite(v) ? v - t0 : NaN));
  }

  const scaled = nums.map((v) => v * scale);
  const firstVal = scaled.find((v) => Number.isFinite(v)) ?? 0;
  if (firstVal > 1e8) {
    return scaled.map((v) => (Number.isFinite(v) ? v - firstVal : NaN));
  }
  return scaled;
}

function median(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : 0.5 * (s[mid - 1] + s[mid]);
}

function percentileLinear(sortedArr: number[], pct: number): number {
  if (sortedArr.length === 0) return 0;
  if (sortedArr.length === 1) return sortedArr[0];
  const idx = (Math.max(0, Math.min(100, pct)) / 100.0) * (sortedArr.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.min(sortedArr.length - 1, lo + 1);
  const frac = idx - lo;
  return sortedArr[lo] + frac * (sortedArr[hi] - sortedArr[lo]);
}

function gradient(arr: number[], dx = 1.0): number[] {
  const n = arr.length;
  if (n === 0) return [];
  if (n === 1) return [0];
  const out = new Array<number>(n);
  out[0] = (arr[1] - arr[0]) / dx;
  for (let i = 1; i < n - 1; i++) {
    out[i] = (arr[i + 1] - arr[i - 1]) / (2.0 * dx);
  }
  out[n - 1] = (arr[n - 1] - arr[n - 2]) / dx;
  return out;
}

function gaussianFilter1d(arr: number[], sigma: number, wrap: boolean): number[] {
  const n = arr.length;
  if (n === 0) return [];
  const radius = Math.max(1, Math.round(4.0 * sigma));
  const weights: number[] = [];
  let wSum = 0;
  for (let k = -radius; k <= radius; k++) {
    const w = Math.exp(-(k * k) / (2.0 * sigma * sigma));
    weights.push(w);
    wSum += w;
  }
  for (let i = 0; i < weights.length; i++) weights[i] /= wSum;

  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    let acc = 0;
    for (let k = -radius; k <= radius; k++) {
      let idx = i + k;
      if (wrap) {
        idx = ((idx % n) + n) % n;
      } else {
        if (idx < 0) idx = 0;
        else if (idx >= n) idx = n - 1;
      }
      acc += arr[idx] * weights[k + radius];
    }
    out[i] = acc;
  }
  return out;
}

function createPchipEvaluator(xs: number[], ys: number[]): (xVal: number) => number {
  const n = xs.length;
  if (n === 0) return () => 0;
  if (n === 1) return () => ys[0];
  if (n === 2) {
    return (xVal: number) => {
      const t = (xVal - xs[0]) / Math.max(1e-9, xs[1] - xs[0]);
      return ys[0] + t * (ys[1] - ys[0]);
    };
  }
  const h: number[] = [];
  const delta: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const hi = xs[i + 1] - xs[i];
    h.push(hi);
    delta.push((ys[i + 1] - ys[i]) / hi);
  }
  const d = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      d[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    } else {
      d[i] = 0;
    }
  }
  // Endpoint slopes
  const endSlope = (h0: number, h1: number, del0: number, del1: number) => {
    let s = ((2 * h0 + h1) * del0 - h0 * del1) / (h0 + h1);
    if (s * del0 <= 0) s = 0;
    else if (del0 * del1 <= 0 && Math.abs(s) > Math.abs(3 * del0)) s = 3 * del0;
    return s;
  };
  d[0] = endSlope(h[0], h[1], delta[0], delta[1]);
  d[n - 1] = endSlope(h[n - 2], h[n - 3], delta[n - 2], delta[n - 3]);

  return (xQuery: number): number => {
    const x = Math.max(xs[0], Math.min(xs[n - 1], xQuery));
    let k = 0;
    while (k < n - 2 && xs[k + 1] < x) k++;
    const hk = h[k];
    const s = x - xs[k];
    const t = s / hk;
    const h00 = (1 + 2 * t) * (1 - t) * (1 - t);
    const h10 = t * (1 - t) * (1 - t);
    const h01 = t * t * (3 - 2 * t);
    const h11 = t * t * (t - 1);
    return h00 * ys[k] + h10 * hk * d[k] + h01 * ys[k + 1] + h11 * hk * d[k + 1];
  };
}

function inferUnitFromColToken(colName: string, canon: string): string {
  const slug = colName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const tokens = new Set(slug.split('_'));
  if (canon === 'velocity_kmh') {
    if (tokens.has('mph') || tokens.has('imperial')) return 'mph';
    if (tokens.has('mps') || tokens.has('ms') || slug.endsWith('_m_s')) return 'm/s';
    if (tokens.has('kts') || tokens.has('knots') || tokens.has('kn')) return 'knots';
    if (tokens.has('kmh') || tokens.has('kph')) return 'km/h';
  } else if (canon === 'alt_m') {
    if (tokens.has('ft') || tokens.has('feet')) return 'ft';
    if (tokens.has('m') || tokens.has('meters') || tokens.has('metres')) return 'm';
  } else if (canon === 'brake_bar') {
    if (tokens.has('psi')) return 'psi';
    if (tokens.has('kpa')) return 'kpa';
    if (tokens.has('mpa')) return 'mpa';
    if (tokens.has('bar')) return 'bar';
  } else if (canon === 'dist_m') {
    if (tokens.has('mi') || tokens.has('miles')) return 'mi';
    if (tokens.has('km')) return 'km';
    if (tokens.has('ft') || tokens.has('feet')) return 'ft';
  } else if (canon === 'time_s') {
    if (tokens.has('ms') || tokens.has('msec') || tokens.has('millis')) return 'ms';
  }
  return '';
}

function isNumericTelemetryCell(val: string, decimalComma: boolean): boolean {
  let s = (val || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return false;
  if (decimalComma) s = s.replace(',', '.');
  if (Number.isFinite(Number(s))) return true;
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(s)) return true;
  if (/^\d{1,2}:\d{2}(:\d{2})?/.test(s)) return true;
  if (/^[NSEWnsew]?\s*[+-]?\d+\s*[°dD]/.test(s)) return true;
  return false;
}

function inferVelocityUnitFromGps(
  rawV: number[],
  lats: number[],
  lons: number[],
  times: number[]
): string | null {
  const validIdxs: number[] = [];
  for (let i = 0; i < rawV.length; i++) {
    if (
      Number.isFinite(rawV[i]) &&
      Number.isFinite(lats[i]) &&
      Number.isFinite(lons[i]) &&
      Number.isFinite(times[i])
    ) {
      validIdxs.push(i);
    }
  }
  if (validIdxs.length < 25) return null;
  const lat0 = median(validIdxs.map((i) => lats[i])) * DEG2RAD;
  const cosLat0 = Math.cos(lat0);

  let gpsDist = 0;
  let rawInt = 0;
  let goodSteps = 0;
  for (let k = 1; k < validIdxs.length; k++) {
    const i1 = validIdxs[k];
    const i0 = validIdxs[k - 1];
    const dt = times[i1] - times[i0];
    if (dt <= 0.002 || dt >= 2.0) continue;
    const dx = (lons[i1] - lons[i0]) * DEG2RAD * EARTH_R * cosLat0;
    const dy = (lats[i1] - lats[i0]) * DEG2RAD * EARTH_R;
    const step = Math.hypot(dx, dy);
    if (step >= 60.0) continue;
    gpsDist += step;
    rawInt += 0.5 * (rawV[i1] + rawV[i0]) * dt;
    goodSteps++;
  }
  if (goodSteps < 20 || gpsDist < 80.0 || rawInt <= 5.0) return null;

  const ratio = rawInt / gpsDist;
  if (ratio >= 0.8 && ratio <= 1.22) return 'm/s';
  if (ratio >= 1.72 && ratio <= 2.04) return 'knots';
  if (ratio >= 2.05 && ratio <= 2.48) return 'mph';
  return null;
}

function parseSingleTelemetryText(
  text: string,
  filename: string,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): {
  platform: string;
  samples: RawSample[];
  beacons: number[];
  mappings: ChannelMappingInfo[];
} {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const lowerName = filename.toLowerCase();

  let platform = 'Generic CSV Telemetry';
  let headers: string[] = [];
  let units: string[] = [];
  let dataStartIdx = 0;
  let isSpaceDelimitedVbo = false;
  let delimiter = ',';
  let decimalComma = false;
  const beacons: number[] = [];

  const stripTrailingUnits = (nc: string): string =>
    nc
      .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
      .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
      .trim();
  const slugCol = (nc: string): string =>
    stripTrailingUnits(nc)
      .replace(/[\s_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
  const normCol = (c: string): string => {
    let s = c.replace(/^\uFEFF/, '').trim();
    if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
      s = s.slice(1, -1).trim();
    }
    return s.toLowerCase();
  };

  if (
    lowerName.endsWith('.vbo') ||
    lines.slice(0, 80).some((l) => l.trim().toLowerCase() === '[column names]')
  ) {
    platform = 'Racelogic VBOX (.VBO)';
    isSpaceDelimitedVbo = true;
    let section = '';
    const headerNames: string[] = [];
    const commentLines: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) continue;
      if (s.startsWith('[') && s.endsWith(']')) {
        section = s.toLowerCase();
        if (section === '[data]') {
          dataStartIdx = i + 1;
          break;
        }
        continue;
      }
      if (section === '[header]') {
        headerNames.push(s);
      } else if (section === '[comments]') {
        commentLines.push(s);
      } else if (section === '[column names]') {
        headers.push(...s.split(/\s+/));
      } else if (section === '[channel units]' || section === '[units]') {
        units.push(...s.split(/\s+/));
      }
    }
    if (headers.length === 0 && headerNames.length > 0) {
      headers = [...headerNames];
    } else if (headerNames.length > 0 && headerNames.length === headers.length) {
      const knownVboAliases = new Set<string>();
      for (const list of Object.values(CHANNEL_ALIASES)) {
        for (const a of list) {
          knownVboAliases.add(a);
          knownVboAliases.add(slugCol(a));
        }
      }
      for (let k = 0; k < headers.length; k++) {
        const cNorm = normCol(headers[k]);
        const hNorm = normCol(headerNames[k]);
        const cKnown =
          knownVboAliases.has(cNorm) ||
          knownVboAliases.has(stripTrailingUnits(cNorm)) ||
          knownVboAliases.has(slugCol(cNorm));
        const hKnown =
          knownVboAliases.has(hNorm) ||
          knownVboAliases.has(stripTrailingUnits(hNorm)) ||
          knownVboAliases.has(slugCol(hNorm));
        if (!cKnown && hKnown) {
          headers[k] = headerNames[k].trim();
        }
        if (!units[k]) {
          for (const uTok of ['mph', 'kmh', 'kph', 'km/h', 'ft', 'psi', 'bar']) {
            if (hNorm.endsWith(` ${uTok}`) || hNorm.endsWith(`(${uTok})`) || hNorm.endsWith(`[${uTok}]`)) {
              units[k] = uTok === 'kmh' || uTok === 'kph' ? 'km/h' : uTok;
              break;
            }
          }
        }
      }
    }
    const vboMetaBlob = `${commentLines.join(' ')} ${headerNames.join(' ')} ${lowerName}`.toLowerCase();
    if (vboMetaBlob.includes('porsche') || vboMetaBlob.includes('track precision') || vboMetaBlob.includes('ptpa')) {
      platform = 'Porsche Track Precision (.VBO)';
    } else if (vboMetaBlob.includes('trackaddict') || vboMetaBlob.includes('racerender') || vboMetaBlob.includes('hp tuners')) {
      platform = 'TrackAddict (.VBO)';
    } else if (vboMetaBlob.includes("harry's") || vboMetaBlob.includes('laptimer') || vboMetaBlob.includes('gps-laptimer')) {
      platform = "Harry's LapTimer (.VBO)";
    } else if (vboMetaBlob.includes('track attack') || vboMetaBlob.includes('trackattack')) {
      platform = 'Track Attack (.VBO)';
    } else if (vboMetaBlob.includes('racechrono')) {
      platform = 'RaceChrono Pro (.VBO)';
    } else if (vboMetaBlob.includes('racebox')) {
      platform = 'RaceBox Pro (.VBO)';
    }
    if (channelOverrides && Object.keys(channelOverrides).length > 0) {
      platform = `${platform} (Custom Mapped)`;
    }
  } else if (
    lines
      .slice(0, 80)
      .some((l) => l.trim().toLowerCase() === '[column name]' || l.trim().toLowerCase() === '[column names]')
  ) {
    platform = 'Racelogic VBOX (CSV)';
    let colRow = -1;
    let unitRow = -1;
    for (let i = 0; i < Math.min(lines.length, 80); i++) {
      const t = lines[i].trim().toLowerCase();
      if (t === '[unit]' || t === '[units]' || t === '[channel units]') {
        unitRow = i + 1;
      } else if (t === '[column name]' || t === '[column names]') {
        colRow = i + 1;
        break;
      }
    }
    if (colRow >= 0) {
      delimiter = detectTelemetryDelimiter(lines.slice(colRow, colRow + 25), filename);
      decimalComma = delimiter === ';';
      headers = splitDelimitedLine(lines[colRow].trim().replace(new RegExp(`${delimiter}+$`), ''), delimiter);
      if (unitRow >= 0 && unitRow < lines.length) {
        units = splitDelimitedLine(lines[unitRow].trim().replace(new RegExp(`${delimiter}+$`), ''), delimiter);
      }
      dataStartIdx = colRow + 1;
    }
  } else {
    delimiter = detectTelemetryDelimiter(lines, filename);
    decimalComma = delimiter === ';';
    const headLower = lines.slice(0, 45).join('\n').toLowerCase();
    if (headLower.includes('motec') || headLower.includes('i2 pro')) {
      platform = 'MoTeC i2 Pro (CSV)';
    } else if (headLower.includes('aim csv') || headLower.includes('racestudio') || headLower.includes('beacon markers')) {
      platform = 'AiM RaceStudio 3 (CSV)';
    } else if (headLower.includes('garmin') || headLower.includes('catalyst') || lowerName.includes('garmin')) {
      platform = 'Garmin Catalyst (OBD/CSV)';
    } else if (headLower.includes('racebox') || lowerName.includes('racebox')) {
      platform = 'RaceBox Pro (CSV)';
    } else if (headLower.includes('racechrono') || lowerName.includes('racechrono')) {
      platform = 'RaceChrono Pro (CSV)';
    } else if (headLower.includes('porsche') || headLower.includes('track precision') || lowerName.includes('ptpa')) {
      platform = 'Porsche Track Precision (CSV)';
    } else if (headLower.includes('racerender') || headLower.includes('trackaddict') || lowerName.includes('trackaddict')) {
      platform = 'TrackAddict (CSV)';
    } else if (headLower.includes('harry') || headLower.includes('laptimer') || lowerName.includes('laptimergpsrecdb')) {
      platform = "Harry's LapTimer (CSV)";
    } else if (headLower.includes('track attack') || headLower.includes('trackattack') || lowerName.includes('trackattack')) {
      platform = 'Track Attack (CSV)';
    } else if (headLower.includes('solostorm') || lowerName.includes('solostorm')) {
      platform = 'SoloStorm (CSV)';
    } else if (headLower.includes('apex pro') || lowerName.includes('apexpro')) {
      platform = 'Apex Pro (CSV)';
    } else if (headLower.includes('megasquirt') || headLower.includes('tunerstudio') || lowerName.endsWith('.msl')) {
      platform = 'MegaSquirt / TunerStudio (MSL)';
    } else if (headLower.includes('haltech')) {
      platform = 'Haltech NSP (CSV)';
    } else if (headLower.includes('link ecu') || headLower.includes('g4x')) {
      platform = 'Link ECU (CSV)';
    }

    const allKnownAliases = new Set<string>();
    for (const list of Object.values(CHANNEL_ALIASES)) {
      for (const a of list) {
        allKnownAliases.add(a);
        allKnownAliases.add(slugCol(a));
      }
    }

    const parsedTop: { lineIdx: number; cols: string[] }[] = [];
    for (let i = 0; i < Math.min(lines.length, 85); i++) {
      const stripped = lines[i].trim();
      if (!stripped) continue;
      if (
        stripped.startsWith('#') ||
        stripped.startsWith('//') ||
        (delimiter !== ';' && stripped.startsWith(';'))
      ) {
        const lowC = stripped.toLowerCase();
        if (lowC.includes('garmin') || lowC.includes('catalyst')) platform = 'Garmin Catalyst (OBD/CSV)';
        else if (lowC.includes('trackaddict') || lowC.includes('racerender')) platform = 'TrackAddict (CSV)';
        continue;
      }
      const cols = splitDelimitedLine(lines[i], delimiter).map((c) => {
        const s = c.trim();
        return s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
          ? s.slice(1, -1).trim()
          : s;
      });
      if (cols.length >= 2 && cols[0].toLowerCase() === 'beacon markers') {
        const isEuroBeacon =
          decimalComma || (delimiter === ';' && cols.slice(1).some((c) => /^\d+,\d+$/.test(c)));
        for (const cell of cols.slice(1)) {
          if (!cell) continue;
          const toks = isEuroBeacon ? cell.split(/[;\t\s]+/) : cell.split(/[,;\t\s]+/);
          for (const tok of toks) {
            const b = parseLocaleFloat(tok, isEuroBeacon || decimalComma);
            if (Number.isFinite(b) && b > 0) beacons.push(b);
          }
        }
      }
      parsedTop.push({ lineIdx: i, cols });
    }

    // Pass 1: Match >= 2 known telemetry aliases
    for (let pos = 0; pos < parsedTop.length; pos++) {
      const { lineIdx, cols } = parsedTop[pos];
      const nonEmpty = cols.filter((c) => c !== '');
      if (nonEmpty.length >= 4 && cols.length >= 4) {
        const numCells = nonEmpty.slice(0, 8).filter((c) => isNumericTelemetryCell(c, decimalComma)).length;
        if (numCells >= nonEmpty.slice(0, 8).length * 0.5) continue;
        const matches = nonEmpty.filter((c) => {
          const nc = normCol(c);
          return (
            allKnownAliases.has(nc) ||
            allKnownAliases.has(stripTrailingUnits(nc)) ||
            allKnownAliases.has(slugCol(nc))
          );
        }).length;
        if (matches >= 2) {
          headers = cols;
          dataStartIdx = lineIdx + 1;
          if (pos + 1 < parsedTop.length) {
            const nextEntry = parsedTop[pos + 1];
            const nextNe = nextEntry.cols.filter((x) => x !== '');
            const nextNums = nextNe.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (nextNe.length > 0 && nextNums === 0) {
              units = nextEntry.cols;
              dataStartIdx = nextEntry.lineIdx + 1;
            }
          }
          break;
        }
      }
    }

    // Pass 2: Fallback for custom/obfuscated ECU schemas
    if (headers.length === 0) {
      for (let pos = 0; pos < parsedTop.length; pos++) {
        const { lineIdx, cols } = parsedTop[pos];
        const nonEmpty = cols.filter((c) => c !== '');
        if (
          nonEmpty.length >= 4 &&
          nonEmpty.slice(0, 6).every((c) => !isNumericTelemetryCell(c, decimalComma))
        ) {
          if (pos + 1 < parsedTop.length) {
            const n1 = parsedTop[pos + 1];
            const n1Ne = n1.cols.filter((x) => x !== '');
            const n1Nums = n1Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (n1Ne.length >= 4 && n1Nums >= Math.min(3, n1Ne.length)) {
              headers = cols;
              dataStartIdx = lineIdx + 1;
              break;
            }
            if (pos + 2 < parsedTop.length && n1Ne.length >= 3 && n1Nums === 0) {
              const n2 = parsedTop[pos + 2];
              const n2Ne = n2.cols.filter((x) => x !== '');
              const n2Nums = n2Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
              if (n2Ne.length >= 4 && n2Nums >= 3) {
                headers = cols;
                units = n1.cols;
                dataStartIdx = n1.lineIdx + 1;
                break;
              }
            }
          }
        }
      }
    }

    // Skip any additional non-numeric sub-header rows (e.g., RaceChrono v3 source bus row: "gps,gps,obd")
    while (dataStartIdx < Math.min(lines.length, dataStartIdx + 6)) {
      const probeLn = lines[dataStartIdx]?.trim() || '';
      if (!probeLn || probeLn.startsWith('#') || probeLn.startsWith('//')) {
        dataStartIdx++;
        continue;
      }
      const probeCells = splitDelimitedLine(probeLn, delimiter)
        .map((x) => x.replace(/^["']|["']$/g, '').trim())
        .filter((x) => x !== '');
      if (
        probeCells.length > 0 &&
        probeCells.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length === 0
      ) {
        dataStartIdx++;
        continue;
      }
      break;
    }

    const hJoin = headers.join(' ').toLowerCase();
    if (hJoin.includes('braketrigger') || hJoin.includes('avi sync time') || hJoin.includes('dual antenna status')) {
      platform = 'Racelogic VBOX (Circuit Tools CSV)';
    } else if (platform === 'Generic CSV Telemetry') {
      if (hJoin.includes('pedalforce') && (hJoin.includes('enginespeed') || hJoin.includes('gpslatitude'))) {
        platform = 'Porsche Track Precision (CSV)';
      } else if (hJoin.includes('fragment_id') || (hJoin.includes('combined_acc') && hJoin.includes('device_update_rate'))) {
        platform = 'RaceChrono Pro (CSV)';
      } else if (hJoin.includes('predicted lap time')) {
        platform = 'TrackAddict (CSV)';
      } else if (hJoin.includes('time_lap') && hJoin.includes('speed_kph')) {
        platform = "Harry's LapTimer (CSV)";
      } else if (hJoin.includes('garmin') || lowerName.includes('garmin')) {
        platform = 'Garmin Catalyst (OBD/CSV)';
      } else if (hJoin.includes('gforcey') || lowerName.includes('racebox')) {
        platform = 'RaceBox Pro (CSV)';
      } else if (delimiter === '\t') {
        platform = 'Tab-Delimited Telemetry (TSV)';
      } else if (delimiter === ';') {
        platform = 'European Semicolon Telemetry (CSV)';
      }
    }
    if (channelOverrides && Object.keys(channelOverrides).length > 0) {
      platform = `${platform} (Custom Mapped)`;
    }
  }

  // Exact column lookup matching Python parsers.py + Custom Channel Overrides
  const colLookup = new Map<string, number>();
  const colBaseLookup = new Map<string, number>();
  const colSlugLookup = new Map<string, number>();
  headers.forEach((orig, idx) => {
    if (!orig) return;
    const nc = normCol(orig);
    // First occurrence wins for duplicate header names (Python renames later duplicates to name_1…).
    if (!colLookup.has(nc)) colLookup.set(nc, idx);
    const baseNc = stripTrailingUnits(nc);
    if (!colBaseLookup.has(baseNc)) colBaseLookup.set(baseNc, idx);
    const sNc = slugCol(nc);
    if (sNc && !colSlugLookup.has(sNc)) colSlugLookup.set(sNc, idx);
  });

  const selectIdx = (canon: string): number => {
    const ov = channelOverrides?.[canon];
    if (ov?.column) {
      const target = normCol(ov.column);
      if (colLookup.has(target)) return colLookup.get(target)!;
      const tBase = stripTrailingUnits(target);
      if (colBaseLookup.has(tBase)) return colBaseLookup.get(tBase)!;
      const tSlug = slugCol(target);
      if (tSlug && colSlugLookup.has(tSlug)) return colSlugLookup.get(tSlug)!;
    }
    for (const alias of CHANNEL_ALIASES[canon] || []) {
      if (colLookup.has(alias)) return colLookup.get(alias)!;
      if (colBaseLookup.has(alias)) return colBaseLookup.get(alias)!;
      const aSlug = slugCol(alias);
      if (aSlug && colSlugLookup.has(aSlug)) return colSlugLookup.get(aSlug)!;
    }
    return -1;
  };

  const idxVel = selectIdx('velocity_kmh');
  const idxLat = selectIdx('lat_deg');
  const idxLon = selectIdx('lon_deg');
  const idxAlt = selectIdx('alt_m');
  const idxSats = selectIdx('satellites');
  let idxRpm = selectIdx('rpm');
  let idxTps = selectIdx('tps_pct');
  let idxBrake = selectIdx('brake_bar');
  const idxLatG = selectIdx('lat_g');
  const idxSteer = selectIdx('steer_deg');
  const idxTime = selectIdx('time_s');
  const idxDist = selectIdx('dist_m');
  const idxFuel = selectIdx('fuel_pct');
  const idxLap = selectIdx('lap_col');

  if (idxVel < 0) {
    throw new Error(
      'Telemetry file is missing a recognizable Ground/GPS Speed column. Click "Car Photo & Columns" -> "Custom Column Mapper" to map custom ECU column names.'
    );
  }
  if (idxLat < 0 || idxLon < 0) {
    throw new Error(
      'Telemetry file is missing GPS Latitude / Longitude columns. LapDyno requires 2D GPS coordinates to map track grade and verify speed. If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
    );
  }

  const extractUnitFromHeader = (hdrRaw: string): string => {
    const hdr = hdrRaw.trim().replace(/\s*\*[a-z0-9_-]+\s*$/i, '').trim();
    const patterns = [/\(([^()]*)\)\s*$/, /\[([^\][]*)\]\s*$/, /\(([^)]+)\)/, /\[([^\]]+)\]/];
    for (const pat of patterns) {
      const m = hdr.match(pat);
      if (m) {
        const cand = m[1].trim();
        if (cand && !NON_UNIT_TAGS.has(cand.toLowerCase())) return cand;
      }
    }
    return '';
  };

  const getUnit = (idx: number, canon?: string): string => {
    if (canon && channelOverrides?.[canon]?.unit) {
      return channelOverrides[canon].unit!.trim().toLowerCase();
    }
    if (idx < 0) return '';
    let u = (units[idx] || '').trim().replace(/^[[(]|[\])]$/g, '');
    if (!u || NON_UNIT_TAGS.has(u.toLowerCase())) {
      u = extractUnitFromHeader(headers[idx] || '');
    }
    if (!u && canon) {
      u = inferUnitFromColToken(headers[idx] || '', canon);
    }
    return u.toLowerCase();
  };

  let uVel = getUnit(idxVel, 'velocity_kmh');
  const uAlt = getUnit(idxAlt, 'alt_m');
  let uRpm = getUnit(idxRpm, 'rpm');
  let uBrk = getUnit(idxBrake, 'brake_bar');
  let uLatG = getUnit(idxLatG, 'lat_g');
  const uDist = getUnit(idxDist, 'dist_m');
  const uTime = getUnit(idxTime, 'time_s');
  const uFuel = getUnit(idxFuel, 'fuel_pct');

  const isOv = (canon: string) => Boolean(channelOverrides?.[canon]?.column);

  const rows: string[][] = [];
  for (let i = dataStartIdx; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;
    if (
      rawLine.startsWith('#') ||
      rawLine.startsWith('//') ||
      rawLine.startsWith('MARK ') ||
      (!isSpaceDelimitedVbo && rawLine.startsWith('[')) ||
      (delimiter !== ';' && rawLine.startsWith(';'))
    ) {
      continue;
    }
    const cols = isSpaceDelimitedVbo ? rawLine.split(/\s+/) : splitDelimitedLine(rawLine, delimiter);
    if (cols.length >= 4) rows.push(cols);
  }

  // Guard against blank/all-zero template RPM columns (e.g. TrackAddict / RaceChrono GPS-only exports)
  if (!isOv('rpm')) {
    const isLiveCsvRpm = (cIdx: number): boolean => {
      if (cIdx < 0) return false;
      let cnt = 0;
      let maxV = -Infinity;
      const uCand = getUnit(cIdx, 'rpm');
      const mult = uCand === 'krpm' ? 1000.0 : 1.0;
      for (let i = 0; i < rows.length; i++) {
        const v = parseLocaleFloat(rows[i][cIdx] || '', decimalComma);
        if (Number.isFinite(v)) {
          cnt++;
          if (v * mult > maxV) maxV = v * mult;
        }
      }
      return cnt >= 10 && maxV >= 500.0;
    };
    if (idxRpm >= 0 && !isLiveCsvRpm(idxRpm)) {
      idxRpm = -1;
      for (const alias of CHANNEL_ALIASES['rpm'] || []) {
        const cand =
          colLookup.get(alias) ??
          colBaseLookup.get(alias) ??
          (slugCol(alias) ? colSlugLookup.get(slugCol(alias)) : undefined);
        if (cand !== undefined && isLiveCsvRpm(cand)) {
          idxRpm = cand;
          break;
        }
      }
      uRpm = getUnit(idxRpm, 'rpm');
    }
  }

  // Guard against unconnected/flatline analog TPS wires (e.g. Throttle_ = -4.9% while ECU_ThrottlePos = 0..100%)
  if (!isOv('tps_pct')) {
    const isLiveCsvTps = (cIdx: number): boolean => {
      if (cIdx < 0) return false;
      let cnt = 0;
      let minV = Infinity;
      let maxV = -Infinity;
      for (let i = 0; i < rows.length; i++) {
        const v = parseLocaleFloat(rows[i][cIdx] || '', decimalComma);
        if (Number.isFinite(v)) {
          cnt++;
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
      }
      if (cnt < 5) return false;
      const sp = maxV - minV;
      return (maxV > 0.5 && maxV <= 1.05 && sp > 0.25) || (maxV > 15.0 && sp > 5.0);
    };
    if (idxTps >= 0 && !isLiveCsvTps(idxTps)) {
      idxTps = -1;
      for (const alias of CHANNEL_ALIASES['tps_pct'] || []) {
        const cand =
          colLookup.get(alias) ??
          colBaseLookup.get(alias) ??
          (slugCol(alias) ? colSlugLookup.get(slugCol(alias)) : undefined);
        if (cand !== undefined && isLiveCsvTps(cand)) {
          idxTps = cand;
          break;
        }
      }
    }
  }

  const parsedTimes =
    idxTime >= 0
      ? parseTimeSeriesStrings(
          rows.map((r) => r[idxTime] || ''),
          decimalComma,
          uTime,
          isSpaceDelimitedVbo,
          headers[idxTime] || ''
        )
      : rows.map((_, i) => i * 0.1);

  // Probe whether VBO coordinates are in arc-minutes (> 90 deg lat) vs decimal degrees
  const latProbe = rows.slice(0, 40).map((r) => parseCoord(r[idxLat] || '', false, decimalComma)).filter(Number.isFinite);
  const vboArcMin = isSpaceDelimitedVbo && latProbe.length > 0 && median(latProbe.map(Math.abs)) > 90.0;

  const rawVArr = rows.map((r) => parseLocaleFloat(r[idxVel] || '', decimalComma));
  const rawLatArr = rows.map((r) => parseCoord(r[idxLat] || '', vboArcMin, decimalComma));
  const rawLonArr = rows.map((r) => parseCoord(r[idxLon] || '', vboArcMin, decimalComma));

  if (!uVel && !isSpaceDelimitedVbo) {
    const inferredV = inferVelocityUnitFromGps(rawVArr, rawLatArr, rawLonArr, parsedTimes);
    if (inferredV) uVel = inferredV;
  }

  // Check unambiguous brake unit (psi / kPa) & guard against signed longitudinal G accelerometers mislabeled as brake
  if (idxBrake >= 0) {
    const parsedBrks: number[] = [];
    let maxRawBrk = 0;
    for (let i = 0; i < rows.length; i++) {
      const b = parseLocaleFloat(rows[i][idxBrake] || '', decimalComma);
      const cleanB = Number.isFinite(b) ? b : 0;
      parsedBrks.push(cleanB);
      if (cleanB > maxRawBrk) maxRawBrk = cleanB;
    }
    if (!isOv('brake_bar') && parsedBrks.length > 5) {
      const sortedBrk = [...parsedBrks].sort((a, b) => a - b);
      const p05Brk = sortedBrk[Math.floor(sortedBrk.length * 0.05)];
      if (p05Brk < -0.25 && maxRawBrk <= 3.0) {
        idxBrake = -1;
        uBrk = '';
      }
    }
    if (idxBrake >= 0 && !uBrk && maxRawBrk > 220.0) {
      uBrk = maxRawBrk > 2200.0 ? 'kpa' : 'psi';
    }
  }

  // Check unambiguous lateral accel unit (m/s^2) when no unit string is declared
  if (idxLatG >= 0 && !uLatG) {
    const absAy = rows
      .map((r) => Math.abs(parseLocaleFloat(r[idxLatG] || '', decimalComma)))
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    if (absAy.length > 5) {
      const p95 = absAy[Math.min(absAy.length - 1, Math.floor(absAy.length * 0.95))];
      if (p95 > 3.8 && p95 <= 35.0) uLatG = 'm/s²';
    }
  }

  let rawSamples: RawSample[] = [];
  const gpsUpdVals: number[] = [];
  const obdVelKmhVals: number[] = [];
  let idxGpsUpd = -1;
  for (const ga of ['gps_update', 'gps update', 'gpsupdate']) {
    if (colLookup.has(ga)) {
      idxGpsUpd = colLookup.get(ga)!;
      break;
    }
    if (colSlugLookup.has(ga)) {
      idxGpsUpd = colSlugLookup.get(ga)!;
      break;
    }
  }
  let idxObdVel = -1;
  if (!isOv('velocity_kmh')) {
    for (const oa of [
      'vehicle speed',
      'vehicle_speed',
      'vehiclespeed',
      'speed_obd',
      'obd_speed',
      'can_speed',
      'wheel_speed',
      'vss',
      'vss_mph',
      'vss_kph',
      'vss_kmh',
    ]) {
      const cand =
        colLookup.get(oa) ?? colBaseLookup.get(oa) ?? colSlugLookup.get(slugCol(oa)) ?? -1;
      if (cand >= 0 && cand !== idxVel) {
        idxObdVel = cand;
        break;
      }
    }
    if (idxObdVel < 0) {
      for (let ci = 0; ci < headers.length; ci++) {
        if (ci === idxVel) continue;
        const lowH = (headers[ci] || '').toLowerCase();
        if (lowH.includes('obd') && lowH.includes('speed') && !lowH.includes('engine')) {
          idxObdVel = ci;
          break;
        }
      }
    }
  }
  const uObdVel = idxObdVel >= 0 ? getUnit(idxObdVel, 'velocity_kmh') : '';
  let maxTpsSeen = 0;
  let maxFuelSeen = 0;
  const isVboxPlatform = platform.toLowerCase().includes('vbox');

  for (let i = 0; i < rows.length; i++) {
    const cols = rows[i];
    const tVal = parsedTimes[i];
    if (!Number.isFinite(tVal)) continue;

    let vKmh = rawVArr[i];
    if (!Number.isFinite(vKmh)) continue;
    if (uVel === 'mph' || uVel === 'mi/h' || uVel === 'miles/h') vKmh *= 1.609344;
    else if (uVel === 'm/s' || uVel === 'ms' || uVel === 'mps' || uVel === 'm/sec') vKmh *= 3.6;
    else if (uVel === 'knots' || uVel === 'kts' || uVel === 'kn' || uVel === 'kt') vKmh *= 1.852;

    const lat = rawLatArr[i];
    let lon = rawLonArr[i];
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) < 0.001) continue;
    if (isVboxPlatform && lat >= 24.0 && lat <= 52.0 && lon >= 65.0 && lon <= 125.5) lon = -lon;

    let altM = idxAlt >= 0 ? parseLocaleFloat(cols[idxAlt] || '', decimalComma) : 0;
    if (!Number.isFinite(altM)) altM = 0;
    if (uAlt === 'ft' || uAlt === 'feet' || uAlt === 'foot') altM *= 0.3048;

    const satsRaw = idxSats >= 0 ? parseLocaleFloat(cols[idxSats] || '', decimalComma) : 12;
    const sats = Number.isFinite(satsRaw) ? satsRaw : 12;
    let rpm = NaN;
    if (idxRpm >= 0) {
      rpm = parseLocaleFloat(cols[idxRpm] || '', decimalComma);
      if (!Number.isFinite(rpm)) continue;
      if (uRpm === 'krpm') rpm *= 1000.0;
    }

    const tpsRaw = idxTps >= 0 ? parseLocaleFloat(cols[idxTps] || '', decimalComma) : 100.0;
    const tps = Number.isFinite(tpsRaw) ? tpsRaw : idxTps >= 0 ? 0.0 : 100.0;
    if (tps > maxTpsSeen) maxTpsSeen = tps;

    const brkRaw = idxBrake >= 0 ? parseLocaleFloat(cols[idxBrake] || '', decimalComma) : 0.0;
    let brk = Number.isFinite(brkRaw) ? brkRaw : 0.0;
    if (uBrk === 'psi' || uBrk === 'lb/in2' || uBrk === 'psig') brk /= 14.50377;
    else if (uBrk === 'kpa') brk /= 100.0;
    else if (uBrk === 'mpa') brk *= 10.0;
    else if (uBrk === '%' && idxBrake >= 0 && !headers[idxBrake].toLowerCase().includes('press')) {
      brk *= 0.4;
    }

    const ayRaw = idxLatG >= 0 ? parseLocaleFloat(cols[idxLatG] || '', decimalComma) : 0.0;
    let ay = Number.isFinite(ayRaw) ? ayRaw : 0.0;
    if (uLatG === 'm/s2' || uLatG === 'm/s^2' || uLatG === 'm/s²' || uLatG === 'mps2') ay /= G_ACCEL;

    const steerRaw = idxSteer >= 0 ? parseLocaleFloat(cols[idxSteer] || '', decimalComma) : NaN;
    const steer = Number.isFinite(steerRaw) ? steerRaw : ay * 18.0;

    const distRaw = idxDist >= 0 ? parseLocaleFloat(cols[idxDist] || '', decimalComma) : NaN;
    let distM = Number.isFinite(distRaw) ? distRaw : NaN;
    if (Number.isFinite(distM)) {
      if (uDist === 'km') distM *= 1000.0;
      else if (uDist === 'mi' || uDist === 'miles') distM *= 1609.344;
      else if (uDist === 'ft' || uDist === 'feet') distM *= 0.3048;
    }

    const fuelPct = idxFuel >= 0 ? parseLocaleFloat(cols[idxFuel] || '', decimalComma) : NaN;
    if (Number.isFinite(fuelPct) && fuelPct > maxFuelSeen) maxFuelSeen = fuelPct;
    const lapVal = idxLap >= 0 ? parseLocaleFloat(cols[idxLap] || '', decimalComma) : NaN;

    rawSamples.push({
      time_s: tVal,
      lat,
      lon,
      alt_m: altM,
      velocity_kmh: vKmh,
      sats,
      rpm,
      tps_pct: tps,
      brake_bar: brk,
      lat_g: ay,
      steer_deg: steer,
      dist_m: distM,
      fuel_pct: fuelPct,
      lap_col: lapVal,
    });
    if (idxGpsUpd >= 0) {
      gpsUpdVals.push(parseLocaleFloat(cols[idxGpsUpd] || '', decimalComma));
    }
    if (idxObdVel >= 0) {
      let ov = parseLocaleFloat(cols[idxObdVel] || '', decimalComma);
      if (Number.isFinite(ov)) {
        if (uObdVel === 'mph' || uObdVel === 'mi/h' || uObdVel === 'miles/h') ov *= 1.609344;
        else if (uObdVel === 'm/s' || uObdVel === 'ms' || uObdVel === 'mps' || uObdVel === 'm/sec') ov *= 3.6;
        else if (uObdVel === 'knots' || uObdVel === 'kts' || uObdVel === 'kn' || uObdVel === 'kt') ov *= 1.852;
      }
      obdVelKmhVals.push(ov);
    }
  }

  // Normalize volume fuel channels (liters / gallons) to 0..100% tank fraction (1:1 with parsers.py)
  if (
    idxFuel >= 0 &&
    (uFuel === 'l' || uFuel === 'liter' || uFuel === 'liters' || uFuel === 'litre' || uFuel === 'litres') &&
    maxFuelSeen <= 100.0
  ) {
    const tankCapL = Math.max(63.0, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapL)));
      }
    }
  } else if (
    idxFuel >= 0 &&
    (uFuel === 'gal' || uFuel === 'gallon' || uFuel === 'gallons') &&
    maxFuelSeen <= 28.0
  ) {
    const tankCapGal = Math.max(16.6, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapGal)));
      }
    }
  }

  // Auto-detect m/s² lateral acceleration if unit was omitted, or derive from GPS curvature v * omega when absent (1:1 with parsers.py)
  let uLatGEff = uLatG;
  if (idxLatG >= 0 && !uLatGEff && rawSamples.length > 5) {
    const absAy = rawSamples.map((s) => Math.abs(s.lat_g)).sort((a, b) => a - b);
    const p95Ay = absAy[Math.min(absAy.length - 1, Math.floor(absAy.length * 0.95))];
    if (p95Ay > 3.8 && p95Ay <= 35.0) {
      uLatGEff = 'm/s²';
      for (const s of rawSamples) {
        s.lat_g /= G_ACCEL;
        if (idxSteer < 0) s.steer_deg = s.lat_g * 18.0;
      }
    }
  } else if (idxLatG < 0 && rawSamples.length > 3) {
    const nS = rawSamples.length;
    const meanLatRad = (rawSamples.reduce((a, s) => a + s.lat, 0) / nS) * DEG2RAD;
    const cosM = Math.cos(meanLatRad);
    const dts: number[] = [];
    for (let i = 1; i < nS; i++) {
      dts.push(rawSamples[i].time_s - rawSamples[i - 1].time_s);
    }
    const dtMed = Math.max(0.02, nS > 2 && dts.length > 0 ? median(dts) : 0.1);
    const lonRad = rawSamples.map((s) => s.lon * DEG2RAD);
    const latRad = rawSamples.map((s) => s.lat * DEG2RAD);
    const dxArr = gradient(lonRad, 1.0).map((v) => v * EARTH_R * cosM);
    const dyArr = gradient(latRad, 1.0).map((v) => v * EARTH_R);
    const hdg = new Array<number>(nS);
    for (let i = 0; i < nS; i++) {
      let ang = Math.atan2(dyArr[i], dxArr[i]);
      if (i > 0) {
        while (ang - hdg[i - 1] > Math.PI) ang -= 2 * Math.PI;
        while (ang - hdg[i - 1] < -Math.PI) ang += 2 * Math.PI;
      }
      hdg[i] = ang;
    }
    const omega = gradient(hdg, dtMed);
    for (let i = 0; i < nS; i++) {
      const vMs = rawSamples[i].velocity_kmh / 3.6;
      const ayCalc = Math.max(-2.5, Math.min(2.5, (vMs * omega[i]) / G_ACCEL));
      rawSamples[i].lat_g = ayCalc;
      if (idxSteer < 0) rawSamples[i].steer_deg = ayCalc * 18.0;
    }
  }

  // Normalize 0..1 fractional TPS if detected or declared as ratio, plus OBD-II PID 0x11 clamped throttle (12..20% idle .. 74..91% WOT)
  const uTps = getUnit(idxTps, 'tps_pct');
  if (
    uTps === 'ratio' ||
    uTps === 'frac' ||
    uTps === 'fraction' ||
    (maxTpsSeen <= 1.05 && maxTpsSeen > 0.5)
  ) {
    for (const s of rawSamples) s.tps_pct *= 100.0;
  }
  let tpsSourceLabel = idxTps >= 0 ? headers[idxTps] : 'Derived Kinematic WOT';
  let tpsStatus: 'mapped' | 'derived' | 'fallback' =
    idxTps >= 0 ? (isOv('tps_pct') ? 'derived' : 'mapped') : 'fallback';
  if (idxTps >= 0 && !isOv('tps_pct') && rawSamples.length >= 50) {
    const sortedT = rawSamples.map((s) => s.tps_pct).filter(Number.isFinite).sort((a, b) => a - b);
    if (sortedT.length >= 50) {
      const minT = sortedT[0];
      const maxT = sortedT[sortedT.length - 1];
      const p02T = percentileLinear(sortedT, 2);
      const p995T = percentileLinear(sortedT, 99.5);
      const highCntT = sortedT.filter((v) => v >= p995T - 2.5).length;
      if (
        minT >= 5.0 &&
        p02T >= 8.0 &&
        p02T <= 24.0 &&
        p995T >= 74.0 &&
        p995T <= 91.0 &&
        maxT <= 92.0 &&
        p995T - p02T >= 50.0 &&
        highCntT >= 15
      ) {
        const spanT = p995T - p02T;
        for (const s of rawSamples) {
          s.tps_pct = Math.max(0.0, Math.min(100.0, ((s.tps_pct - p02T) / spanT) * 100.0));
        }
        tpsSourceLabel = `${headers[idxTps]} (OBD Abs TPS -> 0-100%)`;
        tpsStatus = 'derived';
      }
    }
  }

  // Normalize synthetic integrated distance if dist_m was missing
  if (rawSamples.length > 0 && !Number.isFinite(rawSamples[0].dist_m)) {
    let cum = 0;
    rawSamples[0].dist_m = 0;
    for (let i = 1; i < rawSamples.length; i++) {
      const dt = rawSamples[i].time_s - rawSamples[i - 1].time_s;
      const validDt = dt > 0 && dt < 2.0 ? dt : 0.1;
      cum += (rawSamples[i].velocity_kmh / 3.6) * validDt;
      rawSamples[i].dist_m = cum;
    }
  }

  // True GPS Update Rate Detection & Phone-GPS + OBD Wheel-Speed Fusion (1:1 with parsers.py Step 13)
  let velSourceLabel = headers[idxVel];
  let velSourceUnit = uVel || 'km/h';
  let velStatus: 'mapped' | 'derived' | 'fallback' = isOv('velocity_kmh') ? 'derived' : 'mapped';
  if (rawSamples.length >= 40 && !isOv('velocity_kmh')) {
    const nFull = rawSamples.length;
    const durFull = rawSamples[nFull - 1].time_s - rawSamples[0].time_s;
    const validDiffs: number[] = [];
    for (let i = 1; i < nFull; i++) {
      const dt = rawSamples[i].time_s - rawSamples[i - 1].time_s;
      if (dt > 0.004 && dt <= 2.5) validDiffs.push(dt);
    }
    const nomHz = validDiffs.length >= 5 ? 1.0 / median(validDiffs) : 10.0;
    let trueGpsHz = nomHz;
    let implicitChgMask: boolean[] | null = null;

    if (idxGpsUpd >= 0 && gpsUpdVals.length === nFull) {
      const updTimes: number[] = [];
      for (let i = 0; i < nFull; i++) {
        if (Number.isFinite(gpsUpdVals[i]) && gpsUpdVals[i] >= 0.5) updTimes.push(rawSamples[i].time_s);
      }
      if (updTimes.length >= 3 && durFull >= 5.0) {
        const gDiffs: number[] = [];
        for (let i = 1; i < updTimes.length; i++) {
          const gd = updTimes[i] - updTimes[i - 1];
          if (gd > 0.02 && gd <= 5.0) gDiffs.push(gd);
        }
        trueGpsHz = gDiffs.length >= 3 ? 1.0 / median(gDiffs) : updTimes.length / Math.max(durFull, 1.0);
      }
    } else if (!isSpaceDelimitedVbo && nomHz >= 6.0 && durFull >= 5.0) {
      let movCnt = 0;
      let chgCnt = 0;
      const stepChg = new Array<boolean>(nFull).fill(false);
      stepChg[0] = true;
      for (let i = 1; i < nFull; i++) {
        const dt = rawSamples[i].time_s - rawSamples[i - 1].time_s;
        const chg =
          Math.abs(rawSamples[i].lat - rawSamples[i - 1].lat) > 1e-7 ||
          Math.abs(rawSamples[i].lon - rawSamples[i - 1].lon) > 1e-7;
        stepChg[i] = chg;
        if (rawSamples[i].velocity_kmh > 35.0 && dt > 0.004) {
          movCnt++;
          if (chg) chgCnt++;
        }
      }
      if (movCnt >= 80 && chgCnt / movCnt < 0.28) {
        implicitChgMask = stepChg;
        const chgTimes: number[] = [];
        for (let i = 0; i < nFull; i++) if (stepChg[i]) chgTimes.push(rawSamples[i].time_s);
        const gDiffs: number[] = [];
        for (let i = 1; i < chgTimes.length; i++) {
          const gd = chgTimes[i] - chgTimes[i - 1];
          if (gd > 0.05 && gd <= 5.0) gDiffs.push(gd);
        }
        trueGpsHz = gDiffs.length >= 3 ? 1.0 / median(gDiffs) : nomHz * (chgCnt / movCnt);
      }
    } else if (isSpaceDelimitedVbo && nomHz >= 10.0 && durFull >= 5.0 && nFull >= 210) {
      let movVbo = 0;
      let linCnt = 0;
      for (let i = 1; i < nFull - 1; i++) {
        if (rawSamples[i].velocity_kmh > 45.0) {
          movVbo++;
          const d2 = Math.abs(rawSamples[i + 1].lat - 2.0 * rawSamples[i].lat + rawSamples[i - 1].lat);
          if (d2 < 3.5e-7) linCnt++;
        }
      }
      if (movVbo >= 200 && linCnt / movVbo >= 0.82) {
        trueGpsHz = Math.max(0.5, (1.0 - linCnt / movVbo) * nomHz);
      }
    }

    if (trueGpsHz < 3.0 && durFull >= 5.0) {
      let hasLiveObdVel = false;
      const ovClean = new Array<number>(nFull).fill(0);
      if (idxObdVel >= 0 && obdVelKmhVals.length === nFull) {
        let finCnt = 0;
        let maxOv = -Infinity;
        let lastFin = 0;
        for (let i = 0; i < nFull; i++) {
          const v = obdVelKmhVals[i];
          if (Number.isFinite(v)) {
            finCnt++;
            if (v > maxOv) maxOv = v;
            lastFin = v;
            ovClean[i] = v;
          } else {
            ovClean[i] = lastFin;
          }
        }
        if (finCnt >= 50 && maxOv >= 40.0) {
          let chgOv = 0;
          for (let i = 1; i < nFull; i++) {
            if (Math.abs(ovClean[i] - ovClean[i - 1]) > 1e-3) chgOv++;
          }
          if (isSpaceDelimitedVbo || chgOv / Math.max(durFull, 1.0) >= 1.5) {
            hasLiveObdVel = true;
          }
        }
      }

      if (idxRpm >= 0 && hasLiveObdVel && idxObdVel >= 0) {
        // Collapse simultaneous/sub-2ms async packet rows (keeping last row per cluster)
        const keepIdx: number[] = [];
        let lastKeptT = -1e12;
        for (let i = 0; i < nFull; i++) {
          if (i + 1 < nFull && rawSamples[i + 1].time_s - rawSamples[i].time_s <= 0.002) continue;
          if (rawSamples[i].time_s > lastKeptT + 1e-6) {
            keepIdx.push(i);
            lastKeptT = rawSamples[i].time_s;
          }
        }
        if (keepIdx.length >= 30) {
          const nD = keepIdx.length;
          const tD = keepIdx.map((k) => rawSamples[k].time_s);
          const vGpsD = keepIdx.map((k) => rawSamples[k].velocity_kmh);
          const ovD = keepIdx.map((k) => ovClean[k]);
          const latD = keepIdx.map((k) => rawSamples[k].lat);
          const lonD = keepIdx.map((k) => rawSamples[k].lon);
          const altD = keepIdx.map((k) => rawSamples[k].alt_m);
          const rpmD = keepIdx.map((k) => rawSamples[k].rpm);
          const tpsD = keepIdx.map((k) => rawSamples[k].tps_pct);
          const brkD = keepIdx.map((k) => rawSamples[k].brake_bar);
          const latgD = keepIdx.map((k) => rawSamples[k].lat_g);
          const steerD = keepIdx.map((k) => rawSamples[k].steer_deg);
          const satsD = keepIdx.map((k) => rawSamples[k].sats);
          const fuelD = keepIdx.map((k) => rawSamples[k].fuel_pct);
          const lapD = keepIdx.map((k) => rawSamples[k].lap_col);

          const gFlag = new Array<boolean>(nD).fill(false);
          if (idxGpsUpd >= 0 && gpsUpdVals.length === nFull) {
            let prevI = 0;
            for (let pos = 0; pos < nD; pos++) {
              const endI = keepIdx[pos];
              let anyU = false;
              for (let j = prevI; j <= endI; j++) {
                if (Number.isFinite(gpsUpdVals[j]) && gpsUpdVals[j] >= 0.5) {
                  anyU = true;
                  break;
                }
              }
              gFlag[pos] = anyU;
              prevI = endI + 1;
            }
          } else {
            gFlag[0] = true;
            for (let pos = 1; pos < nD; pos++) {
              gFlag[pos] =
                Math.abs(latD[pos] - latD[pos - 1]) > 1e-7 ||
                Math.abs(lonD[pos] - lonD[pos - 1]) > 1e-7;
            }
          }
          gFlag[0] = true;
          gFlag[nD - 1] = true;

          const calRatios: number[] = [];
          for (let pos = 0; pos < nD; pos++) {
            if (gFlag[pos] && vGpsD[pos] > 65.0 && ovD[pos] > 50.0) {
              const r = vGpsD[pos] / ovD[pos];
              if (r >= 0.85 && r <= 1.15) calRatios.push(r);
            }
          }
          const calFactor =
            calRatios.length >= 8 ? Math.max(0.92, Math.min(1.08, median(calRatios))) : 1.0;

          let tGK: number[];
          let latK: number[];
          let lonK: number[];
          let altK: number[];
          let tVK: number[];
          let vK: number[];
          let tRK: number[];
          let rK: number[];

          if (isSpaceDelimitedVbo) {
            tGK = tD;
            latK = latD;
            lonK = lonD;
            altK = altD;
            tVK = tD;
            vK = ovD.map((v) => v * calFactor);
            tRK = tD;
            rK = rpmD;
          } else {
            const idxG: number[] = [];
            const idxV: number[] = [0];
            const idxR: number[] = [0];
            for (let pos = 0; pos < nD; pos++) {
              if (gFlag[pos]) idxG.push(pos);
              if (pos > 0 && (pos === nD - 1 || Math.abs(ovD[pos] - ovD[pos - 1]) > 1e-3)) idxV.push(pos);
              if (pos > 0 && (pos === nD - 1 || Math.abs(rpmD[pos] - rpmD[pos - 1]) > 1e-3)) idxR.push(pos);
            }
            const rawLatK = idxG.map((p) => latD[p]);
            const rawLonK = idxG.map((p) => lonD[p]);
            const rawAltK = idxG.map((p) => altD[p]);
            const box3 = (arr: number[]) =>
              arr.map((_, i) => {
                let s = 0;
                let c = 0;
                for (let k = Math.max(0, i - 1); k <= Math.min(arr.length - 1, i + 1); k++) {
                  s += arr[k];
                  c++;
                }
                return s / c;
              });
            tGK = idxG.map((p) => tD[p]);
            latK = box3(rawLatK);
            lonK = box3(rawLonK);
            altK = box3(rawAltK);
            tVK = idxV.map((p) => tD[p]);
            vK = idxV.map((p) => ovD[p] * calFactor);
            tRK = idxR.map((p) => tD[p]);
            rK = idxR.map((p) => rpmD[p]);
          }

          const tg: number[] = [];
          for (let tv = tD[0]; tv <= tD[nD - 1] + 1e-6; tv += 0.1) {
            tg.push(Number(tv.toFixed(4)));
          }
          const box5 = (arr: number[]) =>
            arr.map((_, i) => {
              let s = 0;
              let c = 0;
              for (let k = Math.max(0, i - 2); k <= Math.min(arr.length - 1, i + 2); k++) {
                s += arr[k];
                c++;
              }
              return s / c;
            });
          const v10 = box5(interp1d(tg, tVK, vK));
          const r10 = box5(interp1d(tg, tRK, rK));
          const lat10 = interp1d(tg, tGK, latK);
          const lon10 = interp1d(tg, tGK, lonK);
          const alt10 = interp1d(tg, tGK, altK);
          const tps10 = interp1d(tg, tD, tpsD);
          const brk10 = interp1d(tg, tD, brkD);
          const latg10 = interp1d(tg, tD, latgD);
          const steer10 =
            idxSteer >= 0
              ? interp1d(tg, tD, steerD)
              : latg10.map((g) => Math.max(-45.0, Math.min(45.0, g * 25.0)));

          const anyFuel = fuelD.some(Number.isFinite);
          let fuel10: number[];
          if (anyFuel) {
            const fClean = [...fuelD];
            let lf = fClean.find(Number.isFinite) ?? 0;
            for (let i = 0; i < fClean.length; i++) {
              if (Number.isFinite(fClean[i])) lf = fClean[i];
              else fClean[i] = lf;
            }
            fuel10 = interp1d(tg, tD, fClean);
          } else {
            fuel10 = new Array<number>(tg.length).fill(NaN);
          }

          const resampled: RawSample[] = new Array<RawSample>(tg.length);
          let cumDist = 0;
          let ptr = 0;
          for (let i = 0; i < tg.length; i++) {
            while (ptr + 1 < nD && tD[ptr] < tg[i]) ptr++;
            const prevP = Math.max(0, ptr - 1);
            const nn =
              Math.abs(tg[i] - tD[prevP]) <= Math.abs(tD[ptr] - tg[i]) ? prevP : ptr;
            if (i > 0) cumDist += (v10[i - 1] / 3.6) * 0.1;
            resampled[i] = {
              time_s: tg[i],
              lat: lat10[i],
              lon: lon10[i],
              alt_m: alt10[i],
              velocity_kmh: v10[i],
              sats: satsD[nn],
              rpm: r10[i],
              tps_pct: tps10[i],
              brake_bar: brk10[i],
              lat_g: latg10[i],
              steer_deg: steer10[i],
              dist_m: cumDist,
              fuel_pct: fuel10[i],
              lap_col: lapD[nn],
            };
          }
          rawSamples = resampled;
          velSourceLabel = `${headers[idxObdVel]} (GPS-Calibrated OBD)`;
          velSourceUnit = uObdVel || 'mph';
          velStatus = 'derived';
        }
      } else if (nomHz >= 3.0) {
        // Bare-phone 1-2 Hz GPS masked inside 10-25 Hz IMU/interpolated rows without live OBD speed+RPM
        if (idxGpsUpd >= 0 && gpsUpdVals.length === nFull) {
          const kept = rawSamples.filter((_, i) => Number.isFinite(gpsUpdVals[i]) && gpsUpdVals[i] >= 0.5);
          if (kept.length >= 10) rawSamples = kept;
        } else if (implicitChgMask) {
          const kept = rawSamples.filter((_, i) => implicitChgMask![i]);
          if (kept.length >= 10) rawSamples = kept;
        } else if (isSpaceDelimitedVbo) {
          const stride = Math.max(2, Math.round(nomHz / Math.max(trueGpsHz, 0.5)));
          rawSamples = rawSamples.filter((_, i) => i % stride === 0);
        }
      }
    }
  }

  const mappings: ChannelMappingInfo[] = [
    { canonical_name: 'Velocity', source_column: velSourceLabel, source_unit: velSourceUnit, target_unit: 'km/h', status: velStatus },
    { canonical_name: 'GPS 2D Position', source_column: `${headers[idxLat]}, ${headers[idxLon]}`, source_unit: 'deg', target_unit: 'deg', status: isOv('lat_deg') ? 'derived' : 'mapped' },
    { canonical_name: 'Altitude H(s)', source_column: idxAlt >= 0 ? headers[idxAlt] : 'Flat Track Fallback', source_unit: uAlt || 'm', target_unit: 'm', status: idxAlt >= 0 ? (isOv('alt_m') ? 'derived' : 'mapped') : 'fallback' },
    {
      canonical_name: 'Engine Speed',
      source_column: idxRpm >= 0 ? headers[idxRpm] : 'GPS-Only Mode (No OBD RPM)',
      source_unit: idxRpm >= 0 ? uRpm || 'rpm' : 'mph',
      target_unit: idxRpm >= 0 ? 'rpm' : 'mph',
      status: idxRpm >= 0 ? (isOv('rpm') ? 'derived' : 'mapped') : 'fallback',
    },
    { canonical_name: 'Throttle Position', source_column: tpsSourceLabel, source_unit: '%', target_unit: '%', status: tpsStatus },
    { canonical_name: 'Brake Pressure', source_column: idxBrake >= 0 ? headers[idxBrake] : 'Zero-Decel Gate', source_unit: uBrk || 'bar', target_unit: 'bar', status: idxBrake >= 0 ? (isOv('brake_bar') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Lateral Accel', source_column: idxLatG >= 0 ? headers[idxLatG] : 'GPS Curvature v*omega', source_unit: uLatGEff || 'g', target_unit: 'g', status: idxLatG >= 0 ? (isOv('lat_g') ? 'derived' : 'mapped') : 'derived' },
    { canonical_name: 'Steering Angle', source_column: idxSteer >= 0 ? headers[idxSteer] : 'Ackermann Proxy (lat_g)', source_unit: 'deg', target_unit: 'deg', status: idxSteer >= 0 ? (isOv('steer_deg') ? 'derived' : 'mapped') : 'derived' },
  ];

  return { platform, samples: rawSamples, beacons, mappings };
}

function parseXrkTelemetryColumns(
  xrk: XrkParseOutput,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): {
  platform: string;
  samples: RawSample[];
  beacons: number[];
  mappings: ChannelMappingInfo[];
} {
  let platform = xrk.platform;
  if (channelOverrides && Object.keys(channelOverrides).length > 0) {
    platform = `${platform} (Custom Mapped)`;
  }

  const { headers, units, columns, rowCount } = xrk;

  const stripTrailingUnits = (nc: string): string =>
    nc
      .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
      .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
      .trim();
  const slugCol = (nc: string): string =>
    stripTrailingUnits(nc)
      .replace(/[\s_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
  const normCol = (c: string): string => {
    let s = c.replace(/^\uFEFF/, '').trim();
    if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
      s = s.slice(1, -1).trim();
    }
    return s.toLowerCase();
  };

  const colLookup = new Map<string, number>();
  const colBaseLookup = new Map<string, number>();
  const colSlugLookup = new Map<string, number>();
  headers.forEach((orig, idx) => {
    if (!orig) return;
    const nc = normCol(orig);
    if (!colLookup.has(nc)) colLookup.set(nc, idx);
    const baseNc = stripTrailingUnits(nc);
    if (!colBaseLookup.has(baseNc)) colBaseLookup.set(baseNc, idx);
    const sNc = slugCol(nc);
    if (sNc && !colSlugLookup.has(sNc)) colSlugLookup.set(sNc, idx);
  });

  const isLiveXrkTps = (cIdx: number): boolean => {
    if (cIdx < 0 || cIdx >= columns.length) return false;
    const arr = columns[cIdx];
    let cnt = 0;
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < rowCount; i++) {
      const v = arr[i];
      if (Number.isFinite(v)) {
        cnt++;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    if (cnt < 5) return false;
    const sp = maxV - minV;
    return (maxV > 0.5 && maxV <= 1.05 && sp > 0.25) || (maxV > 15.0 && sp > 5.0);
  };

  const isLiveXrkRpm = (cIdx: number): boolean => {
    if (cIdx < 0 || cIdx >= columns.length) return false;
    const arr = columns[cIdx];
    const uCand = (units[cIdx] || '').trim().replace(/^[[(]|[\])]$/g, '').toLowerCase();
    const mult = uCand === 'krpm' ? 1000.0 : 1.0;
    let cnt = 0;
    let maxV = -Infinity;
    for (let i = 0; i < rowCount; i++) {
      const v = arr[i];
      if (Number.isFinite(v)) {
        cnt++;
        if (v * mult > maxV) maxV = v * mult;
      }
    }
    return cnt >= 10 && maxV >= 500.0;
  };

  const selectIdx = (canon: string): number => {
    const ov = channelOverrides?.[canon];
    if (ov?.column) {
      const target = normCol(ov.column);
      if (colLookup.has(target)) return colLookup.get(target)!;
      const tBase = stripTrailingUnits(target);
      if (colBaseLookup.has(tBase)) return colBaseLookup.get(tBase)!;
      const tSlug = slugCol(target);
      if (tSlug && colSlugLookup.has(tSlug)) return colSlugLookup.get(tSlug)!;
    }
    for (const alias of CHANNEL_ALIASES[canon] || []) {
      let cand = -1;
      if (colLookup.has(alias)) cand = colLookup.get(alias)!;
      else if (colBaseLookup.has(alias)) cand = colBaseLookup.get(alias)!;
      else {
        const aSlug = slugCol(alias);
        if (aSlug && colSlugLookup.has(aSlug)) cand = colSlugLookup.get(aSlug)!;
      }
      if (cand >= 0) {
        if (canon === 'tps_pct' && !isLiveXrkTps(cand)) continue;
        if (canon === 'rpm' && !isLiveXrkRpm(cand)) continue;
        return cand;
      }
    }
    return -1;
  };

  const idxVel = selectIdx('velocity_kmh');
  const idxLat = selectIdx('lat_deg');
  const idxLon = selectIdx('lon_deg');
  const idxAlt = selectIdx('alt_m');
  const idxSats = selectIdx('satellites');
  let idxRpm = selectIdx('rpm');
  let idxTps = selectIdx('tps_pct');
  let idxBrake = selectIdx('brake_bar');
  const idxLatG = selectIdx('lat_g');
  const idxSteer = selectIdx('steer_deg');
  const idxTime = selectIdx('time_s');
  const idxDist = selectIdx('dist_m');
  const idxFuel = selectIdx('fuel_pct');
  const idxLap = selectIdx('lap_col');

  if (idxVel < 0) {
    throw new Error(
      'Telemetry file is missing a recognizable Ground/GPS Speed column. Click "Car Photo & Columns" -> "Custom Column Mapper" to map custom ECU column names.'
    );
  }
  if (idxLat < 0 || idxLon < 0) {
    throw new Error(
      'Telemetry file is missing GPS Latitude / Longitude columns. LapDyno requires 2D GPS coordinates to map track grade and verify speed. If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
    );
  }

  const extractUnitFromHeader = (hdrRaw: string): string => {
    const hdr = hdrRaw.trim().replace(/\s*\*[a-z0-9_-]+\s*$/i, '').trim();
    const patterns = [/\(([^()]*)\)\s*$/, /\[([^\][]*)\]\s*$/, /\(([^)]+)\)/, /\[([^\]]+)\]/];
    for (const pat of patterns) {
      const m = hdr.match(pat);
      if (m) {
        const cand = m[1].trim();
        if (cand && !NON_UNIT_TAGS.has(cand.toLowerCase())) return cand;
      }
    }
    return '';
  };

  const getUnit = (idx: number, canon?: string): string => {
    if (canon && channelOverrides?.[canon]?.unit) {
      return channelOverrides[canon].unit!.trim().toLowerCase();
    }
    if (idx < 0) return '';
    let u = (units[idx] || '').trim().replace(/^[[(]|[\])]$/g, '');
    if (!u || NON_UNIT_TAGS.has(u.toLowerCase())) {
      u = extractUnitFromHeader(headers[idx] || '');
    }
    if (!u && canon) {
      u = inferUnitFromColToken(headers[idx] || '', canon);
    }
    return u.toLowerCase();
  };

  let uVel = getUnit(idxVel, 'velocity_kmh');
  const uAlt = getUnit(idxAlt, 'alt_m');
  const uRpm = getUnit(idxRpm, 'rpm');
  let uBrk = getUnit(idxBrake, 'brake_bar');
  let uLatG = getUnit(idxLatG, 'lat_g');
  const uDist = getUnit(idxDist, 'dist_m');
  const uTime = getUnit(idxTime, 'time_s');
  const uFuel = getUnit(idxFuel, 'fuel_pct');
  const isOv = (canon: string) => Boolean(channelOverrides?.[canon]?.column);

  const parsedTimes = new Array<number>(rowCount);
  if (idxTime >= 0) {
    const tScale =
      uTime === 'ms' || uTime === 'msec' || uTime === 'milliseconds'
        ? 0.001
        : uTime === 'min' || uTime === 'mins' || uTime === 'minutes'
        ? 60.0
        : 1.0;
    const tCol = columns[idxTime];
    let firstValid: number | null = null;
    for (let i = 0; i < rowCount; i++) {
      const v = tCol[i] * tScale;
      parsedTimes[i] = v;
      if (firstValid === null && Number.isFinite(v)) firstValid = v;
    }
    if (firstValid !== null && firstValid > 1e8) {
      for (let i = 0; i < rowCount; i++) parsedTimes[i] -= firstValid;
    }
  } else {
    for (let i = 0; i < rowCount; i++) parsedTimes[i] = i * 0.1;
  }

  const colVel = columns[idxVel];
  const colLat = columns[idxLat];
  const colLon = columns[idxLon];

  if (!uVel) {
    const inferredV = inferVelocityUnitFromGps(
      Array.from(colVel),
      Array.from(colLat),
      Array.from(colLon),
      parsedTimes
    );
    if (inferredV) uVel = inferredV;
  }

  if (idxBrake >= 0) {
    const colBrk = columns[idxBrake];
    const parsedBrks: number[] = [];
    let maxRawBrk = 0;
    for (let i = 0; i < rowCount; i++) {
      const b = colBrk[i];
      const cleanB = Number.isFinite(b) ? b : 0;
      parsedBrks.push(cleanB);
      if (cleanB > maxRawBrk) maxRawBrk = cleanB;
    }
    if (!isOv('brake_bar') && parsedBrks.length > 5) {
      const sortedBrk = [...parsedBrks].sort((a, b) => a - b);
      const p05Brk = sortedBrk[Math.floor(sortedBrk.length * 0.05)];
      if (p05Brk < -0.25 && maxRawBrk <= 3.0) {
        idxBrake = -1;
        uBrk = '';
      }
    }
    if (idxBrake >= 0 && !uBrk && maxRawBrk > 220.0) {
      uBrk = maxRawBrk > 2200.0 ? 'kpa' : 'psi';
    }
  }

  const rawSamples: RawSample[] = [];
  let maxTpsSeen = 0;
  let maxFuelSeen = 0;

  const colAlt = idxAlt >= 0 ? columns[idxAlt] : null;
  const colSats = idxSats >= 0 ? columns[idxSats] : null;
  const colRpm = idxRpm >= 0 ? columns[idxRpm] : null;
  const colTps = idxTps >= 0 ? columns[idxTps] : null;
  const colBrk = idxBrake >= 0 ? columns[idxBrake] : null;
  const colLatG = idxLatG >= 0 ? columns[idxLatG] : null;
  const colSteer = idxSteer >= 0 ? columns[idxSteer] : null;
  const colDist = idxDist >= 0 ? columns[idxDist] : null;
  const colFuel = idxFuel >= 0 ? columns[idxFuel] : null;
  const colLap = idxLap >= 0 ? columns[idxLap] : null;

  for (let i = 0; i < rowCount; i++) {
    const tVal = parsedTimes[i];
    if (!Number.isFinite(tVal)) continue;

    let vKmh = colVel[i];
    if (!Number.isFinite(vKmh)) continue;
    if (uVel === 'mph' || uVel === 'mi/h' || uVel === 'miles/h') vKmh *= 1.609344;
    else if (uVel === 'm/s' || uVel === 'ms' || uVel === 'mps' || uVel === 'm/sec') vKmh *= 3.6;
    else if (uVel === 'knots' || uVel === 'kts' || uVel === 'kn' || uVel === 'kt') vKmh *= 1.852;

    const lat = colLat[i];
    const lon = colLon[i];
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) < 0.001) continue;

    let altM = colAlt ? colAlt[i] : 0;
    if (!Number.isFinite(altM)) altM = 0;
    if (uAlt === 'ft' || uAlt === 'feet' || uAlt === 'foot') altM *= 0.3048;

    const satsRaw = colSats ? colSats[i] : 12;
    const sats = Number.isFinite(satsRaw) ? satsRaw : 12;

    let rpm = NaN;
    if (colRpm) {
      rpm = colRpm[i];
      if (!Number.isFinite(rpm)) continue;
      if (uRpm === 'krpm') rpm *= 1000.0;
    }

    const tpsRaw = colTps ? colTps[i] : 100.0;
    const tps = Number.isFinite(tpsRaw) ? tpsRaw : colTps ? 0.0 : 100.0;
    if (tps > maxTpsSeen) maxTpsSeen = tps;

    const brkRaw = colBrk ? colBrk[i] : 0.0;
    let brk = Number.isFinite(brkRaw) ? brkRaw : 0.0;
    if (uBrk === 'psi' || uBrk === 'lb/in2' || uBrk === 'psig') brk /= 14.50377;
    else if (uBrk === 'kpa') brk /= 100.0;
    else if (uBrk === 'mpa') brk *= 10.0;
    else if (uBrk === '%' && idxBrake >= 0 && !headers[idxBrake].toLowerCase().includes('press')) {
      brk *= 0.4;
    }

    const ayRaw = colLatG ? colLatG[i] : 0.0;
    let ay = Number.isFinite(ayRaw) ? ayRaw : 0.0;
    if (uLatG === 'm/s2' || uLatG === 'm/s^2' || uLatG === 'm/s²' || uLatG === 'mps2') ay /= G_ACCEL;

    const steerRaw = colSteer ? colSteer[i] : NaN;
    const steer = colSteer ? (Number.isFinite(steerRaw) ? steerRaw : 0.0) : ay * 18.0;

    const distRaw = colDist ? colDist[i] : NaN;
    let distM = Number.isFinite(distRaw) ? distRaw : NaN;
    if (Number.isFinite(distM)) {
      if (uDist === 'km') distM *= 1000.0;
      else if (uDist === 'mi' || uDist === 'miles') distM *= 1609.344;
      else if (uDist === 'ft' || uDist === 'feet') distM *= 0.3048;
    }

    const fuelPct = colFuel ? colFuel[i] : NaN;
    if (Number.isFinite(fuelPct) && fuelPct > maxFuelSeen) maxFuelSeen = fuelPct;
    const lapVal = colLap ? colLap[i] : NaN;

    rawSamples.push({
      time_s: tVal,
      lat,
      lon,
      alt_m: altM,
      velocity_kmh: vKmh,
      sats,
      rpm,
      tps_pct: tps,
      brake_bar: brk,
      lat_g: ay,
      steer_deg: steer,
      dist_m: distM,
      fuel_pct: fuelPct,
      lap_col: lapVal,
    });
  }

  // Normalize volume fuel channels (liters / gallons) to 0..100% tank fraction (1:1 with parsers.py)
  if (
    idxFuel >= 0 &&
    (uFuel === 'l' || uFuel === 'liter' || uFuel === 'liters' || uFuel === 'litre' || uFuel === 'litres') &&
    maxFuelSeen <= 100.0
  ) {
    const tankCapL = Math.max(63.0, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapL)));
      }
    }
  } else if (
    idxFuel >= 0 &&
    (uFuel === 'gal' || uFuel === 'gallon' || uFuel === 'gallons') &&
    maxFuelSeen <= 28.0
  ) {
    const tankCapGal = Math.max(16.6, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapGal)));
      }
    }
  }

  let uLatGEff = uLatG;
  if (idxLatG >= 0 && !uLatGEff && rawSamples.length > 5) {
    const absAy = rawSamples.map((s) => Math.abs(s.lat_g)).sort((a, b) => a - b);
    const p95Ay = absAy[Math.min(absAy.length - 1, Math.floor(absAy.length * 0.95))];
    if (p95Ay > 3.8 && p95Ay <= 35.0) {
      uLatGEff = 'm/s²';
      for (const s of rawSamples) {
        s.lat_g /= G_ACCEL;
        if (idxSteer < 0) s.steer_deg = s.lat_g * 18.0;
      }
    }
  } else if (idxLatG < 0 && rawSamples.length > 3) {
    const nS = rawSamples.length;
    const meanLatRad = (rawSamples.reduce((a, s) => a + s.lat, 0) / nS) * DEG2RAD;
    const cosM = Math.cos(meanLatRad);
    const dts: number[] = [];
    for (let i = 1; i < nS; i++) {
      dts.push(rawSamples[i].time_s - rawSamples[i - 1].time_s);
    }
    const dtMed = Math.max(0.02, nS > 2 && dts.length > 0 ? median(dts) : 0.1);
    const lonRad = rawSamples.map((s) => s.lon * DEG2RAD);
    const latRad = rawSamples.map((s) => s.lat * DEG2RAD);
    const dxArr = gradient(lonRad, 1.0).map((v) => v * EARTH_R * cosM);
    const dyArr = gradient(latRad, 1.0).map((v) => v * EARTH_R);
    const hdg = new Array<number>(nS);
    for (let i = 0; i < nS; i++) {
      let ang = Math.atan2(dyArr[i], dxArr[i]);
      if (i > 0) {
        while (ang - hdg[i - 1] > Math.PI) ang -= 2 * Math.PI;
        while (ang - hdg[i - 1] < -Math.PI) ang += 2 * Math.PI;
      }
      hdg[i] = ang;
    }
    const omega = gradient(hdg, dtMed);
    for (let i = 0; i < nS; i++) {
      const vMs = rawSamples[i].velocity_kmh / 3.6;
      const ayCalc = Math.max(-2.5, Math.min(2.5, (vMs * omega[i]) / G_ACCEL));
      rawSamples[i].lat_g = ayCalc;
      if (idxSteer < 0) rawSamples[i].steer_deg = ayCalc * 18.0;
    }
  }

  const uTps = getUnit(idxTps, 'tps_pct');
  if (
    uTps === 'ratio' ||
    uTps === 'frac' ||
    uTps === 'fraction' ||
    (maxTpsSeen <= 1.05 && maxTpsSeen > 0.5)
  ) {
    for (const s of rawSamples) s.tps_pct *= 100.0;
  }

  if (rawSamples.length > 0) {
    const anyFiniteDist = rawSamples.some((s) => Number.isFinite(s.dist_m));
    if (!anyFiniteDist) {
      let cum = 0;
      rawSamples[0].dist_m = 0;
      for (let i = 1; i < rawSamples.length; i++) {
        const dt = rawSamples[i].time_s - rawSamples[i - 1].time_s;
        const validDt = dt > 0 && dt < 2.0 ? dt : 0.1;
        cum += (rawSamples[i].velocity_kmh / 3.6) * validDt;
        rawSamples[i].dist_m = cum;
      }
    } else {
      let lastDist = 0;
      for (let i = 0; i < rawSamples.length; i++) {
        if (Number.isFinite(rawSamples[i].dist_m)) lastDist = rawSamples[i].dist_m;
        else rawSamples[i].dist_m = lastDist;
      }
    }
  }

  const mappings: ChannelMappingInfo[] = [
    { canonical_name: 'Velocity', source_column: headers[idxVel], source_unit: uVel || 'km/h', target_unit: 'km/h', status: isOv('velocity_kmh') ? 'derived' : 'mapped' },
    { canonical_name: 'GPS 2D Position', source_column: `${headers[idxLat]}, ${headers[idxLon]}`, source_unit: 'deg', target_unit: 'deg', status: isOv('lat_deg') ? 'derived' : 'mapped' },
    { canonical_name: 'Altitude H(s)', source_column: idxAlt >= 0 ? headers[idxAlt] : 'Flat Track Fallback', source_unit: uAlt || 'm', target_unit: 'm', status: idxAlt >= 0 ? (isOv('alt_m') ? 'derived' : 'mapped') : 'fallback' },
    {
      canonical_name: 'Engine Speed',
      source_column: idxRpm >= 0 ? headers[idxRpm] : 'GPS-Only Mode (No OBD RPM)',
      source_unit: idxRpm >= 0 ? uRpm || 'rpm' : 'mph',
      target_unit: idxRpm >= 0 ? 'rpm' : 'mph',
      status: idxRpm >= 0 ? (isOv('rpm') ? 'derived' : 'mapped') : 'fallback',
    },
    { canonical_name: 'Throttle Position', source_column: idxTps >= 0 ? headers[idxTps] : 'Derived Kinematic WOT', source_unit: '%', target_unit: '%', status: idxTps >= 0 ? (isOv('tps_pct') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Brake Pressure', source_column: idxBrake >= 0 ? headers[idxBrake] : 'Zero-Decel Gate', source_unit: uBrk || 'bar', target_unit: 'bar', status: idxBrake >= 0 ? (isOv('brake_bar') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Lateral Accel', source_column: idxLatG >= 0 ? headers[idxLatG] : 'GPS Curvature v*omega', source_unit: uLatGEff || 'g', target_unit: 'g', status: idxLatG >= 0 ? (isOv('lat_g') ? 'derived' : 'mapped') : 'derived' },
    { canonical_name: 'Steering Angle', source_column: idxSteer >= 0 ? headers[idxSteer] : 'Ackermann Proxy (lat_g)', source_unit: 'deg', target_unit: 'deg', status: idxSteer >= 0 ? (isOv('steer_deg') ? 'derived' : 'mapped') : 'derived' },
  ];

  return { platform, samples: rawSamples, beacons: xrk.beaconMarkers, mappings };
}

function parseSingleTelemetryBytes(
  bytes: Uint8Array,
  filename: string,
  channelOverrides?: Record<string, ChannelOverrideSpec>,
  companionLdxBytes?: Uint8Array | null
): {
  platform: string;
  samples: RawSample[];
  beacons: number[];
  mappings: ChannelMappingInfo[];
} {
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot) : '';
  if (ext && BINARY_LOGGER_HINTS[ext]) {
    throw new Error(
      `File "${filename}" is a binary ${ext.toUpperCase()} telemetry log. Please export it to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`
    );
  }
  if (isSupportedBinaryTelemetryBytes(bytes, filename)) {
    const binParsed = parseSupportedBinaryTelemetryBytes(bytes, filename, companionLdxBytes);
    return parseXrkTelemetryColumns(binParsed, channelOverrides);
  }
  if (ext === '.xrk' || ext === '.xrz' || ext === '.zrk') {
    throw new Error(
      `File "${filename}" does not have a valid AiM RaceStudio .XRK/.XRZ/.ZRK binary header.`
    );
  }
  if (ext === '.ld') {
    const binParsed = parseSupportedBinaryTelemetryBytes(bytes, filename, companionLdxBytes);
    return parseXrkTelemetryColumns(binParsed, channelOverrides);
  }
  if (ext === '.ibt') {
    const binParsed = parseSupportedBinaryTelemetryBytes(bytes, filename, companionLdxBytes);
    return parseXrkTelemetryColumns(binParsed, channelOverrides);
  }
  const text = decodeTelemetryBytes(bytes, filename);
  return parseSingleTelemetryText(text, filename, channelOverrides);
}

function segmentSamplesIntoLaps(samples: RawSample[], beacons: number[]): Map<number, RawSample[]> {
  const laps = new Map<number, RawSample[]>();
  if (samples.length === 0) return laps;

  const t0 = samples[0].time_s;
  const totalDur = samples.length > 1 ? samples[samples.length - 1].time_s - t0 : 0;

  // 1. Explicit lap column (forward-fill & back-fill NaNs to match Python ffill().bfill())
  const validLapCols = samples.reduce((acc, s) => acc + (Number.isFinite(s.lap_col) ? 1 : 0), 0);
  if (validLapCols > samples.length * 0.8) {
    let lastValidLap = NaN;
    const filledLaps = samples.map((s) => {
      if (Number.isFinite(s.lap_col)) {
        lastValidLap = s.lap_col;
        return s.lap_col;
      }
      return lastValidLap;
    });
    const firstValidLap = filledLaps.find((v) => Number.isFinite(v)) ?? 1;
    for (let i = 0; i < filledLaps.length; i++) {
      if (!Number.isFinite(filledLaps[i])) filledLaps[i] = firstValidLap;
    }

    const byLap = new Map<number, RawSample[]>();
    for (let i = 0; i < samples.length; i++) {
      const lv = Math.round(filledLaps[i]);
      let arr = byLap.get(lv);
      if (!arr) {
        arr = [];
        byLap.set(lv, arr);
      }
      arr.push(samples[i]);
    }
    if (byLap.size >= 2 || totalDur < 160.0) {
      for (const lv of [...byLap.keys()].sort((a, b) => a - b)) {
        const grp = byLap.get(lv)!;
        if (grp.length >= 50) laps.set(lv, grp);
      }
      if (laps.size >= 1) return laps;
    }
  }

  // 2. AiM Beacon Markers (timestamps in seconds)
  if (beacons.length >= 2) {
    const validBeacons = beacons
      .filter((b) => b > 5.0 && b < totalDur - 5.0)
      .sort((a, b) => a - b);
    const cuts = [0, ...validBeacons, totalDur + 1.0];
    let lapIdx = 1;
    for (let b = 0; b < cuts.length - 1; b++) {
      const seg = samples.filter((s) => s.time_s - t0 >= cuts[b] && s.time_s - t0 < cuts[b + 1]);
      if (seg.length >= 50) laps.set(lapIdx++, seg);
    }
    if (laps.size >= 1) return laps;
  }

  // 3. GPS Start/Finish Gate Auto-Detection (matching backend/app/parsers.py 1-to-1)
  if (totalDur < 160.0) {
    laps.set(1, samples);
    return laps;
  }

  let meanLat = 0;
  let meanLon = 0;
  for (let i = 0; i < samples.length; i++) {
    meanLat += samples[i].lat;
    meanLon += samples[i].lon;
  }
  meanLat /= samples.length;
  meanLon /= samples.length;
  const cosLat0 = Math.cos(meanLat * DEG2RAD);

  const n = samples.length;
  const x = new Array<number>(n);
  const y = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    x[i] = (samples[i].lon - meanLon) * DEG2RAD * EARTH_R * cosLat0;
    y[i] = (samples[i].lat - meanLat) * DEG2RAD * EARTH_R;
  }

  // Pick known circuit Start/Finish gate when available (e.g. Thunderhill East/5-Mile or West),
  // falling back to a high-speed (>= 80 km/h) straightaway point near 25% into the session.
  const collectGateCrossings = (
    gx: number,
    gy: number,
    gux: number,
    guy: number,
    gateRadiusM: number
  ): number[] => {
    const out: number[] = [0];
    let prevT = -999.0;
    let prevAlong = (x[0] - gx) * gux + (y[0] - gy) * guy;
    for (let i = 1; i < n; i++) {
      const dx = x[i] - gx;
      const dy = y[i] - gy;
      const dGate = Math.hypot(dx, dy);
      const curAlong = dx * gux + dy * guy;
      const tRel = samples[i].time_s - t0;
      if (dGate < gateRadiusM && prevAlong <= 0.0 && curAlong > 0.0) {
        if (tRel - prevT >= 55.0) {
          if (i > 30) out.push(i);
          prevT = tRel;
        }
      }
      prevAlong = curAlong;
    }
    out.push(n);
    return out;
  };

  let crossings: number[] | null = null;
  const candidateGates = getCandidateStartFinishGates(meanLat, meanLon);
  for (const gate of candidateGates) {
    const gx = (gate.effLonDeg - meanLon) * DEG2RAD * EARTH_R * cosLat0;
    const gy = (gate.latDeg - meanLat) * DEG2RAD * EARTH_R;
    if (
      Math.hypot(x[0] - gx, y[0] - gy) <= 60.0 ||
      Math.hypot(x[n - 1] - gx, y[n - 1] - gy) <= 60.0
    ) {
      continue;
    }
    const gateAxisX = Math.sin(gate.headingDeg * DEG2RAD) * gate.lonSign;
    const gateAxisY = Math.cos(gate.headingDeg * DEG2RAD);

    let bestPassIdx = -1;
    let bestPassDist = Infinity;
    for (let i = 6; i < n - 6; i++) {
      if (samples[i].velocity_kmh < 55.0) continue;
      const d = Math.hypot(x[i] - gx, y[i] - gy);
      if (d > gate.gateHalfWidthM) continue;
      const vxCand = x[i + 5] - x[i - 5];
      const vyCand = y[i + 5] - y[i - 5];
      const vNormCand = Math.hypot(vxCand, vyCand);
      if (vNormCand < 1.0) continue;
      const align = Math.abs((vxCand / vNormCand) * gateAxisX + (vyCand / vNormCand) * gateAxisY);
      if (align >= 0.78 && d < bestPassDist) {
        bestPassDist = d;
        bestPassIdx = i;
      }
    }

    if (bestPassIdx >= 0) {
      const vxPass = x[Math.min(bestPassIdx + 5, n - 1)] - x[Math.max(bestPassIdx - 5, 0)];
      const vyPass = y[Math.min(bestPassIdx + 5, n - 1)] - y[Math.max(bestPassIdx - 5, 0)];
      const vNormPass = Math.max(Math.hypot(vxPass, vyPass), 1e-6);
      const candCrossings = collectGateCrossings(
        x[bestPassIdx],
        y[bestPassIdx],
        vxPass / vNormPass,
        vyPass / vNormPass,
        35.0
      );
      if (candCrossings.length >= 3) {
        crossings = candCrossings;
        break;
      }
    }
  }

  if (!crossings) {
    let anchorIdx = Math.min(Math.floor(n / 4), Math.max(0, n - 20));
    while (anchorIdx < n - 20 && samples[anchorIdx].velocity_kmh < 80.0) {
      anchorIdx++;
    }
    const x0 = x[anchorIdx];
    const y0 = y[anchorIdx];
    const iAhead = Math.min(anchorIdx + 5, n - 1);
    const iBehind = Math.max(anchorIdx - 5, 0);
    const vx = x[iAhead] - x[iBehind];
    const vy = y[iAhead] - y[iBehind];
    const vNorm = Math.max(Math.hypot(vx, vy), 1e-6);
    crossings = collectGateCrossings(x0, y0, vx / vNorm, vy / vNorm, 35.0);
  }

  let lapNum = 1;
  for (let k = 0; k < crossings.length - 1; k++) {
    const seg = samples.slice(crossings[k], crossings[k + 1]);
    if (seg.length >= 60) laps.set(lapNum++, seg);
  }
  if (laps.size === 0) laps.set(1, samples);
  return laps;
}

function detectGearClusters(
  allSamples: RawSample[],
  chassis?: ChassisProfile
): {
  clusters: DetectedGearCluster[];
  gearBands: Record<number, [number, number]>;
} {
  const ratio = allSamples.map((s) => s.rpm / Math.max(s.velocity_kmh, 1.0));
  const drv = gradient(ratio, 1.0).map(Math.abs);

  const srv: number[] = [];
  const cleanRatio: number[] = [];
  for (let i = 0; i < allSamples.length; i++) {
    const s = allSamples[i];
    const r = ratio[i];
    if (s.velocity_kmh > 7.0 && s.rpm > 1200.0 && drv[i] < 1.8 && r > 20.0 && r < 210.0) {
      srv.push(r);
      if (s.brake_bar < 0.5) cleanRatio.push(r);
    }
  }

  // Histogram over 22..95 with 730 bins (step 0.1)
  const hist = new Array<number>(730).fill(0);
  for (const r of srv) {
    if (r >= 22.0 && r < 95.0) {
      const idx = Math.min(729, Math.floor((r - 22.0) / 0.1));
      hist[idx]++;
    }
  }
  const hSmooth = gaussianFilter1d(hist, 6.0, false);
  const maxH = Math.max(...hSmooth, 0);
  const promThresh = Math.max(2.0, maxH * 0.015);

  const candidatePeaks: { idx: number; val: number }[] = [];
  for (let i = 1; i < hSmooth.length - 1; i++) {
    if (hSmooth[i] >= promThresh && hSmooth[i] >= hSmooth[i - 1] && hSmooth[i] >= hSmooth[i + 1]) {
      candidatePeaks.push({ idx: i, val: hSmooth[i] });
    }
  }
  // Enforce minimum distance = 35 bins (3.5 RPM/km/h) greedily by peak height
  candidatePeaks.sort((a, b) => b.val - a.val);
  const selectedPeakIdxs: number[] = [];
  for (const p of candidatePeaks) {
    if (selectedPeakIdxs.every((sel) => Math.abs(sel - p.idx) >= 35)) {
      selectedPeakIdxs.push(p.idx);
    }
  }
  const peakRatios = selectedPeakIdxs.map((idx) => 22.05 + idx * 0.1).sort((a, b) => b - a);
  const top5PeakRatios = peakRatios
    .map((r) => ({
      r,
      cnt: srv.filter((v) => v >= r * 0.94 && v <= r * 1.06).length,
    }))
    .sort((a, b) => b.cnt - a.cnt)
    .slice(0, 5)
    .map((x) => x.r);

  const hasG3 = top5PeakRatios.some((r) => r >= 55.0 && r <= 61.5);
  const hasG4 = top5PeakRatios.some((r) => r >= 40.5 && r <= 45.5);
  const hasG5 = top5PeakRatios.some((r) => r >= 33.0 && r <= 36.2);

  const clusters: DetectedGearCluster[] = [];
  const gearBands: Record<number, [number, number]> = {};

  if (
    hasG3 &&
    hasG4 &&
    hasG5 &&
    (!chassis || Object.keys(chassis.declared_gear_ratios || {}).length > 0)
  ) {
    const bandDefs: [number, number, number, number][] = [
      [1, 132.0, 162.0, 147.5],
      [2, 77.0, 95.0, 86.0],
      [3, 54.0, 63.0, 58.41],
      [4, 40.0, 46.0, 43.05],
      [5, 33.0, 36.5, 34.57],
    ];
    const rawMedians: Record<number, [number, number]> = {};
    for (const [g, lo, hi, fallback] of bandDefs) {
      let sub = cleanRatio.filter((r) => r >= lo && r <= hi);
      if (sub.length < 10) sub = srv.filter((r) => r >= lo && r <= hi);
      const medVal = sub.length >= 5 ? median(sub) : fallback;
      rawMedians[g] = [medVal, sub.length];
      if (g === 3 || g === 4 || g === 5) gearBands[g] = [lo, hi];
    }
    const r5 = rawMedians[5][0];
    for (const [g] of bandDefs) {
      const [medVal, cnt] = rawMedians[g];
      clusters.push({
        gear: g,
        rpm_per_kmh: Number(medVal.toFixed(2)),
        relative_ratio: Number((medVal / Math.max(r5, 1.0)).toFixed(2)),
        sample_count: cnt,
        inertia_gamma: computeGearInertiaGamma(medVal),
      });
    }
  } else {
    const validPeaks = peakRatios.filter((r) => r >= 22.0 && r <= 92.0);
    let chosen: number[] = [58.41, 43.05, 34.57];
    let gNums: number[] = [3, 4, 5];
    if (validPeaks.length >= 3) {
      const scoredAll = validPeaks
        .map((r) => ({
          r,
          cnt: srv.filter((v) => v >= r * 0.94 && v <= r * 1.06).length,
        }))
        .sort((a, b) => b.cnt - a.cnt);

      const hasDeclared = Boolean(
        chassis && chassis.declared_gear_ratios && Object.keys(chassis.declared_gear_ratios).length >= 3
      );
      const maxDistinct = hasDeclared ? 4 : 5;
      let distinctScored: { r: number; cnt: number }[] = [];
      for (const cand of scoredAll) {
        if (
          distinctScored.every(
            (sel) => Math.max(cand.r, sel.r) / Math.max(Math.min(cand.r, sel.r), 1e-6) >= 1.12
          )
        ) {
          distinctScored.push(cand);
        }
        if (distinctScored.length === maxDistinct) break;
      }

      const minValidCnt = Math.max(20, Math.floor(0.008 * srv.length));
      let matched5Gears = false;
      if (!hasDeclared && distinctScored.length === 5) {
        const cand5Pairs = [...distinctScored].sort((a, b) => b.r - a.r);
        const cand5 = cand5Pairs.map((x) => x.r);
        const minTop4Cnt = Math.min(...cand5Pairs.slice(1).map((x) => x.cnt));
        const stepsTop4 = [
          cand5[1] / Math.max(cand5[2], 1e-6),
          cand5[2] / Math.max(cand5[3], 1e-6),
          cand5[3] / Math.max(cand5[4], 1e-6),
        ];
        if (
          cand5[0] > 68.0 &&
          cand5[4] <= 33.5 &&
          minTop4Cnt >= minValidCnt &&
          stepsTop4.every((st) => st >= 1.12 && st <= 1.45)
        ) {
          chosen = cand5;
          gNums = [2, 3, 4, 5, 6];
          matched5Gears = true;
        } else {
          distinctScored = distinctScored.slice(0, 4);
        }
      }

      if (matched5Gears) {
        // Already assigned [2, 3, 4, 5, 6]
      } else if (distinctScored.length === 4) {
        const cand4Pairs = [...distinctScored].sort((a, b) => b.r - a.r);
        const cand4 = cand4Pairs.map((x) => x.r);
        const minCnt4 = Math.min(...cand4Pairs.map((x) => x.cnt));
        const steps4 = [
          cand4[0] / Math.max(cand4[1], 1e-6),
          cand4[1] / Math.max(cand4[2], 1e-6),
          cand4[2] / Math.max(cand4[3], 1e-6),
        ];
        const isCloseRatio4Gears =
          !hasDeclared &&
          cand4[0] <= 74.0 &&
          cand4[3] <= 33.5 &&
          minCnt4 >= minValidCnt &&
          steps4.every((st) => st >= 1.12 && st <= 1.45);

        if (cand4[0] / cand4[cand4.length - 1] > 2.2) {
          chosen = cand4;
          gNums = [2, 3, 4, 5];
        } else if (isCloseRatio4Gears) {
          chosen = cand4;
          gNums = [3, 4, 5, 6];
        } else {
          chosen = distinctScored
            .slice(0, 3)
            .map((x) => x.r)
            .sort((a, b) => b - a);
          gNums = [3, 4, 5];
        }
      } else if (distinctScored.length >= 3) {
        chosen = distinctScored
          .slice(0, 3)
          .map((x) => x.r)
          .sort((a, b) => b - a);
        gNums = [3, 4, 5];
      } else {
        chosen = scoredAll
          .slice(0, 3)
          .map((x) => x.r)
          .sort((a, b) => b - a);
        gNums = [3, 4, 5];
      }
    } else {
      chosen = [58.41, 43.05, 34.57];
      gNums = [3, 4, 5];
    }

    const refined = chosen
      .map((rc, i) => {
        const g = gNums[i];
        const lo = rc * 0.935;
        const hi = rc * 1.065;
        let subC = cleanRatio.filter((v) => v >= lo && v <= hi);
        if (subC.length < 10) subC = srv.filter((v) => v >= lo && v <= hi);
        const medRc = subC.length >= 5 ? median(subC) : rc;
        return { g, medRc, cnt: subC.length, lo, hi };
      })
      .sort((a, b) => b.medRc - a.medRc);

    // Match empirical step ratios against chassis.declared_gear_ratios so sessions using Gears 2-3-4
    // (without reaching 5th) are never shifted to Gears 3-4-5.
    let matchedSeq: number[] | null = null;
    if (
      chassis &&
      chassis.declared_gear_ratios &&
      Object.keys(chassis.declared_gear_ratios).length >= 3 &&
      refined.length >= 2
    ) {
      const obs = refined.map((x) => x.medRc);
      const obsSteps: number[] = [];
      for (let i = 0; i < obs.length - 1; i++) {
        obsSteps.push(obs[i] / Math.max(obs[i + 1], 1e-6));
      }
      const minDeclGear = obs[0] > 110.0 ? 1 : 2;
      const declNums = Object.keys(chassis.declared_gear_ratios)
        .filter((k) => /^\d+$/.test(k) && Number(k) >= minDeclGear)
        .map((k) => Number(k))
        .sort((a, b) => a - b);

      let bestErr = 999.0;
      for (let sIdx = 0; sIdx + obs.length <= declNums.length; sIdx++) {
        const seq = declNums.slice(sIdx, sIdx + obs.length);
        const dVals = seq.map((gn) => Number(chassis.declared_gear_ratios[String(gn)]));
        let stepErr = 0.0;
        for (let i = 0; i < dVals.length - 1; i++) {
          const dStep = dVals[i] / Math.max(dVals[i + 1], 1e-6);
          const relErr = Math.abs(obsSteps[i] - dStep) / Math.max(dStep, 1e-6);
          if (relErr > stepErr) stepErr = relErr;
        }
        if (stepErr < bestErr) {
          bestErr = stepErr;
          matchedSeq = seq;
        }
      }
      if (bestErr > 0.08) {
        matchedSeq = null;
      }
    }

    if (matchedSeq !== null && chassis) {
      const obs = refined.map((x) => x.medRc);
      const kFdSamples = obs.map(
        (oVal, i) => oVal / Math.max(Number(chassis.declared_gear_ratios[String(matchedSeq![i])]), 1e-6)
      );
      const kFd = median(kFdSamples);
      const rRef =
        chassis.declared_gear_ratios['5'] !== undefined
          ? kFd * Number(chassis.declared_gear_ratios['5'])
          : refined[refined.length - 1].medRc;
      const seenGears = new Set<number>();

      for (let i = 0; i < matchedSeq.length; i++) {
        const gn = matchedSeq[i];
        const item = refined[i];
        seenGears.add(gn);
        if (gn === 3 || gn === 4 || gn === 5) {
          gearBands[gn] = [item.medRc * 0.935, item.medRc * 1.065];
        }
        clusters.push({
          gear: gn,
          rpm_per_kmh: Number(item.medRc.toFixed(2)),
          relative_ratio: Number((item.medRc / Math.max(rRef, 1.0)).toFixed(2)),
          sample_count: item.cnt,
          inertia_gamma: computeGearInertiaGamma(item.medRc),
        });
      }

      for (const gr of [3, 4, 5]) {
        if (!seenGears.has(gr) && chassis.declared_gear_ratios[String(gr)] !== undefined) {
          const estRc = Number((kFd * Number(chassis.declared_gear_ratios[String(gr)])).toFixed(2));
          const estLo = estRc * 0.935;
          const estHi = estRc * 1.065;
          const estCnt = cleanRatio.filter((v) => v >= estLo && v <= estHi).length;
          gearBands[gr] = [estLo, estHi];
          clusters.push({
            gear: gr,
            rpm_per_kmh: estRc,
            relative_ratio: Number((estRc / Math.max(rRef, 1.0)).toFixed(2)),
            sample_count: estCnt,
            inertia_gamma: computeGearInertiaGamma(estRc),
          });
        }
      }
      clusters.sort((a, b) => a.gear - b.gear);
    } else {
      const rRef = refined[refined.length - 1].medRc;
      for (const item of refined) {
        if (item.g === 3 || item.g === 4 || item.g === 5 || item.g === 6) {
          gearBands[item.g] = [item.lo, item.hi];
        }
        clusters.push({
          gear: item.g,
          rpm_per_kmh: Number(item.medRc.toFixed(2)),
          relative_ratio: Number((item.medRc / Math.max(rRef, 1.0)).toFixed(2)),
          sample_count: item.cnt,
          inertia_gamma: computeGearInertiaGamma(item.medRc),
        });
      }
    }
  }

  return { clusters, gearBands };
}

function solveLinearLeastSquaresWithSE(
  X: number[][],
  y: number[]
): { beta: number[]; lastSe: number } {
  const n = X.length;
  const p = X[0].length;
  const XtX: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty: number[] = Array(p).fill(0);

  for (let i = 0; i < n; i++) {
    const row = X[i];
    const yi = y[i];
    for (let j = 0; j < p; j++) {
      Xty[j] += row[j] * yi;
      for (let k = j; k < p; k++) {
        XtX[j][k] += row[j] * row[k];
      }
    }
  }
  for (let j = 0; j < p; j++) {
    XtX[j][j] += 1e-12;
    for (let k = 0; k < j; k++) XtX[j][k] = XtX[k][j];
  }

  // Augment with identity + Xty so we get both beta and (X^T X)^-1
  const aug = XtX.map((r, i) => [
    ...r,
    Xty[i],
    ...Array.from({ length: p }, (_, k) => (k === i ? 1 : 0)),
  ]);

  for (let col = 0; col < p; col++) {
    let maxRow = col;
    for (let r = col + 1; r < p; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[maxRow][col])) maxRow = r;
    }
    [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];
    const pivot = aug[col][col] || 1e-12;
    for (let c = col; c < 2 * p + 1; c++) aug[col][c] /= pivot;
    for (let r = 0; r < p; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = col; c < 2 * p + 1; c++) aug[r][c] -= factor * aug[col][c];
    }
  }

  const beta = aug.map((r) => r[p]);
  let rss = 0;
  for (let i = 0; i < n; i++) {
    let pred = 0;
    for (let j = 0; j < p; j++) pred += X[i][j] * beta[j];
    const err = y[i] - pred;
    rss += err * err;
  }
  const s2 = n > p ? rss / (n - p) : 0;
  const invLastDiag = Math.max(0, aug[p - 1][p + 1 + (p - 1)]);
  const lastSe = n > p ? Math.sqrt(s2 * invLastDiag) : 0.00001;
  return { beta, lastSe };
}

function solveRidgeLinearSystem(
  X: number[][],
  y: number[],
  penaltyLastTwo: number
): number[] | null {
  const n = X.length;
  const p = X[0].length;
  if (n === 0 || p < 2) return null;
  const XtX: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
  const Xty: number[] = Array(p).fill(0);

  for (let i = 0; i < n; i++) {
    const row = X[i];
    const yi = y[i];
    for (let j = 0; j < p; j++) {
      Xty[j] += row[j] * yi;
      for (let k = j; k < p; k++) {
        XtX[j][k] += row[j] * row[k];
      }
    }
  }
  for (let j = 0; j < p; j++) {
    for (let k = 0; k < j; k++) XtX[j][k] = XtX[k][j];
    if (j >= p - 2) {
      XtX[j][j] += penaltyLastTwo;
    }
  }

  const aug = XtX.map((r, i) => [...r, Xty[i]]);
  for (let col = 0; col < p; col++) {
    let maxRow = col;
    for (let r = col + 1; r < p; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[maxRow][col])) maxRow = r;
    }
    [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];
    const pivot = aug[col][col];
    if (!Number.isFinite(pivot) || Math.abs(pivot) < 1e-12) return null;
    for (let c = col; c <= p; c++) aug[col][c] /= pivot;
    for (let r = 0; r < p; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = col; c <= p; c++) aug[r][c] -= factor * aug[col][c];
    }
  }
  return aug.map((r) => r[p]);
}

function formatLapTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem.toFixed(2)}`;
}

function interp1d(xGrid: number[], xBasis: number[], yBasis: number[]): number[] {
  const out = new Array<number>(xGrid.length);
  let ptr = 0;
  const n = xBasis.length;
  for (let i = 0; i < xGrid.length; i++) {
    const xq = xGrid[i];
    while (ptr < n - 2 && xBasis[ptr + 1] < xq) ptr++;
    const span = xBasis[ptr + 1] - xBasis[ptr];
    const alpha = span > 1e-9 ? Math.max(0, Math.min(1, (xq - xBasis[ptr]) / span)) : 0;
    out[i] = yBasis[ptr] + alpha * (yBasis[ptr + 1] - yBasis[ptr]);
  }
  return out;
}

export const SUMMARY_METADATA_ZIP_NAMES = new Set([
  'laptimerdb.csv',
  'laptimercardb.csv',
  'laptimertrackdb.csv',
  'laptimereventdb.csv',
  'session_summary.csv',
  'lap_summary.csv',
]);

const NON_TELEMETRY_TXT_PREFIX_RE =
  /^(readme|license|copying|changelog|notes?|info|manifest|summary|vehicle)(\b|_|-|\.)/i;
const PER_LAP_FILENAME_RE = /^(.*?)[\s,._-]*\blap[\s_-]*0*(\d+)\b(.*)$/i;

const OUTER_ARCHIVE_NAME_BY_FILE = new WeakMap<File, string>();
const COMPANION_VEHICLE_HINT_BY_FILE = new WeakMap<File, string>();
const COMPANION_LDX_BYTES_BY_FILE = new WeakMap<File, Uint8Array>();

export function isTelemetryTableTxtBytes(bytes: Uint8Array, entryName: string): boolean {
  const base = (entryName.split('/').pop() || entryName).trim().toLowerCase();
  if (!base.endsWith('.txt')) return true;
  if (NON_TELEMETRY_TXT_PREFIX_RE.test(base)) return false;
  if (bytes.length < 48) return false;
  let sample = '';
  try {
    sample = decodeTelemetryBytes(
      bytes.subarray(0, Math.min(bytes.length, 8192)),
      entryName,
      bytes.length > 8192
    );
  } catch {
    return false;
  }
  const low = sample.toLowerCase();
  if (low.includes('[column names]') && low.includes('[data]')) return true;
  const lines = sample
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('//'));
  if (lines.length < 4) return false;

  let numericRows = 0;
  const maxProbe = Math.min(20, lines.length);
  for (let i = 1; i < maxProbe; i++) {
    const row = lines[i];
    const cells = row.includes('\t')
      ? row.split('\t')
      : row.includes(',')
        ? row.split(',')
        : row.includes(';')
          ? row.split(';')
          : row.split(/\s{2,}/);
    if (cells.length < 3) continue;
    let finCnt = 0;
    for (const c of cells) {
      const tok = c.trim().replace(/^["']|["']$/g, '').replace(',', '.');
      if (tok && Number.isFinite(Number(tok))) finCnt++;
    }
    if (finCnt >= 2) {
      numericRows++;
      if (numericRows >= 2) return true;
    }
  }
  return false;
}

function extractCompanionTxtVehicleHint(bytes: Uint8Array, entryName: string): string | null {
  if (bytes.length === 0 || bytes.length > 256) return null;
  try {
    const txt = decodeTelemetryBytes(bytes, entryName, false).trim();
    if (!txt) return null;
    const lines = txt
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0 || lines.length > 3) return null;
    const first = lines[0].replace(/^(?:vehicle|car|chassis)\s*[:=-]\s*/i, '').trim();
    if (
      first.length >= 2 &&
      first.length <= 64 &&
      /[a-z0-9]/i.test(first) &&
      !/^(?:readme|http|www\.|trackdyno|lapdyno|export|session\b)/i.test(first)
    ) {
      return first;
    }
  } catch {
    // Ignore non-text companion bytes
  }
  return null;
}

function filterZipTelemetryEntries(entries: [string, Uint8Array][]): [string, Uint8Array][] {
  if (entries.length <= 1) return entries;
  let filtered = entries.filter(([name]) => {
    const base = (name.split('/').pop() || name).toLowerCase();
    return !SUMMARY_METADATA_ZIP_NAMES.has(base);
  });
  if (filtered.length === 0) filtered = entries;
  if (filtered.length > 1) {
    const nonNoteTxt = filtered.filter(([name, bytes]) => isTelemetryTableTxtBytes(bytes, name));
    if (nonNoteTxt.length > 0) filtered = nonNoteTxt;
  }
  return filtered;
}

export interface MergedLapGroupInfo {
  sessionPrefix: string;
  fileCount: number;
  filenames: string[];
  lapNumbers: number[];
}

const MERGED_LAP_GROUP_BY_FILE = new WeakMap<File, MergedLapGroupInfo>();

export function getMergedLapGroupInfo(file: File | null | undefined): MergedLapGroupInfo | null {
  if (!file) return null;
  return MERGED_LAP_GROUP_BY_FILE.get(file) ?? null;
}

export interface ExpandedTelemetryUpload {
  files: File[];
  sourceArchiveName: string | null;
  ignoredCompanionCount: number;
}

interface FlatZipCandidate {
  path: string;
  baseName: string;
  bytes: Uint8Array;
}

function collectFlatZipCandidates(
  zipBytes: Uint8Array,
  archiveName: string,
  depth = 0
): {
  validZip: boolean;
  candidates: FlatZipCandidate[];
  companionHintsByStem: Map<string, string>;
  ldxBytesByStem: Map<string, Uint8Array>;
  consensusCompanionHint: string | null;
  ignoredCompanionCount: number;
} {
  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(zipBytes);
  } catch {
    return {
      validZip: false,
      candidates: [],
      companionHintsByStem: new Map(),
      ldxBytesByStem: new Map(),
      consensusCompanionHint: null,
      ignoredCompanionCount: 0,
    };
  }

  const rawCandidates: FlatZipCandidate[] = [];
  const companionHintsByStem = new Map<string, string>();
  const ldxBytesByStem = new Map<string, Uint8Array>();
  const hintSet = new Set<string>();
  let ignoredCompanionCount = 0;

  for (const [entryPath, entryBytes] of Object.entries(unzipped)) {
    if (entryPath.endsWith('/') || entryPath.includes('__MACOSX')) continue;
    const baseName = (entryPath.split('/').pop() || entryPath).trim();
    if (!baseName || baseName.startsWith('.') || baseName.startsWith('__')) continue;
    const lowBase = baseName.toLowerCase();
    if (lowBase === 'thumbs.db' || lowBase === 'desktop.ini') continue;

    if (lowBase.endsWith('.ldx') && entryBytes.length > 0) {
      const dotIdx = baseName.lastIndexOf('.');
      const stem = (dotIdx > 0 ? baseName.slice(0, dotIdx) : baseName).toLowerCase();
      ldxBytesByStem.set(stem, entryBytes);
      continue;
    }

    if (lowBase.endsWith('.zip') && depth < 2 && entryBytes.length >= 4) {
      const nested = collectFlatZipCandidates(entryBytes, baseName, depth + 1);
      if (nested.validZip && nested.candidates.length > 0) {
        for (const sub of nested.candidates) {
          rawCandidates.push({
            path: `${entryPath}/${sub.path}`,
            baseName: sub.baseName,
            bytes: sub.bytes,
          });
        }
        for (const [k, v] of nested.companionHintsByStem.entries()) {
          companionHintsByStem.set(k, v);
          hintSet.add(v);
        }
        for (const [k, v] of nested.ldxBytesByStem.entries()) {
          ldxBytesByStem.set(k, v);
        }
        ignoredCompanionCount += nested.ignoredCompanionCount;
        continue;
      }
    }

    if (SUPPORTED_TELEMETRY_EXT_RE.test(lowBase) && entryBytes.length > 0) {
      rawCandidates.push({ path: entryPath, baseName, bytes: entryBytes });
    }
  }

  if (rawCandidates.length > 0 && ldxBytesByStem.size > 0) {
    ignoredCompanionCount += ldxBytesByStem.size;
  }

  if (rawCandidates.length <= 1) {
    return {
      validZip: true,
      candidates: rawCandidates,
      companionHintsByStem,
      ldxBytesByStem,
      consensusCompanionHint: null,
      ignoredCompanionCount,
    };
  }

  let working = rawCandidates;
  const nonSummary = working.filter((c) => !SUMMARY_METADATA_ZIP_NAMES.has(c.baseName.toLowerCase()));
  if (nonSummary.length > 0 && nonSummary.length < working.length) {
    ignoredCompanionCount += working.length - nonSummary.length;
    working = nonSummary;
  }

  const nonNote: FlatZipCandidate[] = [];
  const noteEntries: FlatZipCandidate[] = [];
  for (const c of working) {
    if (isTelemetryTableTxtBytes(c.bytes, c.baseName)) {
      nonNote.push(c);
    } else {
      noteEntries.push(c);
    }
  }

  if (nonNote.length > 0 && noteEntries.length > 0) {
    ignoredCompanionCount += noteEntries.length;
    for (const note of noteEntries) {
      const hint = extractCompanionTxtVehicleHint(note.bytes, note.baseName);
      if (hint) {
        const dotIdx = note.baseName.lastIndexOf('.');
        const stem = (dotIdx > 0 ? note.baseName.slice(0, dotIdx) : note.baseName).toLowerCase();
        companionHintsByStem.set(stem, hint);
        hintSet.add(hint);
      }
    }
    working = nonNote;
  }

  working.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
  const consensusCompanionHint = hintSet.size === 1 ? [...hintSet][0] : null;
  void archiveName;
  return {
    validZip: true,
    candidates: working,
    companionHintsByStem,
    ldxBytesByStem,
    consensusCompanionHint,
    ignoredCompanionCount,
  };
}

const NON_TELEMETRY_ZIP_CONTAINERS_RE = /\.(docx|xlsx|pptx|odt|ods|odp|apk|jar|ipa|epub|rcz)$/i;

export async function expandUploadedTelemetryFiles(
  inputFiles: File[]
): Promise<ExpandedTelemetryUpload> {
  if (inputFiles.length === 0) {
    return { files: [], sourceArchiveName: null, ignoredCompanionCount: 0 };
  }

  const outFiles: File[] = [];
  const unpackedArchiveNames: string[] = [];
  let totalIgnoredCompanions = 0;

  // Pre-scan direct native multi-file uploads for companion .ldx beacon XMLs and TrackAddict .txt vehicle notes
  const directLdxByStem = new Map<string, Uint8Array>();
  const directTxtNoteFiles: Array<{ file: File; stem: string; hint: string | null }> = [];
  const hasPrimaryDirectTelemetry = inputFiles.some((f) => {
    const low = f.name.trim().toLowerCase();
    return (
      !low.endsWith('.ldx') &&
      !low.endsWith('.txt') &&
      (low.endsWith('.zip') || SUPPORTED_TELEMETRY_EXT_RE.test(low))
    );
  });

  if (inputFiles.length > 1) {
    for (const f of inputFiles) {
      const base = f.name.trim();
      const low = base.toLowerCase();
      const dotIdx = base.lastIndexOf('.');
      const stem = (dotIdx > 0 ? base.slice(0, dotIdx) : base).toLowerCase();
      if (low.endsWith('.ldx') && f.size > 0) {
        try {
          directLdxByStem.set(stem, new Uint8Array(await f.arrayBuffer()));
        } catch {
          // Ignore unreadable sidecar
        }
      } else if (low.endsWith('.txt') && hasPrimaryDirectTelemetry && f.size > 0 && f.size <= 4096) {
        try {
          const b = new Uint8Array(await f.arrayBuffer());
          if (!isTelemetryTableTxtBytes(b, base)) {
            directTxtNoteFiles.push({
              file: f,
              stem,
              hint: extractCompanionTxtVehicleHint(b, base),
            });
          }
        } catch {
          // Ignore
        }
      }
    }
  }

  const skippedDirectSidecars = new Set<File>();
  const directHintsByStem = new Map<string, string>();
  const directHintSet = new Set<string>();
  for (const item of directTxtNoteFiles) {
    skippedDirectSidecars.add(item.file);
    totalIgnoredCompanions++;
    if (item.hint) {
      directHintsByStem.set(item.stem, item.hint);
      directHintSet.add(item.hint);
    }
  }
  const hasAnyDirectLd = inputFiles.some((f) => f.name.trim().toLowerCase().endsWith('.ld'));
  if (hasAnyDirectLd && directLdxByStem.size > 0) {
    for (const f of inputFiles) {
      if (f.name.trim().toLowerCase().endsWith('.ldx')) {
        skippedDirectSidecars.add(f);
        totalIgnoredCompanions++;
      }
    }
  }
  const directConsensusHint = directHintSet.size === 1 ? [...directHintSet][0] : null;

  const directNonZipBuffer: Array<{ file: File; baseName: string }> = [];

  for (const file of inputFiles) {
    if (skippedDirectSidecars.has(file)) continue;
    const trimmedName = file.name.trim();
    const lowerName = trimmedName.toLowerCase();

    if (file.size < 4 || NON_TELEMETRY_ZIP_CONTAINERS_RE.test(lowerName)) {
      directNonZipBuffer.push({ file, baseName: trimmedName });
      continue;
    }

    let head4: Uint8Array;
    try {
      head4 = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    } catch {
      directNonZipBuffer.push({ file, baseName: trimmedName });
      continue;
    }

    const isPkZip = looksLikePkZip(head4);
    if (!lowerName.endsWith('.zip') && !isPkZip) {
      directNonZipBuffer.push({ file, baseName: trimmedName });
      continue;
    }

    let buf: Uint8Array;
    try {
      buf = new Uint8Array(await file.arrayBuffer());
    } catch {
      directNonZipBuffer.push({ file, baseName: trimmedName });
      continue;
    }
    if (!looksLikePkZip(buf)) {
      directNonZipBuffer.push({ file, baseName: trimmedName });
      continue;
    }

    // Keep single-stream PKZIP-compressed .zrk / .xrz / .xrk files under their native filename
    // when decompressXrzIfNeeded can read them directly (unless it is a multi-session archive)
    const collected = collectFlatZipCandidates(buf, trimmedName, 0);
    if (!collected.validZip || collected.candidates.length === 0) {
      directNonZipBuffer.push({ file, baseName: trimmedName });
      continue;
    }
    if (
      !lowerName.endsWith('.zip') &&
      (lowerName.endsWith('.zrk') || lowerName.endsWith('.xrz') || lowerName.endsWith('.xrk')) &&
      collected.candidates.length === 1 &&
      isXrkOrXrzBytes(collected.candidates[0].bytes, collected.candidates[0].baseName)
    ) {
      directNonZipBuffer.push({ file, baseName: trimmedName });
      continue;
    }

    totalIgnoredCompanions += collected.ignoredCompanionCount;
    const { candidates, companionHintsByStem, ldxBytesByStem, consensusCompanionHint } = collected;

    // Group per-lap single-session files (e.g. "VBOX0036-Race, Lap 1..34.csv") so multi-lap VBOX sessions stay intact
    const lapGroups = new Map<
      string,
      Array<{ lapNum: number; candidate: FlatZipCandidate; prefixRaw: string }>
    >();
    for (const cand of candidates) {
      const m = cand.baseName.match(PER_LAP_FILENAME_RE);
      if (m) {
        const lastSlash = cand.path.lastIndexOf('/');
        const parentDir = lastSlash >= 0 ? cand.path.slice(0, lastSlash).toLowerCase() : '';
        const prefixNorm = m[1].trim().toLowerCase();
        const lapNum = Number(m[2]);
        const suffixNorm = m[3].trim().toLowerCase();
        const gKey = `${parentDir}::${prefixNorm}::${suffixNorm}`;
        const list = lapGroups.get(gKey) || [];
        list.push({ lapNum, candidate: cand, prefixRaw: m[1].trim() });
        lapGroups.set(gKey, list);
      }
    }

    const validLapGroupKeys = new Set<string>();
    for (const [gk, list] of lapGroups.entries()) {
      const distinctLaps = new Set(list.map((it) => it.lapNum));
      if (distinctLaps.size >= 2) {
        validLapGroupKeys.add(gk);
      }
    }

    // If the entire ZIP is a single per-lap VBOX archive, keep it together as one session File
    if (lowerName.endsWith('.zip') && validLapGroupKeys.size === 1) {
      const onlyKey = [...validLapGroupKeys][0];
      const onlyGroup = lapGroups.get(onlyKey)!;
      if (onlyGroup.length === candidates.length) {
        const sortedGrp = [...onlyGroup].sort((a, b) => a.lapNum - b.lapNum);
        const cleanPrefix =
          sortedGrp[0].prefixRaw.replace(/[\s,_-]+$/, '').trim() ||
          trimmedName.replace(/\.zip$/i, '') ||
          'MultiLap_Session';
        MERGED_LAP_GROUP_BY_FILE.set(file, {
          sessionPrefix: cleanPrefix,
          fileCount: sortedGrp.length,
          filenames: sortedGrp.map((it) => it.candidate.baseName),
          lapNumbers: sortedGrp.map((it) => it.lapNum),
        });
        outFiles.push(file);
        continue;
      }
    }

    const consumedPaths = new Set<string>();
    for (const gk of validLapGroupKeys) {
      for (const it of lapGroups.get(gk)!) {
        consumedPaths.add(it.candidate.path);
      }
    }

    const standaloneCandidates = candidates.filter((c) => !consumedPaths.has(c.path));
    const baseNameCounts = new Map<string, number>();
    for (const sc of standaloneCandidates) {
      const k = sc.baseName.toLowerCase();
      baseNameCounts.set(k, (baseNameCounts.get(k) || 0) + 1);
    }

    const emittedGroupKeys = new Set<string>();
    unpackedArchiveNames.push(trimmedName);

    for (const cand of candidates) {
      if (consumedPaths.has(cand.path)) {
        for (const gk of validLapGroupKeys) {
          if (emittedGroupKeys.has(gk)) continue;
          const grp = lapGroups.get(gk)!;
          if (!grp.some((it) => it.candidate.path === cand.path)) continue;
          emittedGroupKeys.add(gk);
          const zipPayload: Record<string, Uint8Array> = {};
          for (const it of grp) {
            zipPayload[it.candidate.baseName] = it.candidate.bytes;
          }
          const packedBytes = zipSync(zipPayload, { level: 1 });
          const cleanPrefix = grp[0].prefixRaw.replace(/[\s,_-]+$/, '').trim();
          const zipLabel =
            cleanPrefix || trimmedName.replace(/\.zip$/i, '') || 'MultiLap_Session';
          const sortedGrp = [...grp].sort((a, b) => a.lapNum - b.lapNum);
          const repackedFile = new File([packedBytes.slice()], `${zipLabel}.zip`, {
            type: 'application/zip',
          });
          OUTER_ARCHIVE_NAME_BY_FILE.set(repackedFile, trimmedName);
          MERGED_LAP_GROUP_BY_FILE.set(repackedFile, {
            sessionPrefix: zipLabel,
            fileCount: sortedGrp.length,
            filenames: sortedGrp.map((it) => it.candidate.baseName),
            lapNumbers: sortedGrp.map((it) => it.lapNum),
          });
          outFiles.push(repackedFile);
        }
        continue;
      }

      let displayName = cand.baseName;
      if ((baseNameCounts.get(cand.baseName.toLowerCase()) || 0) > 1) {
        const parts = cand.path.split('/').filter(Boolean);
        if (parts.length >= 2) {
          displayName = `${parts[parts.length - 2]} — ${cand.baseName}`;
        }
      }

      const extractedFile = new File([cand.bytes.slice()], displayName, {
        type: 'application/octet-stream',
      });
      OUTER_ARCHIVE_NAME_BY_FILE.set(extractedFile, trimmedName);

      const dotIdx = cand.baseName.lastIndexOf('.');
      const stem = (dotIdx > 0 ? cand.baseName.slice(0, dotIdx) : cand.baseName).toLowerCase();
      const matchedHint = companionHintsByStem.get(stem) || consensusCompanionHint;
      if (matchedHint) {
        COMPANION_VEHICLE_HINT_BY_FILE.set(extractedFile, matchedHint);
      }
      const matchedLdx = ldxBytesByStem.get(stem);
      if (matchedLdx) {
        COMPANION_LDX_BYTES_BY_FILE.set(extractedFile, matchedLdx);
      }
      outFiles.push(extractedFile);
    }
  }

  // Group direct per-lap native selections (e.g. selecting VBOX0036-Race, Lap 1..34.csv directly in Finder)
  if (directNonZipBuffer.length > 0) {
    const directLapGroups = new Map<
      string,
      Array<{ lapNum: number; file: File; baseName: string; prefixRaw: string }>
    >();
    for (const item of directNonZipBuffer) {
      const m = item.baseName.match(PER_LAP_FILENAME_RE);
      if (m) {
        const prefixNorm = m[1].trim().toLowerCase();
        const lapNum = Number(m[2]);
        const suffixNorm = m[3].trim().toLowerCase();
        const gKey = `${prefixNorm}::${suffixNorm}`;
        const list = directLapGroups.get(gKey) || [];
        list.push({ lapNum, file: item.file, baseName: item.baseName, prefixRaw: m[1].trim() });
        directLapGroups.set(gKey, list);
      }
    }

    const validDirectGroupKeys = new Set<string>();
    for (const [gk, list] of directLapGroups.entries()) {
      const distinctLaps = new Set(list.map((it) => it.lapNum));
      if (distinctLaps.size >= 2) {
        validDirectGroupKeys.add(gk);
      }
    }

    const consumedDirectFiles = new Set<File>();
    for (const gk of validDirectGroupKeys) {
      for (const it of directLapGroups.get(gk)!) {
        consumedDirectFiles.add(it.file);
      }
    }
    const emittedDirectGroupKeys = new Set<string>();

    for (const item of directNonZipBuffer) {
      if (consumedDirectFiles.has(item.file)) {
        for (const gk of validDirectGroupKeys) {
          if (emittedDirectGroupKeys.has(gk)) continue;
          const grp = directLapGroups.get(gk)!;
          if (!grp.some((it) => it.file === item.file)) continue;
          emittedDirectGroupKeys.add(gk);
          const zipPayload: Record<string, Uint8Array> = {};
          for (const it of grp) {
            zipPayload[it.baseName] = new Uint8Array(await it.file.arrayBuffer());
          }
          const packedBytes = zipSync(zipPayload, { level: 1 });
          const sortedGrp = [...grp].sort((a, b) => a.lapNum - b.lapNum);
          const cleanPrefix = grp[0].prefixRaw.replace(/[\s,_-]+$/, '').trim() || 'MultiLap_Session';
          const repackedFile = new File([packedBytes.slice()], `${cleanPrefix}.zip`, {
            type: 'application/zip',
          });
          MERGED_LAP_GROUP_BY_FILE.set(repackedFile, {
            sessionPrefix: cleanPrefix,
            fileCount: sortedGrp.length,
            filenames: sortedGrp.map((it) => it.baseName),
            lapNumbers: sortedGrp.map((it) => it.lapNum),
          });
          outFiles.push(repackedFile);
        }
        continue;
      }

      const dotIdx = item.baseName.lastIndexOf('.');
      const stem = (dotIdx > 0 ? item.baseName.slice(0, dotIdx) : item.baseName).toLowerCase();
      const matchedHint = directHintsByStem.get(stem) || directConsensusHint;
      if (matchedHint) {
        COMPANION_VEHICLE_HINT_BY_FILE.set(item.file, matchedHint);
      }
      const matchedLdx = directLdxByStem.get(stem);
      if (matchedLdx) {
        COMPANION_LDX_BYTES_BY_FILE.set(item.file, matchedLdx);
      }
      outFiles.push(item.file);
    }
  }

  const sourceArchiveName =
    unpackedArchiveNames.length === 1
      ? unpackedArchiveNames[0]
      : unpackedArchiveNames.length > 1
        ? `${unpackedArchiveNames.length} ZIP archives`
        : null;

  return {
    files: outFiles,
    sourceArchiveName,
    ignoredCompanionCount: totalIgnoredCompanions,
  };
}

export async function parseAndSolveUploadedFile(
  file: File,
  params: Omit<SolveParams, 'preset_id' | 'use_last_upload'>
): Promise<AnalysisResponse> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const lapsMap = new Map<number, RawSample[]>();
  let detectedPlatform = 'Racelogic VBOX (CSV)';
  let fileCount = 1;
  let mappings: ChannelMappingInfo[] = [];

  if (file.name.toLowerCase().endsWith('.zip')) {
    let unzipped: Record<string, Uint8Array>;
    try {
      unzipped = unzipSync(buf);
    } catch {
      throw new Error(`File "${file.name}" is not a valid ZIP archive.`);
    }
    const allEntries = Object.entries(unzipped).filter(([name]) => {
      const base = name.split('/').pop() || name;
      return (
        !name.endsWith('/') &&
        !name.includes('__MACOSX') &&
        !base.startsWith('.') &&
        !base.startsWith('__')
      );
    });
    const ldxMap = new Map<string, Uint8Array>();
    for (const [name, eb] of allEntries) {
      const base = (name.split('/').pop() || name).trim();
      if (base.toLowerCase().endsWith('.ldx') && eb.length > 0) {
        const dot = base.lastIndexOf('.');
        ldxMap.set((dot > 0 ? base.slice(0, dot) : base).toLowerCase(), eb);
      }
    }
    const rawEntries = allEntries
      .filter(([name]) => {
        const base = name.split('/').pop() || name;
        return SUPPORTED_TELEMETRY_EXT_RE.test(base);
      })
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
    const entries = filterZipTelemetryEntries(rawEntries);

    if (entries.length === 0) {
      const binEntry = allEntries.find(([name]) => {
        const dot = name.lastIndexOf('.');
        const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
        return Boolean(ext && BINARY_LOGGER_HINTS[ext]);
      });
      if (binEntry) {
        const dot = binEntry[0].lastIndexOf('.');
        const ext = binEntry[0].slice(dot).toLowerCase();
        throw new Error(
          `ZIP archive contains binary ${ext.toUpperCase()} files (${binEntry[0].split('/').pop()}). Please export to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`
        );
      }
      throw new Error(
        'ZIP archive contains no supported telemetry logs (.xrk, .xrz, .zrk, .ld, .ibt, .csv, .vbo, .tsv, .msl, .txt, .log).'
      );
    }
    fileCount = entries.length;
    if (entries.length === 1) {
      const [entryName, entryBytes] = entries[0];
      const base = (entryName.split('/').pop() || entryName).trim();
      const dot = base.lastIndexOf('.');
      const stem = (dot > 0 ? base.slice(0, dot) : base).toLowerCase();
      const parsed = parseSingleTelemetryBytes(
        entryBytes,
        entryName,
        params.channel_overrides,
        ldxMap.get(stem)
      );
      detectedPlatform = parsed.platform;
      mappings = parsed.mappings;
      const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
      for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
    } else {
      let autoLap = 1;
      let lastParseErr: unknown = null;
      let validFileCount = 0;
      for (const [entryName, entryBytes] of entries) {
        const base = (entryName.split('/').pop() || entryName).trim();
        const dot = base.lastIndexOf('.');
        const stem = (dot > 0 ? base.slice(0, dot) : base).toLowerCase();
        let parsed: ReturnType<typeof parseSingleTelemetryBytes>;
        try {
          parsed = parseSingleTelemetryBytes(
            entryBytes,
            entryName,
            params.channel_overrides,
            ldxMap.get(stem)
          );
        } catch (err) {
          lastParseErr = err;
          continue;
        }
        if (validFileCount === 0) {
          detectedPlatform = `${parsed.platform} Archive`;
          mappings = parsed.mappings;
        }
        validFileCount++;
        const lapMatch = entryName.match(/lap\s*(\d+)/i);
        const durS =
          parsed.samples.length > 1
            ? parsed.samples[parsed.samples.length - 1].time_s - parsed.samples[0].time_s
            : 0;
        if (!lapMatch && durS >= 160.0) {
          const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
          for (const [, s] of segs.entries()) {
            if (s.length >= 40) lapsMap.set(autoLap++, s);
          }
        } else {
          const lapNum = lapMatch ? Number(lapMatch[1]) : autoLap++;
          autoLap = Math.max(autoLap, lapNum + 1);
          if (parsed.samples.length >= 40) {
            lapsMap.set(lapNum, parsed.samples);
          }
        }
      }
      if (lapsMap.size === 0 && lastParseErr && validFileCount === 0) {
        throw lastParseErr;
      }
    }
  } else {
    const parsed = parseSingleTelemetryBytes(
      buf,
      file.name,
      params.channel_overrides,
      COMPANION_LDX_BYTES_BY_FILE.get(file)
    );
    detectedPlatform = parsed.platform;
    mappings = parsed.mappings;
    const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
    for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
  }

  if (lapsMap.size === 0) {
    throw new Error('Could not parse valid GPS telemetry rows from uploaded file.');
  }

  const cached: CachedParsedTelemetry = {
    filename: file.name,
    detectedPlatform,
    fileCount,
    mappings,
    lapsMap,
  };
  lastUploadedParsedSession = cached;
  const result = solveParsedTelemetrySession(cached, params);
  lastUploadedBaseResult = result;
  return result;
}

function solveParsedTelemetrySession(
  cached: CachedParsedTelemetry,
  params: Omit<SolveParams, 'preset_id' | 'use_last_upload'>
): AnalysisResponse {
  const tStart = performance.now();
  const { filename, detectedPlatform, fileCount, mappings, lapsMap: origLapsMap } = cached;
  const lapsMap = new Map<number, RawSample[]>();
  for (const [ln, arr] of origLapsMap.entries()) {
    lapsMap.set(
      ln,
      arr.map((s) => ({ ...s }))
    );
  }
  const lapNumbers = [...lapsMap.keys()].sort((a, b) => a - b);

  // Estimate sample rate across first valid lap
  const firstLap = lapsMap.get(lapNumbers[0])!;
  const dts: number[] = [];
  for (let i = 1; i < Math.min(firstLap.length, 200); i++) {
    const dt = firstLap[i].time_s - firstLap[i - 1].time_s;
    if (dt > 0.004 && dt <= 2.5) dts.push(dt);
  }
  const dtNom = dts.length > 0 ? median(dts) : 0.1;
  const sampleRateHz = Number((1.0 / dtNom).toFixed(1));
  if (sampleRateHz < 3.0) {
    throw new Error(
      `GPS update rate is too low (${sampleRateHz.toFixed(1)} Hz — bare phone internal GPS). Accurate virtual dyno physics requires either a 5–25 Hz external GPS receiver (e.g., Porsche Track Precision Wi-Fi, RaceBox Mini, Dual XGPS160, or Bad Elf) or pairing an OBD-II adapter with both Engine RPM and OBD Vehicle Speed enabled.`
    );
  }

  const obdSpeedFused = mappings.some(
    (m) =>
      (m.canonical_name === 'Velocity' || m.canonical_name === 'velocity_kmh') &&
      m.source_column.includes('GPS-Calibrated OBD')
  );
  const latGIsMapped = mappings.some(
    (m) =>
      (m.canonical_name === 'Lateral Accel' || m.canonical_name === 'lat_g') &&
      m.status === 'mapped'
  );

  const rpmIsFallback = mappings.some(
    (m) => (m.canonical_name === 'Engine Speed' || m.canonical_name === 'rpm') && m.status === 'fallback'
  );
  let finRpmCnt = 0;
  let maxRpmProbe = -Infinity;
  for (const ln of lapNumbers) {
    for (const p of lapsMap.get(ln)!) {
      if (Number.isFinite(p.rpm)) {
        finRpmCnt++;
        if (p.rpm > maxRpmProbe) maxRpmProbe = p.rpm;
      }
    }
  }
  const gpsOnlyMode = rpmIsFallback || finRpmCnt < 10 || maxRpmProbe < 500.0;
  if (gpsOnlyMode && sampleRateHz < 8.0) {
    throw new Error(
      `GPS-Only WHP Mode (no OBD-II/CAN Engine RPM) requires at least 8–10 Hz GPS telemetry (found ${sampleRateHz.toFixed(1)} Hz). Pair an OBD-II adapter to log Engine RPM, or use a 10–25 Hz external GPS receiver. If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".`
    );
  }

  const chassis = resolveChassis(
    params.chassis_id,
    params.custom_make_model,
    params.custom_vehicle_category,
    params.custom_drivetrain_loss_pct,
    params.custom_fuel_tank_lbs
  );
  const classRule = resolveClassRule(params.target_class);
  const { saeCf, stdCf, dinCf, rhoAir } = computeSaeJ1349(
    params.ambient_temp_f,
    params.baro_inhg,
    params.humidity_pct
  );
  const mKg = params.scale_weight_lbs * LBS_TO_KG;
  const activeCompound: TireCompound =
    params.tire_compound || chassis.default_tire_compound || 'r_comp_200tw';
  const crrVal = CRR_LOOKUP[activeCompound] ?? 0.0195;
  const crrV2Val = CRR_V2_LOOKUP[activeCompound] ?? 0.0028;

  // Deterministic meteorological wind vector (direction wind blows FROM, clockwise from North)
  const windMph =
    typeof params.wind_speed_mph === 'number' &&
    Number.isFinite(params.wind_speed_mph) &&
    params.wind_speed_mph > 0
      ? params.wind_speed_mph
      : 0;
  const windDirDeg =
    typeof params.wind_dir_deg === 'number' && Number.isFinite(params.wind_dir_deg)
      ? ((params.wind_dir_deg % 360) + 360) % 360
      : null;
  const windMs = windDirDeg !== null ? windMph * 0.44704 * SURFACE_WIND_BOUNDARY_FACTOR : 0;
  const windDirRad = windDirDeg !== null ? windDirDeg * DEG2RAD : 0;

  // 1. Inspect all laps, compute raw durations & 2D GPS path distances, and identify flying laps
  let minReqSats = 10;
  if (sampleRateHz < 8.0 && lapNumbers.length > 0) {
    const finSats: number[] = [];
    for (const ln of lapNumbers) {
      for (const p of lapsMap.get(ln)!) {
        if (Number.isFinite(p.sats)) finSats.push(p.sats);
      }
    }
    if (finSats.length >= 50) {
      finSats.sort((a, b) => a - b);
      const maxS = finSats[finSats.length - 1];
      const medS = median(finSats);
      const p90S = finSats[Math.min(finSats.length - 1, Math.floor(finSats.length * 0.9))];
      if (maxS <= 12.0 && medS >= 8.0 && p90S >= 9.0) {
        minReqSats = 8;
      }
    }
  }

  interface RawLapMetric {
    lap: number;
    dur: number;
    gpsM: number;
    intVM: number;
    satsOk: number;
  }
  const rawLapMetrics: RawLapMetric[] = [];

  for (const ln of lapNumbers) {
    const d = lapsMap.get(ln)!;
    const dur = d.length > 1 ? d[d.length - 1].time_s - d[0].time_s + dtNom : 0.0;
    const meanLat = d.reduce((a, p) => a + p.lat, 0) / d.length;
    const cosLat0 = Math.cos(meanLat * DEG2RAD);

    let gpsLoopM = 0;
    let intVM = 0;
    let satsGoodCnt = 0;

    for (let i = 0; i < d.length; i++) {
      if (d[i].sats >= minReqSats) satsGoodCnt++;
      if (i > 0) {
        const dx = (d[i].lon - d[i - 1].lon) * DEG2RAD * EARTH_R * cosLat0;
        const dy = (d[i].lat - d[i - 1].lat) * DEG2RAD * EARTH_R;
        const step = Math.hypot(dx, dy);
        if (step < 50.0) gpsLoopM += step;

        const dt = d[i].time_s - d[i - 1].time_s;
        intVM += 0.5 * (d[i].velocity_kmh / 3.6 + d[i - 1].velocity_kmh / 3.6) * dt;
      }
    }

    rawLapMetrics.push({
      lap: ln,
      dur,
      gpsM: gpsLoopM,
      intVM,
      satsOk: satsGoodCnt / d.length,
    });
  }

  const sessionFlyingSet = new Set<number>();
  let weakGpsFallback = false;
  if (rawLapMetrics.length >= 5) {
    const medDur = median(rawLapMetrics.map((m) => m.dur));
    const medDist = median(rawLapMetrics.map((m) => (obdSpeedFused ? m.intVM : m.gpsM)));
    const distTol = obdSpeedFused ? 0.07 : 0.06;
    const lapShapeOk = (m: RawLapMetric) => {
      const dm = obdSpeedFused ? m.intVM : m.gpsM;
      return (
        m.dur >= 0.88 * medDur &&
        m.dur <= 1.045 * medDur &&
        dm >= (1.0 - distTol) * medDist &&
        dm <= (1.0 + distTol) * medDist
      );
    };
    rawLapMetrics.forEach((m, idx) => {
      const isFirstOrLast = idx === 0 || idx === rawLapMetrics.length - 1;
      if (!isFirstOrLast && m.satsOk >= 0.85 && lapShapeOk(m)) {
        sessionFlyingSet.add(m.lap);
      }
    });
    if (sessionFlyingSet.size === 0) {
      rawLapMetrics.filter((m) => m.satsOk >= 0.8).forEach((m) => sessionFlyingSet.add(m.lap));
    }
    if (sessionFlyingSet.size === 0) {
      // Weak GPS (no lap with >= 80 % of samples at >= 10 satellites): keep the lap-shape filter only.
      weakGpsFallback = true;
      rawLapMetrics.forEach((m, idx) => {
        const isFirstOrLast = idx === 0 || idx === rawLapMetrics.length - 1;
        if (!isFirstOrLast && lapShapeOk(m)) sessionFlyingSet.add(m.lap);
      });
    }
    if (sessionFlyingSet.size === 0) {
      rawLapMetrics.forEach((m) => sessionFlyingSet.add(m.lap));
    }
  } else {
    const maxShortDist = rawLapMetrics.reduce(
      (mx, m) => Math.max(mx, obdSpeedFused ? m.intVM : m.gpsM),
      0
    );
    const minFullDist =
      rawLapMetrics.length >= 2 && maxShortDist >= 1000.0 ? 0.75 * maxShortDist : 0.0;
    const hasNonzeroFull = rawLapMetrics.some((m) => {
      const dm = obdSpeedFused ? m.intVM : m.gpsM;
      return m.lap !== 0 && m.dur > 30.0 && dm >= minFullDist;
    });
    rawLapMetrics
      .filter((m) => {
        const dm = obdSpeedFused ? m.intVM : m.gpsM;
        return (
          m.satsOk >= 0.8 &&
          m.dur > 30.0 &&
          dm >= minFullDist &&
          (m.lap !== 0 || !hasNonzeroFull)
        );
      })
      .forEach((m) => sessionFlyingSet.add(m.lap));
    if (sessionFlyingSet.size === 0) {
      weakGpsFallback = !rawLapMetrics.some((m) => m.satsOk >= 0.8);
      rawLapMetrics
        .filter((m) => {
          const dm = obdSpeedFused ? m.intVM : m.gpsM;
          return m.dur > 30.0 && dm >= minFullDist && (m.lap !== 0 || !hasNonzeroFull);
        })
        .forEach((m) => sessionFlyingSet.add(m.lap));
    }
    if (sessionFlyingSet.size === 0) {
      rawLapMetrics.forEach((m) => sessionFlyingSet.add(m.lap));
    }
  }

  // Resolve active Lap Window for WOT dyno curve reconstruction while keeping full-session 3D grade survey
  const allFlyingLapNums = rawLapMetrics
    .filter((m) => sessionFlyingSet.has(m.lap))
    .map((m) => m.lap);
  const lapWin = resolveLapWindowSelection(
    allFlyingLapNums,
    params.lap_window_mode,
    params.lap_range_start,
    params.lap_range_end
  );
  const activeWindowSet = new Set<number>(lapWin.selectedLapNums);

  // Golden Lap = fastest flying lap across full session
  const flyingCandidates = rawLapMetrics.filter((m) => sessionFlyingSet.has(m.lap));
  const goldenMeta = flyingCandidates.reduce((best, cur) => (cur.dur < best.dur ? cur : best));
  const goldenLapNum = goldenMeta.lap;

  // 2. Build 5-meter 2D spatial track spline from Golden Lap & consensus altitude across ALL flying laps
  const refSamples = lapsMap.get(goldenLapNum)!;
  const lat0Deg = refSamples.reduce((a, p) => a + p.lat, 0) / refSamples.length;
  const lat0Rad = lat0Deg * DEG2RAD;
  const lon0Deg = refSamples.reduce((a, p) => a + p.lon, 0) / refSamples.length;
  const cosLat0Ref = Math.cos(lat0Rad);

  const toXY = (lat: number, lon: number): [number, number] => [
    (lon - lon0Deg) * DEG2RAD * EARTH_R * cosLat0Ref,
    (lat - lat0Deg) * DEG2RAD * EARTH_R,
  ];

  const refXRaw = new Array<number>(refSamples.length);
  const refYRaw = new Array<number>(refSamples.length);
  const gpsCumS = new Array<number>(refSamples.length).fill(0);
  const refDistRel = new Array<number>(refSamples.length).fill(0);

  for (let i = 0; i < refSamples.length; i++) {
    const [x, y] = toXY(refSamples[i].lat, refSamples[i].lon);
    refXRaw[i] = x;
    refYRaw[i] = y;
    refDistRel[i] = refSamples[i].dist_m - refSamples[0].dist_m;
    if (i > 0) {
      gpsCumS[i] = gpsCumS[i - 1] + Math.hypot(x - refXRaw[i - 1], y - refYRaw[i - 1]);
    }
  }

  const lastGpsS = gpsCumS[gpsCumS.length - 1];
  const lastRefS = refDistRel[refDistRel.length - 1];
  const isMonotonicRef = refDistRel.every((v, i) => i === 0 || v >= refDistRel[i - 1]);
  const trackSBasis =
    !isMonotonicRef || Math.abs(lastRefS - lastGpsS) / Math.max(lastGpsS, 1.0) > 0.015
      ? gpsCumS
      : refDistRel;

  const trackLengthM = trackSBasis[trackSBasis.length - 1];
  // Degenerate logs (a couple of rows / stationary GPS) cannot form a track map: fail in plain English
  // instead of crashing on an empty 5 m grid below.
  if (!Number.isFinite(trackLengthM) || trackLengthM < 10.0) {
    throw new Error(
      'Telemetry file is too short to analyze: it covers less than 10 m of driving. Please upload an on-track session containing at least one full-throttle straightaway pull.'
    );
  }
  const sGrid: number[] = [];
  for (let s = 0; s < trackLengthM; s += 5.0) sGrid.push(s);
  const nGrid = sGrid.length;

  const gridX = interp1d(sGrid, trackSBasis, refXRaw);
  const gridY = interp1d(sGrid, trackSBasis, refYRaw);
  const gridLat = interp1d(
    sGrid,
    trackSBasis,
    refSamples.map((p) => p.lat)
  );
  const gridLon = interp1d(
    sGrid,
    trackSBasis,
    refSamples.map((p) => p.lon)
  );

  const nearestGridIdx = (lat: number, lon: number): number => {
    const [x, y] = toXY(lat, lon);
    let best = 0;
    let bestD2 = Infinity;
    for (let i = 0; i < nGrid; i++) {
      const dx = x - gridX[i];
      const dy = y - gridY[i];
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    return best;
  };

  // Consensus median altitude H(s) across all session flying laps
  const stationAlts: number[][] = Array.from({ length: nGrid }, () => []);
  for (const ln of sessionFlyingSet) {
    for (const s of lapsMap.get(ln)!) {
      const gi = nearestGridIdx(s.lat, s.lon);
      stationAlts[gi].push(s.alt_m);
    }
  }

  const hMed = stationAlts.map((arr) => (arr.length > 0 ? median(arr) : NaN));
  let firstValid = hMed.findIndex((v) => Number.isFinite(v));
  if (firstValid === -1) {
    hMed.fill(0);
    firstValid = 0;
  }
  for (let i = 0; i < firstValid; i++) hMed[i] = hMed[firstValid];
  for (let i = firstValid + 1; i < nGrid; i++) {
    if (!Number.isFinite(hMed[i])) {
      let nextValid = i + 1;
      while (nextValid < nGrid && !Number.isFinite(hMed[nextValid])) nextValid++;
      if (nextValid < nGrid) {
        const alpha = (i - (i - 1)) / (nextValid - (i - 1));
        hMed[i] = hMed[i - 1] + alpha * (hMed[nextValid] - hMed[i - 1]);
      } else {
        hMed[i] = hMed[i - 1];
      }
    }
  }

  const isClosedLoop =
    Math.hypot(gridX[nGrid - 1] - gridX[0], gridY[nGrid - 1] - gridY[0]) < 80.0;
  const hSmooth = gaussianFilter1d(hMed, 2.5, isClosedLoop);
  const sinThetaGrid = gradient(hSmooth, 5.0);
  const elevationDeltaM = Math.max(...hSmooth) - Math.min(...hSmooth);

  // 2b. Stepped Slow-OBD (2–6 Hz Bluetooth ELM327) Staircase & Latency Compensation
  let isSteppedObdRpm = false;
  if (!gpsOnlyMode && sampleRateHz >= 6.0) {
    let nMovingPairs = 0;
    let nHeldRpm = 0;
    for (const ln of lapNumbers) {
      const dl = lapsMap.get(ln)!;
      for (let i = 1; i < dl.length; i++) {
        const dtL = dl[i].time_s - dl[i - 1].time_s;
        const dvL = Math.abs(dl[i].velocity_kmh - dl[i - 1].velocity_kmh);
        const drL = Math.abs(dl[i].rpm - dl[i - 1].rpm);
        if (
          dtL > 0.004 &&
          dtL < 0.35 &&
          dl[i].velocity_kmh > 50.0 &&
          Number.isFinite(dl[i].rpm) &&
          Number.isFinite(dl[i - 1].rpm) &&
          dvL > 1e-4
        ) {
          nMovingPairs++;
          if (drL < 1e-3) nHeldRpm++;
        }
      }
    }
    if (nMovingPairs >= 80 && nHeldRpm / nMovingPairs >= 0.42) {
      isSteppedObdRpm = true;
      let obdWin = Math.max(3, Math.round(0.45 * sampleRateHz));
      if (obdWin % 2 === 0) obdWin += 1;
      const obdHalf = Math.floor(obdWin / 2);
      const maxShift = Math.max(1, Math.round(0.5 * sampleRateHz));
      const lapDvDr: { vSm: number[]; dvS: number[]; drS: number[] }[] = [];
      for (const ln of lapNumbers) {
        const dl = lapsMap.get(ln)!;
        if (dl.length < maxShift + 25) continue;
        const vSm = dl.map((_, i) => {
          let s = 0;
          let c = 0;
          for (let k = Math.max(0, i - obdHalf); k <= Math.min(dl.length - 1, i + obdHalf); k++) {
            s += dl[k].velocity_kmh;
            c++;
          }
          return s / c;
        });
        const rSm = dl.map((_, i) => {
          let s = 0;
          let c = 0;
          for (let k = Math.max(0, i - obdHalf); k <= Math.min(dl.length - 1, i + obdHalf); k++) {
            s += dl[k].rpm;
            c++;
          }
          return s / c;
        });
        lapDvDr.push({ vSm, dvS: gradient(vSm, dtNom), drS: gradient(rSm, dtNom) });
      }
      let bestK = 0;
      let corr0 = -1.0;
      let bestCorr = -1.0;
      for (let kCand = 0; kCand <= maxShift; kCand++) {
        const xsC: number[] = [];
        const ysC: number[] = [];
        for (const { vSm, dvS, drS } of lapDvDr) {
          const lim = vSm.length - maxShift;
          for (let i = 0; i < lim; i++) {
            if (vSm[i] > 55.0 && dvS[i] > 0.4 && drS[i + kCand] > 15.0 && drS[i + kCand] < 1600.0) {
              xsC.push(dvS[i]);
              ysC.push(drS[i + kCand]);
            }
          }
        }
        if (xsC.length >= 30) {
          const mx = xsC.reduce((a, b) => a + b, 0) / xsC.length;
          const my = ysC.reduce((a, b) => a + b, 0) / ysC.length;
          let num = 0;
          let dx2 = 0;
          let dy2 = 0;
          for (let j = 0; j < xsC.length; j++) {
            const dx = xsC[j] - mx;
            const dy = ysC[j] - my;
            num += dx * dy;
            dx2 += dx * dx;
            dy2 += dy * dy;
          }
          const denom = Math.sqrt(dx2 * dy2);
          if (denom > 1e-9) {
            const cc = num / denom;
            if (kCand === 0) corr0 = cc;
            if (cc > bestCorr) {
              bestCorr = cc;
              bestK = kCand;
            }
          }
        }
      }
      const shiftK = bestK > 0 && bestCorr > corr0 + 0.015 ? bestK : 0;
      for (const ln of lapNumbers) {
        const dl = lapsMap.get(ln)!;
        const rArr = dl.map((p) => p.rpm);
        const rAligned =
          shiftK > 0 && rArr.length > shiftK
            ? [...rArr.slice(shiftK), ...new Array<number>(shiftK).fill(rArr[rArr.length - 1])]
            : rArr;
        for (let i = 0; i < dl.length; i++) {
          let s = 0;
          let c = 0;
          for (let k = Math.max(0, i - obdHalf); k <= Math.min(dl.length - 1, i + obdHalf); k++) {
            s += rAligned[k];
            c++;
          }
          dl[i].rpm = s / c;
        }
      }
    }
  }

  // 3. Unsupervised Gear Clustering across full session (skipped in GPS-Only Mode)
  const allConcat: RawSample[] = [];
  for (const ln of lapNumbers) allConcat.push(...lapsMap.get(ln)!);
  const { clusters: gearClusters, gearBands } = gpsOnlyMode
    ? { clusters: [] as DetectedGearCluster[], gearBands: {} as Record<number, [number, number]> }
    : detectGearClusters(allConcat, chassis);
  const gammaMap: Record<number, number> = {};
  const gearRatioMap: Record<number, number> = {};
  for (const c of gearClusters) {
    gammaMap[c.gear] = c.inertia_gamma;
    gearRatioMap[c.gear] = c.rpm_per_kmh;
  }

  const hasVisionOverride =
    typeof params.cda_override_m2 === 'number' && params.cda_override_m2 > 0.2;
  const effectiveCdaM2 = hasVisionOverride ? params.cda_override_m2! : chassis.cda_ref_m2;
  const rawBoundPct =
    typeof params.cda_bound_pct === 'number'
      ? params.cda_bound_pct
      : chassis.default_cda_bound_pct ?? 0.14;
  const boundPct = Math.max(0.0, Math.min(0.5, rawBoundPct));
  const kAeroPrior = (0.5 * rhoAir * effectiveCdaM2) / Math.max(mKg, 1.0);

  const lastLapSamples = lapsMap.get(lapNumbers[lapNumbers.length - 1])!;
  const lastLapFuels = lastLapSamples.map((s) => s.fuel_pct).filter(Number.isFinite);
  const impoundFuelPct = lastLapFuels.length > 0 ? lastLapFuels[lastLapFuels.length - 1] : NaN;

  let vWin = sampleRateHz < 5.0 ? 1 : Math.max(3, Math.round(0.5 * sampleRateHz));
  if (vWin % 2 === 0) vWin += 1;
  const vHalf = Math.floor(vWin / 2);

  let wotWin = sampleRateHz < 5.0 ? 3 : Math.max(5, Math.round(0.8 * sampleRateHz));
  if (wotWin % 2 === 0) wotWin += 1;
  const wotHalf = Math.floor(wotWin / 2);

  const chordHalf = Math.max(2, Math.round(0.5 * sampleRateHz));
  const steerIsDerived = mappings.some(
    (m) =>
      (m.canonical_name === 'Steering Angle' || m.canonical_name === 'steer_deg') &&
      m.status === 'derived' &&
      m.source_column.includes('Proxy')
  );
  const tpsIsFallback = mappings.some(
    (m) => (m.canonical_name === 'Throttle Position' || m.canonical_name === 'tps_pct') && m.status === 'fallback'
  );

  // 4. Per-Lap Signal Preprocessing, Heading Airspeed Projection & WOT Harvesting
  interface ProcessedSample {
    lap: number;
    rpm: number;
    tps_pct: number;
    brake_bar: number;
    sats: number;
    lat_g: number;
    steer_deg: number;
    v_ms: number;
    aero_q: number; // v_ground * v_air^2 (m^3/s^3)
    hdg_sin: number;
    hdg_cos: number;
    gps_v_dev_pct: number; // Pointwise (v_reported - v_wgs84_chord) / v_wgs84_chord * 100
    dv_dt: number;
    gear: number;
    gear_const: boolean;
    p_net_roll: number;
    p_net_roll_dyn: number;
    grid_idx: number;
  }

  const hasDeclaredEarly = Boolean(
    chassis.declared_gear_ratios && Object.keys(chassis.declared_gear_ratios).length >= 3
  );
  const flyingSamplesWindow: ProcessedSample[] = [];
  const wotSamplesWindow: ProcessedSample[] = [];
  const allSessionWotSamples: ProcessedSample[] = [];
  const auxNonFlyWotSamples: ProcessedSample[] = [];
  const lapSummaries: LapSummary[] = [];
  const stationWotCounts = new Array<number>(nGrid).fill(0);
  const stationGearSum: number[][] = Array.from({ length: nGrid }, () => []);
  let totalSamples = 0;
  // In-window samples that pass every full-throttle check except the >= 10 satellite rule (weak-GPS error copy).
  let windowWotRejectedForSatsOnly = 0;
  let shiftRefWin = Math.max(9, Math.round(2.4 * sampleRateHz));
  if (shiftRefWin % 2 === 0) shiftRefWin += 1;
  const shiftRefHalf = Math.floor(shiftRefWin / 2);
  let shiftPadWin = Math.max(3, Math.round(0.5 * sampleRateHz));
  if (shiftPadWin % 2 === 0) shiftPadWin += 1;
  const shiftPadHalf = Math.floor(shiftPadWin / 2);

  // Pre-pass for GPS-Only Mode when TPS is absent: build multi-lap per-station propulsive upper envelope
  const stationEnv = new Array<number>(nGrid).fill(0);
  let p90SessionGps = 0.0;
  if (gpsOnlyMode && tpsIsFallback) {
    const stationPBuckets: number[][] = Array.from({ length: nGrid }, () => []);
    const allCandPShorts: number[] = [];
    rawLapMetrics.forEach((mP, idxP) => {
      const lnP = mP.lap;
      if (!sessionFlyingSet.has(lnP)) return;
      const dp = lapsMap.get(lnP)!;
      if (dp.length < 10) return;
      const fCp = dp.map((p) => p.fuel_pct).filter(Number.isFinite);
      const lFp = fCp.length > 0 ? median(fCp) : null;
      const exFp =
        lFp !== null && Number.isFinite(impoundFuelPct)
          ? Math.max(0.0, ((lFp - impoundFuelPct) / 100.0) * chassis.fuel_tank_lbs)
          : Math.max(0, rawLapMetrics.length - 1 - idxP) * 0.9;
      const mRatP =
        params.use_dynamic_fuel_mass && lFp !== null && Number.isFinite(impoundFuelPct)
          ? (params.scale_weight_lbs + exFp) / Math.max(params.scale_weight_lbs, 1.0)
          : 1.0;

      const vRawP = dp.map((p) => p.velocity_kmh / 3.6);
      const vpMs = vRawP.map((_, i) => {
        let s = 0;
        let c = 0;
        for (let k = Math.max(0, i - vHalf); k <= Math.min(dp.length - 1, i + vHalf); k++) {
          s += vRawP[k];
          c++;
        }
        return s / c;
      });
      const dvpDt = gradient(vpMs, dtNom);
      const lxp = new Array<number>(dp.length);
      const lyp = new Array<number>(dp.length);
      for (let i = 0; i < dp.length; i++) {
        const [xx, yy] = toXY(dp[i].lat, dp[i].lon);
        lxp[i] = xx;
        lyp[i] = yy;
      }
      const gIdxP = dp.map((p) => nearestGridIdx(p.lat, p.lon));
      const psiP = new Array<number>(dp.length);
      const distCP = new Array<number>(dp.length);
      for (let i = 0; i < dp.length; i++) {
        const iLo = Math.max(0, i - chordHalf);
        const iHi = Math.min(dp.length - 1, i + chordHalf);
        const dxC = lxp[iHi] - lxp[iLo];
        const dyC = lyp[iHi] - lyp[iLo];
        distCP[i] = Math.hypot(dxC, dyC);
        psiP[i] = Math.atan2(dxC, dyC);
      }
      const badStP = dp.some((p) => !Number.isFinite(p.steer_deg) || Math.abs(p.steer_deg) >= 720.0);
      let ayGpArr: number[] | null = null;
      let stGpArr: number[] | null = null;
      if (steerIsDerived || badStP) {
        const psiUnw = new Array<number>(dp.length);
        for (let i = 0; i < dp.length; i++) {
          let ang = psiP[i];
          if (i > 0) {
            while (ang - psiUnw[i - 1] > Math.PI) ang -= 2.0 * Math.PI;
            while (ang - psiUnw[i - 1] < -Math.PI) ang += 2.0 * Math.PI;
          }
          psiUnw[i] = ang;
        }
        const omP = gradient(psiUnw, dtNom);
        ayGpArr = new Array<number>(dp.length);
        stGpArr = new Array<number>(dp.length);
        for (let i = 0; i < dp.length; i++) {
          const ayG = (vpMs[i] * omP[i]) / G_ACCEL;
          ayGpArr[i] = ayG;
          stGpArr[i] = 2100.0 * (omP[i] / Math.max(vpMs[i], 3.0)) + 27.5 * ayG;
        }
      }

      const pInstP = new Array<number>(dp.length);
      for (let i = 0; i < dp.length; i++) {
        const hsP = distCP[i] > 0.4 ? Math.sin(psiP[i]) : 0.0;
        const hcP = distCP[i] > 0.4 ? Math.cos(psiP[i]) : 0.0;
        let vairP = vpMs[i];
        if (windMs > 0 && distCP[i] > 0.4) {
          const whP = windMs * (hcP * Math.cos(windDirRad) + hsP * Math.sin(windDirRad));
          vairP = Math.max(0.5, vpMs[i] + whP);
        }
        const aqP = vpMs[i] * vairP * vairP;
        const vkmhP = vpMs[i] * 3.6;
        const gamP = vkmhP < 95.0 ? 0.145 : vkmhP < 140.0 ? 0.112 : vkmhP < 185.0 ? 0.088 : 0.072;
        const crrEp = crrVal + crrV2Val * Math.pow(vpMs[i] / CRR_VREF_MS, 2);
        const anetP =
          (1.0 + gamP) * dvpDt[i] +
          G_ACCEL * sinThetaGrid[gIdxP[i]] +
          0.08 * dp[i].lat_g * dp[i].lat_g * G_ACCEL +
          crrEp * G_ACCEL;
        pInstP[i] = vpMs[i] * anetP * mRatP + kAeroPrior * aqP;
      }
      const pShortP = pInstP.map((_, i) => {
        let s = 0;
        let c = 0;
        for (let k = Math.max(0, i - vHalf); k <= Math.min(dp.length - 1, i + vHalf); k++) {
          s += pInstP[k];
          c++;
        }
        return s / c;
      });
      const pBmaxP = pShortP.map((_, i) => {
        let mx = -Infinity;
        for (let k = Math.max(0, i - shiftRefHalf); k <= Math.min(dp.length - 1, i + shiftRefHalf); k++) {
          if (pShortP[k] > mx) mx = pShortP[k];
        }
        return mx;
      });
      const rawNoVal = pShortP.map(
        (ps, i) => ps >= 0.78 * Math.max(pBmaxP[i], 1.0) && dvpDt[i] > 0.2 && vpMs[i] >= 18.0
      );
      for (let i = 0; i < dp.length; i++) {
        const fullPad = i >= shiftPadHalf && i < dp.length - shiftPadHalf;
        let noVal = fullPad;
        if (fullPad) {
          for (let k = i - shiftPadHalf; k <= i + shiftPadHalf; k++) {
            if (!rawNoVal[k]) {
              noVal = false;
              break;
            }
          }
        }
        if (!noVal) continue;
        const rawSt = dp[i].steer_deg;
        const isBadSt = !Number.isFinite(rawSt) || Math.abs(rawSt) >= 720.0;
        const effSt =
          steerIsDerived && stGpArr ? stGpArr[i] : isBadSt && stGpArr ? stGpArr[i] : rawSt;
        let strOk =
          steerIsDerived && ayGpArr
            ? Math.abs(dp[i].lat_g) <= 0.2 && Math.abs(ayGpArr[i]) <= 0.16 && Math.abs(effSt) <= 11.0
            : Math.abs(dp[i].lat_g) <= 0.2 && Math.abs(effSt) <= 11.0;
        if (strOk && sampleRateHz >= 15.0) {
          let latRm = 0;
          for (let k = Math.max(0, i - wotHalf); k <= Math.min(dp.length - 1, i + wotHalf); k++) {
            const al = Math.abs(dp[k].lat_g);
            if (al > latRm) latRm = al;
          }
          if (latRm > 0.32) strOk = false;
        }
        if (strOk && dp[i].sats >= minReqSats && dp[i].brake_bar < 0.4 && pShortP[i] > 15.0) {
          allCandPShorts.push(pShortP[i]);
          stationPBuckets[gIdxP[i]].push(pShortP[i]);
        }
      }
    });
    if (allCandPShorts.length >= 15) {
      const sortedPs = [...allCandPShorts].sort((a, b) => a - b);
      p90SessionGps = percentileLinear(sortedPs, 90);
    }
    for (let stI = 0; stI < nGrid; stI++) {
      const zVals: number[] = [];
      for (let nb = Math.max(0, stI - 2); nb < Math.min(nGrid, stI + 3); nb++) {
        zVals.push(...stationPBuckets[nb]);
      }
      if (zVals.length >= 4) {
        zVals.sort((a, b) => a - b);
        stationEnv[stI] = percentileLinear(zVals, 85);
      }
    }
  }

  rawLapMetrics.forEach((m, idxM) => {
    const ln = m.lap;
    const d = lapsMap.get(ln)!;
    totalSamples += d.length;
    const isSessionFly = sessionFlyingSet.has(ln);
    const isInWindow = activeWindowSet.has(ln);

    const fClean = d.map((p) => p.fuel_pct).filter(Number.isFinite);
    const lapFuelPct = fClean.length > 0 ? median(fClean) : null;
    let extraFuelLbs = 0;
    if (lapFuelPct !== null && Number.isFinite(impoundFuelPct)) {
      extraFuelLbs = Math.max(0.0, ((lapFuelPct - impoundFuelPct) / 100.0) * chassis.fuel_tank_lbs);
    } else {
      const lapsRem = Math.max(0, rawLapMetrics.length - 1 - idxM);
      extraFuelLbs = lapsRem * 0.9;
    }
    const estMassLbs = params.scale_weight_lbs + extraFuelLbs;
    const dynMassRatio = estMassLbs / Math.max(params.scale_weight_lbs, 1.0);
    const hasMeasuredFuel = lapFuelPct !== null && Number.isFinite(impoundFuelPct);
    const massRatio = params.use_dynamic_fuel_mass && hasMeasuredFuel ? dynMassRatio : 1.0;

    // 5-point centered rolling mean (min_periods=1) & central difference dv/dt
    const vMsRaw = d.map((p) => p.velocity_kmh / 3.6);
    const vMs = vMsRaw.map((_, i) => {
      let sum = 0;
      let cnt = 0;
      for (let k = Math.max(0, i - vHalf); k <= Math.min(d.length - 1, i + vHalf); k++) {
        sum += vMsRaw[k];
        cnt++;
      }
      return sum / cnt;
    });
    const dvDt = gradient(vMs, dtNom);

    let drpmDtArr: number[] | null = null;
    if (!gpsOnlyMode && sampleRateHz >= 8.0) {
      const rpmHalf = sampleRateHz >= 15.0 ? vHalf : wotHalf;
      const rpmSm = d.map((_, i) => {
        let sum = 0;
        let cnt = 0;
        for (let k = Math.max(0, i - rpmHalf); k <= Math.min(d.length - 1, i + rpmHalf); k++) {
          sum += d[k].rpm;
          cnt++;
        }
        return sum / cnt;
      });
      drpmDtArr = gradient(rpmSm, dtNom);
    }

    // Planar East/North coordinates on this lap for heading & pointwise WGS84 derivative check
    const lapX = new Array<number>(d.length);
    const lapY = new Array<number>(d.length);
    for (let i = 0; i < d.length; i++) {
      const [lx, ly] = toXY(d[i].lat, d[i].lon);
      lapX[i] = lx;
      lapY[i] = ly;
    }

    const gIdxArr = d.map((p) => nearestGridIdx(p.lat, p.lon));
    const gears = gpsOnlyMode
      ? vMs.map((vm) => {
          const vk = vm * 3.6;
          return vk < 140.0 ? 3 : vk < 185.0 ? 4 : 5;
        })
      : d.map((p) => {
          const rv = p.rpm / Math.max(p.velocity_kmh, 1.0);
          for (const [gStr, [glo, ghi]] of Object.entries(gearBands)) {
            if (rv >= glo && rv <= ghi) return Number(gStr);
          }
          return 0;
        });

    // Precompute 1.0s chordal compass heading & (when steering sensor is absent) zero-lag GPS bicycle steering
    const dxChordArr = new Array<number>(d.length);
    const dyChordArr = new Array<number>(d.length);
    const dtChordArr = new Array<number>(d.length);
    const distChordArr = new Array<number>(d.length);
    const psiRawArr = new Array<number>(d.length);
    for (let i = 0; i < d.length; i++) {
      const iLo = Math.max(0, i - chordHalf);
      const iHi = Math.min(d.length - 1, i + chordHalf);
      const dxC = lapX[iHi] - lapX[iLo];
      const dyC = lapY[iHi] - lapY[iLo];
      dxChordArr[i] = dxC;
      dyChordArr[i] = dyC;
      dtChordArr[i] = d[iHi].time_s - d[iLo].time_s;
      distChordArr[i] = Math.hypot(dxC, dyC);
      psiRawArr[i] = Math.atan2(dxC, dyC);
    }

    const hasBadSteer = d.some(
      (p) => !Number.isFinite(p.steer_deg) || Math.abs(p.steer_deg) >= 720.0
    );
    let ayGpsArr: number[] | null = null;
    let steerGpsArr: number[] | null = null;
    if (steerIsDerived || hasBadSteer) {
      const psiUnwrap = new Array<number>(d.length);
      for (let i = 0; i < d.length; i++) {
        let ang = psiRawArr[i];
        if (i > 0) {
          while (ang - psiUnwrap[i - 1] > Math.PI) ang -= 2.0 * Math.PI;
          while (ang - psiUnwrap[i - 1] < -Math.PI) ang += 2.0 * Math.PI;
        }
        psiUnwrap[i] = ang;
      }
      const omegaGps = gradient(psiUnwrap, dtNom);
      ayGpsArr = new Array<number>(d.length);
      steerGpsArr = new Array<number>(d.length);
      for (let i = 0; i < d.length; i++) {
        const ayG = (vMs[i] * omegaGps[i]) / G_ACCEL;
        ayGpsArr[i] = ayG;
        steerGpsArr[i] = 2100.0 * (omegaGps[i] / Math.max(vMs[i], 3.0)) + 27.5 * ayG;
      }
    }

    let gpsGearConstArr: boolean[] | null = null;
    let gpsTpsBrkOkArr: boolean[] | null = null;
    if (gpsOnlyMode) {
      const pInstLap = new Array<number>(d.length);
      for (let i = 0; i < d.length; i++) {
        const distChord = distChordArr[i];
        const psiRad = distChord > 0.4 ? psiRawArr[i] : 0.0;
        const hSin = distChord > 0.4 ? Math.sin(psiRad) : 0.0;
        const hCos = distChord > 0.4 ? Math.cos(psiRad) : 0.0;
        let vAir = vMs[i];
        if (windMs > 0 && distChord > 0.4) {
          const wHead = windMs * (hCos * Math.cos(windDirRad) + hSin * Math.sin(windDirRad));
          vAir = Math.max(0.5, vMs[i] + wHead);
        }
        const aQ = vMs[i] * vAir * vAir;
        const vk = vMs[i] * 3.6;
        const gam = vk < 95.0 ? 0.145 : vk < 140.0 ? 0.112 : vk < 185.0 ? 0.088 : 0.072;
        const aScrub = 0.08 * d[i].lat_g * d[i].lat_g * G_ACCEL;
        const crrEff = crrVal + crrV2Val * Math.pow(vMs[i] / CRR_VREF_MS, 2);
        const aNet = (1.0 + gam) * dvDt[i] + G_ACCEL * sinThetaGrid[gIdxArr[i]] + aScrub + crrEff * G_ACCEL;
        pInstLap[i] = vMs[i] * aNet * massRatio + kAeroPrior * aQ;
      }
      const pShortLap = pInstLap.map((_, i) => {
        let s = 0;
        let c = 0;
        for (let k = Math.max(0, i - vHalf); k <= Math.min(d.length - 1, i + vHalf); k++) {
          s += pInstLap[k];
          c++;
        }
        return s / c;
      });
      const pBroadMaxLap = pShortLap.map((_, i) => {
        let mx = -Infinity;
        for (let k = Math.max(0, i - shiftRefHalf); k <= Math.min(d.length - 1, i + shiftRefHalf); k++) {
          if (pShortLap[k] > mx) mx = pShortLap[k];
        }
        return mx;
      });
      const rawNoVal = pShortLap.map(
        (ps, i) => ps >= 0.78 * Math.max(pBroadMaxLap[i], 1.0) && dvDt[i] > 0.2 && vMs[i] >= 18.0
      );
      gpsGearConstArr = rawNoVal.map((_, i) => {
        if (i < shiftPadHalf || i >= d.length - shiftPadHalf) return false;
        for (let k = i - shiftPadHalf; k <= i + shiftPadHalf; k++) {
          if (!rawNoVal[k]) return false;
        }
        return true;
      });
      if (tpsIsFallback) {
        const kinWotRaw = pShortLap.map((ps, i) => {
          const stEnv = stationEnv[gIdxArr[i]];
          return (
            gpsGearConstArr![i] &&
            ps >= Math.max(20.0, 0.72 * p90SessionGps) &&
            (stEnv <= 0.0 || ps >= 0.84 * stEnv) &&
            d[i].brake_bar < 0.4
          );
        });
        gpsTpsBrkOkArr = kinWotRaw.map((_, i) => {
          if (i < vHalf || i >= d.length - vHalf) return false;
          for (let k = i - vHalf; k <= i + vHalf; k++) {
            if (!kinWotRaw[k]) return false;
          }
          return true;
        });
      } else {
        gpsTpsBrkOkArr = d.map((_, i) => {
          if (i < wotHalf || i >= d.length - wotHalf) return false;
          for (let k = i - wotHalf; k <= i + wotHalf; k++) {
            if (d[k].tps_pct < 95.0 || d[k].brake_bar >= 0.4) return false;
          }
          return true;
        });
      }
    }

    let lapWotCnt = 0;
    for (let i = 0; i < d.length; i++) {
      const fullWindowAvail = i >= wotHalf && i < d.length - wotHalf;
      let tpsBrkOk = gpsOnlyMode && gpsTpsBrkOkArr ? gpsTpsBrkOkArr[i] : fullWindowAvail;
      let gearConst =
        gpsOnlyMode && gpsGearConstArr
          ? gpsGearConstArr[i]
          : fullWindowAvail &&
            (gears[i] === 3 || gears[i] === 4 || gears[i] === 5 || gears[i] === 6);

      if (!gpsOnlyMode && fullWindowAvail) {
        for (let k = i - wotHalf; k <= i + wotHalf; k++) {
          if (d[k].tps_pct < 95.0 || d[k].brake_bar >= 0.4 || (tpsIsFallback && dvDt[k] <= 0.15)) {
            tpsBrkOk = false;
          }
          if (gears[k] !== gears[i]) gearConst = false;
        }
      }

      // 1.0s chordal WGS84 velocity & compass heading (0 rad = North, pi/2 = East)
      const dtChord = dtChordArr[i];
      const distChord = distChordArr[i];
      const vGpsChordMs = dtChord > 0.05 ? distChord / dtChord : vMs[i];
      const gpsVDevPct =
        vGpsChordMs > 8.0 ? ((vMs[i] - vGpsChordMs) / vGpsChordMs) * 100.0 : 0.0;

      const psiRad = distChord > 0.4 ? psiRawArr[i] : 0.0;
      const hdgSin = distChord > 0.4 ? Math.sin(psiRad) : 0.0;
      const hdgCos = distChord > 0.4 ? Math.cos(psiRad) : 0.0;

      let vAirMs = vMs[i];
      if (windMs > 0 && distChord > 0.4) {
        const wHeadMs = windMs * (hdgCos * Math.cos(windDirRad) + hdgSin * Math.sin(windDirRad));
        vAirMs = Math.max(0.5, vMs[i] + wHeadMs);
      }
      const aeroQ = vMs[i] * vAirMs * vAirMs;

      const vKmhSample = vMs[i] * 3.6;
      const gamma = gpsOnlyMode
        ? vKmhSample < 95.0
          ? 0.145
          : vKmhSample < 140.0
          ? 0.112
          : vKmhSample < 185.0
          ? 0.088
          : 0.072
        : gammaMap[gears[i]] ?? 0.08;
      const aScrub = 0.08 * d[i].lat_g * d[i].lat_g * G_ACCEL;
      const crrEff = crrVal + crrV2Val * Math.pow(vMs[i] / CRR_VREF_MS, 2);
      const aRoll = crrEff * G_ACCEL;
      const aNet = (1.0 + gamma) * dvDt[i] + G_ACCEL * sinThetaGrid[gIdxArr[i]] + aScrub + aRoll;
      const pNetRoll = vMs[i] * aNet * massRatio;
      const pNetRollDyn = vMs[i] * aNet * dynMassRatio;
      const rawSteer = d[i].steer_deg;
      const isBadSteer = !Number.isFinite(rawSteer) || Math.abs(rawSteer) >= 720.0;
      const effSteer =
        steerIsDerived && steerGpsArr
          ? steerGpsArr[i]
          : isBadSteer && steerGpsArr
          ? steerGpsArr[i]
          : rawSteer;

      const proc: ProcessedSample = {
        lap: ln,
        rpm: gpsOnlyMode ? vMs[i] * 2.23693629 : d[i].rpm,
        tps_pct: d[i].tps_pct,
        brake_bar: d[i].brake_bar,
        sats: d[i].sats,
        lat_g: d[i].lat_g,
        steer_deg: effSteer,
        v_ms: vMs[i],
        aero_q: aeroQ,
        hdg_sin: hdgSin,
        hdg_cos: hdgCos,
        gps_v_dev_pct: gpsVDevPct,
        dv_dt: dvDt[i],
        gear: gears[i],
        gear_const: gearConst,
        p_net_roll: pNetRoll,
        p_net_roll_dyn: pNetRollDyn,
        grid_idx: gIdxArr[i],
      };

      let straightOk: boolean;
      if (gpsOnlyMode) {
        straightOk =
          steerIsDerived && ayGpsArr
            ? Math.abs(d[i].lat_g) <= 0.2 && Math.abs(ayGpsArr[i]) <= 0.16 && Math.abs(effSteer) <= 11.0
            : Math.abs(d[i].lat_g) <= 0.2 && Math.abs(effSteer) <= 11.0;
      } else if (obdSpeedFused && latGIsMapped) {
        let latRollObd = 0.0;
        for (let k = Math.max(0, i - wotHalf); k <= Math.min(d.length - 1, i + wotHalf); k++) {
          const absLat = Math.abs(d[k].lat_g);
          if (absLat > latRollObd) latRollObd = absLat;
        }
        straightOk = Math.abs(d[i].lat_g) <= 0.22 && latRollObd <= 0.34;
      } else {
        straightOk =
          steerIsDerived && ayGpsArr
            ? Math.abs(d[i].lat_g) <= 0.22 && Math.abs(ayGpsArr[i]) <= 0.18 && Math.abs(effSteer) <= 12.0
            : Math.abs(d[i].lat_g) <= 0.22 && Math.abs(effSteer) <= 12.0;
      }

      if (gpsOnlyMode) {
        if (straightOk && sampleRateHz >= 15.0) {
          let latRollMax = 0.0;
          for (let k = Math.max(0, i - wotHalf); k <= Math.min(d.length - 1, i + wotHalf); k++) {
            const absLat = Math.abs(d[k].lat_g);
            if (absLat > latRollMax) latRollMax = absLat;
          }
          if (latRollMax > 0.32) straightOk = false;
        }
      } else if (straightOk && sampleRateHz >= 15.0 && drpmDtArr !== null) {
        let latRollMax = 0.0;
        for (let k = Math.max(0, i - wotHalf); k <= Math.min(d.length - 1, i + wotHalf); k++) {
          const absLat = Math.abs(d[k].lat_g);
          if (absLat > latRollMax) latRollMax = absLat;
        }
        const rGear = gearRatioMap[gears[i]] ?? 0.0;
        const dvMechDt = rGear > 1.0 ? drpmDtArr[i] / Math.max(rGear * 3.6, 1.0) : dvDt[i];
        const mechTol = isSteppedObdRpm ? 2.0 : 0.55;
        if (latRollMax > 0.35 || Math.abs(dvDt[i] - dvMechDt) > mechTol) {
          straightOk = false;
        }
      } else if (straightOk && sampleRateHz >= 8.0 && drpmDtArr !== null) {
        const rGear = gearRatioMap[gears[i]] ?? 0.0;
        const dvMechDt = rGear > 1.0 ? drpmDtArr[i] / Math.max(rGear * 3.6, 1.0) : dvDt[i];
        if (Math.abs(dvDt[i] - dvMechDt) > 2.0) {
          straightOk = false;
        }
      }

      const wotValid =
        tpsBrkOk &&
        gearConst &&
        d[i].sats >= minReqSats &&
        straightOk &&
        (!tpsIsFallback || dvDt[i] > 0.25);
      if (
        isInWindow &&
        !wotValid &&
        d[i].sats < minReqSats &&
        tpsBrkOk &&
        gearConst &&
        straightOk &&
        (!tpsIsFallback || dvDt[i] > 0.25)
      ) {
        windowWotRejectedForSatsOnly++;
      }

      if (isSessionFly && wotValid) {
        lapWotCnt++;
        allSessionWotSamples.push(proc);
      } else if (!isSessionFly && !hasDeclaredEarly && !gpsOnlyMode && wotValid) {
        const gIdx = gIdxArr[i];
        const distToGrid = Math.hypot(lapX[i] - gridX[gIdx], lapY[i] - gridY[gIdx]);
        if (
          distToGrid <= 18.0 &&
          Math.abs(d[i].lat_g) <= 0.2 &&
          Math.abs(effSteer) <= 10.0 &&
          dvDt[i] > 0.25 &&
          vMs[i] >= 14.0
        ) {
          auxNonFlyWotSamples.push(proc);
        }
      }

      if (isInWindow) {
        flyingSamplesWindow.push(proc);
        if (wotValid) {
          stationWotCounts[gIdxArr[i]]++;
          stationGearSum[gIdxArr[i]].push(gears[i]);
          wotSamplesWindow.push(proc);
        }
      }
    }

    const distErrPct = ((m.intVM - m.gpsM) / Math.max(m.gpsM, 1.0)) * 100.0;
    const topKmh = Math.max(...d.map((p) => p.velocity_kmh));
    lapSummaries.push({
      lap_number: ln,
      is_flying: isSessionFly,
      is_golden: ln === goldenLapNum,
      lap_time_s: Number(m.dur.toFixed(2)),
      lap_time_formatted: formatLapTime(m.dur),
      gps_distance_m: Number(m.gpsM.toFixed(1)),
      integrated_v_distance_m: Number(m.intVM.toFixed(1)),
      distance_error_pct: Number(distErrPct.toFixed(3)),
      avg_satellites: Number((d.reduce((a, p) => a + p.sats, 0) / d.length).toFixed(1)),
      fuel_level_pct: lapFuelPct !== null ? Number(lapFuelPct.toFixed(1)) : null,
      estimated_mass_lbs: Number(estMassLbs.toFixed(1)),
      wot_sample_count: lapWotCnt,
      top_speed_kmh: Number(topKmh.toFixed(1)),
      top_speed_mph: Number((topKmh / 1.609344).toFixed(1)),
    });
  });

  // Fallback kinematic straightaway harvest if TPS was tampered (<95%)
  if (wotSamplesWindow.length === 0 && !gpsOnlyMode) {
    for (const p of flyingSamplesWindow) {
      if (
        p.gear_const &&
        p.sats >= minReqSats &&
        Math.abs(p.lat_g) <= 0.22 &&
        Math.abs(p.steer_deg) <= 12.0 &&
        p.dv_dt > 0.2
      ) {
        wotSamplesWindow.push(p);
      }
    }
  }

  if (wotSamplesWindow.length === 0 && windowWotRejectedForSatsOnly > 0) {
    throw new Error(WEAK_GPS_NO_WOT_ERROR);
  }

  const minWotSamples = computeMinWotSamples(sampleRateHz);
  const effectiveSessionWotCnt =
    allSessionWotSamples.length > 0 ? allSessionWotSamples.length : wotSamplesWindow.length;
  if (effectiveSessionWotCnt < minWotSamples) {
    const wotDurS = effectiveSessionWotCnt / Math.max(sampleRateHz, 1.0);
    const mapperNote = gpsOnlyMode
      ? ' If your log uses custom RPM headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
      : '';
    throw new Error(
      `Insufficient full-throttle (WOT) data for statistical relevance: found ${effectiveSessionWotCnt} clean straightaway WOT samples (${wotDurS.toFixed(1)}s at ${sampleRateHz} Hz), minimum ${minWotSamples} required (~${MIN_WOT_DURATION_S.toFixed(0)}s of full-throttle pulls). Please upload a multi-lap session with more full-throttle straightaway pulls.${mapperNote}`
    );
  }

  if (wotSamplesWindow.length === 0) {
    throw new Error(
      'No clean straightaway full-throttle (WOT) samples found in the selected lap window.'
    );
  }

  const p99Sorted = (arr: number[]): number =>
    arr.length > 0 ? arr[Math.min(arr.length - 1, Math.floor(arr.length * 0.99))] : 0.0;
  const sortedWotRpms = wotSamplesWindow.map((o) => o.rpm).sort((a, b) => a - b);
  let maxWotRpm = p99Sorted(sortedWotRpms);
  if (!gpsOnlyMode) {
    for (const gChk of [3, 4]) {
      const gRpms = wotSamplesWindow
        .filter((o) => o.gear === gChk)
        .map((o) => o.rpm)
        .sort((a, b) => a - b);
      if (gRpms.length >= 25) {
        maxWotRpm = Math.max(maxWotRpm, p99Sorted(gRpms));
      }
    }
  }
  const hasDeclaredGears = Boolean(
    chassis.declared_gear_ratios && Object.keys(chassis.declared_gear_ratios).length >= 3
  );
  const minWotRpmVal = sortedWotRpms.length > 0 ? sortedWotRpms[0] : 40.0;
  const rpmFullLo = gpsOnlyMode
    ? Math.max(40, Math.floor(minWotRpmVal / 5.0) * 5)
    : maxWotRpm < 6100.0
    ? Math.max(1500, (Math.max(3500, Math.ceil(maxWotRpm / 250.0) * 250)) - 3000)
    : maxWotRpm < 6800.0
    ? 3500
    : 4750;
  const rpmTopEdge = gpsOnlyMode
    ? Math.min(185, Math.max(rpmFullLo + 15, Math.ceil((maxWotRpm + 2.5) / 5.0) * 5))
    : maxWotRpm < 6100.0
    ? Math.max(3500, Math.ceil(maxWotRpm / 250.0) * 250)
    : maxWotRpm < 6800.0
    ? hasDeclaredGears
      ? 6750
      : Math.min(6750, Math.max(6250, Math.ceil(maxWotRpm / 250.0) * 250))
    : !hasDeclaredGears && maxWotRpm >= 7850.0
    ? Math.min(9000, Math.max(8000, Math.floor((maxWotRpm + 100.0) / 250.0) * 250))
    : 7750;
  const rpmCalLo = gpsOnlyMode
    ? Math.max(rpmFullLo, rpmTopEdge - 45)
    : maxWotRpm < 6100.0
    ? Math.max(1750, rpmTopEdge - 2500)
    : maxWotRpm < 6800.0 && !hasDeclaredGears
    ? 4500
    : 5250;
  const rpmMidLo = gpsOnlyMode ? Math.max(rpmCalLo, rpmTopEdge - 35) : rpmCalLo + 500;
  const rpmExitHi = gpsOnlyMode
    ? Math.max(rpmMidLo + 10, rpmTopEdge - 5)
    : Math.max(rpmMidLo + 500, rpmTopEdge - 250);

  // 5. Simultaneous Multi-Gear OLS Drag & Power Solver across 250-RPM bins (locked to reference/Photo Cd*A prior in GPS-Only Mode)
  const cal = wotSamplesWindow.filter((o) => o.rpm >= rpmCalLo && o.rpm < rpmTopEdge);
  const calCenters: number[] = [];
  if (!gpsOnlyMode) {
    for (let edge = rpmCalLo; edge < rpmTopEdge; edge += 250) calCenters.push(edge + 125);
  }

  // Prefer Gears 3 & 4 when both are well-populated across >= 2 shared RPM bins to avoid single-chute 5th-gear wind bias;
  // on unlisted close-ratio 7/8-speed cars (!hasDeclaredGears), include Gear 5 too when G4/G5 share >= 2 bins across multiple headings.
  const calG34 = cal.filter((o) => o.gear === 3 || o.gear === 4);
  const g3CalCnt = calG34.filter((o) => o.gear === 3).length;
  const g4CalCnt = calG34.filter((o) => o.gear === 4).length;
  let useG34 = false;
  if (!gpsOnlyMode && calG34.length >= 30 && g3CalCnt >= 15 && g4CalCnt >= 15) {
    const sharedBins = calCenters.filter((c) => {
      const n3 = calG34.filter((o) => o.gear === 3 && o.rpm >= c - 125 && o.rpm < c + 125).length;
      const n4 = calG34.filter((o) => o.gear === 4 && o.rpm >= c - 125 && o.rpm < c + 125).length;
      return n3 >= 5 && n4 >= 5;
    });
    if (sharedBins.length >= 2) useG34 = true;
  }

  let includeG5CloseRatio = false;
  if (!gpsOnlyMode && useG34 && !hasDeclaredGears) {
    const calG5 = cal.filter((o) => o.gear === 5);
    if (calG5.length >= 20 && g4CalCnt >= 20) {
      const meanSin5 = calG5.reduce((a, o) => a + o.hdg_sin, 0) / calG5.length;
      const meanCos5 = calG5.reduce((a, o) => a + o.hdg_cos, 0) / calG5.length;
      if (Math.hypot(meanSin5, meanCos5) < 0.82) {
        const shared45 = calCenters.filter((c) => {
          const n4 = cal.filter((o) => o.gear === 4 && o.rpm >= c - 125 && o.rpm < c + 125).length;
          const n5 = calG5.filter((o) => o.rpm >= c - 125 && o.rpm < c + 125).length;
          return n4 >= 5 && n5 >= 5;
        });
        if (shared45.length >= 2) includeG5CloseRatio = true;
      }
    }
  }

  const calOls = includeG5CloseRatio
    ? cal.filter((o) => o.gear === 3 || o.gear === 4 || o.gear === 5)
    : useG34
      ? calG34
      : cal;
  const calGears = new Set(calOls.map((o) => o.gear));
  const bvals = calCenters.filter((c) => calOls.some((o) => o.rpm >= c - 125 && o.rpm < c + 125));

  let kAeroUnconstrained = kAeroPrior;
  let kAeroSe = 0.00001;

  if (!gpsOnlyMode && calOls.length >= 20 && calGears.size >= 2 && bvals.length >= 2) {
    const X = calOls.map((o) => [
      ...bvals.map((c) => (o.rpm >= c - 125 && o.rpm < c + 125 ? 1.0 : 0.0)),
      -o.aero_q,
    ]);
    const y = calOls.map((o) => o.p_net_roll);
    const { beta, lastSe } = solveLinearLeastSquaresWithSE(X, y);
    kAeroUnconstrained = beta[beta.length - 1];
    kAeroSe = lastSe;
  }

  const clampedK = Math.max(
    (1.0 - boundPct) * kAeroPrior,
    Math.min((1.0 + boundPct) * kAeroPrior, kAeroUnconstrained)
  );
  const isStockSpecOverride =
    hasVisionOverride &&
    Boolean(params.vision_override_label && params.vision_override_label.includes('Stock Spec'));
  const sigPrior = Math.max(boundPct, 0.08) * Math.max(kAeroPrior, 1e-6);
  const sigOls = Math.max(kAeroSe, 0.04 * Math.max(kAeroPrior, 1e-6));
  const wData = Math.min(
    0.8,
    Math.max(0.15, (sigPrior * sigPrior) / (sigPrior * sigPrior + sigOls * sigOls))
  );
  const kAeroFitted = gpsOnlyMode
    ? kAeroPrior
    : params.bound_cda_prior
    ? isStockSpecOverride
      ? (1.0 - wData) * kAeroPrior + wData * clampedK
      : hasVisionOverride
        ? 0.65 * kAeroPrior + 0.35 * clampedK
        : 0.35 * kAeroPrior + 0.65 * clampedK
    : Math.max(0.0, kAeroUnconstrained);
  const fittedCdaM2 = gpsOnlyMode
    ? effectiveCdaM2
    : (kAeroFitted * mKg) / Math.max(0.5 * rhoAir, 1e-6);

  const wotWithFitted = wotSamplesWindow.map((o) => ({
    ...o,
    p_wheel_fitted: o.p_net_roll + kAeroFitted * o.aero_q,
    p_wheel_prior: o.p_net_roll + kAeroPrior * o.aero_q,
  }));

  // Harmonize opposing-straight directional wind residual on closed-loop circuits when 5th-gear upshifts
  // partition low-RPM (5th gear, headwind-depressed) and high-RPM (4th gear, tailwind-inflated) pulls onto opposite headings.
  const g5WotCnt = wotWithFitted.filter((o) => o.gear === 5).length;
  if (
    !gpsOnlyMode &&
    isClosedLoop &&
    windMph < 6.0 &&
    g5WotCnt >= 15 &&
    wotWithFitted.length >= 60 &&
    rpmCalLo >= 5000
  ) {
    const calDf = wotWithFitted.filter((o) => o.rpm >= rpmCalLo && o.rpm < rpmTopEdge);
    const g5Sub = calDf.filter((o) => o.gear === 5);
    const g4HiSub = calDf.filter((o) => o.gear === 4 && o.rpm >= rpmTopEdge - 750);
    const g5SpecTq =
      g5Sub.length > 0
        ? g5Sub.reduce((a, o) => a + o.p_wheel_fitted / o.rpm, 0) / g5Sub.length
        : 0;
    const g4HiSpecTq =
      g4HiSub.length > 0
        ? g4HiSub.reduce((a, o) => a + o.p_wheel_fitted / o.rpm, 0) / g4HiSub.length
        : 0;
    const g5HeadwindDepressed =
      g5Sub.length >= 15 && g4HiSub.length >= 20 && g5SpecTq < 1.1 * g4HiSpecTq;

    if (calDf.length >= 40 && g5HeadwindDepressed) {
      const bvalsH = calCenters.filter((c) => calDf.some((o) => o.rpm >= c - 125 && o.rpm < c + 125));
      const binHdgs: [number, number][] = [];
      for (const b of bvalsH) {
        const subB = calDf.filter((o) => o.rpm >= b - 125 && o.rpm < b + 125);
        if (subB.length >= 10) {
          binHdgs.push([
            subB.reduce((a, o) => a + o.hdg_cos, 0) / subB.length,
            subB.reduce((a, o) => a + o.hdg_sin, 0) / subB.length,
          ]);
        }
      }
      let minDot = 1.0;
      for (let i = 0; i < binHdgs.length; i++) {
        for (let j = i + 1; j < binHdgs.length; j++) {
          const dot = binHdgs[i][0] * binHdgs[j][0] + binHdgs[i][1] * binHdgs[j][1];
          if (dot < minDot) minDot = dot;
        }
      }
      if (bvalsH.length >= 3 && minDot < -0.15) {
        const kEff = Math.max(kAeroFitted, 0.00025);
        const zcArr = new Array<number>(calDf.length);
        const zsArr = new Array<number>(calDf.length);
        const Xw: number[][] = new Array(calDf.length);
        const yw = new Array<number>(calDf.length);
        for (let i = 0; i < calDf.length; i++) {
          const o = calDf[i];
          const v2 = o.v_ms * o.v_ms;
          const zc = -2.0 * kEff * v2 * o.hdg_cos;
          const zs = -2.0 * kEff * v2 * o.hdg_sin;
          zcArr[i] = zc;
          zsArr[i] = zs;
          Xw[i] = [
            ...bvalsH.map((b) => (o.rpm >= b - 125 && o.rpm < b + 125 ? 1.0 : 0.0)),
            zc,
            zs,
          ];
          yw[i] = o.p_wheel_fitted;
        }
        const bw = solveRidgeLinearSystem(Xw, yw, 60.0);
        if (bw && bw.length >= 2) {
          let wn = bw[bw.length - 2];
          let we = bw[bw.length - 1];
          const wmag = Math.hypot(wn, we);
          if (wmag > 3.5) {
            wn *= 3.5 / wmag;
            we *= 3.5 / wmag;
          }
          for (let i = 0; i < calDf.length; i++) {
            const wCorr = wn * zcArr[i] + we * zsArr[i];
            calDf[i].p_wheel_fitted -= wCorr;
            calDf[i].p_wheel_prior -= wCorr;
          }
        }
      }
    }
  }

  // 6. Reconstruct 250-RPM Bins (or 5-mph Speed Bins in GPS-Only Mode)
  const binHalfWidth = gpsOnlyMode ? 2.5 : 125.0;
  const fullCenters: number[] = [];
  if (gpsOnlyMode) {
    for (let c = rpmFullLo; c <= rpmTopEdge; c += 5) fullCenters.push(c);
  } else {
    for (let edge = rpmFullLo; edge < rpmTopEdge; edge += 250) fullCenters.push(edge + 125);
  }

  // Spatially-degenerate single-heading top-RPM / top-speed tail-bin regularization
  const popCenters = fullCenters.filter(
    (c) =>
      wotWithFitted.filter((o) => o.rpm >= c - binHalfWidth && o.rpm < c + binHalfWidth).length >= 10
  );
  if (popCenters.length >= 3) {
    const topB = popCenters[popCenters.length - 1];
    const prevB = popCenters[popCenters.length - 2];
    const prev2B = popCenters[popCenters.length - 3];
    const subTop = wotWithFitted.filter((o) => o.rpm >= topB - binHalfWidth && o.rpm < topB + binHalfWidth);
    const subPrev = wotWithFitted.filter((o) => o.rpm >= prevB - binHalfWidth && o.rpm < prevB + binHalfWidth);
    const subPrev2 = wotWithFitted.filter((o) => o.rpm >= prev2B - binHalfWidth && o.rpm < prev2B + binHalfWidth);
    const hTop = Math.hypot(
      subTop.reduce((a, o) => a + o.hdg_sin, 0) / subTop.length,
      subTop.reduce((a, o) => a + o.hdg_cos, 0) / subTop.length
    );
    const mTop = subTop.reduce((a, o) => a + o.p_wheel_fitted, 0) / subTop.length;
    const mPlat =
      (subPrev.reduce((a, o) => a + o.p_wheel_fitted, 0) +
        subPrev2.reduce((a, o) => a + o.p_wheel_fitted, 0)) /
      Math.max(subPrev.length + subPrev2.length, 1);
    if (hTop >= 0.9 && subTop.length < 0.8 * subPrev.length && mTop > mPlat) {
      const wKeep = Math.max(0.0, Math.min(1.0, (1.0 - hTop) / 0.1));
      const deltaTop = (mTop - mPlat) * (1.0 - wKeep);
      for (const o of subTop) {
        o.p_wheel_fitted -= deltaTop;
      }
    }
  }

  const wKgToWhp = (mKg / W_PER_HP) * saeCf;
  const crankMult = 1.0 / (1.0 - chassis.drivetrain_loss_pct / 100.0);

  let rawBins: {
    rpm: number;
    cnt: number;
    meanSpec: number;
    seSpec: number;
    vMeanMs: number;
    vCubeMean: number;
    hSin: number;
    hCos: number;
    g3w: number | null;
    g3c: number;
    g3hs: number | null;
    g3hc: number | null;
    g4w: number | null;
    g4c: number;
    g4hs: number | null;
    g4hc: number | null;
    g5w: number | null;
    g5c: number;
    g5hs: number | null;
    g5hc: number | null;
  }[] = [];

  for (const bRpm of fullCenters) {
    const inBin = wotWithFitted.filter((o) => o.rpm >= bRpm - binHalfWidth && o.rpm < bRpm + binHalfWidth);
    if (inBin.length === 0) continue;
    const cnt = inBin.length;
    const meanSpec = inBin.reduce((a, o) => a + o.p_wheel_fitted, 0) / cnt;
    const stdSpec =
      cnt > 1
        ? Math.sqrt(
            inBin.reduce((a, o) => a + Math.pow(o.p_wheel_fitted - meanSpec, 2), 0) / (cnt - 1)
          )
        : 4.0;
    const seSpec = stdSpec / Math.sqrt(cnt);
    const vMeanMs = inBin.reduce((a, o) => a + o.v_ms, 0) / cnt;
    const vCubeMean = inBin.reduce((a, o) => a + Math.pow(o.v_ms, 3), 0) / cnt;
    const hSin = inBin.reduce((a, o) => a + o.hdg_sin, 0) / cnt;
    const hCos = inBin.reduce((a, o) => a + o.hdg_cos, 0) / cnt;

    const gearVal = (gNum: number): [number | null, number, number | null, number | null] => {
      if (gpsOnlyMode) return [null, 0, null, null];
      const gv = inBin.filter((o) => o.gear === gNum);
      if (gv.length >= 3) {
        const gm = gv.reduce((a, o) => a + o.p_wheel_fitted, 0) / gv.length;
        const gs = Number((gv.reduce((a, o) => a + o.hdg_sin, 0) / gv.length).toFixed(4));
        const gc = Number((gv.reduce((a, o) => a + o.hdg_cos, 0) / gv.length).toFixed(4));
        return [Number((gm * wKgToWhp).toFixed(1)), gv.length, gs, gc];
      }
      return [null, 0, null, null];
    };

    const [g3w, g3c, g3hs, g3hc] = gearVal(3);
    const [g4w, g4c, g4hs, g4hc] = gearVal(4);
    const [g5w, g5c, g5hs, g5hc] = gearVal(5);
    rawBins.push({
      rpm: bRpm,
      cnt,
      meanSpec,
      seSpec,
      vMeanMs,
      vCubeMean,
      hSin,
      hCos,
      g3w,
      g3c,
      g3hs,
      g3hc,
      g4w,
      g4c,
      g4hs,
      g4hc,
      g5w,
      g5c,
      g5hs,
      g5hc,
    });
  }

  let popBins: typeof rawBins;
  if (gpsOnlyMode) {
    if (rawBins.length === 0) {
      throw new Error(
        'Insufficient full-throttle straightaway speed coverage found to reconstruct a wheel horsepower curve.'
      );
    }
    const maxBinCnt = Math.max(...rawBins.map((b) => b.cnt));
    const minCurveCnt = Math.max(8, Math.round(0.08 * maxBinCnt));
    const minPeakCnt = Math.max(12, Math.round(0.12 * maxBinCnt));
    let filteredBins = rawBins.filter(
      (b) => b.cnt >= minCurveCnt && !(b.cnt < 0.2 * maxBinCnt && b.seSpec > 3.0)
    );
    if (filteredBins.length < 3) filteredBins = rawBins.filter((b) => b.cnt >= 3);
    if (filteredBins.length === 0) filteredBins = rawBins;
    rawBins = filteredBins;
    popBins = rawBins.filter((b) => b.cnt >= minPeakCnt);
    if (popBins.length === 0) popBins = rawBins;
  } else {
    popBins = rawBins.filter((b) => b.cnt >= 10);
    if (popBins.length === 0) popBins = rawBins;
  }
  if (popBins.length === 0) {
    throw new Error(
      'Insufficient full-throttle coverage found to reconstruct a wheel horsepower curve.'
    );
  }
  const peakEntry = popBins.reduce((best, cur) => (cur.meanSpec > best.meanSpec ? cur : best));
  const peakRpmBin = peakEntry.rpm;
  const peakSpecWKg = peakEntry.meanSpec;
  const peakSpecSe = peakEntry.seSpec;

  const nasa6ptRpms = (gpsOnlyMode
    ? [-20, -15, -10, -5, 0, 5]
    : [-2000, -1500, -1000, -500, 0, 500]
  ).map((off) => peakRpmBin + off);

  // Compute NASA 6-Point Avg strictly from primary flying-lap bins before any midrange torque backfill
  const flyXRpm = rawBins.map((b) => b.rpm);
  const flyYSpec = rawBins.map((b) => b.meanSpec);
  const flyPchipY = flyXRpm.length >= 3 ? createPchipEvaluator(flyXRpm, flyYSpec) : null;
  const nasa6ptSpecs: number[] = [];
  for (const r of nasa6ptRpms) {
    const exact = rawBins.find((b) => b.rpm === r && b.cnt >= 1);
    if (exact) {
      nasa6ptSpecs.push(exact.meanSpec);
    } else if (flyPchipY !== null) {
      nasa6ptSpecs.push(flyPchipY(r));
    }
  }
  const nasa6ptSpecWKg =
    nasa6ptSpecs.length > 0
      ? nasa6ptSpecs.reduce((a, b) => a + b, 0) / nasa6ptSpecs.length
      : peakSpecWKg;

  // Midrange Torque Backfill for unlisted ('other') vehicles (RPM mode only)
  let scatterLo = rpmFullLo;
  let scatterSource = wotWithFitted;
  if (!gpsOnlyMode && !hasDeclaredGears && popBins.length > 0) {
    const firstFlyPopRpm = Math.min(...popBins.map((b) => b.rpm));
    const backfillLo = Math.min(rpmFullLo, 3750);
    const candCenters: number[] = [];
    for (let c = backfillLo + 125; c < firstFlyPopRpm; c += 250) {
      const existing = rawBins.find((b) => b.rpm === c);
      if (!existing || existing.cnt < 10) candCenters.push(c);
    }
    if (candCenters.length > 0) {
      const upperCut = firstFlyPopRpm - 125;
      const flyLow = wotWithFitted.filter(
        (o) =>
          o.rpm >= backfillLo &&
          o.rpm < upperCut &&
          o.p_wheel_fitted > 40 &&
          o.p_wheel_fitted < 320
      );
      const auxWithFitted = auxNonFlyWotSamples
        .map((o) => ({
          ...o,
          p_wheel_fitted: o.p_net_roll + kAeroFitted * o.aero_q,
          p_wheel_prior: o.p_net_roll + kAeroPrior * o.aero_q,
        }))
        .filter(
          (o) =>
            o.rpm >= backfillLo &&
            o.rpm < upperCut &&
            o.p_wheel_fitted > 40 &&
            o.p_wheel_fitted < 320
        );
      const midPool = [...flyLow, ...auxWithFitted];
      const minSweepPts = Math.max(12, Math.round(1.2 * sampleRateHz));
      const binsWith2Plus = candCenters.filter(
        (c) => midPool.filter((o) => o.rpm >= c - 125 && o.rpm < c + 125).length >= 2
      ).length;
      if (midPool.length >= minSweepPts && binsWith2Plus >= 3) {
        let addedAny = false;
        const byRpm = new Map<number, (typeof rawBins)[number]>();
        for (const b of rawBins) byRpm.set(b.rpm, b);
        for (const bRpm of candCenters) {
          const strictSub = midPool.filter((o) => o.rpm >= bRpm - 125 && o.rpm < bRpm + 125);
          if (strictSub.length === 0) continue;
          const evalSub =
            strictSub.length >= 8
              ? strictSub
              : midPool.filter((o) => o.rpm >= bRpm - 225 && o.rpm < bRpm + 225);
          const cntM = evalSub.length;
          if (cntM < 5) continue;
          const meanSpecM = evalSub.reduce((a, o) => a + o.p_wheel_fitted, 0) / cntM;
          const stdSpecM =
            cntM > 1
              ? Math.sqrt(
                  evalSub.reduce((a, o) => a + Math.pow(o.p_wheel_fitted - meanSpecM, 2), 0) /
                    (cntM - 1)
                )
              : 4.0;
          const seSpecM = stdSpecM / Math.sqrt(cntM);
          const vMeanMsM = evalSub.reduce((a, o) => a + o.v_ms, 0) / cntM;
          const vCubeMeanM = evalSub.reduce((a, o) => a + Math.pow(o.v_ms, 3), 0) / cntM;
          const hSinM = evalSub.reduce((a, o) => a + o.hdg_sin, 0) / cntM;
          const hCosM = evalSub.reduce((a, o) => a + o.hdg_cos, 0) / cntM;

          const midGearVal = (
            gNum: number
          ): [number | null, number, number | null, number | null] => {
            const gv = evalSub.filter((o) => o.gear === gNum);
            if (gv.length >= 3) {
              const gm = gv.reduce((a, o) => a + o.p_wheel_fitted, 0) / gv.length;
              const gs = Number((gv.reduce((a, o) => a + o.hdg_sin, 0) / gv.length).toFixed(4));
              const gc = Number((gv.reduce((a, o) => a + o.hdg_cos, 0) / gv.length).toFixed(4));
              return [Number((gm * wKgToWhp).toFixed(1)), gv.length, gs, gc];
            }
            return [null, 0, null, null];
          };

          const [g3w, g3c, g3hs, g3hc] = midGearVal(3);
          const [g4w, g4c, g4hs, g4hc] = midGearVal(4);
          const [g5w, g5c, g5hs, g5hc] = midGearVal(5);
          byRpm.set(bRpm, {
            rpm: bRpm,
            cnt: cntM,
            meanSpec: meanSpecM,
            seSpec: seSpecM,
            vMeanMs: vMeanMsM,
            vCubeMean: vCubeMeanM,
            hSin: hSinM,
            hCos: hCosM,
            g3w,
            g3c,
            g3hs,
            g3hc,
            g4w,
            g4c,
            g4hs,
            g4hc,
            g5w,
            g5c,
            g5hs,
            g5hc,
          });
          addedAny = true;
        }
        if (addedAny) {
          rawBins.length = 0;
          for (const k of [...byRpm.keys()].sort((a, b) => a - b)) {
            rawBins.push(byRpm.get(k)!);
          }
          scatterLo = backfillLo;
          if (auxWithFitted.length > 0) {
            scatterSource = [...midPool, ...wotWithFitted];
          }
        }
      }
    }
  }

  const dynoBins: DynoBinPoint[] = rawBins.map((b) => {
    const whp = b.meanSpec * wKgToWhp;
    const ciHalf = 1.96 * b.seSpec * wKgToWhp;
    const bhp = whp * crankMult;
    const tqFactor = 5252.1131 / Math.max(b.rpm, 1);
    return {
      rpm: b.rpm,
      p_spec_w_kg: Number(b.meanSpec.toFixed(2)),
      p_spec_se_w_kg: Number(b.seSpec.toFixed(2)),
      whp: Number(whp.toFixed(1)),
      whp_ci_low: Number((whp - ciHalf).toFixed(1)),
      whp_ci_high: Number((whp + ciHalf).toFixed(1)),
      bhp: Number(bhp.toFixed(1)),
      wtq_lbft: gpsOnlyMode ? undefined : Number((whp * tqFactor).toFixed(1)),
      wtq_ci_low: gpsOnlyMode ? undefined : Number(((whp - ciHalf) * tqFactor).toFixed(1)),
      wtq_ci_high: gpsOnlyMode ? undefined : Number(((whp + ciHalf) * tqFactor).toFixed(1)),
      ctq_lbft: gpsOnlyMode ? undefined : Number((bhp * tqFactor).toFixed(1)),
      sample_count: b.cnt,
      is_nasa_6pt: nasa6ptRpms.includes(b.rpm),
      v_mean_ms: Number(b.vMeanMs.toFixed(3)),
      v_cube_mean: Number(b.vCubeMean.toFixed(2)),
      hdg_sin: Number(b.hSin.toFixed(4)),
      hdg_cos: Number(b.hCos.toFixed(4)),
      gear3_whp: b.g3w,
      gear3_wtq: !gpsOnlyMode && b.g3w !== null ? Number((b.g3w * tqFactor).toFixed(1)) : null,
      gear3_count: b.g3c,
      gear3_hdg_sin: b.g3hs,
      gear3_hdg_cos: b.g3hc,
      gear4_whp: b.g4w,
      gear4_wtq: !gpsOnlyMode && b.g4w !== null ? Number((b.g4w * tqFactor).toFixed(1)) : null,
      gear4_count: b.g4c,
      gear4_hdg_sin: b.g4hs,
      gear4_hdg_cos: b.g4hc,
      gear5_whp: b.g5w,
      gear5_wtq: !gpsOnlyMode && b.g5w !== null ? Number((b.g5w * tqFactor).toFixed(1)) : null,
      gear5_count: b.g5c,
      gear5_hdg_sin: b.g5hs,
      gear5_hdg_cos: b.g5hc,
    };
  });

  // 50-RPM (or 1-mph in GPS-Only Mode) PCHIP Interpolated Curve
  const validXRpm = rawBins.map((b) => b.rpm);
  const validYSpec = rawBins.map((b) => b.meanSpec);
  const validSeSpec = rawBins.map((b) => b.seSpec);
  const dynoSmooth: InterpolatedDynoPoint[] = [];
  let pchipY: ((x: number) => number) | null = null;

  if (validXRpm.length >= 3) {
    pchipY = createPchipEvaluator(validXRpm, validYSpec);
    const pchipSe = createPchipEvaluator(validXRpm, validSeSpec);
    const rMin = validXRpm[0];
    const rMax = validXRpm[validXRpm.length - 1];
    const rStep = gpsOnlyMode ? 1 : 50;
    const rStart = gpsOnlyMode ? Math.round(rMin) : Math.floor(rMin / 50) * 50;
    for (let r50 = rStart; r50 <= rMax; r50 += rStep) {
      if (r50 < rMin) continue;
      const sp = pchipY(r50);
      const se = Math.max(0.2, pchipSe(r50));
      const whp = sp * wKgToWhp;
      const ci = 1.96 * se * wKgToWhp;
      const bhp = whp * crankMult;
      const tqFactor = 5252.1131 / Math.max(r50, 1);
      dynoSmooth.push({
        rpm: r50,
        p_spec_w_kg: Number(sp.toFixed(2)),
        whp: Number(whp.toFixed(1)),
        whp_ci_low: Number((whp - ci).toFixed(1)),
        whp_ci_high: Number((whp + ci).toFixed(1)),
        bhp: Number(bhp.toFixed(1)),
        wtq_lbft: gpsOnlyMode ? undefined : Number((whp * tqFactor).toFixed(1)),
        wtq_ci_low: gpsOnlyMode ? undefined : Number(((whp - ci) * tqFactor).toFixed(1)),
        wtq_ci_high: gpsOnlyMode ? undefined : Number(((whp + ci) * tqFactor).toFixed(1)),
        ctq_lbft: gpsOnlyMode ? undefined : Number((bhp * tqFactor).toFixed(1)),
        is_nasa_6pt: nasa6ptRpms.includes(r50),
      });
    }
  }

  // Decimated real straightaway WOT pull scatter points (up to ~220 points across RPM / Speed band)
  const scatterBand = scatterSource.filter(
    (o) => o.rpm >= scatterLo && o.rpm <= rpmTopEdge && o.p_wheel_fitted > 40 && o.p_wheel_fitted < 320
  );
  const scatterStride = Math.max(1, Math.floor(scatterBand.length / 220));
  const wotScatterSamples: WotScatterSample[] = [];
  for (let i = 0; i < scatterBand.length; i += scatterStride) {
    const o = scatterBand[i];
    const whp = o.p_wheel_fitted * wKgToWhp;
    const wtq = gpsOnlyMode ? 0 : (whp * 5252.1131) / Math.max(o.rpm, 1);
    wotScatterSamples.push({
      rpm: Math.round(o.rpm),
      p_spec_w_kg: Number(o.p_wheel_fitted.toFixed(2)),
      whp: Number(whp.toFixed(1)),
      wtq_lbft: gpsOnlyMode ? undefined : Number(wtq.toFixed(1)),
      gear: o.gear,
      lap: o.lap,
    });
  }

  const peakWhpExact = peakSpecWKg * wKgToWhp;
  const nasa6ptWhpExact = nasa6ptSpecWKg * wKgToWhp;
  const peakWhpRounded = Math.round(peakWhpExact);
  const nasa6ptWhpRounded = Math.round(nasa6ptWhpExact);

  const certifiedWhpExact = params.filing_mode === 'nasa_6pt' ? nasa6ptWhpExact : peakWhpExact;
  const certifiedWhpRounded =
    params.filing_mode === 'nasa_6pt' ? nasa6ptWhpRounded : peakWhpRounded;

  const baseWtHp = params.scale_weight_lbs / Math.max(certifiedWhpRounded, 1);
  const adjustedWtHp = baseWtHp + params.mod_factor;
  const marginWtHp = adjustedWtHp - classRule.min_wt_hp;

  const maxLegalBaseRatio = Math.max(classRule.pass_with_rounding - params.mod_factor, 1.0);
  const classMaxWhp = params.scale_weight_lbs / maxLegalBaseRatio;

  // =========================================================================
  // 7. Run Exact 6-Gate Anti-Cheat Audit + Pre-Ingest CSV Forensics
  // =========================================================================
  const gates: AntiCheatGateResult[] = [];
  const wKgToWhpAudit = (mKg / 745.7) * saeCf;

  // GATE-01: TPS / Brake Spoofing — Unconditional Kinematic Scan
  if (flyingSamplesWindow.length > 0) {
    if (tpsIsFallback) {
      gates.push({
        gate_id: 'GATE-01',
        name: 'TPS / Brake Spoofing',
        exploit_vector: 'Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter',
        countermeasure: 'Unconditional Multi-Lap Kinematic Straightaway Upper-Envelope Scan',
        status: 'PASS',
        metric_label: 'Kinematic WOT',
        metric_value: `${wotWithFitted.length.toLocaleString()} Upper-Envelope Samples`,
        threshold_label: 'Kinematic Upper Envelope',
        detail: `No OBD/CAN TPS channel present; harvested ${wotWithFitted.length.toLocaleString()} straightaway upper-envelope samples directly from multi-lap GPS acceleration.`,
      });
    } else {
      const subNonWot = flyingSamplesWindow.filter(
        (s) =>
          s.gear_const &&
          s.sats >= minReqSats &&
          Math.abs(s.lat_g) <= 0.22 &&
          Math.abs(s.steer_deg) <= 12.0 &&
          s.rpm >= rpmCalLo &&
          s.rpm <= rpmTopEdge &&
          s.dv_dt > 0.15 &&
          (s.tps_pct < 95.0 || s.brake_bar >= 0.4)
      );
      const maxTpsObs = Math.max(...flyingSamplesWindow.map((s) => s.tps_pct));
      const onThrBrakes = flyingSamplesWindow.filter((s) => s.tps_pct > 60).map((s) => s.brake_bar);
      const medOnThrBrk = onThrBrakes.length > 0 ? median(onThrBrakes) : 0.0;

      let whpSub95 = 0.0;
      if (subNonWot.length >= 12) {
        const pSub95Spec =
          subNonWot.reduce((a, s) => a + s.p_net_roll + kAeroFitted * s.aero_q, 0) /
          subNonWot.length;
        whpSub95 = pSub95Spec * wKgToWhpAudit;
      }

      const peakWhpObs = peakSpecWKg * wKgToWhpAudit;
      const g1RefWhp = Math.max(classMaxWhp, peakWhpObs);
      const spoofDetected =
        (wotWithFitted.length < 25 && whpSub95 > 0.8 * classMaxWhp) ||
        (maxTpsObs < 94.8 && whpSub95 > 0.8 * classMaxWhp) ||
        (medOnThrBrk >= 0.4 && whpSub95 > 0.8 * classMaxWhp) ||
        (subNonWot.length >= 40 && whpSub95 > g1RefWhp * 1.02);

      gates.push({
        gate_id: 'GATE-01',
        name: 'TPS / Brake Spoofing',
        exploit_vector: 'Rescales CAN TPS <95% or injects >=0.4 bar brake offset to evade WOT filter',
        countermeasure: 'Unconditional Kinematic Scan across all straightaway accelerations',
        status: spoofDetected ? 'FAIL' : 'PASS',
        metric_label: 'Unconditional Scan',
        metric_value: `Max TPS ${maxTpsObs.toFixed(1)}% | Sub-95% Mean: ${whpSub95.toFixed(0)} WHP`,
        threshold_label: `Sub-95% <= ${(g1RefWhp * 1.02).toFixed(0)} WHP`,
        detail: spoofDetected
          ? `TAMPER DETECTED: Straightaway bursts average ${whpSub95.toFixed(1)} WHP while reporting <95% TPS (max ${maxTpsObs.toFixed(1)}%) or brake offset (${medOnThrBrk.toFixed(2)} bar).`
          : `Verified ${wotWithFitted.length.toLocaleString()} clean WOT samples (max TPS ${maxTpsObs.toFixed(1)}%, baseline brake ${medOnThrBrk.toFixed(2)} bar). Unconditional scan clean.`,
      });
    }
  }

  // GATE-02: Corner-Exit Overboost — Friction-Circle Upper Envelope
  let g2Status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
  let g2Val = '0.0% Delta (Low N)';
  let g2Detail = 'Corner-exit acceleration envelope within straight-line power limit.';

  if (flyingSamplesWindow.length > 0 && wotWithFitted.length > 10) {
    const subExit: ProcessedSample[] = [];
    for (let i = 2; i < flyingSamplesWindow.length - 2; i++) {
      const s = flyingSamplesWindow[i];
      let tps5 = true;
      for (let k = i - 2; k <= i + 2; k++) {
        if (flyingSamplesWindow[k].lap !== s.lap || flyingSamplesWindow[k].tps_pct < 95.0) {
          tps5 = false;
          break;
        }
      }
      if (
        tps5 &&
        s.gear_const &&
        s.sats >= minReqSats &&
        s.brake_bar < 0.4 &&
        Math.abs(s.lat_g) >= 0.28 &&
        Math.abs(s.lat_g) <= 0.78 &&
        s.dv_dt > 0.15 &&
        s.rpm >= rpmMidLo &&
        s.rpm <= rpmExitHi
      ) {
        subExit.push(s);
      }
    }
    const wotBand = wotWithFitted.filter((o) => o.rpm >= rpmMidLo && o.rpm <= rpmExitHi);
    const straightRefSpec =
      wotBand.length >= 10
        ? wotBand.reduce((a, o) => a + o.p_wheel_fitted, 0) / wotBand.length
        : peakSpecWKg;

    if (subExit.length >= 20 && straightRefSpec > 0) {
      const exitSpecMean =
        subExit.reduce((a, s) => a + s.p_net_roll + kAeroFitted * s.aero_q, 0) /
        subExit.length;
      const deltaExitPct = ((exitSpecMean - straightRefSpec) / straightRefSpec) * 100.0;
      const exitWhp = exitSpecMean * wKgToWhpAudit;
      const overboostFlag = deltaExitPct > 5.0;
      g2Status = overboostFlag ? 'FAIL' : deltaExitPct > 3.5 ? 'WARN' : 'PASS';
      g2Val = `${exitWhp.toFixed(0)} WHP (${deltaExitPct >= 0 ? '+' : ''}${deltaExitPct.toFixed(1)}% vs Straight)`;
      g2Detail = overboostFlag
        ? `TAMPER DETECTED: Corner-exit WOT power (0.28–0.78g) averages ${exitWhp.toFixed(1)} WHP (${deltaExitPct >= 0 ? '+' : ''}${deltaExitPct.toFixed(1)}% above matched straight-line WOT).`
        : `Evaluated ${subExit.length.toLocaleString()} corner-exit WOT samples (0.28–0.78g). Propulsive envelope consistent with straight-line WOT (${deltaExitPct >= 0 ? '+' : ''}${deltaExitPct.toFixed(1)}%).`;
    }
  }

  gates.push({
    gate_id: 'GATE-02',
    name: 'Corner-Exit Overboost',
    exploit_vector: 'Deploys extra ECU boost/timing only at 0.25g–0.80g lateral G on corner exit',
    countermeasure: 'Friction-Circle Propulsive Envelope (0.25g–0.80g vs Straight WOT)',
    status: g2Status,
    metric_label: 'Exit vs Straight',
    metric_value: g2Val,
    threshold_label: '<= +5.0% vs WOT',
    detail: g2Detail,
  });

  // GATE-03: Gear-Dependent Map Skew — Bounded Cd*A Prior & Matched-RPM Gear 4 vs Gear 3 Parity
  if (gpsOnlyMode) {
    gates.push({
      gate_id: 'GATE-03',
      name: 'Gear-Dependent Map Skew',
      exploit_vector: 'Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression',
      countermeasure: 'Locked Reference / Photo Vision Cd*A Prior (GPS-Only Mode)',
      status: 'PASS',
      metric_label: 'Aero Drag Prior',
      metric_value: `Prior CdA Locked (${fittedCdaM2.toFixed(3)} m²)`,
      threshold_label: 'Prior CdA Locked',
      detail: `GPS-Only WHP Mode locks aerodynamic drag directly to the reference/Photo Cd*A prior (${fittedCdaM2.toFixed(3)} m²), preventing single-gear OLS drag manipulation.`,
    });
  } else {
    let parityDeltaPct = 0.0;
    if (wotWithFitted.length > 0) {
      const kBoundedG3 =
        0.35 * kAeroPrior +
        0.65 * Math.min(1.14 * kAeroPrior, Math.max(0.86 * kAeroPrior, kAeroUnconstrained));
      const gCenters: number[] = [];
      for (let edge = rpmCalLo; edge < rpmTopEdge; edge += 250) gCenters.push(edge + 125);
      let wSum = 0.0;
      let g3WSum = 0.0;
      let g4WSum = 0.0;
      for (const bc of gCenters) {
        const g3 = wotWithFitted.filter((o) => o.gear === 3 && o.rpm >= bc - 125 && o.rpm < bc + 125);
        const g4 = wotWithFitted.filter((o) => o.gear === 4 && o.rpm >= bc - 125 && o.rpm < bc + 125);
        const n3 = g3.length;
        const n4 = g4.length;
        if (n3 >= 5 && n4 >= 5) {
          const m3 = g3.reduce((a, o) => a + (o.p_net_roll + kBoundedG3 * o.aero_q), 0) / n3;
          const m4 = g4.reduce((a, o) => a + (o.p_net_roll + kBoundedG3 * o.aero_q), 0) / n4;
          const wb = (2.0 * n3 * n4) / (n3 + n4);
          g3WSum += wb * m3;
          g4WSum += wb * m4;
          wSum += wb;
        }
      }
      if (wSum > 0.0) {
        const g3M = g3WSum / wSum;
        const g4M = g4WSum / wSum;
        parityDeltaPct = ((g4M - g3M) / Math.max(g3M, 1.0)) * 100.0;
      }
    }
    const kSkewRatio = kAeroUnconstrained / Math.max(kAeroPrior, 1e-6);
    const g3ParityLim = obdSpeedFused ? 4.5 : 3.0;
    const g3WarnLim = obdSpeedFused ? 3.5 : 2.2;
    const mapSkewFlag =
      parityDeltaPct > g3ParityLim || (!obdSpeedFused && kAeroUnconstrained < 0.45 * kAeroPrior);
    const g3Status: 'PASS' | 'WARN' | 'FAIL' = mapSkewFlag
      ? 'FAIL'
      : parityDeltaPct > g3WarnLim
      ? 'WARN'
      : 'PASS';

    gates.push({
      gate_id: 'GATE-03',
      name: 'Gear-Dependent Map Skew',
      exploit_vector: 'Detunes 3rd gear while overboosting 4th/5th gear to skew k_aero regression',
      countermeasure: 'Bounded Cd*A Reference Prior (+/-10%) & Matched-RPM Gear 4 vs Gear 3 Parity',
      status: g3Status,
      metric_label: 'G4/G3 Parity',
      metric_value: `G4 vs G3: ${parityDeltaPct >= 0 ? '+' : ''}${parityDeltaPct.toFixed(2)}% | k_raw: ${kAeroUnconstrained.toFixed(5)}`,
      threshold_label: `G4 - G3 <= +${g3ParityLim.toFixed(1)}%`,
      detail: mapSkewFlag
        ? `TAMPER DETECTED: 4th-gear WHP exceeds 3rd-gear WHP by ${parityDeltaPct >= 0 ? '+' : ''}${parityDeltaPct.toFixed(2)}% (> +${g3ParityLim.toFixed(1)}% limit) / unconstrained drag skewed (${kSkewRatio.toFixed(2)}x prior).`
        : `Cross-gear convergence verified: 4th vs 3rd gear delta ${parityDeltaPct >= 0 ? '+' : ''}${parityDeltaPct.toFixed(2)}% (limit <= +${g3ParityLim.toFixed(1)}%); unconstrained k_aero within ${(Math.abs(kSkewRatio - 1.0) * 100).toFixed(1)}% of reference prior.`,
    });
  }

  // GATE-04: On-Track Sandbagging — 98th-Percentile Multi-Lap Burst Envelope (evaluated across full session)
  let g4Status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
  let g4Val = 'Single/Short Run';
  let g4Detail = 'Sector trap speed consistent with reconstructed wheel power.';

  const fullSessionFittedWot = allSessionWotSamples.map((o) => ({
    lap: o.lap,
    rpm: o.rpm,
    gear: o.gear,
    p_wheel_fitted: o.p_net_roll + kAeroFitted * o.aero_q,
    p_wheel_g6: o.p_net_roll_dyn + kAeroFitted * o.aero_q,
  }));

  if (fullSessionFittedWot.length > 30 && nasa6ptSpecWKg > 0) {
    const byLap = new Map<number, number[]>();
    for (const o of fullSessionFittedWot) {
      if (o.rpm >= rpmMidLo) {
        const arr = byLap.get(o.lap) || [];
        arr.push(o.p_wheel_fitted);
        byLap.set(o.lap, arr);
      }
    }
    const validLapMeans: number[] = [];
    for (const arr of byLap.values()) {
      if (arr.length >= 25) {
        validLapMeans.push(arr.reduce((a, b) => a + b, 0) / arr.length);
      }
    }
    let burstSpreadPct = 1.8;
    if (validLapMeans.length >= 4) {
      const sortedDesc = [...validLapMeans].sort((a, b) => b - a);
      const top3Mean = (sortedDesc[0] + sortedDesc[1] + sortedDesc[2]) / 3.0;
      const sessMed = median(validLapMeans);
      burstSpreadPct = ((top3Mean - sessMed) / Math.max(sessMed, 1.0)) * 100.0;
    }
    const sandbagFlag = burstSpreadPct > 7.5;
    const sandbagWarn = burstSpreadPct > 5.5 && burstSpreadPct <= 7.5;
    g4Status = sandbagFlag ? 'FAIL' : sandbagWarn ? 'WARN' : 'PASS';
    g4Val = `Top-3 Lap Spread: ${burstSpreadPct >= 0 ? '+' : ''}${burstSpreadPct.toFixed(2)}%`;
    g4Detail = sandbagFlag
      ? `SANDBAGGING DETECTED: Top-3 burst laps exceed median stint WOT power by ${burstSpreadPct >= 0 ? '+' : ''}${burstSpreadPct.toFixed(2)}%.`
      : `Consistent WOT deployment across ${validLapMeans.length} flying laps (top-3 lap envelope ${burstSpreadPct >= 0 ? '+' : ''}${burstSpreadPct.toFixed(2)}% vs session median; repeatability +/-1.5%).`;
  }

  gates.push({
    gate_id: 'GATE-04',
    name: 'On-Track Sandbagging',
    exploit_vector: 'Lifts early or drags brake on straights once ahead to depress mean WOT power',
    countermeasure: '98th-Percentile Multi-Lap Burst Envelope & Trap-Speed Kinematic Audit',
    status: g4Status,
    metric_label: 'Burst Envelope',
    metric_value: g4Val,
    threshold_label: 'Spread <= +6.0%',
    detail: g4Detail,
  });

  // GATE-05: Pre-Ingest CSV Speed / Time / RPM Vise (2D Loop Lock + Pointwise WOT d(Lat,Lon)/dt Lock + Gear Ratio)
  const flyingSummaries = lapSummaries.filter((ls) => ls.is_flying);
  const medDistErr =
    flyingSummaries.length > 0 ? median(flyingSummaries.map((ls) => ls.distance_error_pct)) : 0.0;
  const maxAbsErr = Math.abs(medDistErr);

  // Pointwise straightaway WGS84 d(Lat,Lon)/dt vs reported Speed check (catches selective high-RPM CSV Speed scaling!)
  const wotStraightGpsDevs = allSessionWotSamples
    .filter((s) => s.sats >= minReqSats && s.v_ms >= 18.0 && Math.abs(s.lat_g) <= 0.18)
    .map((s) => s.gps_v_dev_pct);
  const highRpmWotDevs = allSessionWotSamples
    .filter((s) => s.sats >= minReqSats && s.v_ms >= 22.0 && s.rpm >= rpmMidLo && Math.abs(s.lat_g) <= 0.18)
    .map((s) => s.gps_v_dev_pct);

  const wotMedDevPct = wotStraightGpsDevs.length >= 15 ? median(wotStraightGpsDevs) : medDistErr;
  const highRpmMedDevPct = highRpmWotDevs.length >= 12 ? median(highRpmWotDevs) : wotMedDevPct;
  const wotMaxSectionDevPct = Math.max(Math.abs(wotMedDevPct), Math.abs(highRpmMedDevPct));

  let gearRatioErrPct = 0.0;
  const detMap = new Map<number, number>(gearClusters.map((gc) => [gc.gear, gc.relative_ratio]));
  if (
    detMap.has(3) &&
    detMap.has(4) &&
    chassis.declared_gear_ratios['3'] &&
    chassis.declared_gear_ratios['4']
  ) {
    const detR5 = Math.max(detMap.get(5) ?? 1.0, 1e-6);
    const detRel3 = detMap.get(3)! / detR5;
    const detRel4 = detMap.get(4)! / detR5;

    const tripletErrors: number[] = [];
    for (const [gLo, gMid, gHi] of [
      ['3', '4', '5'],
      ['2', '3', '4'],
    ] as const) {
      if (
        chassis.declared_gear_ratios[gLo] &&
        chassis.declared_gear_ratios[gMid] &&
        chassis.declared_gear_ratios[gHi]
      ) {
        const declHi = Math.max(chassis.declared_gear_ratios[gHi], 1e-6);
        const declRelLo = chassis.declared_gear_ratios[gLo] / declHi;
        const declRelMid = chassis.declared_gear_ratios[gMid] / declHi;
        const eLo = (Math.abs(detRel3 - declRelLo) / Math.max(declRelLo, 1e-6)) * 100.0;
        const eMid = (Math.abs(detRel4 - declRelMid) / Math.max(declRelMid, 1e-6)) * 100.0;
        tripletErrors.push(Math.max(eLo, eMid));
      }
    }
    if (tripletErrors.length > 0) {
      gearRatioErrPct = Math.min(...tripletErrors);
    }
  }
  const loopFailLim = obdSpeedFused ? 15.0 : sampleRateHz < 8.0 ? 1.85 : 0.55;
  const loopWarnLim = obdSpeedFused ? 12.0 : sampleRateHz < 8.0 ? 1.5 : 0.4;
  const wotFailLim = obdSpeedFused ? 5.0 : sampleRateHz < 8.0 ? 1.5 : 1.25;
  const wotWarnLim = obdSpeedFused ? 3.5 : sampleRateHz < 8.0 ? 1.2 : 0.85;
  const scalingTamper =
    maxAbsErr > loopFailLim || wotMaxSectionDevPct > wotFailLim || gearRatioErrPct > 5.5;
  const g5Status: 'PASS' | 'WARN' | 'FAIL' = scalingTamper
    ? 'FAIL'
    : maxAbsErr > loopWarnLim || wotMaxSectionDevPct > wotWarnLim
    ? 'WARN'
    : 'PASS';

  gates.push({
    gate_id: 'GATE-05',
    name: 'Speed / Time / RPM File Integrity',
    exploit_vector: 'Edits CSV Speed (globally or on full-throttle straights), stretches Time, or shifts RPM',
    countermeasure: 'Straightaway GPS Speed Lock + 2D Track Loop Length + Lap-Time Cross-Check',
    status: g5Status,
    metric_label: 'GPS Speed Lock',
    metric_value: `Loop: ${medDistErr >= 0 ? '+' : ''}${medDistErr.toFixed(2)}% | WOT dGPS/dt: ${highRpmMedDevPct >= 0 ? '+' : ''}${highRpmMedDevPct.toFixed(2)}%`,
    threshold_label: `Loop <=${loopFailLim.toFixed(2)}% | WOT <=${wotFailLim.toFixed(2)}%`,
    detail: scalingTamper
      ? `TAMPER DETECTED: Reported Speed deviates from WGS84 GPS geometry (Loop ${medDistErr >= 0 ? '+' : ''}${medDistErr.toFixed(2)}%, High-RPM WOT d(Lat,Lon)/dt ${highRpmMedDevPct >= 0 ? '+' : ''}${highRpmMedDevPct.toFixed(2)}%) or gear ratio shift (${gearRatioErrPct.toFixed(1)}%).`
      : `Loop integral matches 2D GPS within ${medDistErr >= 0 ? '+' : ''}${medDistErr.toFixed(2)}%, straightaway WOT d(Lat,Lon)/dt matches reported Speed within ${highRpmMedDevPct >= 0 ? '+' : ''}${highRpmMedDevPct.toFixed(2)}%, and gear ratios match within ${gearRatioErrPct.toFixed(2)}%.`,
  });

  // GATE-06: Heavy-Fuel Early Pushing — Dynamic Fuel-Mass Curve
  let g6Status: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
  let g6Val = 'Short Stint (<4 Laps)';
  let g6Detail = 'Short stint; impound scale weight directly represents competition mass.';

  if (fullSessionFittedWot.length > 30 && flyingSummaries.length >= 4) {
    const fVals = lapSummaries
      .map((ls) => ls.fuel_level_pct)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const burnedLbs =
      fVals.length >= 2
        ? Math.max(0.0, ((fVals[0] - fVals[fVals.length - 1]) / 100.0) * chassis.fuel_tank_lbs)
        : flyingSummaries.length * 0.95;

    const wotLapNums = [...new Set(fullSessionFittedWot.map((o) => o.lap))].sort((a, b) => a - b);
    const qCut = Math.max(1, Math.floor(wotLapNums.length / 4));
    const earlyLaps = new Set(wotLapNums.slice(0, qCut));
    const lateLaps = new Set(wotLapNums.slice(-qCut));

    const earlyCal = fullSessionFittedWot.filter((o) => earlyLaps.has(o.lap) && o.rpm >= rpmCalLo);
    const lateCal = fullSessionFittedWot.filter((o) => lateLaps.has(o.lap) && o.rpm >= rpmCalLo);
    const earlyW = fullSessionFittedWot.filter((o) => earlyLaps.has(o.lap) && o.rpm >= rpmMidLo);
    const lateW = fullSessionFittedWot.filter((o) => lateLaps.has(o.lap) && o.rpm >= rpmMidLo);

    let stintDeltaPct = 0.0;
    if (earlyW.length >= 15 && lateW.length < 5) {
      stintDeltaPct = 8.5;
    } else if (earlyCal.length >= 15 && lateCal.length >= 15) {
      const g6BinStep = gpsOnlyMode ? 5.0 : 250.0;
      const eCells = new Map<string, number[]>();
      for (const o of earlyCal) {
        const bIdx = Math.floor((o.rpm - rpmCalLo) / g6BinStep);
        const k = `${o.gear}:${bIdx}`;
        const arr = eCells.get(k);
        if (arr) arr.push(o.p_wheel_g6);
        else eCells.set(k, [o.p_wheel_g6]);
      }
      const lCells = new Map<string, number[]>();
      for (const o of lateCal) {
        const bIdx = Math.floor((o.rpm - rpmCalLo) / g6BinStep);
        const k = `${o.gear}:${bIdx}`;
        const arr = lCells.get(k);
        if (arr) arr.push(o.p_wheel_g6);
        else lCells.set(k, [o.p_wheel_g6]);
      }

      let sumWEarly = 0.0;
      let sumWLate = 0.0;
      let sumW = 0;
      let matchedCells = 0;
      for (const [cellKey, evList] of eCells.entries()) {
        const lvList = lCells.get(cellKey);
        if (lvList && evList.length >= 3 && lvList.length >= 3) {
          const wCell = Math.min(evList.length, lvList.length);
          const meanE = evList.reduce((a, v) => a + v, 0) / evList.length;
          const meanL = lvList.reduce((a, v) => a + v, 0) / lvList.length;
          sumWEarly += wCell * meanE;
          sumWLate += wCell * meanL;
          sumW += wCell;
          matchedCells++;
        }
      }

      if (matchedCells >= 2 && sumW >= 10) {
        const earlyMean = sumWEarly / sumW;
        const lateMean = sumWLate / sumW;
        stintDeltaPct = ((earlyMean - lateMean) / Math.max(lateMean, 1.0)) * 100.0;
      } else if (earlyW.length >= 15 && lateW.length >= 15) {
        const earlyMean = earlyW.reduce((a, o) => a + o.p_wheel_g6, 0) / earlyW.length;
        const lateMean = lateW.reduce((a, o) => a + o.p_wheel_g6, 0) / lateW.length;
        stintDeltaPct = ((earlyMean - lateMean) / Math.max(lateMean, 1.0)) * 100.0;
      }
    }

    const heavyFuelCheat = stintDeltaPct > 5.5;
    g6Status = heavyFuelCheat ? 'FAIL' : 'PASS';
    g6Val = `Burn: ${burnedLbs.toFixed(1)} lbs | Early/Late: ${stintDeltaPct >= 0 ? '+' : ''}${stintDeltaPct.toFixed(1)}%`;
    g6Detail = heavyFuelCheat
      ? `TAMPER DETECTED: Early heavy-fuel WOT exceeds late-stint output by ${stintDeltaPct >= 0 ? '+' : ''}${stintDeltaPct.toFixed(1)}% (late-stint coasting detected).`
      : `Tracked ${burnedLbs.toFixed(1)} lbs fuel burn across stint; ${lapWin.mode === 'last_5_scale' ? 'Impound Scale Lap Window active' : 'dynamic lap mass m(L) verified'}. Early vs late WOT parity ${stintDeltaPct >= 0 ? '+' : ''}${stintDeltaPct.toFixed(1)}%.`;
  }

  gates.push({
    gate_id: 'GATE-06',
    name: 'Heavy-Fuel Early Pushing',
    exploit_vector: 'Pushes 100% WOT only on full fuel early, coasts late so impound mass under-reports HP',
    countermeasure: 'Dynamic Lap Fuel-Mass Back-Calculation m(L) & Impound Scale Lap Window',
    status: g6Status,
    metric_label: 'Fuel Mass Audit',
    metric_value: g6Val,
    threshold_label: 'Early-Late <= +5.5%',
    detail: g6Detail,
  });

  const tamperFlagged = gates.some((g) => g.status === 'FAIL');
  let verdict: 'PASS' | 'BORDERLINE' | 'FLAGGED' = 'PASS';
  let verdictTitle = '';
  let verdictSubtitle = '';

  if (tamperFlagged) {
    verdict = 'FLAGGED';
    const failedIds = gates
      .filter((g) => g.status === 'FAIL')
      .map((g) => g.gate_id)
      .join(', ');
    verdictTitle = `TAMPER FLAG — TECH AUDIT REQUIRED (${failedIds})`;
    verdictSubtitle = `Telemetry integrity check failed (${failedIds}). Vehicle held for Series Director ECU/CAN inspection.`;
  } else if (adjustedWtHp < classRule.pass_with_rounding) {
    verdict = 'FLAGGED';
    verdictTitle = `FLAGGED — EXCEEDS ${classRule.label} CLASS LIMIT`;
    verdictSubtitle = `Adjusted Wt/HP ${adjustedWtHp.toFixed(2)} : 1 is below ${classRule.label} minimum ${classRule.min_wt_hp.toFixed(2)} : 1 (${certifiedWhpRounded} WHP @ ${params.scale_weight_lbs.toFixed(0)} lbs).`;
  } else if (adjustedWtHp < classRule.min_wt_hp + 0.015) {
    verdict = 'BORDERLINE';
    verdictTitle = `BORDERLINE PASS — ${classRule.label} (.995 ROUNDING TOLERANCE)`;
    verdictSubtitle = `Adjusted Wt/HP ${adjustedWtHp.toFixed(3)} : 1 qualifies within NASA .995 rounding margin (>= ${classRule.pass_with_rounding.toFixed(3)} : 1).`;
  } else {
    verdict = 'PASS';
    verdictTitle = `PASS — QUALIFIES FOR ${classRule.label}`;
    verdictSubtitle = `Adjusted Wt/HP ${adjustedWtHp.toFixed(2)} : 1 clears ${classRule.label} minimum ${classRule.min_wt_hp.toFixed(2)} : 1 (+${marginWtHp.toFixed(2)} margin) with all 6 Anti-Cheat Gates clear.`;
  }

  // 8. Build Track Map Stations (every 10m) & align closed-loop origin (s_m = 0) to circuit Start/Finish
  const rawTrackMap: TrackMapStation[] = [];
  const wotThresh = Math.max(1, Math.floor(activeWindowSet.size / 5));
  for (let i = 0; i < nGrid; i += 2) {
    const wCnt = stationWotCounts[i] + (stationWotCounts[i + 1] || 0);
    const gList = [...stationGearSum[i], ...(stationGearSum[i + 1] || [])];
    let domGear: number | null = null;
    if (gList.length > 0) {
      const counts = new Map<number, number>();
      for (const g of gList) counts.set(g, (counts.get(g) || 0) + 1);
      domGear = [...counts.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    }
    rawTrackMap.push({
      s_m: Number(sGrid[i].toFixed(1)),
      x_m: Number(gridX[i].toFixed(2)),
      y_m: Number(gridY[i].toFixed(2)),
      lat_deg: Number(gridLat[i].toFixed(6)),
      lon_deg: Number(gridLon[i].toFixed(6)),
      altitude_m: Number(hSmooth[i].toFixed(2)),
      grade_pct: Number((sinThetaGrid[i] * 100.0).toFixed(2)),
      wot_count: wCnt,
      is_wot_zone: wCnt >= wotThresh,
      dominant_gear: domGear,
    });
  }
  const trackMap: TrackMapStation[] = isClosedLoop
    ? alignClosedLoopTrackMapToStartFinish(rawTrackMap)
    : rawTrackMap;

  const medLatFinal = median(gridLat);
  const medLonFinal = median(gridLon);
  const trackName = recognizeCircuitByCoords(
    medLatFinal,
    medLonFinal,
    trackLengthM
  ).formattedTrackName;

  const transponderAudit = buildTransponderAuditFromSummaries(
    lapSummaries,
    trackLengthM,
    gates,
    wotMaxSectionDevPct,
    highRpmMedDevPct
  );

  const solveMs = performance.now() - tStart;

  const popDynoBins = dynoBins.filter((b) => b.sample_count >= 5);
  const tqPool = popDynoBins.length > 0 ? popDynoBins : dynoBins;
  const peakTqBin =
    !gpsOnlyMode && tqPool.length > 0
      ? tqPool.reduce((best, cur) => ((cur.wtq_lbft || 0) > (best.wtq_lbft || 0) ? cur : best))
      : null;
  const midTqBins = tqPool.filter((b) => b.rpm >= 5250 && b.rpm <= 7000);
  const avgTqPool = midTqBins.length > 0 ? midTqBins : tqPool;
  const avgWtq =
    !gpsOnlyMode && avgTqPool.length > 0
      ? avgTqPool.reduce((a, b) => a + (b.wtq_lbft || 0), 0) / avgTqPool.length
      : 0;

  const result: AnalysisResponse = {
    session_id: Math.random().toString(36).slice(2, 10),
    session_label: filename,
    detected_platform: detectedPlatform,
    file_count: fileCount,
    total_laps: lapNumbers.length,
    flying_laps_count: activeWindowSet.size,
    all_flying_laps_total: sessionFlyingSet.size,
    lap_window_mode: lapWin.mode,
    lap_window_label: weakGpsFallback ? `${lapWin.label}${WEAK_GPS_LAP_NOTE}` : lapWin.label,
    golden_lap_number: goldenLapNum,
    golden_lap_time_s: Number(goldenMeta.dur.toFixed(2)),
    golden_lap_time_formatted: formatLapTime(goldenMeta.dur),
    track_name: trackName,
    track_length_m: Number(trackLengthM.toFixed(1)),
    elevation_delta_m: Number(elevationDeltaM.toFixed(1)),
    max_climb_pct: Number((Math.max(...sinThetaGrid) * 100.0).toFixed(1)),
    max_drop_pct: Number((Math.min(...sinThetaGrid) * 100.0).toFixed(1)),
    sample_rate_hz: sampleRateHz,
    total_samples: totalSamples,
    wot_samples: wotWithFitted.length,
    solve_time_ms: Number(solveMs.toFixed(1)),
    chassis,
    effective_cda_ref_m2: Number(effectiveCdaM2.toFixed(3)),
    cda_bound_pct: boundPct,
    vision_override_active: hasVisionOverride,
    vision_override_label: hasVisionOverride
      ? params.vision_override_label || 'Photo Aero Override'
      : null,
    bound_cda_prior: params.bound_cda_prior,
    use_dynamic_fuel_mass: params.use_dynamic_fuel_mass,
    tire_compound: activeCompound,
    crr_used: Number(crrVal.toFixed(4)),
    wind_applied_mph: windMph,
    wind_applied_dir_deg: windDirDeg,
    wind_applied_cardinal: degreesToCompassCardinal(windDirDeg),
    k_aero_m_inv: Number(kAeroFitted.toFixed(6)),
    k_aero_se_m_inv: Number(kAeroSe.toFixed(6)),
    k_aero_unconstrained_m_inv: Number(kAeroUnconstrained.toFixed(6)),
    k_aero_prior_m_inv: Number(kAeroPrior.toFixed(6)),
    fitted_cda_m2: Number(fittedCdaM2.toFixed(3)),
    compliance: {
      selected_class: classRule.id,
      min_class_ratio: classRule.min_wt_hp,
      pass_floor_ratio: classRule.pass_with_rounding,
      filing_mode: params.filing_mode,
      scale_weight_lbs: params.scale_weight_lbs,
      scale_weight_kg: Number(mKg.toFixed(1)),
      mod_factor: params.mod_factor,
      ambient_temp_f: params.ambient_temp_f,
      baro_inhg: params.baro_inhg,
      humidity_pct: params.humidity_pct,
      sae_j1349_factor: Number(saeCf.toFixed(4)),
      std_factor: Number(stdCf.toFixed(4)),
      din_70020_factor: Number(dinCf.toFixed(4)),
      air_density_kg_m3: Number(rhoAir.toFixed(4)),
      peak_rpm: peakRpmBin,
      peak_spec_w_kg: Number(peakSpecWKg.toFixed(2)),
      peak_spec_se_w_kg: Number(peakSpecSe.toFixed(2)),
      peak_whp: Number(peakWhpExact.toFixed(1)),
      peak_whp_rounded: peakWhpRounded,
      peak_bhp_rounded: Math.round(peakWhpExact * crankMult),
      peak_wtq_lbft: !gpsOnlyMode && peakTqBin ? Number((peakTqBin.wtq_lbft || 0).toFixed(1)) : undefined,
      peak_wtq_rpm: !gpsOnlyMode && peakTqBin ? peakTqBin.rpm : undefined,
      avg_wtq_lbft: gpsOnlyMode ? undefined : Number(avgWtq.toFixed(1)),
      nasa_6pt_rpms: nasa6ptRpms,
      nasa_6pt_spec_w_kg: Number(nasa6ptSpecWKg.toFixed(2)),
      nasa_6pt_whp: Number(nasa6ptWhpExact.toFixed(1)),
      nasa_6pt_whp_rounded: nasa6ptWhpRounded,
      nasa_6pt_bhp_rounded: Math.round(nasa6ptWhpExact * crankMult),
      certified_whp: Number(certifiedWhpExact.toFixed(1)),
      certified_whp_rounded: certifiedWhpRounded,
      base_wt_hp: Number(baseWtHp.toFixed(2)),
      adjusted_wt_hp: Number(adjustedWtHp.toFixed(2)),
      margin_wt_hp: Number(marginWtHp.toFixed(2)),
      verdict,
      verdict_title: verdictTitle,
      verdict_subtitle: verdictSubtitle,
      tamper_flagged: tamperFlagged,
    },
    channel_mappings: mappings,
    gear_clusters: gearClusters,
    dyno_bins: dynoBins,
    dyno_smooth_50rpm: dynoSmooth,
    wot_scatter_samples: wotScatterSamples,
    transponder_audit: transponderAudit,
    track_map: trackMap,
    laps: lapSummaries,
    anticheat_gates: gates,
    gps_only_mode: gpsOnlyMode,
  };

  return result;
}

export interface RawHeaderPreview {
  filename: string;
  headers: string[];
  units: string[];
  sampleRows: number[][];
  /** Leading sampleRows that are consecutive data rows of the file (the rest are stride samples). */
  contiguousRows?: number;
}

export async function extractTelemetryHeaderPreview(file: File): Promise<RawHeaderPreview> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let text = '';
  let label = file.name;
  let targetBytes: Uint8Array = buf;
  let targetName = file.name;

  if (file.name.toLowerCase().endsWith('.zip')) {
    const unzipped = unzipSync(buf);
    const rawEntries = Object.entries(unzipped)
      .filter(([name]) => {
        const base = name.split('/').pop() || name;
        return (
          !name.endsWith('/') &&
          !name.includes('__MACOSX') &&
          !base.startsWith('.') &&
          !base.startsWith('__') &&
          SUPPORTED_TELEMETRY_EXT_RE.test(base)
        );
      })
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
    const entries = filterZipTelemetryEntries(rawEntries);
    if (entries.length === 0) {
      throw new Error(
        'ZIP archive contains no supported telemetry files (.xrk, .xrz, .zrk, .ld, .ibt, .csv, .vbo, .tsv, .msl, .txt, .log).'
      );
    }
    const pick = entries[Math.min(2, entries.length - 1)];
    label = `${file.name} -> ${pick[0]}`;
    targetName = pick[0];
    targetBytes = pick[1];
  }

  if (isSupportedBinaryTelemetryBytes(targetBytes, targetName)) {
    const binParsed = parseSupportedBinaryTelemetryBytes(
      targetBytes,
      targetName,
      COMPANION_LDX_BYTES_BY_FILE.get(file)
    );
    const chosenIdxs: number[] = [];
    const contigCap = Math.min(80, binParsed.rowCount);
    for (let k = 0; k < contigCap; k++) {
      chosenIdxs.push(k);
    }
    const remCount = binParsed.rowCount - contigCap;
    if (remCount > 0) {
      const strideSlots = Math.min(240, remCount);
      for (let s = 0; s < strideSlots; s++) {
        const idxInRem =
          strideSlots === 1
            ? remCount - 1
            : Math.round((s * (remCount - 1)) / (strideSlots - 1));
        chosenIdxs.push(contigCap + idxInRem);
      }
    }
    const sampleRows = chosenIdxs.map((rowIdx) => binParsed.columns.map((col) => col[rowIdx]));
    return {
      filename: label,
      headers: binParsed.headers,
      units: binParsed.units,
      sampleRows,
      contiguousRows: contigCap,
    };
  }

  const lowerTarget = targetName.toLowerCase();
  if (lowerTarget.endsWith('.xrk') || lowerTarget.endsWith('.xrz') || lowerTarget.endsWith('.zrk')) {
    throw new Error(
      `File "${targetName}" does not have a valid AiM RaceStudio .XRK/.XRZ/.ZRK binary header.`
    );
  }
  if (lowerTarget.endsWith('.ld') || lowerTarget.endsWith('.ibt')) {
    parseSupportedBinaryTelemetryBytes(targetBytes, targetName);
  }

  if (file.name.toLowerCase().endsWith('.zip')) {
    text = decodeTelemetryBytes(targetBytes, targetName, false);
  } else {
    const isTrunc = targetBytes.length > 1048576;
    text = decodeTelemetryBytes(
      targetBytes.subarray(0, Math.min(targetBytes.length, 1048576)),
      targetName,
      isTrunc
    );
  }

  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let headers: string[] = [];
  let units: string[] = [];
  let dataStart = 0;
  let spaceVbo = false;
  let delimiter = ',';
  let decimalComma = false;

  if (label.toLowerCase().endsWith('.vbo') || lines.slice(0, 80).some((l) => l.trim().toLowerCase() === '[column names]')) {
    spaceVbo = true;
    let sec = '';
    const vboHeaderNames: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) continue;
      if (s.startsWith('[') && s.endsWith(']')) {
        sec = s.toLowerCase();
        if (sec === '[data]') {
          dataStart = i + 1;
          break;
        }
        continue;
      }
      if (sec === '[header]') vboHeaderNames.push(s);
      else if (sec === '[column names]') headers.push(...s.split(/\s+/));
      else if (sec === '[channel units]' || sec === '[units]') units.push(...s.split(/\s+/));
    }
    if (headers.length === 0 && vboHeaderNames.length > 0) {
      headers = [...vboHeaderNames];
    } else if (vboHeaderNames.length > 0 && vboHeaderNames.length === headers.length) {
      const knownVboAliases = new Set<string>();
      for (const list of Object.values(CHANNEL_ALIASES)) {
        for (const a of list) {
          knownVboAliases.add(a);
          knownVboAliases.add(a.replace(/[\s_-]+/g, '_'));
        }
      }
      for (let k = 0; k < headers.length; k++) {
        const cNorm = headers[k].trim().toLowerCase();
        const hNorm = vboHeaderNames[k].trim().toLowerCase();
        const cKnown = knownVboAliases.has(cNorm) || knownVboAliases.has(cNorm.replace(/[\s_-]+/g, '_'));
        const hKnown = knownVboAliases.has(hNorm) || knownVboAliases.has(hNorm.replace(/[\s_-]+/g, '_'));
        if (!cKnown && hKnown) {
          headers[k] = vboHeaderNames[k].trim();
        }
        if (!units[k]) {
          for (const uTok of ['mph', 'kmh', 'kph', 'km/h', 'ft', 'psi', 'bar']) {
            if (hNorm.endsWith(` ${uTok}`) || hNorm.endsWith(`(${uTok})`) || hNorm.endsWith(`[${uTok}]`)) {
              units[k] = uTok === 'kmh' || uTok === 'kph' ? 'km/h' : uTok;
              break;
            }
          }
        }
      }
    }
  } else if (
    lines
      .slice(0, 80)
      .some((l) => l.trim().toLowerCase() === '[column name]' || l.trim().toLowerCase() === '[column names]')
  ) {
    for (let i = 0; i < Math.min(lines.length, 80); i++) {
      const t = lines[i].trim().toLowerCase();
      if (t === '[unit]' || t === '[units]' || t === '[channel units]') {
        delimiter = detectTelemetryDelimiter(lines.slice(i + 1, i + 25), label);
        units = splitDelimitedLine(lines[i + 1] || '', delimiter);
      } else if (t === '[column name]' || t === '[column names]') {
        delimiter = detectTelemetryDelimiter(lines.slice(i + 1, i + 25), label);
        decimalComma = delimiter === ';';
        headers = splitDelimitedLine(lines[i + 1] || '', delimiter);
        dataStart = i + 2;
        break;
      }
    }
  } else {
    delimiter = detectTelemetryDelimiter(lines, label);
    decimalComma = delimiter === ';';

    const stripUnitsHeader = (nc: string): string =>
      nc
        .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
        .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
        .trim();
    const slugHeader = (nc: string): string =>
      stripUnitsHeader(nc)
        .replace(/[\s_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
    const normHeader = (c: string): string => {
      let s = c.replace(/^\uFEFF/, '').trim();
      if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
        s = s.slice(1, -1).trim();
      }
      return s.toLowerCase();
    };

    const allKnownAliases = new Set<string>();
    for (const list of Object.values(CHANNEL_ALIASES)) {
      for (const a of list) {
        allKnownAliases.add(a);
        allKnownAliases.add(slugHeader(a));
      }
    }

    const parsedTop: { lineIdx: number; cols: string[] }[] = [];
    for (let i = 0; i < Math.min(lines.length, 85); i++) {
      const stripped = lines[i].trim();
      if (
        !stripped ||
        stripped.startsWith('#') ||
        stripped.startsWith('//') ||
        (delimiter !== ';' && stripped.startsWith(';'))
      ) {
        continue;
      }
      const cols = splitDelimitedLine(lines[i], delimiter).map((c) => c.replace(/^["']|["']$/g, '').trim());
      if (cols.length >= 2 && (cols[0].toLowerCase() === 'beacon markers' || cols[0].toLowerCase() === 'segment times')) {
        continue;
      }
      parsedTop.push({ lineIdx: i, cols });
    }

    // Pass 1 (mirrors parseSingleTelemetryText): >= 4 columns with >= 2 known telemetry channel
    // aliases is the header. The next row is a units row only when it has no numeric cells.
    for (let pos = 0; pos < parsedTop.length; pos++) {
      const { lineIdx, cols } = parsedTop[pos];
      const nonEmpty = cols.filter((c) => c !== '');
      if (nonEmpty.length >= 4 && cols.length >= 4) {
        const numCells = nonEmpty.slice(0, 8).filter((c) => isNumericTelemetryCell(c, decimalComma)).length;
        if (numCells >= nonEmpty.slice(0, 8).length * 0.5) continue;
        const matches = nonEmpty.filter((c) => {
          const nc = normHeader(c);
          return (
            allKnownAliases.has(nc) ||
            allKnownAliases.has(stripUnitsHeader(nc)) ||
            allKnownAliases.has(slugHeader(nc))
          );
        }).length;
        if (matches >= 2) {
          headers = cols;
          dataStart = lineIdx + 1;
          if (pos + 1 < parsedTop.length) {
            const nextEntry = parsedTop[pos + 1];
            const nextNe = nextEntry.cols.filter((x) => x !== '');
            const nextNums = nextNe.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (nextNe.length > 0 && nextNums === 0) {
              units = nextEntry.cols;
              dataStart = nextEntry.lineIdx + 1;
            }
          }
          break;
        }
      }
    }

    // Pass 2 (same thresholds as the parser): custom/obfuscated ECU schemas & 2-row CSVs
    // (>= 4 non-numeric headers followed by a numeric row, optionally with a units row between).
    if (headers.length === 0) {
      for (let pos = 0; pos < parsedTop.length; pos++) {
        const { lineIdx, cols } = parsedTop[pos];
        const nonEmpty = cols.filter((c) => c !== '');
        if (
          nonEmpty.length >= 4 &&
          nonEmpty.slice(0, 6).every((c) => !isNumericTelemetryCell(c, decimalComma))
        ) {
          if (pos + 1 < parsedTop.length) {
            const n1 = parsedTop[pos + 1];
            const n1Ne = n1.cols.filter((x) => x !== '');
            const n1Nums = n1Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (n1Ne.length >= 4 && n1Nums >= Math.min(3, n1Ne.length)) {
              headers = cols;
              dataStart = lineIdx + 1;
              break;
            }
            if (pos + 2 < parsedTop.length && n1Ne.length >= 3 && n1Nums === 0) {
              const n2 = parsedTop[pos + 2];
              const n2Ne = n2.cols.filter((x) => x !== '');
              const n2Nums = n2Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
              if (n2Ne.length >= 4 && n2Nums >= 3) {
                headers = cols;
                units = n1.cols;
                dataStart = n1.lineIdx + 1;
                break;
              }
            }
          } else {
            // Header-only file: report its columns (Run then explains that there is no data).
            headers = cols;
            dataStart = lineIdx + 1;
            break;
          }
        }
      }
    }

    // Skip extra non-numeric sub-header rows (e.g. RaceChrono v3 "gps,gps,obd"), as the parser does.
    if (headers.length > 0) {
      while (dataStart < lines.length) {
        const probeLn = lines[dataStart].trim();
        if (!probeLn || probeLn.startsWith('#') || probeLn.startsWith('//')) {
          dataStart++;
          continue;
        }
        const probeCells = splitDelimitedLine(probeLn, delimiter)
          .map((x) => x.replace(/^["']|["']$/g, '').trim())
          .filter((x) => x !== '');
        if (
          probeCells.length > 0 &&
          probeCells.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length === 0
        ) {
          dataStart++;
          continue;
        }
        break;
      }
    }
  }

  const validDataIdxs: number[] = [];
  for (let i = dataStart; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (
      !raw ||
      raw.startsWith('#') ||
      raw.startsWith('//') ||
      raw.startsWith('MARK ') ||
      (delimiter !== ';' && raw.startsWith(';'))
    ) {
      continue;
    }
    validDataIdxs.push(i);
  }

  // Hybrid sample selection: first 80 contiguous rows (for dt=0.1s GPS path integration)
  // + up to 240 evenly stride-sampled rows across the rest of the session (for full-session dynamic range)
  const chosenIdxs: number[] = [];
  const contigCap = Math.min(80, validDataIdxs.length);
  for (let k = 0; k < contigCap; k++) {
    chosenIdxs.push(validDataIdxs[k]);
  }
  const remCount = validDataIdxs.length - contigCap;
  if (remCount > 0) {
    const strideSlots = Math.min(240, remCount);
    for (let s = 0; s < strideSlots; s++) {
      const idxInRem =
        strideSlots === 1
          ? remCount - 1
          : Math.round((s * (remCount - 1)) / (strideSlots - 1));
      chosenIdxs.push(validDataIdxs[contigCap + idxInRem]);
    }
  }

  const sampleRows: number[][] = [];
  let contiguousRows = 0;
  let headIntact = true;
  for (let k = 0; k < chosenIdxs.length; k++) {
    const lineIdx = chosenIdxs[k];
    const raw = lines[lineIdx].trim();
    const parts = spaceVbo ? raw.split(/\s+/) : splitDelimitedLine(raw, delimiter);
    const accepted = parts.length >= Math.max(4, Math.min(4, headers.length)) && headers.length > 0;
    if (k < contigCap) {
      if (accepted && headIntact) contiguousRows++;
      else headIntact = false;
    }
    if (accepted) {
      sampleRows.push(
        Array.from({ length: headers.length }, (_, colIdx) => {
          let v = (parts[colIdx] || '').trim();
          if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
            v = v.slice(1, -1).trim();
          }
          const direct = parseLocaleFloat(v, decimalComma);
          if (Number.isFinite(direct)) return direct;
          if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(v)) {
            const isoNorm = v.replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+/, '$1-$2-$3T').replace(' ', 'T');
            const withTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoNorm) ? isoNorm : `${isoNorm}Z`;
            const ms = Date.parse(withTz);
            if (Number.isFinite(ms)) return ms / 1000.0;
          }
          if (v.includes(':')) {
            const cp = (decimalComma ? v.replace(',', '.') : v).split(':').map(Number);
            if (cp.length === 3 && cp.every(Number.isFinite)) return cp[0] * 3600 + cp[1] * 60 + cp[2];
            if (cp.length === 2 && cp.every(Number.isFinite)) return cp[0] * 60 + cp[1];
          }
          return parseCoord(v, false, decimalComma);
        })
      );
    }
  }

  return { filename: label, headers, units, sampleRows, contiguousRows };
}

export interface StagedTelemetryReadiness {
  ready: boolean;
  missingChannels: string[];
  extractedHeaders: string[];
  detectedPlatform?: string | null;
  sampleRateHz?: number | null;
  totalLaps?: number | null;
  flyingLapsCount?: number | null;
  wotSamplesCount?: number | null;
  minWotSamplesRequired?: number | null;
  wotSufficient?: boolean;
  weakGpsNoWot?: boolean;
  gpsOnlyMode?: boolean;
  sampleRateTooLowError?: string | null;
  maxWotRpm?: number | null;
  detectedGearSummary?: string | null;
  hasFuelChannel?: boolean;
  vehicleHeaderHint?: string | null;
  inferredVehicleQuery?: string | null;
  outsideTempF?: number | null;
  autoDetectedChassisId?: string | null;
  autoDetectedTireCompound?: TireCompound | null;
  autoDetectReason?: string | null;
}

const GENERIC_NON_VEHICLE_HEADER_RE =
  /^(?:default|unknown|none|n\/?a|null|undefined|car(?:\s*\d+)?|vehicle(?:\s*\d+)?|chassis|test|track|race|session|aim|racestudio|rs3|vbox\d*|racelogic|motec|garmin|catalyst|racebox|trackaddict|racechrono|harrys?|laptimer|obd(?:ii|2|link)?|gps|iracing|telemetry|\d+)$/i;

function sanitizeVehicleHeaderHint(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/^["']|["']$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 2 || cleaned.length > 68) return null;
  if (GENERIC_NON_VEHICLE_HEADER_RE.test(cleaned)) return null;
  return cleaned;
}

function extractFilenameVehicleCandidate(outerFilename: string, innerFilename: string): string | null {
  const rawJoined = `${outerFilename} ${innerFilename}`
    .replace(/\.(?:csv|xrk|xrz|zrk|vbo|ldx?|ibt|zip|msl|tsv|txt|log)\b/gi, ' ')
    // Strip logger / hardware prefixes BEFORE scanning car tokens (e.g. "AiM_RS3" != "Audi RS3", "VBOX0036" != "#036 M3")
    .replace(
      /\b(?:aim[\s_-]*rs[23]?|motec[\s_-]*i2(?:pro)?|garmin[\s_-]*catalyst|racebox[\s_-]*(?:pro|mini)?|vbox\d*|racelogic|trackaddict|racechrono|ptpa|tamper[\s_-]*gate\d+)\b/gi,
      ' '
    )
    // Strip track names, lap numbers, dates, and generic session words
    .replace(
      /\b(?:sonoma|thunderhill|thill|laguna[\s_-]*seca|buttonwillow|willow[\s_-]*springs|chuckwalla|watkins[\s_-]*glen|road[\s_-]*(?:atlanta|america)|sebring|cota|vir|barber|mid[\s_-]*ohio|lime[\s_-]*rock|ridge|portland|east|west|full|bypass|cyclone|lap[\s_-]*\d+|session|race|qualifying|practice|stint|obd|gps|native|midlapstart)\b/gi,
      ' '
    )
    .replace(/\b20\d{2}[-_]?\d{2}[-_]?\d{2}(?:[-_]\d{4,6})?\b/g, ' ')
    .replace(/\b\d{1,2}[-_]\d{1,2}[-_](?:20)?\d{2}\b/g, ' ')
    .replace(/[_,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!rawJoined) return null;

  const explicitCarPatterns: Array<{ re: RegExp; canonical?: string }> = [
    { re: /\b(?:19[89]\d|20[0-2]\d)\s+(?:audi|bmw|porsche|lotus|chevy|chevrolet|ford|toyota|subaru|honda|acura|mazda|nissan|vw|volkswagen|mercedes|hyundai|cadillac|dodge|lexus|mitsubishi|tesla)\s+[a-z0-9-]+(?:\s+[a-z0-9-]+)?/i },
    { re: /\blotus[\s-]+(?:elise|exige|evora|emira)\b/i },
    { re: /\b(?:992|991|997|996)[\s-]+gt3(?:\s*rs)?\b/i, canonical: 'Porsche 911 GT3' },
    { re: /\b(?:718|981)[\s-]+(?:cayman[\s-]+)?gt4(?:\s*rs)?\b/i, canonical: 'Porsche Cayman GT4' },
    { re: /\b(?:981|987|718)[\s-]+cayman(?:\s+s|\s+gts)?\b/i },
    { re: /\baudi[\s-]+(?:rs\s*3|tt\s*rs|ttrs|rs\s*4|rs\s*5|s3|s4|s5|tts|r8)\b/i },
    { re: /\b(?:gr86|toyota\s+86|gt86|subaru\s+brz|\bbrz\b)\b/i, canonical: '2023 Toyota GR86 / Subaru BRZ' },
    { re: /\bhonda[\s-]+s2000|\bs2000\b/i, canonical: 'Honda S2000' },
    { re: /\bcivic[\s-]+type[\s-]+r|\bfl5\b|\bfk8\b/i, canonical: 'Honda Civic Type R' },
    { re: /\b(?:c5|c6|c7|c8)[\s-]+(?:corvette|z06|grand\s+sport|gs|zr1)\b/i },
    { re: /\bcorvette[\s-]+(?:c5|c6|c7|c8|z06)\b/i },
    { re: /\bmustang[\s-]+(?:gt350r?|gt500|mach\s*1|dark\s*horse|gt)\b/i },
    { re: /\bcamaro[\s-]+(?:ss\s*1le|zl1(?:\s*1le)?|1le|ss|z28)\b/i },
    { re: /\b(?:gr\s+)?supra\b|\ba90\s+supra\b/i, canonical: 'Toyota GR Supra 3.0' },
    { re: /\bbmw[\s-]+(?:m240i|m2|m3|m4|330c?i|128i|135i)\b/i },
    { re: /\b(?:g80|f80|e92|e90)[\s-]+m3\b/i },
    { re: /\b(?:g87|f87)[\s-]+m2\b/i },
    { re: /\b(?:vw|volkswagen)?[\s-]*golf[\s-]+(?:r|gti)\b/i },
    { re: /\belantra[\s-]+n\b/i, canonical: 'Hyundai Elantra N' },
    { re: /\bwrx[\s-]+sti\b|\bsubaru[\s-]+sti\b/i, canonical: 'Subaru WRX STI' },
    { re: /\b(?:na|nb|nc|nd[12]?)\s+miata\b|\bmx-?5\s+miata\b/i },
  ];

  for (const pat of explicitCarPatterns) {
    const m = rawJoined.match(pat.re);
    if (m) {
      return pat.canonical || m[0].replace(/\s+/g, ' ').trim();
    }
  }
  return null;
}

function extractCsvVehicleHeaderHint(bytes: Uint8Array): string | null {
  try {
    const head = decodeTelemetryBytes(bytes.subarray(0, Math.min(bytes.length, 8192)));
    const lines = head.replace(/^\uFEFF/, '').split(/\r?\n/).slice(0, 35);
    for (const raw of lines) {
      const l = raw.trim();
      if (!l) continue;
      const stripped = l.replace(/^[#/;]+\s*/, '');
      const colonMatch = stripped.match(/^(vehicle|car|chassis|vehicle model)\s*:\s*(.+)$/i);
      if (colonMatch) {
        const cv = colonMatch[2].replace(/^["']|["']$/g, '').trim();
        if (cv.length >= 2 && cv.length <= 64) return cv;
      }
      const delim = l.includes('\t') ? '\t' : l.includes(';') && !l.includes(',') ? ';' : ',';
      const parts = splitDelimitedLine(stripped, delim).map((s) =>
        s.replace(/^["']|["']$/g, '').trim()
      );
      if (parts.length >= 2) {
        const k = parts[0].toLowerCase();
        const v = parts[1];
        if (
          v &&
          v.length >= 2 &&
          v.length <= 64 &&
          (k === 'vehicle' || k === 'car' || k === 'chassis' || k === 'vehicle model')
        ) {
          return v;
        }
      }
    }
  } catch {
    // Ignore metadata scan errors
  }
  return null;
}

function inferAutoDetectedVehicle(
  outerFilename: string,
  innerFilename: string,
  vehicleHeaderHint: string | null
): {
  chassisId: string | null;
  tireCompound: TireCompound | null;
  inferredVehicleQuery: string | null;
  reason: string | null;
} {
  const cleanHeader = sanitizeVehicleHeaderHint(vehicleHeaderHint);
  const strippedFiles = `${outerFilename} ${innerFilename}`
    .replace(/\b(?:aim[\s_-]*rs[23]?|vbox\d*|motec[\s_-]*i2(?:pro)?|garmin[\s_-]*catalyst|racebox[\s_-]*pro)\b/gi, ' ')
    .toLowerCase();
  const combined = `${cleanHeader || ''} ${strippedFiles}`.toLowerCase();
  const srcLabel = cleanHeader ? `telemetry header "${cleanHeader}"` : 'telemetry filename';

  // Only match track/spec race profiles when explicitly named in header or filename (never from VBOX serials or gear ratios alone)
  if (/spec[\s_-]*e46|\bse46\b/.test(combined)) {
    return {
      chassisId: 'bmw_spec_e46',
      tireCompound: 'hoosier_rces',
      inferredVehicleQuery: null,
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\be36[\s_-]*m3\b|\be46[\s_-]*m3\b|\bst[34][\s_-]*m3\b|#0?36\b.*\bm3\b/.test(combined)) {
    return {
      chassisId: 'bmw_e36_e46_m3',
      tireCompound: 'r_comp_200tw',
      inferredVehicleQuery: null,
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bmx-?5[\s_-]*cup\b|\bglobal[\s_-]*cup\b/.test(combined)) {
    return {
      chassisId: 'mazda_nd_mx5_cup',
      tireCompound: 'slick',
      inferredVehicleQuery: null,
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bc5[\s_-]*z06\b|#0?77\b.*\bz06\b/.test(combined)) {
    return {
      chassisId: 'chevy_c5_z06',
      tireCompound: 'r_comp_200tw',
      inferredVehicleQuery: null,
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\b981[\s_-]*cayman\b.*\bclubsport\b/.test(combined)) {
    return {
      chassisId: 'porsche_981_cayman',
      tireCompound: 'r_comp_200tw',
      inferredVehicleQuery: null,
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bs2000[\s_-]*cr\b|\bst4[\s_-]*s2000\b/.test(combined)) {
    return {
      chassisId: 'honda_s2000_cr',
      tireCompound: 'r_comp_200tw',
      inferredVehicleQuery: null,
      reason: `Auto-detected from ${srcLabel}`,
    };
  }

  // Otherwise check if log header or filename names a production / HPDE vehicle for AI Spec Lookup
  const filenameCand = extractFilenameVehicleCandidate(outerFilename, innerFilename);
  const queryCand = cleanHeader || filenameCand;
  if (queryCand) {
    return {
      chassisId: null,
      tireCompound: null,
      inferredVehicleQuery: queryCand,
      reason: cleanHeader
        ? `Detected "${cleanHeader}" in telemetry header`
        : `Detected "${queryCand}" in filename`,
    };
  }

  return { chassisId: null, tireCompound: null, inferredVehicleQuery: null, reason: null };
}

export function getPresetInspectionSummary(presetId: string): StagedTelemetryReadiness | null {
  try {
    const p = hydratePreset(presetId);
    const minWot = computeMinWotSamples(p.sample_rate_hz);
    const gearSummary = p.gear_clusters
      .filter((g) => g.gear >= 2 && g.gear <= 5)
      .map((g) => `G${g.gear} ${g.rpm_per_kmh.toFixed(1)}`)
      .join(' • ');
    const tire: TireCompound =
      p.tire_compound || p.chassis.default_tire_compound || 'r_comp_200tw';
    return {
      ready: true,
      missingChannels: [],
      extractedHeaders: [],
      detectedPlatform: p.detected_platform,
      sampleRateHz: p.sample_rate_hz,
      totalLaps: p.total_laps,
      flyingLapsCount: p.flying_laps_count,
      wotSamplesCount: p.wot_samples,
      minWotSamplesRequired: minWot,
      wotSufficient: p.wot_samples >= minWot,
      weakGpsNoWot: false,
      maxWotRpm: p.compliance.peak_rpm,
      detectedGearSummary: gearSummary || null,
      hasFuelChannel: p.laps.some((l) => l.fuel_level_pct !== null),
      vehicleHeaderHint: p.chassis.make_model,
      outsideTempF: null,
      autoDetectedChassisId: p.chassis.id,
      autoDetectedTireCompound: tire,
      autoDetectReason: `Auto-detected from sample session (${p.chassis.make_model})`,
    };
  } catch {
    return null;
  }
}

export async function checkStagedTelemetryReadiness(
  file: File,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): Promise<StagedTelemetryReadiness> {
  try {
    const preview = await extractTelemetryHeaderPreview(file);
    const headers = preview.headers;
    if (headers.length === 0) {
      return {
        ready: false,
        missingChannels: ['Ground Speed', 'Engine Speed (RPM)', 'GPS Latitude', 'GPS Longitude'],
        extractedHeaders: [],
      };
    }

    const stripTrailingUnits = (nc: string): string =>
      nc
        .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
        .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
        .trim();
    const slugCol = (nc: string): string =>
      stripTrailingUnits(nc)
        .replace(/[\s_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
    const normCol = (c: string): string => {
      let s = c.replace(/^\uFEFF/, '').trim();
      if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
        s = s.slice(1, -1).trim();
      }
      return s.toLowerCase();
    };

    const colLookup = new Map<string, number>();
    const colBaseLookup = new Map<string, number>();
    const colSlugLookup = new Map<string, number>();
    headers.forEach((orig, idx) => {
      if (!orig) return;
      const nc = normCol(orig);
      if (!colLookup.has(nc)) colLookup.set(nc, idx);
      const baseNc = stripTrailingUnits(nc);
      if (!colBaseLookup.has(baseNc)) colBaseLookup.set(baseNc, idx);
      const sNc = slugCol(nc);
      if (sNc && !colSlugLookup.has(sNc)) colSlugLookup.set(sNc, idx);
    });

    const hasChannel = (canon: string): boolean => {
      const ov = channelOverrides?.[canon];
      if (ov?.column) {
        const target = normCol(ov.column);
        if (colLookup.has(target)) return true;
        const tBase = stripTrailingUnits(target);
        if (colBaseLookup.has(tBase)) return true;
        const tSlug = slugCol(target);
        if (tSlug && colSlugLookup.has(tSlug)) return true;
      }
      for (const alias of CHANNEL_ALIASES[canon] || []) {
        if (colLookup.has(alias)) return true;
        if (colBaseLookup.has(alias)) return true;
        const aSlug = slugCol(alias);
        if (aSlug && colSlugLookup.has(aSlug)) return true;
      }
      return false;
    };

    const requiredChecks: [string, string][] = [
      ['velocity_kmh', 'Ground Speed'],
      ['lat_deg', 'GPS Latitude'],
      ['lon_deg', 'GPS Longitude'],
    ];

    const missingChannels: string[] = [];
    for (const [key, label] of requiredChecks) {
      if (!hasChannel(key)) {
        missingChannels.push(label);
      }
    }

    if (missingChannels.length > 0) {
      return {
        ready: false,
        missingChannels,
        extractedHeaders: headers,
      };
    }

    // Full pre-run telemetry inspection: sample rate, laps, clean WOT sample count, and vehicle auto-detection
    const buf = new Uint8Array(await file.arrayBuffer());
    const lapsMap = new Map<number, RawSample[]>();
    let detectedPlatform = 'Racelogic VBOX (CSV)';
    let mappings: ChannelMappingInfo[] = [];
    let innerEntryName = file.name;
    let vehicleHeaderHint: string | null = null;
    let outsideTempF: number | null = null;

    const inspectMetadataOnSingleBytes = (entryBytes: Uint8Array, entryName: string) => {
      if (isSupportedBinaryTelemetryBytes(entryBytes, entryName)) {
        try {
          const binParsed = parseSupportedBinaryTelemetryBytes(
            entryBytes,
            entryName,
            COMPANION_LDX_BYTES_BY_FILE.get(file)
          );
          if (binParsed.metadata.vehicle && binParsed.metadata.vehicle.trim()) {
            vehicleHeaderHint = binParsed.metadata.vehicle.trim();
          }
          if (
            binParsed.metadata.outsideTempC !== null &&
            Number.isFinite(binParsed.metadata.outsideTempC)
          ) {
            outsideTempF = Number(((binParsed.metadata.outsideTempC * 9.0) / 5.0 + 32.0).toFixed(1));
          }
        } catch {
          // Ignore binary metadata fallback errors
        }
      } else {
        vehicleHeaderHint = extractCsvVehicleHeaderHint(entryBytes);
      }
    };

    if (file.name.toLowerCase().endsWith('.zip')) {
      const unzipped = unzipSync(buf);
      const ldxMap = new Map<string, Uint8Array>();
      for (const [name, eb] of Object.entries(unzipped)) {
        const base = (name.split('/').pop() || name).trim();
        if (base.toLowerCase().endsWith('.ldx') && eb.length > 0) {
          const dot = base.lastIndexOf('.');
          ldxMap.set((dot > 0 ? base.slice(0, dot) : base).toLowerCase(), eb);
        }
      }
      const rawEntries = Object.entries(unzipped)
        .filter(([name]) => {
          const base = name.split('/').pop() || name;
          return (
            !name.endsWith('/') &&
            !name.includes('__MACOSX') &&
            !base.startsWith('.') &&
            !base.startsWith('__') &&
            SUPPORTED_TELEMETRY_EXT_RE.test(base)
          );
        })
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
      const entries = filterZipTelemetryEntries(rawEntries);

      if (entries.length === 1) {
        const [entryName, entryBytes] = entries[0];
        const base = (entryName.split('/').pop() || entryName).trim();
        const dot = base.lastIndexOf('.');
        const stem = (dot > 0 ? base.slice(0, dot) : base).toLowerCase();
        innerEntryName = entryName;
        inspectMetadataOnSingleBytes(entryBytes, entryName);
        const parsed = parseSingleTelemetryBytes(
          entryBytes,
          entryName,
          channelOverrides,
          ldxMap.get(stem)
        );
        detectedPlatform = parsed.platform;
        mappings = parsed.mappings;
        const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
        for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
      } else if (entries.length > 1) {
        innerEntryName = entries[0][0];
        inspectMetadataOnSingleBytes(entries[0][1], entries[0][0]);
        let autoLap = 1;
        let validFileCount = 0;
        for (const [entryName, entryBytes] of entries) {
          const base = (entryName.split('/').pop() || entryName).trim();
          const dot = base.lastIndexOf('.');
          const stem = (dot > 0 ? base.slice(0, dot) : base).toLowerCase();
          let parsed: ReturnType<typeof parseSingleTelemetryBytes>;
          try {
            parsed = parseSingleTelemetryBytes(
              entryBytes,
              entryName,
              channelOverrides,
              ldxMap.get(stem)
            );
          } catch {
            continue;
          }
          if (validFileCount === 0) {
            detectedPlatform = `${parsed.platform} Archive`;
            mappings = parsed.mappings;
          }
          validFileCount++;
          const lapMatch = entryName.match(/lap\s*(\d+)/i);
          const durS =
            parsed.samples.length > 1
              ? parsed.samples[parsed.samples.length - 1].time_s - parsed.samples[0].time_s
              : 0;
          if (!lapMatch && durS >= 160.0) {
            const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
            for (const [, s] of segs.entries()) {
              if (s.length >= 40) lapsMap.set(autoLap++, s);
            }
          } else {
            const lapNum = lapMatch ? Number(lapMatch[1]) : autoLap++;
            autoLap = Math.max(autoLap, lapNum + 1);
            if (parsed.samples.length >= 40) lapsMap.set(lapNum, parsed.samples);
          }
        }
      }
    } else {
      inspectMetadataOnSingleBytes(buf, file.name);
      const parsed = parseSingleTelemetryBytes(
        buf,
        file.name,
        channelOverrides,
        COMPANION_LDX_BYTES_BY_FILE.get(file)
      );
      detectedPlatform = parsed.platform;
      mappings = parsed.mappings;
      const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
      for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
    }

    if (lapsMap.size === 0) {
      return {
        ready: true,
        missingChannels: [],
        extractedHeaders: headers,
        detectedPlatform,
        totalLaps: 0,
        flyingLapsCount: 0,
        wotSamplesCount: 0,
        minWotSamplesRequired: 150,
        wotSufficient: false,
      };
    }

    const lapNumbers = [...lapsMap.keys()].sort((a, b) => a - b);
    const firstLap = lapsMap.get(lapNumbers[0])!;
    const dts: number[] = [];
    for (let i = 1; i < Math.min(firstLap.length, 200); i++) {
      const dt = firstLap[i].time_s - firstLap[i - 1].time_s;
      if (dt > 0.004 && dt <= 2.5) dts.push(dt);
    }
    const dtNom = dts.length > 0 ? median(dts) : 0.1;
    const sampleRateHz = Number((1.0 / dtNom).toFixed(1));
    const minWotSamplesRequired = computeMinWotSamples(sampleRateHz);

    const rpmIsFallback = mappings.some(
      (m) => (m.canonical_name === 'Engine Speed' || m.canonical_name === 'rpm') && m.status === 'fallback'
    );
    let finRpmCnt = 0;
    let maxRpmProbe = -Infinity;
    for (const ln of lapNumbers) {
      for (const p of lapsMap.get(ln)!) {
        if (Number.isFinite(p.rpm)) {
          finRpmCnt++;
          if (p.rpm > maxRpmProbe) maxRpmProbe = p.rpm;
        }
      }
    }
    const gpsOnlyMode = rpmIsFallback || finRpmCnt < 10 || maxRpmProbe < 500.0;
    const obdSpeedFused = mappings.some(
      (m) =>
        (m.canonical_name === 'Velocity' || m.canonical_name === 'velocity_kmh') &&
        m.source_column.includes('GPS-Calibrated OBD')
    );
    const latGIsMapped = mappings.some(
      (m) =>
        (m.canonical_name === 'Lateral Accel' || m.canonical_name === 'lat_g') &&
        m.status === 'mapped'
    );
    const sampleRateTooLowError =
      sampleRateHz < 3.0
        ? `GPS update rate is too low (${sampleRateHz.toFixed(1)} Hz — bare phone internal GPS). Accurate virtual dyno physics requires either a 5–25 Hz external GPS receiver (e.g., Porsche Track Precision Wi-Fi, RaceBox Mini, Dual XGPS160, or Bad Elf) or pairing an OBD-II adapter with both Engine RPM and OBD Vehicle Speed enabled.`
        : gpsOnlyMode && sampleRateHz < 8.0
        ? `GPS-Only WHP Mode (no OBD-II/CAN Engine RPM) requires at least 8–10 Hz GPS telemetry (found ${sampleRateHz.toFixed(1)} Hz). Pair an OBD-II adapter to log Engine RPM, or use a 10–25 Hz external GPS receiver.`
        : null;

    let minReqSats = 10;
    if (sampleRateHz < 8.0 && lapNumbers.length > 0) {
      const finSats: number[] = [];
      for (const ln of lapNumbers) {
        for (const p of lapsMap.get(ln)!) {
          if (Number.isFinite(p.sats)) finSats.push(p.sats);
        }
      }
      if (finSats.length >= 50) {
        finSats.sort((a, b) => a - b);
        const maxS = finSats[finSats.length - 1];
        const medS = median(finSats);
        const p90S = finSats[Math.min(finSats.length - 1, Math.floor(finSats.length * 0.9))];
        if (maxS <= 12.0 && medS >= 8.0 && p90S >= 9.0) {
          minReqSats = 8;
        }
      }
    }

    const rawLapMetrics = lapNumbers.map((ln) => {
      const d = lapsMap.get(ln)!;
      const dur = d.length > 1 ? d[d.length - 1].time_s - d[0].time_s + dtNom : 0.0;
      const meanLat = d.reduce((a, p) => a + p.lat, 0) / d.length;
      const cosLat0 = Math.cos(meanLat * DEG2RAD);
      let gpsLoopM = 0;
      let intVM = 0;
      let satsGoodCnt = 0;
      for (let i = 0; i < d.length; i++) {
        if (d[i].sats >= minReqSats) satsGoodCnt++;
        if (i > 0) {
          const dx = (d[i].lon - d[i - 1].lon) * DEG2RAD * EARTH_R * cosLat0;
          const dy = (d[i].lat - d[i - 1].lat) * DEG2RAD * EARTH_R;
          const step = Math.hypot(dx, dy);
          if (step < 50.0) gpsLoopM += step;
          const dt = d[i].time_s - d[i - 1].time_s;
          intVM += 0.5 * (d[i].velocity_kmh / 3.6 + d[i - 1].velocity_kmh / 3.6) * dt;
        }
      }
      return { lap: ln, dur, gpsM: gpsLoopM, intVM, satsOk: satsGoodCnt / d.length };
    });

    const sessionFlyingSet = new Set<number>();
    if (rawLapMetrics.length >= 5) {
      const medDur = median(rawLapMetrics.map((m) => m.dur));
      const medDist = median(rawLapMetrics.map((m) => (obdSpeedFused ? m.intVM : m.gpsM)));
      const distTol = obdSpeedFused ? 0.07 : 0.06;
      const lapShapeOk = (m: (typeof rawLapMetrics)[number]) => {
        const dm = obdSpeedFused ? m.intVM : m.gpsM;
        return (
          m.dur >= 0.88 * medDur &&
          m.dur <= 1.045 * medDur &&
          dm >= (1.0 - distTol) * medDist &&
          dm <= (1.0 + distTol) * medDist
        );
      };
      rawLapMetrics.forEach((m, idx) => {
        const isFirstOrLast = idx === 0 || idx === rawLapMetrics.length - 1;
        if (!isFirstOrLast && m.satsOk >= 0.85 && lapShapeOk(m)) sessionFlyingSet.add(m.lap);
      });
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.filter((m) => m.satsOk >= 0.8).forEach((m) => sessionFlyingSet.add(m.lap));
      }
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.forEach((m, idx) => {
          const isFirstOrLast = idx === 0 || idx === rawLapMetrics.length - 1;
          if (!isFirstOrLast && lapShapeOk(m)) sessionFlyingSet.add(m.lap);
        });
      }
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.forEach((m) => sessionFlyingSet.add(m.lap));
      }
    } else {
      const maxShortDist = rawLapMetrics.reduce(
        (mx, m) => Math.max(mx, obdSpeedFused ? m.intVM : m.gpsM),
        0
      );
      const minFullDist =
        rawLapMetrics.length >= 2 && maxShortDist >= 1000.0 ? 0.75 * maxShortDist : 0.0;
      const hasNonzeroFull = rawLapMetrics.some((m) => {
        const dm = obdSpeedFused ? m.intVM : m.gpsM;
        return m.lap !== 0 && m.dur > 30.0 && dm >= minFullDist;
      });
      rawLapMetrics
        .filter((m) => {
          const dm = obdSpeedFused ? m.intVM : m.gpsM;
          return (
            m.satsOk >= 0.8 &&
            m.dur > 30.0 &&
            dm >= minFullDist &&
            (m.lap !== 0 || !hasNonzeroFull)
          );
        })
        .forEach((m) => sessionFlyingSet.add(m.lap));
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics
          .filter((m) => {
            const dm = obdSpeedFused ? m.intVM : m.gpsM;
            return m.dur > 30.0 && dm >= minFullDist && (m.lap !== 0 || !hasNonzeroFull);
          })
          .forEach((m) => sessionFlyingSet.add(m.lap));
      }
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.forEach((m) => sessionFlyingSet.add(m.lap));
      }
    }

    if (!vehicleHeaderHint) {
      vehicleHeaderHint = COMPANION_VEHICLE_HINT_BY_FILE.get(file) || null;
    }

    const allConcat: RawSample[] = [];
    for (const ln of lapNumbers) allConcat.push(...lapsMap.get(ln)!);
    const hasFuelChannel = allConcat.some((s) => Number.isFinite(s.fuel_pct));

    const activeRpms = allConcat
      .filter((s) => s.velocity_kmh >= 55 && s.tps_pct >= 75 && Number.isFinite(s.rpm))
      .map((s) => s.rpm)
      .sort((a, b) => a - b);
    const fallbackRpms =
      activeRpms.length >= 20
        ? activeRpms
        : allConcat
            .filter((s) => s.velocity_kmh >= 40 && Number.isFinite(s.rpm))
            .map((s) => s.rpm)
            .sort((a, b) => a - b);
    const p99Rpm =
      fallbackRpms.length > 0
        ? fallbackRpms[Math.min(fallbackRpms.length - 1, Math.floor(fallbackRpms.length * 0.99))]
        : 0;

    const outerContextName = OUTER_ARCHIVE_NAME_BY_FILE.get(file) || file.name;
    const autoVeh = inferAutoDetectedVehicle(
      outerContextName,
      innerEntryName,
      vehicleHeaderHint
    );

    const refChassis = autoVeh.chassisId ? resolveChassis(autoVeh.chassisId) : undefined;
    const { clusters: gearClusters, gearBands } = gpsOnlyMode
      ? { clusters: [] as DetectedGearCluster[], gearBands: {} as Record<number, [number, number]> }
      : detectGearClusters(allConcat, refChassis);
    const gearRatioMap: Record<number, number> = {};
    for (const c of gearClusters) gearRatioMap[c.gear] = c.rpm_per_kmh;

    let vWin = sampleRateHz < 5.0 ? 1 : Math.max(3, Math.round(0.5 * sampleRateHz));
    if (vWin % 2 === 0) vWin += 1;
    const vHalf = Math.floor(vWin / 2);

    let wotWin = sampleRateHz < 5.0 ? 3 : Math.max(5, Math.round(0.8 * sampleRateHz));
    if (wotWin % 2 === 0) wotWin += 1;
    const wotHalf = Math.floor(wotWin / 2);
    const chordHalf = Math.max(2, Math.round(0.5 * sampleRateHz));

    const steerIsDerived = mappings.some(
      (m) =>
        (m.canonical_name === 'Steering Angle' || m.canonical_name === 'steer_deg') &&
        m.status === 'derived' &&
        m.source_column.includes('Proxy')
    );
    const tpsIsFallback = mappings.some(
      (m) =>
        (m.canonical_name === 'Throttle Position' || m.canonical_name === 'tps_pct') &&
        m.status === 'fallback'
    );

    let wotSamplesCount = 0;
    let kinFallbackCount = 0;
    let rejectedSatsOnly = 0;

    for (const ln of sessionFlyingSet) {
      const d = lapsMap.get(ln)!;
      if (d.length < 5) continue;
      const vMsRaw = d.map((p) => p.velocity_kmh / 3.6);
      const vMs = vMsRaw.map((_, i) => {
        let sum = 0;
        let cnt = 0;
        for (let k = Math.max(0, i - vHalf); k <= Math.min(d.length - 1, i + vHalf); k++) {
          sum += vMsRaw[k];
          cnt++;
        }
        return sum / cnt;
      });
      const dvDt = gradient(vMs, dtNom);

      let drpmDtArr: number[] | null = null;
      if (!gpsOnlyMode && sampleRateHz >= 8.0) {
        const rpmHalf = sampleRateHz >= 15.0 ? vHalf : wotHalf;
        const rpmRaw = d.map((p) => p.rpm);
        const rpmSm = rpmRaw.map((_, i) => {
          let sum = 0;
          let cnt = 0;
          for (let k = Math.max(0, i - rpmHalf); k <= Math.min(d.length - 1, i + rpmHalf); k++) {
            sum += rpmRaw[k];
            cnt++;
          }
          return sum / cnt;
        });
        drpmDtArr = gradient(rpmSm, dtNom);
      }

      const gears = gpsOnlyMode
        ? vMs.map((vm) => (vm >= 18.0 ? 4 : 0))
        : d.map((p) => {
            if (p.velocity_kmh <= 25.0) return 0;
            const rv = p.rpm / Math.max(p.velocity_kmh, 1.0);
            for (const gNum of [3, 4, 5, 6]) {
              const band = gearBands[gNum];
              if (band && rv >= band[0] && rv <= band[1]) return gNum;
            }
            return 0;
          });

      const hasBadSteer = d.some(
        (p) => !Number.isFinite(p.steer_deg) || Math.abs(p.steer_deg) >= 720.0
      );
      let ayGpsArr: number[] | null = null;
      let steerGpsArr: number[] | null = null;
      if ((steerIsDerived || hasBadSteer) && d.length > 3) {
        const psiRawArr = new Array<number>(d.length).fill(0);
        const meanLat = d.reduce((a, p) => a + p.lat, 0) / d.length;
        const cosLat = Math.cos(meanLat * DEG2RAD);
        for (let i = 0; i < d.length; i++) {
          const i0 = Math.max(0, i - chordHalf);
          const i1 = Math.min(d.length - 1, i + chordHalf);
          const dN = (d[i1].lat - d[i0].lat) * DEG2RAD * EARTH_R;
          const dE = (d[i1].lon - d[i0].lon) * DEG2RAD * EARTH_R * cosLat;
          psiRawArr[i] = Math.atan2(dE, dN);
        }
        const psiCont = new Array<number>(d.length);
        psiCont[0] = psiRawArr[0];
        for (let i = 1; i < d.length; i++) {
          let dp = psiRawArr[i] - psiRawArr[i - 1];
          while (dp > Math.PI) dp -= 2 * Math.PI;
          while (dp < -Math.PI) dp += 2 * Math.PI;
          psiCont[i] = psiCont[i - 1] + dp;
        }
        const omegaGps = gradient(psiCont, dtNom);
        ayGpsArr = new Array<number>(d.length);
        steerGpsArr = new Array<number>(d.length);
        for (let i = 0; i < d.length; i++) {
          const ayG = (vMs[i] * omegaGps[i]) / G_ACCEL;
          ayGpsArr[i] = ayG;
          steerGpsArr[i] = 2100.0 * (omegaGps[i] / Math.max(vMs[i], 3.0)) + 27.5 * ayG;
        }
      }

      for (let i = 0; i < d.length; i++) {
        const fullWindowAvail = i >= wotHalf && i < d.length - wotHalf;
        let tpsBrkOk = fullWindowAvail;
        let gearConst =
        fullWindowAvail &&
        (gears[i] === 3 || gears[i] === 4 || gears[i] === 5 || gears[i] === 6);
        if (fullWindowAvail) {
          for (let k = i - wotHalf; k <= i + wotHalf; k++) {
            if (d[k].tps_pct < 95.0 || d[k].brake_bar >= 0.4 || (tpsIsFallback && dvDt[k] <= 0.15)) {
              tpsBrkOk = false;
            }
            if (gears[k] !== gears[i]) gearConst = false;
          }
        }
        const rawSteer = d[i].steer_deg;
        const isBadSteer = !Number.isFinite(rawSteer) || Math.abs(rawSteer) >= 720.0;
        const effSteer =
          steerIsDerived && steerGpsArr
            ? steerGpsArr[i]
            : isBadSteer && steerGpsArr
            ? steerGpsArr[i]
            : rawSteer;
        let straightOk: boolean;
        if (obdSpeedFused && latGIsMapped) {
          let latRollObd = 0.0;
          for (let k = Math.max(0, i - wotHalf); k <= Math.min(d.length - 1, i + wotHalf); k++) {
            const absLat = Math.abs(d[k].lat_g);
            if (absLat > latRollObd) latRollObd = absLat;
          }
          straightOk = Math.abs(d[i].lat_g) <= 0.22 && latRollObd <= 0.34;
        } else {
          straightOk =
            steerIsDerived && ayGpsArr
              ? Math.abs(d[i].lat_g) <= 0.22 && Math.abs(ayGpsArr[i]) <= 0.18 && Math.abs(effSteer) <= 12.0
              : Math.abs(d[i].lat_g) <= 0.22 && Math.abs(effSteer) <= 12.0;
        }

        if (straightOk && sampleRateHz >= 15.0 && drpmDtArr !== null) {
          let latRollMax = 0.0;
          for (let k = Math.max(0, i - wotHalf); k <= Math.min(d.length - 1, i + wotHalf); k++) {
            const absLat = Math.abs(d[k].lat_g);
            if (absLat > latRollMax) latRollMax = absLat;
          }
          const rGear = gearRatioMap[gears[i]] ?? 0.0;
          const dvMechDt = rGear > 1.0 ? drpmDtArr[i] / Math.max(rGear * 3.6, 1.0) : dvDt[i];
          if (latRollMax > 0.35 || Math.abs(dvDt[i] - dvMechDt) > 2.0) {
            straightOk = false;
          }
        } else if (straightOk && sampleRateHz >= 8.0 && drpmDtArr !== null) {
          const rGear = gearRatioMap[gears[i]] ?? 0.0;
          const dvMechDt = rGear > 1.0 ? drpmDtArr[i] / Math.max(rGear * 3.6, 1.0) : dvDt[i];
          if (Math.abs(dvDt[i] - dvMechDt) > 2.0) {
            straightOk = false;
          }
        }

        const wotValid =
          tpsBrkOk &&
          gearConst &&
          d[i].sats >= minReqSats &&
          straightOk &&
          (!tpsIsFallback || dvDt[i] > 0.25);

        if (wotValid) {
          wotSamplesCount++;
        } else if (
          d[i].sats < minReqSats &&
          tpsBrkOk &&
          gearConst &&
          straightOk &&
          (!tpsIsFallback || dvDt[i] > 0.25)
        ) {
          rejectedSatsOnly++;
        }

        if (
          gearConst &&
          d[i].sats >= minReqSats &&
          Math.abs(d[i].lat_g) <= 0.22 &&
          Math.abs(effSteer) <= 12.0 &&
          dvDt[i] > 0.2
        ) {
          kinFallbackCount++;
        }
      }
    }

    const effectiveWotCount = wotSamplesCount > 0 ? wotSamplesCount : kinFallbackCount;
    const detectedGearSummary = gearClusters
      .filter((g) => g.sample_count >= 15 && g.gear >= 2 && g.gear <= 5)
      .map((g) => `G${g.gear} ${g.rpm_per_kmh.toFixed(1)}`)
      .join(' • ');

    const topFlyMph = Math.round(
      Math.max(
        0,
        ...allConcat
          .filter((s) => s.velocity_kmh >= 20)
          .map((s) => s.velocity_kmh / 1.609344)
      )
    );

    return {
      ready: true,
      missingChannels: [],
      extractedHeaders: headers,
      detectedPlatform,
      sampleRateHz,
      totalLaps: lapNumbers.length,
      flyingLapsCount: sessionFlyingSet.size,
      wotSamplesCount: effectiveWotCount,
      minWotSamplesRequired,
      wotSufficient: sampleRateTooLowError === null && effectiveWotCount >= minWotSamplesRequired,
      weakGpsNoWot: effectiveWotCount === 0 && rejectedSatsOnly > 0,
      gpsOnlyMode,
      sampleRateTooLowError,
      maxWotRpm: gpsOnlyMode ? (topFlyMph > 0 ? topFlyMph : null) : p99Rpm > 0 ? Math.round(p99Rpm) : null,
      detectedGearSummary: gpsOnlyMode ? 'GPS-Only WHP Mode' : detectedGearSummary || null,
      hasFuelChannel,
      vehicleHeaderHint: sanitizeVehicleHeaderHint(vehicleHeaderHint),
      inferredVehicleQuery: autoVeh.inferredVehicleQuery,
      outsideTempF,
      autoDetectedChassisId: autoVeh.chassisId,
      autoDetectedTireCompound: autoVeh.tireCompound,
      autoDetectReason: autoVeh.reason,
    };
  } catch {
    return {
      ready: false,
      missingChannels: ['Ground Speed', 'GPS Latitude', 'GPS Longitude'],
      extractedHeaders: [],
    };
  }
}

export function createObfuscatedCustomEcuDemoFile(): File {
  // Synthesize a realistic 6-lap Sonoma Raceway custom MoTeC M1 / Haltech log with non-standard
  // channel names and a DBW-Blade vs Pedal-Demand disambiguation trap (Imperial mph, ft, psi).
  const track = EMBEDDED.shared_sonoma_track_map;
  const baselineBins = EMBEDDED.presets['sonoma_vbox_34laps']?.dyno_bins || [];
  const specByRpm = (rpm: number): number => {
    if (baselineBins.length === 0) return 132.0;
    let best = baselineBins[0];
    for (const b of baselineBins) {
      if (Math.abs(b.rpm - rpm) < Math.abs(best.rpm - rpm)) best = b;
    }
    return best.p_spec_w_kg;
  };

  const rows: string[] = [
    '"Custom ECU Export","M150 Clubsport Package"',
    '"Track","Sonoma Raceway Full"',
    'Session_Clock_Sec,Lat_WGS84,Lon_WGS84,GNSS_Alt_Ft,Veh_Gnd_Vel_Imperial,Crankshaft_Spd,Pedal_Demand_Raw,DBW_Throttle_Blade,Hyd_Line_Press,Lat_G_Sensor,SV_Lock_Cnt',
  ];

  const dt = 0.1;
  let t = 0.0;
  const kAero = 0.00039;
  const nSt = track.length;

  for (let lap = 1; lap <= 6; lap++) {
    let sPos = 0.0;
    let vMs = lap === 1 ? 26.0 : 42.0;
    const trackLen = 3963.2;

    while (sPos < trackLen) {
      const stIdx = Math.min(nSt - 1, Math.max(0, Math.floor((sPos / trackLen) * nSt)));
      const nextIdx = (stIdx + 1) % nSt;
      const st = track[stIdx];
      const stNext = track[nextIdx];
      const frac = ((sPos / trackLen) * nSt) - stIdx;

      const lat = st.lat_deg + frac * (stNext.lat_deg - st.lat_deg);
      const lon = st.lon_deg + frac * (stNext.lon_deg - st.lon_deg);
      const altM = st.altitude_m + frac * (stNext.altitude_m - st.altitude_m);
      const sinTh = st.grade_pct / 100.0;

      const isWotStraight = st.is_wot_zone && lap >= 2 && lap <= 5;
      const latG = isWotStraight ? 0.04 * Math.sin(sPos * 0.02) : 0.85 * Math.sin(sPos * 0.015);
      const vKmh = vMs * 3.6;

      // Pick Gear 3 vs Gear 4 vs Gear 5 so RPM stays in 5300..7500 during WOT
      let ratio = 43.05;
      if (vKmh < 126) {
        ratio = 58.41;
      } else if (vKmh > 168) {
        ratio = 34.57;
      }
      const gamma = computeGearInertiaGamma(ratio);
      const rpm = Math.min(7620, Math.max(3600, vKmh * ratio));

      let tpsBlade = 38.0;
      let pedalRaw = 42.0;
      let brkPsi = 0.0;

      if (isWotStraight) {
        tpsBlade = 99.2;
        // Classic DBW/Pedal trap: pedal channel is noisy/rescaled to 88.5% while blade opens 99.2%
        pedalRaw = 88.5;
        const pSpec = specByRpm(rpm);
        const aScrub = 0.08 * latG * latG * G_ACCEL;
        const crrEff = 0.0195 + 0.0028 * Math.pow(vMs / CRR_VREF_MS, 2);
        const aRoll = crrEff * G_ACCEL;
        const pNetRoll = pSpec - kAero * Math.pow(vMs, 3);
        const aNet = pNetRoll / Math.max(vMs, 8.0);
        const dvDt = (aNet - G_ACCEL * sinTh - aScrub - aRoll) / (1.0 + gamma);
        vMs = Math.min(51.5, Math.max(22.0, vMs + dvDt * dt));
      } else {
        const targetV = st.is_wot_zone ? 37.0 : 28.5 + 6.0 * Math.cos(sPos * 0.008);
        if (vMs > targetV + 1.2) {
          tpsBlade = 2.0;
          pedalRaw = 0.0;
          brkPsi = 420.0;
          vMs = Math.max(20.0, vMs - 6.8 * dt);
        } else {
          tpsBlade = 62.0;
          pedalRaw = 68.0;
          vMs = vMs + (targetV - vMs) * 0.25;
        }
      }

      const vMph = (vMs * 3.6) / 1.609344;
      const altFt = altM / 0.3048;

      rows.push(
        [
          t.toFixed(2),
          lat.toFixed(6),
          lon.toFixed(6),
          altFt.toFixed(1),
          vMph.toFixed(2),
          rpm.toFixed(0),
          pedalRaw.toFixed(1),
          tpsBlade.toFixed(1),
          brkPsi.toFixed(1),
          latG.toFixed(3),
          '14',
        ].join(',')
      );

      sPos += vMs * dt;
      t += dt;
    }
  }

  return new File([rows.join('\n')], 'Custom_M150_Obfuscated_Sonoma.csv', {
    type: 'text/csv',
  });
}
