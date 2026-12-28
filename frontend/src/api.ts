import { unzipSync } from 'fflate';
import {
  analyzeOfflinePreset,
  BINARY_LOGGER_HINTS,
  clearLastUploadedSession,
  decodeTelemetryBytes,
  expandUploadedTelemetryFiles,
  getMergedLapGroupInfo,
  getOfflineCatalog,
  parseAndSolveUploadedFile,
  SUPPORTED_TELEMETRY_EXT_RE,
  type ExpandedTelemetryUpload,
  type MergedLapGroupInfo,
} from './offlineEngine';

export {
  expandUploadedTelemetryFiles,
  getMergedLapGroupInfo,
  type ExpandedTelemetryUpload,
  type MergedLapGroupInfo,
};
import {
  hasIracingIbtMagic,
  hasMotecLdMagic,
} from './nativeBinaryParsers';
import type { AnalysisResponse, MetadataCatalogResponse, SolveParams } from './types';
import {
  decompressXrzIfNeeded,
  hasXrkMagic,
  looksLikeGzip,
  looksLikePkZip,
  looksLikeZlib,
} from './xrkParser';

declare global {
  interface Window {
    __TRACKDYNO_STANDALONE__?: boolean;
    __TRACKDYNO_ENABLE_BACKEND__?: boolean;
  }
}

let backendReachable: boolean | null = null;

async function isBackendAvailable(): Promise<boolean> {
  if (
    typeof window !== 'undefined' &&
    (window.__TRACKDYNO_STANDALONE__ ||
      new URLSearchParams(window.location.search).get('standalone') === '1')
  ) {
    return false;
  }
  if (
    typeof window !== 'undefined' &&
    window.location.protocol !== 'http:' &&
    window.location.protocol !== 'https:'
  ) {
    return false;
  }
  if (backendReachable !== null) return backendReachable;
  if (
    typeof window !== 'undefined' &&
    window.__TRACKDYNO_ENABLE_BACKEND__ !== true &&
    window.location.port !== '8000' &&
    window.location.port !== '5173'
  ) {
    backendReachable = false;
    return false;
  }
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 900);
    const res = await fetch('./api/catalog', { signal: ctrl.signal });
    clearTimeout(timer);
    const ctype = res.headers.get('content-type') || '';
    if (!res.ok || !ctype.includes('application/json')) {
      backendReachable = false;
      return false;
    }
    const data = (await res.json()) as Partial<MetadataCatalogResponse>;
    const otherEntry = Array.isArray(data?.chassis_list)
      ? data.chassis_list.find((c) => c.id === 'other')
      : undefined;
    // Require up-to-date backend catalog schema (including 'other' Stock Lookup support);
    // otherwise fall back to the up-to-date client-side offlineEngine.
    backendReachable = Boolean(otherEntry && otherEntry.name.includes('Lookup'));
    return backendReachable;
  } catch {
    backendReachable = false;
    return false;
  }
}

export interface ValidatedTelemetryMeta {
  valid: boolean;
  formatLabel: string;
  error?: string;
}

