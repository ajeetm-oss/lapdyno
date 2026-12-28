import { generateRuntimeChatMarkdown, type RuntimeChatTurn } from './firebaseRuntimeAi';
import { recomputeSessionWithParams } from './offlineEngine';
import { computeTeamTorqueSummary, hpToTorqueLbFt } from './torquePhysics';
import {
  formatSpeedFromMph,
  formatTempFromF,
  formatTorque,
  formatWeight,
  kgToLbs,
  torqueUnitLabel,
  type UnitSystem,
} from './unitSystem';
import {
  getTireCompoundOption,
  SCALE_WEIGHT_MAX_LBS,
  SCALE_WEIGHT_MIN_LBS,
  type AnalysisResponse,
  type CircuitWeatherRecognition,
  type CorrectionDisplayMode,
  type FrontierProviderConfig,
  type SolveParams,
} from './types';

export type AiModePresetId = 'summary' | 'dispute' | 'clarify';

export interface DisputeSensitivityRow {
  id: string;
  label: string;
  detail: string;
  peak_whp: number;
  avg_whp: number;
  delta_peak_whp: number;
  is_baseline?: boolean;
}

export interface StandardsComparisonRow {
  mode: CorrectionDisplayMode;
  label: string;
  factor: number;
  peak_whp: number;
  avg_whp: number;
  note: string;
}

export interface DisputeAuditData {
  rows: DisputeSensitivityRow[];
  standardsComparison: StandardsComparisonRow[];
  gearAgreement: {
    gearsUsed: number[];
    maxSpreadWhp: number;
    overlapBins: number;
    summary: string;
  };
  confidenceHalfWidthWhp: number;
  peakWtqLbFt: number;
  peakWtqRpm: number;
  midrangeAvgWtqLbFt: number;
  confidenceHalfWidthWtq: number;
  passedGatesCount: number;
  totalGatesCount: number;
  failedOrWarnGates: {
    id: string;
    name: string;
    status: 'WARN' | 'FAIL';
    detail: string;
  }[];
  adminCopyText: string;
}

function getCorrectionMultiplier(
  analysis: AnalysisResponse,
  mode: CorrectionDisplayMode
): number {
  const sae = analysis.compliance.sae_j1349_factor || 1.0;
  const std = analysis.compliance.std_factor ?? Number((sae * 1.026).toFixed(4));
  const din = analysis.compliance.din_70020_factor ?? Number((sae * 1.013).toFixed(4));
  if (mode === 'sae_j1349') return 1.0;
  if (mode === 'std') return std / sae;
  if (mode === 'din_70020') return din / sae;
  return 1.0 / sae;
}

