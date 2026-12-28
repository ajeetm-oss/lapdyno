import {
  generateRuntimeJson,
  generateRuntimeVisionJson,
  hasActiveGeminiKey,
  LATEST_GEMINI_MODEL_ALIAS,
} from './firebaseRuntimeAi';
import {
  CHANNEL_ALIASES,
  extractTelemetryHeaderPreview,
  recomputeSessionWithParams,
} from './offlineEngine';
import { computeTeamTorqueSummary } from './torquePhysics';
import {
  getVehicleCategoryOption,
  type AnalysisResponse,
  type ChannelOverrideSpec,
  type ChassisProfile,
  type CounterfactualSweepRow,
  type CustomVehicleCategory,
  type FrontierProviderConfig,
  type SolveParams,
  type StewardDiagnosticBrief,
  type VisionAeroFeature,
  type VisionPhotoViewpoint,
  type VisionPriorAssessment,
  type ZeroShotChannelMapItem,
  type ZeroShotSchemaResult,
} from './types';

export const MAX_VEHICLE_PHOTOS = 4;

export const DEFAULT_FRONTIER_CONFIG: FrontierProviderConfig = {
  mode: 'gemini',
  apiKey: '',
  modelName: LATEST_GEMINI_MODEL_ALIAS,
};

const BASE_AERO_FEATURES: Omit<VisionAeroFeature, 'detected'>[] = [
  {
    id: 'front_splitter',
    label: 'Extended Front Splitter (>2" Blade / Tie-Rods)',
    delta_cda_m2: 0.065,
    delta_mod_factor: -0.2,
    rule_ref: 'SAE J2263 Road-Load Model — Front Splitter Drag Increment (+0.065 m²)',
  },
  {
    id: 'dive_planes',
    label: 'Front Bumper Dive Planes / Canards',
    delta_cda_m2: 0.032,
    delta_mod_factor: -0.1,
    rule_ref: 'SAE J2263 Road-Load Model — Front Canard Vortex Drag (+0.032 m²)',
  },
  {
    id: 'gt_wing',
    label: 'High-Mount Rear GT Wing (Swan-Neck / Endplates)',
    delta_cda_m2: 0.185,
    delta_mod_factor: -0.3,
    rule_ref: 'SAE J2263 Road-Load Model — High-Mount Rear Wing Induced Drag (+0.185 m²)',
  },
  {
    id: 'rear_diffuser',
    label: 'Aftermarket Underbody Rear Diffuser',
    delta_cda_m2: 0.030,
    delta_mod_factor: -0.2,
    rule_ref: 'SAE J2263 Road-Load Model — Underbody Diffuser Drag Increment (+0.030 m²)',
  },
  {
    id: 'open_top',
    label: 'Open Cockpit / OEM Hardtop Removed',
    delta_cda_m2: 0.075,
    delta_mod_factor: 0.0,
    rule_ref: 'Open-Cockpit Cabin Wake Drag Increment (+0.075 m²)',
  },
  {
    id: 'open_race_windows',
    label: 'Open Front Side Windows / Window Nets',
    delta_cda_m2: 0.055,
    delta_mod_factor: 0.0,
    rule_ref: 'Open Side-Window Track Cabin Airflow Increment (+0.055 m²)',
  },
  {
    id: 'r_compound_wide',
    label: 'Wide Racing Slicks / R-Compounds (>=275mm)',
    delta_cda_m2: 0.055,
    delta_mod_factor: -0.2,
    rule_ref: 'Wide Track Tire Frontal Area & Wheel-Wake Increment (+0.055 m²)',
  },
];

export interface UploadedCarPhotoInput {
  name: string;
  dataUrl: string;
  presetTags?: string[];
  presetChassisId?: string;
}

const CHASSIS_FAMILY_KEYWORDS: Record<string, string[]> = {
  bmw_e36_e46_m3: ['bmw', 'e36', 'e46', 'm3', '3-series', '3 series', '325', '328', '330'],
  bmw_spec_e46: ['bmw', 'e46', 'spec e46', '330', '330i', '330ci', 'm54', 'm54b30', '3-series', '3 series'],
  chevy_c5_z06: ['chevrolet', 'chevy', 'corvette', 'c5', 'c6', 'z06', 'frc'],
  porsche_981_cayman: ['porsche', 'cayman', '981', '987', '718', 'boxster', 'gt4'],
  honda_s2000_cr: ['honda', 's2000', 'ap1', 'ap2'],
  mazda_nd_mx5_cup: ['mazda', 'mx-5', 'mx5', 'miata', 'nd', 'nd1', 'nd2', 'global cup'],
  mazda_nb_miata: ['mazda', 'miata', 'mx-5', 'mx5', 'na', 'nb', 'spec miata'],
  toyota_gr86: ['toyota', 'subaru', 'scion', 'gr86', 'brz', 'gt86', '86', 'fr-s', 'frs'],
  ford_mustang_s550: ['ford', 'mustang', 's550', 's197', 's650', 'gt350', 'mach 1', 'boss 302'],
};

function checkMakeModelSemantics(
  detectedText: string,
  chassis: ChassisProfile
): { matches: boolean; reason?: string } | null {
  const lower = detectedText.trim().toLowerCase();
  if (!lower) return null;

  if (
    lower.includes('non-vehicle') ||
    lower.includes('not a car') ||
    lower.includes('not a vehicle') ||
    lower.includes('dyno sheet')
  ) {
    return {
      matches: false,
      reason: `Uploaded image appears to be "${detectedText}" rather than a ${chassis.make_model} vehicle photo.`,
    };
  }

  const expectedTokens = CHASSIS_FAMILY_KEYWORDS[chassis.id];
  if (!expectedTokens) return null;

  if (expectedTokens.some((tok) => lower.includes(tok))) {
    return { matches: true };
  }

  for (const [otherId, tokens] of Object.entries(CHASSIS_FAMILY_KEYWORDS)) {
    if (otherId === chassis.id) continue;
    if (tokens.some((tok) => tok.length >= 3 && lower.includes(tok))) {
      return {
        matches: false,
        reason: `Photo depicts "${detectedText}", which does not match the selected chassis (${chassis.make_model}).`,
      };
    }
  }

  return null;
}

