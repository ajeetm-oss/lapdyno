/**
 * Global Unit System (US Imperial vs. Metric), Theme, Workspace Mode,
 * and Canonical Cross-Chart Gear Visual Palette for LapDyno.
 */

export type UnitSystem = 'imperial' | 'metric';
export type AppTheme = 'dark' | 'daylight';
export type WorkspaceMode = 'garage' | 'tech_inspect';
export type TechRuleMode = 'nasa_class' | 'custom_wt_hp' | 'custom_whp_cap';

export const STORAGE_KEYS = {
  unitSystem: 'lapdyno_unit_system_v1',
  theme: 'lapdyno_theme_v1',
  workspaceMode: 'lapdyno_workspace_mode_v1',
  archiveLogsConsent: 'lapdyno_archive_logs_consent_v1',
  archivePhotosConsent: 'lapdyno_archive_photos_consent_v1',
  uxTelemetryOptOut: 'lapdyno_ux_telemetry_opt_out_v1',
} as const;

// Exact physical conversion constants
export const LBS_PER_KG = 2.20462262185;
export const KG_PER_LB = 0.45359237;
export const NM_PER_LBFT = 1.35581794833;
export const KMH_PER_MPH = 1.609344;
export const MPH_PER_KMH = 1 / 1.609344;
export const FT_PER_M = 3.280839895;
export const MI_PER_M = 1 / 1609.344;
export const HPA_PER_INHG = 33.8638866667;

export const SCALE_WEIGHT_MIN_KG = Math.round(1200 * KG_PER_LB); // 544 kg
export const SCALE_WEIGHT_MAX_KG = Math.round(5500 * KG_PER_LB); // 2495 kg

export function loadInitialUnitSystem(): UnitSystem {
  if (typeof window === 'undefined') return 'imperial';
  try {
    const v = window.localStorage.getItem(STORAGE_KEYS.unitSystem);
    return v === 'metric' ? 'metric' : 'imperial';
  } catch {
    return 'imperial';
  }
}

export function loadInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('theme') === 'daylight' || sp.get('theme') === 'light') return 'daylight';
    if (sp.get('theme') === 'dark') return 'dark';
    const v = window.localStorage.getItem(STORAGE_KEYS.theme);
    return v === 'daylight' ? 'daylight' : 'dark';
  } catch {
    return 'dark';
  }
}

export function loadInitialWorkspaceMode(): WorkspaceMode {
  if (typeof window === 'undefined') return 'garage';
  try {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('inspect') === '1' || sp.get('mode') === 'inspect') return 'tech_inspect';
    return 'garage';
  } catch {
    return 'garage';
  }
}

export function applyThemeToDocument(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.setAttribute('data-theme', theme);
  if (theme === 'daylight') {
    html.classList.remove('dark');
    html.classList.add('light');
  } else {
    html.classList.remove('light');
    html.classList.add('dark');
  }
}

// --- Weight (lbs <-> kg) ---

export function lbsToKg(lbs: number): number {
  return lbs * KG_PER_LB;
}

export function kgToLbs(kg: number): number {
  return kg * LBS_PER_KG;
}

export function formatWeight(lbs: number, units: UnitSystem, decimals = 0): string {
  if (!Number.isFinite(lbs)) return units === 'metric' ? '— kg' : '— lbs';
  if (units === 'metric') {
    const kg = lbsToKg(lbs);
    return `${kg.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })} kg`;
  }
  return `${lbs.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} lbs`;
}

export function formatWeightNumber(lbs: number, units: UnitSystem, decimals = 0): string {
  const val = units === 'metric' ? lbsToKg(lbs) : lbs;
  return Number(val.toFixed(decimals)).toString();
}

export function weightUnitLabel(units: UnitSystem): string {
  return units === 'metric' ? 'kg' : 'lbs';
}

export function parseUserWeightToLbs(raw: string, units: UnitSystem): number | null {
  if (raw.trim() === '') return null;
  const v = Number(raw);
  if (!Number.isFinite(v)) return null;
  const lbs = units === 'metric' ? kgToLbs(v) : v;
  if (lbs < 1200 || lbs > 5500) return null;
  return Math.round(lbs * 10) / 10;
}