export function computeDisputeSensitivityAudit(
  analysis: AnalysisResponse,
  params: SolveParams,
  weatherRecognition?: CircuitWeatherRecognition | null,
  unitSystem: UnitSystem = 'imperial'
): DisputeAuditData {
  const baseWeight = Math.round(analysis.compliance.scale_weight_lbs);
  const activeCda = analysis.effective_cda_ref_m2 ?? analysis.chassis.cda_ref_m2;
  const baseTire = getTireCompoundOption(analysis.tire_compound);
  const basePeak = analysis.compliance.peak_whp;
  const baseAvg = analysis.compliance.nasa_6pt_whp;

  const weightStepLbs = unitSystem === 'metric' ? Math.round(kgToLbs(25)) : 50;
  const stepLabel = unitSystem === 'metric' ? '25 kg' : '50 lbs';
  const lighterWeight = Math.max(SCALE_WEIGHT_MIN_LBS, baseWeight - weightStepLbs);
  const heavierWeight = Math.min(SCALE_WEIGHT_MAX_LBS, baseWeight + weightStepLbs);

  const simLighter = recomputeSessionWithParams(analysis, {
    ...params,
    scale_weight_lbs: lighterWeight,
  });
  const simHeavier = recomputeSessionWithParams(analysis, {
    ...params,
    scale_weight_lbs: heavierWeight,
  });
  const lowCda = Number((activeCda * 0.9).toFixed(3));
  const highCda = Number((activeCda * 1.1).toFixed(3));
  const simLowAero = recomputeSessionWithParams(analysis, {
    ...params,
    bound_cda_prior: true,
    cda_override_m2: lowCda,
    cda_bound_pct: 0.0,
  });
  const simHighAero = recomputeSessionWithParams(analysis, {
    ...params,
    bound_cda_prior: true,
    cda_override_m2: highCda,
    cda_bound_pct: 0.0,
  });
  const simStreetTire = recomputeSessionWithParams(analysis, {
    ...params,
    tire_compound: 'street',
  });
  const simSlickTire = recomputeSessionWithParams(analysis, {
    ...params,
    tire_compound: 'slick',
  });

  const rows: DisputeSensitivityRow[] = [
    {
      id: 'current',
      label: 'Current Verified Setup',
      detail: `${formatWeight(baseWeight, unitSystem)} • ${baseTire?.shortLabel || 'Selected Tire'}`,
      peak_whp: Number(basePeak.toFixed(1)),
      avg_whp: Number(baseAvg.toFixed(1)),
      delta_peak_whp: 0,
      is_baseline: true,
    },
    {
      id: 'weight_minus_50',
      label: `If Car Weighed ${stepLabel} Less`,
      detail: `${formatWeight(lighterWeight, unitSystem)} on scales`,
      peak_whp: Number(simLighter.compliance.peak_whp.toFixed(1)),
      avg_whp: Number(simLighter.compliance.nasa_6pt_whp.toFixed(1)),
      delta_peak_whp: Number((simLighter.compliance.peak_whp - basePeak).toFixed(1)),
    },
    {
      id: 'weight_plus_50',
      label: `If Car Weighed ${stepLabel} More`,
      detail: `${formatWeight(heavierWeight, unitSystem)} on scales`,
      peak_whp: Number(simHeavier.compliance.peak_whp.toFixed(1)),
      avg_whp: Number(simHeavier.compliance.nasa_6pt_whp.toFixed(1)),
      delta_peak_whp: Number((simHeavier.compliance.peak_whp - basePeak).toFixed(1)),
    },
    {
      id: 'aero_minus_10',
      label: '10% Cleaner Aero (Less Drag)',
      detail: `Drag area ${lowCda.toFixed(2)} m² (e.g., less wing/splitter drag)`,
      peak_whp: Number(simLowAero.compliance.peak_whp.toFixed(1)),
      avg_whp: Number(simLowAero.compliance.nasa_6pt_whp.toFixed(1)),
      delta_peak_whp: Number((simLowAero.compliance.peak_whp - basePeak).toFixed(1)),
    },
    {
      id: 'aero_plus_10',
      label: '10% More Aero Drag',
      detail: `Drag area ${highCda.toFixed(2)} m² (e.g., larger wing/splitter)`,
      peak_whp: Number(simHighAero.compliance.peak_whp.toFixed(1)),
      avg_whp: Number(simHighAero.compliance.nasa_6pt_whp.toFixed(1)),
      delta_peak_whp: Number((simHighAero.compliance.peak_whp - basePeak).toFixed(1)),
    },
    {
      id: 'tire_street',
      label: 'If Run on Street Tires (300TW+)',
      detail: 'Lower tire rolling drag than sticky track rubber',
      peak_whp: Number(simStreetTire.compliance.peak_whp.toFixed(1)),
      avg_whp: Number(simStreetTire.compliance.nasa_6pt_whp.toFixed(1)),
      delta_peak_whp: Number((simStreetTire.compliance.peak_whp - basePeak).toFixed(1)),
    },
    {
      id: 'tire_slick',
      label: 'If Run on Full Racing Slicks',
      detail: 'Highest tire rolling drag (Hoosier R7)',
      peak_whp: Number(simSlickTire.compliance.peak_whp.toFixed(1)),
      avg_whp: Number(simSlickTire.compliance.nasa_6pt_whp.toFixed(1)),
      delta_peak_whp: Number((simSlickTire.compliance.peak_whp - basePeak).toFixed(1)),
    },
  ];

  const saeFactor = analysis.compliance.sae_j1349_factor || 1.0;
  const stdFactor = analysis.compliance.std_factor ?? Number((saeFactor * 1.026).toFixed(4));
  const dinFactor = analysis.compliance.din_70020_factor ?? Number((saeFactor * 1.013).toFixed(4));

  const standardsComparison: StandardsComparisonRow[] = [
    {
      mode: 'sae_j1349',
      label: 'SAE J1349 (Industry Net Standard)',
      factor: saeFactor,
      peak_whp: Math.round(basePeak * getCorrectionMultiplier(analysis, 'sae_j1349')),
      avg_whp: Math.round(baseAvg * getCorrectionMultiplier(analysis, 'sae_j1349')),
      note: 'Standardized to 77°F & 29.23 inHg — industry-standard net atmospheric dyno correction',
    },
    {
      mode: 'uncorrected',
      label: 'Uncorrected (Raw Track-Day Air)',
      factor: 1.0,
      peak_whp: Math.round(basePeak * getCorrectionMultiplier(analysis, 'uncorrected')),
      avg_whp: Math.round(baseAvg * getCorrectionMultiplier(analysis, 'uncorrected')),
      note: `Actual power put to the pavement at ${analysis.compliance.ambient_temp_f.toFixed(0)}°F`,
    },
    {
      mode: 'std',
      label: 'STD (60°F Tuning Shop Standard)',
      factor: stdFactor,
      peak_whp: Math.round(basePeak * getCorrectionMultiplier(analysis, 'std')),
      avg_whp: Math.round(baseAvg * getCorrectionMultiplier(analysis, 'std')),
      note: 'Often printed on tuning-shop Dynojet sheets (~2.6% higher than SAE)',
    },
    {
      mode: 'din_70020',
      label: 'DIN 70020 (European Standard)',
      factor: dinFactor,
      peak_whp: Math.round(basePeak * getCorrectionMultiplier(analysis, 'din_70020')),
      avg_whp: Math.round(baseAvg * getCorrectionMultiplier(analysis, 'din_70020')),
      note: 'European 68°F reference (~1.3% higher than SAE)',
    },
  ];

  const gearsUsed = analysis.gear_clusters
    .filter((g) => g.gear >= 3 && g.sample_count >= 10)
    .map((g) => g.gear)
    .sort((a, b) => a - b);

  let overlapBins = 0;
  let maxSpreadWhp = 0;
  for (const b of analysis.dyno_bins) {
    const vals = [b.gear3_whp, b.gear4_whp, b.gear5_whp].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    if (vals.length >= 2) {
      overlapBins += 1;
      const spread = Math.max(...vals) - Math.min(...vals);
      if (spread > maxSpreadWhp) maxSpreadWhp = spread;
    }
  }
  maxSpreadWhp = Number(maxSpreadWhp.toFixed(1));

  const isGpsOnly = Boolean(analysis.gps_only_mode);
  const gearSummary = isGpsOnly
    ? `GPS-Only WHP Mode (${analysis.wot_samples.toLocaleString()} straightaway upper-envelope samples); aerodynamic drag locked to ${analysis.fitted_cda_m2.toFixed(3)} m² Cd·A prior.`
    : overlapBins > 0
    ? `Gears ${gearsUsed.map((g) => `${g}${g === 3 ? 'rd' : 'th'}`).join(', ')} agree within ${maxSpreadWhp.toFixed(1)} WHP across ${overlapBins} shared RPM zones — confirming the aero drag model matches real on-track speed.`
    : gearsUsed.length === 1
    ? `Pulls were recorded primarily in ${gearsUsed[0]}${gearsUsed[0] === 3 ? 'rd' : 'th'} gear across ${analysis.wot_samples.toLocaleString()} full-throttle samples.`
    : `Analyzed ${analysis.wot_samples.toLocaleString()} full-throttle samples across gears ${gearsUsed.join(', ')}.`;

  const peakBin =
    analysis.dyno_bins.reduce(
      (best, b) => (b.whp > best.whp ? b : best),
      analysis.dyno_bins[0] || {
        whp: basePeak,
        whp_ci_low: basePeak - 2,
        whp_ci_high: basePeak + 2,
      }
    );
  const confidenceHalfWidthWhp = Number(
    (Math.max(0.5, (peakBin.whp_ci_high - peakBin.whp_ci_low) / 2)).toFixed(1)
  );

  const tqSummary = computeTeamTorqueSummary(analysis, 255, 1.0);
  const peakWtqLbFt = Number(tqSummary.peakWtqLbFt.toFixed(1));
  const peakWtqRpm = tqSummary.peakWtqRpm;
  const midrangeAvgWtqLbFt = Number(tqSummary.midrangeAvgWtqLbFt.toFixed(1));
  const confidenceHalfWidthWtq = Number(Math.max(0.5, tqSummary.peakWtqCiHalf).toFixed(1));

  const passedGatesCount = analysis.anticheat_gates.filter((g) => g.status === 'PASS').length;
  const totalGatesCount = analysis.anticheat_gates.length;
  const failedOrWarnGates = analysis.anticheat_gates
    .filter((g): g is typeof g & { status: 'WARN' | 'FAIL' } => g.status !== 'PASS')
    .map((g) => ({
      id: g.gate_id,
      name: g.name,
      status: g.status,
      detail: g.detail,
    }));

  const weatherLine = weatherRecognition
    ? `${weatherRecognition.circuit_name} (${weatherRecognition.icao_station}) • ${analysis.compliance.ambient_temp_f.toFixed(0)}°F, ${analysis.compliance.baro_inhg.toFixed(2)} inHg, ${analysis.compliance.humidity_pct.toFixed(0)}% RH`
    : `${analysis.track_name} • ${analysis.compliance.ambient_temp_f.toFixed(0)}°F, ${analysis.compliance.baro_inhg.toFixed(2)} inHg, ${analysis.compliance.humidity_pct.toFixed(0)}% RH`;

  const adminCopyText = [
    `LAPDYNO MEASUREMENT & LOG INTEGRITY SUMMARY`,
    `Session: ${analysis.session_label} (${analysis.detected_platform})`,
    `Car & Setup: ${analysis.chassis.name} • ${baseWeight.toLocaleString()} lbs • ${baseTire?.shortLabel || 'Track Tire'}`,
    `Track & Weather: ${weatherLine}`,
    `--------------------------------------------------`,
    `SAE J1349 WHEEL POWER${isGpsOnly ? ' (GPS-ONLY MODE)' : ' & TORQUE'} (CF ${saeFactor.toFixed(3)}x):`,
    `• Peak Wheel HP: ${analysis.compliance.peak_whp.toFixed(1)} WHP @ ${analysis.compliance.peak_rpm} ${isGpsOnly ? 'mph' : 'RPM'} (±${confidenceHalfWidthWhp} HP repeatability)`,
    isGpsOnly
      ? `• Peak Wheel Torque: N/A (OBD-II/CAN Engine RPM required to compute Torque)`
      : `• Peak Wheel Torque: ${peakWtqLbFt.toFixed(1)} lb-ft @ ${peakWtqRpm} RPM (±${confidenceHalfWidthWtq} lb-ft repeatability)`,
    isGpsOnly
      ? `• Powerband Average: ${analysis.compliance.nasa_6pt_whp.toFixed(1)} Avg WHP (${Math.min(...analysis.compliance.nasa_6pt_rpms)}–${Math.max(...analysis.compliance.nasa_6pt_rpms)} mph)`
      : `• Powerband Averages: ${analysis.compliance.nasa_6pt_whp.toFixed(1)} Avg WHP (${Math.min(...analysis.compliance.nasa_6pt_rpms)}–${Math.max(...analysis.compliance.nasa_6pt_rpms)} RPM) | ${midrangeAvgWtqLbFt.toFixed(1)} Midrange Avg lb-ft`,
    `• Raw Uncorrected Track-Day Peak: ${standardsComparison[1].peak_whp} WHP | STD Shop Equivalent: ${standardsComparison[2].peak_whp} WHP`,
    `--------------------------------------------------`,
    `LOG INTEGRITY & SIGNAL VERIFICATION:`,
    `• Laps & Sample Size: ${analysis.flying_laps_count} full flying laps, ${analysis.wot_samples.toLocaleString()} full-throttle data points`,
    `• 6-Gate Integrity Audit: ${passedGatesCount}/${totalGatesCount} clear${failedOrWarnGates.length > 0 ? ` (${failedOrWarnGates.map((g) => `${g.name}: ${g.status}`).join('; ')})` : ''}`,
    `• Gear Consistency: ${gearSummary}`,
    `--------------------------------------------------`,
    `WHAT-IF SENSITIVITY CHECKS:`,
    ...rows
      .filter((r) => !r.is_baseline)
      .map(
        (r) =>
          `• ${r.label} (${r.detail}): ${r.peak_whp.toFixed(1)} Peak WHP (${r.delta_peak_whp >= 0 ? '+' : ''}${r.delta_peak_whp.toFixed(1)} HP) / ${r.avg_whp.toFixed(1)} Avg WHP`
      ),
  ].join('\n');

  return {
    rows,
    standardsComparison,
    gearAgreement: {
      gearsUsed,
      maxSpreadWhp,
      overlapBins,
      summary: gearSummary,
    },
    confidenceHalfWidthWhp,
    peakWtqLbFt,
    peakWtqRpm,
    midrangeAvgWtqLbFt,
    confidenceHalfWidthWtq,
    passedGatesCount,
    totalGatesCount,
    failedOrWarnGates,
    adminCopyText,
  };
}

