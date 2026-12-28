import { generateFastRuntimeJson } from './firebaseRuntimeAi';
import { inferVehicleCategoryFromText } from './frontierAi';
import {
  getVehicleCategoryOption,
  type CustomVehicleCategory,
  type FrontierProviderConfig,
} from './types';

export type DrivetrainLayout = 'AWD' | 'RWD' | 'FWD';

export const HPDE_OPEN_WINDOWS_DELTA_CDA_M2 = 0.055;
export const DEFAULT_DRIVER_GEAR_WEIGHT_LBS = 190;
export const STOCK_SPEC_CDA_BOUND_PCT = 0.1;
export const STOCK_SPEC_LABEL_PREFIX = 'Stock Spec:';

const LOCAL_SPEC_CACHE_KEY = 'trackdyno_stock_spec_cache_v1';

export interface StockVehicleSpecResult {
  query: string;
  canonical_name: string;
  recognized: boolean;
  confidence_pct: number;
  vehicle_category: CustomVehicleCategory;
  oem_cd: number;
  frontal_area_m2: number;
  stock_cda_m2: number;
  curb_weight_lbs: number;
  drivetrain: DrivetrainLayout;
  drivetrain_loss_pct: number;
  fuel_tank_lbs: number;
  source: 'live_ai' | 'local_cache' | 'embedded_audi_hpde_db';
  engine_badge: string;
  notes?: string;
}

export function isStockSpecOverrideLabel(label?: string | null): boolean {
  return typeof label === 'string' && label.includes('Stock Spec');
}

export function computeEffectiveStockCdaM2(
  stockCdaM2: number,
  windowsDownOnTrack: boolean
): number {
  const delta = windowsDownOnTrack ? HPDE_OPEN_WINDOWS_DELTA_CDA_M2 : 0;
  return Number(Math.max(0.42, Math.min(1.35, stockCdaM2 + delta)).toFixed(3));
}

export function buildStockSpecOverrideLabel(
  canonicalName: string,
  windowsDownOnTrack: boolean
): string {
  const clean = canonicalName.trim() || 'Stock Vehicle';
  return `${STOCK_SPEC_LABEL_PREFIX} ${clean} (${
    windowsDownOnTrack ? 'Windows Down' : 'Windows Up'
  })`;
}

interface EmbeddedSpecEntry {
  match: (norm: string) => boolean;
  canonical_name: string;
  vehicle_category: CustomVehicleCategory;
  oem_cd: number;
  frontal_area_m2: number;
  curb_weight_lbs: number;
  drivetrain: DrivetrainLayout;
  drivetrain_loss_pct: number;
  fuel_tank_lbs: number;
  notes: string;
}

/**
 * Curated offline fallback table of common Audi Club (ACNA) & North American HPDE vehicles
 * using factory wind-tunnel closed-window Cd, projected frontal area A (m²), and US EPA curb weight (lbs).
 */
