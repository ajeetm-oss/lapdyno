import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileCheck2,
  FileSpreadsheet,
  Loader2,
  Mail,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { downloadDynoSheetPdf } from '../dynoSheetPdf';
import {
  CORRECTION_MODES_ORDER,
  downloadDyno50RpmCsv,
  downloadDynojetWinpepCsv,
  estimate4thGearMph,
  formatCorrectionStamp,
  getCorrectionModeMeta,
  getCorrectionScale,
  resolveCorrectionFactor,
} from '../exportDynoCsv';
import { useAppPreferences } from '../preferencesContext';
import {
  computeTeamTorqueSummary,
  enrichDynoBins,
  enrichInterpolatedDynoPoints,
  hpToTorqueLbFt,
} from '../torquePhysics';
import {
  convertTorque,
  formatBaroFromInhg,
  formatSpeedFromMph,
  formatTempFromF,
  formatVehicleDisplayName,
  formatWeight,
  formatWeightToPowerRatio,
  torqueUnitLabel,
} from '../unitSystem';
import { TrackDynoLogo } from './TrackDynoLogo';
import type {
  AnalysisResponse,
  CorrectionDisplayMode,
  InterpolatedDynoPoint,
  PinnedBaselineRun,
  VisionPriorAssessment,
} from '../types';

interface ComplianceCertificateModalProps {
  data: AnalysisResponse;
  teamTorqueMode: boolean;
  acceptedWhpLimit: number;
  correctionMode: CorrectionDisplayMode;
  onChangeCorrectionMode?: (mode: CorrectionDisplayMode) => void;
  pinnedBaseline?: PinnedBaselineRun | null;
  visionAssessment?: VisionPriorAssessment | null;
  /** True while a weight / weather / vehicle change is still being re-solved (sheet shows old numbers). */
  isUpdating?: boolean;
  /** Committed value of the Total Weight box, used to say which weight the sheet is updating to. */
  currentWeightLbs?: number | null;
  onEmailPdf?: () => void;
  onClose: () => void;
}