export function buildPresetExplanation(
  preset: AiModePresetId,
  analysis: AnalysisResponse,
  params: SolveParams,
  weatherRecognition?: CircuitWeatherRecognition | null,
  unitSystem: UnitSystem = 'imperial'
): string {
  const audit = computeDisputeSensitivityAudit(analysis, params, weatherRecognition, unitSystem);
  const tireOpt = getTireCompoundOption(analysis.tire_compound);
  const weightLbs = Math.round(analysis.compliance.scale_weight_lbs);
  const rpmMin = Math.min(...analysis.compliance.nasa_6pt_rpms);
  const rpmMax = Math.max(...analysis.compliance.nasa_6pt_rpms);
  const saeCf = analysis.compliance.sae_j1349_factor;
  const tempLabel = formatTempFromF(analysis.compliance.ambient_temp_f, unitSystem, 0);
  const weatherDesc =
    saeCf < 0.995
      ? `cool, dense air (${tempLabel}), so SAE J1349 scaled raw track power (${audit.standardsComparison[1].peak_whp} WHP) down to **${analysis.compliance.peak_whp.toFixed(1)} WHP** for a standard-day comparison`
      : saeCf > 1.005
      ? `warm or thin air (${tempLabel}), so SAE J1349 scaled raw track power (${audit.standardsComparison[1].peak_whp} WHP) up to **${analysis.compliance.peak_whp.toFixed(1)} WHP** for a standard-day comparison`
      : `near-standard air (${tempLabel}), so SAE J1349 (**${analysis.compliance.peak_whp.toFixed(1)} WHP**) and raw track power (${audit.standardsComparison[1].peak_whp} WHP) are nearly identical`;

  const isGpsOnly = Boolean(analysis.gps_only_mode);
  const xUnit = isGpsOnly ? (unitSystem === 'metric' ? 'km/h' : 'mph') : 'RPM';
  const peakTqText = formatTorque(audit.peakWtqLbFt, unitSystem);
  const avgTqText = formatTorque(audit.midrangeAvgWtqLbFt, unitSystem);
  const ciTqText = formatTorque(audit.confidenceHalfWidthWtq, unitSystem);
  const weightText = formatWeight(weightLbs, unitSystem);

  if (preset === 'summary') {
    return [
      `### Plain-English Session Summary`,
      isGpsOnly
        ? `- **Headline Output (GPS-Only WHP Mode):** **${analysis.compliance.peak_whp.toFixed(1)} Peak WHP** (@ ${formatSpeedFromMph(analysis.compliance.peak_rpm, unitSystem, 0)}) with **${analysis.compliance.nasa_6pt_whp.toFixed(1)} Powerband Avg WHP**. Pair an OBD-II adapter or OEM CAN Wi-Fi to unlock Wheel Torque & RPM curves.`
        : `- **Headline Output:** **${analysis.compliance.peak_whp.toFixed(1)} Peak WHP** (@ ${analysis.compliance.peak_rpm.toLocaleString()} RPM) and **${peakTqText} Peak Wheel Torque** (@ ${audit.peakWtqRpm.toLocaleString()} RPM), with **${analysis.compliance.nasa_6pt_whp.toFixed(1)} Powerband Avg WHP** (${rpmMin.toLocaleString()}–${rpmMax.toLocaleString()} RPM) and **${avgTqText} Midrange Avg Torque**.`,
      `- **Sample Size & Repeatability:** Measured across **${analysis.flying_laps_count} full flying laps** and **${analysis.wot_samples.toLocaleString()} full-throttle data points** at **${analysis.track_name}**, giving a tight repeatability margin of **±${audit.confidenceHalfWidthWhp} HP**${isGpsOnly ? '' : ` and **±${ciTqText}**`}.`,
      `- **Setup Used:** **${analysis.chassis.name}** at **${weightText}** (car + driver${analysis.use_dynamic_fuel_mass ? ', with automatic lap-by-lap fuel burn adjustment' : ''}) on **${tireOpt?.shortLabel || 'track tires'}**.`,
      `- **Weather Adjustment:** Run in ${weatherDesc}.`,
      `- **Log Integrity:** **${audit.passedGatesCount} of ${audit.totalGatesCount} automated verification gates passed**${audit.failedOrWarnGates.length > 0 ? ` — review note on: ${audit.failedOrWarnGates.map((g) => g.name).join(', ')}` : ' with verified GPS loop lock, full throttle, and multi-lap consistency'}.`,
    ].join('\n');
  }

  if (preset === 'dispute') {
    const wtMinus = audit.rows.find((r) => r.id === 'weight_minus_50')!;
    const wtPlus = audit.rows.find((r) => r.id === 'weight_plus_50')!;
    const aeroMinus = audit.rows.find((r) => r.id === 'aero_minus_10')!;
    const aeroPlus = audit.rows.find((r) => r.id === 'aero_plus_10')!;
    const stepStr = unitSystem === 'metric' ? '25 kg' : '50 lbs';

    return [
      `### Measurement Accuracy & Sensitivity Review`,
      `When comparing **${analysis.compliance.peak_whp.toFixed(1)} Peak WHP${isGpsOnly ? ' (GPS-Only Mode)' : ` / ${peakTqText} Peak Torque`}** against a roller dyno or another session, here are the four primary variables tested directly against this file:`,
      `1. **Shop Dyno Standard ("STD" vs "SAE J1349"):** Many tuning shops print **STD** numbers, which read **${audit.standardsComparison[2].peak_whp} WHP** on this exact run (vs **${analysis.compliance.peak_whp.toFixed(1)} WHP** in **SAE J1349**, or **${audit.standardsComparison[1].peak_whp} WHP** raw uncorrected on track).`,
      `2. **Test Weight Sensitivity (±${stepStr}):** Every ${stepStr} of car + driver weight changes this car's reading by about **${Math.abs(wtPlus.delta_peak_whp).toFixed(1)} HP** (${wtMinus.peak_whp.toFixed(1)} WHP at ${wtMinus.detail.replace(' on scales', '')} vs ${wtPlus.peak_whp.toFixed(1)} WHP at ${wtPlus.detail.replace(' on scales', '')}). Confirming post-session scale weight locks in exact force-balance accuracy.`,
      `3. **Aero Drag Sensitivity (±10%):** A 10% swing in aerodynamic drag shifts Peak WHP between **${aeroMinus.peak_whp.toFixed(1)} WHP** and **${aeroPlus.peak_whp.toFixed(1)} WHP**. ${audit.gearAgreement.summary}`,
      `4. **Hills, Wind & Sample Count:** Track slopes are mapped from multi-lap GPS elevation so downhill straights cannot inflate WHP, and **${analysis.wot_samples.toLocaleString()} full-throttle points** keep lap-to-lap noise within **±${audit.confidenceHalfWidthWhp} HP**.`,
    ].join('\n');
  }

  return [
    `### What Each Reading Means`,
    `- **Peak Wheel HP (${analysis.compliance.peak_whp.toFixed(1)} WHP @ ${analysis.compliance.peak_rpm.toLocaleString()} ${xUnit}):** The maximum horsepower delivered to the driven tires during full-throttle straightaway acceleration.`,
    isGpsOnly
      ? `- **Peak Wheel Torque (OBD-II RPM Required):** Wheel Torque requires engine speed. Connect an OBD-II dongle or OEM CAN Wi-Fi on your next session to unlock Torque & RPM curves.`
      : `- **Peak Wheel Torque (${peakTqText} @ ${audit.peakWtqRpm.toLocaleString()} RPM):** The peak rotational twisting force at the driven wheels (${torqueUnitLabel(unitSystem)}).`,
    isGpsOnly
      ? `- **Powerband Average (${analysis.compliance.nasa_6pt_whp.toFixed(1)} WHP):** Usable average wheel power across the straightaway pull range rather than a single speed spike.`
      : `- **Powerband Averages (${analysis.compliance.nasa_6pt_whp.toFixed(1)} WHP / ${avgTqText}):** Usable average wheel power and torque across the **${rpmMin.toLocaleString()}–${rpmMax.toLocaleString()} RPM** pull range rather than a single-RPM spike.`,
    `- **Repeatability Margin (±${audit.confidenceHalfWidthWhp} HP${isGpsOnly ? '' : ` / ±${ciTqText}`}):** How tightly the car's acceleration agreed across all **${analysis.flying_laps_count} flying laps**.`,
    `- **SAE J1349 (${saeCf.toFixed(3)}x):** The industry-standard atmospheric correction adjusting for air temperature, barometric pressure, and humidity so cold morning and hot afternoon runs compare apples-to-apples.`,
  ].join('\n');
}