const EMBEDDED_AUDI_HPDE_SPECS: EmbeddedSpecEntry[] = [
  {
    match: (s) =>
      /\brs\s*3\b/.test(s) &&
      (/\b8y\b|\b202[2-7]\b/.test(s) || !/\b8v\b|\b201[7-9]\b|\b2020\b/.test(s)),
    canonical_name: 'Audi RS3 Sedan (8Y 2.5T Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.33,
    frontal_area_m2: 2.17,
    curb_weight_lbs: 3649,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.5,
    fuel_tank_lbs: 88,
    notes: 'US-spec 8Y RS3 factory aero & S-Tronic Quattro curb weight.',
  },
  {
    match: (s) => /\brs\s*3\b/.test(s) && /\b8v\b|\b201[7-9]\b|\b2020\b/.test(s),
    canonical_name: 'Audi RS3 Sedan (8V 2.5T Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.32,
    frontal_area_m2: 2.13,
    curb_weight_lbs: 3593,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.5,
    fuel_tank_lbs: 88,
    notes: 'US-spec 8V.5 RS3 DAZA 2.5T S-Tronic Quattro curb weight.',
  },
  {
    match: (s) => /\btt\s*rs\b|\bttrs\b/.test(s) && /\b8j\b|\b201[23]\b/.test(s),
    canonical_name: 'Audi TT RS Coupe (8J 2.5T Quattro)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.32,
    frontal_area_m2: 2.08,
    curb_weight_lbs: 3306,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.0,
    fuel_tank_lbs: 97,
    notes: 'Includes factory fixed TT RS rear wing & 6MT Quattro curb weight.',
  },
  {
    match: (s) => /\btt\s*rs\b|\bttrs\b/.test(s),
    canonical_name: 'Audi TT RS Coupe (8S 2.5T Quattro)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.32,
    frontal_area_m2: 2.09,
    curb_weight_lbs: 3306,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.0,
    fuel_tank_lbs: 88,
    notes: 'Includes factory fixed TT RS rear wing & S-Tronic Quattro curb weight.',
  },
  {
    match: (s) => /\btts\b|\baudi\s+tt\b/.test(s),
    canonical_name: 'Audi TTS / TT Coupe (8S 2.0T Quattro)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.30,
    frontal_area_m2: 2.09,
    curb_weight_lbs: 3228,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.0,
    fuel_tank_lbs: 88,
    notes: 'Factory 8S coupe silhouette & S-Tronic Quattro curb weight.',
  },
  {
    match: (s) => /\bs3\b/.test(s) && /\b8y\b|\b202[2-7]\b/.test(s),
    canonical_name: 'Audi S3 Sedan (8Y 2.0T Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.29,
    frontal_area_m2: 2.16,
    curb_weight_lbs: 3538,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.0,
    fuel_tank_lbs: 88,
    notes: 'US-spec 8Y S3 2.0T Quattro sedan.',
  },
  {
    match: (s) => /\bs3\b/.test(s),
    canonical_name: 'Audi S3 Sedan (8V 2.0T Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.31,
    frontal_area_m2: 2.13,
    curb_weight_lbs: 3461,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.0,
    fuel_tank_lbs: 88,
    notes: 'US-spec 8V S3 2.0T S-Tronic Quattro sedan.',
  },
  {
    match: (s) => /\bs4\b/.test(s) && (/\bb8\b|\bb8\.5\b|\b201[0-6]\b/.test(s)),
    canonical_name: 'Audi S4 Sedan (B8/B8.5 3.0T Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.29,
    frontal_area_m2: 2.20,
    curb_weight_lbs: 3880,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.0,
    fuel_tank_lbs: 98,
    notes: 'B8/B8.5 3.0T Supercharged Torsen Quattro sedan.',
  },
  {
    match: (s) => /\bs4\b/.test(s),
    canonical_name: 'Audi S4 Sedan (B9/B9.5 3.0T Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.29,
    frontal_area_m2: 2.22,
    curb_weight_lbs: 3847,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.0,
    fuel_tank_lbs: 93,
    notes: 'B9/B9.5 3.0T EA839 ZF8 Torsen Quattro sedan.',
  },
  {
    match: (s) => /\brs\s*4\b/.test(s),
    canonical_name: 'Audi RS4 Sedan (B7 4.2L V8 Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.31,
    frontal_area_m2: 2.18,
    curb_weight_lbs: 3957,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.5,
    fuel_tank_lbs: 101,
    notes: 'B7 RS4 widebody 4.2L V8 6MT Quattro sedan.',
  },
  {
    match: (s) => /\brs\s*5\b/.test(s) && /\bb8\b|\b201[3-5]\b|\bv8\b/.test(s),
    canonical_name: 'Audi RS5 Coupe (B8.5 4.2L V8 Quattro)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.32,
    frontal_area_m2: 2.18,
    curb_weight_lbs: 4009,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.0,
    fuel_tank_lbs: 98,
    notes: 'B8.5 RS5 4.2L V8 S-Tronic Quattro coupe.',
  },
  {
    match: (s) => /\brs\s*5\b/.test(s),
    canonical_name: 'Audi RS5 Coupe / Sportback (B9 2.9T Quattro)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.32,
    frontal_area_m2: 2.20,
    curb_weight_lbs: 3990,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.0,
    fuel_tank_lbs: 93,
    notes: 'B9/B9.5 RS5 2.9T Twin-Turbo ZF8 Quattro.',
  },
  {
    match: (s) => /\bs5\b/.test(s),
    canonical_name: 'Audi S5 Coupe / Sportback (3.0T Quattro)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.30,
    frontal_area_m2: 2.18,
    curb_weight_lbs: 3858,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.0,
    fuel_tank_lbs: 93,
    notes: 'US-spec Audi S5 3.0T Torsen Quattro.',
  },
  {
    match: (s) => /\br8\b/.test(s) && /\b200[89]\b|\b201[0-5]\b|\bv8\b|\bgen\s*1\b/.test(s),
    canonical_name: 'Audi R8 Coupe (Type 42 V8/V10 Quattro)',
    vehicle_category: 'mid_engine_compact',
    oem_cd: 0.35,
    frontal_area_m2: 1.99,
    curb_weight_lbs: 3660,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.5,
    fuel_tank_lbs: 129,
    notes: 'Gen 1 Type 42 R8 mid-engine Quattro.',
  },
  {
    match: (s) => /\br8\b/.test(s),
    canonical_name: 'Audi R8 V10 Coupe (Type 4S Quattro)',
    vehicle_category: 'mid_engine_compact',
    oem_cd: 0.36,
    frontal_area_m2: 2.01,
    curb_weight_lbs: 3693,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.5,
    fuel_tank_lbs: 118,
    notes: 'Gen 2 Type 4S R8 V10 w/ factory rear wing.',
  },
  {
    match: (s) => /\brs\s*[67]\b/.test(s),
    canonical_name: 'Audi RS6 Avant / RS7 (C8 4.0T V8 Quattro)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.35,
    frontal_area_m2: 2.38,
    curb_weight_lbs: 4960,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.5,
    fuel_tank_lbs: 118,
    notes: 'C8 widebody 4.0T V8 Twin-Turbo Quattro.',
  },
  {
    match: (s) => /\bgolf\s*r\b/.test(s),
    canonical_name: 'Volkswagen Golf R (Mk7/Mk8 2.0T 4Motion)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.31,
    frontal_area_m2: 2.22,
    curb_weight_lbs: 3417,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 17.0,
    fuel_tank_lbs: 88,
    notes: 'VW Golf R 2.0T AWD hatchback.',
  },
  {
    match: (s) => /\bgti\b/.test(s),
    canonical_name: 'Volkswagen Golf GTI (Mk7/Mk8 2.0T FWD)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.31,
    frontal_area_m2: 2.22,
    curb_weight_lbs: 3130,
    drivetrain: 'FWD',
    drivetrain_loss_pct: 12.5,
    fuel_tank_lbs: 81,
    notes: 'VW GTI 2.0T FWD hatchback.',
  },
  {
    match: (s) => /\bgt4\b/.test(s),
    canonical_name: 'Porsche 718 / 981 Cayman GT4',
    vehicle_category: 'mid_engine_compact',
    oem_cd: 0.32,
    frontal_area_m2: 2.01,
    curb_weight_lbs: 3208,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 13.5,
    fuel_tank_lbs: 103,
    notes: 'Includes factory GT4 fixed wing & front splitter.',
  },
  {
    match: (s) => /\bgt3\b/.test(s),
    canonical_name: 'Porsche 911 GT3 (991/992 4.0L)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.34,
    frontal_area_m2: 2.09,
    curb_weight_lbs: 3164,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 13.5,
    fuel_tank_lbs: 103,
    notes: 'Includes factory 911 GT3 wing & underbody diffuser.',
  },
  {
    match: (s) => /\b911\b|\b991\b|\b992\b|\b997\b/.test(s),
    canonical_name: 'Porsche 911 Carrera / S (991/992)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.30,
    frontal_area_m2: 2.07,
    curb_weight_lbs: 3350,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 13.5,
    fuel_tank_lbs: 103,
    notes: 'Porsche 911 Carrera coupe factory aero.',
  },
  {
    match: (s) => /\bm2\b/.test(s) && /\bg87\b|\b202[3-7]\b/.test(s),
    canonical_name: 'BMW M2 Coupe (G87 S58)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.35,
    frontal_area_m2: 2.23,
    curb_weight_lbs: 3814,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 14.0,
    fuel_tank_lbs: 84,
    notes: 'G87 BMW M2 S58 factory coupe.',
  },
  {
    match: (s) => /\bm2\b/.test(s),
    canonical_name: 'BMW M2 / M2 Competition (F87)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.35,
    frontal_area_m2: 2.14,
    curb_weight_lbs: 3600,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 14.0,
    fuel_tank_lbs: 84,
    notes: 'F87 BMW M2 / M2C factory coupe.',
  },
  {
    match: (s) => /\bg80\b|\bg82\b|(\bm[34]\b.*\b202[1-7]\b)/.test(s),
    canonical_name: 'BMW M3 / M4 (G80/G82 S58)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.34,
    frontal_area_m2: 2.30,
    curb_weight_lbs: 3890,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 15.0,
    fuel_tank_lbs: 95,
    notes: 'G80/G82 M3/M4 factory aero.',
  },
  {
    match: (s) => /\bf80\b|\bf82\b|(\bm[34]\b.*\b(201[5-9]|2020)\b)/.test(s),
    canonical_name: 'BMW M3 / M4 (F80/F82 S55)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.34,
    frontal_area_m2: 2.23,
    curb_weight_lbs: 3585,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 14.0,
    fuel_tank_lbs: 96,
    notes: 'F80/F82 M3/M4 factory aero.',
  },
  {
    match: (s) => /\bsupra\b|\ba90\b|\ba91\b/.test(s),
    canonical_name: 'Toyota GR Supra 3.0 (A90 B58)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.32,
    frontal_area_m2: 2.02,
    curb_weight_lbs: 3400,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 14.0,
    fuel_tank_lbs: 84,
    notes: 'A90 GR Supra 3.0 factory coupe.',
  },
  {
    match: (s) => /\btype\s*r\b|\bfk8\b|\bfl5\b/.test(s),
    canonical_name: 'Honda Civic Type R (FK8/FL5 2.0T)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.35,
    frontal_area_m2: 2.25,
    curb_weight_lbs: 3150,
    drivetrain: 'FWD',
    drivetrain_loss_pct: 12.5,
    fuel_tank_lbs: 76,
    notes: 'Includes factory Civic Type R rear wing.',
  },
  {
    match: (s) => /\bgr\s*86\b|\bgr86\b|\bbrz\b|\bfrs\b|\bgt86\b/.test(s),
    canonical_name: 'Toyota GR86 / Subaru BRZ (2.4L / 2.0L RWD)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.276,
    frontal_area_m2: 1.98,
    curb_weight_lbs: 2811,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 13.5,
    fuel_tank_lbs: 80,
    notes: 'Factory coupe silhouette & 6MT curb weight.',
  },
  {
    match: (s) => /\belantra\s*n\b|\bveloster\s*n\b/.test(s),
    canonical_name: 'Hyundai Elantra N (2.0T FWD)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.31,
    frontal_area_m2: 2.21,
    curb_weight_lbs: 3186,
    drivetrain: 'FWD',
    drivetrain_loss_pct: 12.5,
    fuel_tank_lbs: 76,
    notes: 'Includes factory Elantra N rear spoiler.',
  },
  {
    match: (s) => /\bwrx\b|\bsti\b/.test(s),
    canonical_name: 'Subaru WRX / WRX STI (AWD)',
    vehicle_category: 'sedan_hatch',
    oem_cd: 0.34,
    frontal_area_m2: 2.26,
    curb_weight_lbs: 3450,
    drivetrain: 'AWD',
    drivetrain_loss_pct: 18.0,
    fuel_tank_lbs: 97,
    notes: 'Symmetrical AWD sedan w/ hood scoop & rear wing.',
  },
  {
    match: (s) => /\bmustang\b|\bgt350\b|\bmach\s*1\b|\bs550\b/.test(s),
    canonical_name: 'Ford Mustang GT / GT350 / Mach 1 (S550/S650)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.34,
    frontal_area_m2: 2.27,
    curb_weight_lbs: 3760,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 14.0,
    fuel_tank_lbs: 98,
    notes: 'V8 6MT RWD coupe factory aero.',
  },
  {
    match: (s) => /\bcamaro\b|\b1le\b|\bzl1\b/.test(s),
    canonical_name: 'Chevrolet Camaro SS 1LE (6th Gen 6.2L LT1)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.35,
    frontal_area_m2: 2.24,
    curb_weight_lbs: 3747,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 14.0,
    fuel_tank_lbs: 116,
    notes: 'Includes SS 1LE front splitter & blade spoiler.',
  },
  {
    match: (s) => /\bc8\b|(\bcorvette\b.*\b202[0-7]\b)/.test(s),
    canonical_name: 'Chevrolet Corvette Stingray Z51 (C8 6.2L)',
    vehicle_category: 'mid_engine_compact',
    oem_cd: 0.35,
    frontal_area_m2: 2.02,
    curb_weight_lbs: 3535,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 13.5,
    fuel_tank_lbs: 113,
    notes: 'Mid-engine C8 Stingray w/ Z51 aero.',
  },
  {
    match: (s) => /\bcorvette\b|\bc5\b|\bc6\b|\bc7\b|\bz06\b/.test(s),
    canonical_name: 'Chevrolet Corvette (C5/C6/C7 Coupe)',
    vehicle_category: 'sports_coupe',
    oem_cd: 0.31,
    frontal_area_m2: 2.04,
    curb_weight_lbs: 3320,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 13.5,
    fuel_tank_lbs: 110,
    notes: 'Front-mid V8 RWD Corvette coupe.',
  },
  {
    match: (s) => /\bcayman\b|\bboxster\b|\b718\b|\b981\b|\b987\b/.test(s),
    canonical_name: 'Porsche Cayman / Boxster S/GTS (987/981/718)',
    vehicle_category: 'mid_engine_compact',
    oem_cd: 0.30,
    frontal_area_m2: 1.99,
    curb_weight_lbs: 3085,
    drivetrain: 'RWD',
    drivetrain_loss_pct: 13.5,
    fuel_tank_lbs: 98,
    notes: 'Mid-engine Porsche coupe factory aero.',
  },
];

