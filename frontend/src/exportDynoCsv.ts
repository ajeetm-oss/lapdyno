import { hpToTorqueLbFt } from './torquePhysics';
import type { AnalysisResponse, CorrectionDisplayMode } from './types';

export interface AtmosphericCorrectionFactors {
  saeCf: number;
  stdCf: number;
  dinCf: number;
  rhoAir: number;
}

export interface CorrectionFactorSource {
  sae_j1349_factor: number;
  std_factor?: number;
  din_70020_factor?: number;
  ambient_temp_f?: number;
  baro_inhg?: number;
  humidity_pct?: number;
}

export interface CorrectionModeMeta {
  mode: CorrectionDisplayMode;
  shortLabel: string;
  pillLabel: string;
  compactPillLabel: string;
  fullName: string;
  axisLabel: string;
  torqueAxisLabel: string;
  refAtmosphere: string;
  activePillClass: string;
  stampColorClass: string;
}

export const CORRECTION_MODES_ORDER: CorrectionDisplayMode[] = [
  'sae_j1349',
  'std',
  'din_70020',
  'uncorrected',
];

const CORRECTION_MODE_META_MAP: Record<CorrectionDisplayMode, CorrectionModeMeta> = {
  sae_j1349: {
    mode: 'sae_j1349',
    shortLabel: 'SAE',
    pillLabel: 'SAE J1349',
    compactPillLabel: 'SAE',
    fullName: 'SAE J1349',
    axisLabel: 'Wheel HP (SAE)',
    torqueAxisLabel: 'Wheel Torque lb-ft (SAE)',
    refAtmosphere: '77°F / 29.23 inHg Dry (SAE Net Standard)',
    activePillClass: 'bg-amber-500/20 text-amber-300 font-semibold',
    stampColorClass: 'text-emerald-300',
  },
  std: {
    mode: 'std',
    shortLabel: 'STD',
    pillLabel: 'STD',
    compactPillLabel: 'STD',
    fullName: 'STD (SAE J607)',
    axisLabel: 'Wheel HP (STD)',
    torqueAxisLabel: 'Wheel Torque lb-ft (STD)',
    refAtmosphere: '60°F / 29.92 inHg Dry (Dynojet Shop Std)',
    activePillClass: 'bg-violet-500/20 text-violet-200 font-semibold',
    stampColorClass: 'text-violet-300',
  },
  din_70020: {
    mode: 'din_70020',
    shortLabel: 'DIN',
    pillLabel: 'DIN 70020',
    compactPillLabel: 'DIN',
    fullName: 'DIN 70020',
    axisLabel: 'Wheel HP (DIN)',
    torqueAxisLabel: 'Wheel Torque lb-ft (DIN)',
    refAtmosphere: '68°F / 1013 mbar Total (European Dyno)',
    activePillClass: 'bg-teal-500/20 text-teal-200 font-semibold',
    stampColorClass: 'text-teal-300',
  },
  uncorrected: {
    mode: 'uncorrected',
    shortLabel: 'UNCORR',
    pillLabel: 'Uncorr',
    compactPillLabel: 'Uncorr',
    fullName: 'Uncorrected',
    axisLabel: 'Wheel HP (Uncorr)',
    torqueAxisLabel: 'Wheel Torque lb-ft (Uncorr)',
    refAtmosphere: 'Actual Trackside Air Density (CF 1.0000)',
    activePillClass: 'bg-sky-500/20 text-sky-300 font-semibold',
    stampColorClass: 'text-sky-300',
  },
};

export function getCorrectionModeMeta(mode: CorrectionDisplayMode): CorrectionModeMeta {
  return CORRECTION_MODE_META_MAP[mode] ?? CORRECTION_MODE_META_MAP.sae_j1349;
}

/**
 * Computes SAE J1349, STD (SAE J607 / Dynojet), and DIN 70020 atmospheric correction factors
 * plus humid air density from station barometric pressure, ambient temperature, and relative humidity.
 */
