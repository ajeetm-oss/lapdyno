import { gunzipSync, gzipSync } from 'fflate';
import { computeAllCorrectionFactors } from './exportDynoCsv';
import type { StagedTelemetryReadiness } from './offlineEngine';
import { computeTeamTorqueSummary, hpToTorqueLbFt } from './torquePhysics';
import type {
  AnalysisResponse,
  AntiCheatGateResult,
  DynoBinPoint,
  InterpolatedDynoPoint,
  PinnedBaselineRun,
  TireCompound,
  VehicleCategory,
  WotScatterSample,
} from './types';

export interface CarSetupGroup {
  id: string;
  name: string;
  createdAtMs: number;
}

export interface SavedCarProfile {
  id: string;
  displayName: string;
  chassisId: string;
  customMakeModel: string | null;
  customVehicleCategory: VehicleCategory | null;
  customDrivetrainLossPct?: number | null;
  customFuelTankLbs?: number | null;
  scaleWeightLbs: number;
  tireCompound: TireCompound;
  targetClass: string;
  modFactor: number;
  cdaOverrideM2: number | null;
  cdaBoundPct: number;
  visionOverrideLabel: string | null;
  vehicleHeaderHints: string[];
  /** Optional driver-chosen car nickname or entrant number (e.g., "#42 Spec E46" or "Track Supra"). */
  carTag?: string | null;
  /** Persisted pinned curve or active comparison selection ('none' | 'pinned' | 'setup:<id>' | 'session:<id>'). */
  pinnedBaseline?: PinnedBaselineRun | null;
  activeCompareSelection?: string | null;
  /** Sorted G3/G4/G5 rpm_per_kmh signature for automatic car matching across formats. */
  gearSignature: number[];
  setups: CarSetupGroup[];
  activeSetupId: string;
  updatedAtMs: number;
}

export interface StoredGarageSession {
  /** SHA-256 hex digest of raw telemetry bytes — prevents duplicate double-counting. */
  id: string;
  carId: string;
  setupId: string;
  included: boolean;
  /** True when one or more 6-gate integrity checks failed on initial solve (auto-quarantined from Combined). */
  integrityFlagged?: boolean;
  /** True if gzippedRawBytes was persisted in IndexedDB for re-solve & raw download. */
  hasRawFileSaved?: boolean;
  filename: string;
  fileSizeBytes: number;
  sessionDateIso: string | null;
  sessionTimestampMs: number | null;
  dateWasEstimated: boolean;
  trackName: string;
  ambientTempF: number;
  baroInhg: number;
  humidityPct: number;
  windMph: number;
  saeCf: number;
  scaleWeightLbs: number;
  tireCompound: TireCompound;
  gpsOnlyMode: boolean;
  peakWhpSae: number;
  peakRpm: number;
  peakWtqSae: number;
  peakWtqRpm: number;
  avgWhpSae: number;
  wotSamplesCount: number;
  wotDurationSec: number;
  flyingLapsCount: number;
  analysisSnapshot: AnalysisResponse;
  /** Gzipped raw telemetry bytes preserved locally for future archive sync. */
  gzippedRawBytes?: Uint8Array;
  uploadedAtMs: number;
}

export interface ModShiftNotice {
  kind: 'single_upload_shift' | 'batch_auto_split';
  deltaWhp: number;
  deltaPct: number;
  sessionId?: string;
  splitDateLabel?: string | null;
  undatedSplit?: boolean;
  setup1Id?: string;
  setup2Id?: string;
  setup1Count?: number;
  setup2Count?: number;
  setup1Whp?: number;
  setup2Whp?: number;
}

const DB_NAME = 'trackdyno_local_garage_v1';
const DB_VERSION = 1;
const STORE_CARS = 'cars';
const STORE_SESSIONS = 'sessions';

let memCarsFallback: SavedCarProfile[] = [];
let memSessionsFallback: StoredGarageSession[] = [];

function openGarageDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CARS)) {
          db.createObjectStore(STORE_CARS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          const st = db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
          st.createIndex('by_car', 'carId', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadAllGarageState(): Promise<{
  cars: SavedCarProfile[];
  sessions: StoredGarageSession[];
}> {
  const db = await openGarageDb();
  if (!db) {
    return {
      cars: [...memCarsFallback].sort((a, b) => b.updatedAtMs - a.updatedAtMs),
      sessions: [...memSessionsFallback],
    };
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_CARS, STORE_SESSIONS], 'readonly');
      const carsReq = tx.objectStore(STORE_CARS).getAll();
      const sessReq = tx.objectStore(STORE_SESSIONS).getAll();
      tx.oncomplete = () => {
        const cars = ((carsReq.result as SavedCarProfile[]) || []).sort(
          (a, b) => b.updatedAtMs - a.updatedAtMs
        );
        const sessions = ((sessReq.result as StoredGarageSession[]) || []).map((s) => {
          // Strip heavy gzippedRawBytes from in-memory UI state to keep RAM tiny
          const hasRaw = Boolean(s.gzippedRawBytes && s.gzippedRawBytes.byteLength > 0);
          const copy: StoredGarageSession = { ...s, hasRawFileSaved: hasRaw || Boolean(s.hasRawFileSaved) };
          delete copy.gzippedRawBytes;
          return copy;
        });
        db.close();
        resolve({ cars, sessions });
      };
      tx.onerror = () => {
        db.close();
        resolve({ cars: [], sessions: [] });
      };
    } catch {
      db.close();
      resolve({ cars: [], sessions: [] });
    }
  });
}

export async function saveGarageCar(car: SavedCarProfile): Promise<void> {
  memCarsFallback = [car, ...memCarsFallback.filter((c) => c.id !== car.id)];
  const db = await openGarageDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_CARS, 'readwrite');
      tx.objectStore(STORE_CARS).put(car);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function saveGarageSession(
  session: StoredGarageSession,
  rawFileBytes?: Uint8Array | null
): Promise<Uint8Array | undefined> {
  let gzBytes: Uint8Array | undefined;
  if (rawFileBytes && rawFileBytes.byteLength > 0 && rawFileBytes.byteLength <= 35 * 1024 * 1024) {
    try {
      gzBytes = gzipSync(rawFileBytes, { level: 6 });
    } catch {
      gzBytes = undefined;
    }
  }

  const lightCopy: StoredGarageSession = {
    ...session,
    hasRawFileSaved: Boolean(gzBytes && gzBytes.byteLength > 0) || Boolean(session.hasRawFileSaved),
  };
  delete lightCopy.gzippedRawBytes;
  memSessionsFallback = [lightCopy, ...memSessionsFallback.filter((s) => s.id !== session.id)];

  const db = await openGarageDb();
  if (!db) return gzBytes;

  const recordToStore: StoredGarageSession = gzBytes
    ? { ...lightCopy, gzippedRawBytes: gzBytes }
    : lightCopy;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).put(recordToStore);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
  return gzBytes;
}

/**
 * Reads and decompresses a stored session's original raw telemetry file from IndexedDB
 * for live post-solve parameter recomputation or 1-click original log download.
 */