export function getBuiltInStockVehicleCatalog(): StockVehicleSpecResult[] {
  return EMBEDDED_AUDI_HPDE_SPECS.map((entry) => {
    const stockCda = Number((entry.oem_cd * entry.frontal_area_m2).toFixed(3));
    return {
      query: entry.canonical_name,
      canonical_name: entry.canonical_name,
      recognized: true,
      confidence_pct: 95,
      vehicle_category: entry.vehicle_category,
      oem_cd: entry.oem_cd,
      frontal_area_m2: entry.frontal_area_m2,
      stock_cda_m2: stockCda,
      curb_weight_lbs: entry.curb_weight_lbs,
      drivetrain: entry.drivetrain,
      drivetrain_loss_pct: entry.drivetrain_loss_pct,
      fuel_tank_lbs: entry.fuel_tank_lbs,
      source: 'embedded_audi_hpde_db',
      engine_badge: 'Built-In Spec DB',
      notes: entry.notes,
    };
  });
}

const MAKE_ONLY_TOKENS = new Set([
  'audi',
  'bmw',
  'porsche',
  'volkswagen',
  'vw',
  'mercedes',
  'mercedes-benz',
  'amg',
  'toyota',
  'lexus',
  'honda',
  'acura',
  'subaru',
  'mazda',
  'ford',
  'chevrolet',
  'chevy',
  'dodge',
  'nissan',
  'hyundai',
  'lotus',
  'alfa',
  'alfa romeo',
  'cadillac',
]);

