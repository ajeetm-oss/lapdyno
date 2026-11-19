import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Cpu, Loader2 } from 'lucide-react';
import { resolveCorrectionFactor } from '../exportDynoCsv';
import { computeTeamTorqueSummary } from '../torquePhysics';
import type { AnalysisResponse } from '../types';

export interface SolveStageItem {
  id: string;
  label: string;
  activeDetail: string;
  durationMs: number;
  status: 'pending' | 'running' | 'done';
  completedSummary?: string;
}

interface SolverProgressPanelProps {
  stages: SolveStageItem[];
  progressPct: number;
  elapsedMs: number;
  targetLabel: string | null;
  completed?: boolean;
  defaultExpanded?: boolean;
}

export function buildStageCompletedSummary(
  stageId: string,
  res: AnalysisResponse | null
): string | undefined {
  if (!res) return undefined;
  switch (stageId) {
    case 'ingest':
      return `${res.total_samples.toLocaleString()} rows @ ${res.sample_rate_hz.toFixed(1)} Hz • ${res.detected_platform}`;
    case 'spline': {
      const elevFt = Math.round(res.elevation_delta_m * 3.28084);
      return `${res.flying_laps_count} flying laps • ${res.track_name} • ${elevFt} ft elevation change mapped`;
    }
    case 'gears':
      return res.gps_only_mode
        ? `GPS-Only WHP Mode (no OBD RPM) • ${res.wot_samples.toLocaleString()} straightaway upper-envelope points`
        : `${res.gear_clusters.length} transmission gears identified • ${res.wot_samples.toLocaleString()} full-throttle data points`;
    case 'ols': {
      if (res.gps_only_mode) {
        return `Peak ${res.compliance.peak_whp.toFixed(1)} WHP @ ${res.compliance.peak_rpm} mph • Cd·A locked to ${res.fitted_cda_m2.toFixed(3)} m²`;
      }
      const tq = computeTeamTorqueSummary(res, 255, 1.0);
      return `Peak ${res.compliance.peak_whp.toFixed(1)} WHP @ ${res.compliance.peak_rpm.toLocaleString()} RPM • Peak ${tq.peakWtqLbFt.toFixed(1)} lb-ft @ ${tq.peakWtqRpm.toLocaleString()} RPM`;
    }
    case 'sae': {
      const passCnt = res.anticheat_gates.filter((g) => g.status === 'PASS').length;
      const sae = resolveCorrectionFactor(res.compliance, 'sae_j1349');
      return `SAE J1349 weather factor ${sae.toFixed(3)}x • ${passCnt}/${res.anticheat_gates.length} data checks clear`;
    }
    default:
      return undefined;
  }
}

