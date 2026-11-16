import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  GitCommitHorizontal,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  Wrench,
} from 'lucide-react';
import { getCorrectionScale } from '../exportDynoCsv';
import {
  detectDefaultEngineArch,
  runTeamTorqueCalibrationAi,
} from '../teamCalibrationAi';
import type {
  AnalysisResponse,
  CalibrationEngineArch,
  CorrectionDisplayMode,
  FrontierProviderConfig,
  TargetCurvePoint,
  TeamCalibrationPlan,
} from '../types';

interface TeamTorqueAiEngineerPanelProps {
  data: AnalysisResponse;
  acceptedWhpLimit: number;
  correctionMode?: CorrectionDisplayMode;
  providerConfig: FrontierProviderConfig;
  showTargetOverlay: boolean;
  onToggleTargetOverlay: (next: boolean) => void;
  onTargetCurveChange: (pts: TargetCurvePoint[] | null) => void;
}

export const TeamTorqueAiEngineerPanel: React.FC<TeamTorqueAiEngineerPanelProps> = ({
  data,
  acceptedWhpLimit,
  correctionMode = 'sae_j1349',
  providerConfig,
  showTargetOverlay,
  onToggleTargetOverlay,
  onTargetCurveChange,
}) => {
  const [engineArch, setEngineArch] = useState<CalibrationEngineArch>(() =>
    detectDefaultEngineArch(data.chassis)
  );
  const [guardbandWhp, setGuardbandWhp] = useState<number>(1.5);
  const [rawPlan, setRawPlan] = useState<TeamCalibrationPlan | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const synthTokenRef = useRef<number>(0);
  const lastChassisIdRef = useRef<string>(data.chassis.id);
  const corrScale = getCorrectionScale(data.compliance, correctionMode);

  // Sync default engine architecture if user switches vehicle chassis
  useEffect(() => {
    if (lastChassisIdRef.current !== data.chassis.id) {
      lastChassisIdRef.current = data.chassis.id;
      setEngineArch(detectDefaultEngineArch(data.chassis));
    }
  }, [data.chassis]);

  const executeCalibrationSynthesis = useCallback(
    async (
      targetArch: CalibrationEngineArch,
      targetLimit: number,
      targetGuardband: number,
      scale: number
    ) => {
      const token = ++synthTokenRef.current;
      setIsSynthesizing(true);
      setElapsedMs(0);
      const tStart = performance.now();

      const timer = setInterval(() => {
        if (synthTokenRef.current === token) {
          setElapsedMs(performance.now() - tStart);
        }
      }, 50);

      try {
        const safeScale = scale > 0.25 ? scale : 1.0;
        const saeEquivalentLimit = Number((targetLimit / safeScale).toFixed(2));
        const saeEquivalentGuardband = Number((targetGuardband / safeScale).toFixed(2));
        const result = await runTeamTorqueCalibrationAi(
          data,
          saeEquivalentLimit,
          saeEquivalentGuardband,
          targetArch,
          providerConfig
        );
        if (synthTokenRef.current !== token) return;
        setRawPlan(result);
        onTargetCurveChange(result.target_curve_50rpm);
      } finally {
        clearInterval(timer);
        if (synthTokenRef.current === token) {
          setIsSynthesizing(false);
        }
      }
    },
    [data, providerConfig, onTargetCurveChange]
  );

  // Automatically synthesize calibration plan when session, WHP cap, guardband, correction mode, or engine arch changes (debounced)
  useEffect(() => {
    const debounce = setTimeout(() => {
      executeCalibrationSynthesis(engineArch, acceptedWhpLimit, guardbandWhp, corrScale);
    }, 220);
    return () => {
      clearTimeout(debounce);
    };
  }, [
    data.session_id,
    data.compliance.peak_whp,
    acceptedWhpLimit,
    guardbandWhp,
    corrScale,
    engineArch,
    executeCalibrationSynthesis,
  ]);

  useEffect(() => {
    return () => {
      onTargetCurveChange(null);
    };
  }, [onTargetCurveChange]);

  const plan = useMemo<TeamCalibrationPlan | null>(() => {
    if (!rawPlan) return null;
    const dispGuardedCeiling = Math.max(60, Number((acceptedWhpLimit - guardbandWhp).toFixed(1)));
    return {
      ...rawPlan,
      accepted_whp_limit: acceptedWhpLimit,
      guardband_whp: guardbandWhp,
      guarded_ceiling_whp: dispGuardedCeiling,
      shift_drops: rawPlan.shift_drops.map((sd) => ({
        ...sd,
        landing_headroom_lbft: Number((sd.landing_headroom_lbft * corrScale).toFixed(1)),
      })),
      rpm_zones: rawPlan.rpm_zones.map((z) => ({
        ...z,
        measured_avg_whp: Number((z.measured_avg_whp * corrScale).toFixed(1)),
        measured_avg_wtq_lbft: Number((z.measured_avg_wtq_lbft * corrScale).toFixed(1)),
        target_avg_whp: Number((z.target_avg_whp * corrScale).toFixed(1)),
        target_avg_wtq_lbft: Number((z.target_avg_wtq_lbft * corrScale).toFixed(1)),
        delta_wtq_lbft: Number((z.delta_wtq_lbft * corrScale).toFixed(1)),
      })),
    };
  }, [rawPlan, acceptedWhpLimit, guardbandWhp, corrScale]);

  const guardedCeiling = Math.max(60, Number((acceptedWhpLimit - guardbandWhp).toFixed(1)));
  const primaryShift = plan?.shift_drops[0];

  return (
    <section
      aria-label="Internal Team AI Torque Calibration Engineer"
      className="impound-panel p-4 sm:p-5 border-sky-500/35 bg-gradient-to-b from-[#0E1522] to-[#0B0F17]"
    >
      {/* Top Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#1E2B3E]">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-[#F8FAFC]">
                AI Calibration Engineer — Flat-Cap Torque &amp; Straightaway{' '}
                <code className="font-mono text-emerald-300">&Delta;t</code> Optimizer
              </h3>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-300">
                TEAM SECRET • SHIFT+T
              </span>
              {plan && !isSynthesizing && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#0A0E16] border border-[#253449] text-[#94A3B8]">
                  {plan.engine_badge} &bull; {(plan.solve_duration_ms / 1000).toFixed(2)}s
                </span>
              )}
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Shapes midrange wheel torque up to your legal power ceiling without adding peak WHP, and integrates longitudinal lap-time savings across{' '}
              <span className="text-[#E2E8F0] font-medium">{data.track_name}</span>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleTargetOverlay(!showTargetOverlay)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
              showTargetOverlay
                ? 'bg-violet-500/20 hover:bg-violet-500/30 border-violet-400/50 text-violet-200'
                : 'bg-[#121A28] hover:bg-[#192436] border-[#2B3B52] text-[#94A3B8]'
            }`}
          >
            {showTargetOverlay ? (
              <>
                <Eye className="w-3.5 h-3.5 text-violet-300" />
                Dyno Target Overlay: ON
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                Dyno Target Overlay: OFF
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isSynthesizing}
            onClick={() =>
              executeCalibrationSynthesis(engineArch, acceptedWhpLimit, guardbandWhp, corrScale)
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-50 border border-sky-400/45 text-sky-200 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSynthesizing ? 'animate-spin' : ''}`} />
            Re-Synthesize Plan
          </button>
        </div>
      </div>

      {/* Controls Row: Engine Architecture + Guardband Buffer */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#0A0E16] border border-[#1D293B]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#94A3B8] flex items-center gap-1.5 mr-1">
            <Wrench className="w-3.5 h-3.5 text-sky-400" />
            ECU Control Strategy:
          </span>
          {(
            [
              { id: 'na_vvt', label: 'NA VVT / Cam & Spark' },
              { id: 'turbo_wastegate', label: 'Turbo Boost-by-RPM' },
              { id: 'dbw_electronic', label: 'DBW Flat-Power Limiter' },
            ] as { id: CalibrationEngineArch; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setEngineArch(opt.id)}
              className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer transition-colors ${
                engineArch === opt.id
                  ? 'bg-sky-500/25 border border-sky-400/50 text-sky-200'
                  : 'bg-[#121A27] hover:bg-[#192334] border border-[#263449] text-[#94A3B8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs text-[#94A3B8] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Safety Buffer Below {acceptedWhpLimit} WHP:
          </span>
          <div className="flex items-center">
            <button
              type="button"
              aria-label="Decrease safety guardband by 0.5 WHP"
              onClick={() =>
                setGuardbandWhp((g) => Math.max(0, Number((g - 0.5).toFixed(1))))
              }
              className="px-2 py-0.5 bg-[#162030] hover:bg-[#1E2C42] border border-[#2E4059] rounded-l text-xs font-mono cursor-pointer"
            >
              -
            </button>
            <span className="px-2.5 py-0.5 bg-[#0C1017] border-y border-[#2E4059] text-xs font-mono font-bold text-emerald-300">
              {guardbandWhp.toFixed(1)} WHP
            </span>
            <button
              type="button"
              aria-label="Increase safety guardband by 0.5 WHP"
              onClick={() =>
                setGuardbandWhp((g) => Math.min(8.0, Number((g + 0.5).toFixed(1))))
              }
              className="px-2 py-0.5 bg-[#162030] hover:bg-[#1E2C42] border border-[#2E4059] rounded-r text-xs font-mono cursor-pointer"
            >
              +
            </button>
          </div>
          <span className="text-xs font-mono text-[#CBD5E1]">
            &rarr; Target Ceiling:{' '}
            <strong className="text-violet-300">{guardedCeiling.toFixed(1)} WHP</strong>
          </span>
        </div>
      </div>

      {/* Variable-Duration Runtime Thinking State */}
      {isSynthesizing ? (
        <div className="mt-4 p-6 rounded-lg bg-[#090D14] border border-sky-500/25 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-semibold text-[#F1F5F9] flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-sky-400" />
                Computing Flat-Cap ECU Torque Targets &amp; Straightaway Forward Simulation...
              </div>
              <p className="text-xs font-mono text-[#94A3B8] mt-0.5">
                Integrating {data.track_map.filter((s) => s.is_wot_zone).length * 10}m of WOT track grade spline &bull; Evaluating gear-shift RPM drops &bull; Clamping &le; {guardedCeiling.toFixed(1)} WHP
              </p>
            </div>
          </div>
          <div className="text-right font-mono shrink-0">
            <div className="text-base font-bold text-sky-300">
              {(elapsedMs / 1000).toFixed(2)}s
            </div>
            <div className="text-[11px] text-[#64748B]">runtime inference</div>
          </div>
        </div>
      ) : (
        plan && (
          <div className="mt-4 space-y-4">
            {/* 3 High-Signal Motorsport Setup KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* KPI 1: Straightaway Lap-Time Gain */}
              <div className="p-3.5 rounded-lg bg-[#0A0F18] border border-emerald-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-200 flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-emerald-400" />
                    Projected WOT Lap-Time Gain
                  </span>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                    +{plan.straightaway_sim.max_trap_speed_gain_mph.toFixed(1)} mph Trap
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-mono font-bold text-emerald-400">
                    {plan.straightaway_sim.lap_time_delta_s <= 0
                      ? `${plan.straightaway_sim.lap_time_delta_s.toFixed(2)} s`
                      : `+${plan.straightaway_sim.lap_time_delta_s.toFixed(2)} s`}
                  </span>
                  <span className="text-xs font-mono text-[#94A3B8]">per lap (WOT straights)</span>
                </div>
                <div className="mt-1 text-[11px] font-mono text-[#94A3B8]">
                  {plan.straightaway_sim.baseline_wot_time_s.toFixed(2)}s &rarr;{' '}
                  {plan.straightaway_sim.optimized_wot_time_s.toFixed(2)}s across{' '}
                  {plan.straightaway_sim.wot_sector_count} WOT zones ({plan.straightaway_sim.total_wot_distance_m}m)
                </div>
              </div>

              {/* KPI 2: Upshift Landing RPM Sweet Spot */}
              <div className="p-3.5 rounded-lg bg-[#0A0F18] border border-sky-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-sky-200 flex items-center gap-1.5">
                    <GitCommitHorizontal className="w-3.5 h-3.5 text-sky-400" />
                    Upshift Landing Sweet Spot
                  </span>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                    {primaryShift?.transition_label ?? '3 -> 4 Shift'}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-mono font-bold text-sky-300">
                    {primaryShift ? primaryShift.landing_rpm.toLocaleString() : '5,450'}
                  </span>
                  <span className="text-xs font-mono font-semibold text-sky-400">RPM</span>
                  {primaryShift && (
                    <span className="text-xs font-mono text-emerald-300">
                      (+{primaryShift.landing_headroom_lbft.toFixed(1)} lb-ft legal gap)
                    </span>
                  )}
                </div>
                <div className="mt-1 text-[11px] font-mono text-[#94A3B8]">
                  {plan.shift_drops
                    .map(
                      (d) =>
                        `${d.transition_label.replace(/Gear /g, 'G')}: ${d.shift_from_rpm}→${d.landing_rpm}`
                    )
                    .join(' • ')}
                </div>
              </div>

              {/* KPI 3: Guarded Flat-Power Target */}
              <div className="p-3.5 rounded-lg bg-[#0A0F18] border border-violet-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-violet-200 flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-violet-400" />
                    AI Target Flat-Power Ceiling
                  </span>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300">
                    -{plan.guardband_whp.toFixed(1)} WHP Guard
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="text-2xl font-mono font-bold text-violet-300">
                    {plan.guarded_ceiling_whp.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono font-semibold text-violet-400">WHP</span>
                  <span className="text-xs font-mono text-[#94A3B8]">
                    (Cap: {plan.accepted_whp_limit} WHP)
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-mono text-[#94A3B8]">
                  Max Trap: {plan.straightaway_sim.baseline_max_trap_mph.toFixed(1)} &rarr;{' '}
                  {plan.straightaway_sim.optimized_max_trap_mph.toFixed(1)} mph
                </div>
              </div>
            </div>

            {/* AI Calibration Strategy Narrative */}
            <div className="p-3.5 rounded-lg bg-[#0C121D] border border-[#22324A] space-y-1.5">
              <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                Calibration Engineer Strategy Brief
              </div>
              <p className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
                {plan.headline_strategy}
              </p>
              <p className="text-xs font-mono text-[#94A3B8] pt-1 border-t border-[#1A2638]">
                <strong className="text-emerald-300">Guardband Note:</strong> {plan.guardrail_note}
              </p>
            </div>

            {/* 4-Band ECU Calibration Trim Table */}
            <div className="overflow-x-auto rounded-lg border border-[#1E293B]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0C1017] text-[#94A3B8] border-b border-[#1E293B]">
                    <th className="py-2.5 px-3 font-semibold">Operating RPM Window</th>
                    <th className="py-2.5 px-3 font-semibold font-mono">Measured Avg</th>
                    <th className="py-2.5 px-3 font-semibold font-mono text-violet-300">
                      AI Target Avg
                    </th>
                    <th className="py-2.5 px-3 font-semibold font-mono">Net Torque Trim</th>
                    <th className="py-2.5 px-3 font-semibold">ECU Lever &amp; Recommended Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#161F2C] bg-[#090D14]">
                  {plan.rpm_zones.map((z) => {
                    const isGain = z.delta_wtq_lbft >= 1.0;
                    const isCut = z.delta_wtq_lbft <= -0.5;
                    return (
                      <tr key={z.zone_id} className="hover:bg-[#111826]">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#F1F5F9]">{z.zone_label}</div>
                          <div className="font-mono text-[11px] text-[#94A3B8]">
                            {z.rpm_range_label}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#CBD5E1]">
                          <div>{z.measured_avg_wtq_lbft.toFixed(1)} lb-ft</div>
                          <div className="text-[11px] text-[#64748B]">
                            {z.measured_avg_whp.toFixed(1)} WHP
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-violet-300">
                          <div>{z.target_avg_wtq_lbft.toFixed(1)} lb-ft</div>
                          <div className="text-[11px] text-violet-400/80">
                            {z.target_avg_whp.toFixed(1)} WHP
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-semibold ${
                              isGain
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : isCut
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : 'bg-sky-500/10 text-sky-300 border border-sky-500/25'
                            }`}
                          >
                            {z.delta_wtq_lbft >= 0 ? '+' : ''}
                            {z.delta_wtq_lbft.toFixed(1)} lb-ft ({z.recommended_trim_pct >= 0 ? '+' : ''}
                            {z.recommended_trim_pct.toFixed(1)}%)
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#CBD5E1] max-w-md">
                          <span className="font-mono text-[11px] font-semibold text-sky-300 block mb-0.5">
                            {z.ecu_lever}
                          </span>
                          <span>{z.calibration_action}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Chassis Dyno & Track Verification Checklist */}
            <div className="p-3 rounded-lg bg-[#0A0E16] border border-[#1B2638]">
              <div className="text-xs font-semibold text-[#CBD5E1] mb-2">
                Dyno Cell &amp; Track Validation Protocol
              </div>
              <ul className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 text-xs text-[#94A3B8]">
                {plan.calibration_checklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 p-2 rounded bg-[#0E1420] border border-[#1B2636]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )
      )}
    </section>
  );
};