export function normalizeSpecQueryKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.+-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isMakeOnlyAmbiguousQuery(raw: string): boolean {
  const norm = normalizeSpecQueryKey(raw);
  if (!norm) return true;
  // Strip 4-digit model years like "2019 audi" -> "audi"
  const withoutYears = norm
    .split(' ')
    .filter((tok) => !/^(19[5-9]\d|20[0-3]\d)$/.test(tok))
    .join(' ')
    .trim();
  if (!withoutYears) return true;
  return MAKE_ONLY_TOKENS.has(withoutYears);
}

export function buildTelemetryHintModelSuggestions(hint?: string | null): string[] {
  const norm = normalizeSpecQueryKey(hint || '');
  const yearMatch = norm.match(/\b(19[89]\d|20[0-3]\d)\b/);
  const yr = yearMatch ? yearMatch[1] : '';
  const pfx = (make: string) => (yr ? `${yr} ${make}` : make);

  if (/\baudi\b/.test(norm)) {
    return [
      `${pfx('Audi')} RS3`,
      `${pfx('Audi')} TT RS`,
      `${pfx('Audi')} S4`,
      `${pfx('Audi')} S3`,
      `${pfx('Audi')} RS5`,
      `${pfx('Audi')} S5`,
      `${pfx('Audi')} R8 V10`,
    ];
  }
  if (/\bbmw\b/.test(norm)) {
    return [
      `${pfx('BMW')} M2`,
      `${pfx('BMW')} M3`,
      `${pfx('BMW')} M4`,
      `${pfx('BMW')} M240i`,
      `${pfx('BMW')} 330i`,
    ];
  }
  if (/\bporsche\b/.test(norm)) {
    return [
      `${pfx('Porsche')} 911 GT3`,
      `${pfx('Porsche')} Cayman GT4`,
      `${pfx('Porsche')} 911 Carrera S`,
      `${pfx('Porsche')} Cayman S`,
    ];
  }
  if (/\bvw\b|\bvolkswagen\b/.test(norm)) {
    return [`${pfx('VW')} Golf R`, `${pfx('VW')} Golf GTI`];
  }

  return [
    '2023 Audi RS3',
    '2019 Audi RS3',
    '2019 Audi TT RS',
    '2015 Audi S4',
    '2020 Audi S3',
    '2019 Audi RS5',
    '2022 VW Golf R',
  ];
}