function buildSystemInstructionForSession(
  analysis: AnalysisResponse,
  params: SolveParams,
  audit: DisputeAuditData,
  weatherRecognition?: CircuitWeatherRecognition | null,
  correctionMode: CorrectionDisplayMode = 'sae_j1349',
  customWeightNote?: string
): string {
  const tireOpt = getTireCompoundOption(analysis.tire_compound);
  const flyingLaps = analysis.laps.filter((l) => l.is_flying);
  const sessionFacts = {
    session_file: analysis.session_label,
    logger_platform: analysis.detected_platform,
    track: analysis.track_name,
    car_profile: analysis.chassis.name,
    scale_weight_lbs: Math.round(analysis.compliance.scale_weight_lbs),
    dynamic_fuel_burn_compensation: analysis.use_dynamic_fuel_mass,
    tire_selected: tireOpt?.label || analysis.tire_compound,
    active_chart_display_standard: correctionMode,
    official_sae_j1349: {
      peak_whp: Number(analysis.compliance.peak_whp.toFixed(1)),
      peak_whp_rounded: analysis.compliance.peak_whp_rounded,
      peak_rpm: analysis.compliance.peak_rpm,
      peak_wheel_torque_lbft: audit.peakWtqLbFt,
      peak_wheel_torque_rpm: audit.peakWtqRpm,
      powerband_avg_whp: Number(analysis.compliance.nasa_6pt_whp.toFixed(1)),
      powerband_avg_whp_rounded: analysis.compliance.nasa_6pt_whp_rounded,
      midrange_avg_torque_lbft: audit.midrangeAvgWtqLbFt,
      powerband_rpms: analysis.compliance.nasa_6pt_rpms,
      repeatability_margin_hp: audit.confidenceHalfWidthWhp,
      repeatability_margin_lbft: audit.confidenceHalfWidthWtq,
      sae_factor: analysis.compliance.sae_j1349_factor,
    },
    standards_comparison: audit.standardsComparison,
    weather: {
      station: weatherRecognition?.icao_station || 'Manual / Track Default',
      source: weatherRecognition?.source_badge || 'Manual',
      temp_f: analysis.compliance.ambient_temp_f,
      station_baro_inhg: analysis.compliance.baro_inhg,
      humidity_pct: analysis.compliance.humidity_pct,
      wind_mph: analysis.wind_applied_mph ?? weatherRecognition?.wind_mph ?? 0,
      wind_cardinal: analysis.wind_applied_cardinal ?? weatherRecognition?.wind_cardinal ?? null,
    },
    laps_summary: {
      total_laps: analysis.total_laps,
      flying_laps: analysis.flying_laps_count,
      full_throttle_samples: analysis.wot_samples,
      fastest_lap: `${analysis.golden_lap_time_formatted} (Lap ${analysis.golden_lap_number})`,
      top_speed_mph:
        flyingLaps.length > 0
          ? Number(Math.max(...flyingLaps.map((l) => l.top_speed_mph)).toFixed(1))
          : null,
      per_lap: flyingLaps.slice(0, 12).map((l) => ({
        lap: l.lap_number,
        time: l.lap_time_formatted,
        top_mph: l.top_speed_mph,
        full_throttle_pts: l.wot_sample_count,
        est_weight_lbs: l.estimated_mass_lbs,
      })),
    },
    gear_agreement: audit.gearAgreement,
    dyno_curve_bins: analysis.dyno_bins.map((b) => ({
      rpm: b.rpm,
      sae_whp: Number(b.whp.toFixed(1)),
      sae_wtq_lbft: Number((b.wtq_lbft ?? hpToTorqueLbFt(b.whp, b.rpm)).toFixed(1)),
      samples: b.sample_count,
      gear3_whp: b.gear3_whp,
      gear4_whp: b.gear4_whp,
      gear5_whp: b.gear5_whp,
    })),
    data_quality_checks: analysis.anticheat_gates.map((g) => ({
      name: g.name,
      status: g.status,
      measured: g.metric_value,
      detail: g.detail,
    })),
    dispute_what_if_sensitivity: audit.rows,
    current_params_note: params.vision_override_label || 'Standard vehicle aero profile',
    custom_counterfactual: customWeightNote || null,
  };

  return `You are LapDyno's AI Analyst helping drivers, race engineers, and event administrators understand virtual chassis dyno WHP and Wheel Torque (lb-ft) readings and verify telemetry log integrity.
Write in clear, friendly, plain English with zero unnecessary physics jargon (avoid terms like "OLS", "W/kg", "Crr", or "Cd·A" unless the user specifically asks for equations — say "aero drag", "tire rolling drag", "full-throttle data points", and "weather correction" instead). Do not invent sanctioning-body class rules.
Keep answers concise (2–5 short bullet points or 2 short paragraphs), cite exact numbers from THIS session JSON, and never invent measurements not in the JSON. For follow-up questions in a multi-turn conversation, answer the new question directly without repeating full session overviews already covered.

SESSION TELEMETRY & SENSITIVITY JSON:
${JSON.stringify(sessionFacts)}`;
}

