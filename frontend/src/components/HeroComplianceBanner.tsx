import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  CORRECTION_MODES_ORDER,
  getCorrectionModeMeta,
  getCorrectionScale,
  isSaeCfOutOfBounds,
  resolveCorrectionFactor,
} from '../exportDynoCsv';
import { formatPullDurationPlain } from '../localGarageStore';
import { useAppPreferences } from '../preferencesContext';
import { computeTeamTorqueSummary, hpToTorqueLbFt } from '../torquePhysics';
import type {
  AnalysisResponse,
  CircuitWeatherRecognition,
  CorrectionDisplayMode,
  FilingMode,
  NasaClassRule,
  PinnedBaselineRun,
  SolveParams,
} from '../types';
import {
  convertSpeedFromMph,
  convertTorque,
  formatBaroFromInhg,
  formatSpeedFromMph,
  formatTempFromF,
  formatWeight,
  formatWeightToPowerRatio,
  speedUnitLabel,
  torqueUnitLabel,
  type TechRuleMode,
} from '../unitSystem';

interface HeroComplianceBannerProps {
  data: AnalysisResponse;
  teamTorqueMode: boolean;
  acceptedWhpLimit: number;
  correctionMode: CorrectionDisplayMode;
  onChangeCorrectionMode: (mode: CorrectionDisplayMode) => void;
  pinnedBaseline?: PinnedBaselineRun | null;
  weatherRecognition?: CircuitWeatherRecognition | null;
  onJumpToIntegrityTab?: () => void;
  // Tech / Class Inspection Rule Controls
  nasaClasses?: NasaClassRule[];
  params?: SolveParams;
  techRuleMode?: TechRuleMode;
  onChangeTechRuleMode?: (mode: TechRuleMode) => void;
  customTargetWtHp?: number;
  onChangeCustomTargetWtHp?: (val: number) => void;
  customMaxWhpCap?: number;
  onChangeCustomMaxWhpCap?: (val: number) => void;
  onUpdateTechParams?: (patch: Partial<SolveParams>) => void;
}

const FALLBACK_CLASSES: NasaClassRule[] = [
  { id: 'ST1', label: 'ST1 / TT1 (5.50 Wt/HP)', st_class: 'ST1', tt_class: 'TT1', min_wt_hp: 5.5, pass_with_rounding: 5.495, description: 'Min 5.50 Adj Wt/HP' },
  { id: 'ST2', label: 'ST2 / TT2 (8.00 Wt/HP)', st_class: 'ST2', tt_class: 'TT2', min_wt_hp: 8.0, pass_with_rounding: 7.995, description: 'Min 8.00 Adj Wt/HP' },
  { id: 'ST3', label: 'ST3 / TT3 (10.00 Wt/HP)', st_class: 'ST3', tt_class: 'TT3', min_wt_hp: 10.0, pass_with_rounding: 9.995, description: 'Min 10.00 Adj Wt/HP' },
  { id: 'ST4', label: 'ST4 / TT4 (12.00 Wt/HP)', st_class: 'ST4', tt_class: 'TT4', min_wt_hp: 12.0, pass_with_rounding: 11.995, description: 'Min 12.00 Adj Wt/HP' },
  { id: 'ST5', label: 'ST5 / TT5 (14.25 Wt/HP)', st_class: 'ST5', tt_class: 'TT5', min_wt_hp: 14.25, pass_with_rounding: 14.245, description: 'Min 14.25 Adj Wt/HP' },
  { id: 'ST6', label: 'ST6 / TT6 (18.50 Wt/HP)', st_class: 'ST6', tt_class: 'TT6', min_wt_hp: 18.5, pass_with_rounding: 18.495, description: 'Min 18.50 Adj Wt/HP' },
];