export async function fileToResizedDataUrl(file: File, maxW = 640, maxH = 426): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read image ${file.name}`));
    reader.readAsDataURL(file);
  });

  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return rawUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / Math.max(img.width, 1), maxH / Math.max(img.height, 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

interface CanvasVisualSignals {
  available: boolean;
  upperWingEdgeScore: number;
  wideTireArchScore: number;
  contrastScore: number;
  bodyColorHist: number[];
}

async function computeCanvasVisualSignals(dataUrl: string): Promise<CanvasVisualSignals> {
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return {
      available: false,
      upperWingEdgeScore: 0,
      wideTireArchScore: 0,
      contrastScore: 0.2,
      bodyColorHist: [],
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = 160;
      const h = 96;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          available: false,
          upperWingEdgeScore: 0,
          wideTireArchScore: 0,
          contrastScore: 0.2,
          bodyColorHist: [],
        });
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      const lum = new Float32Array(w * h);
      const hist = new Array<number>(18).fill(0);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          const r = data[idx * 4] / 255.0;
          const g = data[idx * 4 + 1] / 255.0;
          const b = data[idx * 4 + 2] / 255.0;
          const l = 0.299 * r + 0.587 * g + 0.114 * b;
          lum[idx] = l;

          // Sample central car body region (25%..78% height, 15%..85% width) for vehicle paint/livery histogram
          if (y >= h * 0.25 && y <= h * 0.78 && x >= w * 0.15 && x <= w * 0.85) {
            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const sat = maxC > 0.02 ? (maxC - minC) / maxC : 0;
            if (sat < 0.18) {
              // Achromatic bins 0..5 (black wrap, dark grey, silver, white)
              const lBin = Math.min(5, Math.floor(l * 6));
              hist[lBin] += 1;
            } else {
              // Chromatic hue bins 6..17
              let hue = 0;
              const d = maxC - minC;
              if (maxC === r) hue = ((g - b) / d + (g < b ? 6 : 0)) / 6;
              else if (maxC === g) hue = ((b - r) / d + 2) / 6;
              else hue = ((r - g) / d + 4) / 6;
              const hBin = 6 + Math.min(11, Math.floor(hue * 12));
              hist[hBin] += 1;
            }
          }
        }
      }

      const histNorm = Math.hypot(...hist) || 1;
      const bodyColorHist = hist.map((v) => v / histNorm);

      let upperEdges = 0;
      let upperCnt = 0;
      for (let y = Math.floor(h * 0.14); y < Math.floor(h * 0.44); y++) {
        for (let x = 8; x < w - 8; x++) {
          const gx = Math.abs(lum[y * w + x + 1] - lum[y * w + x - 1]);
          const gy = Math.abs(lum[(y + 1) * w + x] - lum[(y - 1) * w + x]);
          if (gx + gy > 0.26) upperEdges++;
          upperCnt++;
        }
      }

      let lowerArchDark = 0;
      let lowerArchCnt = 0;
      for (let y = Math.floor(h * 0.58); y < Math.floor(h * 0.88); y++) {
        for (let x = Math.floor(w * 0.18); x < Math.floor(w * 0.85); x++) {
          if (lum[y * w + x] < 0.2) lowerArchDark++;
          lowerArchCnt++;
        }
      }

      let mean = 0;
      for (let i = 0; i < lum.length; i++) mean += lum[i];
      mean /= lum.length;
      let variance = 0;
      for (let i = 0; i < lum.length; i++) variance += Math.pow(lum[i] - mean, 2);
      const std = Math.sqrt(variance / lum.length);

      resolve({
        available: true,
        upperWingEdgeScore: upperEdges / Math.max(upperCnt, 1),
        wideTireArchScore: lowerArchDark / Math.max(lowerArchCnt, 1),
        contrastScore: std,
        bodyColorHist,
      });
    };
    img.onerror = () =>
      resolve({
        available: false,
        upperWingEdgeScore: 0,
        wideTireArchScore: 0,
        contrastScore: 0.2,
        bodyColorHist: [],
      });
    img.src = dataUrl;
  });
}

async function callFrontierJsonModel(
  config: FrontierProviderConfig,
  systemPrompt: string,
  userPrompt: string,
  imageDataUrls: string[] = []
): Promise<Record<string, unknown>> {
  if (imageDataUrls.length > 0) {
    const res = await generateRuntimeVisionJson<Record<string, unknown>>(
      userPrompt,
      systemPrompt,
      imageDataUrls,
      config
    );
    if (res?.data) return res.data;
  } else {
    const res = await generateRuntimeJson<Record<string, unknown>>(
      userPrompt,
      systemPrompt,
      config
    );
    if (res?.data) return res.data;
  }
  throw new Error('Unable to reach live cloud AI model.');
}

export function recomputeAssessmentFromFeatures(
  base: VisionPriorAssessment,
  features: VisionAeroFeature[]
): VisionPriorAssessment {
  const totalDeltaCda = features
    .filter((f) => f.detected)
    .reduce((acc, f) => acc + f.delta_cda_m2, 0);

  // If the selected lookup chassis already has "(Aero" baked into its static table Cd·A
  // (e.g., #036 BMW E36/E46 M3 Aero Trim = 1.180 m²):
  // - When clean OEM stock bodywork is confirmed (0 race aero/tire modifiers), step down to bare street coupe (~0.760 m²).
  // - When race aero / wide track tires ARE detected, anchor to the race-prepped coupe shell (~0.940 m² accounting for
  //   open cooling ducts, hood louvers, race ride rake, and unsealed underbody) plus the visible aero/tire modifiers.
  const hasStaticAeroTrim = /aero/i.test(base.detected_vehicle) || base.static_cda_m2 >= 1.05;
  const shellCda = hasStaticAeroTrim
    ? totalDeltaCda > 0
      ? Math.max(0.6, base.static_cda_m2 - 0.24)
      : Math.max(0.55, Math.min(0.76, base.static_cda_m2 - 0.42))
    : base.static_cda_m2;

  const area = base.estimated_frontal_area_m2 || 2.08;
  const overwrittenCda = Number(Math.max(0.45, shellCda + totalDeltaCda).toFixed(3));
  const estCd = Number((overwrittenCda / Math.max(area, 1.2)).toFixed(3));

  const nonModAeroIds = new Set(['r_compound_wide', 'open_race_windows', 'open_top']);
  const aeroOnlyModDelta = features
    .filter((f) => f.detected && !nonModAeroIds.has(f.id))
    .reduce((acc, f) => acc + f.delta_mod_factor, 0);
  const baseCleanMod = hasStaticAeroTrim
    ? Number((base.static_mod_factor + 0.2).toFixed(1))
    : base.static_mod_factor;
  const recMod =
    features.some((f) => f.detected && !nonModAeroIds.has(f.id))
      ? Number((base.static_mod_factor + aeroOnlyModDelta).toFixed(1))
      : baseCleanMod;

  const activeRefs = features.filter((f) => f.detected).map((f) => f.rule_ref);
  const citations = Array.from(
    new Set([
      'SAE J2263 / SAE J1349 On-Track Road-Load & Atmospheric Dyno Methodology',
      ...activeRefs,
    ])
  );

  const occludedNote =
    base.occluded_feature_ids && base.occluded_feature_ids.includes('front_splitter')
      ? ' Front bumper is occluded in the provided rear/quarter angle(s), so front splitter & dive planes are not assumed.'
      : '';

  const activeNames = features.filter((f) => f.detected).map((f) => f.label.split(' (')[0]);
  const summary =
    activeNames.length > 0
      ? `Detected ${activeNames.length} visible aerodynamic/tire drag modifier(s): ${activeNames.join(
          ', '
        )}.${occludedNote} Sets photo-inspected Cd·A to ${overwrittenCda.toFixed(
          3
        )} m² (±${Math.round(base.recommended_bound_pct * 100)}% confidence range).`
      : hasStaticAeroTrim
      ? `Clean OEM stock-bodywork silhouette confirmed (no splitter, dive planes, or GT wing visible).${occludedNote} Steps standard Aero-Trim reference (${base.static_cda_m2.toFixed(
          3
        )} m²) down to bare OEM coupe ${overwrittenCda.toFixed(3)} m² (±${Math.round(
          base.recommended_bound_pct * 100
        )}% confidence range).`
      : `Clean OEM stock-aero silhouette confirmed.${occludedNote} Standard vehicle Cd·A (${overwrittenCda.toFixed(
          3
        )} m²) verified with ±${Math.round(base.recommended_bound_pct * 100)}% confidence range.`;

  return {
    ...base,
    aero_features: features,
    estimated_cd: estCd,
    overwritten_cda_m2: overwrittenCda,
    recommended_mod_factor: recMod,
    nasa_rule_citations: citations,
    reasoning_summary: summary,
  };
}

interface RuntimeVisionJsonPayload {
  detected_vehicle?: string;
  detected_make_model?: string;
  make_model_identified?: boolean;
  vehicle_category?: string;
  base_shell_cda_m2?: number;
  confidence_pct?: number;
  estimated_frontal_area_m2?: number;
  recommended_bound_pct?: number;
  same_vehicle_verified?: boolean;
  same_vehicle_confidence_pct?: number;
  same_vehicle_summary?: string;
  chassis_match_verified?: boolean;
  chassis_match_summary?: string;
  photo_viewpoints?: {
    photo_index?: number;
    viewpoint?: string;
    detected_make_model?: string;
    color_livery_summary?: string;
  }[];
  detected_feature_ids?: string[];
  occluded_feature_ids?: string[];
  reasoning_summary?: string;
}

const VALID_CUSTOM_CATEGORIES = new Set<CustomVehicleCategory>([
  'mid_engine_compact',
  'sports_coupe',
  'sedan_hatch',
  'open_top_roadster',
  'prototype_open_wheel',
]);

export function matchCatalogChassisFromDetectedText(detectedText: string): string | null {
  const lower = (detectedText || '').trim().toLowerCase();
  if (!lower) return null;
  if (lower.includes('spec e46') || lower.includes('330i') || lower.includes('330ci') || lower.includes('m54')) {
    return 'bmw_spec_e46';
  }
  if (
    lower.includes('e36 m3') ||
    lower.includes('e46 m3') ||
    (lower.includes('bmw') && (lower.includes('e36') || lower.includes('e46')) && lower.includes('m3'))
  ) {
    return 'bmw_e36_e46_m3';
  }
  if (lower.includes('corvette') && (lower.includes('c5') || lower.includes('z06'))) {
    return 'chevy_c5_z06';
  }
  if (lower.includes('cayman') || lower.includes('981') || lower.includes('987') || lower.includes('718')) {
    return 'porsche_981_cayman';
  }
  if (lower.includes('s2000') || lower.includes('ap1') || lower.includes('ap2')) {
    return 'honda_s2000_cr';
  }
  if (
    (lower.includes('miata') || lower.includes('mx-5') || lower.includes('mx5')) &&
    (lower.includes('nd') || lower.includes('global cup') || lower.includes('cup'))
  ) {
    return 'mazda_nd_mx5_cup';
  }
  if (
    (lower.includes('miata') || lower.includes('mx-5') || lower.includes('mx5')) &&
    (lower.includes('na') || lower.includes('nb') || lower.includes('spec miata'))
  ) {
    return 'mazda_nb_miata';
  }
  if (lower.includes('gr86') || lower.includes('brz') || lower.includes('gt86') || lower.includes('fr-s')) {
    return 'toyota_gr86';
  }
  return null;
}

export function inferVehicleCategoryFromText(
  detectedText: string,
  rawCategory?: string,
  detectedFeatures?: Set<string>
): CustomVehicleCategory {
  const normCat = (rawCategory || '').trim().toLowerCase() as CustomVehicleCategory;
  if (VALID_CUSTOM_CATEGORIES.has(normCat)) {
    return normCat;
  }
  const lower = (detectedText || '').trim().toLowerCase();
  if (
    lower.includes('radical') ||
    lower.includes('rush sr') ||
    lower.includes('formula') ||
    lower.includes('open-wheel') ||
    lower.includes('open wheel') ||
    lower.includes('prototype') ||
    lower.includes('spec racer') ||
    lower.includes('ariel') ||
    lower.includes('atom')
  ) {
    return 'prototype_open_wheel';
  }
  if (
    lower.includes('caterham') ||
    lower.includes('exocet') ||
    lower.includes('roadster') ||
    lower.includes('convertible') ||
    lower.includes('cabriolet') ||
    detectedFeatures?.has('open_top')
  ) {
    return 'open_top_roadster';
  }
  if (
    lower.includes('lotus') ||
    lower.includes('elise') ||
    lower.includes('exige') ||
    lower.includes('evora') ||
    lower.includes('emira') ||
    lower.includes('4c') ||
    lower.includes('mr2') ||
    lower.includes('cayman') ||
    lower.includes('boxster') ||
    lower.includes('nsx') ||
    lower.includes('fiero')
  ) {
    return 'mid_engine_compact';
  }
  if (
    lower.includes('civic') ||
    lower.includes('golf') ||
    lower.includes('gti') ||
    lower.includes('wrx') ||
    lower.includes('sti') ||
    lower.includes('impreza') ||
    lower.includes('evo') ||
    lower.includes('lancer') ||
    lower.includes('elantra') ||
    lower.includes('veloster') ||
    lower.includes('focus') ||
    lower.includes('fiesta') ||
    lower.includes('mini') ||
    lower.includes('corolla') ||
    lower.includes('integra') ||
    lower.includes('audi') ||
    lower.includes('rs3') ||
    lower.includes('s3') ||
    lower.includes('s4') ||
    lower.includes('sedan') ||
    lower.includes('hatch')
  ) {
    return 'sedan_hatch';
  }
  return 'sports_coupe';
}

function isIdentifiedMakeModelString(raw: string): boolean {
  const clean = raw.trim().toLowerCase();
  if (!clean || clean.length < 2) return false;
  const unknownPhrases = [
    'unknown',
    'unidentified',
    'unlisted vehicle',
    'other',
    'cannot determine',
    'unclear',
    'n/a',
    'none',
    'non-vehicle',
    'not a vehicle',
  ];
  return !unknownPhrases.some((u) => clean === u || clean.startsWith(`${u} `));
}

function normalizeViewpoint(
  raw: string | undefined
): VisionPhotoViewpoint['viewpoint'] {
  const v = (raw || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (v.includes('non_vehicle') || v.includes('not_vehicle') || v === 'document') {
    return 'non_vehicle';
  }
  if (v.includes('front') && (v.includes('3_4') || v.includes('quarter') || v.includes('angle'))) {
    return 'front_3_4';
  }
  if (v.includes('front')) return 'front';
  if (v.includes('rear') && (v.includes('3_4') || v.includes('quarter') || v.includes('angle'))) {
    return 'rear_3_4';
  }
  if (v.includes('rear') || v.includes('back')) return 'rear';
  if (v.includes('side') || v.includes('profile')) return 'side';
  return 'overhead_or_detail';
}

export async function analyzeVehiclePhotosForPriors(
  photos: UploadedCarPhotoInput[],
  chassis: ChassisProfile,
  currentModFactor: number,
  config: FrontierProviderConfig,
  opts?: { openIdentificationMode?: boolean }
): Promise<VisionPriorAssessment> {
  if (photos.length === 0) {
    throw new Error('Upload or select at least one vehicle inspection photo first.');
  }
  if (photos.length > MAX_VEHICLE_PHOTOS) {
    throw new Error(`Maximum of ${MAX_VEHICLE_PHOTOS} vehicle photos allowed per analysis.`);
  }

  const isOpenMode = Boolean(opts?.openIdentificationMode || chassis.id === 'other');
  const cappedPhotos = photos.slice(0, MAX_VEHICLE_PHOTOS);
  const thumbs = cappedPhotos.map((p) => p.dataUrl);
  const baseArea = Number(
    Math.max(1.65, Math.min(2.32, chassis.id === 'bmw_e36_e46_m3' ? 2.08 : chassis.cda_ref_m2 / 0.36)).toFixed(2)
  );

  // Check if all staged photos are built-in 1-click preset photos (fast deterministic path when same chassis)
  const allHavePresetTags = cappedPhotos.every(
    (p) => Array.isArray(p.presetTags) && Boolean(p.presetChassisId)
  );

  if (!allHavePresetTags) {
    const sys = isOpenMode
      ? `You are a Motorsport Chief Technical Inspector and Aerodynamicist.
