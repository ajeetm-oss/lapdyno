import { gzipSync } from 'fflate';
import { doc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { getApps, initializeApp } from 'firebase/app';
import { FIREBASE_WEB_CONFIG } from './firebaseRuntimeAi';
import type { AnalysisResponse, TireCompound } from './types';
import { STORAGE_KEYS } from './unitSystem';
import { usabilityLogger } from './usageTelemetry';

const MAX_GZIP_BYTES = 10 * 1024 * 1024; // 10 MiB Spark-tier compressed guardrail
const MAX_B64_CHARS_PER_CHUNK = 700_000; // ~525 KB raw gzip per chunk (< 1 MiB Firestore doc limit)
const MAX_CHUNKS = 16;

const archivedFileHashes = new Set<string>();

export interface ArchiveTelemetryLogInput {
  file: File;
  fileSha256Hex: string;
  gzippedBytes?: Uint8Array;
  analysis: AnalysisResponse;
  resolvedMakeModel: string;
  catalogChassisId: string;
  tireCompound?: TireCompound;
}

function getFirestoreDb() {
  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp(FIREBASE_WEB_CONFIG);
  return getFirestore(app);
}

export function isTelemetryLogArchiveEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.archiveLogsConsent) !== 'false';
  } catch {
    return true;
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  const CHUNK_STEP = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_STEP) {
    const slice = bytes.subarray(i, Math.min(i + CHUNK_STEP, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function sanitizeFilename(raw: string): string {
  const cleaned = (raw || '')
    .replace(/[^\w.\- ()]/g, '_')
    .trim()
    .slice(0, 180);
  return cleaned || 'telemetry_session.log';
}

/**
 * Uploads opted-in anonymized telemetry log files as Spark-Free-Tier-compatible
 * base64-gzipped chunks under `/telemetry_log_submissions/{submissionId}/chunks/{idx}`.
 */
export async function archiveTelemetryLogSubmission(
  input: ArchiveTelemetryLogInput
): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!isTelemetryLogArchiveEnabled()) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const sha = (input.fileSha256Hex || '').toLowerCase().trim();
  if (!/^[0-9a-f]{64}$/.test(sha)) return;
  if (archivedFileHashes.has(sha)) return;
  archivedFileHashes.add(sha);

  try {
    const rawSize = input.file.size;
    if (rawSize <= 0 || rawSize > 120_000_000) return;

    let gz = input.gzippedBytes;
    if (!gz || gz.byteLength === 0) {
      const rawBuf = new Uint8Array(await input.file.arrayBuffer());
      gz = gzipSync(rawBuf, { level: 6 });
    }

    if (gz.byteLength <= 0 || gz.byteLength > MAX_GZIP_BYTES) {
      return;
    }

    const fullB64 = uint8ToBase64(gz);
    if (fullB64.length < 16) return;

    const chunks: string[] = [];
    for (let offset = 0; offset < fullB64.length; offset += MAX_B64_CHARS_PER_CHUNK) {
      chunks.push(fullB64.slice(offset, offset + MAX_B64_CHARS_PER_CHUNK));
    }
    if (chunks.length === 0 || chunks.length > MAX_CHUNKS) {
      return;
    }

    const { sessionId, visitorId, appVersion } = usabilityLogger.getIdentity();
    const host = (window.location?.hostname || 'unknown').slice(0, 120) || 'unknown';
    const nowMs = Date.now();
    const submissionId = `tls_${nowMs}_${sha.slice(0, 16)}`;

    const c = input.analysis.compliance;
    const scaleWeight = Number.isFinite(c.scale_weight_lbs)
      ? Math.max(500, Math.min(10000, Number(c.scale_weight_lbs.toFixed(1))))
      : 3000;
    const effCda = Number.isFinite(input.analysis.fitted_cda_m2)
      ? Math.max(0.2, Math.min(3.0, Number(input.analysis.fitted_cda_m2.toFixed(3))))
      : 0.75;
    const peakWhp = Number.isFinite(c.peak_whp)
      ? Math.max(0, Math.min(3000, Number(c.peak_whp.toFixed(1))))
      : 0;

    const db = getFirestoreDb();

    // 1. Write parent metadata doc first
    await setDoc(doc(db, 'telemetry_log_submissions', submissionId), {
      session_id: sessionId.slice(0, 64),
      visitor_id: visitorId.slice(0, 64),
      app_version: appVersion.slice(0, 32),
      host,
      created_at_ms: nowMs,
      created_at: serverTimestamp(),
      file_sha256: sha,
      original_filename: sanitizeFilename(input.file.name),
      detected_platform: (input.analysis.detected_platform || 'unknown').slice(0, 80) || 'unknown',
      raw_size_bytes: rawSize,
      gzip_size_bytes: gz.byteLength,
      chunk_count: chunks.length,
      resolved_make_model:
        (input.resolvedMakeModel || input.analysis.chassis.make_model || 'Vehicle')
          .trim()
          .slice(0, 120) || 'Vehicle',
      catalog_chassis_id: (input.catalogChassisId || 'other').trim().slice(0, 64) || 'other',
      scale_weight_lbs: scaleWeight,
      tire_compound: (input.tireCompound || input.analysis.tire_compound || 'r_comp_200tw').slice(
        0,
        40
      ),
      effective_cda_m2: effCda,
      track_name: (input.analysis.track_name || '').trim().slice(0, 120),
      peak_whp_sae: peakWhp,
      gps_only_mode: Boolean(input.analysis.gps_only_mode),
    });

    // 2. Write ordered base64-gzipped chunks
    for (let idx = 0; idx < chunks.length; idx++) {
      await setDoc(doc(db, 'telemetry_log_submissions', submissionId, 'chunks', String(idx)), {
        submission_id: submissionId,
        chunk_index: idx,
        chunk_count: chunks.length,
        created_at_ms: nowMs,
        gzip_b64: chunks[idx],
      });
    }
  } catch {
    archivedFileHashes.delete(sha);
  }
}