export const SolverProgressPanel: React.FC<SolverProgressPanelProps> = ({
  stages,
  progressPct,
  elapsedMs,
  targetLabel,
  completed = false,
  defaultExpanded,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded ?? !completed);

  if (stages.length === 0) return null;

  // Compute per-stage live/completed fill percentages without mutating outer state
  const stageFills = stages.reduce<{ cumMs: number; fills: number[] }>(
    (acc, st) => {
      const startMs = acc.cumMs;
      const dur = Math.max(1, st.durationMs);
      let pct = 0;
      if (completed || st.status === 'done') {
        pct = 100;
      } else if (st.status !== 'pending') {
        pct = Math.min(98, Math.max(6, ((elapsedMs - startMs) / dur) * 100));
      }
      return { cumMs: startMs + dur, fills: [...acc.fills, pct] };
    },
    { cumMs: 0, fills: [] }
  ).fills;

  if (completed) {
    const doneCount = stages.filter((s) => s.status === 'done').length || stages.length;
    return (
      <section
        id="completed-solver-pipeline"
        aria-label="Completed Physics Solver Pipeline Summary"
        className="impound-panel overflow-hidden"
      >
        <button
          id="toggle-solver-pipeline-btn"
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#151C28] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-semibold text-[#F8FAFC] flex flex-wrap items-center gap-2">
                <span>How This Was Calculated &mdash; {doneCount}-Step Breakdown</span>
                <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                  Completed in {(elapsedMs / 1000).toFixed(2)}s
                </span>
              </div>
              {targetLabel && (
                <p className="text-xs sm:text-sm font-mono text-[#94A3B8] truncate">
                  File: {targetLabel}
                </p>
              )}
            </div>
          </div>

          <span className="inline-flex items-center gap-1 text-sm font-medium text-sky-300 shrink-0">
            {isExpanded ? (
              <>
                Hide Steps <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                Show Steps <ChevronDown className="w-4 h-4" />
              </>
            )}
          </span>
        </button>

        {isExpanded && (
          <div className="px-4 pb-4 pt-3 border-t border-[#1F2937] bg-[#0B0F16]">
            {/* 5-Stage Telemetry Compute Pipeline Breakdown */}
            <div className="rounded-lg bg-[#090D14] border border-[#1E293B] divide-y divide-[#161F2C]">
              {stages.map((st, idx) => (
                <div
                  key={st.id}
                  className="px-4 py-2.5 bg-emerald-950/10 flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#F1F5F9] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-[#64748B]">0{idx + 1}</span>
                          <span>{st.label}</span>
                        </div>
                        <div className="text-xs sm:text-sm font-mono mt-0.5 break-words text-emerald-300/95">
                          {st.completedSummary ?? st.activeDetail}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-xs font-mono text-right text-[#94A3B8]">
                      {st.durationMs} ms
                    </div>
                  </div>

                  {/* Per-Stage Completed Bar */}
                  <div className="pl-6">
                    <div className="w-full h-1.5 rounded-full bg-[#0C1017] overflow-hidden">
                      <div className="h-full bg-emerald-500/85 w-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label="Physics Solver Execution Progress"
      className="impound-panel p-6 sm:p-8 flex flex-col items-center"
    >
      <div className="w-full max-w-2xl space-y-5">
        {/* Header + Live Elapsed Counter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Cpu className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#F8FAFC]">
                Analyzing Track Telemetry &amp; Calculating Wheel Horsepower...
              </h2>
              <p className="text-xs font-mono text-[#94A3B8] truncate max-w-md">
                {targetLabel ? `Source: ${targetLabel}` : 'Processing multi-lap telemetry session'}
              </p>
            </div>
          </div>

          <div className="text-right font-mono">
            <div className="text-lg font-bold text-amber-400">
              {(elapsedMs / 1000).toFixed(2)}s
            </div>
            <div className="text-xs text-[#94A3B8]">{Math.round(progressPct)}% complete</div>
          </div>
        </div>

        {/* Smooth Progress Bar */}
        <div className="w-full h-2 rounded-full bg-[#0C1017] border border-[#1E293B] overflow-hidden">
          <div
            className="h-full bg-amber-500 transition-all duration-75 ease-out"
            style={{ width: `${Math.min(100, Math.max(2, progressPct))}%` }}
          />
        </div>

        {/* 5-Stage Telemetry Compute Pipeline */}
        <div className="rounded-lg bg-[#0B0F16] border border-[#1E293B] divide-y divide-[#161F2C]">
          {stages.map((st, idx) => {
            const isDone = st.status === 'done';
            const isRunning = st.status === 'running';
            const fillPct = stageFills[idx];
            return (
              <div
                key={st.id}
                className={`px-3.5 py-2.5 flex flex-col gap-1.5 transition-colors ${
                  isRunning
                    ? 'bg-amber-500/8'
                    : isDone
                    ? 'bg-emerald-950/10'
                    : 'opacity-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : isRunning ? (
                        <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-[#334155] inline-block" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F1F5F9] flex items-center gap-2">
                        <span className="font-mono text-[#64748B]">0{idx + 1}</span>
                        <span>{st.label}</span>
                      </div>
                      <div className="text-xs font-mono mt-0.5 break-words">
                        {isDone && st.completedSummary ? (
                          <span className="text-emerald-300">{st.completedSummary}</span>
                        ) : isRunning ? (
                          <span className="text-amber-200/90">{st.activeDetail}</span>
                        ) : (
                          <span className="text-[#64748B]">{st.activeDetail}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-xs font-mono text-right">
                    {isDone ? (
                      <span className="text-[#94A3B8]">{st.durationMs} ms</span>
                    ) : isRunning ? (
                      <span className="text-amber-400">solving...</span>
                    ) : (
                      <span className="text-[#475569]">queued</span>
                    )}
                  </div>
                </div>

                {/* Per-Stage Progress Bar */}
                <div className="pl-6">
                  <div className="w-full h-1 rounded-full bg-[#0C1017] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-75 ease-out ${
                        isDone ? 'bg-emerald-500/85' : isRunning ? 'bg-amber-400' : 'bg-transparent'
                      }`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