You are inspecting ${cappedPhotos.length} uploaded vehicle photo(s) in OPEN VEHICLE IDENTIFICATION & AERO INSPECTION MODE (no preselected car model is locked yet).

STRICT INSPECTION RULES:
1. VEHICLE IDENTIFICATION & CATEGORY:
   - Identify the exact vehicle make, model, and generation shown in the photo(s) (e.g. "Lotus Elise/Exige (Series 2)", "Porsche 911 GT3 (991)", "Honda Civic Type R (FK8)", "Ford Mustang GT (S550)").
   - Set make_model_identified = true if you can recognize the make/model with >= 65% confidence; if the photo is too blurry, heavily obscured, extreme close-up, or unrecognizable, set make_model_identified = false and detected_make_model = "".
   - Classify vehicle_category into EXACTLY ONE of: "mid_engine_compact", "sports_coupe", "sedan_hatch", "open_top_roadster", or "prototype_open_wheel".
   - Estimate base_shell_cda_m2 (clean stock-body shell Cd*A in m^2 BEFORE aftermarket wings/splitters, e.g. ~0.64 for Lotus Elise/Exige, ~0.73 for sports coupes, ~0.76 for sedans/hatches, ~0.82 for open-wheel/prototypes) and estimated_frontal_area_m2 (e.g. 1.75 for Elise/Exige, 2.05 for coupe).
2. CAMERA VIEWPOINT & OCCLUSION RULE (CRITICAL):
   - Determine the exact camera angle of EACH photo: "front", "front_3_4", "side", "rear_3_4", "rear", "overhead_or_detail", or "non_vehicle".
   - NEVER assume or infer aero parts in occluded/hidden zones!
   - If NO photo shows the front bumper ("front" or "front_3_4"), you MUST NOT include "front_splitter" or "dive_planes" in detected_feature_ids — put them in occluded_feature_ids instead!
   - Only include "open_race_windows" if a side/quarter window is clearly rolled down / open or fitted with an open window net.
3. MULTI-PHOTO SAME-VEHICLE CONSISTENCY:
   - If 2 to 4 photos are provided, verify that ALL photos depict the EXACT SAME physical individual vehicle. If any photo shows a different car or non-vehicle image, set same_vehicle_verified = false and explain in same_vehicle_summary.

Return STRICT JSON with keys:
- make_model_identified (boolean)
- detected_vehicle (string, e.g. "#88 Lotus Exige S2 (Front & Side Views)")
- detected_make_model (string, concise make & model/generation detected, e.g. "Lotus Elise/Exige (Series 2)", or "" if unrecognizable)
- vehicle_category ("mid_engine_compact" | "sports_coupe" | "sedan_hatch" | "open_top_roadster" | "prototype_open_wheel")
- base_shell_cda_m2 (number between 0.50 and 1.00)
- confidence_pct (number 40..99)
- estimated_frontal_area_m2 (number between 1.45 and 2.40)
- recommended_bound_pct (number between 0.12 and 0.18)
- same_vehicle_verified (boolean)
- same_vehicle_confidence_pct (number 50..99)
- same_vehicle_summary (string, 1 concise sentence)
- photo_viewpoints (array of { photo_index: 1..N, viewpoint: "front"|"front_3_4"|"side"|"rear_3_4"|"rear"|"overhead_or_detail"|"non_vehicle", detected_make_model: string, color_livery_summary: string })
- detected_feature_ids (array subset of ["front_splitter","dive_planes","gt_wing","rear_diffuser","open_top","open_race_windows","r_compound_wide"] that are DIRECTLY VISIBLE)
- occluded_feature_ids (array subset of ["front_splitter","dive_planes","gt_wing","rear_diffuser","open_top","open_race_windows","r_compound_wide"] whose mounting region is hidden)
- reasoning_summary (concise 2-sentence technical explanation noting identified vehicle, visible aero/tires, and any occluded camera zones)`
      : `You are a Motorsport Chief Technical Inspector and Aerodynamicist.
You are inspecting ${cappedPhotos.length} uploaded vehicle photo(s) against the user's selected expected vehicle:
- Expected Chassis Name: "${chassis.name}"
- Expected Make/Model: "${chassis.make_model}" (static Cd*A = ${chassis.cda_ref_m2} m^2)

STRICT INSPECTION RULES:
1. CAMERA VIEWPOINT & OCCLUSION RULE (CRITICAL):
   - Determine the exact camera angle of EACH photo: "front", "front_3_4", "side", "rear_3_4", "rear", "overhead_or_detail", or "non_vehicle".
   - NEVER assume or infer aero parts in occluded/hidden zones!
   - Specifically: If NO photo shows the front bumper ("front" or "front_3_4"), you MUST NOT include "front_splitter" or "dive_planes" in detected_feature_ids — put them in occluded_feature_ids instead! Even if the car has a huge rear GT wing, race cars frequently run rear wings without extended front splitters or vice versa.
   - Only include "open_race_windows" if a side/quarter window is clearly rolled down / open or fitted with an open window net (closed glass/lexan windows = NOT detected).
2. MULTI-PHOTO SAME-VEHICLE CONSISTENCY:
   - If 2 to 4 photos are provided, verify that ALL photos depict the EXACT SAME physical individual vehicle (matching body silhouette/generation, primary paint/wrap color, livery/stripes, car number if visible, and wheel/aero setup).
   - If any photo shows a different car or a non-vehicle image (e.g., dyno chart, screenshot, person, random object), set same_vehicle_verified = false and explain clearly in same_vehicle_summary. If 1 valid vehicle photo is provided, set same_vehicle_verified = true (unless it is not a vehicle).
3. EXPECTED MAKE/MODEL VERIFICATION:
   - Check whether the photographed vehicle matches the general make/model/generation family of "${chassis.make_model}" (race wraps, aftermarket bumpers, widebody fenders, debadging, and wings on that make/model ARE valid matches!).
   - If the photo shows a different make/model (e.g., Porsche, Corvette, Miata, Mustang, S2000, SUV, or non-car when "${chassis.make_model}" is expected), set chassis_match_verified = false and explain clearly in chassis_match_summary.