export function canStillBecomeValidUserWeight(raw: string, units: UnitSystem): boolean {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return false;
  const v = Number(s);
  const minVal = units === 'metric' ? SCALE_WEIGHT_MIN_KG : 1200;
  const maxVal = units === 'metric' ? SCALE_WEIGHT_MAX_KG : 5500;
  for (let scale = 10; v * scale <= maxVal; scale *= 10) {
    if ((v + 1) * scale - 1 >= minVal) return true;
  }
  return false;
}

// --- Torque (lb-ft <-> N·m) ---

export function lbftToNm(lbft: number): number {
  return lbft * NM_PER_LBFT;
}

export function convertTorque(lbft: number, units: UnitSystem): number {
  return units === 'metric' ? lbft * NM_PER_LBFT : lbft;
}

export function torqueUnitLabel(units: UnitSystem): string {
  return units === 'metric' ? 'N·m' : 'lb-ft';
}

export function formatTorque(lbft: number, units: UnitSystem, decimals = 1): string {
  if (!Number.isFinite(lbft)) return `— ${torqueUnitLabel(units)}`;
  return `${convertTorque(lbft, units).toFixed(decimals)} ${torqueUnitLabel(units)}`;
}

// --- Speed (mph <-> km/h) ---

export function mphToKmh(mph: number): number {
  return mph * KMH_PER_MPH;
}

export function convertSpeedFromMph(mph: number, units: UnitSystem): number {
  return units === 'metric' ? mph * KMH_PER_MPH : mph;
}

export function speedUnitLabel(units: UnitSystem): string {
  return units === 'metric' ? 'km/h' : 'mph';
}

export function formatSpeedFromMph(mph: number, units: UnitSystem, decimals = 1): string {
  if (!Number.isFinite(mph)) return `— ${speedUnitLabel(units)}`;
  return `${convertSpeedFromMph(mph, units).toFixed(decimals)} ${speedUnitLabel(units)}`;
}

// --- Length & Elevation (meters -> ft/mi or m/km) ---

export function formatElevationFromMeters(m: number, units: UnitSystem, decimals = 0): string {
  if (!Number.isFinite(m)) return units === 'metric' ? '— m' : '— ft';
  if (units === 'metric') {
    return `${m.toFixed(decimals)} m`;
  }
  return `${(m * FT_PER_M).toFixed(decimals)} ft`;
}

export function convertElevationFromMeters(m: number, units: UnitSystem): number {
  return units === 'metric' ? m : m * FT_PER_M;
}

export function elevationUnitLabel(units: UnitSystem): string {
  return units === 'metric' ? 'm' : 'ft';
}

export function formatTrackLengthFromMeters(m: number, units: UnitSystem): string {
  if (!Number.isFinite(m) || m <= 0) return units === 'metric' ? '— km' : '— mi';
  if (units === 'metric') {
    return `${(m / 1000).toFixed(2)} km`;
  }
  return `${(m * MI_PER_M).toFixed(2)} mi`;
}

export function formatStationDistanceFromMeters(m: number, units: UnitSystem): string {
  if (!Number.isFinite(m)) return units === 'metric' ? '— m' : '— ft';
  if (units === 'metric') {
    return `${Math.round(m)} m`;
  }
  const mi = m * MI_PER_M;
  if (mi >= 0.25) {
    return `${mi.toFixed(2)} mi`;
  }
  return `${Math.round(m * FT_PER_M)} ft`;
}

// --- Weather (Temp °F <-> °C, Barometer inHg <-> hPa) ---

export function fToC(f: number): number {
  return ((f - 32) * 5) / 9;
}

export function cToF(c: number): number {
  return (c * 9) / 5 + 32;
}