export const HeroComplianceBanner: React.FC<HeroComplianceBannerProps> = ({
  data,
  teamTorqueMode,
  acceptedWhpLimit,
  correctionMode,
  onChangeCorrectionMode,
  pinnedBaseline = null,
  weatherRecognition = null,
  onJumpToIntegrityTab,
  nasaClasses,
  params,
  techRuleMode = 'nasa_class',
  onChangeTechRuleMode,
  customTargetWtHp = 12.0,
  onChangeCustomTargetWtHp,
  customMaxWhpCap = 285,
  onChangeCustomMaxWhpCap,
  onUpdateTechParams,
}) => {
  const { unitSystem, workspaceMode } = useAppPreferences();
  const [showTechSpecs, setShowTechSpecs] = useState(false);
  const { compliance: c } = data;
  const failedGates = data.anticheat_gates.filter((g) => g.status === 'FAIL');
  const warnGates = data.anticheat_gates.filter((g) => g.status === 'WARN');
  const passedGatesCount = data.anticheat_gates.filter((g) => g.status === 'PASS').length;
  const totalGatesCount = data.anticheat_gates.length;

  const corrScale = getCorrectionScale(c, correctionMode);
  const activeCf = resolveCorrectionFactor(c, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const cfOutOfBounds = isSaeCfOutOfBounds(c.sae_j1349_factor);

  const dispPeakWhp = c.peak_whp * corrScale;
  const dispPeakBhpRounded = Math.round(c.peak_bhp_rounded * corrScale);
  const dispAvgWhp = c.nasa_6pt_whp * corrScale;

  const tqSummary = useMemo(
    () => computeTeamTorqueSummary(data, acceptedWhpLimit, corrScale),
    [data, acceptedWhpLimit, corrScale]
  );

  const peakWhpCiHalf = useMemo(() => {
    const peakBin = data.dyno_bins.reduce(
      (best, b) => (b.whp > (best?.whp ?? -Infinity) ? b : best),
      data.dyno_bins[0]
    );
    if (!peakBin) return 1.5;
    return Number((Math.max(0.5, ((peakBin.whp_ci_high - peakBin.whp_ci_low) * corrScale) / 2)).toFixed(1));
  }, [data.dyno_bins, corrScale]);

  const baselineScale = pinnedBaseline
    ? getCorrectionScale(pinnedBaseline, correctionMode)
    : 1.0;
  const deltaPeakWhp = pinnedBaseline
    ? dispPeakWhp - pinnedBaseline.peak_whp_sae * baselineScale
    : null;

  const deltaPeakWtqLbFt = useMemo(() => {
    if (!pinnedBaseline) return null;
    if (typeof pinnedBaseline.peak_wtq_sae === 'number' && pinnedBaseline.peak_wtq_sae > 0) {
      return tqSummary.peakWtqLbFt - pinnedBaseline.peak_wtq_sae * baselineScale;
    }
    if (!pinnedBaseline.dyno_smooth_50rpm.length) return null;
    let basePeakWtq = 0;
    for (const pt of pinnedBaseline.dyno_smooth_50rpm) {
      const wtqSae = pt.wtq_lbft ?? hpToTorqueLbFt(pt.whp, pt.rpm);
      const wtqScaled = wtqSae * baselineScale;
      if (wtqScaled > basePeakWtq) basePeakWtq = wtqScaled;
    }
    let curSmoothPeakWtq = 0;
    for (const pt of data.dyno_smooth_50rpm) {
      const wtqSae = pt.wtq_lbft ?? hpToTorqueLbFt(pt.whp, pt.rpm);
      const wtqScaled = wtqSae * corrScale;
      if (wtqScaled > curSmoothPeakWtq) curSmoothPeakWtq = wtqScaled;
    }
    return basePeakWtq > 0 && curSmoothPeakWtq > 0 ? curSmoothPeakWtq - basePeakWtq : null;
  }, [pinnedBaseline, baselineScale, tqSummary.peakWtqLbFt, data.dyno_smooth_50rpm, corrScale]);

  const isGpsOnly = Boolean(data.gps_only_mode);
  const ratioPctOfPeak =
    c.peak_spec_w_kg > 0 ? ((c.nasa_6pt_spec_w_kg / c.peak_spec_w_kg) * 100).toFixed(1) : '0.0';

  const spanLowRaw = c.nasa_6pt_rpms[0] ?? (isGpsOnly ? c.peak_rpm - 20 : c.peak_rpm - 2000);
  const spanHighRaw =
    c.nasa_6pt_rpms[c.nasa_6pt_rpms.length - 1] ?? (isGpsOnly ? c.peak_rpm + 5 : c.peak_rpm + 500);

  const dispPeakAxis = isGpsOnly ? Math.round(convertSpeedFromMph(c.peak_rpm, unitSystem)) : c.peak_rpm;
  const dispSpanLow = isGpsOnly ? Math.round(convertSpeedFromMph(spanLowRaw, unitSystem)) : spanLowRaw;
  const dispSpanHigh = isGpsOnly ? Math.round(convertSpeedFromMph(spanHighRaw, unitSystem)) : spanHighRaw;
  const axisLabel = isGpsOnly ? speedUnitLabel(unitSystem) : 'RPM';

  const tqUnit = torqueUnitLabel(unitSystem);
  const dispPeakTq = convertTorque(tqSummary.peakWtqLbFt, unitSystem);
  const dispPeakTqCi = convertTorque(tqSummary.peakWtqCiHalf, unitSystem);
  const dispMidAvgTq = convertTorque(tqSummary.midrangeAvgWtqLbFt, unitSystem);
  const dispCrankTq = convertTorque(tqSummary.peakCrankTqLbFt, unitSystem);
  const dispDeltaTq = deltaPeakWtqLbFt !== null ? convertTorque(deltaPeakWtqLbFt, unitSystem) : null;

  const lapWindowShort = data.lap_window_label || `${data.flying_laps_count} Flying Laps`;
  const windShort =
    data.wind_applied_mph && data.wind_applied_mph > 0.1
      ? `Wind ${formatSpeedFromMph(data.wind_applied_mph, unitSystem, 1)} ${data.wind_applied_cardinal || ''}`.trim()
      : null;

  const vsSaePct = (corrScale - 1.0) * 100;
  const vsSaeNote =
    correctionMode === 'std' || correctionMode === 'din_70020'
      ? ` (${vsSaePct >= 0 ? '+' : ''}${vsSaePct.toFixed(1)}% vs SAE)`
      : '';

  // Tech / Class Inspection Compliance Calculation
  const classesList = nasaClasses && nasaClasses.length > 0 ? nasaClasses : FALLBACK_CLASSES;
  const activeFilingMode: FilingMode = params?.filing_mode ?? c.filing_mode ?? 'nasa_6pt';
  const activeModFactor = params?.mod_factor ?? c.mod_factor ?? 0;
  const activeClassId = params?.target_class ?? c.selected_class ?? 'ST4';
  const activeClassObj = classesList.find((cl) => cl.id === activeClassId) || classesList[3] || FALLBACK_CLASSES[3];

  const evaluatedWhpExact = activeFilingMode === 'nasa_6pt' ? dispAvgWhp : dispPeakWhp;
  const evaluatedWhpRounded = Math.round(evaluatedWhpExact);
  const baseWtHp = c.scale_weight_lbs / Math.max(evaluatedWhpRounded, 1);
  const adjustedWtHp = baseWtHp + activeModFactor;

  const techVerdict = useMemo(() => {
    if (failedGates.length > 0) {
      return {
        status: 'FLAGGED' as const,
        badge: 'FLAGGED — LOG INTEGRITY',
        detail: `${failedGates.length} integrity gate(s) failed`,
      };
    }
    if (techRuleMode === 'custom_whp_cap') {
      const marginWhp = customMaxWhpCap - evaluatedWhpExact;
      if (marginWhp < 0) {
        return {
          status: 'FLAGGED' as const,
          badge: 'OVER WHP CAP',
          detail: `+${Math.abs(marginWhp).toFixed(1)} WHP over ${customMaxWhpCap} WHP cap`,
        };
      }
      if (marginWhp <= 3.0) {
        return {
          status: 'BORDERLINE' as const,
          badge: 'PASS (BORDERLINE)',
          detail: `${marginWhp.toFixed(1)} WHP below ${customMaxWhpCap} WHP cap`,
        };
      }
      return {
        status: 'PASS' as const,
        badge: 'PASS — WITHIN CAP',
        detail: `${marginWhp.toFixed(1)} WHP headroom below ${customMaxWhpCap} WHP`,
      };
    }

    const targetRatio = techRuleMode === 'custom_wt_hp' ? customTargetWtHp : activeClassObj.min_wt_hp;
    const floorRatio = techRuleMode === 'custom_wt_hp' ? customTargetWtHp - 0.005 : activeClassObj.pass_with_rounding;
    const marginRatio = adjustedWtHp - targetRatio;
    if (adjustedWtHp < floorRatio) {
      return {
        status: 'FLAGGED' as const,
        badge: 'OVER POWER — FLAGGED',
        detail: `Adj ${adjustedWtHp.toFixed(2)} Wt/HP < ${targetRatio.toFixed(2)} min (${marginRatio.toFixed(2)})`,
      };
    }
    if (marginRatio < 0.15) {
      return {
        status: 'BORDERLINE' as const,
        badge: 'PASS (CLOSE MARGIN)',
        detail: `Adj ${adjustedWtHp.toFixed(2)} Wt/HP vs ${targetRatio.toFixed(2)} min (${marginRatio >= 0 ? '+' : ''}${marginRatio.toFixed(2)})`,
      };
    }
    return {
      status: 'PASS' as const,
      badge: `PASS — ${techRuleMode === 'nasa_class' ? activeClassObj.id : 'WT/HP OK'}`,
      detail: `Adj ${adjustedWtHp.toFixed(2)} Wt/HP (+${marginRatio.toFixed(2)} margin over ${targetRatio.toFixed(2)})`,
    };
  }, [
    failedGates.length,
    techRuleMode,
    customMaxWhpCap,
    evaluatedWhpExact,
    customTargetWtHp,
    activeClassObj,
    adjustedWtHp,
  ]);

  return (
    <section aria-label="Virtual Dyno Summary Metrics" className="space-y-2.5">
      {/* Unified Red Integrity Alert Banner when any gate FAILs */}
      {failedGates.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/60 bg-red-950/55 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-red-100"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              <strong>Log Integrity Flag ({failedGates.length}):</strong>{' '}
              {failedGates.map((g) => g.name).join(', ')}. Automatically quarantined from Combined garage averages.
            </span>
          </div>
          {onJumpToIntegrityTab && (
            <button
              type="button"
              onClick={onJumpToIntegrityTab}
              className="px-2.5 py-1 rounded bg-red-500/25 hover:bg-red-500/35 border border-red-400/50 font-semibold text-xs text-red-100 cursor-pointer shrink-0"
            >
              Inspect 6-Gate Check &rarr;
            </button>
          )}
        </div>
      )}

      {/* Tech / Class Inspection Verdict & Rule Bar (Surfaced only in Tech / Class Inspection mode) */}
      {workspaceMode === 'tech_inspect' && (
        <div
          id="tech-inspection-verdict-bar"
          className={`impound-panel p-3.5 border-2 space-y-2.5 ${
            techVerdict.status === 'FLAGGED'
              ? 'border-red-500/65 bg-red-950/20'
              : techVerdict.status === 'BORDERLINE'
                ? 'border-amber-500/65 bg-amber-950/15'
                : 'border-emerald-500/55 bg-emerald-950/15'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs sm:text-sm font-mono font-bold border ${
                  techVerdict.status === 'FLAGGED'
                    ? 'bg-red-500 text-white border-red-300'
                    : techVerdict.status === 'BORDERLINE'
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-emerald-500 text-slate-950 border-emerald-300'
                }`}
              >
                {techVerdict.status === 'FLAGGED' ? (
                  <ShieldAlert className="w-4 h-4" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                {techVerdict.badge}
              </span>
              <span className="text-xs sm:text-sm font-mono font-semibold text-[#F8FAFC]">
                {techVerdict.detail}
              </span>
              <span className="text-xs font-mono text-[#94A3B8]">
                ({activeFilingMode === 'nasa_6pt' ? `6-Pt Avg: ${evaluatedWhpRounded} WHP` : `Peak: ${evaluatedWhpRounded} WHP`} @ {formatWeight(c.scale_weight_lbs, unitSystem)})
              </span>
            </div>

            {/* Compact Rule Controls */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label htmlFor="tech-rule-mode-select" className="sr-only">
                Compliance Rule Type
              </label>
              <select
                id="tech-rule-mode-select"
                value={techRuleMode}
                onChange={(e) => onChangeTechRuleMode?.(e.target.value as TechRuleMode)}
                className="impound-input px-2 py-1 text-xs font-semibold"
              >
                <option value="nasa_class">ST / TT Class Presets</option>
                <option value="custom_wt_hp">Custom Wt/HP Floor</option>
                <option value="custom_whp_cap">Custom Max WHP Cap</option>
              </select>

              {techRuleMode === 'nasa_class' && (
                <>
                  <label htmlFor="tech-class-select" className="sr-only">
                    Target Class
                  </label>
                  <select
                    id="tech-class-select"
                    value={activeClassId}
                    onChange={(e) => onUpdateTechParams?.({ target_class: e.target.value })}
                    className="impound-input px-2 py-1 text-xs font-mono font-bold"
                  >
                    {classesList.map((cl) => (
                      <option key={cl.id} value={cl.id}>
                        {cl.id} ({cl.min_wt_hp.toFixed(2)} Wt/HP)
                      </option>
                    ))}
                  </select>
                </>
              )}

              {techRuleMode === 'custom_wt_hp' && (
                <div className="inline-flex items-center gap-1">
                  <label htmlFor="tech-custom-wthp-input" className="text-[#CBD5E1]">
                    Min Wt/HP:
                  </label>
                  <input
                    id="tech-custom-wthp-input"
                    type="number"
                    step={0.1}
                    min={2}
                    max={30}
                    value={customTargetWtHp}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v > 0) onChangeCustomTargetWtHp?.(v);
                    }}
                    className="impound-input px-2 py-1 text-xs font-mono w-20"
                  />
                </div>
              )}

              {techRuleMode === 'custom_whp_cap' && (
                <div className="inline-flex items-center gap-1">
                  <label htmlFor="tech-custom-whp-input" className="text-[#CBD5E1]">
                    Max WHP:
                  </label>
                  <input
                    id="tech-custom-whp-input"
                    type="number"
                    step={1}
                    min={50}
                    max={1500}
                    value={customMaxWhpCap}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v) && v > 0) onChangeCustomMaxWhpCap?.(v);
                    }}
                    className="impound-input px-2 py-1 text-xs font-mono w-20"
                  />
                </div>
              )}

              {techRuleMode !== 'custom_whp_cap' && (
                <div className="inline-flex items-center gap-1">
                  <label htmlFor="tech-mod-factor-input" className="text-[#CBD5E1]">
                    Mod:
                  </label>
                  <input
                    id="tech-mod-factor-input"
                    type="number"
                    step={0.1}
                    min={-3}
                    max={3}
                    value={activeModFactor}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) onUpdateTechParams?.({ mod_factor: v });
                    }}
                    className="impound-input px-2 py-1 text-xs font-mono w-16"
                  />
                </div>
              )}

              <div
                className="inline-flex rounded border border-[#2C3A4E] bg-[#0C1017] p-0.5"
                role="group"
                aria-label="Power filing metric"
              >
                {(
                  [
                    { id: 'nasa_6pt', label: '6-Pt Avg' },
                    { id: 'peak', label: 'Peak WHP' },
                  ] as const
                ).map((fm) => (
                  <button
                    key={fm.id}
                    type="button"
                    aria-pressed={activeFilingMode === fm.id}
                    onClick={() => onUpdateTechParams?.({ filing_mode: fm.id })}
                    className={`touch-inline px-2 py-0.5 rounded text-xs font-semibold cursor-pointer ${
                      activeFilingMode === fm.id
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {fm.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact Inline Weather Correction Standard Bar */}
      <div
        id="weather-correction-bar"
        className="impound-panel px-3.5 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-amber-500/25 bg-[#11161F]"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <div className="inline-flex items-center gap-1.5">
            <CloudSun className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
              Dyno Standard
            </span>
          </div>
          <span className="text-xs font-mono text-[#94A3B8] truncate">
            {modeMeta.refAtmosphere}
          </span>
        </div>

        <div
          id="hero-weather-correction-switcher"
          className="grid grid-cols-2 sm:inline-flex rounded-lg bg-[#0C1017] p-0.5 border border-[#2C3A4E] text-xs font-mono shrink-0"
          role="group"
          aria-label="Weather correction standard"
        >
          {CORRECTION_MODES_ORDER.map((m) => {
            const meta = getCorrectionModeMeta(m);
            const cfVal = resolveCorrectionFactor(c, m);
            const isActive = correctionMode === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChangeCorrectionMode(m)}
                title={`${meta.fullName} — ${meta.refAtmosphere} (Factor ${cfVal.toFixed(4)}x)`}
                className={`touch-inline px-2.5 py-1 rounded-md cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
                  isActive
                    ? meta.activePillClass
                    : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#171E2B]'
                }`}
              >
                <span>{meta.pillLabel}</span>
                <span className={`text-xs ${isActive ? 'opacity-95' : 'text-[#8E9EB3]'}`}>
                  {cfVal.toFixed(3)}x
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {!teamTorqueMode ? (
        /* ==================== COMPACT ABOVE-THE-FOLD 4-CARD SUMMARY (2x2 on Mobile, 4-col Desktop) ==================== */
        <div className="space-y-2">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
            {/* Card 1: Peak Wheel Horsepower */}
            <div className="impound-panel p-3.5 sm:p-4 flex flex-col justify-between border-amber-500/25">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  Peak Wheel HP
                </span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
                  @ {dispPeakAxis.toLocaleString()} {axisLabel}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-mono font-bold text-[#F8FAFC] tracking-tight">
                  {dispPeakWhp.toFixed(1)}
                </span>
                <span className="text-sm font-mono font-semibold text-amber-400">WHP</span>
                <span className="text-xs font-mono text-[#94A3B8]">({modeMeta.shortLabel})</span>
                {isGpsOnly && (
                  <span className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300">
                    GPS-ONLY
                  </span>
                )}
                {deltaPeakWhp !== null && (
                  <span
                    className={`text-xs font-mono font-semibold px-1.5 py-0.5 rounded ${
                      deltaPeakWhp >= -0.04
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {deltaPeakWhp >= -0.04 ? '+' : ''}
                    {(Math.abs(deltaPeakWhp) < 0.05 ? 0 : deltaPeakWhp).toFixed(1)} vs Base
                  </span>
                )}
              </div>
              <div className="mt-2 pt-2 border-t border-[#1E293B] text-xs font-mono text-[#94A3B8]">
                <strong className="text-[#E2E8F0]">
                  {formatWeightToPowerRatio(c.scale_weight_lbs, dispPeakWhp, unitSystem)}
                </strong>{' '}
                &bull; &plusmn;{peakWhpCiHalf.toFixed(1)} HP
              </div>
            </div>

            {/* Card 2: Peak Wheel Torque */}
            <div className="impound-panel p-3.5 sm:p-4 flex flex-col justify-between border-sky-500/30">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wide text-sky-200">
                  Peak Torque
                </span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300">
                  {isGpsOnly ? 'RPM NEEDED' : `@ ${tqSummary.peakWtqRpm.toLocaleString()} RPM`}
                </span>
              </div>
              {isGpsOnly ? (
                <>
                  <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-[#8E9EB3] tracking-tight">
                      &mdash;
                    </span>
                    <span className="text-sm font-mono font-semibold text-[#8E9EB3]">{tqUnit}</span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#1E293B] text-xs text-[#94A3B8] leading-snug">
                    Log OBD-II/CAN RPM to measure Wheel Torque.
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-mono font-bold text-sky-300 tracking-tight">
                      {dispPeakTq.toFixed(1)}
                    </span>
                    <span className="text-sm font-mono font-semibold text-sky-400">{tqUnit}</span>
                    {dispDeltaTq !== null && (
                      <span
                        className={`text-xs font-mono font-semibold px-1.5 py-0.5 rounded ${
                          dispDeltaTq >= -0.04
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {dispDeltaTq >= -0.04 ? '+' : ''}
                        {(Math.abs(dispDeltaTq) < 0.05 ? 0 : dispDeltaTq).toFixed(1)} vs Base
                      </span>
                    )}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#1E293B] text-xs font-mono text-[#94A3B8]">
                    &plusmn;{dispPeakTqCi.toFixed(1)} {tqUnit} margin
                    {tqSummary.isHighRpmTrackBandOnly && (
                      <span
                        className="ml-1 text-sky-300"
                        title="Pulls started in upper RPM band; one 3rd/4th-gear pull from ~4,000 RPM captures midrange peak torque."
                      >
                        (&ge;{tqSummary.minWotRpmFloor.toLocaleString()} RPM)
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Card 3: Powerband Average */}
            <div className="impound-panel p-3.5 sm:p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  Powerband Avg
                </span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  {ratioPctOfPeak}% Peak
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-mono font-bold text-amber-400 tracking-tight">
                  {dispAvgWhp.toFixed(1)}
                </span>
                <span className="text-sm font-mono font-semibold text-amber-300">WHP</span>
                {!isGpsOnly && (
                  <>
                    <span className="text-[#8E9EB3]">&bull;</span>
                    <span className="text-lg sm:text-xl font-mono font-bold text-sky-300">
                      {dispMidAvgTq.toFixed(1)}
                    </span>
                    <span className="text-xs font-mono font-semibold text-sky-400">{tqUnit}</span>
                  </>
                )}
              </div>
              <div className="mt-2 pt-2 border-t border-[#1E293B] text-xs font-mono text-[#94A3B8]">
                {dispSpanLow.toLocaleString()}&ndash;{dispSpanHigh.toLocaleString()} {axisLabel} &bull;{' '}
                {data.flying_laps_count} Flying Laps
              </div>
            </div>

            {/* Card 4: Conditions & Data Check (Consistent Red FAIL vs Amber WARN vs Emerald PASS) */}
            <div className="impound-panel p-3.5 sm:p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  Conditions &amp; Check
                </span>
                {failedGates.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-200 border border-red-500/50">
                    <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                    INTEGRITY FLAG ({failedGates.length})
                  </span>
                ) : warnGates.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    NOTE ({passedGatesCount}/{totalGatesCount} Clear)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {passedGatesCount}/{totalGatesCount} CLEAR
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-xl sm:text-2xl font-mono font-bold text-[#F8FAFC] tracking-tight">
                  {formatTempFromF(c.ambient_temp_f, unitSystem, 0)}
                </span>
                <span className="text-xs font-mono text-[#CBD5E1]">
                  {formatBaroFromInhg(c.baro_inhg, unitSystem)} &bull; {windShort || 'Calm'}
                </span>
              </div>
              <div className="mt-2 pt-2 border-t border-[#1E293B] flex items-center justify-between gap-1.5 text-xs text-[#94A3B8]">
                <span
                  className="font-mono truncate"
                  title={`${data.wot_samples.toLocaleString()} clean full-throttle straightaway data points`}
                >
                  <Scale className="w-3 h-3 inline mr-1 text-amber-400" />
                  {formatWeight(c.scale_weight_lbs, unitSystem)} &bull;{' '}
                  {formatPullDurationPlain(data.wot_samples, data.sample_rate_hz)}
                </span>
                <button
                  type="button"
                  aria-expanded={showTechSpecs}
                  onClick={() => setShowTechSpecs((v) => !v)}
                  className="touch-inline inline-flex items-center gap-0.5 text-xs font-semibold text-sky-300 hover:text-sky-200 shrink-0 cursor-pointer"
                >
                  <span>{showTechSpecs ? 'Hide' : 'Specs'}</span>
                  {showTechSpecs ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {showTechSpecs && (
            <div className="impound-panel px-4 py-2.5 bg-[#0C1017] flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-xs font-mono text-[#CBD5E1]">
              <span>
                Est. Crank Output:{' '}
                <strong className="text-[#F8FAFC]">
                  {dispPeakBhpRounded} BHP / {dispCrankTq.toFixed(0)} {tqUnit}
                </strong>
              </span>
              <span>
                Specific Power: <strong className="text-[#F8FAFC]">{c.peak_spec_w_kg.toFixed(1)} W/kg</strong>
              </span>
              <span>
                Drag Area (Cd&middot;A):{' '}
                <strong className="text-sky-300">{data.fitted_cda_m2.toFixed(3)} m&sup2;</strong>{' '}
                ({data.vision_override_active ? 'Custom / Spec' : data.bound_cda_prior ? 'Bounded' : 'Free Fit'})
              </span>
              <span>
                Tire Rolling Resistance:{' '}
                <strong className="text-[#F8FAFC]">{(data.crr_used ?? 0.0195).toFixed(4)}</strong>
              </span>
              <span>
                {weatherRecognition?.icao_station ? `Station ${weatherRecognition.icao_station}: ` : 'Atmosphere: '}
                <strong className="text-[#F8FAFC]">
                  {formatBaroFromInhg(c.baro_inhg, unitSystem)}, {c.humidity_pct.toFixed(0)}% RH
                </strong>{' '}
                ({correctionMode === 'uncorrected' ? 'Uncorrected' : `${modeMeta.shortLabel} ${activeCf.toFixed(4)}x${vsSaeNote}`})
              </span>
              {cfOutOfBounds && (
                <span className="text-amber-300">
                  Note: High-altitude correction factor (&gt;7%)
                </span>
              )}
            </div>
          )}
        </div>
      ) : (
        /* ==================== CAP OPTIMIZER MODE (Shift+T): 4-CARD WHP + TORQUE HEADROOM ==================== */
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="impound-panel p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-medium text-[#94A3B8]">
                Peak WHP vs. Cap ({modeMeta.shortLabel})
              </span>
              <span
                className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                  tqSummary.isWithinLimit
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-red-500/20 text-red-300 border border-red-500/40'
                }`}
              >
                {tqSummary.isWithinLimit
                  ? `${tqSummary.whpMarginToLimit >= 0 ? `-${tqSummary.whpMarginToLimit.toFixed(1)}` : '0.0'} UNDER`
                  : `+${Math.abs(tqSummary.whpMarginToLimit).toFixed(1)} OVER`}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-mono font-bold text-[#F8FAFC]">
                {dispPeakWhp.toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-amber-400">WHP</span>
              <span className="text-xs font-mono text-[#94A3B8]">/ {acceptedWhpLimit} Cap</span>
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8] truncate">
              Peak @ {c.peak_rpm.toLocaleString()} RPM &bull; {lapWindowShort}
            </div>
          </div>

          <div className="impound-panel p-3.5 sm:p-4 border-sky-500/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-sky-200">
                Peak Torque ({modeMeta.shortLabel})
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                @ {tqSummary.peakWtqRpm.toLocaleString()} RPM
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-bold text-sky-300">
                {dispPeakTq.toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-sky-400">{tqUnit}</span>
              <span className="text-xs font-mono text-[#94A3B8]">
                ({dispCrankTq.toFixed(0)} Crank)
              </span>
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8]">
              &plusmn; {dispPeakTqCi.toFixed(1)} {tqUnit} (95% CI)
            </div>
          </div>

          <div className="impound-panel p-3.5 sm:p-4 border-sky-500/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-sky-200">Midrange Avg Torque</span>
              <span className="text-xs font-mono text-emerald-400">
                {tqSummary.torqueEnvelopeUtilizationPct.toFixed(1)}% Fill
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-bold text-[#F8FAFC]">
                {dispMidAvgTq.toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-sky-400">{tqUnit}</span>
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8]">
              Area under curve ({tqSummary.midrangeSpanLabel})
            </div>
          </div>

          <div className="impound-panel p-3.5 sm:p-4 border-emerald-500/35">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-200">
                Untapped Torque Headroom
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                @ {tqSummary.maxHeadroomRpm.toLocaleString()} RPM
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-bold text-emerald-400">
                +{convertTorque(tqSummary.maxHeadroomLbFt, unitSystem).toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-emerald-300">{tqUnit}</span>
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8]">
              Gain available below {acceptedWhpLimit} WHP ceiling
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