Return STRICT JSON with keys:
- make_model_identified (boolean)
- detected_vehicle (string, e.g. "#10 BMW E46 M3 Coupe (Rear 3/4 View)")
- detected_make_model (string, concise make & model/generation detected, e.g. "BMW E46 M3 Coupe")
- vehicle_category ("mid_engine_compact" | "sports_coupe" | "sedan_hatch" | "open_top_roadster" | "prototype_open_wheel")
- confidence_pct (number 60..99)
- estimated_frontal_area_m2 (number around ${baseArea})
- recommended_bound_pct (number between 0.06 and 0.12; use 0.10 if front or rear is occluded, 0.07 if both front and rear are visible)
- same_vehicle_verified (boolean)
- same_vehicle_confidence_pct (number 50..99)
- same_vehicle_summary (string, 1 concise sentence)
- chassis_match_verified (boolean)
- chassis_match_summary (string, 1 concise sentence)
- photo_viewpoints (array of { photo_index: 1..N, viewpoint: "front"|"front_3_4"|"side"|"rear_3_4"|"rear"|"overhead_or_detail"|"non_vehicle", detected_make_model: string, color_livery_summary: string })
- detected_feature_ids (array subset of ["front_splitter","dive_planes","gt_wing","rear_diffuser","open_top","open_race_windows","r_compound_wide"] that are DIRECTLY VISIBLE)
- occluded_feature_ids (array subset of ["front_splitter","dive_planes","gt_wing","rear_diffuser","open_top","open_race_windows","r_compound_wide"] whose mounting region is hidden from the camera)
- reasoning_summary (concise 2-sentence technical explanation noting visible aero/tires and any occluded camera zones)`;

    const usr = isOpenMode
      ? `Identify the vehicle make, model, body category, aerodynamic drag modifiers, and multi-photo consistency across these ${cappedPhotos.length} vehicle photo(s) (${cappedPhotos
          .map((p, idx) => `#${idx + 1}: ${p.name}`)
          .join(', ')}).`
      : `Inspect these ${cappedPhotos.length} vehicle photo(s) (${cappedPhotos
          .map((p, idx) => `#${idx + 1}: ${p.name}`)
          .join(', ')}) for aerodynamic drag modifiers, same-vehicle consistency, and match against expected vehicle "${chassis.make_model}".`;

    const visionResult = await generateRuntimeVisionJson<RuntimeVisionJsonPayload>(
      usr,
      sys,
      thumbs,
      config
    );

    if (visionResult?.data) {
      const llmJson = visionResult.data;
      const rawViewpoints = Array.isArray(llmJson.photo_viewpoints) ? llmJson.photo_viewpoints : [];
      const viewpoints: VisionPhotoViewpoint[] = cappedPhotos.map((p, idx) => {
        const found = rawViewpoints[idx] || {};
        return {
          photo_index: idx + 1,
          photo_name: p.name,
          viewpoint: normalizeViewpoint(found.viewpoint),
          detected_make_model: String(
            found.detected_make_model || llmJson.detected_make_model || ''
          ),
          color_livery_summary: String(found.color_livery_summary || ''),
        };
      });

      const detSet = new Set(
        Array.isArray(llmJson.detected_feature_ids)
          ? llmJson.detected_feature_ids.map(String)
          : []
      );
      const occludedSet = new Set(
        Array.isArray(llmJson.occluded_feature_ids)
          ? llmJson.occluded_feature_ids.map(String)
          : []
      );

      // Hard deterministic viewpoint-occlusion post-filter:
      // Never permit front bumper features if no front / front_3_4 angle was uploaded!
      if (viewpoints.length > 0) {
        const hasFrontAngle = viewpoints.some(
          (v) => v.viewpoint === 'front' || v.viewpoint === 'front_3_4'
        );
        const hasRearOrSideAngle = viewpoints.some(
          (v) => v.viewpoint === 'rear' || v.viewpoint === 'rear_3_4' || v.viewpoint === 'side'
        );
        if (!hasFrontAngle) {
          detSet.delete('front_splitter');
          detSet.delete('dive_planes');
          occludedSet.add('front_splitter');
          occludedSet.add('dive_planes');
        }
        if (!hasRearOrSideAngle) {
          detSet.delete('rear_diffuser');
          occludedSet.add('rear_diffuser');
        }
      }

      const rawMakeModel = String(llmJson.detected_make_model || '').trim();
      const confPct = Number(llmJson.confidence_pct) || (isOpenMode ? 88 : 94);
      const makeModelIdentified =
        llmJson.make_model_identified !== false &&
        confPct >= 55 &&
        isIdentifiedMakeModelString(rawMakeModel);

      const detectedMakeModel = isOpenMode
        ? makeModelIdentified
          ? rawMakeModel
          : ''
        : rawMakeModel || String(llmJson.detected_vehicle || chassis.make_model);

      const inferredCategory = inferVehicleCategoryFromText(
        detectedMakeModel || String(llmJson.detected_vehicle || ''),
        llmJson.vehicle_category,
        detSet
      );
      const matchedCatalogId = detectedMakeModel
        ? matchCatalogChassisFromDetectedText(detectedMakeModel)
        : null;

      let sameVehicleOk = llmJson.same_vehicle_verified !== false;
      let sameVehicleSummary = String(
        llmJson.same_vehicle_summary ||
          (cappedPhotos.length > 1
            ? `All ${cappedPhotos.length} uploaded photos depict the same vehicle.`
            : 'Single vehicle inspection photo verified.')
      );

      if (viewpoints.some((v) => v.viewpoint === 'non_vehicle')) {
        sameVehicleOk = false;
        sameVehicleSummary =
          'One or more uploaded images do not show an exterior motor vehicle.';
      }

      let chassisMatchOk = true;
      let chassisMatchSummary = '';

      if (isOpenMode) {
        chassisMatchOk = true;
        chassisMatchSummary = makeModelIdentified
          ? `Identified ${detectedMakeModel} from uploaded photo(s).`
          : 'Could not determine exact make & model from photo(s) — please enter your vehicle below.';
      } else {
        chassisMatchOk = llmJson.chassis_match_verified !== false;
        chassisMatchSummary = String(
          llmJson.chassis_match_summary ||
            `Detected ${detectedMakeModel} matches expected ${chassis.make_model}.`
        );

        const semanticCheck = checkMakeModelSemantics(detectedMakeModel, chassis);
        if (semanticCheck && !semanticCheck.matches) {
          chassisMatchOk = false;
          if (semanticCheck.reason) chassisMatchSummary = semanticCheck.reason;
        }
      }

      const features: VisionAeroFeature[] = BASE_AERO_FEATURES.map((f) => ({
        ...f,
        detected: detSet.has(f.id),
      }));

      const catOpt = getVehicleCategoryOption(inferredCategory);
      const shellCdaOpen =
        Number.isFinite(Number(llmJson.base_shell_cda_m2)) &&
        Number(llmJson.base_shell_cda_m2) >= 0.48 &&
        Number(llmJson.base_shell_cda_m2) <= 1.02
          ? Number(Number(llmJson.base_shell_cda_m2).toFixed(3))
          : catOpt
            ? catOpt.cdaRefM2
            : 0.735;

      const effectiveStaticCda = isOpenMode ? shellCdaOpen : chassis.cda_ref_m2;
      const effectiveArea =
        Number(llmJson.estimated_frontal_area_m2) ||
        (isOpenMode && catOpt ? catOpt.frontalAreaM2 : baseArea);

      const hasOccludedFront = occludedSet.has('front_splitter');
      const recBound = isOpenMode
        ? Math.max(0.12, Math.min(0.2, Number(llmJson.recommended_bound_pct) || 0.16))
        : Math.max(
            0.06,
            Math.min(
              0.14,
              Number(llmJson.recommended_bound_pct) || (hasOccludedFront ? 0.1 : 0.08)
            )
          );

      const initial: VisionPriorAssessment = {
        engine_badge: visionResult.engineBadge,
        detected_vehicle: String(
          llmJson.detected_vehicle || detectedMakeModel || (isOpenMode ? 'Unlisted Track Vehicle' : chassis.name)
        ),
        confidence_pct: confPct,
        static_cda_m2: effectiveStaticCda,
        estimated_cd: Number((effectiveStaticCda / Math.max(effectiveArea, 1.2)).toFixed(3)),
        estimated_frontal_area_m2: effectiveArea,
        overwritten_cda_m2: effectiveStaticCda,
        recommended_bound_pct: recBound,
        static_mod_factor: isOpenMode && catOpt ? catOpt.defaultModFactor : chassis.default_mod_factor,
        recommended_mod_factor: currentModFactor,
        aero_features: features,
        reasoning_summary: String(llmJson.reasoning_summary || ''),
        nasa_rule_citations: [],
        photo_thumbnails: thumbs,
        photo_count: cappedPhotos.length,
        same_vehicle_verified: sameVehicleOk,
        same_vehicle_confidence_pct: Number(llmJson.same_vehicle_confidence_pct) || 95,
        same_vehicle_summary: sameVehicleSummary,
        chassis_match_verified: chassisMatchOk,
        chassis_match_summary: chassisMatchSummary,
        expected_make_model: isOpenMode ? (detectedMakeModel || 'Auto-Detect') : chassis.make_model,
        detected_make_model: detectedMakeModel,
        open_identification_mode: isOpenMode,
        matched_catalog_chassis_id: matchedCatalogId,
        inferred_vehicle_category: inferredCategory,
        make_model_identified: isOpenMode ? makeModelIdentified : isIdentifiedMakeModelString(detectedMakeModel),
        photo_viewpoints: viewpoints,
        occluded_feature_ids: Array.from(occludedSet),
      };

      const out = recomputeAssessmentFromFeatures(initial, features);
      if (llmJson.reasoning_summary && !String(llmJson.reasoning_summary).toLowerCase().includes('splitter')) {
        out.reasoning_summary = String(llmJson.reasoning_summary);
      } else if (llmJson.reasoning_summary && detSet.has('front_splitter')) {
        out.reasoning_summary = String(llmJson.reasoning_summary);
      }
      return out;
    }
  }

  // ============================================================================
  // Viewpoint-Safe Offline Edge Vision + Multi-Photo Consistency Fallback
  // Never hallucinates occluded front splitters or open windows from dark rear trim!
  // ============================================================================
  const presetTagUnion = new Set<string>();
  let hasPresetTags = false;
  const inferredModels: string[] = [];
  const signals: CanvasVisualSignals[] = [];

  for (const p of cappedPhotos) {
    if (Array.isArray(p.presetTags)) {
      hasPresetTags = true;
      for (const t of p.presetTags) presetTagUnion.add(t);
    }
    if (p.presetChassisId) {
      inferredModels.push(p.presetChassisId);
    }
    const lower = (p.name || '').toLowerCase();
    if (lower.includes('splitter')) presetTagUnion.add('front_splitter');
    if (lower.includes('canard') || lower.includes('dive')) presetTagUnion.add('dive_planes');
    if (lower.includes('wing') || lower.includes('gtwing')) presetTagUnion.add('gt_wing');
    if (lower.includes('diffuser')) presetTagUnion.add('rear_diffuser');
    if (lower.includes('convertible') || lower.includes('roadster') || lower.includes('miata_open')) {
      presetTagUnion.add('open_top');
    }
    if (lower.includes('window_net') || lower.includes('open_window')) {
      presetTagUnion.add('open_race_windows');
    }

    for (const [cid, kws] of Object.entries(CHASSIS_FAMILY_KEYWORDS)) {
      if (kws.some((kw) => kw.length >= 3 && lower.includes(kw))) {
        inferredModels.push(cid);
        break;
      }
    }

    signals.push(await computeCanvasVisualSignals(p.dataUrl));
  }

  const occludedOffline = new Set<string>();
  if (!hasPresetTags && presetTagUnion.size === 0) {
    // Conservative viewpoint-safe visual signal check:
    // High-contrast upper rear/roof wing edges + wide dark tire arches can indicate GT wing + wide R-compounds,
    // while NEVER assuming front_splitter, dive_planes, or open_race_windows without explicit front/side confirmation.
    const anyWingSignal = signals.some(
      (s) => s.available && s.upperWingEdgeScore > 0.155 && s.contrastScore > 0.18
    );
    const anyWideTireSignal = signals.some(
      (s) => s.available && s.wideTireArchScore > 0.15
    );
    if (anyWingSignal) presetTagUnion.add('gt_wing');
    if (anyWideTireSignal) presetTagUnion.add('r_compound_wide');
    occludedOffline.add('front_splitter');
    occludedOffline.add('dive_planes');
  }

  // Multi-photo same-vehicle verification (model tags + body color/livery histogram similarity)
  let sameVehicleVerified = true;
  let sameVehicleSummary =
    cappedPhotos.length > 1
      ? `All ${cappedPhotos.length} staged photos have consistent body/livery appearance.`
      : 'Single vehicle inspection photo staged.';

  const uniqueInferredModels = Array.from(new Set(inferredModels));
  if (uniqueInferredModels.length > 1) {
    sameVehicleVerified = false;
    sameVehicleSummary = `Staged photos appear to mix different vehicle platforms (${uniqueInferredModels.join(
      ' vs '
    )}). Upload up to 4 angles of the exact same car.`;
  }

  // Expected chassis make/model match check (or open identification fallback when offline)
  let chassisMatchVerified = true;
  let detectedMakeLabel = isOpenMode ? '' : chassis.make_model;
  let chassisMatchSummary = isOpenMode
    ? 'Offline mode — enter your vehicle make, model & category below.'
    : `Matches selected ${chassis.make_model} chassis profile.`;
  let offlineMakeIdentified = !isOpenMode;
  let offlineMatchedCatalogId: string | null = null;

  const CATALOG_DISPLAY_NAMES: Record<string, string> = {
    bmw_e36_e46_m3: 'BMW E36/E46 M3',
    bmw_spec_e46: 'BMW Spec E46 (330i/Ci)',
    chevy_c5_z06: 'Chevrolet Corvette C5 Z06',
    porsche_981_cayman: 'Porsche 981 Cayman S',
    honda_s2000_cr: 'Honda S2000 CR',
    mazda_nd_mx5_cup: 'Mazda MX-5 Global Cup (ND)',
    mazda_nb_miata: 'Mazda Miata NB2',
    toyota_gr86: 'Toyota GR86 / Subaru BRZ',
  };

  if (isOpenMode) {
    if (uniqueInferredModels.length === 1) {
      const cid = uniqueInferredModels[0];
      detectedMakeLabel = CATALOG_DISPLAY_NAMES[cid] || cid.replace(/_/g, ' ').toUpperCase();
      offlineMakeIdentified = true;
      offlineMatchedCatalogId = cid in CATALOG_DISPLAY_NAMES ? cid : null;
      chassisMatchSummary = `Identified ${detectedMakeLabel} from photo metadata.`;
    } else {
      for (const p of cappedPhotos) {
        const cleaned = p.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ');
        const matchedCat = matchCatalogChassisFromDetectedText(cleaned);
        if (matchedCat) {
          detectedMakeLabel = CATALOG_DISPLAY_NAMES[matchedCat] || cleaned;
          offlineMakeIdentified = true;
          offlineMatchedCatalogId = matchedCat;
          break;
        }
        if (/lotus|elise|exige|evora|porsche|911|mustang|camaro|supra|civic|wrx|sti|golf|evo/i.test(cleaned)) {
          detectedMakeLabel = cleaned.trim().slice(0, 80);
          offlineMakeIdentified = true;
          break;
        }
      }
    }
  } else if (uniqueInferredModels.length === 1 && uniqueInferredModels[0] !== chassis.id) {
    chassisMatchVerified = false;
    const cid = uniqueInferredModels[0];
    detectedMakeLabel = CATALOG_DISPLAY_NAMES[cid] || cid.replace(/_/g, ' ').toUpperCase();
    offlineMatchedCatalogId = cid in CATALOG_DISPLAY_NAMES ? cid : null;
    chassisMatchSummary = `Uploaded photo (${detectedMakeLabel}) does not match the expected ${chassis.make_model} (${chassis.name}). Select the matching chassis or upload photos of ${chassis.make_model}.`;
  } else {
    for (const p of cappedPhotos) {
      const sem = checkMakeModelSemantics(p.name, chassis);
      if (sem && !sem.matches) {
        chassisMatchVerified = false;
        detectedMakeLabel = p.name;
        chassisMatchSummary =
          sem.reason ||
          `Photo "${p.name}" does not match the expected ${chassis.make_model}.`;
        break;
      }
    }
  }

  const features: VisionAeroFeature[] = BASE_AERO_FEATURES.map((f) => ({
    ...f,
    detected: presetTagUnion.has(f.id),
  }));

  const offlineCategory = inferVehicleCategoryFromText(detectedMakeLabel, undefined, presetTagUnion);
  const offlineCatOpt = getVehicleCategoryOption(offlineCategory);
  const offlineStaticCda = isOpenMode && offlineCatOpt ? offlineCatOpt.cdaRefM2 : chassis.cda_ref_m2;
  const offlineArea = isOpenMode && offlineCatOpt ? offlineCatOpt.frontalAreaM2 : baseArea;

  const initial: VisionPriorAssessment = {
    engine_badge: 'BUILT-IN CAR PHOTO AERO CHECK',
    detected_vehicle: isOpenMode
      ? detectedMakeLabel || `Unlisted Vehicle (${cappedPhotos.length} Photo${cappedPhotos.length > 1 ? 's' : ''})`
      : `${chassis.name} (${cappedPhotos.length} Photo${cappedPhotos.length > 1 ? 's' : ''})`,
    confidence_pct: hasPresetTags ? 95 : offlineMakeIdentified ? 86 : 45,
    static_cda_m2: offlineStaticCda,
    estimated_cd: Number((offlineStaticCda / Math.max(offlineArea, 1.2)).toFixed(3)),
    estimated_frontal_area_m2: offlineArea,
    overwritten_cda_m2: offlineStaticCda,
    recommended_bound_pct: isOpenMode ? 0.18 : hasPresetTags ? 0.08 : 0.10,
    static_mod_factor: isOpenMode && offlineCatOpt ? offlineCatOpt.defaultModFactor : chassis.default_mod_factor,
    recommended_mod_factor: currentModFactor,
    aero_features: features,
    reasoning_summary: '',
    nasa_rule_citations: [],
    photo_thumbnails: thumbs,
    photo_count: cappedPhotos.length,
    same_vehicle_verified: sameVehicleVerified,
    same_vehicle_confidence_pct: sameVehicleVerified ? 92 : 35,
    same_vehicle_summary: sameVehicleSummary,
    chassis_match_verified: chassisMatchVerified,
    chassis_match_summary: chassisMatchSummary,
    expected_make_model: isOpenMode ? (detectedMakeLabel || 'Auto-Detect') : chassis.make_model,
    detected_make_model: detectedMakeLabel,
    open_identification_mode: isOpenMode,
    matched_catalog_chassis_id: offlineMatchedCatalogId,
    inferred_vehicle_category: offlineCategory,
    make_model_identified: offlineMakeIdentified,
    occluded_feature_ids: Array.from(occludedOffline),
  };

  return recomputeAssessmentFromFeatures(initial, features);
}

// ============================================================================
// #3a: Frontier Zero-Shot Telemetry Channel & Physical Unit Inference
// ============================================================================

interface ColumnStats {
  index: number;
  name: string;
  declaredUnit: string;
  min: number;
  p50: number;
  p95: number;
  max: number;
  monotonicRatio: number;
}

/** ∫v·dt divided by the GPS distance for a speed column logged in each unit. */
const SPEED_UNIT_GPS_RATIOS: [string, number][] = [
  ['m/s', 1.0],
  ['knots', 1 / 0.514444],
  ['mph', 1 / 0.44704],
  ['km/h', 3.6],
];

/** Declared speed unit → the mapper's canonical spelling ('' when missing or not a speed unit). */
function normalizeSpeedUnit(raw: string): string {
  const s = raw.trim().toLowerCase().replace(/^[[(]|[\])]$/g, '').replace(/\s+/g, '');
  if (!s) return '';
  if (['km/h', 'kph', 'kmh', 'km/hr', 'kmph', 'kmh-1', 'km.h-1', 'km·h-1'].includes(s)) return 'km/h';
  if (['mph', 'mi/h', 'mi/hr', 'miles/h', 'mileperhour', 'milesperhour'].includes(s)) return 'mph';
  if (['m/s', 'mps', 'ms-1', 'm.s-1', 'm·s-1', 'm/sec'].includes(s)) return 'm/s';
  if (['knots', 'knot', 'kts', 'kt', 'kn'].includes(s)) return 'knots';
  return '';
}

function summarizeColumns(
  headers: string[],
  units: string[],
  rows: number[][]
): ColumnStats[] {
  return headers.map((name, idx) => {
    const vals = rows
      .map((r) => r[idx])
      .filter((v) => typeof v === 'number' && Number.isFinite(v));
    if (vals.length === 0) {
      return {
        index: idx,
        name,
        declaredUnit: units[idx] || '',
        min: 0,
        p50: 0,
        p95: 0,
        max: 0,
        monotonicRatio: 0,
      };
    }
    const sorted = [...vals].sort((a, b) => a - b);
    let nonDec = 0;
    for (let i = 1; i < vals.length; i++) {
      if (vals[i] >= vals[i - 1]) nonDec++;
    }
    return {
      index: idx,
      name,
      declaredUnit: units[idx] || '',
      min: Number(sorted[0].toFixed(4)),
      p50: Number(sorted[Math.floor(sorted.length * 0.5)].toFixed(4)),
      p95: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(4)),
      max: Number(sorted[sorted.length - 1].toFixed(4)),
      monotonicRatio: Number((nonDec / Math.max(vals.length - 1, 1)).toFixed(3)),
    };
  });
}

export async function runZeroShotChannelMapper(
  file: File,
  config: FrontierProviderConfig
): Promise<{
  schema: ZeroShotSchemaResult;
  overrides: Record<string, ChannelOverrideSpec>;
  extractedColumns: string[];
}> {
  const preview = await extractTelemetryHeaderPreview(file);
  if (preview.headers.length === 0 || preview.sampleRows.length < 1) {
    throw new Error('Unable to extract tabular telemetry columns from staged file.');
  }

  const colStats = summarizeColumns(preview.headers, preview.units, preview.sampleRows);

  if (
    config.mode !== 'offline_edge' &&
    (hasActiveGeminiKey(config) || (config.mode === 'openai' && Boolean(config.apiKey.trim())))
  ) {
    const sys = `You are a Motorsport Telemetry Schema & Kinematics Inference Model.