function extractCustomWeightFromQuestion(question: string, currentWeightLbs: number): number | null {
  const kgMatch = question.match(/\b([5-9][0-9]{2}|[1-2][0-9]{3})\s*(?:kgs?|kilograms?)\b/i);
  if (kgMatch) {
    const lbs = Math.round(kgToLbs(Number(kgMatch[1])));
    if (lbs >= SCALE_WEIGHT_MIN_LBS && lbs <= SCALE_WEIGHT_MAX_LBS) return lbs;
  }
  const explicitMatch = question.match(/\b([1-5][0-9]{3})\s*(?:lbs?|pounds?)\b/i);
  if (explicitMatch) {
    const val = Number(explicitMatch[1]);
    if (val >= SCALE_WEIGHT_MIN_LBS && val <= SCALE_WEIGHT_MAX_LBS) return val;
  }
  if (/\b(?:weigh(?:ed|s)?|weight|at|if)\b/i.test(question) && !/\brpm\b/i.test(question)) {
    const bareMatch = question.match(/\b(2[0-9]{3}|3[0-9]{3}|4[0-5][0-9]{2})\b/);
    if (bareMatch) {
      const val = Number(bareMatch[1]);
      if (
        val >= SCALE_WEIGHT_MIN_LBS &&
        val <= SCALE_WEIGHT_MAX_LBS &&
        Math.abs(val - currentWeightLbs) >= 5
      ) {
        return val;
      }
    }
  }
  return null;
}