export const ComplianceCertificateModal: React.FC<ComplianceCertificateModalProps> = ({
  data,
  teamTorqueMode,
  acceptedWhpLimit,
  correctionMode,
  onChangeCorrectionMode,
  pinnedBaseline = null,
  visionAssessment,
  isUpdating = false,
  currentWeightLbs = null,
  onEmailPdf,
  onClose,
}) => {
  const { unitSystem, workspaceMode } = useAppPreferences();
  const isTechInspect = workspaceMode === 'tech_inspect';
  const tqUnit = torqueUnitLabel(unitSystem);
  const [scheduleGranularity, setScheduleGranularity] = useState<'250rpm' | '50rpm'>('250rpm');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  // Latest onClose without re-running the mount effect (App passes a new inline function every render).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Dialog behaviour: move focus inside on open, close on Escape, keep Tab / Shift+Tab inside the sheet
  // (wrap around instead of reaching Run etc. behind the overlay), and give focus back to the opener on close.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    let tabbingBackward = false;
    // Visible, enabled tab stops inside the sheet in DOM (= tab) order; includes the scrollable sheet area.
    const getTabStops = (root: HTMLElement) =>
      Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.getClientRects().length > 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      } else if (e.key === 'Tab') {
        tabbingBackward = e.shiftKey;
        const root = dialogRef.current;
        if (!root) return;
        const stops = getTabStops(root);
        if (stops.length === 0) return;
        const first = stops[0];
        const last = stops[stops.length - 1];
        const active = document.activeElement;
        const outside = !(active instanceof Node) || !root.contains(active);
        if (!e.shiftKey && (active === last || outside)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && (active === first || outside)) {
          e.preventDefault();
          last.focus();
        }
      }
    };
    // Fallback: if focus still ends up behind the overlay, pull it back to the first / last tab stop.
    const onFocusIn = (e: FocusEvent) => {
      const root = dialogRef.current;
      if (!root || !(e.target instanceof Node) || root.contains(e.target)) return;
      const stops = getTabStops(root);
      const target = tabbingBackward ? stops[stops.length - 1] : stops[0];
      (target ?? closeBtnRef.current)?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      if (opener && opener.isConnected) opener.focus();
    };
  }, []);

  const { compliance, chassis, dyno_bins, dyno_smooth_50rpm, anticheat_gates, transponder_audit } =
    data;
  const corrScale = getCorrectionScale(compliance, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const saeCf = resolveCorrectionFactor(compliance, 'sae_j1349');
  const stdCf = resolveCorrectionFactor(compliance, 'std');
  const dinCf = resolveCorrectionFactor(compliance, 'din_70020');
  const baseCorrScale = pinnedBaseline
    ? getCorrectionScale(pinnedBaseline, correctionMode)
    : 1.0;

  // Never let the official sheet be printed/downloaded with numbers that don't match the inputs: lock exports
  // while a change is still being re-solved, or if the weight box no longer matches the sheet (re-solve failed).
  const sheetWeightLbs = compliance.scale_weight_lbs;
  const weightOutOfDate =
    currentWeightLbs != null && Math.round(currentWeightLbs) !== Math.round(sheetWeightLbs);
  const exportsLocked = isUpdating || weightOutOfDate;
  const fmtLbs = (v: number) => Math.round(v).toLocaleString('en-US');
  const exportsLockedMessage = isUpdating
    ? weightOutOfDate && currentWeightLbs != null
      ? `Updating the sheet for ${fmtLbs(currentWeightLbs)} lbs… Print and downloads unlock when it's done.`
      : "Updating the sheet with your latest changes… Print and downloads unlock when it's done."
    : currentWeightLbs != null
      ? `This sheet was calculated at ${fmtLbs(sheetWeightLbs)} lbs, but the Total Weight box says ${fmtLbs(currentWeightLbs)} lbs. Close this sheet and click Run to recalculate before printing.`
      : '';
  const exportLockedTitle = isUpdating
    ? 'Wait for the sheet to finish updating'
    : weightOutOfDate
      ? 'Close this sheet and click Run to recalculate first'
      : undefined;

  const scaledSmooth = useMemo<InterpolatedDynoPoint[]>(
    () =>
      dyno_smooth_50rpm.map((pt) => ({
        ...pt,
        whp: Number((pt.whp * corrScale).toFixed(1)),
        whp_ci_low: Number((pt.whp_ci_low * corrScale).toFixed(1)),
        whp_ci_high: Number((pt.whp_ci_high * corrScale).toFixed(1)),
        bhp: Number((pt.bhp * corrScale).toFixed(1)),
        wtq_lbft:
          pt.wtq_lbft !== undefined ? Number((pt.wtq_lbft * corrScale).toFixed(1)) : undefined,
        wtq_ci_low:
          pt.wtq_ci_low !== undefined ? Number((pt.wtq_ci_low * corrScale).toFixed(1)) : undefined,
        wtq_ci_high:
          pt.wtq_ci_high !== undefined ? Number((pt.wtq_ci_high * corrScale).toFixed(1)) : undefined,
        ctq_lbft:
          pt.ctq_lbft !== undefined ? Number((pt.ctq_lbft * corrScale).toFixed(1)) : undefined,
      })),
    [dyno_smooth_50rpm, corrScale]
  );

  const enrichedSmooth = useMemo(
    () => enrichInterpolatedDynoPoints(scaledSmooth, acceptedWhpLimit),
    [scaledSmooth, acceptedWhpLimit]
  );

  const enrichedBins = useMemo(() => {
    const scaledBins = dyno_bins.map((b) => ({
      ...b,
      whp: Number((b.whp * corrScale).toFixed(1)),
      whp_ci_low: Number((b.whp_ci_low * corrScale).toFixed(1)),
      whp_ci_high: Number((b.whp_ci_high * corrScale).toFixed(1)),
      bhp: Number((b.bhp * corrScale).toFixed(1)),
      wtq_lbft: b.wtq_lbft !== undefined ? Number((b.wtq_lbft * corrScale).toFixed(1)) : undefined,
      wtq_ci_low:
        b.wtq_ci_low !== undefined ? Number((b.wtq_ci_low * corrScale).toFixed(1)) : undefined,
      wtq_ci_high:
        b.wtq_ci_high !== undefined ? Number((b.wtq_ci_high * corrScale).toFixed(1)) : undefined,
      ctq_lbft: b.ctq_lbft !== undefined ? Number((b.ctq_lbft * corrScale).toFixed(1)) : undefined,
    }));
    return enrichDynoBins(scaledBins, acceptedWhpLimit);
  }, [dyno_bins, acceptedWhpLimit, corrScale]);

  const tqSummary = useMemo(
    () => computeTeamTorqueSummary(data, acceptedWhpLimit, corrScale),
    [data, acceptedWhpLimit, corrScale]
  );

  const isGpsOnly = Boolean(data.gps_only_mode);
  const dispPeakWhp = compliance.peak_whp * corrScale;
  const dispAvgWhp = compliance.nasa_6pt_whp * corrScale;
  const lapWindowLabel = data.lap_window_label || `${data.flying_laps_count} Flying Laps`;
  const windLabel =
    data.wind_applied_mph && data.wind_applied_mph > 0.1
      ? `${data.wind_applied_mph.toFixed(1)} mph ${data.wind_applied_cardinal || ''}`.trim()
      : '0.0 mph (Calm)';

  // Pure Inline Vector SVG Geometry (760 x 268) — Unified WHP + Wheel Torque scale crossing at 5,252 RPM
  const svgChart = useMemo(() => {
    const pts = enrichedSmooth;
    if (pts.length < 2) return null;

    const W = 760;
    const H = 268;
    const padL = 54;
    const padR = isGpsOnly ? 24 : 56;
    const padT = 20;
    const padB = 36;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const minRpm = pts[0].rpm;
    const maxRpm = Math.max(minRpm + (isGpsOnly ? 10 : 250), pts[pts.length - 1].rpm);
    const has5252Crossover = !isGpsOnly && minRpm <= 5252 && maxRpm >= 5252;

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const p of pts) {
      minVal = Math.min(minVal, p.whp_ci_low, p.whp, isGpsOnly ? p.whp : p.wtq_lbft);
      maxVal = Math.max(maxVal, p.whp_ci_high, p.whp, isGpsOnly ? p.whp : p.wtq_lbft);
      if (teamTorqueMode && !isGpsOnly) {
        minVal = Math.min(minVal, p.cap_wtq_lbft);
        maxVal = Math.max(maxVal, p.cap_wtq_lbft, acceptedWhpLimit * 1.04);
      }
    }
    if (pinnedBaseline) {
      for (const bp of pinnedBaseline.dyno_smooth_50rpm) {
        if (bp.rpm >= minRpm && bp.rpm <= maxRpm) {
          const bWhp = bp.whp * baseCorrScale;
          const bWtq = isGpsOnly
            ? bWhp
            : bp.wtq_lbft !== undefined
            ? bp.wtq_lbft * baseCorrScale
            : hpToTorqueLbFt(bWhp, bp.rpm);
          minVal = Math.min(minVal, bWhp, bWtq);
          maxVal = Math.max(maxVal, bWhp, bWtq);
        }
      }
    }

    const hpFloor = Math.max(0, Math.floor((minVal - 15) / 20) * 20);
    const hpCeil = Math.max(hpFloor + 40, Math.ceil((maxVal + 15) / 20) * 20);
    const tqFloor = hpFloor;
    const tqCeil = hpCeil;

    const xOf = (rpm: number) => padL + ((rpm - minRpm) / (maxRpm - minRpm)) * plotW;
    const yHp = (hp: number) => padT + (1 - (hp - hpFloor) / (hpCeil - hpFloor)) * plotH;
    const yTq = (tq: number) => padT + (1 - (tq - tqFloor) / (tqCeil - tqFloor)) * plotH;

    const whpPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.rpm).toFixed(1)},${yHp(p.whp).toFixed(1)}`)
      .join(' ');

    const ciPolygon = [
      ...pts.map((p) => `${xOf(p.rpm).toFixed(1)},${yHp(p.whp_ci_high).toFixed(1)}`),
      ...[...pts].reverse().map((p) => `${xOf(p.rpm).toFixed(1)},${yHp(p.whp_ci_low).toFixed(1)}`),
    ].join(' ');

    const wtqPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.rpm).toFixed(1)},${yTq(p.wtq_lbft).toFixed(1)}`)
      .join(' ');

    const capTqPath = teamTorqueMode
      ? pts
          .map(
            (p, i) =>
              `${i === 0 ? 'M' : 'L'}${xOf(p.rpm).toFixed(1)},${yTq(p.cap_wtq_lbft).toFixed(1)}`
          )
          .join(' ')
      : '';

    let baseWhpPath = '';
    if (pinnedBaseline) {
      const overlap = pinnedBaseline.dyno_smooth_50rpm.filter(
        (bp) => bp.rpm >= minRpm && bp.rpm <= maxRpm
      );
      if (overlap.length >= 2) {
        baseWhpPath = overlap
          .map(
            (bp, i) =>
              `${i === 0 ? 'M' : 'L'}${xOf(bp.rpm).toFixed(1)},${yHp(
                bp.whp * baseCorrScale
              ).toFixed(1)}`
          )
          .join(' ');
      }
    }

    const rpmTicks: number[] = [];
    const tickStep = isGpsOnly ? 10 : 500;
    const firstTick = Math.ceil(minRpm / tickStep) * tickStep;
    for (let r = firstTick; r <= maxRpm; r += tickStep) {
      rpmTicks.push(r);
    }

    const yGridSteps = 5;
    const hpTicks = Array.from({ length: yGridSteps + 1 }, (_, i) =>
      Math.round(hpFloor + ((hpCeil - hpFloor) * i) / yGridSteps)
    );
    const tqTicks = hpTicks;

    const fallbackPt =
      pts.find((p) => Math.abs(p.rpm - compliance.peak_rpm) <= (isGpsOnly ? 1 : 25)) ||
      pts.reduce((best, cur) => (cur.whp > best.whp ? cur : best), pts[0]);
    const peakPt = {
      ...fallbackPt,
      rpm: compliance.peak_rpm,
      whp: Number((compliance.peak_whp * corrScale).toFixed(1)),
    };

    const peakTqPt = {
      rpm: tqSummary.peakWtqRpm,
      wtq: Number(tqSummary.peakWtqLbFt.toFixed(1)),
    };

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      xOf,
      yHp,
      yTq,
      whpPath,
      ciPolygon,
      wtqPath,
      capTqPath,
      baseWhpPath,
      rpmTicks,
      hpTicks,
      tqTicks,
      peakPt,
      peakTqPt,
      has5252Crossover,
    };
  }, [
    enrichedSmooth,
    isGpsOnly,
    teamTorqueMode,
    acceptedWhpLimit,
    pinnedBaseline,
    baseCorrScale,
    compliance.peak_rpm,
    compliance.peak_whp,
    corrScale,
    tqSummary.peakWtqRpm,
    tqSummary.peakWtqLbFt,
  ]);

  const handleDownloadReportHtml = () => {
    const certEl = document.getElementById('trackdyno-printable-sheet');
    if (!certEl) return;
    const htmlDoc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>LapDyno Beta Dyno Sheet — ${data.session_label}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #ffffff; color: #0f172a; margin: 24px auto; max-width: 920px; line-height: 1.42; padding: 0 16px; }
  * { box-sizing: border-box; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; color: #334155; }
  .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
</style>
</head>
<body>
${certEl.innerHTML}
</body>
</html>`;
    const blob = new Blob([htmlDoc], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LapDyno_${teamTorqueMode ? 'TeamSetup_' : 'DynoSheet_'}${data.session_id}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      ref={dialogRef}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={
        isTechInspect
          ? 'Tech and Class Compliance Inspection Sheet'
          : 'LapDyno Printable Performance Dynamometer Sheet'
      }
    >
      <div className="w-full max-w-5xl rounded-xl bg-[#0F141D] border border-[#2C3A4E] shadow-2xl overflow-hidden my-auto flex flex-col max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2.5rem)] print:block print:max-h-none print:overflow-visible">
        {/* Top Modal Action Bar (Hidden on Print) — 2-row mobile-friendly header with X pinned top-right */}
        <div className="no-print shrink-0 px-3.5 sm:px-5 py-3 bg-[#151C28] border-b border-[#263346] space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileCheck2 className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#F1F5F9] truncate">
                  {teamTorqueMode
                    ? 'Printable Team WHP & Torque Setup Dyno Sheet (Beta)'
                    : 'Printable Virtual Chassis Dyno Sheet (Beta)'}
                </div>
                <div className="text-xs text-[#94A3B8] font-mono truncate">
                  White-Paper Vector Sheet &bull; Session LD-{data.session_id.toUpperCase()}
                </div>
              </div>
            </div>

            <button
              id="close-dyno-sheet-btn"
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              className="p-2.5 sm:p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1E293B] cursor-pointer shrink-0 ml-auto"
              aria-label="Close dyno sheet preview"
            >
              <X className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live 4-Way Correction Standard Selector (Hidden on Print) */}
            {onChangeCorrectionMode && (
              <div
                className="inline-flex rounded bg-[#0C1017] p-0.5 border border-[#2C3A4E] text-xs font-mono"
                role="group"
                aria-label="Printable sheet atmospheric correction standard"
              >
                {CORRECTION_MODES_ORDER.map((m) => {
                  const meta = getCorrectionModeMeta(m);
                  const cfVal = resolveCorrectionFactor(compliance, m);
                  const isActive = correctionMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeCorrectionMode(m)}
                      title={`${meta.fullName} — ${meta.refAtmosphere} (CF ${cfVal.toFixed(4)})`}
                      className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                        isActive ? meta.activePillClass : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {meta.compactPillLabel}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Schedule Granularity Toggle */}
            <div className="inline-flex rounded bg-[#0C1017] p-0.5 border border-[#2C3A4E] text-xs font-mono">
              <button
                type="button"
                onClick={() => setScheduleGranularity('250rpm')}
                className={`px-2 py-1 rounded cursor-pointer ${
                  scheduleGranularity === '250rpm'
                    ? 'bg-[#1E293B] text-[#F1F5F9]'
                    : 'text-[#94A3B8]'
                }`}
              >
                250-RPM Table
              </button>
              <button
                type="button"
                onClick={() => setScheduleGranularity('50rpm')}
                className={`px-2 py-1 rounded cursor-pointer ${
                  scheduleGranularity === '50rpm'
                    ? 'bg-[#1E293B] text-[#F1F5F9]'
                    : 'text-[#94A3B8]'
                }`}
              >
                50-RPM Full
              </button>
            </div>

            <button
              id="dyno-sheet-download-pdf-btn"
              type="button"
              disabled={exportsLocked}
              title={exportLockedTitle || 'Download vector PDF dyno sheet directly'}
              onClick={() => {
                if (exportsLocked) return;
                downloadDynoSheetPdf({
                  data,
                  correctionMode,
                  teamTorqueMode,
                  acceptedWhpLimit,
                  pinnedBaseline,
                });
              }}
              className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0A0D12] font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-amber-500"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>

            {onEmailPdf && (
              <button
                id="dyno-sheet-email-pdf-btn"
                type="button"
                disabled={exportsLocked}
                title={exportLockedTitle || 'Email this dyno sheet as a PDF attachment'}
                onClick={() => {
                  if (!exportsLocked) onEmailPdf();
                }}
                className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/50 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Mail className="w-3.5 h-3.5 text-sky-300" />
                Email PDF
              </button>
            )}

            <button
              id="dyno-sheet-print-btn"
              type="button"
              disabled={exportsLocked}
              title={exportLockedTitle}
              onClick={() => {
                if (!exportsLocked) window.print();
              }}
              className="px-3 py-1.5 rounded-md bg-[#1E293B] hover:bg-[#283548] text-[#F1F5F9] border border-[#334155] font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>

            <button
              id="dyno-sheet-winpep-csv-btn"
              type="button"
              disabled={exportsLocked}
              title={
                exportLockedTitle ||
                'Download Dynojet WinPEP-compatible CSV (Engine Speed, Power, Torque)'
              }
              onClick={() => {
                if (exportsLocked) return;
                downloadDynojetWinpepCsv(data, { correctionMode });
              }}
              className="px-3 py-1.5 rounded-md bg-[#122638] hover:bg-[#19334B] text-sky-300 border border-sky-500/35 font-mono font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#122638]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Dynojet CSV
            </button>

            <button
              id="dyno-sheet-csv-btn"
              type="button"
              disabled={exportsLocked}
              title={
                exportLockedTitle ||
                'Download full 50-RPM engineering CSV with WHP, Wheel Torque, 95% CI, and metadata'
              }
              onClick={() => {
                if (exportsLocked) return;
                downloadDyno50RpmCsv(data, {
                  teamTorqueMode,
                  acceptedWhpLimit,
                  correctionMode,
                });
              }}
              className="px-3 py-1.5 rounded-md bg-[#172334] hover:bg-[#1F3047] text-emerald-300 border border-emerald-500/35 font-mono font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#172334]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              50-RPM CSV
            </button>

            <button
              id="dyno-sheet-html-btn"
              type="button"
              disabled={exportsLocked}
              title={exportLockedTitle}
              onClick={() => {
                if (!exportsLocked) handleDownloadReportHtml();
              }}
              className="px-3 py-1.5 rounded-md bg-[#1E293B] hover:bg-[#283548] text-[#E2E8F0] border border-[#334155] font-medium text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#1E293B]"
            >
              <Download className="w-3.5 h-3.5" />
              HTML
            </button>
          </div>

          {exportsLocked && exportsLockedMessage && (
            <div
              id="dyno-sheet-updating"
              role="status"
              aria-live="polite"
              data-state={isUpdating ? 'updating' : 'out-of-date'}
              className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs leading-snug text-amber-200"
            >
              {isUpdating ? (
                <Loader2 className="w-3.5 h-3.5 mt-0.5 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <span>{exportsLockedMessage}</span>
            </div>
          )}
        </div>

        {/* Scrollable Modal Viewport Wrapping Crisp White Printable Paper */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Dyno sheet preview"
          className="p-2.5 sm:p-5 flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#0B0F17] print:overflow-visible print:max-h-none"
        >
          <div
            id="trackdyno-printable-sheet"
            aria-busy={isUpdating || undefined}
            className={`bg-white text-slate-900 rounded-lg border border-slate-300 shadow-lg p-3.5 sm:p-7 space-y-5 text-xs min-w-0 max-w-full overflow-hidden transition-opacity duration-150 ${
              exportsLocked ? 'opacity-50' : 'opacity-100'
            }`}
          >
            {/* 1. Official White-Paper Dyno Sheet Masthead */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-3.5 border-b-2 border-slate-900">
              <div className="min-w-0">
                <div className="mb-1.5">
                  <TrackDynoLogo
                    size={34}
                    variant="print"
                    subtitle="Multi-Lap Telemetry Chassis Dynamometer"
                  />
                </div>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 mt-1">
                  {teamTorqueMode
                    ? 'WHEEL HORSEPOWER & TORQUE CAP CALIBRATION SHEET'
                    : isTechInspect
                      ? 'TECH & CLASS COMPLIANCE DYNAMOMETER REPORT'
                      : 'LAPDYNO PERFORMANCE DYNAMOMETER SHEET'}
                </h1>
                <div className="text-xs text-slate-600 font-mono mt-0.5">
                  Session ID: LD-{data.session_id.toUpperCase()} &bull; Circuit: {data.track_name}{' '}
                  &bull; Logger: {data.detected_platform}
                </div>
              </div>

              <div className="flex flex-wrap sm:justify-end gap-4 font-mono">
                <div className="text-left sm:text-right">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-slate-500">
                    Peak Wheel HP ({formatCorrectionStamp(compliance, correctionMode)})
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-amber-700">
                    {dispPeakWhp.toFixed(1)} WHP{' '}
                    <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                      @ {isGpsOnly ? formatSpeedFromMph(compliance.peak_rpm, unitSystem, 0) : `${compliance.peak_rpm.toLocaleString()} RPM`}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Powerband Avg: <strong>{dispAvgWhp.toFixed(1)} WHP</strong> &bull; Crank:{' '}
                    {Math.round(compliance.peak_bhp_rounded * corrScale)} BHP
                  </div>
                </div>

                <div className="text-left sm:text-right sm:pl-4 sm:border-l border-slate-300">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-slate-500">
                    Peak Wheel Torque ({modeMeta.shortLabel})
                  </div>
                  {isGpsOnly ? (
                    <>
                      <div className="text-xl sm:text-2xl font-black text-slate-400">
                        &mdash; {tqUnit}{' '}
                        <span className="text-xs font-semibold text-sky-700 whitespace-nowrap">
                          GPS-Only Mode
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        OBD-II / CAN Engine RPM required
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-xl sm:text-2xl font-black text-sky-700">
                        {convertTorque(tqSummary.peakWtqLbFt, unitSystem).toFixed(1)} {tqUnit}{' '}
                        <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                          @ {tqSummary.peakWtqRpm.toLocaleString()} RPM
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Midrange Avg: <strong>{convertTorque(tqSummary.midrangeAvgWtqLbFt, unitSystem).toFixed(1)} {tqUnit}</strong>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Tech / Class Inspection Verdict Banner (Shown in Tech Inspection Mode) */}
            {isTechInspect && (
              <div
                className={`p-3 rounded border-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs ${
                  compliance.verdict === 'FLAGGED' || compliance.tamper_flagged
                    ? 'bg-red-50 border-red-400 text-red-900'
                    : compliance.verdict === 'BORDERLINE'
                      ? 'bg-amber-50 border-amber-400 text-amber-900'
                      : 'bg-emerald-50 border-emerald-400 text-emerald-900'
                }`}
              >
                <div>
                  <strong>
                    CLASS COMPLIANCE ({compliance.selected_class}): {compliance.verdict}
                  </strong>{' '}
                  &bull; {compliance.filing_mode === 'nasa_6pt' ? '6-Pt Avg' : 'Peak'}:{' '}
                  <strong>{compliance.certified_whp_rounded} WHP</strong> &bull; Adj Wt/HP:{' '}
                  <strong>{compliance.adjusted_wt_hp.toFixed(2)}</strong> (Min{' '}
                  {compliance.min_class_ratio.toFixed(2)}, Mod {compliance.mod_factor >= 0 ? '+' : ''}
                  {compliance.mod_factor.toFixed(1)})
                </div>
                <span className="font-bold">
                  Margin: {compliance.margin_wt_hp >= 0 ? '+' : ''}
                  {compliance.margin_wt_hp.toFixed(2)} Wt/HP
                </span>
              </div>
            )}

            {/* 2. Four-Box Run Conditions & Atmospheric Stamp */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-2.5 rounded border border-slate-300 bg-slate-50">
                <div className="text-[10px] uppercase font-bold text-slate-500">
                  Vehicle &amp; Aero Reference
                </div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {formatVehicleDisplayName(chassis.name, workspaceMode)}
                </div>
                <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                  Fitted Cd&middot;A: {data.fitted_cda_m2.toFixed(3)} m&sup2;{' '}
                  {data.vision_override_active ? '(Custom / Spec)' : data.bound_cda_prior ? '(Bounded)' : '(Free Fit)'}
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-300 bg-slate-50">
                <div className="text-[10px] uppercase font-bold text-slate-500">
                  Test Weight &amp; Lap Window
                </div>
                <div className="font-bold font-mono text-slate-900 mt-0.5">
                  {formatWeight(compliance.scale_weight_lbs, unitSystem)}
                </div>
                <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                  {lapWindowLabel} &bull; {data.wot_samples} pull pts
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-300 bg-slate-50">
                <div className="text-[10px] uppercase font-bold text-slate-500">
                  Atmospheric &amp; Wind
                </div>
                <div className="font-bold font-mono text-slate-900 mt-0.5">
                  {formatTempFromF(compliance.ambient_temp_f, unitSystem, 1)} /{' '}
                  {formatBaroFromInhg(compliance.baro_inhg, unitSystem)} / {compliance.humidity_pct.toFixed(0)}% RH
                </div>
                <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                  Wind: {windLabel}
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-300 bg-slate-50">
                <div className="text-[10px] uppercase font-bold text-slate-500">
                  {teamTorqueMode ? 'Accepted Cap & Torque Fill' : 'Correction & Power-to-Weight'}
                </div>
                {teamTorqueMode && tqSummary ? (
                  <>
                    <div className="font-bold font-mono text-emerald-700 mt-0.5">
                      Cap: {acceptedWhpLimit} WHP ({tqSummary.torqueEnvelopeUtilizationPct.toFixed(1)}% Fill)
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                      {modeMeta.shortLabel} &bull; +{convertTorque(tqSummary.maxHeadroomLbFt, unitSystem).toFixed(1)} {tqUnit}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-bold font-mono text-slate-900 mt-0.5">
                      {formatWeightToPowerRatio(compliance.scale_weight_lbs, dispPeakWhp, unitSystem)}{' '}
                      <span className="font-normal text-slate-600">
                        ({compliance.peak_spec_w_kg.toFixed(1)} W/kg)
                      </span>
                    </div>
                    <div className="font-mono text-[10.5px] text-slate-600 mt-0.5">
                      SAE {saeCf.toFixed(3)} &bull; STD {stdCf.toFixed(3)} &bull; DIN{' '}
                      {dinCf.toFixed(3)}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 3. Pure Inline Vector SVG Dyno Curve */}
            {svgChart && (
              <div className="rounded border border-slate-300 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-[11px] font-mono text-slate-600">
                  <strong className="text-slate-900 uppercase tracking-wider">
                    {teamTorqueMode
                      ? `Vector Dyno Graph — WHP, Wheel Torque & ${acceptedWhpLimit} WHP Torque Ceiling`
                      : isGpsOnly
                        ? 'Vector Dyno Graph — Wheel Horsepower vs. Road Speed & 95% Confidence Band'
                        : 'Vector Dyno Graph — Wheel Horsepower, Wheel Torque & 95% Confidence Band'}
                  </strong>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span
                        style={{ backgroundColor: '#D97706' }}
                        className="inline-block w-3 h-0.5"
                      />{' '}
                      Wheel HP
                    </span>
                    {!isGpsOnly && (
                      <span className="inline-flex items-center gap-1">
                        <span
                          style={{ backgroundColor: '#0284C7' }}
                          className="inline-block w-3 h-0.5"
                        />{' '}
                        Wheel Torque ({tqUnit})
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <span
                        style={{ borderTop: '2px dashed #059669' }}
                        className="inline-block w-3 h-0"
                      />{' '}
                      Powerband Avg ({dispAvgWhp.toFixed(1)} WHP)
                    </span>
                    {teamTorqueMode && !isGpsOnly && (
                      <span className="inline-flex items-center gap-1">
                        <span
                          style={{ backgroundColor: '#059669' }}
                          className="inline-block w-3 h-0.5"
                        />{' '}
                        Max Cap Torque
                      </span>
                    )}
                    {pinnedBaseline && (
                      <span className="inline-flex items-center gap-1">
                        <span
                          style={{ backgroundColor: '#6366F1' }}
                          className="inline-block w-3 h-0.5"
                        />{' '}
                        Baseline ({pinnedBaseline.label})
                      </span>
                    )}
                  </div>
                </div>

                <svg
                  viewBox={`0 0 ${svgChart.W} ${svgChart.H}`}
                  className="w-full h-auto block"
                  role="img"
                  aria-label="Printable Vector Wheel Horsepower and Torque Curve"
                >
                  {/* Plot Frame */}
                  <rect
                    x={svgChart.padL}
                    y={svgChart.padT}
                    width={svgChart.plotW}
                    height={svgChart.plotH}
                    fill="#F8FAFC"
                    stroke="#CBD5E1"
                    strokeWidth="1"
                  />

                  {/* Horizontal Y Grid + Left WHP Ticks + Right Torque Ticks */}
                  {svgChart.hpTicks.map((hpVal, idx) => {
                    const y = svgChart.yHp(hpVal);
                    const tqVal = svgChart.tqTicks[idx];
                    return (
                      <g key={`hgrid-${idx}`}>
                        <line
                          x1={svgChart.padL}
                          y1={y}
                          x2={svgChart.padL + svgChart.plotW}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeDasharray="3,3"
                        />
                        <text
                          x={svgChart.padL - 7}
                          y={y + 3.5}
                          textAnchor="end"
                          fontSize="10"
                          fontFamily="monospace"
                          fill="#92400E"
                        >
                          {hpVal}
                        </text>
                        {!isGpsOnly && tqVal !== undefined && (
                          <text
                            x={svgChart.padL + svgChart.plotW + 7}
                            y={y + 3.5}
                            textAnchor="start"
                            fontSize="10"
                            fontFamily="monospace"
                            fill="#0369A1"
                          >
                            {Math.round(convertTorque(tqVal, unitSystem))}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Vertical RPM Grid + Bottom Ticks */}
                  {svgChart.rpmTicks.map((rpmVal) => {
                    const x = svgChart.xOf(rpmVal);
                    return (
                      <g key={`vgrid-${rpmVal}`}>
                        <line
                          x1={x}
                          y1={svgChart.padT}
                          x2={x}
                          y2={svgChart.padT + svgChart.plotH}
                          stroke="#E2E8F0"
                          strokeDasharray="3,3"
                        />
                        <text
                          x={x}
                          y={svgChart.padT + svgChart.plotH + 15}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="monospace"
                          fill="#475569"
                        >
                          {rpmVal}
                        </text>
                      </g>
                    );
                  })}

                  {/* 5,252 RPM HP = Torque Crossover Reference */}
                  {svgChart.has5252Crossover && (
                    <g>
                      <line
                        x1={svgChart.xOf(5252)}
                        y1={svgChart.padT}
                        x2={svgChart.xOf(5252)}
                        y2={svgChart.padT + svgChart.plotH}
                        stroke="#94A3B8"
                        strokeWidth="1"
                        strokeDasharray="3,3"
                      />
                      <text
                        x={svgChart.xOf(5252) + 4}
                        y={svgChart.padT + svgChart.plotH - 5}
                        textAnchor="start"
                        fontSize="9"
                        fontFamily="monospace"
                        fill="#64748B"
                      >
                        5,252 RPM
                      </text>
                    </g>
                  )}

                  {/* Axis Titles */}
                  <text
                    x={svgChart.padL + svgChart.plotW / 2}
                    y={svgChart.H - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="bold"
                    fill="#475569"
                  >
                    {isGpsOnly ? 'Road Speed (mph)' : 'Engine Speed (RPM)'}
                  </text>
                  <text
                    x={14}
                    y={svgChart.padT + svgChart.plotH / 2}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="bold"
                    fill="#92400E"
                    transform={`rotate(-90 14 ${svgChart.padT + svgChart.plotH / 2})`}
                  >
                    {modeMeta.axisLabel}
                  </text>
                  {!isGpsOnly && (
                    <text
                      x={svgChart.W - 10}
                      y={svgChart.padT + svgChart.plotH / 2}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="#0369A1"
                      transform={`rotate(90 ${svgChart.W - 10} ${
                        svgChart.padT + svgChart.plotH / 2
                      })`}
                    >
                      {modeMeta.torqueAxisLabel}
                    </text>
                  )}

                  {/* 95% OLS Confidence Band */}
                  <polygon points={svgChart.ciPolygon} fill="rgba(217, 119, 6, 0.16)" />

                  {/* Powerband Mean or Accepted Cap Line */}
                  <line
                    x1={svgChart.padL}
                    y1={svgChart.yHp(teamTorqueMode ? acceptedWhpLimit : dispAvgWhp)}
                    x2={svgChart.padL + svgChart.plotW}
                    y2={svgChart.yHp(teamTorqueMode ? acceptedWhpLimit : dispAvgWhp)}
                    stroke="#059669"
                    strokeWidth="1.3"
                    strokeDasharray="5,4"
                  />

                  {/* Optional Pinned Baseline Ghost Curve */}
                  {svgChart.baseWhpPath && (
                    <path
                      d={svgChart.baseWhpPath}
                      fill="none"
                      stroke="#6366F1"
                      strokeWidth="1.8"
                      strokeDasharray="5,4"
                    />
                  )}

                  {/* Optional Max Cap Torque Ceiling */}
                  {teamTorqueMode && !isGpsOnly && svgChart.capTqPath && (
                    <path
                      d={svgChart.capTqPath}
                      fill="none"
                      stroke="#059669"
                      strokeWidth="1.8"
                      strokeDasharray="5,4"
                    />
                  )}

                  {/* Primary Wheel Torque Curve */}
                  {!isGpsOnly && (
                    <path d={svgChart.wtqPath} fill="none" stroke="#0284C7" strokeWidth="2.4" />
                  )}

                  {/* Primary Wheel HP Curve */}
                  <path d={svgChart.whpPath} fill="none" stroke="#D97706" strokeWidth="2.8" />

                  {/* Peak WHP & Peak Wheel Torque Dots + Non-Overlapping Callout Pills */}
                  {(() => {
                    const px = svgChart.xOf(svgChart.peakPt.rpm);
                    const py = svgChart.yHp(svgChart.peakPt.whp);
                    const labelText = `Peak ${svgChart.peakPt.whp.toFixed(1)} WHP @ ${svgChart.peakPt.rpm.toLocaleString()} ${isGpsOnly ? 'mph' : 'RPM'}`;
                    const boxW = Math.round(labelText.length * 6.3 + 12);
                    const boxH = 18;
                    const placeBelow = py + 28 <= svgChart.padT + svgChart.plotH;
                    const boxY = placeBelow ? py + 9 : Math.max(svgChart.padT + 3, py - boxH - 8);
                    const boxX = Math.max(
                      svgChart.padL + 6,
                      Math.min(svgChart.padL + svgChart.plotW - boxW - 6, px - boxW + 10)
                    );

                    const tx = svgChart.xOf(svgChart.peakTqPt.rpm);
                    const ty = svgChart.yTq(svgChart.peakTqPt.wtq);
                    const tqLabelText = `Peak ${svgChart.peakTqPt.wtq.toFixed(1)} lb-ft @ ${svgChart.peakTqPt.rpm.toLocaleString()} RPM`;
                    const tqBoxW = Math.round(tqLabelText.length * 6.3 + 12);
                    const tqPlaceAbove = ty - boxH - 9 >= svgChart.padT + 3;
                    let tqBoxY = tqPlaceAbove
                      ? ty - boxH - 8
                      : Math.min(svgChart.padT + svgChart.plotH - boxH - 3, ty + 9);
                    const tqBoxX = Math.max(
                      svgChart.padL + 6,
                      Math.min(svgChart.padL + svgChart.plotW - tqBoxW - 6, tx - 10)
                    );
                    const xOverlap = tqBoxX < boxX + boxW + 6 && tqBoxX + tqBoxW + 6 > boxX;
                    const yOverlap = Math.abs(tqBoxY - boxY) < boxH + 4;
                    if (xOverlap && yOverlap) {
                      tqBoxY =
                        boxY - boxH - 5 >= svgChart.padT + 2
                          ? boxY - boxH - 5
                          : Math.min(svgChart.padT + svgChart.plotH - boxH - 2, boxY + boxH + 5);
                    }

                    return (
                      <g>
                        {!isGpsOnly && (
                          <>
                            <circle
                              cx={tx}
                              cy={ty}
                              r="4.5"
                              fill="#0284C7"
                              stroke="#FFFFFF"
                              strokeWidth="1.5"
                            />
                            <rect
                              x={tqBoxX}
                              y={tqBoxY}
                              width={tqBoxW}
                              height={boxH}
                              rx="3.5"
                              fill="#FFFFFF"
                              fillOpacity="0.95"
                              stroke="#0284C7"
                              strokeWidth="1"
                            />
                            <text
                              x={tqBoxX + tqBoxW / 2}
                              y={tqBoxY + 12.5}
                              textAnchor="middle"
                              fontSize="10.2"
                              fontWeight="bold"
                              fontFamily="monospace"
                              fill="#0369A1"
                            >
                              {tqLabelText}
                            </text>
                          </>
                        )}

                        <circle
                          cx={px}
                          cy={py}
                          r="4.5"
                          fill="#D97706"
                          stroke="#FFFFFF"
                          strokeWidth="1.5"
                        />
                        <rect
                          x={boxX}
                          y={boxY}
                          width={boxW}
                          height={boxH}
                          rx="3.5"
                          fill="#FFFFFF"
                          fillOpacity="0.95"
                          stroke="#F59E0B"
                          strokeWidth="1"
                        />
                        <text
                          x={boxX + boxW / 2}
                          y={boxY + 12.5}
                          textAnchor="middle"
                          fontSize="10.2"
                          fontWeight="bold"
                          fontFamily="monospace"
                          fill="#92400E"
                        >
                          {labelText}
                        </text>
                      </g>
                    );
                  })()}
                </svg>
              </div>
            )}

            {/* 4. MyLaps / Speedhive Official Transponder Timing Cross-Check (Tech Inspection Mode Only) */}
            {isTechInspect && transponder_audit && (
              <div className="rounded border border-slate-300 bg-slate-50 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    Official Timing Cross-Check (Match to MyLaps / Speedhive)
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded border ${
                      transponder_audit.forensic_status === 'VERIFIED'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : transponder_audit.forensic_status === 'WARN'
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : 'bg-red-50 text-red-800 border-red-300'
                    }`}
                  >
                    {transponder_audit.forensic_status === 'VERIFIED'
                      ? 'GPS SPEED + LAP TIME VERIFIED'
                      : transponder_audit.forensic_status === 'WARN'
                        ? 'MINOR GPS DRIFT WARNING'
                        : 'SPEED / TIME FILE MISMATCH FLAGGED'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600">
                  Compare the telemetry lap times below against official{' '}
                  <strong>MyLaps / Speedhive</strong> race timing. Verifying lap time, GPS track loop
                  length, and straightaway GPS speed together confirms that neither Speed nor Time
                  columns were altered before upload.
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                  <div className="p-2 rounded bg-white border border-slate-200">
                    <div className="text-[10px] text-slate-500">Fastest Flying Lap</div>
                    <div className="font-bold text-slate-900">
                      L{transponder_audit.fastest_flying_lap_num} &bull;{' '}
                      {transponder_audit.fastest_flying_lap_formatted}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-white border border-slate-200">
                    <div className="text-[10px] text-slate-500">Mean Flying Lap</div>
                    <div className="font-bold text-slate-900">
                      {transponder_audit.mean_flying_lap_formatted}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-white border border-slate-200">
                    <div className="text-[10px] text-slate-500">WGS84 Circuit Length</div>
                    <div className="font-bold text-slate-900">
                      {transponder_audit.gps_circuit_length_m} m (
                      {transponder_audit.gps_circuit_length_mi.toFixed(3)} mi)
                    </div>
                  </div>
                  <div className="p-2 rounded bg-white border border-slate-200">
                    <div className="text-[10px] text-slate-500">WOT d(Lat,Lon)/dt Lock</div>
                    <div className="font-bold text-emerald-800">
                      Max {transponder_audit.wot_gps_speed_max_dev_pct.toFixed(2)}% (&le;1.25%)
                    </div>
                  </div>
                </div>

                {transponder_audit.sample_flying_laps.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse font-mono text-[11px] bg-white">
                      <thead>
                        <tr className="bg-slate-100 text-slate-600 border-b border-slate-300">
                          <th className="py-1 px-2 border border-slate-300">Flying Lap</th>
                          <th className="py-1 px-2 border border-slate-300">
                            Telemetry Lap Time (Match to MyLaps)
                          </th>
                          <th className="py-1 px-2 border border-slate-300">Straight Trap MPH</th>
                          <th className="py-1 px-2 border border-slate-300">
                            &int;v&middot;dt vs. GPS Loop &Delta;%
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {transponder_audit.sample_flying_laps.map((sl) => (
                          <tr key={sl.lap_number} className="border-b border-slate-200">
                            <td className="py-1 px-2 border border-slate-200 font-semibold">
                              Lap {sl.lap_number}
                            </td>
                            <td className="py-1 px-2 border border-slate-200 font-bold text-slate-900">
                              {sl.lap_time_formatted}
                            </td>
                            <td className="py-1 px-2 border border-slate-200">
                              {sl.top_speed_mph.toFixed(1)} mph
                            </td>
                            <td className="py-1 px-2 border border-slate-200">
                              {sl.distance_error_pct.toFixed(2)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Optional Photo Aerodynamic Inspection Record */}
            {data.vision_override_active && visionAssessment && (
              <div className="p-3 rounded border border-slate-300 bg-slate-50 space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Car Photo Aerodynamic Drag Inspection
                </div>
                <div className="flex flex-wrap items-start gap-3">
                  {visionAssessment.photo_thumbnails.slice(0, 2).map((thumb, idx) => (
                    <img
                      key={idx}
                      src={thumb}
                      alt={`Vehicle Photo ${idx + 1}`}
                      className="h-16 w-28 object-cover rounded border border-slate-300"
                    />
                  ))}
                  <div className="flex-1 min-w-[220px] space-y-0.5">
                    <div className="font-semibold text-slate-900">
                      {visionAssessment.detected_vehicle} &bull; Inspected Cd&middot;A:{' '}
                      <span className="font-mono text-sky-800">
                        {visionAssessment.overwritten_cda_m2.toFixed(3)} m&sup2;
                      </span>{' '}
                      (Standard Reference: {visionAssessment.static_cda_m2.toFixed(2)} m&sup2;)
                    </div>
                    <p className="text-slate-600 text-[11px]">{visionAssessment.reasoning_summary}</p>
                  </div>
                </div>
              </div>
            )}

            {/* 5. Reconstructed RPM Dyno Schedule (250-RPM Summary or 50-RPM Full Grid) */}
            <div className="min-w-0 max-w-full">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                {teamTorqueMode
                  ? `${scheduleGranularity === '250rpm' ? '250-RPM' : '50-RPM'} Wheel HP & Torque Schedule (${modeMeta.shortLabel} • Target Cap: ${acceptedWhpLimit} WHP)`
                  : `${scheduleGranularity === '250rpm' ? '250-RPM' : '50-RPM'} Reconstructed Wheel HP & Torque Schedule (${modeMeta.fullName})`}
              </h3>
              <div className="w-full max-w-full overflow-x-auto rounded border border-slate-300">
                <table className="w-full text-left border-collapse font-mono text-[10px] sm:text-[11px] whitespace-nowrap">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                      <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">
                        {isGpsOnly ? 'Road Speed' : 'Engine RPM'}
                      </th>
                      <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">Wheel HP</th>
                      <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">WHP 95% CI</th>
                      <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">Wheel Torque</th>
                      {teamTorqueMode && !isGpsOnly ? (
                        <>
                          <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">Max Torque @ Cap</th>
                          <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">
                            Available &Delta;Torque
                          </th>
                        </>
                      ) : (
                        <>
                          <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">Torque 95% CI</th>
                          <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">Est. Crank BHP</th>
                          <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">
                            {isGpsOnly ? 'Mode' : '4th Gear MPH'}
                          </th>
                        </>
                      )}
                      {scheduleGranularity === '250rpm' && (
                        <th className="py-1.5 px-1.5 sm:px-2.5 border border-slate-300">WOT Samples</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {scheduleGranularity === '250rpm'
                      ? enrichedBins.map((b) => (
                          <tr key={b.rpm} className="border-b border-slate-200">
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 font-semibold text-slate-900">
                              {b.rpm} {isGpsOnly ? 'mph' : 'RPM'}
                            </td>
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 font-bold text-amber-800">
                              {b.whp.toFixed(1)} WHP
                            </td>
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-600">
                              [{b.whp_ci_low.toFixed(1)}, {b.whp_ci_high.toFixed(1)}]
                            </td>
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 font-bold text-sky-800">
                              {isGpsOnly ? '—' : `${b.wtq_lbft.toFixed(1)} lb-ft`}
                            </td>
                            {teamTorqueMode && !isGpsOnly ? (
                              <>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-emerald-800">
                                  {b.cap_wtq_lbft.toFixed(1)} lb-ft
                                </td>
                                <td
                                  className={`py-1 px-1.5 sm:px-2.5 border border-slate-200 font-bold ${
                                    b.delta_wtq_to_cap < -0.4 ? 'text-red-700' : 'text-emerald-800'
                                  }`}
                                >
                                  {b.delta_wtq_to_cap >= 0 ? '+' : ''}
                                  {b.delta_wtq_to_cap.toFixed(1)} lb-ft
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-600">
                                  {isGpsOnly ? '—' : `[${b.wtq_ci_low.toFixed(1)}, ${b.wtq_ci_high.toFixed(1)}]`}
                                </td>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-800">
                                  {b.bhp.toFixed(1)} BHP
                                </td>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-600">
                                  {isGpsOnly ? 'GPS-Only' : `${estimate4thGearMph(b.rpm, data).toFixed(0)} mph`}
                                </td>
                              </>
                            )}
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200">{b.sample_count}</td>
                          </tr>
                        ))
                      : enrichedSmooth.map((row) => (
                          <tr key={row.rpm} className="border-b border-slate-200">
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 font-semibold text-slate-900">
                              {row.rpm} {isGpsOnly ? 'mph' : 'RPM'}
                            </td>
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 font-bold text-amber-800">
                              {row.whp.toFixed(1)} WHP
                            </td>
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-600">
                              [{row.whp_ci_low.toFixed(1)}, {row.whp_ci_high.toFixed(1)}]
                            </td>
                            <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 font-bold text-sky-800">
                              {isGpsOnly ? '—' : `${row.wtq_lbft.toFixed(1)} lb-ft`}
                            </td>
                            {teamTorqueMode && !isGpsOnly ? (
                              <>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-emerald-800">
                                  {hpToTorqueLbFt(acceptedWhpLimit, row.rpm).toFixed(1)} lb-ft
                                </td>
                                <td
                                  className={`py-1 px-1.5 sm:px-2.5 border border-slate-200 font-bold ${
                                    row.delta_wtq_to_cap < -0.4 ? 'text-red-700' : 'text-emerald-800'
                                  }`}
                                >
                                  {row.delta_wtq_to_cap >= 0 ? '+' : ''}
                                  {row.delta_wtq_to_cap.toFixed(1)} lb-ft
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-600">
                                  {isGpsOnly ? '—' : `[${row.wtq_ci_low.toFixed(1)}, ${row.wtq_ci_high.toFixed(1)}]`}
                                </td>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-800">
                                  {row.bhp.toFixed(1)} BHP
                                </td>
                                <td className="py-1 px-1.5 sm:px-2.5 border border-slate-200 text-slate-600">
                                  {isGpsOnly ? 'GPS-Only' : `${estimate4thGearMph(row.rpm, data).toFixed(0)} mph`}
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 6. Mode-Aware Log Quality Summary (Compact in Personal Mode, Full 6-Gate Table in Tech Inspection) */}
            {isTechInspect ? (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Telemetry Signal &amp; Kinematic Integrity Audit
                </h3>
                <div className="overflow-x-auto rounded border border-slate-300">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                        <th className="py-1.5 px-2.5 border border-slate-300">Gate</th>
                        <th className="py-1.5 px-2.5 border border-slate-300">Verification</th>
                        <th className="py-1.5 px-2.5 border border-slate-300">Measured</th>
                        <th className="py-1.5 px-2.5 border border-slate-300">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {anticheat_gates.map((g) => (
                        <tr key={g.gate_id} className="border-b border-slate-200">
                          <td className="py-1 px-2.5 border border-slate-200 font-mono font-semibold text-slate-700">
                            {g.gate_id}
                          </td>
                          <td className="py-1 px-2.5 border border-slate-200 text-slate-900">
                            {g.name}
                          </td>
                          <td className="py-1 px-2.5 border border-slate-200 font-mono text-slate-700">
                            {g.metric_value}
                          </td>
                          <td className="py-1 px-2.5 border border-slate-200 font-mono font-bold">
                            <span
                              className={
                                g.status === 'PASS'
                                  ? 'text-emerald-700'
                                  : g.status === 'WARN'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }
                            >
                              {g.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded border border-slate-300 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Log Quality Verification:{' '}
                    {anticheat_gates.filter((g) => g.status === 'PASS').length}/
                    {anticheat_gates.length} automated GPS, throttle, gear &amp; stint checks passed
                  </span>
                </div>
                {anticheat_gates.some((g) => g.status === 'FAIL') ? (
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-red-100 text-red-800 border border-red-300">
                    INTEGRITY FLAG NOTED
                  </span>
                ) : (
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                    LOG QUALITY VERIFIED
                  </span>
                )}
              </div>
            )}

            {/* 7. Beta Estimate & Liability Disclaimer Footer */}
            <div
              className="pt-3 border-t border-slate-300 text-[10.5px] leading-snug text-slate-600"
              style={{
                borderTop: '1px solid #cbd5e1',
                paddingTop: '10px',
                marginTop: '14px',
                fontSize: '10.5px',
                lineHeight: 1.4,
                color: '#475569',
              }}
            >
              <strong style={{ color: '#0f172a' }}>Beta Estimate &amp; Disclaimer:</strong>{' '}
              Generated by LapDyno Beta, experimental software provided &ldquo;AS IS&rdquo;
              without warranty for off-track informational use only. All Wheel HP, torque, drag, and
              class figures are mathematical estimates derived from user-supplied telemetry logs and
              setup inputs&mdash;not measurements from a physical dynamometer, ECU calibration
              advice, or an official sanctioning-body compliance certification. Not affiliated with
              or endorsed by NASA, SCCA, GRIDLIFE, or any motorsport organization. Creator(s) assume
              no liability for mechanical damage, competition rulings, or on-track risk.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