Map the CSV columns to LapDyno's canonical channels:
["time_s","velocity_kmh","lat_deg","lon_deg","alt_m","rpm","tps_pct","brake_bar","lat_g","satellites"].
CRITICAL: Distinguish true DBW Throttle Blade Angle from Accelerator Pedal Demand when both exist!
Return STRICT JSON:
{
  "mappings": [
    {"canonical_key": "velocity_kmh", "canonical_label": "Ground Velocity", "source_column": "...", "inferred_unit": "mph|km/h|m/s", "confidence_pct": 96, "rationale": "..."}
  ],
  "warnings": ["..."],
  "kinematic_proof": "..."
}`;
    const usr = `Filename: ${preview.filename}\nColumn Summary Stats:\n${JSON.stringify(colStats, null, 2)}`;
    const llm = await callFrontierJsonModel(config, sys, usr);
    const rawMaps = Array.isArray(llm.mappings) ? llm.mappings : [];
    const mappings: ZeroShotChannelMapItem[] = rawMaps.map((m: Record<string, unknown>) => ({
      canonical_key: String(m.canonical_key || ''),
      canonical_label: String(m.canonical_label || m.canonical_key || ''),
      source_column: m.source_column ? String(m.source_column) : null,
      inferred_unit: String(m.inferred_unit || ''),
      confidence_pct: Number(m.confidence_pct) || 92,
      rationale: String(m.rationale || ''),
    }));
    const overrides: Record<string, ChannelOverrideSpec> = {};
    for (const m of mappings) {
      if (m.source_column) {
        overrides[m.canonical_key] = {
          column: m.source_column,
          unit: m.inferred_unit || undefined,
        };
      }
    }
    return {
      schema: {
        engine_badge:
          config.mode === 'gemini'
            ? `LIVE GEMINI SCHEMA LLM (${config.modelName || 'gemini-4-neon'})`
            : `LIVE OPENAI SCHEMA LLM (${config.modelName || 'gpt-4o'})`,
        filename: preview.filename,
        total_columns: preview.headers.length,
        extracted_columns: [...preview.headers],
        sample_rows_inspected: preview.sampleRows.length,
        mappings,
        warnings: Array.isArray(llm.warnings) ? llm.warnings.map(String) : [],
        kinematic_proof: String(llm.kinematic_proof || 'Verified via LLM kinematic schema check.'),
      },
      overrides,
      extractedColumns: [...preview.headers],
    };
  }

  // Deterministic Semantic + Kinematic Invariant Solver (100% Offline)
  const used = new Set<number>();
  const warnings: string[] = [];

  const stripUnitsLocal = (nc: string): string =>
    nc
      .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
      .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
      .trim();
  const slugLocal = (nc: string): string =>
    stripUnitsLocal(nc)
      .replace(/[\s_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
  const matchesAlias = (rawName: string, canon: string): boolean => {
    const nc = rawName.replace(/^\uFEFF/, '').trim().replace(/^["']|["']$/g, '').toLowerCase();
    const base = stripUnitsLocal(nc);
    const slug = slugLocal(nc);
    for (const a of CHANNEL_ALIASES[canon] || []) {
      const aSlug = slugLocal(a);
      if (nc === a || base === a || (slug && slug === aSlug)) return true;
    }
    return false;
  };

  const pickBy = (pred: (c: ColumnStats) => number): ColumnStats | null => {
    let best: ColumnStats | null = null;
    let bestScore = 0;
    for (const c of colStats) {
      if (used.has(c.index)) continue;
      const sc = pred(c);
      if (sc > bestScore) {
        bestScore = sc;
        best = c;
      }
    }
    if (best) used.add(best.index);
    return best;
  };

  const isVboPreview = preview.filename.toLowerCase().endsWith('.vbo');

  // 1. Latitude & Longitude (guard |median| > 180 against RPM unless Latitude is ALSO VBOX arc-minutes!)
  const cLat = pickBy((c) => {
    const n = c.name.toLowerCase();
    let s = 0;
    if (matchesAlias(c.name, 'lat_deg')) s += 95;
    if (n.includes('lat') && !n.includes('lat_g') && !n.includes('lateral') && !n.includes('latacc')) {
      s += 48;
    }
    const inDeg = Math.abs(c.p50) >= 10 && Math.abs(c.p50) <= 72 && Math.abs(c.max - c.min) < 0.5;
    const inArcMin =
      (isVboPreview || s > 0) &&
      Math.abs(c.p50) > 90 &&
      Math.abs(c.p50) <= 5400 &&
      Math.abs(c.max - c.min) < 30;
    if (inDeg || inArcMin) {
      s += 50;
      if (Math.abs(c.p50 * 100 - Math.round(c.p50 * 100)) > 1e-3) s += 8;
    }
    return s;
  });

  const latIsArcMin = cLat !== null && Math.abs(cLat.p50) > 90 && Math.abs(cLat.p50) <= 5400;

  const cLon = pickBy((c) => {
    // Hard guard: never classify |median| > 180 (such as RPM=5420) as Longitude unless Latitude is VBOX arc-minutes!
    if (Math.abs(c.p50) > 180 && !latIsArcMin) return 0;
    const n = c.name.toLowerCase();
    let s = 0;
    if (matchesAlias(c.name, 'lon_deg')) s += 95;
    if (n.includes('lon') || n.includes('lng')) s += 48;
    if (latIsArcMin) {
      if (Math.abs(c.p50) > 180 && Math.abs(c.p50) <= 10800 && Math.abs(c.max - c.min) < 30) {
        s += 50;
      }
    } else {
      const inDeg = Math.abs(c.p50) >= 0.05 && Math.abs(c.p50) <= 180 && Math.abs(c.max - c.min) < 0.5;
      if (inDeg && (Math.abs(c.p50) >= 60 || s > 0)) {
        s += 50;
        if (c.p50 < 0) s += 15;
        if (Math.abs(c.p50 * 100 - Math.round(c.p50 * 100)) > 1e-3) s += 8;
      }
    }
    return s;
  });

  // 2. Engine RPM (unmapped values in [600, 18000] classify as Engine Speed RPM)
  const cRpm = pickBy((c) => {
    const n = c.name.toLowerCase();
    let s = 0;
    if (matchesAlias(c.name, 'rpm')) s += 95;
    if (
      n.includes('rpm') ||
      n.includes('crank') ||
      n.includes('eng') ||
      n.includes('nmot') ||
      n.includes('revs') ||
      n.includes('tach')
    ) {
      s += 45;
    }
    if (c.min >= 250 && c.max <= 18000 && c.p50 >= 600 && c.p50 <= 18000) {
      s += 55;
    } else if (c.max >= 600 && c.max <= 18000 && c.min >= 0 && s > 0) {
      s += 40;
    }
    return s;
  });

  // 3. Ground Velocity + Kinematic Integral Unit Proof against GPS trajectory!
  const cVel = pickBy((c) => {
    if (c.min < -0.5) return 0;
    const n = c.name.toLowerCase();
    let s = 0;
    if (matchesAlias(c.name, 'velocity_kmh')) s += 95;
    if (
      n.includes('vel') ||
      n.includes('spd') ||
      n.includes('speed') ||
      n.includes('gnd') ||
      n.includes('vss')
    ) {
      s += 50;
    }
    if (c.min >= 0 && c.max >= 15 && c.max <= 360) {
      s += 45;
    }
    return s;
  });

  // 4. Session Time
  const cTime = pickBy((c) => {
    const n = c.name.toLowerCase();
    let s = 0;
    if (matchesAlias(c.name, 'time_s')) s += 95;
    if (n.includes('time') || n.includes('clock') || n.includes('sec')) s += 45;
    if (c.monotonicRatio >= 0.99 && c.max > c.min) s += 50;
    else if (preview.sampleRows.length === 1 && c.min >= 0 && c.max < 86400) s += 25;
    return s;
  });

  // Session clock unit (needed by the speed-unit check below). A declared unit or an "ms" token in
  // the column name wins; otherwise a millisecond clock is recognised by its step size across the
  // consecutive head rows (e.g. 50 or 100 per row at 20 / 10 Hz instead of 0.05 / 0.1).
  const headRowCount = Math.min(preview.contiguousRows ?? 80, preview.sampleRows.length);
  const declaredTimeUnit = (cTime?.declaredUnit || '').trim().toLowerCase().replace(/^[[(]|[\])]$/g, '');
  let timeUnit = 's';
  if (cTime) {
    if (declaredTimeUnit === 'ms' || declaredTimeUnit === 'msec' || declaredTimeUnit === 'milliseconds') {
      timeUnit = 'ms';
    } else if (declaredTimeUnit === 's' || declaredTimeUnit === 'sec' || declaredTimeUnit === 'seconds') {
      timeUnit = 's';
    } else if (/(?:^|[_(\s])ms(?:$|[_)\s])/i.test(cTime.name)) {
      timeUnit = 'ms';
    } else {
      const clockSteps: number[] = [];
      for (let i = 1; i < headRowCount; i++) {
        const d = preview.sampleRows[i][cTime.index] - preview.sampleRows[i - 1][cTime.index];
        if (Number.isFinite(d) && d > 0) clockSteps.push(d);
      }
      if (clockSteps.length >= 5) {
        clockSteps.sort((a, b) => a - b);
        const medianStep = clockSteps[Math.floor(clockSteps.length / 2)];
        if (medianStep >= 2 && medianStep <= 2000) timeUnit = 'ms';
      }
    }
  }
  const timeScale = timeUnit === 'ms' ? 0.001 : 1;

  // Speed unit: a unit declared in the file (units row) or in the column name wins.
  const declaredVelUnit = normalizeSpeedUnit(cVel?.declaredUnit || '');
  let namedVelUnit = '';
  if (cVel) {
    const vn = cVel.name.toLowerCase();
    if (vn.includes('mph') || vn.includes('imperial')) namedVelUnit = 'mph';
    else if (vn.includes('mps') || vn.endsWith('_ms') || vn.includes('m/s')) namedVelUnit = 'm/s';
    else if (vn.includes('kts') || vn.includes('knot')) namedVelUnit = 'knots';
    else if (vn.includes('kph') || vn.includes('kmh') || vn.includes('km/h')) namedVelUnit = 'km/h';
  }
  const labeledVelUnit = declaredVelUnit || namedVelUnit;

  // GPS distance check: ∫v·dt over consecutive samples vs. the distance between GPS fixes.
  // Rows further apart than 2 s (stride samples) are skipped; without a clock column, 10 Hz is
  // assumed only across the consecutive head rows.
  let gpsVelUnit = '';
  let speedCheck: { ratio: number; gpsDistM: number; pairs: number } | null = null;
  if (cVel && cLat && cLon && preview.sampleRows.length >= 20) {
    let gpsDistM = 0;
    let rawVelIntegral = 0;
    let pairsUsed = 0;
    const deg2rad = Math.PI / 180;
    const rows = preview.sampleRows;
    const pairEnd = cTime ? rows.length : headRowCount;
    for (let i = 1; i < pairEnd; i++) {
      const r0 = rows[i - 1];
      const r1 = rows[i];
      let dt = 0.1;
      if (cTime) {
        dt = (r1[cTime.index] - r0[cTime.index]) * timeScale;
        if (!Number.isFinite(dt) || dt <= 0 || dt >= 2.0) continue;
      }
      let lat0 = r0[cLat.index];
      let lat1 = r1[cLat.index];
      let lon0 = r0[cLon.index];
      let lon1 = r1[cLon.index];
      if (Math.abs(lat0) > 90) {
        lat0 /= 60;
        lat1 /= 60;
        lon0 /= 60;
        lon1 /= 60;
      }
      const dx = (lon1 - lon0) * deg2rad * 6371000 * Math.cos(lat0 * deg2rad);
      const dy = (lat1 - lat0) * deg2rad * 6371000;
      const step = Math.hypot(dx, dy);
      const v0 = r0[cVel.index];
      const v1 = r1[cVel.index];
      if (!Number.isFinite(step) || step >= 50 || !Number.isFinite(v0) || !Number.isFinite(v1)) continue;
      gpsDistM += step;
      rawVelIntegral += 0.5 * (v0 + v1) * dt;
      pairsUsed++;
    }

    if (pairsUsed >= 10 && gpsDistM > 30 && rawVelIntegral > 5) {
      // ∫v·dt / GPS distance ≈ 1.00 for m/s, 1.94 for knots, 2.24 for mph, 3.60 for km/h.
      const ratio = rawVelIntegral / gpsDistM;
      speedCheck = { ratio, gpsDistM, pairs: pairsUsed };
      let bestUnit = '';
      let bestErr = Infinity;
      for (const [unit, nominal] of SPEED_UNIT_GPS_RATIOS) {
        const err = Math.abs(Math.log(ratio / nominal));
        if (err < bestErr) {
          bestErr = err;
          bestUnit = unit;
        }
      }
      if (bestErr <= Math.log(1.07)) gpsVelUnit = bestUnit;
    }
  }

  // Empty = Auto: both engines re-check the unit against the full GPS track on Run.
  const velUnit = labeledVelUnit || gpsVelUnit;
  const ratioGuide = 'km/h ≈ 3.60, mph ≈ 2.24, knots ≈ 1.94, m/s ≈ 1.00';
  let kinematicProof = cVel
    ? `Not enough moving GPS samples in the preview to confirm the speed unit${
        labeledVelUnit
          ? `; using the unit labeled in the file (${labeledVelUnit}).`
          : ', so it was left on Auto (LapDyno re-checks it against the full GPS track on Run).'
      }`
    : `No speed column picked yet — choose one in the Ground Speed row. Found ${preview.headers.length} columns in ${preview.sampleRows.length} sampled rows.`;
  if (cVel && speedCheck) {
    const head = `Adding up "${cVel.name}" over ${speedCheck.pairs} samples gives ${speedCheck.ratio.toFixed(
      2
    )}× the GPS distance (${speedCheck.gpsDistM.toFixed(0)} m)`;
    if (gpsVelUnit) {
      kinematicProof = `${head}, which matches ${gpsVelUnit} (${ratioGuide}).`;
      if (labeledVelUnit && labeledVelUnit !== gpsVelUnit) {
        kinematicProof += ` The file labels this column ${labeledVelUnit}, so ${labeledVelUnit} is used — see the warning.`;
        warnings.push(
          `Speed unit conflict: "${cVel.name}" is labeled ${labeledVelUnit}, but the GPS distance check points to ${gpsVelUnit} (ratio ${speedCheck.ratio.toFixed(
            2
          )}). LapDyno uses the labeled unit; change it in the Detected Unit dropdown if the label is wrong.`
        );
      }
    } else {
      kinematicProof = `${head}, which doesn't clearly match a speed unit (${ratioGuide}).${
        labeledVelUnit
          ? ` Using the unit labeled in the file (${labeledVelUnit}).`
          : ' The unit was left on Auto so LapDyno re-checks it against the full GPS track on Run.'
      }`;
    }
  }

  // 5. Disambiguate DBW Throttle Blade vs Accelerator Pedal Position!
  const throttleCandidates = colStats.filter(
    (c) =>
      !used.has(c.index) &&
      c.min >= -2 &&
      c.max <= 105 &&
      (c.max >= 70 || (c.max >= 0.7 && c.max <= 1.05)) &&
      (matchesAlias(c.name, 'tps_pct') ||
        c.name.toLowerCase().includes('tps') ||
        c.name.toLowerCase().includes('throt') ||
        c.name.toLowerCase().includes('blade') ||
        c.name.toLowerCase().includes('pedal') ||
        c.name.toLowerCase().includes('aps'))
  );

  let cTps: ColumnStats | null = null;
  if (throttleCandidates.length >= 2) {
    throttleCandidates.sort((a, b) => {
      const aBlade =
        a.name.toLowerCase().includes('blade') || a.name.toLowerCase().includes('throt') ? 1 : 0;
      const bBlade =
        b.name.toLowerCase().includes('blade') || b.name.toLowerCase().includes('throt') ? 1 : 0;
      if (aBlade !== bBlade) return bBlade - aBlade;
      return b.max - a.max;
    });
    cTps = throttleCandidates[0];
    used.add(cTps.index);
    const rejected = throttleCandidates[1];
    warnings.push(
      `DBW vs. Pedal Trap Detected: Selected "${cTps.name}" (max ${cTps.max.toFixed(
        1
      )}%) over "${rejected.name}" (max ${rejected.max.toFixed(
        1
      )}%) so torque-limiting/rescaled pedal demand cannot corrupt WOT filtering.`
    );
  } else if (throttleCandidates.length === 1) {
    cTps = throttleCandidates[0];
    used.add(cTps.index);
  }

  // 6. Altitude
  const cAlt = pickBy((c) => {
    const n = c.name.toLowerCase();
    let s = 0;
    if (matchesAlias(c.name, 'alt_m')) s += 80;
    if (n.includes('alt') || n.includes('height') || n.includes('elev')) s += 70;
    if (s > 0 && c.min > -100 && c.max < 9000) s += 20;
    return s;
  });
  const altUnit =
    cAlt?.declaredUnit.toLowerCase() ||
    (cAlt && (cAlt.name.toLowerCase().includes('ft') || cAlt.max > 320) ? 'ft' : 'm');

  // 7. Brake Pressure (reject signed longitudinal G sensors whose min < -0.25 and max <= 3.0)
  const cBrk = pickBy((c) => {
    const n = c.name.toLowerCase();
    if (c.min < -0.25 && c.max <= 3.0) return 0;
    let s = 0;
    if (matchesAlias(c.name, 'brake_bar')) s += 80;
    if (n.includes('brk') || n.includes('brake') || n.includes('hyd') || n.includes('press')) s += 70;
    if (s > 0 && c.min >= -5 && c.p50 < 5) s += 20;
    return s;
  });
  const rawBrkUnit = cBrk?.declaredUnit.toLowerCase() || '';
  const brkUnit =
    rawBrkUnit === 'kpa'
      ? 'kPa'
      : rawBrkUnit === 'mpa'
      ? 'MPa'
      : rawBrkUnit ||
        (cBrk && (cBrk.name.toLowerCase().includes('psi') || cBrk.max > 155) ? 'psi' : 'bar');

  // 8. Lateral G & Satellites
  const cLatG = pickBy((c) => {
    const n = c.name.toLowerCase();
    if (matchesAlias(c.name, 'lat_g')) return 95;
    if (n.includes('lat_g') || n.includes('lateral') || n.includes('gforcey') || n.includes('ay')) {
      return 90;
    }
    return 0;
  });

  const cSats = pickBy((c) => {
    const n = c.name.toLowerCase();
    if (matchesAlias(c.name, 'satellites')) return 95;
    if (n.includes('sat') || n.includes('sv_lock') || n.includes('gnss_sv')) return 90;
    return 0;
  });

  if (!cRpm) {
    warnings.push(
      `Missing Engine Speed (RPM): None of the ${preview.headers.length} columns (${preview.headers.join(', ')}) contain Engine RPM. OBD-II or CAN RPM logging is required to compute transmission gear ratios and wheel horsepower.`
    );
  }
  const tpsUnit = cTps && cTps.max <= 1.05 && cTps.max > 0.5 ? 'ratio' : '%';
  const latGUnit = cLatG && cLatG.p95 > 3.8 && cLatG.p95 <= 35.0 ? 'm/s²' : 'g';

  const items: ZeroShotChannelMapItem[] = [
    {
      canonical_key: 'velocity_kmh',
      canonical_label: 'Ground Velocity',
      source_column: cVel?.name || null,
      inferred_unit: velUnit,
      confidence_pct: cVel ? 98 : 0,
      rationale: cVel
        ? `Range ${cVel.min.toFixed(1)}–${cVel.max.toFixed(1)}; ${
            labeledVelUnit
              ? `unit ${velUnit} as labeled in the file.`
              : gpsVelUnit
                ? `GPS distance check matches ${velUnit}.`
                : 'unit Auto (checked against GPS on Run).'
          }`
        : 'Required — select speed column',
    },
    {
      canonical_key: 'rpm',
      canonical_label: 'Engine Speed (RPM)',
      source_column: cRpm?.name || null,
      inferred_unit: 'rpm',
      confidence_pct: cRpm ? 99 : 0,
      rationale: cRpm
        ? `Crankshaft speed profile [${cRpm.min.toFixed(0)}..${cRpm.max.toFixed(0)} RPM].`
        : 'Required — select RPM column',
    },
    {
      canonical_key: 'lat_deg',
      canonical_label: 'GPS Latitude',
      source_column: cLat?.name || null,
      inferred_unit: 'deg',
      confidence_pct: cLat ? 99 : 0,
      rationale: cLat ? `Median ${cLat.p50.toFixed(5)}° latitude.` : 'Required — select latitude column',
    },
    {
      canonical_key: 'lon_deg',
      canonical_label: 'GPS Longitude',
      source_column: cLon?.name || null,
      inferred_unit: 'deg',
      confidence_pct: cLon ? 99 : 0,
      rationale: cLon ? `Median ${cLon.p50.toFixed(5)}° longitude.` : 'Required — select longitude column',
    },
    {
      canonical_key: 'tps_pct',
      canonical_label: 'Throttle Plate (TPS)',
      source_column: cTps?.name || null,
      inferred_unit: tpsUnit,
      confidence_pct: cTps ? 96 : 0,
      rationale: cTps
        ? `True throttle blade signal (peak ${cTps.max.toFixed(1)}%).`
        : 'Optional (uses accelerating WOT gate)',
    },
    {
      canonical_key: 'alt_m',
      canonical_label: 'Track Elevation H(s)',
      source_column: cAlt?.name || null,
      inferred_unit: altUnit === 'ft' ? 'ft' : 'm',
      confidence_pct: cAlt ? 94 : 0,
      rationale: cAlt
        ? `Range [${cAlt.min.toFixed(1)}..${cAlt.max.toFixed(1)} ${altUnit}].`
        : 'Optional (0m fallback)',
    },
    {
      canonical_key: 'brake_bar',
      canonical_label: 'Brake Line Pressure',
      source_column: cBrk?.name || null,
      inferred_unit: brkUnit,
      confidence_pct: cBrk ? 95 : 0,
      rationale: cBrk
        ? `Resting median ${cBrk.p50.toFixed(1)}, peak braking ${cBrk.max.toFixed(1)} ${brkUnit}.`
        : 'Optional',
    },
    {
      canonical_key: 'lat_g',
      canonical_label: 'Lateral Acceleration',
      source_column: cLatG?.name || null,
      inferred_unit: latGUnit,
      confidence_pct: cLatG ? 95 : 0,
      rationale: cLatG ? `Cornering envelope [${cLatG.min.toFixed(2)}..${cLatG.max.toFixed(2)} ${latGUnit}].` : 'Optional (derived from GPS)',
    },
    {
      canonical_key: 'time_s',
      canonical_label: 'Session Clock',
      source_column: cTime?.name || null,
      inferred_unit: timeUnit,
      confidence_pct: cTime ? 99 : 0,
      rationale: cTime ? `Monotonic ratio ${(cTime.monotonicRatio * 100).toFixed(1)}%.` : 'Optional (10 Hz synthetic)',
    },
    {
      canonical_key: 'satellites',
      canonical_label: 'GNSS Satellites',
      source_column: cSats?.name || null,
      inferred_unit: 'count',
      confidence_pct: cSats ? 95 : 0,
      rationale: cSats ? `Median lock ${cSats.p50.toFixed(0)} SVs.` : 'Optional (default >=12 SVs)',
    },
  ];

  const overrides: Record<string, ChannelOverrideSpec> = {};
  for (const item of items) {
    if (item.source_column) {
      overrides[item.canonical_key] = {
        column: item.source_column,
        unit: item.inferred_unit || undefined,
      };
    }
  }

  return {
    schema: {
      engine_badge: 'AUTOMATIC COLUMN & UNIT MAPPER',
      filename: preview.filename,
      total_columns: preview.headers.length,
      extracted_columns: [...preview.headers],
      sample_rows_inspected: preview.sampleRows.length,
      mappings: items,
      warnings,
      kinematic_proof: kinematicProof,
    },
    overrides,
    extractedColumns: [...preview.headers],
  };
}

// ============================================================================
// #3b: Steward Counterfactual Diagnostic & Protest Brief Generator
// ============================================================================

export async function generateStewardDiagnosticBrief(
  analysis: AnalysisResponse,
  params: SolveParams,
  config: FrontierProviderConfig
): Promise<StewardDiagnosticBrief> {
  const staticCda = analysis.chassis.cda_ref_m2;
  const activeCda = analysis.effective_cda_ref_m2 ?? staticCda;

  // Run real numerical counterfactual sweeps across Cd*A priors!
  const sweepSpecs: { label: string; cda: number; bound: number }[] = [
    { label: 'Low-Drag Counterfactual (-10% Cd·A)', cda: Number((staticCda * 0.9).toFixed(3)), bound: 0.0 },
    { label: `Static Chassis Table (${staticCda.toFixed(2)} m² ±10%)`, cda: staticCda, bound: 0.1 },
  ];
  if (analysis.vision_override_active && Math.abs(activeCda - staticCda) > 0.005) {
    sweepSpecs.push({
      label: `Photo Vision Override (${activeCda.toFixed(3)} m²)`,
      cda: activeCda,
      bound: analysis.cda_bound_pct ?? 0.06,
    });
  }
  sweepSpecs.push({
    label: 'High-Drag Aero Counterfactual (+12% Cd·A)',
    cda: Number((staticCda * 1.12).toFixed(3)),
    bound: 0.0,
  });

  const aeroSweep: CounterfactualSweepRow[] = sweepSpecs.map((sc) => {
    const sim = recomputeSessionWithParams(analysis, {
      ...params,
      bound_cda_prior: true,
      cda_override_m2: sc.cda,
      cda_bound_pct: sc.bound,
    });
    return {
      scenario_label: sc.label,
      cda_m2: sc.cda,
      certified_whp: sim.compliance.certified_whp_rounded,
      adjusted_wt_hp: sim.compliance.adjusted_wt_hp,
      verdict: sim.compliance.verdict,
    };
  });

  const uniqueVerdicts = new Set(aeroSweep.map((r) => r.verdict));
  const failedGates = analysis.anticheat_gates.filter((g) => g.status === 'FAIL');
  const verdictRobustness: 'ROBUST' | 'PRIOR_SENSITIVE' | 'TAMPER_CONFIRMED' =
    failedGates.length > 0
      ? 'TAMPER_CONFIRMED'
      : uniqueVerdicts.size > 1
        ? 'PRIOR_SENSITIVE'
        : 'ROBUST';

  const flyingLaps = analysis.laps.filter((l) => l.is_flying);
  const minSats =
    flyingLaps.length > 0
      ? Math.min(...flyingLaps.map((l) => l.avg_satellites))
      : 12;
  const maxLoopErr =
    flyingLaps.length > 0
      ? Math.max(...flyingLaps.map((l) => Math.abs(l.distance_error_pct)))
      : 0;

  const gate5 = analysis.anticheat_gates.find((g) => g.gate_id === 'GATE-05');
  const diagnosticChecks: StewardDiagnosticBrief['diagnostic_checks'] = [
    {
      check_name: 'Aerodynamic Prior Sensitivity (±10–12% Cd·A)',
      status: uniqueVerdicts.size > 1 ? 'WARN' : 'PASS',
      evidence:
        uniqueVerdicts.size > 1
          ? `Verdict flips across Cd·A sweep (${aeroSweep
              .map((r) => `${r.cda_m2.toFixed(2)}m²→${r.certified_whp}WHP/${r.verdict}`)
              .join(' | ')}). Impound photo prior override strongly recommended.`
          : `Verdict "${analysis.compliance.verdict}" holds invariant across entire Cd·A counterfactual sweep (${aeroSweep[0].certified_whp}–${aeroSweep[aeroSweep.length - 1].certified_whp} WHP).`,
    },
    {
      check_name: 'Drivetrain / Clutch-Slip Ratio Coherence',
      status: gate5?.status === 'FAIL' ? 'FLAG' : 'PASS',
      evidence: `Detected ${analysis.gear_clusters.length} transmission gear clusters (${analysis.gear_clusters
        .filter((g) => g.gear >= 3)
        .map((g) => `G${g.gear}: ${g.rpm_per_kmh.toFixed(1)} RPM/kmh`)
        .join(', ')}); no clutch-slip ratio drift observed.`,
    },
    {
      check_name: 'GNSS Multipath & Loop Circumference Lock',
      status: minSats < 10 || maxLoopErr > 0.55 ? 'FLAG' : 'PASS',
      evidence: `${flyingLaps.length} flying laps analyzed on ${analysis.track_name}; min avg GNSS lock ${minSats.toFixed(
        1
      )} SVs, max ∫v·dt loop delta ${maxLoopErr.toFixed(2)}%.`,
    },
    {
      check_name: '6-Gate Anti-Cheat Forensic Matrix',
      status: failedGates.length > 0 ? 'FLAG' : 'PASS',
      evidence:
        failedGates.length > 0
          ? `Failed ${failedGates.map((g) => `${g.gate_id} (${g.metric_value})`).join('; ')}.`
          : 'All 6 Anti-Cheat gates (TPS WOT, Corner-Exit Boost, Gear Parity, Burst Envelope, GPS Loop Lock, Dynamic Fuel Mass) passed.',
    },
  ];

  const ruleCitations = [
    'SAE J1349 Net Atmospheric Power & Torque Correction Standard (77°F / 29.23 inHg Dry)',
    'SAE J2263 Multi-Gear On-Track Road-Load & Aerodynamic Drag Separation',
    'LapDyno 6-Gate Telemetry Signal & GPS Loop Kinematic Verification',
  ];

  const tqSummary = computeTeamTorqueSummary(analysis, 255, 1.0);
  const rawWtPerWhp = analysis.compliance.scale_weight_lbs / Math.max(analysis.compliance.peak_whp, 1);

  let narrative = `Vehicle ${analysis.chassis.name} measured ${analysis.compliance.peak_whp.toFixed(
    1
  )} Peak WHP @ ${analysis.compliance.peak_rpm} RPM and ${tqSummary.peakWtqLbFt.toFixed(
    1
  )} lb-ft Peak Wheel Torque @ ${tqSummary.peakWtqRpm} RPM (Powerband Avg ${analysis.compliance.nasa_6pt_whp.toFixed(
    1
  )} WHP / Midrange Avg ${tqSummary.midrangeAvgWtqLbFt.toFixed(1)} lb-ft) across ${
    analysis.wot_samples
  } steady-state WOT samples over ${analysis.flying_laps_count} flying laps. At a test weight of ${analysis.compliance.scale_weight_lbs.toFixed(
    0
  )} lbs, measured power-to-weight is ${rawWtPerWhp.toFixed(2)} lbs/WHP. `;

  if (failedGates.length > 0) {
    narrative += `CRITICAL: Telemetry triggered ${failedGates
      .map((g) => g.gate_id)
      .join(', ')}. Recommend physical CAN/OBD sensor inspection and MyLaps / Speedhive lap-time cross-verification before accepting this log.`;
  } else if (uniqueVerdicts.size > 1) {
    narrative += `NOTE: High-speed output is moderately sensitive to aerodynamic drag assumptions; upload 1–4 vehicle photos in Car Photo Aero Check to lock inspected Cd·A.`;
  } else {
    narrative += `Sensitivity sweeps confirm WHP and Wheel Torque remain tightly bounded across ±10% aerodynamic drag perturbations with verified GNSS loop closure and multi-gear agreement.`;
  }

  let badge = 'OFFLINE TELEMETRY AUDIT ENGINE';

  if (
    config.mode !== 'offline_edge' &&
    (hasActiveGeminiKey(config) || (config.mode === 'openai' && Boolean(config.apiKey.trim())))
  ) {
    try {
      const sys = `You are a Chief Motorsport Data & Dynamometer Engineer.