function answerLocallyWithPhysics(
  question: string,
  analysis: AnalysisResponse,
  params: SolveParams,
  audit: DisputeAuditData,
  weatherRecognition?: CircuitWeatherRecognition | null,
  unitSystem: UnitSystem = 'imperial'
): string {
  const q = question.trim().toLowerCase();
  const baseWeight = Math.round(analysis.compliance.scale_weight_lbs);
  const customWeight = extractCustomWeightFromQuestion(question, baseWeight);

  if (customWeight !== null) {
    const sim = recomputeSessionWithParams(analysis, {
      ...params,
      scale_weight_lbs: customWeight,
    });
    const diffWeight = customWeight - baseWeight;
    const diffPeak = sim.compliance.peak_whp - analysis.compliance.peak_whp;
    const diffAvg = sim.compliance.nasa_6pt_whp - analysis.compliance.nasa_6pt_whp;
    const customLabel = formatWeight(customWeight, unitSystem);
    const baseLabel = formatWeight(baseWeight, unitSystem);
    const stepNote = unitSystem === 'metric' ? '25 kg' : '50 lbs';
    return [
      `### What-If Weight Calculation: **${customLabel}**`,
      `Running this exact telemetry file at **${customLabel}** (vs entered ${baseLabel}):`,
      `- **New Peak WHP (SAE J1349):** **${sim.compliance.peak_whp.toFixed(1)} WHP** (${diffPeak >= 0 ? '+' : ''}${diffPeak.toFixed(1)} HP vs current ${analysis.compliance.peak_whp.toFixed(1)} WHP)`,
      `- **New Powerband Average WHP:** **${sim.compliance.nasa_6pt_whp.toFixed(1)} WHP** (${diffAvg >= 0 ? '+' : ''}${diffAvg.toFixed(1)} HP vs current ${analysis.compliance.nasa_6pt_whp.toFixed(1)} WHP)`,
      `- **Why:** Moving a ${diffWeight > 0 ? 'heavier' : 'lighter'} car at the exact same GPS acceleration requires proportionally ${diffWeight > 0 ? 'more' : 'less'} wheel power (roughly **${Math.abs(audit.rows[2].delta_peak_whp).toFixed(1)} HP per ${stepNote}** on this car).`,
    ].join('\n');
  }

  if (/(dynojet|mustang|roller|chassis dyno|shop dyno|higher than|lower than|real dyno)/.test(q)) {
    return [
      `### Comparing LapDyno vs. a Shop Roller Dyno`,
      `If this **${analysis.compliance.peak_whp_rounded} Peak WHP (SAE J1349)** reading differs from a shop dyno sheet, check these three items first:`,
      `- **SAE vs. STD Correction:** Many shops print **STD** numbers, which read **${audit.standardsComparison[2].peak_whp} WHP** on this exact session (~2.6% higher than official **SAE J1349** at **${analysis.compliance.peak_whp_rounded} WHP**). Mustang dynos often read 8–12% lower than Dynojet SAE unless calibrated to Dynojet mode.`,
      `- **Real Airflow & Tire Load:** On track, the engine gets real triple-digit ram-air cooling while the tires work under real load; LapDyno accounts for tire rolling drag (**${getTireCompoundOption(analysis.tire_compound)?.shortLabel || 'selected tire'}**) and aerodynamic drag automatically.`,
      `- **Entered Scale Weight (${baseWeight.toLocaleString()} lbs):** Every 50 lbs of difference between assumed weight and actual car + driver weight shifts the number by **±${Math.abs(audit.rows[2].delta_peak_whp).toFixed(1)} HP**.`,
    ].join('\n');
  }

  if (/(sae|std|din|uncorr|weather|temp|baro|humid|air|altitude|wind|metar)/.test(q)) {
    const windVal = analysis.wind_applied_mph ?? weatherRecognition?.wind_mph ?? 0;
    const windCard = analysis.wind_applied_cardinal ?? weatherRecognition?.wind_cardinal ?? '';
    return [
      `### Weather, Wind & Correction Standards on This Run`,
      `- **Recorded Conditions:** **${analysis.compliance.ambient_temp_f.toFixed(0)}°F**, **${analysis.compliance.baro_inhg.toFixed(2)} inHg** station pressure, **${analysis.compliance.humidity_pct.toFixed(0)}%** humidity${weatherRecognition ? ` from nearby airport station **${weatherRecognition.icao_station}**` : ''}.`,
      `- **Raw vs. Corrected HP:** On track that day, the engine actually put **${audit.standardsComparison[1].peak_whp} Uncorrected WHP** to the ground. **SAE J1349 (${analysis.compliance.sae_j1349_factor.toFixed(3)}x)** standardizes that to **${analysis.compliance.peak_whp_rounded} WHP** at 77°F / 29.23 inHg so every event is judged fairly. (**STD** would read **${audit.standardsComparison[2].peak_whp} WHP**; **DIN** would read **${audit.standardsComparison[3].peak_whp} WHP**.)`,
      `- **Wind Handling:** ${windVal > 0 ? `A **${windVal.toFixed(0)} mph ${windCard}** wind vector was factored against the car's GPS compass heading on every straightaway.` : `Closed-circuit laps run in opposing compass directions naturally average out light breeze effects across the ${analysis.flying_laps_count} flying laps.`}`,
    ].join('\n');
  }

  if (/(gear|3rd|4th|5th|shift|transmission|ratio)/.test(q)) {
    const gearLines = analysis.gear_clusters
      .filter((g) => g.gear >= 3)
      .map(
        (g) =>
          `**${g.gear}${g.gear === 3 ? 'rd' : 'th'} gear** (${g.sample_count.toLocaleString()} samples, drivetrain inertia factor ${g.inertia_gamma.toFixed(3)})`
      );
    return [
      `### Gear Usage & Multi-Gear Consistency`,
      `- **Detected Pull Gears:** ${gearLines.join(', ') || 'Primary pull gear auto-detected from RPM vs GPS speed'}.`,
      `- **Agreement Across Gears:** ${audit.gearAgreement.summary}`,
      `- **Why 4th-Only vs 4th+5th Matters:** Lower gears accelerate faster (more engine/wheel spin-up inertia), while 5th gear spends more time at high speed fighting wind drag. LapDyno compensates for each gear's rotational inertia and aero drag so staying in 4th vs shifting to 5th produces consistent WHP.`,
    ].join('\n');
  }

  if (/(aero|drag|wing|splitter|canard|window|photo|cda)/.test(q)) {
    const aeroLow = audit.rows.find((r) => r.id === 'aero_minus_10')!;
    const aeroHigh = audit.rows.find((r) => r.id === 'aero_plus_10')!;
    return [
      `### How Aero & Bodywork Affect This Reading`,
      `- **Active Aero Setting:** **${analysis.chassis.name}**${analysis.vision_override_active && analysis.vision_override_label ? ` with ${analysis.vision_override_label.includes('Stock Spec') ? 'Stock Aero Spec Lookup' : 'Car Photo Aero Check'} applied (${analysis.vision_override_label})` : ' (standard class aero profile)'}.`,
      `- **±10% Aero Sensitivity:** If the car actually had **10% less drag**, Peak WHP would be **${aeroLow.peak_whp.toFixed(1)} WHP** (${aeroLow.delta_peak_whp.toFixed(1)} HP). If it had **10% more drag** (e.g., big wing or extended splitter), Peak WHP would be **${aeroHigh.peak_whp.toFixed(1)} WHP** (+${aeroHigh.delta_peak_whp.toFixed(1)} HP).`,
      `- **Tip for Disputes:** You can upload 1–4 photos of the car in the **Car Photo Aero Check** step before running to lock the drag setting to the car's visible bodywork.`,
    ].join('\n');
  }

  if (/(weight|heavy|light|scale|lbs|pounds|fuel|driver)/.test(q)) {
    const wtLow = audit.rows.find((r) => r.id === 'weight_minus_50')!;
    const wtHigh = audit.rows.find((r) => r.id === 'weight_plus_50')!;
    const flyingLaps = analysis.laps.filter((l) => l.is_flying);
    const startMass = flyingLaps[0]?.estimated_mass_lbs ?? baseWeight;
    const endMass = flyingLaps[flyingLaps.length - 1]?.estimated_mass_lbs ?? baseWeight;
    return [
      `### Weight & Fuel Burn Impact`,
      `- **Entered Scale Weight:** **${baseWeight.toLocaleString()} lbs** (car + driver).`,
      `- **Sensitivity:** **-50 lbs** (${wtLow.detail}) gives **${wtLow.peak_whp.toFixed(1)} Peak WHP** (${wtLow.delta_peak_whp.toFixed(1)} HP), while **+50 lbs** (${wtHigh.detail}) gives **${wtHigh.peak_whp.toFixed(1)} Peak WHP** (+${wtHigh.delta_peak_whp.toFixed(1)} HP).`,
      `- **Automatic Fuel Burn Adjustment:** ${analysis.use_dynamic_fuel_mass ? `Enabled — lap weight was tracked from **${startMass.toFixed(0)} lbs** on early laps to **${endMass.toFixed(0)} lbs** at session end so burning fuel does not skew early vs late laps.` : 'Disabled — a fixed weight was used for all laps.'}`,
      `- *Ask "What if weight was 3000 lbs?" to calculate any exact scale weight.*`,
    ].join('\n');
  }

  if (/(hill|slope|grade|downhill|uphill|elevation|altitude|track map)/.test(q)) {
    return [
      `### How Track Hills & Elevation Are Handled`,
      `- **Track Elevation Profile:** Across **${analysis.track_name}**, elevation varies by **${(analysis.elevation_delta_m * 3.28084).toFixed(0)} ft** (max climb **+${analysis.max_climb_pct.toFixed(1)}%**, max drop **${analysis.max_drop_pct.toFixed(1)}%**).`,
      `- **Downhill Pulls Don't Inflate HP:** LapDyno builds a high-resolution slope map every 16 feet around the lap from all GPS passes and subtracts gravity assistance on downhill straights (and adds gravity load on uphill climbs) at every single data point.`,
    ].join('\n');
  }

  if (/(lap|time|fastest|consistency|sample|throttle|wot)/.test(q)) {
    const flying = analysis.laps.filter((l) => l.is_flying);
    const topLapList = flying
      .slice(0, 6)
      .map((l) => `Lap ${l.lap_number}: **${l.lap_time_formatted}** (${l.top_speed_mph.toFixed(1)} mph, ${l.wot_sample_count} full-throttle pts)`)
      .join(' • ');
    return [
      `### Lap Breakdown & Full-Throttle Coverage`,
      `- **Laps Analyzed:** **${analysis.flying_laps_count} flying laps** out of ${analysis.total_laps} total laps, capturing **${analysis.wot_samples.toLocaleString()} full-throttle samples** at ${analysis.sample_rate_hz.toFixed(0)} Hz.`,
      `- **Fastest Lap:** **Lap ${analysis.golden_lap_number}** at **${analysis.golden_lap_time_formatted}**.`,
      `- **Sample Flying Laps:** ${topLapList || 'No flying laps listed'}.`,
    ].join('\n');
  }

  if (/(flag|warn|gate|tamper|cheat|sandbag|verify|check|integrity)/.test(q)) {
    return [
      `### Automated Data Quality & Integrity Checks (${audit.passedGatesCount}/${audit.totalGatesCount} Clear)`,
      ...analysis.anticheat_gates.map(
        (g) =>
          `- **${g.name} (${g.status}):** ${g.metric_value} — ${g.detail}`
      ),
    ].join('\n');
  }

  if (/(rpm|curve|torque|peak|average|6-point|6pt|powerband)/.test(q)) {
    const topBins = [...analysis.dyno_bins]
      .sort((a, b) => a.rpm - b.rpm)
      .map(
        (b) =>
          `${b.rpm} RPM: **${b.whp.toFixed(1)} WHP / ${(b.wtq_lbft ?? hpToTorqueLbFt(b.whp, b.rpm)).toFixed(1)} lb-ft**`
      )
      .join(' | ');
    return [
      `### RPM Curve, Peak WHP & Wheel Torque`,
      `- **Peak Wheel HP:** **${analysis.compliance.peak_whp.toFixed(1)} WHP** at **${analysis.compliance.peak_rpm.toLocaleString()} RPM** (±${audit.confidenceHalfWidthWhp} HP).`,
      `- **Peak Wheel Torque:** **${audit.peakWtqLbFt.toFixed(1)} lb-ft** at **${audit.peakWtqRpm.toLocaleString()} RPM** (±${audit.confidenceHalfWidthWtq} lb-ft).`,
      `- **Powerband Averages:** **${analysis.compliance.nasa_6pt_whp.toFixed(1)} Avg WHP** across ${analysis.compliance.nasa_6pt_rpms.map((r) => r.toLocaleString()).join(', ')} RPM • **${audit.midrangeAvgWtqLbFt.toFixed(1)} lb-ft Midrange Avg Torque**.`,
      `- **Measured RPM Bins:** ${topBins}`,
    ].join('\n');
  }

  return [
    `### Answer From Session Data (**${analysis.session_label}**)`,
    `- **Verified Output (SAE J1349):** **${analysis.compliance.peak_whp.toFixed(1)} Peak WHP** @ ${analysis.compliance.peak_rpm.toLocaleString()} RPM (±${audit.confidenceHalfWidthWhp} HP) and **${audit.peakWtqLbFt.toFixed(1)} lb-ft Peak Wheel Torque** @ ${audit.peakWtqRpm.toLocaleString()} RPM (±${audit.confidenceHalfWidthWtq} lb-ft).`,
    `- **Powerband Averages:** **${analysis.compliance.nasa_6pt_whp.toFixed(1)} Avg WHP** • **${audit.midrangeAvgWtqLbFt.toFixed(1)} lb-ft Midrange Avg Torque**.`,
    `- **Sensitivity Checkpoints:** Raw uncorrected power was **${audit.standardsComparison[1].peak_whp} WHP** (tuning-shop **STD** equivalent: **${audit.standardsComparison[2].peak_whp} WHP**). A ±50 lb weight change shifts output by **±${Math.abs(audit.rows[2].delta_peak_whp).toFixed(1)} HP**, and a ±10% aero drag change shifts output by **${audit.rows[3].delta_peak_whp.toFixed(1)} to +${audit.rows[4].delta_peak_whp.toFixed(1)} HP**.`,
    `- **Log Integrity:** **${audit.passedGatesCount}/${audit.totalGatesCount}** verification gates clear across **${analysis.flying_laps_count} flying laps** (${analysis.wot_samples.toLocaleString()} full-throttle points). ${audit.gearAgreement.summary}`,
    `- *Try asking about a specific weight (e.g., "What if the car weighed ${(baseWeight + 75).toLocaleString()} lbs?"), shop dyno differences, weather correction, aero drag, or gear agreement.*`,
  ].join('\n');
}