export async function loadStoredSessionRawFile(sessionId: string): Promise<File | null> {
  const db = await openGarageDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SESSIONS, 'readonly');
      const getReq = tx.objectStore(STORE_SESSIONS).get(sessionId);
      getReq.onsuccess = () => {
        const existing = getReq.result as StoredGarageSession | undefined;
        db.close();
        if (!existing?.gzippedRawBytes || existing.gzippedRawBytes.byteLength === 0) {
          resolve(null);
          return;
        }
        try {
          const rawBytes = gunzipSync(existing.gzippedRawBytes);
          const safeBytes = new Uint8Array(rawBytes.byteLength);
          safeBytes.set(rawBytes);
          const file = new File([safeBytes], existing.filename || 'telemetry_session.csv', {
            type: 'application/octet-stream',
          });
          resolve(file);
        } catch {
          resolve(null);
        }
      };
      getReq.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function downloadStoredSessionRawFile(sessionId: string): Promise<boolean> {
  const file = await loadStoredSessionRawFile(sessionId);
  if (!file || typeof document === 'undefined') return false;
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);
  return true;
}

export async function getFullGarageSessionRecord(
  sessionId: string
): Promise<StoredGarageSession | null> {
  const db = await openGarageDb();
  if (!db) {
    return memSessionsFallback.find((s) => s.id === sessionId) || null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SESSIONS, 'readonly');
      const req = tx.objectStore(STORE_SESSIONS).get(sessionId);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredGarageSession | undefined) || null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function restoreFullGarageSessionRecord(record: StoredGarageSession): Promise<void> {
  const lightCopy: StoredGarageSession = {
    ...record,
    hasRawFileSaved: Boolean(record.gzippedRawBytes && record.gzippedRawBytes.byteLength > 0) || Boolean(record.hasRawFileSaved),
  };
  delete lightCopy.gzippedRawBytes;
  memSessionsFallback = [lightCopy, ...memSessionsFallback.filter((s) => s.id !== record.id)];
  const db = await openGarageDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function updateGarageSessionMeta(
  sessionId: string,
  patch: Partial<StoredGarageSession>
): Promise<void> {
  memSessionsFallback = memSessionsFallback.map((s) =>
    s.id === sessionId ? { ...s, ...patch } : s
  );
  const db = await openGarageDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      const store = tx.objectStore(STORE_SESSIONS);
      const getReq = store.get(sessionId);
      getReq.onsuccess = () => {
        const existing = getReq.result as StoredGarageSession | undefined;
        if (existing) {
          store.put({
            ...existing,
            ...patch,
            gzippedRawBytes: existing.gzippedRawBytes,
          });
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function deleteGarageSession(sessionId: string): Promise<void> {
  memSessionsFallback = memSessionsFallback.filter((s) => s.id !== sessionId);
  const db = await openGarageDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_SESSIONS, 'readwrite');
      tx.objectStore(STORE_SESSIONS).delete(sessionId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function deleteGarageCar(carId: string): Promise<void> {
  memCarsFallback = memCarsFallback.filter((c) => c.id !== carId);
  memSessionsFallback = memSessionsFallback.filter((s) => s.carId !== carId);
  const db = await openGarageDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_CARS, STORE_SESSIONS], 'readwrite');
      tx.objectStore(STORE_CARS).delete(carId);
      const sessStore = tx.objectStore(STORE_SESSIONS);
      const allReq = sessStore.getAll();
      allReq.onsuccess = () => {
        const list = (allReq.result as StoredGarageSession[]) || [];
        for (const s of list) {
          if (s.carId === carId) sessStore.delete(s.id);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function computeFileSha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest('SHA-256', buf);
    const bytes = new Uint8Array(hashBuf);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic FNV-1a fallback for non-secure local test environments
  const arr = new Uint8Array(buf);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < arr.length; i++) {
    h1 ^= arr[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= arr[arr.length - 1 - i];
    h2 = Math.imul(h2, 0x01000193) >>> 0;
  }
  return `fnv_${arr.length}_${h1.toString(16)}_${h2.toString(16)}`;
}

export function parseGearSummaryRatios(summary?: string | null): Record<number, number> {
  const out: Record<number, number> = {};
  if (!summary) return out;
  const re = /G(\d)\s+(\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(summary)) !== null) {
    out[Number(m[1])] = Number(m[2]);
  }
  return out;
}

export function formatPlainGearSummary(summary?: string | null, gpsOnly?: boolean): string {
  if (gpsOnly) return 'Road speed mode (no RPM in file)';
  const map = parseGearSummaryRatios(summary);
  const gears = Object.keys(map)
    .map(Number)
    .sort((a, b) => a - b);
  if (gears.length === 0) return 'Automatic gear detection';
  const ord = (g: number) => (g === 1 ? '1st' : g === 2 ? '2nd' : g === 3 ? '3rd' : `${g}th`);
  if (gears.length === 1) return `${ord(gears[0])} gear detected`;
  return `${ord(gears[0])}–${ord(gears[gears.length - 1])} gears detected`;
}

export function formatPullDurationPlain(wotSamples?: number | null, sampleRateHz?: number | null): string {
  const n = wotSamples ?? 0;
  const hz = sampleRateHz && sampleRateHz > 0 ? sampleRateHz : 10;
  const totalSec = Math.max(0, Math.round(n / hz));
  if (totalSec < 60) return `${totalSec}s of pulls`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins}m ${secs}s of pulls` : `${mins}m of pulls`;
}

export function getAccuracyTier(sessionCount: number): {
  label: string;
  shortBadge: string;
  toneClass: string;
} {
  if (sessionCount >= 3) {
    return {
      label: `Accuracy: High (${sessionCount} sessions)`,
      shortBadge: 'High Accuracy',
      toneClass: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
    };
  }
  if (sessionCount === 2) {
    return {
      label: 'Accuracy: Very Good (2 sessions)',
      shortBadge: 'Very Good Accuracy',
      toneClass: 'bg-sky-500/15 border-sky-500/40 text-sky-300',
    };
  }
  return {
    label: 'Accuracy: Good (1 session — upload more track days to sharpen)',
    shortBadge: 'Baseline Ready',
    toneClass: 'bg-slate-500/15 border-slate-500/35 text-slate-300',
  };
}

function gearSignatureMatches(sigA: number[], sigB: number[], maxRelErr = 0.032): boolean {
  if (sigA.length < 2 || sigB.length < 2) return false;
  // Compare overlapping ratios (e.g., G3/G4/G5 sorted descending)
  let bestPairs = 0;
  for (const a of sigA) {
    for (const b of sigB) {
      if (Math.abs(a - b) / Math.max(a, b, 1) <= maxRelErr) {
        bestPairs++;
        break;
      }
    }
  }
  return bestPairs >= 2;
}

export function extractInspectionGearSignature(inspection?: StagedTelemetryReadiness | null): number[] {
  const gMap = parseGearSummaryRatios(inspection?.detectedGearSummary);
  return [3, 4, 5]
    .map((g) => gMap[g])
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
}

export function matchInspectionToSavedCar(
  inspection: StagedTelemetryReadiness | null | undefined,
  cars: SavedCarProfile[]
): SavedCarProfile | null {
  if (!inspection || cars.length === 0) return null;
  const hint = (inspection.vehicleHeaderHint || inspection.inferredVehicleQuery || '')
    .trim()
    .toLowerCase();
  const autoChassis = inspection.autoDetectedChassisId || null;
  const sig = extractInspectionGearSignature(inspection);

  // 1. Explicit vehicle header / filename hint match (e.g., "2019 Audi RS3")
  if (hint.length >= 3) {
    const byHint = cars.find((c) => {
      const nameHit =
        c.displayName.toLowerCase().includes(hint) ||
        hint.includes(c.displayName.toLowerCase()) ||
        c.vehicleHeaderHints.some((h) => h === hint || h.includes(hint) || hint.includes(h));
      if (!nameHit) return false;
      if (sig.length >= 2 && c.gearSignature.length >= 2) {
        return gearSignatureMatches(sig, c.gearSignature, 0.07);
      }
      return true;
    });
    if (byHint) return byHint;
  }

  // 2. Auto-detected explicit race chassis ID match (non-'other')
  if (autoChassis && autoChassis !== 'other') {
    const byChassis = cars.find((c) => {
      if (c.chassisId !== autoChassis) return false;
      if (sig.length >= 2 && c.gearSignature.length >= 2) {
        return gearSignatureMatches(sig, c.gearSignature, 0.06);
      }
      return true;
    });
    if (byChassis) return byChassis;
  }

  return null;
}

export function buildStoredSessionFromAnalysis(opts: {
  id: string;
  carId: string;
  setupId: string;
  filename: string;
  fileSizeBytes: number;
  sessionDateIso: string | null;
  dateWasEstimated: boolean;
  trackNameOverride?: string | null;
  tireCompound: TireCompound;
  analysis: AnalysisResponse;
}): StoredGarageSession {
  const { analysis } = opts;
  const c = analysis.compliance;
  const tq = computeTeamTorqueSummary(analysis, Math.round(c.peak_whp), 1.0);
  const hz = analysis.sample_rate_hz > 0 ? analysis.sample_rate_hz : 10;
  const parsedTs = opts.sessionDateIso ? Date.parse(`${opts.sessionDateIso}T12:00:00Z`) : NaN;
  const cleanTrack =
    opts.trackNameOverride && !/^gps surveyed/i.test(opts.trackNameOverride)
      ? opts.trackNameOverride
      : analysis.track_name || 'Track Session';

  const hasFailGate = analysis.anticheat_gates.some((g) => g.status === 'FAIL');

  return {
    id: opts.id,
    carId: opts.carId,
    setupId: opts.setupId,
    // Auto-quarantine integrity-flagged (FAIL) logs so tampered sessions never silently poison Combined
    included: !hasFailGate,
    integrityFlagged: hasFailGate,
    filename: opts.filename,
    fileSizeBytes: opts.fileSizeBytes,
    sessionDateIso: opts.sessionDateIso,
    sessionTimestampMs: Number.isFinite(parsedTs) ? parsedTs : null,
    dateWasEstimated: opts.dateWasEstimated,
    trackName: cleanTrack,
    ambientTempF: c.ambient_temp_f,
    baroInhg: c.baro_inhg,
    humidityPct: c.humidity_pct,
    windMph: analysis.wind_applied_mph ?? 0,
    saeCf: c.sae_j1349_factor,
    scaleWeightLbs: c.scale_weight_lbs,
    tireCompound: opts.tireCompound,
    gpsOnlyMode: Boolean(analysis.gps_only_mode),
    peakWhpSae: c.peak_whp,
    peakRpm: c.peak_rpm,
    peakWtqSae: analysis.gps_only_mode ? 0 : tq.peakWtqLbFt,
    peakWtqRpm: analysis.gps_only_mode ? 0 : tq.peakWtqRpm,
    avgWhpSae: c.nasa_6pt_whp,
    wotSamplesCount: analysis.wot_samples,
    wotDurationSec: Number((analysis.wot_samples / hz).toFixed(1)),
    flyingLapsCount: analysis.flying_laps_count,
    analysisSnapshot: analysis,
    uploadedAtMs: Date.now(),
  };
}

/**
 * Computes relative % difference between session A and reference sessions B across overlapping RPM bins
 * (falling back to peak_whp if fewer than 2 overlapping bins exist).
 */
export function compareSessionAgainstGroupPct(
  candidate: StoredGarageSession,
  referenceGroup: StoredGarageSession[]
): { deltaPct: number; deltaWhp: number } {
  if (referenceGroup.length === 0) return { deltaPct: 0, deltaWhp: 0 };
  const refBinMap = new Map<number, { sumWhp: number; sumN: number }>();
  for (const s of referenceGroup) {
    if (s.gpsOnlyMode !== candidate.gpsOnlyMode) continue;
    for (const b of s.analysisSnapshot.dyno_bins) {
      const cur = refBinMap.get(b.rpm) || { sumWhp: 0, sumN: 0 };
      cur.sumWhp += b.whp * b.sample_count;
      cur.sumN += b.sample_count;
      refBinMap.set(b.rpm, cur);
    }
  }

  let wSum = 0;
  let candWeighted = 0;
  let refWeighted = 0;
  for (const b of candidate.analysisSnapshot.dyno_bins) {
    const ref = refBinMap.get(b.rpm);
    if (ref && ref.sumN >= 8 && b.sample_count >= 8) {
      const refMean = ref.sumWhp / ref.sumN;
      const w = Math.min(b.sample_count, ref.sumN);
      candWeighted += w * b.whp;
      refWeighted += w * refMean;
      wSum += w;
    }
  }

  if (wSum >= 20 && refWeighted > 1) {
    const cAvg = candWeighted / wSum;
    const rAvg = refWeighted / wSum;
    return {
      deltaWhp: Number((cAvg - rAvg).toFixed(1)),
      deltaPct: Number((((cAvg - rAvg) / rAvg) * 100).toFixed(1)),
    };
  }

  const refPeak =
    referenceGroup.reduce((acc, s) => acc + s.peakWhpSae, 0) / referenceGroup.length;
  const dWhp = candidate.peakWhpSae - refPeak;
  return {
    deltaWhp: Number(dWhp.toFixed(1)),
    deltaPct: Number(((dWhp / Math.max(refPeak, 1)) * 100).toFixed(1)),
  };
}

/**
 * Detects whether a multi-file batch contains a mid-batch mod/tune jump (>6.5% & >=12 WHP),
 * handling dated batches chronologically and mixed/undated batches by power clustering.
 */
export function detectBatchSetupSplit(sessions: StoredGarageSession[]): {
  splitDetected: boolean;
  group1Ids: string[];
  group2Ids: string[];
  deltaWhp: number;
  deltaPct: number;
  splitDateIso: string | null;
  undatedSplit: boolean;
  group1MeanWhp: number;
  group2MeanWhp: number;
} | null {
  if (sessions.length < 2) return null;

  const dated = sessions
    .filter((s) => s.sessionTimestampMs !== null)
    .sort((a, b) => a.sessionTimestampMs! - b.sessionTimestampMs!);
  const undated = sessions.filter((s) => s.sessionTimestampMs === null);

  // Case A: At least 2 dated sessions — test chronological step-change points
  if (dated.length >= 2) {
    let bestSplitIdx = -1;
    let bestScore = 0;
    let bestBeforeMean = 0;
    let bestAfterMean = 0;

    for (let k = 1; k < dated.length; k++) {
      // Don't split two sessions from the exact same calendar date unless only 2 dates exist with huge gap
      if (
        dated[k].sessionDateIso &&
        dated[k].sessionDateIso === dated[k - 1].sessionDateIso
      ) {
        continue;
      }
      const before = dated.slice(0, k);
      const after = dated.slice(k);
      const mBefore = before.reduce((a, s) => a + s.peakWhpSae, 0) / before.length;
      const mAfter = after.reduce((a, s) => a + s.peakWhpSae, 0) / after.length;
      const gapWhp = mAfter - mBefore;
      const gapPct = (Math.abs(gapWhp) / Math.max(Math.min(mBefore, mAfter), 1)) * 100;

      // Verify internal consistency within each half so noisy scatter doesn't false-split
      const spreadBefore =
        before.length > 1
          ? Math.max(...before.map((s) => s.peakWhpSae)) -
            Math.min(...before.map((s) => s.peakWhpSae))
          : 0;
      const spreadAfter =
        after.length > 1
          ? Math.max(...after.map((s) => s.peakWhpSae)) -
            Math.min(...after.map((s) => s.peakWhpSae))
          : 0;
      const maxWithinSpread = Math.max(spreadBefore, spreadAfter);

      if (
        gapPct >= 6.5 &&
        Math.abs(gapWhp) >= 12.0 &&
        Math.abs(gapWhp) > maxWithinSpread * 0.85 &&
        gapPct > bestScore
      ) {
        bestScore = gapPct;
        bestSplitIdx = k;
        bestBeforeMean = mBefore;
        bestAfterMean = mAfter;
      }
    }

    if (bestSplitIdx > 0) {
      const g1 = dated.slice(0, bestSplitIdx).map((s) => s.id);
      const g2 = dated.slice(bestSplitIdx).map((s) => s.id);
      // Assign any undated files in the batch to whichever power group they match closest
      for (const u of undated) {
        if (Math.abs(u.peakWhpSae - bestAfterMean) <= Math.abs(u.peakWhpSae - bestBeforeMean)) {
          g2.push(u.id);
        } else {
          g1.push(u.id);
        }
      }
      const dWhp = bestAfterMean - bestBeforeMean;
      const dPct = (dWhp / Math.max(bestBeforeMean, 1)) * 100;
      return {
        splitDetected: true,
        group1Ids: g1,
        group2Ids: g2,
        deltaWhp: Number(dWhp.toFixed(1)),
        deltaPct: Number(dPct.toFixed(1)),
        splitDateIso: dated[bestSplitIdx].sessionDateIso,
        undatedSplit: false,
        group1MeanWhp: Number(bestBeforeMean.toFixed(1)),
        group2MeanWhp: Number(bestAfterMean.toFixed(1)),
      };
    }
  }

  // Case B: Mostly/all undated sessions — check for a clean bimodal power gap (>7.5% & >=15 WHP)
  if (dated.length < 2 && sessions.length >= 2) {
    const byPower = [...sessions].sort((a, b) => a.peakWhpSae - b.peakWhpSae);
    let maxGap = 0;
    let gapIdx = -1;
    for (let i = 1; i < byPower.length; i++) {
      const g = byPower[i].peakWhpSae - byPower[i - 1].peakWhpSae;
      if (g > maxGap) {
        maxGap = g;
        gapIdx = i;
      }
    }
    if (gapIdx > 0) {
      const low = byPower.slice(0, gapIdx);
      const high = byPower.slice(gapIdx);
      const mLow = low.reduce((a, s) => a + s.peakWhpSae, 0) / low.length;
      const mHigh = high.reduce((a, s) => a + s.peakWhpSae, 0) / high.length;
      const gapPct = ((mHigh - mLow) / Math.max(mLow, 1)) * 100;
      if (gapPct >= 7.5 && mHigh - mLow >= 15.0) {
        return {
          splitDetected: true,
          group1Ids: low.map((s) => s.id),
          group2Ids: high.map((s) => s.id),
          deltaWhp: Number((mHigh - mLow).toFixed(1)),
          deltaPct: Number(gapPct.toFixed(1)),
          splitDateIso: null,
          undatedSplit: true,
          group1MeanWhp: Number(mLow.toFixed(1)),
          group2MeanWhp: Number(mHigh.toFixed(1)),
        };
      }
    }
  }

  return null;
}

function createMonotonePchip(xs: number[], ys: number[]): (x: number) => number {
  const n = xs.length;
  if (n === 0) return () => 0;
  if (n === 1) return () => ys[0];
  if (n === 2) {
    const slope = (ys[1] - ys[0]) / Math.max(xs[1] - xs[0], 1e-6);
    return (x: number) => ys[0] + slope * (x - xs[0]);
  }
  const h = new Array<number>(n - 1);
  const delta = new Array<number>(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = Math.max(xs[i + 1] - xs[i], 1e-6);
    delta[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const d = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (delta[i - 1] * delta[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      d[i] = (w1 + w2) / (w1 / delta[i - 1] + w2 / delta[i]);
    }
  }
  d[0] = ((2 * h[0] + h[1]) * delta[0] - h[0] * delta[1]) / (h[0] + h[1]);
  if (d[0] * delta[0] <= 0) d[0] = 0;
  else if (delta[0] * delta[1] <= 0 && Math.abs(d[0]) > Math.abs(3 * delta[0])) {
    d[0] = 3 * delta[0];
  }
  d[n - 1] =
    ((2 * h[n - 2] + h[n - 3]) * delta[n - 2] - h[n - 2] * delta[n - 3]) /
    (h[n - 2] + h[n - 3]);
  if (d[n - 1] * delta[n - 2] <= 0) d[n - 1] = 0;
  else if (delta[n - 2] * delta[n - 3] <= 0 && Math.abs(d[n - 1]) > Math.abs(3 * delta[n - 2])) {
    d[n - 1] = 3 * delta[n - 2];
  }

  return (x: number): number => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0;
    let hi = n - 2;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x && x <= xs[mid + 1]) {
        lo = mid;
        break;
      }
      if (x < xs[mid]) hi = mid - 1;
      else lo = mid + 1;
    }
    const idx = Math.max(0, Math.min(n - 2, lo));
    const hiStep = h[idx];
    const t = (x - xs[idx]) / hiStep;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * ys[idx] + h10 * hiStep * d[idx] + h01 * ys[idx + 1] + h11 * hiStep * d[idx + 1];
  };
}

export function resolveSessionTrackLayoutLabel(sess: StoredGarageSession): string {
  const snapTrack = (sess.analysisSnapshot.track_name || '').trim();
  if (snapTrack && !/^gps surveyed/i.test(snapTrack)) {
    return snapTrack;
  }
  const cleanVenue = (sess.trackName || '').trim();
  if (cleanVenue && !/^gps surveyed/i.test(cleanVenue)) {
    const lenMi = (sess.analysisSnapshot.track_length_m / 1609.344).toFixed(2);
    return sess.analysisSnapshot.track_length_m > 100
      ? `${cleanVenue} (${lenMi} mi)`
      : cleanVenue;
  }
  return snapTrack || cleanVenue || 'Track Session';
}

export function formatCompactTrackTabLabel(
  layoutLabel: string,
  hasMultipleConfigsAtVenue = false
): string {
  const m = layoutLabel.match(/^([^(]+?)\s*\((.+)\)\s*$/);
  const rawVenue = (m ? m[1] : layoutLabel)
    .replace(/^WeatherTech Raceway\s+/i, '')
    .replace(/\s+International\s+Raceway$/i, '')
    .replace(/\s+Raceway\s+Park$/i, '')
    .replace(/\s+Motorsports\s+Park$/i, '')
    .replace(/\s+Sports\s+Car\s+Course$/i, '')
    .trim();
  if (!m) return rawVenue;
  const innerCfg = m[2]
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/\s*\/\s*Cyclone$/i, '')
    .trim();
  if (
    !hasMultipleConfigsAtVenue &&
    /^(full|grand prix|road course|classic|club)/i.test(innerCfg)
  ) {
    return rawVenue;
  }
  return innerCfg ? `${rawVenue} — ${innerCfg}` : rawVenue;
}

/**
 * Combines N weather-corrected sessions (each solved on its own track map & historical weather)
 * into a single unified multi-session AnalysisResponse.
 */
export function buildCombinedAnalysisResponse(
  includedSessions: StoredGarageSession[],
  anchorSession?: StoredGarageSession | null
): AnalysisResponse | null {
  if (includedSessions.length === 0) return null;
  if (includedSessions.length === 1) return includedSessions[0].analysisSnapshot;

  const anchor = anchorSession || includedSessions[includedSessions.length - 1];
  const targetModeGpsOnly = anchor.gpsOnlyMode;
  const compatible = includedSessions.filter((s) => s.gpsOnlyMode === targetModeGpsOnly);
  if (compatible.length <= 1) return anchor.analysisSnapshot;

  const base = anchor.analysisSnapshot;
  const LBS_TO_KG = 0.45359237;
  const mKg = base.compliance.scale_weight_lbs * LBS_TO_KG;
  const wKgToWhpRef = mKg / 745.699872;
  const crankMult = 1.0 / Math.max(1.0 - base.chassis.drivetrain_loss_pct / 100.0, 0.5);

  // Sample-weighted mean ambient conditions (for STD / DIN / Uncorrected display toggles)
  let totalWot = 0;
  let totalSamples = 0;
  let totalFlyingLaps = 0;
  let totalAllLaps = 0;
  let tempWSum = 0;
  let baroWSum = 0;
  let humWSum = 0;
  let cdaWSum = 0;

  const binBuckets = new Map<
    number,
    {
      entries: { whp: number; seWhp: number; n: number; g3w: number | null; g3c: number; g4w: number | null; g4c: number; g5w: number | null; g5c: number; vMs: number }[];
    }
  >();

  for (const sess of compatible) {
    const snap = sess.analysisSnapshot;
    const w = Math.max(1, snap.wot_samples);
    totalWot += snap.wot_samples;
    totalSamples += snap.total_samples;
    totalFlyingLaps += snap.flying_laps_count;
    totalAllLaps += snap.total_laps;
    tempWSum += w * snap.compliance.ambient_temp_f;
    baroWSum += w * snap.compliance.baro_inhg;
    humWSum += w * snap.compliance.humidity_pct;
    cdaWSum += w * snap.fitted_cda_m2;

    for (const b of snap.dyno_bins) {
      const seWhp = Math.max(0.4, (b.whp_ci_high - b.whp_ci_low) / (2 * 1.96));
      const bucket = binBuckets.get(b.rpm) || { entries: [] };
      bucket.entries.push({
        whp: b.whp,
        seWhp,
        n: b.sample_count,
        g3w: b.gear3_whp,
        g3c: b.gear3_count,
        g4w: b.gear4_whp,
        g4c: b.gear4_count,
        g5w: b.gear5_whp,
        g5c: b.gear5_count,
        vMs: b.v_mean_ms ?? 35,
      });
      binBuckets.set(b.rpm, bucket);
    }
  }

  const avgTempF = tempWSum / Math.max(totalWot, 1);
  const avgBaroInhg = baroWSum / Math.max(totalWot, 1);
  const avgHumPct = humWSum / Math.max(totalWot, 1);
  const avgCdaM2 = cdaWSum / Math.max(totalWot, 1);
  const cfs = computeAllCorrectionFactors(avgTempF, avgBaroInhg, avgHumPct);

  const sortedRpms = [...binBuckets.keys()].sort((a, b) => a - b);
  const pooledBinsRaw: {
    rpm: number;
    whp: number;
    seWhp: number;
    cnt: number;
    g3w: number | null;
    g3c: number;
    g4w: number | null;
    g4c: number;
    g5w: number | null;
    g5c: number;
    vMs: number;
  }[] = [];

  for (const rpm of sortedRpms) {
    const { entries } = binBuckets.get(rpm)!;
    const sumN = entries.reduce((a, e) => a + e.n, 0);
    if (sumN < 5) continue;
    const meanWhp = entries.reduce((a, e) => a + e.n * e.whp, 0) / sumN;
    const withinVar =
      entries.reduce((a, e) => a + e.n * e.n * e.seWhp * e.seWhp, 0) / (sumN * sumN);
    let betweenVar = 0;
    if (entries.length >= 2) {
      const sq = entries.reduce((a, e) => a + e.n * Math.pow(e.whp - meanWhp, 2), 0) / sumN;
      betweenVar = sq / entries.length;
    }
    const seWhp = Math.max(0.35, Math.sqrt(withinVar + betweenVar * 0.35));

    let g3Sum = 0;
    let g3Cnt = 0;
    let g4Sum = 0;
    let g4Cnt = 0;
    let g5Sum = 0;
    let g5Cnt = 0;
    let vSum = 0;
    for (const e of entries) {
      vSum += e.n * e.vMs;
      if (e.g3w !== null && e.g3c > 0) {
        g3Sum += e.g3c * e.g3w;
        g3Cnt += e.g3c;
      }
      if (e.g4w !== null && e.g4c > 0) {
        g4Sum += e.g4c * e.g4w;
        g4Cnt += e.g4c;
      }
      if (e.g5w !== null && e.g5c > 0) {
        g5Sum += e.g5c * e.g5w;
        g5Cnt += e.g5c;
      }
    }

    pooledBinsRaw.push({
      rpm,
      whp: meanWhp,
      seWhp,
      cnt: sumN,
      g3w: g3Cnt > 0 ? Number((g3Sum / g3Cnt).toFixed(1)) : null,
      g3c: g3Cnt,
      g4w: g4Cnt > 0 ? Number((g4Sum / g4Cnt).toFixed(1)) : null,
      g4c: g4Cnt,
      g5w: g5Cnt > 0 ? Number((g5Sum / g5Cnt).toFixed(1)) : null,
      g5c: g5Cnt,
      vMs: vSum / sumN,
    });
  }

  if (pooledBinsRaw.length === 0) return base;

  const maxCnt = Math.max(...pooledBinsRaw.map((b) => b.cnt));
  const peakEligible = pooledBinsRaw.filter((b) => b.cnt >= Math.max(10, Math.round(0.06 * maxCnt)));
  const peakPool = peakEligible.length > 0 ? peakEligible : pooledBinsRaw;
  const peakBin = peakPool.reduce((best, cur) => (cur.whp > best.whp ? cur : best), peakPool[0]);

  const peakIdx = pooledBinsRaw.findIndex((b) => b.rpm === peakBin.rpm);
  const sixStart = Math.max(0, Math.min(pooledBinsRaw.length - 6, peakIdx - 4));
  const sixSlice = pooledBinsRaw.slice(sixStart, sixStart + 6);
  const nasa6ptRpms = sixSlice.map((b) => b.rpm);
  const nasa6ptWhp =
    sixSlice.reduce((a, b) => a + b.whp, 0) / Math.max(sixSlice.length, 1);

  const dynoBins: DynoBinPoint[] = pooledBinsRaw.map((b) => {
    const ci = 1.96 * b.seWhp;
    const bhp = b.whp * crankMult;
    const pSpec = b.whp / Math.max(wKgToWhpRef, 1e-6);
    const seSpec = b.seWhp / Math.max(wKgToWhpRef, 1e-6);
    const wtq = targetModeGpsOnly ? undefined : Number(hpToTorqueLbFt(b.whp, b.rpm).toFixed(1));
    const wtqLo = targetModeGpsOnly
      ? undefined
      : Number(hpToTorqueLbFt(b.whp - ci, b.rpm).toFixed(1));
    const wtqHi = targetModeGpsOnly
      ? undefined
      : Number(hpToTorqueLbFt(b.whp + ci, b.rpm).toFixed(1));
    const ctq = targetModeGpsOnly ? undefined : Number(hpToTorqueLbFt(bhp, b.rpm).toFixed(1));

    return {
      rpm: b.rpm,
      p_spec_w_kg: Number(pSpec.toFixed(2)),
      p_spec_se_w_kg: Number(seSpec.toFixed(2)),
      whp: Number(b.whp.toFixed(1)),
      whp_ci_low: Number((b.whp - ci).toFixed(1)),
      whp_ci_high: Number((b.whp + ci).toFixed(1)),
      bhp: Number(bhp.toFixed(1)),
      wtq_lbft: wtq,
      wtq_ci_low: wtqLo,
      wtq_ci_high: wtqHi,
      ctq_lbft: ctq,
      sample_count: b.cnt,
      is_nasa_6pt: nasa6ptRpms.includes(b.rpm),
      v_mean_ms: Number(b.vMs.toFixed(2)),
      v_cube_mean: Number(Math.pow(b.vMs, 3).toFixed(1)),
      gear3_whp: b.g3w,
      gear3_wtq:
        !targetModeGpsOnly && b.g3w !== null ? Number(hpToTorqueLbFt(b.g3w, b.rpm).toFixed(1)) : null,
      gear3_count: b.g3c,
      gear4_whp: b.g4w,
      gear4_wtq:
        !targetModeGpsOnly && b.g4w !== null ? Number(hpToTorqueLbFt(b.g4w, b.rpm).toFixed(1)) : null,
      gear4_count: b.g4c,
      gear5_whp: b.g5w,
      gear5_wtq:
        !targetModeGpsOnly && b.g5w !== null ? Number(hpToTorqueLbFt(b.g5w, b.rpm).toFixed(1)) : null,
      gear5_count: b.g5c,
    };
  });

  const xs = pooledBinsRaw.map((b) => b.rpm);
  const ys = pooledBinsRaw.map((b) => b.whp);
  const ses = pooledBinsRaw.map((b) => b.seWhp);
  const evalWhp = createMonotonePchip(xs, ys);
  const evalSe = createMonotonePchip(xs, ses);

  const dynoSmooth: InterpolatedDynoPoint[] = [];
  if (xs.length >= 2) {
    const rMin = xs[0];
    const rMax = xs[xs.length - 1];
    const step = targetModeGpsOnly ? 1 : 50;
    const start = targetModeGpsOnly ? Math.round(rMin) : Math.floor(rMin / 50) * 50;
    for (let r = start; r <= rMax; r += step) {
      if (r < rMin) continue;
      const whp = evalWhp(r);
      const se = Math.max(0.25, evalSe(r));
      const ci = 1.96 * se;
      const bhp = whp * crankMult;
      const pSpec = whp / Math.max(wKgToWhpRef, 1e-6);
      dynoSmooth.push({
        rpm: r,
        p_spec_w_kg: Number(pSpec.toFixed(2)),
        whp: Number(whp.toFixed(1)),
        whp_ci_low: Number((whp - ci).toFixed(1)),
        whp_ci_high: Number((whp + ci).toFixed(1)),
        bhp: Number(bhp.toFixed(1)),
        wtq_lbft: targetModeGpsOnly ? undefined : Number(hpToTorqueLbFt(whp, r).toFixed(1)),
        wtq_ci_low: targetModeGpsOnly ? undefined : Number(hpToTorqueLbFt(whp - ci, r).toFixed(1)),
        wtq_ci_high: targetModeGpsOnly ? undefined : Number(hpToTorqueLbFt(whp + ci, r).toFixed(1)),
        ctq_lbft: targetModeGpsOnly ? undefined : Number(hpToTorqueLbFt(bhp, r).toFixed(1)),
        is_nasa_6pt: nasa6ptRpms.includes(r),
      });
    }
  }

  // Pool scatter points across all included sessions (decimated cleanly to <= 240 points)
  const rawScatterPool: WotScatterSample[] = [];
  for (const sess of compatible) {
    if (sess.analysisSnapshot.wot_scatter_samples) {
      rawScatterPool.push(...sess.analysisSnapshot.wot_scatter_samples);
    }
  }
  const scatterStride = Math.max(1, Math.floor(rawScatterPool.length / 240));
  const pooledScatter = rawScatterPool.filter((_, idx) => idx % scatterStride === 0);

  const uniqueTracks = Array.from(new Set(compatible.map((s) => s.trackName)));
  const uniqueLayouts = Array.from(new Set(compatible.map((s) => resolveSessionTrackLayoutLabel(s))));
  const trackLabel =
    uniqueTracks.length === 1 && uniqueLayouts.length === 1
      ? `${uniqueTracks[0]} (${compatible.length} Sessions)`
      : uniqueTracks.length === 1
        ? `${uniqueTracks[0]} (${uniqueLayouts.length} Configs • ${compatible.length} Sessions)`
        : `${uniqueTracks.length} Tracks (${compatible.length} Sessions)`;

  const pooledGates: AntiCheatGateResult[] = base.anticheat_gates.map((baseGate) => {
    let passCnt = 0;
    let failCnt = 0;
    const notedLabels: string[] = [];
    for (const sess of compatible) {
      const g = sess.analysisSnapshot.anticheat_gates.find((x) => x.gate_id === baseGate.gate_id);
      if (!g || g.status === 'PASS') {
        passCnt++;
      } else {
        if (g.status === 'FAIL') failCnt++;
        const shortDate = sess.sessionDateIso || sess.filename;
        notedLabels.push(`${sess.trackName} (${shortDate})`);
      }
    }
    const nTotal = compatible.length;
    if (passCnt === nTotal) {
      return {
        ...baseGate,
        status: 'PASS',
        metric_value: `${nTotal}/${nTotal} Sessions Clear`,
        detail: `Verified across all ${nTotal} combined sessions (${uniqueLayouts.length} track layout${
          uniqueLayouts.length === 1 ? '' : 's'
        }).`,
      };
    }
    const isMajorityFail = failCnt >= Math.ceil(nTotal / 2);
    return {
      ...baseGate,
      status: isMajorityFail ? 'FAIL' : 'WARN',
      metric_value: `${passCnt}/${nTotal} Sessions Clear`,
      detail: `${passCnt} of ${nTotal} sessions passed cleanly; check noted on ${notedLabels
        .slice(0, 4)
        .join(', ')}${notedLabels.length > 4 ? ` +${notedLabels.length - 4} more` : ''}.`,
    };
  });

  const peakWhpExact = Number(peakBin.whp.toFixed(1));
  const peakWhpRounded = Math.round(peakWhpExact);
  const avgWhpExact = Number(nasa6ptWhp.toFixed(1));
  const avgWhpRounded = Math.round(avgWhpExact);
  const certRounded =
    base.compliance.filing_mode === 'nasa_6pt' ? avgWhpRounded : peakWhpRounded;
  const baseWtHp = base.compliance.scale_weight_lbs / Math.max(certRounded, 1);
  const adjWtHp = baseWtHp + base.compliance.mod_factor;
  const margin = adjWtHp - base.compliance.min_class_ratio;
  const combinedTamperFlagged = pooledGates.some((g) => g.status === 'FAIL');

  return {
    ...base,
    session_label: `${base.chassis.name} — Combined (${compatible.length} Sessions)`,
    file_count: compatible.length,
    total_laps: totalAllLaps,
    flying_laps_count: totalFlyingLaps,
    all_flying_laps_total: totalFlyingLaps,
    track_name: trackLabel,
    total_samples: totalSamples > 0 ? totalSamples : base.total_samples,
    wot_samples: totalWot,
    fitted_cda_m2: Number(avgCdaM2.toFixed(3)),
    dyno_bins: dynoBins,
    dyno_smooth_50rpm: dynoSmooth.length > 0 ? dynoSmooth : base.dyno_smooth_50rpm,
    wot_scatter_samples: pooledScatter,
    anticheat_gates: pooledGates,
    compliance: {
      ...base.compliance,
      tamper_flagged: combinedTamperFlagged,
      ambient_temp_f: Number(avgTempF.toFixed(1)),
      baro_inhg: Number(avgBaroInhg.toFixed(2)),
      humidity_pct: Number(avgHumPct.toFixed(0)),
      sae_j1349_factor: Number(cfs.saeCf.toFixed(4)),
      std_factor: Number(cfs.stdCf.toFixed(4)),
      din_70020_factor: Number(cfs.dinCf.toFixed(4)),
      air_density_kg_m3: Number(cfs.rhoAir.toFixed(4)),
      peak_rpm: peakBin.rpm,
      peak_spec_w_kg: Number((peakWhpExact / Math.max(wKgToWhpRef, 1e-6)).toFixed(2)),
      peak_whp: peakWhpExact,
      peak_whp_rounded: peakWhpRounded,
      peak_bhp_rounded: Math.round(peakWhpExact * crankMult),
      nasa_6pt_rpms: nasa6ptRpms,
      nasa_6pt_spec_w_kg: Number((avgWhpExact / Math.max(wKgToWhpRef, 1e-6)).toFixed(2)),
      nasa_6pt_whp: avgWhpExact,
      nasa_6pt_whp_rounded: avgWhpRounded,
      certified_whp:
        base.compliance.filing_mode === 'nasa_6pt' ? avgWhpExact : peakWhpExact,
      certified_whp_rounded: certRounded,
      base_wt_hp: Number(baseWtHp.toFixed(2)),
      adjusted_wt_hp: Number(adjWtHp.toFixed(2)),
      margin_wt_hp: Number(margin.toFixed(2)),
    },
  };
}

/**
 * Physics-exact weight rescaling for stored sessions (keeps aerodynamic drag 0.5*rho*CdA*v^3
 * invariant while scaling inertial + grade + rolling resistance power linearly with mass).
 */
export function rescaleStoredSessionWeight(
  session: StoredGarageSession,
  newWeightLbs: number
): StoredGarageSession {
  const snap = session.analysisSnapshot;
  const oldWeightLbs = snap.compliance.scale_weight_lbs;
  if (!Number.isFinite(newWeightLbs) || newWeightLbs <= 0 || Math.abs(newWeightLbs - oldWeightLbs) < 0.05) {
    return session;
  }

  const massRatio = newWeightLbs / Math.max(oldWeightLbs, 1);
  const LBS_TO_KG = 0.45359237;
  const newMassKg = newWeightLbs * LBS_TO_KG;
  const wKgToWhpRef = newMassKg / 745.699872;
  const crankMult = 1.0 / Math.max(1.0 - snap.chassis.drivetrain_loss_pct / 100.0, 0.5);
  const rho = snap.compliance.air_density_kg_m3 || 1.18;
  const cda = snap.fitted_cda_m2 || snap.chassis.cda_ref_m2;
  const saeCf = snap.compliance.sae_j1349_factor || 1.0;
  const gpsOnly = Boolean(snap.gps_only_mode);

  const scaleWhpAtV3 = (whpOld: number, vCube: number): number => {
    const aeroWhp = Math.min(whpOld * 0.52, Math.max(0, (0.5 * rho * cda * vCube * saeCf) / 745.699872));
    const massWhp = whpOld - aeroWhp;
    return massWhp * massRatio + aeroWhp;
  };

  const newBins: DynoBinPoint[] = snap.dyno_bins.map((b) => {
    const vCube = b.v_cube_mean ?? Math.pow(b.v_mean_ms ?? 35, 3);
    const nextWhp = scaleWhpAtV3(b.whp, vCube);
    const ratio = b.whp > 1 ? nextWhp / b.whp : massRatio;
    const halfCi = ((b.whp_ci_high - b.whp_ci_low) * 0.5) * ratio;
    const bhp = nextWhp * crankMult;
    const g3 = b.gear3_whp !== null ? Number((b.gear3_whp * ratio).toFixed(1)) : null;
    const g4 = b.gear4_whp !== null ? Number((b.gear4_whp * ratio).toFixed(1)) : null;
    const g5 = b.gear5_whp !== null ? Number((b.gear5_whp * ratio).toFixed(1)) : null;

    return {
      ...b,
      p_spec_w_kg: Number((nextWhp / Math.max(wKgToWhpRef, 1e-6)).toFixed(2)),
      whp: Number(nextWhp.toFixed(1)),
      whp_ci_low: Number((nextWhp - halfCi).toFixed(1)),
      whp_ci_high: Number((nextWhp + halfCi).toFixed(1)),
      bhp: Number(bhp.toFixed(1)),
      wtq_lbft: gpsOnly ? undefined : Number(hpToTorqueLbFt(nextWhp, b.rpm).toFixed(1)),
      wtq_ci_low: gpsOnly ? undefined : Number(hpToTorqueLbFt(nextWhp - halfCi, b.rpm).toFixed(1)),
      wtq_ci_high: gpsOnly ? undefined : Number(hpToTorqueLbFt(nextWhp + halfCi, b.rpm).toFixed(1)),
      ctq_lbft: gpsOnly ? undefined : Number(hpToTorqueLbFt(bhp, b.rpm).toFixed(1)),
      gear3_whp: g3,
      gear3_wtq: !gpsOnly && g3 !== null ? Number(hpToTorqueLbFt(g3, b.rpm).toFixed(1)) : null,
      gear4_whp: g4,
      gear4_wtq: !gpsOnly && g4 !== null ? Number(hpToTorqueLbFt(g4, b.rpm).toFixed(1)) : null,
      gear5_whp: g5,
      gear5_wtq: !gpsOnly && g5 !== null ? Number(hpToTorqueLbFt(g5, b.rpm).toFixed(1)) : null,
    };
  });

  const binXs = newBins.map((b) => b.rpm);
  const binRatios = snap.dyno_bins.map((b, idx) =>
    b.whp > 1 ? newBins[idx].whp / b.whp : massRatio
  );
  const evalRatio = createMonotonePchip(binXs, binRatios);

  const newSmooth: InterpolatedDynoPoint[] = snap.dyno_smooth_50rpm.map((pt) => {
    const r = binXs.length > 0 ? evalRatio(pt.rpm) : massRatio;
    const whp = pt.whp * r;
    const lo = pt.whp_ci_low * r;
    const hi = pt.whp_ci_high * r;
    const bhp = whp * crankMult;
    return {
      ...pt,
      p_spec_w_kg: Number((whp / Math.max(wKgToWhpRef, 1e-6)).toFixed(2)),
      whp: Number(whp.toFixed(1)),
      whp_ci_low: Number(lo.toFixed(1)),
      whp_ci_high: Number(hi.toFixed(1)),
      bhp: Number(bhp.toFixed(1)),
      wtq_lbft: gpsOnly ? undefined : Number(hpToTorqueLbFt(whp, pt.rpm).toFixed(1)),
      wtq_ci_low: gpsOnly ? undefined : Number(hpToTorqueLbFt(lo, pt.rpm).toFixed(1)),
      wtq_ci_high: gpsOnly ? undefined : Number(hpToTorqueLbFt(hi, pt.rpm).toFixed(1)),
      ctq_lbft: gpsOnly ? undefined : Number(hpToTorqueLbFt(bhp, pt.rpm).toFixed(1)),
    };
  });

  const newScatter = snap.wot_scatter_samples?.map((sc) => {
    const r = binXs.length > 0 ? evalRatio(sc.rpm) : massRatio;
    const whp = sc.whp * r;
    return {
      ...sc,
      whp: Number(whp.toFixed(1)),
      wtq_lbft: gpsOnly ? undefined : Number(hpToTorqueLbFt(whp, sc.rpm).toFixed(1)),
    };
  });

  const peakBin =
    newBins.find((b) => b.rpm === snap.compliance.peak_rpm) ||
    newBins.reduce((best, cur) => (cur.whp > best.whp ? cur : best), newBins[0]);
  const sixBins = newBins.filter((b) => b.is_nasa_6pt);
  const peakWhpExact = Number((peakBin?.whp ?? snap.compliance.peak_whp * massRatio).toFixed(1));
  const nasa6Exact =
    sixBins.length > 0
      ? Number((sixBins.reduce((a, b) => a + b.whp, 0) / sixBins.length).toFixed(1))
      : Number((snap.compliance.nasa_6pt_whp * massRatio).toFixed(1));
  const peakRounded = Math.round(peakWhpExact);
  const nasa6Rounded = Math.round(nasa6Exact);
  const certRounded = snap.compliance.filing_mode === 'nasa_6pt' ? nasa6Rounded : peakRounded;
  const baseWtHp = newWeightLbs / Math.max(certRounded, 1);
  const adjWtHp = baseWtHp + snap.compliance.mod_factor;

  const updatedSnap: AnalysisResponse = {
    ...snap,
    dyno_bins: newBins,
    dyno_smooth_50rpm: newSmooth,
    wot_scatter_samples: newScatter,
    compliance: {
      ...snap.compliance,
      scale_weight_lbs: newWeightLbs,
      scale_weight_kg: Number(newMassKg.toFixed(1)),
      peak_whp: peakWhpExact,
      peak_whp_rounded: peakRounded,
      peak_bhp_rounded: Math.round(peakWhpExact * crankMult),
      nasa_6pt_whp: nasa6Exact,
      nasa_6pt_whp_rounded: nasa6Rounded,
      certified_whp: snap.compliance.filing_mode === 'nasa_6pt' ? nasa6Exact : peakWhpExact,
      certified_whp_rounded: certRounded,
      base_wt_hp: Number(baseWtHp.toFixed(2)),
      adjusted_wt_hp: Number(adjWtHp.toFixed(2)),
      margin_wt_hp: Number((adjWtHp - snap.compliance.min_class_ratio).toFixed(2)),
    },
  };

  const tq = computeTeamTorqueSummary(updatedSnap, Math.round(peakWhpExact), 1.0);
  return {
    ...session,
    scaleWeightLbs: newWeightLbs,
    peakWhpSae: peakWhpExact,
    peakWtqSae: gpsOnly ? 0 : tq.peakWtqLbFt,
    peakWtqRpm: gpsOnly ? 0 : tq.peakWtqRpm,
    avgWhpSae: nasa6Exact,
    analysisSnapshot: updatedSnap,
  };
}

/**
 * Converts any solved or combined AnalysisResponse (e.g., from Setup 1 or a Past Session)
 * into a PinnedBaselineRun so VirtualDynoPanel & ComplianceCertificateModal can overlay it in 1 click.
 */
export function buildPinnedBaselineFromAnalysis(
  source: AnalysisResponse,
  label: string
): PinnedBaselineRun {
  const c = source.compliance;
  const tq = computeTeamTorqueSummary(source, Math.round(c.peak_whp), 1.0);
  return {
    pinned_at_iso: new Date().toISOString(),
    label,
    vehicle_name: source.chassis.name,
    scale_weight_lbs: c.scale_weight_lbs,
    ambient_temp_f: c.ambient_temp_f,
    baro_inhg: c.baro_inhg,
    humidity_pct: c.humidity_pct,
    sae_j1349_factor: c.sae_j1349_factor,
    std_factor: c.std_factor,
    din_70020_factor: c.din_70020_factor,
    lap_window_label: source.lap_window_label || `${source.flying_laps_count} Flying Laps`,
    peak_whp_sae: c.peak_whp,
    peak_rpm: c.peak_rpm,
    peak_wtq_sae: source.gps_only_mode ? undefined : tq.peakWtqLbFt,
    powerband_avg_whp_sae: c.nasa_6pt_whp,
    dyno_smooth_50rpm: source.dyno_smooth_50rpm,
  };
}