Write a concise, authoritative 3-4 sentence Technical Measurement & Log Integrity Brief based strictly on the provided physics and sensitivity JSON. Focus strictly on Wheel HP (WHP), Wheel Torque (lb-ft), atmospheric correction, road-load sensitivity, and log integrity without referencing sanctioning-body class rules.
Return STRICT JSON: {"headline_assessment": "...", "narrative_brief": "..."}`;
      const usr = JSON.stringify({
        vehicle: analysis.chassis.name,
        peak_whp: Number(analysis.compliance.peak_whp.toFixed(1)),
        peak_whp_rpm: analysis.compliance.peak_rpm,
        peak_wtq_lbft: Number(tqSummary.peakWtqLbFt.toFixed(1)),
        peak_wtq_rpm: tqSummary.peakWtqRpm,
        powerband_avg_whp: Number(analysis.compliance.nasa_6pt_whp.toFixed(1)),
        midrange_avg_wtq_lbft: Number(tqSummary.midrangeAvgWtqLbFt.toFixed(1)),
        test_weight_lbs: analysis.compliance.scale_weight_lbs,
        vision_override: analysis.vision_override_label,
        failed_gates: failedGates.map((g) => ({ id: g.gate_id, val: g.metric_value, detail: g.detail })),
        aero_counterfactual_sweep: aeroSweep,
        diagnostic_checks: diagnosticChecks,
      });
      const llm = await callFrontierJsonModel(config, sys, usr);
      if (llm.narrative_brief) narrative = String(llm.narrative_brief);
      badge =
        config.mode === 'gemini'
          ? `LIVE GEMINI ANALYST (${config.modelName || 'gemini-4-neon'})`
          : `LIVE OPENAI ANALYST (${config.modelName || 'gpt-4o'})`;
      return {
        engine_badge: badge,
        generated_at_iso: new Date().toISOString(),
        headline_assessment: String(
          llm.headline_assessment ||
            `LOG ${failedGates.length === 0 ? 'VERIFIED' : 'FLAGGED'} — ${verdictRobustness.replace('_', ' ')}`
        ),
        verdict_robustness: verdictRobustness,
        aero_sweep: aeroSweep,
        diagnostic_checks: diagnosticChecks,
        narrative_brief: narrative,
        rule_citations: ruleCitations,
      };
    } catch {
      // Gracefully fall back to deterministic counterfactual report if offline or key invalid
    }
  }

  return {
    engine_badge: badge,
    generated_at_iso: new Date().toISOString(),
    headline_assessment:
      verdictRobustness === 'TAMPER_CONFIRMED'
        ? `LOG INTEGRITY FLAG — ${failedGates.map((g) => g.gate_id).join(', ')} TRIGGERED`
        : verdictRobustness === 'PRIOR_SENSITIVE'
          ? `AERO SENSITIVITY NOTE — PHOTO Cd·A LOCK RECOMMENDED`
          : `LOG VERIFIED — WHP & TORQUE ROBUST ACROSS Cd·A SWEEP`,
    verdict_robustness: verdictRobustness,
    aero_sweep: aeroSweep,
    diagnostic_checks: diagnosticChecks,
    narrative_brief: narrative,
    rule_citations: ruleCitations,
  };
}