function readCachedSpecMap(): Record<string, StockVehicleSpecResult> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_SPEC_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StockVehicleSpecResult>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCachedSpec(key: string, spec: StockVehicleSpecResult): void {
  if (typeof localStorage === 'undefined' || !spec.recognized) return;
  try {
    const map = readCachedSpecMap();
    map[key] = spec;
    // Cap cache to 120 entries
    const keys = Object.keys(map);
    if (keys.length > 120) {
      delete map[keys[0]];
    }
    localStorage.setItem(LOCAL_SPEC_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function matchEmbeddedSpec(query: string): StockVehicleSpecResult | null {
  const norm = normalizeSpecQueryKey(query);
  if (!norm || isMakeOnlyAmbiguousQuery(norm)) return null;
  for (const entry of EMBEDDED_AUDI_HPDE_SPECS) {
    if (entry.match(norm)) {
      const stockCda = Number((entry.oem_cd * entry.frontal_area_m2).toFixed(3));
      return {
        query: query.trim(),
        canonical_name: entry.canonical_name,
        recognized: true,
        confidence_pct: 94,
        vehicle_category: entry.vehicle_category,
        oem_cd: entry.oem_cd,
        frontal_area_m2: entry.frontal_area_m2,
        stock_cda_m2: stockCda,
        curb_weight_lbs: entry.curb_weight_lbs,
        drivetrain: entry.drivetrain,
        drivetrain_loss_pct: entry.drivetrain_loss_pct,
        fuel_tank_lbs: entry.fuel_tank_lbs,
        source: 'embedded_audi_hpde_db',
        engine_badge: 'Built-In Audi/HPDE Spec DB',
        notes: entry.notes,
      };
    }
  }
  return null;
}

interface RawLlmStockSpecPayload {
  recognized?: boolean;
  canonical_name?: string;
  confidence_pct?: number;
  vehicle_category?: string;
  oem_cd?: number;
  frontal_area_m2?: number;
  stock_cda_m2?: number;
  curb_weight_lbs?: number;
  drivetrain?: string;
  drivetrain_loss_pct?: number;
  fuel_tank_lbs?: number;
  notes?: string;
}

function normalizeDrivetrain(raw?: string): {
  drivetrain: DrivetrainLayout;
  defaultLossPct: number;
} {
  const up = (raw || '').trim().toUpperCase();
  if (up.includes('AWD') || up.includes('4WD') || up.includes('QUATTRO') || up.includes('XDRIVE')) {
    return { drivetrain: 'AWD', defaultLossPct: 17.5 };
  }
  if (up.includes('FWD')) {
    return { drivetrain: 'FWD', defaultLossPct: 12.5 };
  }
  return { drivetrain: 'RWD', defaultLossPct: 14.0 };
}

export async function lookupStockVehicleSpecs(
  makeModelQuery: string,
  providerConfig?: FrontierProviderConfig
): Promise<StockVehicleSpecResult> {
  const cleaned = makeModelQuery.trim().slice(0, 120);
  const cacheKey = normalizeSpecQueryKey(cleaned);

  if (cleaned.length < 2 || isMakeOnlyAmbiguousQuery(cleaned)) {
    throw new Error(
      `Please include the specific model (for example, "2023 Audi RS3", "2015 Audi S4 6MT", or "2020 Audi TT RS") so LapDyno can retrieve exact Cd·A and curb weight.`
    );
  }

  // 1. Instant 0ms localStorage hit for repeat cars at the track
  const cachedMap = readCachedSpecMap();
  const cachedHit = cachedMap[cacheKey];
  if (cachedHit && cachedHit.recognized) {
    return {
      ...cachedHit,
      query: cleaned,
      source: 'local_cache',
      engine_badge: `${cachedHit.engine_badge.replace(/ \(Cached\)$/i, '')} (Cached)`,
    };
  }

  // 2. Fast <1 KB single-RTT JSON lookup over cellular (Gemini 3.5 Flash-Lite -> OpenAI -> Firebase AI)
  if (providerConfig?.mode !== 'offline_edge') {
    const sys = `You are an Automotive Aerodynamics & Curb Weight Reference Database for track-day chassis dyno calibration.
Given a user-entered vehicle description, return its FACTORY STOCK closed-window aerodynamic drag and US-spec factory curb weight.

STRICT RULES:
1. If the input is gibberish, not a real automobile, or omits the model name (e.g. only "2019 Audi" or "BMW"), set recognized = false and explain briefly in notes.
2. oem_cd: Factory closed-window drag coefficient Cd (include OEM factory wings/spoilers if standard on that trim, e.g. TT RS, GT3, GT4, Civic Type R, WRX STI). Typical range: 0.25 to 0.42.
3. frontal_area_m2: True projected vehicle frontal area A in m^2 (typically 1.72 to 2.42 m^2 for sports cars/coupes/sedans; NEVER multiply raw width * height without the ~0.82 silhouette factor!).
4. stock_cda_m2: Exact product oem_cd * frontal_area_m2 rounded to 3 decimals.
5. curb_weight_lbs: US-spec factory curb weight in lbs (with full fluids & full fuel tank, NO driver). Match transmission/trim if specified (e.g. 6MT vs DSG/S-Tronic).
6. vehicle_category: One of "mid_engine_compact", "sports_coupe", "sedan_hatch", "open_top_roadster", "prototype_open_wheel".
7. drivetrain: "AWD", "RWD", or "FWD". Set drivetrain_loss_pct (~17.5 for AWD/Quattro, ~14.0 for RWD, ~12.5 for FWD) and fuel_tank_lbs (US tank gallons * 6.1).

Return ONLY valid JSON matching:
{
  "recognized": true,
  "canonical_name": "2022–2024 Audi RS3 Sedan (8Y 2.5T Quattro)",
  "confidence_pct": 95,
  "vehicle_category": "sedan_hatch",
  "oem_cd": 0.33,
  "frontal_area_m2": 2.17,
  "stock_cda_m2": 0.716,
  "curb_weight_lbs": 3649,
  "drivetrain": "AWD",
  "drivetrain_loss_pct": 17.5,
  "fuel_tank_lbs": 88,
  "notes": "US-spec 8Y RS3 S-Tronic Quattro factory closed-window aero & curb weight."
}`;

    const usr = `Vehicle query: "${cleaned}"`;
    const aiRes = await generateFastRuntimeJson<RawLlmStockSpecPayload>(
      usr,
      sys,
      providerConfig,
      10000
    );

    if (aiRes?.data) {
      const d = aiRes.data;
      if (d.recognized === false) {
        throw new Error(
          d.notes?.trim() ||
            `Could not uniquely identify "${cleaned}". Please enter Year, Make, and Model (e.g. "2022 Audi RS3" or "2018 Audi S4").`
        );
      }

      const rawCd = Number(d.oem_cd);
      const rawArea = Number(d.frontal_area_m2);
      const rawWeight = Number(d.curb_weight_lbs);
      const canon = String(d.canonical_name || cleaned).trim();

      if (
        Number.isFinite(rawCd) &&
        rawCd >= 0.2 &&
        rawCd <= 0.65 &&
        Number.isFinite(rawArea) &&
        rawArea >= 1.35 &&
        rawArea <= 2.95 &&
        Number.isFinite(rawWeight) &&
        rawWeight >= 1150 &&
        rawWeight <= 5400
      ) {
        const clampedCd = Number(Math.max(0.22, Math.min(0.55, rawCd)).toFixed(3));
        const clampedArea = Number(Math.max(1.45, Math.min(2.65, rawArea)).toFixed(2));
        const productCda = Number((clampedCd * clampedArea).toFixed(3));
        const rawCda = Number(d.stock_cda_m2);
        const stockCda =
          Number.isFinite(rawCda) && Math.abs(rawCda - productCda) <= 0.035
            ? Number(rawCda.toFixed(3))
            : productCda;

        const cat = inferVehicleCategoryFromText(`${cleaned} ${canon}`, d.vehicle_category);
        const catOpt = getVehicleCategoryOption(cat);
        const { drivetrain, defaultLossPct } = normalizeDrivetrain(d.drivetrain);
        const rawLoss = Number(d.drivetrain_loss_pct);
        const dtLoss =
          Number.isFinite(rawLoss) && rawLoss >= 8 && rawLoss <= 25
            ? Number(rawLoss.toFixed(1))
            : defaultLossPct;
        const rawFuel = Number(d.fuel_tank_lbs);
        const fuelLbs =
          Number.isFinite(rawFuel) && rawFuel >= 35 && rawFuel <= 170
            ? Math.round(rawFuel)
            : catOpt?.fuelTankLbs ?? 90;

        const built: StockVehicleSpecResult = {
          query: cleaned,
          canonical_name: canon,
          recognized: true,
          confidence_pct: Math.max(60, Math.min(99, Math.round(Number(d.confidence_pct) || 92))),
          vehicle_category: cat,
          oem_cd: clampedCd,
          frontal_area_m2: clampedArea,
          stock_cda_m2: stockCda,
          curb_weight_lbs: Math.round(rawWeight),
          drivetrain,
          drivetrain_loss_pct: dtLoss,
          fuel_tank_lbs: fuelLbs,
          source: 'live_ai',
          engine_badge: aiRes.engineBadge,
          notes: d.notes ? String(d.notes).trim() : undefined,
        };
        writeCachedSpec(cacheKey, built);
        return built;
      }
    }
  }

  // 3. Offline / Dead-Zone Cellular Fallback: Embedded Audi Club & HPDE Spec DB
  const embeddedHit = matchEmbeddedSpec(cleaned);
  if (embeddedHit) {
    writeCachedSpec(cacheKey, embeddedHit);
    return embeddedHit;
  }

  throw new Error(
    `Unable to reach cellular lookup service for "${cleaned}". Check cell signal and try again, or enter weight in Card 3 and use Body Style Category fallback below.`
  );
}