export function computeAllCorrectionFactors(
  ambientTempF: number,
  baroInhg: number,
  humidityPct: number
): AtmosphericCorrectionFactors {
  const tC = ((ambientTempF - 32.0) * 5.0) / 9.0;
  const tK = tC + 273.15;
  const pTotalMbar = Math.max(700.0, baroInhg * 33.8638866667);
  const pSatMbar = 6.1078 * Math.pow(10.0, (7.5 * tC) / (tC + 237.3));
  const pVaporMbar = Math.max(0.0, Math.min(100.0, humidityPct) / 100.0) * pSatMbar;
  const pDryMbar = Math.max(700.0, pTotalMbar - pVaporMbar);

  // 1. SAE J1349: 990 mbar (29.235 inHg) dry air, 25°C (77°F), 85% mechanical efficiency
  const rawSae = 1.18 * ((990.0 / pDryMbar) * Math.pow(tK / 298.15, 0.5)) - 0.18;
  const saeCf = Math.max(0.80, Math.min(1.25, rawSae));

  // 2. STD (SAE J607 / Dynojet Standard): 29.92 inHg (1013.21 mbar) dry air, 60°F (15.56°C), gross scaling
  const pStdRefMbar = 29.92 * 33.8638866667;
  const tStdRefK = ((60.0 - 32.0) * 5.0) / 9.0 + 273.15;
  const rawStd = (pStdRefMbar / pDryMbar) * Math.pow(tK / tStdRefK, 0.5);
  const stdCf = Math.max(0.85, Math.min(1.28, rawStd));

  // 3. DIN 70020 (European Chassis Dyno Standard): 1013 mbar total pressure (no humidity deduction), 20°C (68°F)
  const rawDin = (1013.0 / pTotalMbar) * Math.pow(tK / 293.15, 0.5);
  const dinCf = Math.max(0.85, Math.min(1.26, rawDin));

  const pDryPa = pDryMbar * 100.0;
  const pVapPa = pVaporMbar * 100.0;
  const rhoAir = pDryPa / (287.058 * tK) + pVapPa / (461.495 * tK);

  return { saeCf, stdCf, dinCf, rhoAir };
}

export function resolveCorrectionFactor(
  source: CorrectionFactorSource,
  mode: CorrectionDisplayMode
): number {
  const safeSae =
    Number.isFinite(source.sae_j1349_factor) && source.sae_j1349_factor > 0.25
      ? source.sae_j1349_factor
      : 1.0;

  if (mode === 'uncorrected') {
    return 1.0;
  }
  if (mode === 'sae_j1349') {
    return safeSae;
  }

  if (mode === 'std' && Number.isFinite(source.std_factor) && (source.std_factor ?? 0) > 0.25) {
    return source.std_factor!;
  }
  if (
    mode === 'din_70020' &&
    Number.isFinite(source.din_70020_factor) &&
    (source.din_70020_factor ?? 0) > 0.25
  ) {
    return source.din_70020_factor!;
  }

  const computed = computeAllCorrectionFactors(
    source.ambient_temp_f ?? 77.0,
    source.baro_inhg ?? 29.53,
    source.humidity_pct ?? 31.0
  );
  return mode === 'std' ? computed.stdCf : computed.dinCf;
}

/**
 * Returns the multiplier relative to baseline SAE J1349 values stored in AnalysisResponse.
 */
export function getCorrectionScale(
  source: CorrectionFactorSource,
  mode: CorrectionDisplayMode
): number {
  const safeSae =
    Number.isFinite(source.sae_j1349_factor) && source.sae_j1349_factor > 0.25
      ? source.sae_j1349_factor
      : 1.0;
  const targetCf = resolveCorrectionFactor(source, mode);
  return targetCf / safeSae;
}

export function formatCorrectionStamp(
  source: CorrectionFactorSource,
  mode: CorrectionDisplayMode
): string {
  if (mode === 'uncorrected') {
    return 'UNCORRECTED TRACKSIDE (CF 1.0000)';
  }
  const cf = resolveCorrectionFactor(source, mode);
  if (mode === 'std') {
    return `STD (SAE J607) CF ${cf.toFixed(4)}`;
  }
  if (mode === 'din_70020') {
    return `DIN 70020 CF ${cf.toFixed(4)}`;
  }
  return `SAE J1349 CF ${cf.toFixed(4)}`;
}