export type AiPresetTopic = 'summary' | 'clarify' | 'dispute';

export async function generateAiPresetExplanation(
  mode: AiPresetTopic,
  analysis: AnalysisResponse,
  params: SolveParams,
  weatherRecognition: CircuitWeatherRecognition | null,
  correctionMode: CorrectionDisplayMode,
  providerConfig: FrontierProviderConfig,
  unitSystem: UnitSystem = 'imperial'
): Promise<{ markdown: string; engineBadge: string }> {
  const audit = computeDisputeSensitivityAudit(analysis, params, weatherRecognition, unitSystem);
  const unitHint =
    unitSystem === 'metric'
      ? 'Present weights in kg, torque in N·m (1 lb-ft = 1.3558 N·m), speed in km/h, and temperature in °C.'
      : 'Present weights in lbs, torque in lb-ft, speed in mph, and temperature in °F.';
  const sys = buildSystemInstructionForSession(
    analysis,
    params,
    audit,
    weatherRecognition,
    correctionMode,
    unitHint
  );

  const stepStr = unitSystem === 'metric' ? '±25 kg' : '±50 lb';
  const tqUnit = torqueUnitLabel(unitSystem);
  const promptsByTopic: Record<AiPresetTopic, string> = {
    summary: `Write a clear, plain-English 4–5 bullet executive summary of this dyno run. Cover Peak WHP, Peak Wheel Torque (${tqUnit}), Powerband/Midrange Averages, track weather & wind correction, setup inputs used, and 6-gate log verification status without dense physics jargon. ${unitHint}`,
    clarify: `Explain each main reading on this screen in plain, approachable English (Peak WHP, Peak Wheel Torque in ${tqUnit}, Powerband Averages, Repeatability ±margin, and why SAE J1349 is used instead of STD or Uncorrected). Use the exact numbers from this session. ${unitHint}`,
    dispute: `Write a concise, objective Measurement Accuracy & Sensitivity Review brief evaluating this WHP and Wheel Torque reading. Highlight (1) why shop dynos often read differently (STD vs SAE J1349 vs Uncorrected), (2) how much a ${stepStr} weight difference or ±10% aero drag difference shifts WHP using the exact sensitivity numbers, and (3) gear-to-gear consistency and 6-gate telemetry integrity. ${unitHint}`,
  };

  const cloudResult = await generateRuntimeChatMarkdown(
    promptsByTopic[mode],
    sys,
    [],
    providerConfig
  );

  if (cloudResult?.text) {
    return {
      markdown: cloudResult.text,
      engineBadge: cloudResult.engineBadge,
    };
  }

  return {
    markdown: buildPresetExplanation(mode, analysis, params, weatherRecognition, unitSystem),
    engineBadge: 'Built-In Telemetry AI Analyst',
  };
}