export function formatTempFromF(f: number, units: UnitSystem, decimals = 0): string {
  if (!Number.isFinite(f)) return units === 'metric' ? '—°C' : '—°F';
  if (units === 'metric') {
    return `${fToC(f).toFixed(decimals)}°C`;
  }
  return `${f.toFixed(decimals)}°F`;
}

export function inhgToHpa(inhg: number): number {
  return inhg * HPA_PER_INHG;
}

export function hpaToInhg(hpa: number): number {
  return hpa / HPA_PER_INHG;
}

export function formatBaroFromInhg(inhg: number, units: UnitSystem): string {
  if (!Number.isFinite(inhg)) return units === 'metric' ? '— hPa' : '— inHg';
  if (units === 'metric') {
    return `${inhgToHpa(inhg).toFixed(1)} hPa`;
  }
  return `${inhg.toFixed(2)} inHg`;
}

export function formatWeightToPowerRatio(
  scaleWeightLbs: number,
  whp: number,
  units: UnitSystem
): string {
  if (!Number.isFinite(scaleWeightLbs) || !Number.isFinite(whp) || whp <= 0) {
    return units === 'metric' ? '— kg/WHP' : '— lbs/WHP';
  }
  if (units === 'metric') {
    return `${(lbsToKg(scaleWeightLbs) / whp).toFixed(2)} kg/WHP`;
  }
  return `${(scaleWeightLbs / whp).toFixed(2)} lbs/WHP`;
}

/**
 * Strips leading NASA race entrant numbers (e.g. "#036 BMW E36/E46 M3" -> "BMW E36/E46 M3")
 * when displaying cars in Personal ('garage') mode, while keeping them intact in Tech Inspection mode.
 */
export function formatVehicleDisplayName(rawName: string, mode: WorkspaceMode): string {
  if (!rawName) return rawName;
  if (mode === 'tech_inspect') return rawName;
  return rawName.replace(/^#\d+\s+/, '').trim();
}

/**
 * Canonical Cross-Chart Gear Palette & Marker Shapes.
 * Note: Sky Blue (#38BDF8 / #0284C7) is strictly reserved for Wheel Torque so
 * 3rd Gear and Torque never share colors across VirtualDynoPanel & MultiGearParityPanel.
 */
export interface GearVisualSpec {
  gear: number;
  label: string;
  shortLabel: string;
  darkColor: string;
  daylightColor: string;
  shape: 'diamond' | 'triangle' | 'circle' | 'square' | 'star';
  symbol: string;
}

export const CANONICAL_GEAR_SPECS: Record<number, GearVisualSpec> = {
  2: {
    gear: 2,
    label: '2nd Gear',
    shortLabel: 'G2',
    darkColor: '#94A3B8',
    daylightColor: '#475569',
    shape: 'diamond',
    symbol: '◆',
  },
  3: {
    gear: 3,
    label: '3rd Gear',
    shortLabel: 'G3',
    darkColor: '#A78BFA',
    daylightColor: '#7C3AED',
    shape: 'triangle',
    symbol: '▲',
  },
  4: {
    gear: 4,
    label: '4th Gear',
    shortLabel: 'G4',
    darkColor: '#F59E0B',
    daylightColor: '#D97706',
    shape: 'circle',
    symbol: '●',
  },
  5: {
    gear: 5,
    label: '5th Gear',
    shortLabel: 'G5',
    darkColor: '#10B981',
    daylightColor: '#059669',
    shape: 'square',
    symbol: '■',
  },
  6: {
    gear: 6,
    label: '6th Gear',
    shortLabel: 'G6',
    darkColor: '#F472B6',
    daylightColor: '#DB2777',
    shape: 'star',
    symbol: '★',
  },
};

export function getGearColor(gear: number, theme: AppTheme = 'dark'): string {
  const spec = CANONICAL_GEAR_SPECS[gear];
  if (!spec) return theme === 'daylight' ? '#475569' : '#94A3B8';
  return theme === 'daylight' ? spec.daylightColor : spec.darkColor;
}

export function getGearSymbol(gear: number): string {
  return CANONICAL_GEAR_SPECS[gear]?.symbol ?? '•';
}
