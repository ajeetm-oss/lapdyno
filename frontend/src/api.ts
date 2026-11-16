import {
  getAuthRequestHeaders,
  getAuthorizedBusinessOfflineEngine,
  isEffectivelyOffline,
} from './entitlements';
import {
  BINARY_LOGGER_HINTS,
  clearLastUploadedSession,
  decodeTelemetryBytes,
  encodeGzippedChannelRequest,
  getLastThinClientSession,
  getThinClientCatalog,
  parseUploadedFileToThinPayload,
  SUPPORTED_TELEMETRY_EXT_RE,
} from './telemetryClientParser';
import type { AnalysisResponse, MetadataCatalogResponse, SolveParams } from './types';
import { hasXrkMagic, looksLikeZlib } from './xrkParser';

export const OFFLINE_BUSINESS_ERROR_PREFIX = 'OFFLINE_BUSINESS_REQUIRED:';

let lastUploadedRawFile: File | null = null;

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
      error: `Selected file "${name}" is empty (0 bytes). Please upload a valid .zip, .xrk, .xrz, .csv, .vbo, .tsv, .msl, or .txt telemetry log.`,
    };
  }

  if (ext && BINARY_LOGGER_HINTS[ext]) {
    return {
      valid: false,
      formatLabel: `Binary ${ext.toUpperCase()} Log`,
      error: `"${name}" is a binary ${ext.toUpperCase()} telemetry file. Please export it to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`,
    };
  }

  if (!lower.endsWith('.zip') && !SUPPORTED_TELEMETRY_EXT_RE.test(lower)) {
    return {
      valid: false,
      formatLabel: 'Unsupported Format',
      error: `Unsupported file "${name}". Supported telemetry formats: .zip, .xrk, .xrz, .csv, .vbo, .tsv, .msl, or .txt (VBOX, AiM, MoTeC, Garmin, RaceBox, RaceChrono, TrackAddict, MegaSquirt).`,
    };
  }

  try {
    if (lower.endsWith('.zip')) {
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      const isPkZip = head.length >= 2 && head[0] === 0x50 && head[1] === 0x4b;
      if (!isPkZip) {
        return {
          valid: false,
          formatLabel: 'Invalid ZIP',
          error: `File "${name}" does not have a valid ZIP archive header.`,
        };
      }
      return { valid: true, formatLabel: 'ZIP Telemetry Archive' };
    }

    if (lower.endsWith('.xrk') || lower.endsWith('.xrz')) {
      const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
      if (!hasXrkMagic(head) && !looksLikeZlib(head)) {
        return {
          valid: false,
          formatLabel: 'Invalid XRK/XRZ',
          error: `File "${name}" does not have a valid AiM RaceStudio .XRK or zlib-compressed .XRZ binary header.`,
        };
      }
      return {
        valid: true,
        formatLabel:
          lower.endsWith('.xrz') || looksLikeZlib(head)
            ? 'AiM RaceStudio 3 (.XRZ)'
            : 'AiM RaceStudio 3 (.XRK)',
      };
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
    if (lowSample.includes('beacon markers') || lowSample.includes('racestudio')) {
      return { valid: true, formatLabel: 'AiM RaceStudio (.CSV)' };
    }
    if (lowSample.includes('motec') || lowSample.includes('i2 pro')) {
      return { valid: true, formatLabel: 'MoTeC i2 Pro (.CSV)' };
    }
    if (lowSample.includes('garmin') || lowSample.includes('catalyst')) {
      return { valid: true, formatLabel: 'Garmin Catalyst (.CSV)' };
    }
    if (lowSample.includes('racechrono')) {
      return { valid: true, formatLabel: 'RaceChrono Pro (.CSV)' };
    }
    if (lowSample.includes('trackaddict') || lowSample.includes('racerender')) {
      return { valid: true, formatLabel: 'TrackAddict (.CSV)' };
    }
    if (lower.endsWith('.txt')) {
      return { valid: true, formatLabel: 'Text Telemetry Log (.TXT)' };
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
  lastUploadedRawFile = null;
  const offlineMod = await getAuthorizedBusinessOfflineEngine();
  if (offlineMod) {
    offlineMod.clearLastUploadedSession();
  }
  if (!isEffectivelyOffline()) {
    try {
      await fetch('/api/reset', { method: 'POST', headers: getAuthRequestHeaders() });
    } catch {
      // ignore network errors on reset
    }
  }
}

export async function fetchCatalog(): Promise<MetadataCatalogResponse> {
  if (isEffectivelyOffline()) {
    return getThinClientCatalog();
  }
  try {
    const res = await fetch('/api/catalog', { headers: getAuthRequestHeaders() });
    if (!res.ok) return getThinClientCatalog();
    return res.json();
  } catch {
    return getThinClientCatalog();
  }
}

async function throwHttpDetailError(res: Response, fallbackMsg: string): Promise<never> {
  let detail = fallbackMsg;
  try {
    const j = (await res.json()) as { detail?: string };
    if (j?.detail) detail = j.detail;
  } catch {
    // ignore json parse failure
  }
  throw new Error(detail);
}

export async function analyzeSession(params: SolveParams): Promise<AnalysisResponse> {
  if (isEffectivelyOffline()) {
    const offlineMod = await getAuthorizedBusinessOfflineEngine();
    if (offlineMod) {
      if (params.use_last_upload && lastUploadedRawFile) {
        return (await offlineMod.parseAndSolveUploadedFile(
          lastUploadedRawFile,
          params
        )) as AnalysisResponse;
      }
      return offlineMod.analyzeOfflinePreset(params) as AnalysisResponse;
    }
    throw new Error(
      `${OFFLINE_BUSINESS_ERROR_PREFIX} Offline solving requires an active Paid Business 72-Hour Offline Impound lease. Connect to the internet or upgrade to Paid Business.`
    );
  }

  const cachedThin = params.use_last_upload ? getLastThinClientSession() : null;
  const bodyPayload = cachedThin
    ? { ...params, session_id: cachedThin.session_id }
    : params;

  let res: Response;
  try {
    res = await fetch('/api/analyze/preset', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthRequestHeaders(),
      },
      body: JSON.stringify(bodyPayload),
    });
  } catch {
    const offlineMod = await getAuthorizedBusinessOfflineEngine();
    if (offlineMod) {
      return offlineMod.analyzeOfflinePreset(params) as AnalysisResponse;
    }
    throw new Error(
      'Unable to reach the TrackDyno cloud physics engine. Check your connection (or enable Paid Business Offline Mode before going trackside).'
    );
  }

  // Stateless Cloud Run cold-start recovery: re-send cached thin-client channels transparently
  if (res.status === 410 && cachedThin) {
    const gz = encodeGzippedChannelRequest(cachedThin, params);
    const retry = await fetch('/api/analyze/channels', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
        ...getAuthRequestHeaders(),
      },
      body: gz as unknown as BodyInit,
    });
    if (!retry.ok) {
      await throwHttpDetailError(retry, 'Failed to re-solve telemetry session.');
    }
    return retry.json();
  }

  if (!res.ok) {
    await throwHttpDetailError(res, 'Failed to analyze telemetry session.');
  }
  return res.json();
}