export function isSaeCfOutOfBounds(saeFactor: number): boolean {
  return saeFactor < 0.93 || saeFactor > 1.07;
}

export function estimate4thGearMph(rpm: number, data: AnalysisResponse): number {
  const g4Cluster = data.gear_clusters.find((g) => g.gear === 4);
  const rpmPerKmh =
    g4Cluster?.rpm_per_kmh ??
    data.chassis.declared_gear_ratios['4'] ??
    data.gear_clusters[Math.floor(data.gear_clusters.length / 2)]?.rpm_per_kmh ??
    43.1;
  if (!Number.isFinite(rpmPerKmh) || rpmPerKmh <= 1) return 0;
  const kmh = rpm / rpmPerKmh;
  return kmh * 0.6213711922;
}

export function downloadDyno50RpmCsv(
  data: AnalysisResponse,
  opts: {
    teamTorqueMode: boolean;
    acceptedWhpLimit: number;
    correctionMode: CorrectionDisplayMode;
  }
): void {
  const { compliance: c, chassis, dyno_smooth_50rpm, anticheat_gates } = data;
  const saeCf = resolveCorrectionFactor(c, 'sae_j1349');
  const stdCf = resolveCorrectionFactor(c, 'std');
  const dinCf = resolveCorrectionFactor(c, 'din_70020');

  const stdScale = getCorrectionScale(c, 'std');
  const dinScale = getCorrectionScale(c, 'din_70020');
  const uncorrScale = getCorrectionScale(c, 'uncorrected');
  const activeScale = getCorrectionScale(c, opts.correctionMode);
  const modeMeta = getCorrectionModeMeta(opts.correctionMode);

  const windNote =
    data.wind_applied_mph && data.wind_applied_mph > 0.05
      ? `${data.wind_applied_mph.toFixed(1)} mph ${data.wind_applied_cardinal || ''}`.trim()
      : '0.0 mph (Calm)';

  let peakWtqActive = 0;
  let peakWtqRpm = c.peak_rpm;
  for (const pt of dyno_smooth_50rpm) {
    const wtqSae = pt.wtq_lbft ?? hpToTorqueLbFt(pt.whp, pt.rpm);
    const wtqAct = wtqSae * activeScale;
    if (wtqAct > peakWtqActive) {
      peakWtqActive = wtqAct;
      peakWtqRpm = pt.rpm;
    }
  }

  const failedGatesCount = anticheat_gates.filter((g) => g.status === 'FAIL').length;
  const passedGatesCount = anticheat_gates.filter((g) => g.status === 'PASS').length;
  const integrityStamp =
    failedGatesCount > 0
      ? `FLAGGED (${failedGatesCount} Tamper/Signal Warning)`
      : `LOG VERIFIED (${passedGatesCount}/${anticheat_gates.length} Gates Clear)`;

  const lines: string[] = [
    `# LapDyno Beta — Multi-Lap Telemetry Dynamometer — 50-RPM WHP & Torque Export (Unofficial Estimate)`,
    `# Disclaimer,"Beta software provided AS IS without warranty for off-track informational use only. Mathematical estimates from user telemetry/inputs; not physical dyno measurements, ECU tuning advice, or official sanctioning-body compliance certifications."`,
    `# Session ID,LD-${data.session_id.toUpperCase()}`,
    `# Session Label,"${data.session_label.replace(/"/g, '""')}"`,
    `# Vehicle,"${chassis.name.replace(/"/g, '""')}"`,
    `# Circuit,"${data.track_name.replace(/"/g, '""')}"`,
    `# Lap Window,"${(data.lap_window_label || `${data.flying_laps_count} Flying Laps`).replace(/"/g, '""')}"`,
    `# Test Weight w/ Driver (lbs),${c.scale_weight_lbs.toFixed(1)}`,
    `# Peak Wheel HP (${modeMeta.shortLabel}),${(c.peak_whp * activeScale).toFixed(2)} @ ${c.peak_rpm} RPM`,
    `# Peak Wheel Torque (${modeMeta.shortLabel} lb-ft),${peakWtqActive.toFixed(2)} @ ${peakWtqRpm} RPM`,
    `# Log Integrity Audit,"${integrityStamp}"`,
    `# Ambient Temp (F),${c.ambient_temp_f.toFixed(1)}`,
    `# Station Baro (inHg),${c.baro_inhg.toFixed(2)}`,
    `# Relative Humidity (%),${c.humidity_pct.toFixed(1)}`,
    `# Wind Vector Applied,"${windNote}"`,
    `# SAE J1349 Correction Factor (77F / 29.23 inHg Dry),${saeCf.toFixed(4)}`,
    `# STD (SAE J607 / Dynojet) Correction Factor (60F / 29.92 inHg Dry),${stdCf.toFixed(4)}`,
    `# DIN 70020 Correction Factor (68F / 1013 mbar Total),${dinCf.toFixed(4)}`,
    `# Fitted CdA (m2),${data.fitted_cda_m2.toFixed(4)}`,
    `# Active Display Mode,"${modeMeta.fullName} (${modeMeta.refAtmosphere})"`,
  ];

  const isGpsOnly = Boolean(data.gps_only_mode);
  if (isGpsOnly) {
    lines.push('# Dyno Mode,GPS-Only WHP vs. Road Speed (OBD-II Engine RPM required for Wheel Torque)');
  }
  const baseHeaders = [
    isGpsOnly ? 'Speed_MPH' : 'RPM',
    `WHP_Active_${modeMeta.shortLabel}`,
    `Wheel_Torque_Active_${modeMeta.shortLabel}_lbft`,
    'WHP_SAE_J1349',
    'WHP_STD_J607',
    'WHP_DIN_70020',
    'WHP_Uncorrected',
    `WHP_${modeMeta.shortLabel}_95CI_Low`,
    `WHP_${modeMeta.shortLabel}_95CI_High`,
    'Wheel_Torque_SAE_lbft',
    'Wheel_Torque_STD_lbft',
    'Wheel_Torque_DIN_lbft',
    'Wheel_Torque_Uncorr_lbft',
    `Wheel_Torque_${modeMeta.shortLabel}_95CI_Low`,
    `Wheel_Torque_${modeMeta.shortLabel}_95CI_High`,
    `Est_Crank_BHP_${modeMeta.shortLabel}`,
    `Est_Crank_Torque_${modeMeta.shortLabel}_lbft`,
  ];

  if (opts.teamTorqueMode && !isGpsOnly) {
    lines.push(`# Target WHP Cap (${modeMeta.shortLabel} Calibration Setup),${opts.acceptedWhpLimit}`);
    lines.push(
      [
        ...baseHeaders,
        'Max_Cap_Torque_lbft',
        'Available_Delta_Torque_lbft',
        'Specific_Power_W_kg',
        'Est_4thGear_MPH',
      ].join(',')
    );
  } else {
    lines.push([...baseHeaders, 'Specific_Power_W_kg', isGpsOnly ? 'Road_Speed_MPH' : 'Est_4thGear_MPH'].join(','));
  }

  for (const pt of dyno_smooth_50rpm) {
    const whpSae = pt.whp;
    const whpStd = pt.whp * stdScale;
    const whpDin = pt.whp * dinScale;
    const whpUncorr = pt.whp * uncorrScale;
    const whpActive = pt.whp * activeScale;

    const wtqSae = isGpsOnly ? 0 : pt.wtq_lbft ?? hpToTorqueLbFt(whpSae, pt.rpm);
    const wtqStd = wtqSae * stdScale;
    const wtqDin = wtqSae * dinScale;
    const wtqUncorr = wtqSae * uncorrScale;
    const wtqActive = wtqSae * activeScale;

    const wtqCiLowSae = isGpsOnly ? 0 : pt.wtq_ci_low ?? hpToTorqueLbFt(pt.whp_ci_low, pt.rpm);
    const wtqCiHighSae = isGpsOnly ? 0 : pt.wtq_ci_high ?? hpToTorqueLbFt(pt.whp_ci_high, pt.rpm);
    const ctqSae = isGpsOnly ? 0 : pt.ctq_lbft ?? hpToTorqueLbFt(pt.bhp, pt.rpm);
    const mph4 = isGpsOnly ? pt.rpm : estimate4thGearMph(pt.rpm, data);

    const commonRow = [
      pt.rpm,
      whpActive.toFixed(2),
      isGpsOnly ? '' : wtqActive.toFixed(2),
      whpSae.toFixed(2),
      whpStd.toFixed(2),
      whpDin.toFixed(2),
      whpUncorr.toFixed(2),
      (pt.whp_ci_low * activeScale).toFixed(2),
      (pt.whp_ci_high * activeScale).toFixed(2),
      isGpsOnly ? '' : wtqSae.toFixed(2),
      isGpsOnly ? '' : wtqStd.toFixed(2),
      isGpsOnly ? '' : wtqDin.toFixed(2),
      isGpsOnly ? '' : wtqUncorr.toFixed(2),
      isGpsOnly ? '' : (wtqCiLowSae * activeScale).toFixed(2),
      isGpsOnly ? '' : (wtqCiHighSae * activeScale).toFixed(2),
      (pt.bhp * activeScale).toFixed(2),
      isGpsOnly ? '' : (ctqSae * activeScale).toFixed(2),
    ];

    if (opts.teamTorqueMode && !isGpsOnly) {
      const capWtq = hpToTorqueLbFt(opts.acceptedWhpLimit, pt.rpm);
      const deltaWtq = capWtq - wtqActive;
      lines.push(
        [
          ...commonRow,
          capWtq.toFixed(2),
          deltaWtq.toFixed(2),
          pt.p_spec_w_kg.toFixed(3),
          mph4.toFixed(1),
        ].join(',')
      );
    } else {
      lines.push([...commonRow, pt.p_spec_w_kg.toFixed(3), mph4.toFixed(1)].join(','));
    }
  }

  const csvBlob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(csvBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `LapDyno_${isGpsOnly ? 'GPS_WHP_' : opts.teamTorqueMode ? 'CapSetup_' : 'WHP_WTQ_'}${modeMeta.shortLabel}_${data.session_id}_${isGpsOnly ? '1MPH' : '50RPM'}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Builds a drop-in Dynojet WinPEP-compatible CSV table (`Engine Speed (RPM),Power (hp),Torque (ft-lbs)`)
 * with no comment rows so series spreadsheets (GRIDLIFE, WTCC, etc.), Excel, and Google Sheets can import it directly.
 */
export function buildDynojetWinpepCsv(
  data: AnalysisResponse,
  correctionMode: CorrectionDisplayMode = 'sae_j1349'
): string {
  const isGpsOnly = Boolean(data.gps_only_mode);
  const activeScale = getCorrectionScale(data.compliance, correctionMode);
  const lines: string[] = [
    isGpsOnly
      ? 'Road Speed (mph),Power (hp),Torque (ft-lbs)'
      : 'Engine Speed (RPM),Power (hp),Torque (ft-lbs)',
  ];

  for (const pt of data.dyno_smooth_50rpm) {
    const whpActive = pt.whp * activeScale;
    const wtqSae = isGpsOnly ? 0 : pt.wtq_lbft ?? hpToTorqueLbFt(pt.whp, pt.rpm);
    const wtqActive = wtqSae * activeScale;
    lines.push(`${pt.rpm},${whpActive.toFixed(2)},${isGpsOnly ? '' : wtqActive.toFixed(2)}`);
  }

  return lines.join('\r\n');
}

export function downloadDynojetWinpepCsv(
  data: AnalysisResponse,
  opts: {
    correctionMode: CorrectionDisplayMode;
  }
): void {
  const modeMeta = getCorrectionModeMeta(opts.correctionMode);
  const csvContent = buildDynojetWinpepCsv(data, opts.correctionMode);
  const csvBlob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(csvBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Dynojet_WinPEP_${modeMeta.shortLabel}_${data.session_id}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