export async function validateTelemetryFile(file: File): Promise<ValidatedTelemetryMeta> {
  const name = file.name.trim();
  const lower = name.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';

  if (file.size === 0) {
    return {
      valid: false,
      formatLabel: 'Empty File',
      error: `Selected file "${name}" is empty (0 bytes). Please upload a valid .xrk, .xrz, .zrk, .vbo, .ld, .ibt, .csv, .msl, .tsv, .txt, .log, or .zip telemetry file.`,
    };
  }

  if (ext && BINARY_LOGGER_HINTS[ext]) {
    return {
      valid: false,
      formatLabel: `Binary ${ext.toUpperCase()} Log`,
      error: `"${name}" is a binary ${ext.toUpperCase()} telemetry file. Please export it to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`,
    };
  }

  const headSniff = new Uint8Array(await file.slice(0, 512).arrayBuffer());
  const sniffedXrk = hasXrkMagic(headSniff);
  const sniffedMotecLd = hasMotecLdMagic(headSniff);
  const sniffedIbt = hasIracingIbtMagic(headSniff);

  if (
    !lower.endsWith('.zip') &&
    !SUPPORTED_TELEMETRY_EXT_RE.test(lower) &&
    !sniffedXrk &&
    !sniffedMotecLd &&
    !sniffedIbt
  ) {
    return {
      valid: false,
      formatLabel: 'Unsupported Format',
      error: `Unsupported file "${name}". Supported native & exported telemetry formats: .xrk, .xrz, .zrk, .vbo, .ld, .ibt, .csv, .msl, .tsv, .txt, .log, or .zip (AiM RaceStudio, Racelogic VBOX, Porsche Track Precision, MoTeC i2, TrackAddict, Harry's LapTimer, Track Attack, RaceBox, RaceChrono, MegaSquirt, iRacing).`,
    };
  }

  try {
    if (lower.endsWith('.zip')) {
      const head = headSniff.subarray(0, Math.min(4, headSniff.length));
      const isPkZip = head.length >= 2 && head[0] === 0x50 && head[1] === 0x4b;
      if (!isPkZip) {
        return {
          valid: false,
          formatLabel: 'Invalid ZIP',
          error: `File "${name}" does not have a valid ZIP archive header.`,
        };
      }
      try {
        const unzipped = unzipSync(new Uint8Array(await file.arrayBuffer()));
        const nonJunk = Object.entries(unzipped).filter(([entryPath, bytes]) => {
          const base = (entryPath.split('/').pop() || entryPath).trim();
          return (
            !entryPath.endsWith('/') &&
            !entryPath.includes('__MACOSX') &&
            Boolean(base) &&
            !base.startsWith('.') &&
            !base.startsWith('__') &&
            bytes.length > 0
          );
        });
        const hasSupported = nonJunk.some(([entryPath]) => {
          const base = (entryPath.split('/').pop() || entryPath).trim().toLowerCase();
          return base.endsWith('.zip') || SUPPORTED_TELEMETRY_EXT_RE.test(base);
        });
        if (!hasSupported) {
          const binEntry = nonJunk.find(([entryPath]) => {
            const dot = entryPath.lastIndexOf('.');
            const e = dot >= 0 ? entryPath.slice(dot).toLowerCase() : '';
            return Boolean(e && BINARY_LOGGER_HINTS[e]);
          });
          if (binEntry) {
            const dot = binEntry[0].lastIndexOf('.');
            const e = binEntry[0].slice(dot).toLowerCase();
            return {
              valid: false,
              formatLabel: `Binary ${e.toUpperCase()} Archive`,
              error: `ZIP archive contains binary ${e.toUpperCase()} files (${binEntry[0].split('/').pop()}). Please export to CSV or VBO in ${BINARY_LOGGER_HINTS[e]} and upload again.`,
            };
          }
          return {
            valid: false,
            formatLabel: 'Empty ZIP Archive',
            error: `ZIP archive "${name}" contains no supported telemetry logs (.xrk, .xrz, .zrk, .vbo, .ld, .ibt, .csv, .msl, .tsv, .txt, .log).`,
          };
        }
      } catch {
        return {
          valid: false,
          formatLabel: 'Corrupt ZIP',
          error: `File "${name}" could not be extracted as a valid ZIP archive.`,
        };
      }
      return { valid: true, formatLabel: 'ZIP Telemetry Archive' };
    }

    if (
      lower.endsWith('.xrk') ||
      lower.endsWith('.xrz') ||
      lower.endsWith('.zrk') ||
      sniffedXrk
    ) {
      if (sniffedXrk || looksLikeZlib(headSniff)) {
        return {
          valid: true,
          formatLabel: lower.endsWith('.zrk')
            ? 'AiM RaceStudio 3 (.ZRK)'
            : lower.endsWith('.xrz') || looksLikeZlib(headSniff)
              ? 'AiM RaceStudio 3 (.XRZ)'
              : 'AiM RaceStudio 3 (.XRK)',
        };
      }
      if (looksLikeGzip(headSniff) || looksLikePkZip(headSniff)) {
        try {
          const fullBytes = new Uint8Array(await file.arrayBuffer());
          const decomp = decompressXrzIfNeeded(fullBytes, name);
          if (hasXrkMagic(decomp.data)) {
            return {
              valid: true,
              formatLabel: lower.endsWith('.zrk')
                ? 'AiM RaceStudio 3 (.ZRK)'
                : 'AiM RaceStudio 3 (.XRZ)',
            };
          }
        } catch {
          // Fall through to invalid XRK/XRZ/ZRK error
        }
      }
      return {
        valid: false,
        formatLabel: 'Invalid XRK/XRZ/ZRK',
        error: `File "${name}" does not have a valid AiM RaceStudio .XRK, .XRZ, or .ZRK binary header.`,
      };
    }

    if (lower.endsWith('.ld') || sniffedMotecLd) {
      const fullBytes = new Uint8Array(await file.arrayBuffer());
      if (!hasMotecLdMagic(fullBytes)) {
        return {
          valid: false,
          formatLabel: 'Encrypted / Invalid .LD',
          error: `"${name}" uses encrypted MoTeC Pro M1/T2 security or an unsupported .LD header. Open the log in MoTeC i2 Pro and choose File -> Export Data -> CSV, then upload the CSV.`,
        };
      }
      return { valid: true, formatLabel: 'MoTeC i2 Pro (.LD)' };
    }

    if (lower.endsWith('.ibt') || sniffedIbt) {
      const ibtHead = new Uint8Array(await file.slice(0, 262144).arrayBuffer());
      // Validate against actual file size by checking header offsets on full or sliced header
      const dv = new DataView(ibtHead.buffer, ibtHead.byteOffset, ibtHead.byteLength);
      const validIbt =
        ibtHead.length >= 144 &&
        (dv.getInt32(0, true) === 1 || dv.getInt32(0, true) === 2) &&
        dv.getInt32(8, true) >= 1 &&
        dv.getInt32(8, true) <= 1000 &&
        dv.getInt32(24, true) >= 1 &&
        dv.getInt32(52, true) >= 112 &&
        dv.getInt32(52, true) < file.size;
      if (!validIbt) {
        return {
          valid: false,
          formatLabel: 'Invalid .IBT',
          error: `File "${name}" does not have a valid iRacing .IBT binary telemetry header.`,
        };
      }
      return { valid: true, formatLabel: 'iRacing Telemetry (.IBT)' };
    }

    const headBytes = new Uint8Array(await file.slice(0, 16384).arrayBuffer());
    let sampleText = '';
    try {
      sampleText = decodeTelemetryBytes(headBytes, name, file.size > 16384);
    } catch (decodeErr) {
      return {
        valid: false,
        formatLabel: 'Binary File',
        error: decodeErr instanceof Error ? decodeErr.message : `Unable to decode "${name}".`,
      };
    }

    if (!sampleText.trim()) {
      return {
        valid: false,
        formatLabel: 'Blank Telemetry File',
        error: `File "${name}" contains no readable telemetry header or rows.`,
      };
    }

    const lowSample = sampleText.toLowerCase();
    if (lower.endsWith('.vbo') || (lowSample.includes('[column names]') && lowSample.includes('[data]'))) {
      if (lowSample.includes('porsche') || lowSample.includes('track precision') || lowSample.includes('ptpa')) {
        return { valid: true, formatLabel: 'Porsche Track Precision (.VBO)' };
      }
      if (lowSample.includes('trackaddict') || lowSample.includes('racerender') || lowSample.includes('hp tuners')) {
        return { valid: true, formatLabel: 'TrackAddict (.VBO)' };
      }
      if (lowSample.includes("harry's") || lowSample.includes('laptimer') || lowSample.includes('gps-laptimer')) {
        return { valid: true, formatLabel: "Harry's LapTimer (.VBO)" };
      }
      if (lowSample.includes('track attack') || lowSample.includes('trackattack')) {
        return { valid: true, formatLabel: 'Track Attack (.VBO)' };
      }
      return { valid: true, formatLabel: 'Racelogic VBOX (.VBO)' };
    }
    if (lower.endsWith('.msl') || lowSample.includes('megasquirt') || lowSample.includes('tunerstudio')) {
      return { valid: true, formatLabel: 'MegaSquirt / TunerStudio (.MSL)' };
    }
    if (lower.endsWith('.tsv')) {
      return { valid: true, formatLabel: 'Tab-Delimited Telemetry (.TSV)' };
    }
    if (lowSample.includes('[column name]') || lowSample.includes('[header]')) {
      return { valid: true, formatLabel: 'Racelogic VBOX (.CSV)' };
    }
    if (lowSample.includes('porsche') || lowSample.includes('track precision') || (lowSample.includes('pedalforce') && lowSample.includes('enginespeed'))) {
      return { valid: true, formatLabel: 'Porsche Track Precision (.CSV)' };
    }
    if (lowSample.includes('beacon markers') || lowSample.includes('racestudio')) {
      return { valid: true, formatLabel: 'AiM RaceStudio (.CSV)' };
    }
    if (lowSample.includes('motec') || lowSample.includes('i2 pro')) {
      return { valid: true, formatLabel: 'MoTeC i2 Pro (.CSV)' };
    }
    if (lowSample.includes('racechrono')) {
      return { valid: true, formatLabel: 'RaceChrono Pro (.CSV)' };
    }
    if (lowSample.includes('trackaddict') || lowSample.includes('racerender')) {
      return { valid: true, formatLabel: 'TrackAddict (.CSV)' };
    }
    if (lowSample.includes("harry's") || lowSample.includes('laptimer') || lower.includes('laptimergpsrecdb')) {
      return { valid: true, formatLabel: "Harry's LapTimer (.CSV)" };
    }
    if (lowSample.includes('track attack') || lowSample.includes('trackattack')) {
      return { valid: true, formatLabel: 'Track Attack (.CSV)' };
    }
    if (lower.endsWith('.txt') || lower.endsWith('.log')) {
      return {
        valid: true,
        formatLabel: lower.endsWith('.log') ? 'Telemetry Log (.LOG)' : 'Text Telemetry Log (.TXT)',
      };
    }
    return { valid: true, formatLabel: 'CSV Telemetry Log' };
  } catch {
    return {
      valid: false,
      formatLabel: 'Read Error',
      error: `Unable to read "${name}". Please select a valid local telemetry file.`,
    };
  }
}