export async function uploadTelemetryFile(
  file: File,
  params: Omit<SolveParams, 'preset_id' | 'use_last_upload'>
): Promise<AnalysisResponse> {
  lastUploadedRawFile = file;

  if (isEffectivelyOffline()) {
    const offlineMod = await getAuthorizedBusinessOfflineEngine();
    if (offlineMod) {
      return (await offlineMod.parseAndSolveUploadedFile(file, params)) as AnalysisResponse;
    }
    throw new Error(
      `${OFFLINE_BUSINESS_ERROR_PREFIX} Offline telemetry solving requires Paid Business with an active 72-Hour Offline Impound lease.`
    );
  }

  // Thin-Client Architecture:
  // 1. Parse raw binary/CSV log locally in the browser (never uploading 20–50 MB raw files)
  // 2. Compress compact numeric channels with gzip (~80–350 KB)
  // 3. Solve physics, aero OLS, and tier-scoped diagnostics on backend/app/physics.py
  const thinSession = await parseUploadedFileToThinPayload(file, params.channel_overrides);
  const fullParams: SolveParams = {
    ...params,
    use_last_upload: true,
  };
  const gzBytes = encodeGzippedChannelRequest(thinSession, fullParams);

  let res: Response;
  try {
    res = await fetch('/api/analyze/channels', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
        ...getAuthRequestHeaders(),
      },
      body: gzBytes as unknown as BodyInit,
    });
  } catch {
    const offlineMod = await getAuthorizedBusinessOfflineEngine();
    if (offlineMod) {
      return (await offlineMod.parseAndSolveUploadedFile(file, params)) as AnalysisResponse;
    }
    throw new Error(
      'Unable to reach the TrackDyno cloud physics server. Connect to Wi-Fi/cellular or provision Paid Business Offline Mode.'
    );
  }

  if (!res.ok) {
    await throwHttpDetailError(res, 'Telemetry solve failed on server.');
  }
  return res.json();
}

export interface SweepCaseInput {
  id: string;
  label: string;
  params: SolveParams;
}

export interface SweepRowOutput {
  id: string;
  label: string;
  peak_whp: number;
  nasa_6pt_whp: number;
  adjusted_wt_hp: number;
  min_class_ratio: number;
  verdict: 'PASS' | 'BORDERLINE' | 'FLAGGED';
  fitted_cda_m2: number;
  crr_used: number;
}

export async function runServerParameterSweep(
  cases: SweepCaseInput[]
): Promise<SweepRowOutput[] | null> {
  if (isEffectivelyOffline() || cases.length === 0) return null;
  const cachedThin = getLastThinClientSession();
  const payloadCases = cases.map((c) => ({
    id: c.id,
    label: c.label,
    params:
      c.params.use_last_upload && cachedThin
        ? { ...c.params, session_id: cachedThin.session_id }
        : c.params,
  }));

  try {
    const res = await fetch('/api/analyze/sweep', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthRequestHeaders(),
      },
      body: JSON.stringify({ cases: payloadCases }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { rows?: SweepRowOutput[] };
    return data.rows || null;
  } catch {
    return null;
  }
}

export async function downloadPdfReport(params: SolveParams): Promise<'downloaded' | 'modal'> {
  if (isEffectivelyOffline()) {
    return 'modal';
  }
  const cachedThin = params.use_last_upload ? getLastThinClientSession() : null;
  const bodyPayload = cachedThin
    ? { ...params, session_id: cachedThin.session_id }
    : params;
  try {
    const res = await fetch('/api/report/pdf', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthRequestHeaders(),
      },
      body: JSON.stringify(bodyPayload),
    });
    if (!res.ok) return 'modal';
    const blob = await res.blob();
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename="([^"]+)"/);
    const filename = match ? match[1] : 'NASA_TrackDyno_Report.pdf';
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