export async function askTelemetryAiQuestion(
  question: string,
  analysis: AnalysisResponse,
  params: SolveParams,
  weatherRecognition: CircuitWeatherRecognition | null,
  correctionMode: CorrectionDisplayMode,
  history: RuntimeChatTurn[],
  providerConfig: FrontierProviderConfig,
  unitSystem: UnitSystem = 'imperial'
): Promise<{ answerMarkdown: string; engineBadge: string }> {
  const audit = computeDisputeSensitivityAudit(analysis, params, weatherRecognition, unitSystem);
  const baseWeight = Math.round(analysis.compliance.scale_weight_lbs);
  const customWeight = extractCustomWeightFromQuestion(question, baseWeight);

  let customWeightNote: string | undefined;
  if (customWeight !== null) {
    const sim = recomputeSessionWithParams(analysis, {
      ...params,
      scale_weight_lbs: customWeight,
    });
    customWeightNote = `At ${formatWeight(customWeight, unitSystem)} (${customWeight} lbs), SAE J1349 Peak WHP = ${sim.compliance.peak_whp.toFixed(1)} WHP and Powerband Avg WHP = ${sim.compliance.nasa_6pt_whp.toFixed(1)} WHP. Present weights in ${unitSystem === 'metric' ? 'kg' : 'lbs'}.`;
  }

  const sys = buildSystemInstructionForSession(
    analysis,
    params,
    audit,
    weatherRecognition,
    correctionMode,
    customWeightNote
  );

  const cloudResult = await generateRuntimeChatMarkdown(
    question,
    sys,
    history,
    providerConfig
  );

  if (cloudResult?.text) {
    return {
      answerMarkdown: cloudResult.text,
      engineBadge: cloudResult.engineBadge,
    };
  }

  return {
    answerMarkdown: answerLocallyWithPhysics(
      question,
      analysis,
      params,
      audit,
      weatherRecognition,
      unitSystem
    ),
    engineBadge: 'Built-In Telemetry AI Analyst',
  };
}
