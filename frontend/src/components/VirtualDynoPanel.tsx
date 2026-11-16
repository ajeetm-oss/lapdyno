import React, { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  GitCompareArrows,
  Lock,
  Pin,
  Sliders,
  Target,
  X,
} from 'lucide-react';
import { useEntitlement } from '../entitlements';
import {
  downloadDyno50RpmCsv,
  downloadDynojetWinpepCsv,
  estimate4thGearMph,
  formatCorrectionStamp,
  getCorrectionModeMeta,
  getCorrectionScale,
  isSaeCfOutOfBounds,
  resolveCorrectionFactor,
} from '../exportDynoCsv';
import {
  enrichDynoBins,
  enrichInterpolatedDynoPoints,
  hpToTorqueLbFt,
} from '../torquePhysics';
import type {
  AnalysisResponse,
  CorrectionDisplayMode,
  InterpolatedDynoPoint,
  PinnedBaselineRun,
  TargetCurvePoint,
} from '../types';

interface VirtualDynoPanelProps {
  data: AnalysisResponse;
  teamTorqueMode: boolean;
  acceptedWhpLimit: number;
  onChangeAcceptedWhpLimit: (nextLimit: number) => void;
  correctionMode: CorrectionDisplayMode;
  pinnedBaseline: PinnedBaselineRun | null;
  onPinBaseline: () => void;
  onClearBaseline: () => void;
  aiTargetCurve?: TargetCurvePoint[] | null;
  showAiTargetOverlay?: boolean;
}

type OfficialViewMode = 'chart' | 'table';
type TeamViewMode = 'dual' | 'envelope' | 'table';

function sampleBaselineAtRpm(
  pts: InterpolatedDynoPoint[],
  rpm: number,
  corrScale: number
): { whp: number; wtq: number } | null {
  if (!pts.length) return null;
  const minR = pts[0].rpm;
  const maxR = pts[pts.length - 1].rpm;
  if (rpm < minR - 25 || rpm > maxR + 25) return null;

  for (let i = 0; i < pts.length; i++) {
    if (Math.abs(pts[i].rpm - rpm) <= 12) {
      const whp = pts[i].whp * corrScale;
      const wtq = (pts[i].wtq_lbft ?? hpToTorqueLbFt(pts[i].whp, pts[i].rpm)) * corrScale;
      return { whp: Number(whp.toFixed(1)), wtq: Number(wtq.toFixed(1)) };
    }
    if (i + 1 < pts.length && pts[i].rpm <= rpm && pts[i + 1].rpm >= rpm) {
      const span = Math.max(1, pts[i + 1].rpm - pts[i].rpm);
      const t = (rpm - pts[i].rpm) / span;
      const rawWhp = pts[i].whp + t * (pts[i + 1].whp - pts[i].whp);
      const whp = rawWhp * corrScale;
      const wtq = hpToTorqueLbFt(whp, rpm);
      return { whp: Number(whp.toFixed(1)), wtq: Number(wtq.toFixed(1)) };
    }
  }
  return null;
}

function gearScatterColor(gear: number): string {
  if (gear <= 3) return '#38BDF8'; // 3rd gear: cyan
  if (gear === 4) return '#F59E0B'; // 4th gear: amber
  return '#34D399'; // 5th+ gear: emerald
}

