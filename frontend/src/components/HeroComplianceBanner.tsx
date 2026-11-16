import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useEntitlement } from '../entitlements';
import {
  CORRECTION_MODES_ORDER,
  getCorrectionModeMeta,
  getCorrectionScale,
  isSaeCfOutOfBounds,
  resolveCorrectionFactor,
} from '../exportDynoCsv';
import { computeTeamTorqueSummary, hpToTorqueLbFt } from '../torquePhysics';
import type {
  AnalysisResponse,
  CircuitWeatherRecognition,
  CorrectionDisplayMode,
  PinnedBaselineRun,
} from '../types';

interface HeroComplianceBannerProps {
  data: AnalysisResponse;
  teamTorqueMode: boolean;
  acceptedWhpLimit: number;
  correctionMode: CorrectionDisplayMode;
  onChangeCorrectionMode: (mode: CorrectionDisplayMode) => void;
  pinnedBaseline?: PinnedBaselineRun | null;
  weatherRecognition?: CircuitWeatherRecognition | null;
}

export const HeroComplianceBanner: React.FC<HeroComplianceBannerProps> = ({
  data,
  teamTorqueMode,
  acceptedWhpLimit,
  correctionMode,
  onChangeCorrectionMode,
  pinnedBaseline = null,
  weatherRecognition = null,
}) => {
  const { hasTier, openUpgradeModal } = useEntitlement();
  const canViewTorque = hasTier('consumer');
  const canViewBusiness = hasTier('business');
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

  // Always compute full torque metrics so WHP and Wheel Torque are equal co-stars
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

  const deltaPeakWtq = useMemo(() => {
    if (!pinnedBaseline || !pinnedBaseline.dyno_smooth_50rpm.length) return null;
    let basePeakWtq = 0;
    for (const pt of pinnedBaseline.dyno_smooth_50rpm) {
      const wtqSae = pt.wtq_lbft ?? hpToTorqueLbFt(pt.whp, pt.rpm);
      const wtqScaled = wtqSae * baselineScale;
      if (wtqScaled > basePeakWtq) basePeakWtq = wtqScaled;
    }
    return basePeakWtq > 0 ? tqSummary.peakWtqLbFt - basePeakWtq : null;
  }, [pinnedBaseline, baselineScale, tqSummary.peakWtqLbFt]);

  const ratioPctOfPeak =
    c.peak_spec_w_kg > 0 ? ((c.nasa_6pt_spec_w_kg / c.peak_spec_w_kg) * 100).toFixed(1) : '0.0';

  const spanLowRpm = c.nasa_6pt_rpms[0] ?? c.peak_rpm - 2000;
  const spanHighRpm = c.nasa_6pt_rpms[c.nasa_6pt_rpms.length - 1] ?? c.peak_rpm + 500;

  const lapWindowShort = data.lap_window_label || `${data.flying_laps_count} Flying Laps`;
  const windShort =
    data.wind_applied_mph && data.wind_applied_mph > 0.1
      ? `Wind ${data.wind_applied_mph.toFixed(1)} mph ${data.wind_applied_cardinal || ''}`.trim()
      : null;

  const vsSaePct = (corrScale - 1.0) * 100;
  const vsSaeNote =
    correctionMode === 'std' || correctionMode === 'din_70020'
      ? ` (${vsSaePct >= 0 ? '+' : ''}${vsSaePct.toFixed(1)}% vs SAE)`
      : '';

  return (
    <section aria-label="Virtual Dyno Summary Metrics" className="space-y-3">
      {/* Surface a prominent Integrity / Tamper alert bar only on Paid Business */}
      {canViewBusiness && failedGates.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/50 bg-red-950/45 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm text-red-200"
        >
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              <strong>Log Integrity / Tamper Flag:</strong>{' '}
              {failedGates.map((g) => g.name).join(', ')}. Open{' '}
              <em>Detailed Data &amp; Checks</em> below or click <strong>AI Mode</strong> to inspect.
            </span>
          </div>
          <span className="font-mono font-semibold text-red-300">
            {failedGates.length} Flag{failedGates.length > 1 ? 's' : ''}
          </span>
        </div>
      )}

      {/* Prominent Weather Correction Standard Bar — Directly Above WHP & Torque Display Numbers */}
      <div
        id="weather-correction-bar"
        className="impound-panel px-4 py-2.5 flex flex-col min-[1080px]:flex-row min-[1080px]:items-center min-[1080px]:justify-between gap-2.5 border-amber-500/25 bg-gradient-to-r from-[#111826] to-[#0C1017]"
      >
        <div className="flex flex-wrap items-center justify-start gap-x-2.5 gap-y-1 min-w-0">
          <div className="inline-flex items-center gap-2">
            <CloudSun className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F8FAFC]">
              Weather Correction Standard
            </span>
          </div>
          <span className="text-xs font-mono text-[#94A3B8]">
            {modeMeta.refAtmosphere}
          </span>
        </div>

        <div
          id="hero-weather-correction-switcher"
          className="inline-flex flex-wrap self-start min-[1080px]:self-auto rounded-lg bg-[#080B10] p-1 border border-[#2C3A4E] text-xs font-mono shrink-0"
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
                onClick={() => onChangeCorrectionMode(m)}
                title={`${meta.fullName} — ${meta.refAtmosphere} (Factor ${cfVal.toFixed(4)}x)`}
                className={`px-3 py-1.5 rounded-md cursor-pointer transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? meta.activePillClass
                    : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#131B28]'
                }`}
              >
                <span>{meta.pillLabel}</span>
                <span className={`text-[11px] ${isActive ? 'opacity-95' : 'text-[#64748B]'}`}>
                  {cfVal.toFixed(3)}x
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {!teamTorqueMode ? (
        /* ==================== INSTRUMENT VIEW: 4-CARD WHP + TORQUE + INTEGRITY SUMMARY ==================== */
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {/* Card 1: Peak Wheel Horsepower */}
            <div className="impound-panel p-5 flex flex-col justify-between border-amber-500/25">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  Peak Wheel HP
                </span>
                <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300">
                  @ {c.peak_rpm.toLocaleString()} RPM
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2 flex-wrap">
                <span className="text-3xl sm:text-4xl font-mono font-bold text-[#F8FAFC] tracking-tight">
                  {dispPeakWhp.toFixed(1)}
                </span>
                <span className="text-base font-mono font-semibold text-amber-400">WHP</span>
                <span className="text-xs font-mono text-[#94A3B8]">({modeMeta.shortLabel})</span>
                {deltaPeakWhp !== null && (
                  <span
                    className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                      deltaPeakWhp >= 0
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    {deltaPeakWhp >= 0 ? '+' : ''}
                    {deltaPeakWhp.toFixed(1)} vs Base
                  </span>
                )}
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#1A2434] text-xs sm:text-sm font-mono text-[#94A3B8]">
                <strong className="text-[#E2E8F0]">
                  {(c.scale_weight_lbs / Math.max(dispPeakWhp, 1)).toFixed(2)} lbs/WHP
                </strong>{' '}
                &bull; &plusmn;{peakWhpCiHalf.toFixed(1)} HP (95% CI)
              </div>
            </div>

            {/* Card 2: Peak Wheel Torque (Unlocked in Consumer & Business; Click-to-Upgrade on Free) */}
            {canViewTorque ? (
              <div className="impound-panel p-5 flex flex-col justify-between border-sky-500/30">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-sky-200">
                    Peak Wheel Torque
                  </span>
                  <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300">
                    @ {tqSummary.peakWtqRpm.toLocaleString()} RPM
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-2 flex-wrap">
                  <span className="text-3xl sm:text-4xl font-mono font-bold text-sky-300 tracking-tight">
                    {tqSummary.peakWtqLbFt.toFixed(1)}
                  </span>
                  <span className="text-base font-mono font-semibold text-sky-400">lb-ft</span>
                  <span className="text-xs font-mono text-[#94A3B8]">({modeMeta.shortLabel})</span>
                  {deltaPeakWtq !== null && (
                    <span
                      className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                        deltaPeakWtq >= 0
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {deltaPeakWtq >= 0 ? '+' : ''}
                      {deltaPeakWtq.toFixed(1)} vs Base
                    </span>
                  )}
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#1A2434] text-xs sm:text-sm font-mono text-[#94A3B8]">
                  <strong className="text-[#E2E8F0]">
                    {(c.scale_weight_lbs / Math.max(tqSummary.peakWtqLbFt, 1)).toFixed(2)} lbs/lb-ft
                  </strong>{' '}
                  &bull; &plusmn;{tqSummary.peakWtqCiHalf.toFixed(1)} lb-ft (95% CI)
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openUpgradeModal('consumer', 'torque_kpi')}
                className="impound-panel p-5 flex flex-col justify-between border-sky-500/30 hover:border-sky-400/70 text-left cursor-pointer transition-colors group"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-sky-200">
                    Peak Wheel Torque
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-sky-300">
                    <Lock className="w-3 h-3" /> Consumer Pro
                  </span>
                </div>
                <div className="mt-2.5 flex items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-mono font-bold text-slate-600 select-none blur-[4px]">
                    248.6
                  </span>
                  <span className="text-base font-mono font-semibold text-sky-400/75">lb-ft</span>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[#1A2434] w-full flex items-center justify-between text-xs font-semibold text-sky-300 group-hover:text-sky-200">
                  <span>Unlock Torque Curves &amp; Exports &rarr;</span>
                </div>
              </button>
            )}

            {/* Card 3: Powerband Average WHP (& Torque when Consumer+) */}
            <div className="impound-panel p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  Powerband Average
                </span>
                <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  {ratioPctOfPeak}% of Peak
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-2 flex-wrap">
                <span className="text-3xl sm:text-4xl font-mono font-bold text-amber-400 tracking-tight">
                  {dispAvgWhp.toFixed(1)}
                </span>
                <span className="text-sm font-mono font-semibold text-amber-300">WHP</span>
                {canViewTorque && (
                  <>
                    <span className="text-[#64748B]">&bull;</span>
                    <span className="text-xl sm:text-2xl font-mono font-bold text-sky-300">
                      {tqSummary.midrangeAvgWtqLbFt.toFixed(1)}
                    </span>
                    <span className="text-xs font-mono font-semibold text-sky-400">lb-ft</span>
                  </>
                )}
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#1A2434] text-xs sm:text-sm font-mono text-[#94A3B8]">
                {spanLowRpm.toLocaleString()}&ndash;{spanHighRpm.toLocaleString()} RPM &bull;{' '}
                {data.flying_laps_count} Flying Laps
              </div>
            </div>

            {/* Card 4: Run Conditions (+ 6-Gate Integrity on Business) */}
            <div className="impound-panel p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-[#CBD5E1]">
                  {canViewBusiness ? 'Log Integrity & Conditions' : 'Run Conditions'}
                </span>
                {!canViewBusiness ? (
                  <button
                    type="button"
                    onClick={() => openUpgradeModal('business', 'anticheat_gates')}
                    className="inline-flex items-center gap-1 text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    6-Gate Audit
                  </button>
                ) : failedGates.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/45">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    TAMPER FLAG ({failedGates.length})
                  </span>
                ) : warnGates.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/35">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    WARN ({passedGatesCount}/{totalGatesCount})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    LOG VERIFIED ({passedGatesCount}/{totalGatesCount})
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl sm:text-3xl font-mono font-bold text-[#F8FAFC] tracking-tight">
                  {c.ambient_temp_f.toFixed(0)}&deg;F
                </span>
                <span className="text-sm font-mono text-[#CBD5E1]">
                  {c.baro_inhg.toFixed(2)} inHg &bull; {windShort ? windShort : 'Calm Wind'}
                </span>
                {data.vision_override_active && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                    Photo Aero
                  </span>
                )}
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#1A2434] flex items-center justify-between gap-2 text-xs sm:text-sm text-[#94A3B8]">
                <span className="font-mono truncate">
                  {c.scale_weight_lbs.toLocaleString()} lbs &bull; {data.wot_samples.toLocaleString()} WOT pts
                </span>
                <button
                  type="button"
                  onClick={() => setShowTechSpecs((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-sky-200 shrink-0 cursor-pointer"
                >
                  {showTechSpecs ? 'Hide Specs' : 'Specs'}
                  {showTechSpecs ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Sub-Menu: Technical Engineering Specs (Hidden by default to keep screen crisp) */}
          {showTechSpecs && (
            <div className="impound-panel px-4 py-3 bg-[#0C1017] flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs sm:text-sm font-mono text-slate-300">
              <span>
                Est. Crank Output:{' '}
                <strong className="text-white">
                  {dispPeakBhpRounded} BHP / {tqSummary.peakCrankTqLbFt.toFixed(0)} lb-ft
                </strong>
              </span>
              <span>
                Specific Power: <strong className="text-white">{c.peak_spec_w_kg.toFixed(1)} W/kg</strong>
              </span>
              <span>
                Aero Drag (Cd&middot;A):{' '}
                <strong className="text-sky-300">{data.fitted_cda_m2.toFixed(3)} m&sup2;</strong>{' '}
                ({data.vision_override_active ? 'Photo Checked' : data.bound_cda_prior ? 'Locked Range' : 'Unlocked'})
              </span>
              <span>
                Tire Rolling Drag (Crr):{' '}
                <strong className="text-white">{(data.crr_used ?? 0.0195).toFixed(4)}</strong>
              </span>
              <span>
                {weatherRecognition?.icao_station ? `Station ${weatherRecognition.icao_station}: ` : 'Atmosphere: '}
                <strong className="text-white">
                  {c.baro_inhg.toFixed(2)} inHg, {c.humidity_pct.toFixed(0)}% RH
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
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* Team Card 1: Peak WHP vs Target Cap */}
          <div className="impound-panel p-4">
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
                  ? `${tqSummary.whpMarginToLimit >= 0 ? `-${tqSummary.whpMarginToLimit.toFixed(1)}` : '0.0'} WHP UNDER`
                  : `+${Math.abs(tqSummary.whpMarginToLimit).toFixed(1)} OVER CAP`}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-mono font-bold text-[#F8FAFC]">
                {dispPeakWhp.toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-amber-400">WHP</span>
              <span className="text-xs font-mono text-[#94A3B8]">/ {acceptedWhpLimit} Cap</span>
              {deltaPeakWhp !== null && (
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                  {deltaPeakWhp >= 0 ? '+' : ''}
                  {deltaPeakWhp.toFixed(1)} vs Base
                </span>
              )}
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8] truncate">
              Peak @ {c.peak_rpm.toLocaleString()} RPM &bull; {lapWindowShort}
            </div>
          </div>

          {/* Team Card 2: Peak Wheel Torque */}
          <div className="impound-panel p-4 border-sky-500/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-sky-200">
                Peak Wheel Torque ({modeMeta.shortLabel})
              </span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                @ {tqSummary.peakWtqRpm.toLocaleString()} RPM
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-bold text-sky-300">
                {tqSummary.peakWtqLbFt.toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-sky-400">lb-ft</span>
              <span className="text-xs font-mono text-[#94A3B8]">
                ({tqSummary.peakCrankTqLbFt.toFixed(0)} Crank)
              </span>
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8]">
              &plusmn; {tqSummary.peakWtqCiHalf.toFixed(1)} lb-ft (95% CI) &bull; T = WHP &times; 5252 / RPM
            </div>
          </div>

          {/* Team Card 3: Midrange Tractive Torque & Cap Utilization */}
          <div className="impound-panel p-4 border-sky-500/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-sky-200">Midrange Avg Torque</span>
              <span className="text-xs font-mono text-emerald-400">
                {tqSummary.torqueEnvelopeUtilizationPct.toFixed(1)}% Cap Fill
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-bold text-[#F8FAFC]">
                {tqSummary.midrangeAvgWtqLbFt.toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-sky-400">lb-ft</span>
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8]">
              Area under curve ({tqSummary.midrangeSpanLabel})
            </div>
          </div>

          {/* Team Card 4: Max Untapped Torque Headroom */}
          <div className="impound-panel p-4 border-emerald-500/35">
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
                +{tqSummary.maxHeadroomLbFt.toFixed(1)}
              </span>
              <span className="text-xs font-mono font-semibold text-emerald-300">lb-ft</span>
            </div>
            <div className="mt-1.5 text-xs font-mono text-[#94A3B8]">
              Gain available below {acceptedWhpLimit} WHP flat-power ceiling
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
