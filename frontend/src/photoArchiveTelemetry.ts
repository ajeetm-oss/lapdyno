import { doc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { getApps, initializeApp } from 'firebase/app';
import { FIREBASE_WEB_CONFIG } from './firebaseRuntimeAi';
import type { UploadedCarPhotoInput } from './frontierAi';
import type { VehicleCategory, VisionPriorAssessment } from './types';
import { STORAGE_KEYS } from './unitSystem';
import { usabilityLogger } from './usageTelemetry';

export type PhotoIdentificationSource = 'vision_ai' | 'user_manual' | 'catalog_selected';

interface ArchivedPhotoItem {
  idx: number;
  name: string;
  viewpoint: string;
  mime: 'image/webp' | 'image/jpeg';
  w: number;
  h: number;
  data_url: string;
}

export interface ArchiveVehiclePhotosInput {
  photos: UploadedCarPhotoInput[];
  assessment: VisionPriorAssessment | null;
  isUnlistedCar: boolean;
  catalogChassisId: string;
  identificationSource: PhotoIdentificationSource;
  resolvedMakeModel: string;
  vehicleCategory: VehicleCategory;
  scaleWeightLbs: number;
  overwrittenCdaM2: number;
}

const archivedFingerprints = new Set<string>();

function getFirestoreDb() {
  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp(FIREBASE_WEB_CONFIG);
  return getFirestore(app);
}

function fnv1aHex(str: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const a = (h1 >>> 0).toString(16).padStart(8, '0');
  const b = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${a}${b}`;
}

async function compressPhotoForFirestoreArchive(
  dataUrl: string,
  maxW = 512,
  maxH = 340
): Promise<{ mime: 'image/webp' | 'image/jpeg'; w: number; h: number; data_url: string } | null> {
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / Math.max(img.width, 1), maxH / Math.max(img.height, 1));
      const w = Math.max(32, Math.min(1024, Math.round(img.width * scale)));
      const h = Math.max(32, Math.min(1024, Math.round(img.height * scale)));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);

      for (const quality of [0.68, 0.54, 0.42]) {
        const webp = canvas.toDataURL('image/webp', quality);
        if (webp.startsWith('data:image/webp;base64,') && webp.length >= 64 && webp.length <= 170000) {
          resolve({ mime: 'image/webp', w, h, data_url: webp });
          return;
        }
        const jpeg = canvas.toDataURL('image/jpeg', quality);
        if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length >= 64 && jpeg.length <= 170000) {
          resolve({ mime: 'image/jpeg', w, h, data_url: jpeg });
          return;
        }
      }
      resolve(null);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function sanitizeFilename(raw: string, fallbackIdx: number): string {
  const cleaned = (raw || '')
    .replace(/[^\w.\- ()]/g, '_')
    .trim()
    .slice(0, 120);
  return cleaned || `car_photo_${fallbackIdx}.jpg`;
}

/**
 * Stores compact WebP/JPEG copies of user-uploaded car photos in Cloud Firestore
 * (`/vehicle_photo_submissions/{submissionId}`) within Spark Free Tier limits.
 * Built-in sample photos (`presetChassisId` / `presetTags`) are skipped.
 */
export async function archiveVehiclePhotoSubmission(
  input: ArchiveVehiclePhotosInput
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(STORAGE_KEYS.archivePhotosConsent) === 'false') return;
  } catch {
    // Ignore storage read error
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  // Skip built-in sample photos — only archive real user-uploaded photos
  const realPhotos = input.photos
    .filter((p) => !p.presetChassisId && !Array.isArray(p.presetTags))
    .slice(0, 4);
  if (realPhotos.length === 0) return;

  const resolvedModel = (input.resolvedMakeModel || 'Unidentified Vehicle').trim().slice(0, 120) || 'Unidentified Vehicle';
  const detectedModel = (input.assessment?.detected_make_model || '').trim().slice(0, 120);
  const photoSig = realPhotos
    .map((p) => `${p.name}:${p.dataUrl.length}:${p.dataUrl.slice(-48)}`)
    .join('|');
  const dedupeKey = fnv1aHex(
    `${photoSig}|${input.identificationSource}|${resolvedModel.toLowerCase()}|${input.vehicleCategory}`
  );
  if (archivedFingerprints.has(dedupeKey)) return;
  archivedFingerprints.add(dedupeKey);

  try {
    const encodedPhotos: ArchivedPhotoItem[] = [];
    const viewpoints = input.assessment?.photo_viewpoints || [];

    for (let i = 0; i < realPhotos.length; i++) {
      const p = realPhotos[i];
      const compressed = await compressPhotoForFirestoreArchive(p.dataUrl);
      if (!compressed) continue;
      const vp = (viewpoints[i]?.viewpoint || 'unknown').slice(0, 32) || 'unknown';
      encodedPhotos.push({
        idx: i + 1,
        name: sanitizeFilename(p.name, i + 1),
        viewpoint: vp,
        mime: compressed.mime,
        w: compressed.w,
        h: compressed.h,
        data_url: compressed.data_url,
      });
    }

    if (encodedPhotos.length === 0) return;

    const { sessionId, visitorId, appVersion } = usabilityLogger.getIdentity();
    const host = (window.location?.hostname || 'unknown').slice(0, 120) || 'unknown';
    const aeroIds = (input.assessment?.aero_features || [])
      .filter((f) => f.detected)
      .map((f) => f.id.slice(0, 40))
      .filter((id) => id.length >= 1)
      .slice(0, 10);

    const confidence = Math.max(
      0,
      Math.min(100, Math.round(Number(input.assessment?.confidence_pct) || 0))
    );
    const weight = Number.isFinite(input.scaleWeightLbs)
      ? Math.max(0, Math.min(10000, Math.round(input.scaleWeightLbs)))
      : 0;
    const cda = Number.isFinite(input.overwrittenCdaM2)
      ? Math.max(0.2, Math.min(3.0, Number(input.overwrittenCdaM2.toFixed(3))))
      : 0.735;
    const catalogId = (input.catalogChassisId || 'other').trim().slice(0, 64) || 'other';

    const nowMs = Date.now();
    const submissionId = `ps_${nowMs}_${dedupeKey}`;
    const db = getFirestoreDb();

    await setDoc(doc(db, 'vehicle_photo_submissions', submissionId), {
      session_id: sessionId.slice(0, 64),
      visitor_id: visitorId.slice(0, 64),
      app_version: appVersion.slice(0, 32),
      host,
      created_at_ms: nowMs,
      created_at: serverTimestamp(),
      is_unlisted_car: Boolean(input.isUnlistedCar),
      catalog_chassis_id: catalogId,
      identification_source: input.identificationSource,
      detected_make_model: detectedModel,
      resolved_make_model: resolvedModel,
      vehicle_category: input.vehicleCategory,
      confidence_pct: confidence,
      scale_weight_lbs: weight,
      overwritten_cda_m2: cda,
      aero_feature_ids: aeroIds,
      photo_count: encodedPhotos.length,
      photos: encodedPhotos,
    });
  } catch {
    // Allow retry if transient offline/network error occurred, without surfacing errors to end user
    archivedFingerprints.delete(dedupeKey);
  }
}