export const VirtualDynoPanel: React.FC<VirtualDynoPanelProps> = ({
  data,
  teamTorqueMode,
  acceptedWhpLimit,
  onChangeAcceptedWhpLimit,
  correctionMode,
  pinnedBaseline,
  onPinBaseline,
  onClearBaseline,
  aiTargetCurve = null,
  showAiTargetOverlay = false,
}) => {
  const { hasTier, openUpgradeModal } = useEntitlement();
  const canViewTorque = hasTier('consumer');
  const canExport = hasTier('consumer');
  const [showTorqueCurvePref, setShowTorqueCurve] = useState(true);
  const showTorqueCurve = canViewTorque && showTorqueCurvePref;
  const [showCrankBhp, setShowCrankBhp] = useState(false);
  const [showWotScatter, setShowWotScatter] = useState(false);
  const [showChartOptions, setShowChartOptions] = useState(false);
  const [officialView, setOfficialView] = useState<OfficialViewMode>('chart');
  const [teamView, setTeamView] = useState<TeamViewMode>('dual');
  const [tableGranularity, setTableGranularity] = useState<'250rpm' | '50rpm'>('250rpm');
  const [hoverRpm, setHoverRpm] = useState<number | null>(null);

  const { compliance: c, dyno_smooth_50rpm, dyno_bins } = data;
  const corrScale = getCorrectionScale(c, correctionMode);
  const activeCf = resolveCorrectionFactor(c, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const baseCorrScale = pinnedBaseline
    ? getCorrectionScale(pinnedBaseline, correctionMode)
    : 1.0;
  const cfOutOfBounds = isSaeCfOutOfBounds(c.sae_j1349_factor);

  const enrichedSmooth = useMemo(() => {
    const targetMap = new Map<number, TargetCurvePoint>(
      (aiTargetCurve || []).map((t) => [t.rpm, t])
    );

    const scaledInput: InterpolatedDynoPoint[] = dyno_smooth_50rpm.map((pt) => ({
      ...pt,
      whp: Number((pt.whp * corrScale).toFixed(1)),
      whp_ci_low: Number((pt.whp_ci_low * corrScale).toFixed(1)),
      whp_ci_high: Number((pt.whp_ci_high * corrScale).toFixed(1)),
      bhp: Number((pt.bhp * corrScale).toFixed(1)),
      wtq_lbft:
        pt.wtq_lbft != null ? Number((pt.wtq_lbft * corrScale).toFixed(1)) : undefined,
      wtq_ci_low:
        pt.wtq_ci_low != null ? Number((pt.wtq_ci_low * corrScale).toFixed(1)) : undefined,
      wtq_ci_high:
        pt.wtq_ci_high != null ? Number((pt.wtq_ci_high * corrScale).toFixed(1)) : undefined,
      ctq_lbft:
        pt.ctq_lbft != null ? Number((pt.ctq_lbft * corrScale).toFixed(1)) : undefined,
    }));

    return enrichInterpolatedDynoPoints(scaledInput, acceptedWhpLimit).map((pt) => {
      const targ = targetMap.get(pt.rpm);
      const baseSample = pinnedBaseline
        ? sampleBaselineAtRpm(pinnedBaseline.dyno_smooth_50rpm, pt.rpm, baseCorrScale)
        : null;
      return {
        ...pt,
        whpCiRange: [pt.whp_ci_low, pt.whp_ci_high] as [number, number],
        wtqCiRange: [pt.wtq_ci_low, pt.wtq_ci_high] as [number, number],
        aiTargetWhp: targ ? Number((targ.target_whp * corrScale).toFixed(1)) : null,
        aiTargetWtq: targ ? Number((targ.target_wtq_lbft * corrScale).toFixed(1)) : null,
        baseWhp: baseSample ? baseSample.whp : null,
        baseWtq: baseSample ? baseSample.wtq : null,
        deltaWhp: baseSample ? Number((pt.whp - baseSample.whp).toFixed(1)) : null,
        deltaWtq: baseSample ? Number((pt.wtq_lbft - baseSample.wtq).toFixed(1)) : null,
      };
    });
  }, [dyno_smooth_50rpm, acceptedWhpLimit, aiTargetCurve, corrScale, pinnedBaseline, baseCorrScale]);

  const enrichedBins = useMemo(() => {
    const scaledBins = dyno_bins.map((b) => ({
      ...b,
      whp: Number((b.whp * corrScale).toFixed(1)),
      whp_ci_low: Number((b.whp_ci_low * corrScale).toFixed(1)),
      whp_ci_high: Number((b.whp_ci_high * corrScale).toFixed(1)),
      bhp: Number((b.bhp * corrScale).toFixed(1)),
      wtq_lbft: b.wtq_lbft != null ? Number((b.wtq_lbft * corrScale).toFixed(1)) : undefined,
      wtq_ci_low:
        b.wtq_ci_low != null ? Number((b.wtq_ci_low * corrScale).toFixed(1)) : undefined,
      wtq_ci_high:
        b.wtq_ci_high != null ? Number((b.wtq_ci_high * corrScale).toFixed(1)) : undefined,
      ctq_lbft: b.ctq_lbft != null ? Number((b.ctq_lbft * corrScale).toFixed(1)) : undefined,
    }));
    return enrichDynoBins(scaledBins, acceptedWhpLimit);
  }, [dyno_bins, acceptedWhpLimit, corrScale]);

  const scaledScatter = useMemo(() => {
    if (!showWotScatter || !data.wot_scatter_samples?.length) return [];
    return data.wot_scatter_samples.slice(0, 160).map((s) => ({
      ...s,
      whp: Number((s.whp * corrScale).toFixed(1)),
      wtq_lbft: Number((s.wtq_lbft * corrScale).toFixed(1)),
    }));
  }, [showWotScatter, data.wot_scatter_samples, corrScale]);

  const peakPoint = useMemo(() => {
    const baseSmooth =
      enrichedSmooth.find((p) => Math.abs(p.rpm - c.peak_rpm) <= 25) ||
      enrichedSmooth.reduce(
        (best, cur) => (cur.whp > (best?.whp ?? -Infinity) ? cur : best),
        enrichedSmooth[0]
      );
    if (!baseSmooth) return undefined;
    const matchBin = enrichedBins.find((b) => Math.abs(b.rpm - c.peak_rpm) <= 25);
    const authWhp = Number((c.peak_whp * corrScale).toFixed(1));
    const authWtq =
      matchBin?.wtq_lbft !== undefined
        ? matchBin.wtq_lbft
        : Number(hpToTorqueLbFt(authWhp, c.peak_rpm).toFixed(1));
    const authCapWtq = Number(hpToTorqueLbFt(acceptedWhpLimit, c.peak_rpm).toFixed(1));
    const baseAtPeak = pinnedBaseline
      ? sampleBaselineAtRpm(pinnedBaseline.dyno_smooth_50rpm, c.peak_rpm, baseCorrScale)
      : null;
    return {
      ...baseSmooth,
      rpm: c.peak_rpm,
      whp: authWhp,
      whp_ci_low: matchBin ? matchBin.whp_ci_low : baseSmooth.whp_ci_low,
      whp_ci_high: matchBin ? matchBin.whp_ci_high : baseSmooth.whp_ci_high,
      bhp: matchBin ? matchBin.bhp : Number((c.peak_bhp_rounded * corrScale).toFixed(1)),
      wtq_lbft: authWtq,
      cap_wtq_lbft: authCapWtq,
      delta_cap_wtq_lbft: Number((authCapWtq - authWtq).toFixed(1)),
      p_spec_w_kg: c.peak_spec_w_kg,
      baseWhp: baseAtPeak ? baseAtPeak.whp : baseSmooth.baseWhp,
      baseWtq: baseAtPeak ? baseAtPeak.wtq : baseSmooth.baseWtq,
      deltaWhp: baseAtPeak ? Number((authWhp - baseAtPeak.whp).toFixed(1)) : baseSmooth.deltaWhp,
      deltaWtq: baseAtPeak ? Number((authWtq - baseAtPeak.wtq).toFixed(1)) : baseSmooth.deltaWtq,
    };
  }, [
    enrichedSmooth,
    enrichedBins,
    c.peak_rpm,
    c.peak_whp,
    c.peak_bhp_rounded,
    c.peak_spec_w_kg,
    corrScale,
    acceptedWhpLimit,
    pinnedBaseline,
    baseCorrScale,
  ]);

  const activeReadoutPoint = useMemo(() => {
    if (hoverRpm !== null) {
      let best = enrichedSmooth[0];
      let bestDist = Infinity;
      for (const p of enrichedSmooth) {
        const d = Math.abs(p.rpm - hoverRpm);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      if (best) return { point: best, isHover: true };
    }
    return { point: peakPoint, isHover: false };
  }, [hoverRpm, enrichedSmooth, peakPoint]);

  const peakTorquePoint = useMemo(() => {
    if (!enrichedSmooth.length) return undefined;
    const populatedBins = enrichedBins.filter((b) => b.sample_count >= 5);
    const binPool = populatedBins.length > 0 ? populatedBins : enrichedBins;
    let bestBin = binPool[0];
    for (const b of binPool) {
      if (b.wtq_lbft > (bestBin?.wtq_lbft ?? -Infinity)) {
        bestBin = b;
      }
    }
    if (bestBin) {
      const smoothMatch = enrichedSmooth.find((p) => Math.abs(p.rpm - bestBin.rpm) <= 25);
      return smoothMatch
        ? { ...smoothMatch, rpm: bestBin.rpm, wtq_lbft: bestBin.wtq_lbft }
        : { rpm: bestBin.rpm, whp: bestBin.whp, wtq_lbft: bestBin.wtq_lbft };
    }
    return enrichedSmooth.reduce(
      (best, cur) => (cur.wtq_lbft > (best?.wtq_lbft ?? -Infinity) ? cur : best),
      enrichedSmooth[0]
    );
  }, [enrichedSmooth, enrichedBins]);

  // Unified numeric Y-axis domain so WHP (left) and Wheel Torque lb-ft (right) cross naturally at 5,252 RPM
  const sharedDualDomain = useMemo<[number, number]>(() => {
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const p of enrichedSmooth) {
      minVal = Math.min(minVal, p.whp_ci_low, p.whp);
      maxVal = Math.max(maxVal, p.whp_ci_high, p.whp);
      if (showTorqueCurve || teamTorqueMode) {
        minVal = Math.min(minVal, p.wtq_lbft);
        maxVal = Math.max(maxVal, p.wtq_lbft);
      }
      if (showCrankBhp && !teamTorqueMode) {
        maxVal = Math.max(maxVal, p.bhp);
      }
      if (teamTorqueMode) {
        minVal = Math.min(minVal, p.cap_wtq_lbft);
        maxVal = Math.max(maxVal, p.cap_wtq_lbft, acceptedWhpLimit * 1.04);
      }
      if (p.baseWhp !== null) {
        minVal = Math.min(minVal, p.baseWhp);
        maxVal = Math.max(maxVal, p.baseWhp);
      }
      if ((showTorqueCurve || teamTorqueMode) && p.baseWtq !== null) {
        minVal = Math.min(minVal, p.baseWtq);
        maxVal = Math.max(maxVal, p.baseWtq);
      }
    }
    for (const s of scaledScatter) {
      minVal = Math.min(minVal, s.whp);
      maxVal = Math.max(maxVal, s.whp);
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return [0, 400];
    const floor = Math.max(0, Math.floor((minVal - 15) / 20) * 20);
    const ceil = Math.max(floor + 60, Math.ceil((maxVal + 15) / 20) * 20);
    return [floor, ceil];
  }, [enrichedSmooth, scaledScatter, showTorqueCurve, showCrankBhp, teamTorqueMode, acceptedWhpLimit]);

  const has5252Crossover = useMemo(() => {
    if (!enrichedSmooth.length) return false;
    const minR = enrichedSmooth[0].rpm;
    const maxR = enrichedSmooth[enrichedSmooth.length - 1].rpm;
    return minR <= 5300 && maxR >= 5200;
  }, [enrichedSmooth]);

  const dispPowerbandAvgWhp = c.nasa_6pt_whp * corrScale;
  const isExceedingCap = c.peak_whp * corrScale > acceptedWhpLimit + 0.4;

  const isChartVisible =
    (!teamTorqueMode && officialView === 'chart') ||
    (teamTorqueMode && (teamView === 'dual' || teamView === 'envelope'));

  const handleChartMouseMove = (state: unknown) => {
    const st = state as { activeLabel?: number | string } | null;
    const lbl = Number(st?.activeLabel);
    if (Number.isFinite(lbl) && lbl > 0) {
      setHoverRpm(lbl);
    }
  };

  const handleChartMouseLeave = () => {
    setHoverRpm(null);
  };

  const lapWindowStamp = data.lap_window_label || `${data.flying_laps_count} Flying Laps`;

  const readoutPt = activeReadoutPoint.point;
  const readoutMph4 = readoutPt ? estimate4thGearMph(readoutPt.rpm, data) : 0;

  return (
    <div className="impound-panel p-5 sm:p-6 flex flex-col">
      {/* Row 1: Title + Clean Primary Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h3 className="text-lg sm:text-xl font-bold text-[#F8FAFC]">
              {teamTorqueMode
                ? 'Cap Optimizer — Wheel HP, Torque & Headroom Envelope'
                : 'Wheel Horsepower & Torque Dyno'}
            </h3>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300">
              {modeMeta.fullName} ({resolveCorrectionFactor(c, correctionMode).toFixed(3)}x)
            </span>
            {teamTorqueMode && (
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-sky-300">
                CAP CALIBRATION MODE
              </span>
            )}
            {cfOutOfBounds && (
              <span
                title="High-altitude weather correction factor (>7%). Switch Weather Correction Standard above to Uncorr to view raw trackside power."
                className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                High-Altitude Adjustment
              </span>
            )}
          </div>
          <p className="text-sm text-[#94A3B8] mt-1">
            {data.wot_samples.toLocaleString()} full-throttle data points &bull; {lapWindowStamp} &bull;{' '}
            {data.track_name}
          </p>
        </div>

        {/* Clean Right Toolbar: View Switcher + Dynojet CSV + Full CSV + Chart Options Sub-Menu */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher */}
          {!teamTorqueMode ? (
            <div className="inline-flex rounded-lg bg-[#0C1017] p-0.5 border border-[#2C3A4E]">
              <button
                type="button"
                onClick={() => setOfficialView('chart')}
                className={`px-3 py-1.5 rounded-md text-sm font-semibold cursor-pointer transition-colors ${
                  officialView === 'chart' ? 'bg-[#1E293B] text-[#F1F5F9]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Graph
              </button>
              <button
                type="button"
                onClick={() => setOfficialView('table')}
                className={`px-3 py-1.5 rounded-md text-sm font-semibold cursor-pointer transition-colors ${
                  officialView === 'table' ? 'bg-[#1E293B] text-[#F1F5F9]' : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                RPM Table
              </button>
            </div>
          ) : (
            <div className="inline-flex rounded-lg bg-[#0C1017] p-0.5 border border-[#2C3A4E]">
              <button
                type="button"
                onClick={() => setTeamView('dual')}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold cursor-pointer ${
                  teamView === 'dual'
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                WHP + Torque
              </button>
              <button
                type="button"
                onClick={() => setTeamView('envelope')}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold cursor-pointer ${
                  teamView === 'envelope'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                Headroom
              </button>
              <button
                type="button"
                onClick={() => setTeamView('table')}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold cursor-pointer ${
                  teamView === 'table'
                    ? 'bg-[#1E293B] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#E2E8F0]'
                }`}
              >
                Table
              </button>
            </div>
          )}

          {/* 1-Click Dynojet WinPEP Compatible CSV Download (Visible on Free -> Opens Upgrade Modal) */}
          <button
            id="btn-dynojet-winpep-csv"
            type="button"
            onClick={() => {
              if (!canExport) {
                openUpgradeModal('consumer', 'export_download');
                return;
              }
              downloadDynojetWinpepCsv(data, {
                correctionMode,
              });
            }}
            title={`Download clean Dynojet WinPEP-compatible CSV (Engine Speed, Power, Torque in ${modeMeta.shortLabel}) for Excel & series spreadsheets`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 cursor-pointer transition-colors"
          >
            {!canExport ? (
              <Lock className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <FileSpreadsheet className="w-4 h-4 text-amber-300" />
            )}
            Dynojet CSV
          </button>

          {/* 1-Click Full 50-RPM Engineering CSV Download (Visible on Free -> Opens Upgrade Modal) */}
          <button
            id="btn-full-50rpm-csv"
            type="button"
            onClick={() => {
              if (!canExport) {
                openUpgradeModal('consumer', 'export_download');
                return;
              }
              downloadDyno50RpmCsv(data, {
                teamTorqueMode,
                acceptedWhpLimit,
                correctionMode,
              });
            }}
            title="Download full 50-RPM WHP & Torque engineering table with SAE/STD/DIN/Uncorrected & 95% CI"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-[#0C1017] hover:bg-[#182232] border border-[#2C3A4E] text-emerald-300 cursor-pointer transition-colors"
          >
            {!canExport ? <Lock className="w-3.5 h-3.5" /> : <Download className="w-4 h-4" />}
            Full CSV
          </button>

          {/* Sub-Menu Toggle for Overlays & Baseline Pin */}
          <button
            id="toggle-chart-options-btn"
            type="button"
            onClick={() => setShowChartOptions((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors cursor-pointer ${
              showChartOptions ||
              pinnedBaseline ||
              showWotScatter ||
              showCrankBhp ||
              !showTorqueCurve
                ? 'bg-[#172234] border-sky-500/50 text-sky-200'
                : 'bg-[#0C1017] hover:bg-[#17202E] border-[#2C3A4E] text-[#CBD5E1]'
            }`}
          >
            <Sliders className="w-4 h-4 text-sky-400" />
            <span>Chart Options</span>
            {showChartOptions ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Sub-Menu: Curve Overlays & A/B Baseline Comparison */}
      {showChartOptions && (
        <div className="mb-3.5 rounded-xl border border-slate-800 bg-[#0A0E15] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {!teamTorqueMode && officialView === 'chart' && (
                canViewTorque ? (
                  <label className="flex items-center gap-2 text-sm text-[#CBD5E1] cursor-pointer select-none px-3 py-1.5 rounded-lg bg-[#0C1017] border border-[#2C3A4E]">
                    <input
                      type="checkbox"
                      checked={showTorqueCurve}
                      onChange={(e) => setShowTorqueCurve(e.target.checked)}
                      className="accent-sky-400 w-4 h-4"
                    />
                    Show Wheel Torque Curve (lb-ft)
                  </label>
                ) : (
                  <button
                    type="button"
                    onClick={() => openUpgradeModal('consumer', 'torque_curve')}
                    className="inline-flex items-center gap-2 text-sm text-sky-300 hover:text-sky-200 cursor-pointer px-3 py-1.5 rounded-lg bg-[#0C1017] border border-sky-500/35"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Unlock Wheel Torque Curve (lb-ft)
                  </button>
                )
              )}

              {isChartVisible && (data.wot_scatter_samples?.length ?? 0) > 0 && (
                <label className="flex items-center gap-2 text-sm text-[#CBD5E1] cursor-pointer select-none px-3 py-1.5 rounded-lg bg-[#0C1017] border border-[#2C3A4E]">
                  <input
                    type="checkbox"
                    checked={showWotScatter}
                    onChange={(e) => setShowWotScatter(e.target.checked)}
                    className="accent-amber-400 w-4 h-4"
                  />
                  Show Individual Pull Dots (by Gear)
                </label>
              )}

              {!teamTorqueMode && officialView === 'chart' && (
                <label className="flex items-center gap-2 text-sm text-[#CBD5E1] cursor-pointer select-none px-3 py-1.5 rounded-lg bg-[#0C1017] border border-[#2C3A4E]">
                  <input
                    type="checkbox"
                    checked={showCrankBhp}
                    onChange={(e) => setShowCrankBhp(e.target.checked)}
                    className="accent-sky-400 w-4 h-4"
                  />
                  Show Est. Engine Crank HP
                </label>
              )}
            </div>

            {/* Pin A/B Baseline Overlay */}
            <div>
              {!pinnedBaseline ? (
                <button
                  type="button"
                  onClick={onPinBaseline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-[#0C1017] hover:bg-[#17202E] border border-[#2C3A4E] text-[#CBD5E1] cursor-pointer transition-colors"
                >
                  <Pin className="w-4 h-4 text-amber-400" />
                  Pin Curve to Compare Another Run
                </button>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-lg bg-indigo-950/45 border border-indigo-400/45 px-3 py-1.5 text-sm">
                  <GitCompareArrows className="w-4 h-4 text-indigo-300 shrink-0" />
                  <span className="font-mono text-indigo-200 max-w-[200px] truncate" title={pinnedBaseline.label}>
                    Comparing vs {pinnedBaseline.label}
                  </span>
                  <button
                    type="button"
                    onClick={onPinBaseline}
                    className="px-2 py-0.5 rounded bg-indigo-500/25 hover:bg-indigo-500/40 text-xs font-semibold text-indigo-100 cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={onClearBaseline}
                    title="Clear comparison curve"
                    className="text-indigo-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Target WHP Cap Control Bar (Shift+T Cap Optimizer Mode) */}
      {teamTorqueMode && (
        <div className="mb-3 p-3 rounded-lg bg-[#0B111A] border border-sky-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
              <Target className="w-4 h-4 text-emerald-400" />
              Target WHP Cap:
            </div>
            <div className="flex items-center">
              <button
                type="button"
                aria-label="Decrease target WHP cap by 1"
                onClick={() => onChangeAcceptedWhpLimit(Math.max(80, acceptedWhpLimit - 1))}
                className="px-2.5 py-1 bg-[#162030] hover:bg-[#1E2C42] border border-[#2E4059] rounded-l text-xs font-mono cursor-pointer"
              >
                -
              </button>
              <input
                id="accepted-whp-limit-input"
                type="number"
                step={1}
                min={80}
                max={1200}
                value={acceptedWhpLimit}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!Number.isNaN(v) && v >= 50) {
                    onChangeAcceptedWhpLimit(Math.round(v));
                  }
                }}
                className="impound-input rounded-none border-x-0 text-center font-mono text-xs font-bold text-emerald-300 py-1 w-20"
              />
              <button
                type="button"
                aria-label="Increase target WHP cap by 1"
                onClick={() => onChangeAcceptedWhpLimit(Math.min(1200, acceptedWhpLimit + 1))}
                className="px-2.5 py-1 bg-[#162030] hover:bg-[#1E2C42] border border-[#2E4059] rounded-r text-xs font-mono cursor-pointer"
              >
                +
              </button>
            </div>
            <span className="text-xs font-mono text-[#94A3B8]">WHP</span>
            <button
              type="button"
              onClick={() => onChangeAcceptedWhpLimit(Math.round(c.peak_whp * corrScale))}
              className="px-2.5 py-1 rounded text-xs font-mono bg-[#141D2B] hover:bg-[#1C283B] border border-[#2B3B52] text-[#CBD5E1] cursor-pointer"
            >
              Match Session Peak ({Math.round(c.peak_whp * corrScale)} WHP)
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <Sliders className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>
              Ceiling Curve:{' '}
              <code className="font-mono text-emerald-300">
                T_cap(RPM) = {acceptedWhpLimit} &times; 5252 / RPM
              </code>
            </span>
          </div>
        </div>
      )}

      {/* Stationary Crosshair Readout Strip (Always Shows Both WHP & Torque) */}
      {isChartVisible && readoutPt && (
        <div className="mb-3 rounded-lg border border-[#1E2B3E] bg-[#0C1017] px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-sm font-mono">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span
              className={`px-2 py-0.5 rounded text-xs font-bold tracking-wider ${
                activeReadoutPoint.isHover
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              }`}
            >
              {activeReadoutPoint.isHover ? 'HOVER' : 'PEAK WHP'}
            </span>

            <span>
              <span className="text-[#94A3B8]">RPM:</span>{' '}
              <strong className="text-[#F8FAFC]">{readoutPt.rpm.toLocaleString()}</strong>{' '}
              <span className="text-[#64748B]">(~{readoutMph4.toFixed(0)} mph in 4th)</span>
            </span>

            <span>
              <span className="text-[#94A3B8]">Wheel HP:</span>{' '}
              <strong className="text-amber-400">{readoutPt.whp.toFixed(1)} WHP</strong>
              {readoutPt.deltaWhp !== null && (
                <span
                  className={`ml-1.5 font-semibold ${
                    readoutPt.deltaWhp >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  ({readoutPt.deltaWhp >= 0 ? '+' : ''}
                  {readoutPt.deltaWhp.toFixed(1)})
                </span>
              )}
            </span>

            {canViewTorque ? (
              <span>
                <span className="text-[#94A3B8]">Torque:</span>{' '}
                <strong className="text-sky-300">{readoutPt.wtq_lbft.toFixed(1)} lb-ft</strong>
                {readoutPt.deltaWtq !== null && (
                  <span
                    className={`ml-1.5 font-semibold ${
                      readoutPt.deltaWtq >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    ({readoutPt.deltaWtq >= 0 ? '+' : ''}
                    {readoutPt.deltaWtq.toFixed(1)})
                  </span>
                )}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => openUpgradeModal('consumer', 'torque_curve')}
                className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>Torque: Pro</span>
              </button>
            )}

            <span className="hidden lg:inline">
              <span className="text-[#94A3B8]">95% CI:</span>{' '}
              <span className="text-[#CBD5E1]">
                {readoutPt.whp_ci_low.toFixed(1)}&ndash;{readoutPt.whp_ci_high.toFixed(1)} WHP
              </span>
            </span>

            {!teamTorqueMode ? (
              showCrankBhp && (
                <span>
                  <span className="text-[#94A3B8]">Est. Crank:</span>{' '}
                  <span className="text-[#E2E8F0]">{readoutPt.bhp.toFixed(1)} BHP</span>
                </span>
              )
            ) : (
              <span>
                <span className="text-[#64748B]">vs Cap:</span>{' '}
                <strong
                  className={
                    readoutPt.delta_wtq_to_cap < -0.4 ? 'text-red-400' : 'text-emerald-300'
                  }
                >
                  {readoutPt.delta_wtq_to_cap >= 0 ? '+' : ''}
                  {readoutPt.delta_wtq_to_cap.toFixed(1)} lb-ft
                </strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            {showWotScatter && (
              <div className="flex items-center gap-2.5 text-[#94A3B8]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-sky-400" /> 3rd
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> 4th
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> 5th
                </span>
              </div>
            )}
            <strong
              className={modeMeta.stampColorClass}
              title={`${modeMeta.fullName} — ${modeMeta.refAtmosphere}`}
            >
              {formatCorrectionStamp(c, correctionMode)}
            </strong>
          </div>
        </div>
      )}

      {/* ==================== 1. PRIMARY DYNO VIEW (DUAL WHP + WHEEL TORQUE) ==================== */}
      {!teamTorqueMode && officialView === 'chart' && (
        <div className="space-y-2">
          <div className="h-80 sm:h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                syncId="trackdyno-rpm"
                data={enrichedSmooth}
                onMouseMove={handleChartMouseMove}
                onMouseLeave={handleChartMouseLeave}
                margin={{ top: 10, right: showTorqueCurve ? 12 : 18, bottom: 8, left: 2 }}
              >
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                <XAxis
                  dataKey="rpm"
                  type="number"
                  domain={['dataMin - 100', 'dataMax + 100']}
                  tickFormatter={(v) => `${v}`}
                  stroke="#94A3B8"
                  tick={{ fontSize: 13, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  yAxisId="hp"
                  domain={showTorqueCurve ? sharedDualDomain : ['auto', 'auto']}
                  stroke="#F59E0B"
                  tick={{ fontSize: 13, fontFamily: 'JetBrains Mono' }}
                  width={54}
                  label={{
                    value: modeMeta.axisLabel,
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#F59E0B',
                    fontSize: 12,
                  }}
                />
                {showTorqueCurve && (
                  <YAxis
                    yAxisId="tq"
                    orientation="right"
                    domain={sharedDualDomain}
                    stroke="#38BDF8"
                    tick={{ fontSize: 13, fontFamily: 'JetBrains Mono' }}
                    width={56}
                    label={{
                      value: modeMeta.torqueAxisLabel,
                      angle: 90,
                      position: 'insideRight',
                      fill: '#38BDF8',
                      fontSize: 12,
                    }}
                  />
                )}
                <Tooltip
                  content={() => null}
                  cursor={{ stroke: '#F59E0B', strokeWidth: 1.2, strokeDasharray: '3 3' }}
                  isAnimationActive={false}
                />
                <Legend
                  verticalAlign="bottom"
                  wrapperStyle={{ fontSize: '13px', fontFamily: 'Inter', paddingTop: '10px' }}
                />

                {/* Classic 5,252 RPM WHP = Torque Crossover Reference */}
                {showTorqueCurve && has5252Crossover && (
                  <ReferenceLine
                    yAxisId="hp"
                    x={5252}
                    stroke="#475569"
                    strokeDasharray="3 3"
                    strokeWidth={1.1}
                    label={{
                      value: '5,252 RPM (HP = TQ)',
                      position: 'insideTopRight',
                      fill: '#94A3B8',
                      fontSize: 10,
                    }}
                  />
                )}

                {/* Optional Raw WOT Pull Scatter Behind Curve */}
                {scaledScatter.map((s, idx) => (
                  <ReferenceDot
                    key={`sc-pub-${idx}`}
                    yAxisId="hp"
                    x={s.rpm}
                    y={s.whp}
                    r={2.4}
                    fill={gearScatterColor(s.gear)}
                    fillOpacity={0.42}
                    stroke="none"
                    ifOverflow="hidden"
                  />
                ))}

                {/* WHP Repeatability Range Shaded Area */}
                <Area
                  yAxisId="hp"
                  type="monotone"
                  dataKey="whpCiRange"
                  name="WHP 95% CI"
                  stroke="none"
                  fill="#F59E0B"
                  fillOpacity={0.14}
                  isAnimationActive={false}
                />

                {/* Torque Repeatability Range Shaded Area */}
                {showTorqueCurve && (
                  <Area
                    yAxisId="tq"
                    type="monotone"
                    dataKey="wtqCiRange"
                    name="Torque 95% CI"
                    stroke="none"
                    fill="#38BDF8"
                    fillOpacity={0.11}
                    isAnimationActive={false}
                  />
                )}

                {/* Powerband Mean Reference Line */}
                <ReferenceLine
                  yAxisId="hp"
                  y={dispPowerbandAvgWhp}
                  stroke="#10B981"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                  label={{
                    value: `Powerband Avg: ${dispPowerbandAvgWhp.toFixed(1)} WHP`,
                    position: 'insideBottomRight',
                    fill: '#6EE7B7',
                    fontSize: 11,
                    style: {
                      paintOrder: 'stroke',
                      stroke: '#0A0D12',
                      strokeWidth: 4,
                      strokeLinejoin: 'round',
                    },
                  }}
                />

                {/* Pinned A/B Baseline Ghost Curves */}
                {pinnedBaseline && (
                  <>
                    <Line
                      yAxisId="hp"
                      type="monotone"
                      dataKey="baseWhp"
                      name={`Baseline WHP (${pinnedBaseline.label})`}
                      stroke="#818CF8"
                      strokeWidth={2.1}
                      strokeDasharray="6 4"
                      dot={false}
                      connectNulls
                      isAnimationActive={false}
                    />
                    {showTorqueCurve && (
                      <Line
                        yAxisId="tq"
                        type="monotone"
                        dataKey="baseWtq"
                        name="Baseline Torque"
                        stroke="#64748B"
                        strokeWidth={1.8}
                        strokeDasharray="4 4"
                        dot={false}
                        connectNulls
                        isAnimationActive={false}
                      />
                    )}
                  </>
                )}

                {/* Optional Crank BHP Curve */}
                {showCrankBhp && (
                  <Line
                    yAxisId="hp"
                    type="monotone"
                    dataKey="bhp"
                    name="Est. Crank BHP"
                    stroke="#94A3B8"
                    strokeWidth={1.8}
                    strokeDasharray="4 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                )}

                {/* Wheel Torque Curve (Equal Co-Star) */}
                {showTorqueCurve && (
                  <Line
                    yAxisId="tq"
                    type="monotone"
                    dataKey="wtq_lbft"
                    name="Wheel Torque (lb-ft)"
                    stroke="#38BDF8"
                    strokeWidth={2.85}
                    dot={false}
                    isAnimationActive={false}
                  />
                )}

                {/* Wheel HP Curve */}
                <Line
                  yAxisId="hp"
                  type="monotone"
                  dataKey="whp"
                  name="Wheel HP (WHP)"
                  stroke="#F59E0B"
                  strokeWidth={3}
                  dot={false}
                  isAnimationActive={false}
                />

                {/* Peak Wheel Torque Marker */}
                {showTorqueCurve && peakTorquePoint && (
                  <ReferenceDot
                    yAxisId="tq"
                    x={peakTorquePoint.rpm}
                    y={peakTorquePoint.wtq_lbft}
                    r={5.5}
                    fill="#38BDF8"
                    stroke="#0A0D12"
                    strokeWidth={2}
                  />
                )}

                {/* Peak WHP Marker */}
                {peakPoint && (
                  <ReferenceDot
                    yAxisId="hp"
                    x={peakPoint.rpm}
                    y={peakPoint.whp}
                    r={6}
                    fill="#FBBF24"
                    stroke="#0A0D12"
                    strokeWidth={2}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {!teamTorqueMode && officialView === 'table' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">
              {correctionMode === 'uncorrected'
                ? `Trackside Uncorrected WHP & Torque Schedule (${c.air_density_kg_m3.toFixed(3)} kg/m³)`
                : `${modeMeta.fullName} WHP & Torque Schedule — ${modeMeta.refAtmosphere} (CF ${activeCf.toFixed(4)})`}
            </span>
            <div className="inline-flex rounded bg-[#0C1017] p-0.5 border border-[#2C3A4E] text-xs">
              <button
                type="button"
                onClick={() => setTableGranularity('250rpm')}
                className={`px-2.5 py-0.5 rounded font-mono cursor-pointer ${
                  tableGranularity === '250rpm' ? 'bg-[#1E293B] text-[#F1F5F9]' : 'text-[#94A3B8]'
                }`}
              >
                250-RPM Bins
              </button>
              <button
                type="button"
                onClick={() => setTableGranularity('50rpm')}
                className={`px-2.5 py-0.5 rounded font-mono cursor-pointer ${
                  tableGranularity === '50rpm' ? 'bg-[#1E293B] text-[#F1F5F9]' : 'text-[#94A3B8]'
                }`}
              >
                50-RPM Grid
              </button>
            </div>
          </div>

          <div className="h-80 sm:h-96 overflow-y-auto border border-[#1F2937] rounded-md bg-[#0C1017]">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-[#141B26] text-[#94A3B8] border-b border-[#2C3A4E]">
                <tr>
                  <th className="py-2 px-3">Engine RPM</th>
                  <th className="py-2 px-3">Wheel HP</th>
                  <th className="py-2 px-3">Wheel Torque</th>
                  {pinnedBaseline && <th className="py-2 px-3">&Delta;WHP / &Delta;TQ</th>}
                  <th className="py-2 px-3">WHP 95% CI</th>
                  <th className="py-2 px-3">Torque 95% CI</th>
                  <th className="py-2 px-3">Est. Crank</th>
                  <th className="py-2 px-3">4th Gear MPH</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2230]">
                {(tableGranularity === '250rpm' ? enrichedBins : enrichedSmooth).map((row) => {
                  const isPeakWhp =
                    peakPoint &&
                    (tableGranularity === '250rpm'
                      ? Math.abs(row.rpm - peakPoint.rpm) <= 10
                      : Math.abs(row.rpm - peakPoint.rpm) <= 25);
                  const isPeakWtq =
                    peakTorquePoint &&
                    (tableGranularity === '250rpm'
                      ? Math.abs(row.rpm - peakTorquePoint.rpm) <= 10
                      : Math.abs(row.rpm - peakTorquePoint.rpm) <= 25);
                  const baseS = pinnedBaseline
                    ? sampleBaselineAtRpm(pinnedBaseline.dyno_smooth_50rpm, row.rpm, baseCorrScale)
                    : null;
                  const dWhp = baseS ? row.whp - baseS.whp : null;
                  const dWtq = baseS ? row.wtq_lbft - baseS.wtq : null;
                  return (
                    <tr
                      key={row.rpm}
                      className={
                        isPeakWhp
                          ? 'bg-amber-500/15 text-amber-200'
                          : isPeakWtq
                            ? 'bg-sky-500/10 text-sky-100'
                            : 'text-[#CBD5E1]'
                      }
                    >
                      <td className="py-1.5 px-3 font-semibold whitespace-nowrap">
                        {row.rpm.toLocaleString()}
                        {isPeakWhp ? ' • PK HP' : ''}
                        {isPeakWtq ? ' • PK TQ' : ''}
                      </td>
                      <td className="py-1.5 px-3 font-bold text-amber-400 whitespace-nowrap">
                        {row.whp.toFixed(1)} WHP
                      </td>
                      <td className="py-1.5 px-3 font-bold text-sky-300 whitespace-nowrap">
                        {canViewTorque ? (
                          `${row.wtq_lbft.toFixed(1)} lb-ft`
                        ) : (
                          <button
                            type="button"
                            onClick={() => openUpgradeModal('consumer', 'torque_curve')}
                            className="inline-flex items-center gap-1 text-xs text-sky-300/80 hover:text-sky-200 cursor-pointer"
                          >
                            <Lock className="w-3 h-3" /> Pro
                          </button>
                        )}
                      </td>
                      {pinnedBaseline && (
                        <td
                          className={`py-1.5 px-3 font-semibold whitespace-nowrap ${
                            dWhp === null
                              ? 'text-[#64748B]'
                              : dWhp >= 0
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                          }`}
                        >
                          {dWhp === null
                            ? '—'
                            : canViewTorque && dWtq !== null
                              ? `${dWhp >= 0 ? '+' : ''}${dWhp.toFixed(1)} HP / ${dWtq >= 0 ? '+' : ''}${dWtq.toFixed(1)} lb-ft`
                              : `${dWhp >= 0 ? '+' : ''}${dWhp.toFixed(1)} HP`}
                        </td>
                      )}
                      <td className="py-1.5 px-3 text-[#94A3B8] whitespace-nowrap">
                        [{row.whp_ci_low.toFixed(1)}, {row.whp_ci_high.toFixed(1)}]
                      </td>
                      <td className="py-1.5 px-3 text-[#94A3B8] whitespace-nowrap">
                        {canViewTorque ? `[${row.wtq_ci_low.toFixed(1)}, ${row.wtq_ci_high.toFixed(1)}]` : '—'}
                      </td>
                      <td className="py-1.5 px-3 text-[#E2E8F0] whitespace-nowrap">
                        {canViewTorque
                          ? `${row.bhp.toFixed(0)} BHP / ${row.ctq_lbft.toFixed(0)} lb-ft`
                          : `${row.bhp.toFixed(0)} BHP`}
                      </td>
                      <td className="py-1.5 px-3 text-[#94A3B8] whitespace-nowrap">
                        {estimate4thGearMph(row.rpm, data).toFixed(0)} mph
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== 2A. INTERNAL TEAM VIEW: DUAL WHP + TORQUE CURVE ==================== */}
      {teamTorqueMode && teamView === 'dual' && (
        <div className="h-80 sm:h-96 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              syncId="trackdyno-rpm"
              data={enrichedSmooth}
              onMouseMove={handleChartMouseMove}
              onMouseLeave={handleChartMouseLeave}
              margin={{ top: 10, right: 16, bottom: 10, left: 4 }}
            >
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis
                dataKey="rpm"
                type="number"
                domain={['dataMin - 100', 'dataMax + 100']}
                tickFormatter={(v) => `${v}`}
                stroke="#94A3B8"
                tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
              />
              <YAxis
                yAxisId="hp"
                domain={sharedDualDomain}
                stroke="#F59E0B"
                tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
                width={52}
                label={{
                  value: 'Wheel HP (WHP)',
                  angle: -90,
                  position: 'insideLeft',
                  fill: '#F59E0B',
                  fontSize: 12,
                }}
              />
              <YAxis
                yAxisId="tq"
                orientation="right"
                domain={sharedDualDomain}
                stroke="#38BDF8"
                tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
                width={56}
                label={{
                  value: 'Wheel Torque (lb-ft)',
                  angle: 90,
                  position: 'insideRight',
                  fill: '#38BDF8',
                  fontSize: 12,
                }}
              />
              <Tooltip
                content={() => null}
                cursor={{ stroke: '#F59E0B', strokeWidth: 1.2, strokeDasharray: '3 3' }}
                isAnimationActive={false}
              />
              <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Inter' }} />

              {has5252Crossover && (
                <ReferenceLine
                  yAxisId="hp"
                  x={5252}
                  stroke="#475569"
                  strokeDasharray="3 3"
                  strokeWidth={1.1}
                  label={{
                    value: '5,252 RPM',
                    position: 'insideBottomRight',
                    fill: '#64748B',
                    fontSize: 10,
                  }}
                />
              )}

              {scaledScatter.map((s, idx) => (
                <ReferenceDot
                  key={`sc-dual-${idx}`}
                  yAxisId="hp"
                  x={s.rpm}
                  y={s.whp}
                  r={2.3}
                  fill={gearScatterColor(s.gear)}
                  fillOpacity={0.38}
                  stroke="none"
                  ifOverflow="hidden"
                />
              ))}

              <Area
                yAxisId="hp"
                type="monotone"
                dataKey="whpCiRange"
                name="WHP 95% CI"
                stroke="none"
                fill="#F59E0B"
                fillOpacity={0.13}
                isAnimationActive={false}
              />

              <ReferenceLine
                yAxisId="hp"
                y={acceptedWhpLimit}
                stroke={isExceedingCap ? '#EF4444' : '#10B981'}
                strokeDasharray="6 4"
                strokeWidth={1.6}
                label={{
                  value: `Accepted WHP Limit: ${acceptedWhpLimit} WHP`,
                  position: 'insideTopLeft',
                  fill: isExceedingCap ? '#FCA5A5' : '#6EE7B7',
                  fontSize: 12,
                }}
              />

              {pinnedBaseline && (
                <>
                  <Line
                    yAxisId="hp"
                    type="monotone"
                    dataKey="baseWhp"
                    name="Baseline WHP"
                    stroke="#818CF8"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="tq"
                    type="monotone"
                    dataKey="baseWtq"
                    name="Baseline Torque"
                    stroke="#64748B"
                    strokeWidth={1.8}
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                </>
              )}

              <Line
                yAxisId="hp"
                type="monotone"
                dataKey="whp"
                name="Measured Wheel HP"
                stroke="#F59E0B"
                strokeWidth={2.75}
                dot={false}
                isAnimationActive={false}
              />

              <Line
                yAxisId="tq"
                type="monotone"
                dataKey="cap_wtq_lbft"
                name="Max Torque @ HP Limit (T_cap)"
                stroke="#10B981"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                isAnimationActive={false}
              />

              <Line
                yAxisId="tq"
                type="monotone"
                dataKey="wtq_lbft"
                name="Measured Wheel Torque"
                stroke="#38BDF8"
                strokeWidth={2.85}
                dot={false}
                isAnimationActive={false}
              />

              {showAiTargetOverlay && aiTargetCurve && (
                <>
                  <Line
                    yAxisId="hp"
                    type="monotone"
                    dataKey="aiTargetWhp"
                    name="AI Target WHP"
                    stroke="#C084FC"
                    strokeWidth={2.2}
                    strokeDasharray="6 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="tq"
                    type="monotone"
                    dataKey="aiTargetWtq"
                    name="AI Target Torque"
                    stroke="#A78BFA"
                    strokeWidth={2.5}
                    strokeDasharray="6 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ==================== 2B. INTERNAL TEAM VIEW: TORQUE HEADROOM ENVELOPE ==================== */}
      {teamTorqueMode && teamView === 'envelope' && (
        <div className="h-80 sm:h-96 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              syncId="trackdyno-rpm"
              data={enrichedSmooth}
              onMouseMove={handleChartMouseMove}
              onMouseLeave={handleChartMouseLeave}
              margin={{ top: 10, right: 24, bottom: 10, left: 4 }}
            >
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis
                dataKey="rpm"
                type="number"
                domain={['dataMin - 100', 'dataMax + 100']}
                tickFormatter={(v) => `${v}`}
                stroke="#94A3B8"
                tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
                label={{
                  value: 'Engine Speed (RPM)',
                  position: 'insideBottomRight',
                  offset: -4,
                  fill: '#64748B',
                  fontSize: 12,
                }}
              />
              <YAxis
                domain={['auto', 'auto']}
                stroke="#38BDF8"
                tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
                width={56}
                label={{
                  value: 'Wheel Torque (lb-ft)',
                  angle: -90,
                  position: 'insideLeft',
                  fill: '#38BDF8',
                  fontSize: 12,
                }}
              />
              <Tooltip
                content={() => null}
                cursor={{ stroke: '#38BDF8', strokeWidth: 1.2, strokeDasharray: '3 3' }}
                isAnimationActive={false}
              />
              <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Inter' }} />

              {scaledScatter.map((s, idx) => (
                <ReferenceDot
                  key={`sc-env-${idx}`}
                  x={s.rpm}
                  y={s.wtq_lbft}
                  r={2.3}
                  fill={gearScatterColor(s.gear)}
                  fillOpacity={0.38}
                  stroke="none"
                  ifOverflow="hidden"
                />
              ))}

              <Area
                type="monotone"
                dataKey="headroomBand"
                name="Untapped Torque Headroom"
                stroke="none"
                fill="#10B981"
                fillOpacity={0.18}
                isAnimationActive={false}
              />

              <Area
                type="monotone"
                dataKey="overCapBand"
                name="Exceeds HP Limit (Trim Torque)"
                stroke="none"
                fill="#EF4444"
                fillOpacity={0.3}
                isAnimationActive={false}
              />

              <Area
                type="monotone"
                dataKey="wtqCiRange"
                name="Torque 95% CI"
                stroke="none"
                fill="#38BDF8"
                fillOpacity={0.14}
                isAnimationActive={false}
              />

              {pinnedBaseline && (
                <Line
                  type="monotone"
                  dataKey="baseWtq"
                  name="Baseline Torque (lb-ft)"
                  stroke="#818CF8"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              )}

              <Line
                type="monotone"
                dataKey="cap_wtq_lbft"
                name={`Max Legal Torque @ ${acceptedWhpLimit} WHP`}
                stroke="#10B981"
                strokeWidth={2.2}
                strokeDasharray="6 4"
                dot={false}
                isAnimationActive={false}
              />

              <Line
                type="monotone"
                dataKey="wtq_lbft"
                name="Measured Wheel Torque (lb-ft)"
                stroke="#38BDF8"
                strokeWidth={3}
                dot={false}
                isAnimationActive={false}
              />

              {showAiTargetOverlay && aiTargetCurve && (
                <Line
                  type="monotone"
                  dataKey="aiTargetWtq"
                  name="AI Target Setup Torque (lb-ft)"
                  stroke="#A78BFA"
                  strokeWidth={2.6}
                  strokeDasharray="6 3"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ==================== PINNED A/B DELTA RIBBON SUB-CHART ==================== */}
      {isChartVisible && pinnedBaseline && (
        <div className="mt-2 pt-2 border-t border-[#1E293B]">
          <div className="flex items-center justify-between px-1 mb-1 text-[11px] font-mono text-[#94A3B8]">
            <span>
              A/B Delta Ribbon vs. <strong className="text-indigo-300">{pinnedBaseline.label}</strong>
            </span>
            <span>
              {showTorqueCurve || teamTorqueMode
                ? 'Amber = ΔWHP • Cyan = ΔTorque (lb-ft)'
                : 'Positive = Current Run Gains WHP over Baseline'}
            </span>
          </div>
          <div className="h-28 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                syncId="trackdyno-rpm"
                data={enrichedSmooth}
                onMouseMove={handleChartMouseMove}
                onMouseLeave={handleChartMouseLeave}
                margin={{ top: 6, right: 24, bottom: 4, left: 4 }}
              >
                <CartesianGrid stroke="#1A2434" strokeDasharray="3 3" />
                <XAxis
                  dataKey="rpm"
                  type="number"
                  domain={['dataMin - 100', 'dataMax + 100']}
                  tickFormatter={(v) => `${v}`}
                  stroke="#64748B"
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  stroke="#94A3B8"
                  width={52}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  tickFormatter={(v) => `${Number(v) > 0 ? '+' : ''}${Number(v).toFixed(0)}`}
                />
                <Tooltip
                  content={() => null}
                  cursor={{ stroke: '#818CF8', strokeWidth: 1.2, strokeDasharray: '3 3' }}
                  isAnimationActive={false}
                />
                <ReferenceLine y={0} stroke="#64748B" strokeWidth={1.2} />
                <Line
                  type="monotone"
                  dataKey="deltaWhp"
                  name="ΔWHP"
                  stroke="#F59E0B"
                  strokeWidth={2.2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
                {(showTorqueCurve || teamTorqueMode) && (
                  <Line
                    type="monotone"
                    dataKey="deltaWtq"
                    name="ΔTorque (lb-ft)"
                    stroke="#38BDF8"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ==================== 2C. INTERNAL TEAM VIEW: RPM TORQUE SETUP TABLE ==================== */}
      {teamTorqueMode && teamView === 'table' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">
              Compare measured Wheel Torque against the constant-power torque ceiling at{' '}
              <strong className="font-mono text-emerald-300">{acceptedWhpLimit} WHP</strong>:
            </span>
            <div className="inline-flex rounded bg-[#0C1017] p-0.5 border border-[#2C3A4E] text-xs">
              <button
                type="button"
                onClick={() => setTableGranularity('250rpm')}
                className={`px-2.5 py-0.5 rounded font-mono cursor-pointer ${
                  tableGranularity === '250rpm' ? 'bg-[#1E293B] text-[#F1F5F9]' : 'text-[#94A3B8]'
                }`}
              >
                250-RPM Bins
              </button>
              <button
                type="button"
                onClick={() => setTableGranularity('50rpm')}
                className={`px-2.5 py-0.5 rounded font-mono cursor-pointer ${
                  tableGranularity === '50rpm' ? 'bg-[#1E293B] text-[#F1F5F9]' : 'text-[#94A3B8]'
                }`}
              >
                50-RPM Grid
              </button>
            </div>
          </div>

          <div className="h-80 overflow-y-auto border border-[#1F2937] rounded-md bg-[#0C1017]">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-[#141B26] text-[#94A3B8] border-b border-[#2C3A4E]">
                <tr>
                  <th className="py-2 px-3">RPM</th>
                  <th className="py-2 px-3">Wheel HP</th>
                  <th className="py-2 px-3">HP vs. Cap</th>
                  <th className="py-2 px-3">Wheel Torque</th>
                  <th className="py-2 px-3">Max Torque @ Cap</th>
                  <th className="py-2 px-3">Available &Delta;Torque</th>
                  <th className="py-2 px-3">Setup Guidance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2230]">
                {(tableGranularity === '250rpm' ? enrichedBins : enrichedSmooth).map((row) => {
                  const overCap = row.delta_wtq_to_cap < -0.4;
                  const nearOptimal = Math.abs(row.delta_wtq_to_cap) <= 3.0 && !overCap;
                  return (
                    <tr
                      key={row.rpm}
                      className={
                        overCap
                          ? 'bg-red-950/30 text-red-200'
                          : nearOptimal
                            ? 'bg-emerald-950/25 text-emerald-100'
                            : 'text-[#CBD5E1]'
                      }
                    >
                      <td className="py-1.5 px-3 font-semibold">{row.rpm.toLocaleString()}</td>
                      <td className="py-1.5 px-3 font-bold text-amber-400">
                        {row.whp.toFixed(1)} WHP
                      </td>
                      <td
                        className={`py-1.5 px-3 ${
                          overCap ? 'text-red-400 font-bold' : 'text-[#94A3B8]'
                        }`}
                      >
                        {row.delta_whp_to_cap >= 0
                          ? `-${row.delta_whp_to_cap.toFixed(1)} WHP`
                          : `+${Math.abs(row.delta_whp_to_cap).toFixed(1)} OVER`}
                      </td>
                      <td className="py-1.5 px-3 font-bold text-sky-300">
                        {row.wtq_lbft.toFixed(1)} lb-ft
                      </td>
                      <td className="py-1.5 px-3 text-emerald-300">
                        {row.cap_wtq_lbft.toFixed(1)} lb-ft
                      </td>
                      <td
                        className={`py-1.5 px-3 font-bold ${
                          overCap
                            ? 'text-red-400'
                            : nearOptimal
                              ? 'text-emerald-300'
                              : 'text-sky-300'
                        }`}
                      >
                        {row.delta_wtq_to_cap >= 0 ? '+' : ''}
                        {row.delta_wtq_to_cap.toFixed(1)} lb-ft
                      </td>
                      <td className="py-1.5 px-3 font-sans">
                        {overCap ? (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-semibold">
                            Trim Power / Boost
                          </span>
                        ) : nearOptimal ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold">
                            At Flat-Power Ceiling
                          </span>
                        ) : (
                          <span className="text-sky-200">
                            Headroom (+{row.delta_wtq_to_cap.toFixed(0)} lb-ft)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