export async function resetUploadedSession(): Promise<void> {
  clearLastUploadedSession();
  if (await isBackendAvailable()) {
    try {
      await fetch('/api/reset', { method: 'POST' });
    } catch {
      // Ignore network errors when resetting offline
    }
  }
}

export async function fetchCatalog(): Promise<MetadataCatalogResponse> {
  if (!(await isBackendAvailable())) {
    return getOfflineCatalog();
  }
  try {
    const res = await fetch('/api/catalog');
    if (!res.ok) return getOfflineCatalog();
    return res.json();
  } catch {
    backendReachable = false;
    return getOfflineCatalog();
  }
}

export async function analyzeSession(params: SolveParams): Promise<AnalysisResponse> {
  if (!(await isBackendAvailable())) {
    return analyzeOfflinePreset(params);
  }
  try {
    const res = await fetch('/api/analyze/preset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) return analyzeOfflinePreset(params);
    return res.json();
  } catch {
    backendReachable = false;
    return analyzeOfflinePreset(params);
  }
}

export async function uploadTelemetryFile(
  file: File,
  params: Omit<SolveParams, 'preset_id' | 'use_last_upload'>
): Promise<AnalysisResponse> {
  if (!(await isBackendAvailable())) {
    return parseAndSolveUploadedFile(file, params);
  }
  let httpBadRequestError: Error | null = null;
  try {
    const form = new FormData();
    form.append('file', file);
    form.append('chassis_id', params.chassis_id);
    form.append('target_class', params.target_class);
    form.append('scale_weight_lbs', String(params.scale_weight_lbs));
    form.append('mod_factor', String(params.mod_factor));
    form.append('ambient_temp_f', String(params.ambient_temp_f));
    form.append('baro_inhg', String(params.baro_inhg));
    form.append('humidity_pct', String(params.humidity_pct));
    form.append('filing_mode', params.filing_mode);
    form.append('bound_cda_prior', String(params.bound_cda_prior));
    form.append('use_dynamic_fuel_mass', String(params.use_dynamic_fuel_mass));
    if (typeof params.cda_override_m2 === 'number' && params.cda_override_m2 > 0.2) {
      form.append('cda_override_m2', String(params.cda_override_m2));
    }
    if (typeof params.cda_bound_pct === 'number') {
      form.append('cda_bound_pct', String(params.cda_bound_pct));
    }
    if (params.vision_override_label) {
      form.append('vision_override_label', params.vision_override_label);
    }
    if (params.custom_make_model) {
      form.append('custom_make_model', params.custom_make_model);
    }
    if (params.custom_vehicle_category) {
      form.append('custom_vehicle_category', params.custom_vehicle_category);
    }
    if (typeof params.custom_drivetrain_loss_pct === 'number') {
      form.append('custom_drivetrain_loss_pct', String(params.custom_drivetrain_loss_pct));
    }
    if (typeof params.custom_fuel_tank_lbs === 'number') {
      form.append('custom_fuel_tank_lbs', String(params.custom_fuel_tank_lbs));
    }
    if (typeof params.wind_speed_mph === 'number') {
      form.append('wind_speed_mph', String(params.wind_speed_mph));
    }
    if (typeof params.wind_dir_deg === 'number') {
      form.append('wind_dir_deg', String(params.wind_dir_deg));
    }
    if (params.lap_window_mode) {
      form.append('lap_window_mode', params.lap_window_mode);
    }
    if (typeof params.lap_range_start === 'number') {
      form.append('lap_range_start', String(params.lap_range_start));
    }
    if (typeof params.lap_range_end === 'number') {
      form.append('lap_range_end', String(params.lap_range_end));
    }
    if (params.tire_compound) {
      form.append('tire_compound', params.tire_compound);
    }
    if (params.channel_overrides && Object.keys(params.channel_overrides).length > 0) {
      form.append('channel_overrides_json', JSON.stringify(params.channel_overrides));
    }

    const res = await fetch('/api/analyze/upload', {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      if (res.status === 400) {
        try {
          const errJson = (await res.json()) as { detail?: string };
          if (errJson?.detail) {
            httpBadRequestError = new Error(errJson.detail);
          }
        } catch {
          // ignore json parse failure
        }
        if (httpBadRequestError) throw httpBadRequestError;
      }
      return parseAndSolveUploadedFile(file, params);
    }
    return res.json();
  } catch (err) {
    if (httpBadRequestError && err === httpBadRequestError) {
      throw httpBadRequestError;
    }
    backendReachable = false;
    return parseAndSolveUploadedFile(file, params);
  }
}

export async function downloadPdfReport(params: SolveParams): Promise<'downloaded' | 'modal'> {
  if (!(await isBackendAvailable())) {
    return 'modal';
  }
  try {
    const res = await fetch('/api/report/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) return 'modal';
    const blob = await res.blob();
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : 'LapDyno_Audit_Report.pdf';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return 'downloaded';
  } catch {
    return 'modal';
  }
}
