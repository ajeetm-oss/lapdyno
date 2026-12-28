import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getCorrectionModeMeta, getCorrectionScale } from '../exportDynoCsv';
import { useAppPreferences } from '../preferencesContext';
import { enrichDynoBins } from '../torquePhysics';
import type { AnalysisResponse, CorrectionDisplayMode } from '../types';
import {
  convertTorque,
  formatVehicleDisplayName,
  getGearColor,
  getGearSymbol,
  KMH_PER_MPH,
  torqueUnitLabel,
} from '../unitSystem';

interface MultiGearParityPanelProps {
  data: AnalysisResponse;
  teamTorqueMode?: boolean;
  acceptedWhpLimit?: number;
  correctionMode?: CorrectionDisplayMode;
}

export const MultiGearParityPanel: React.FC<MultiGearParityPanelProps> = ({
  data,
  acceptedWhpLimit = 255,
  correctionMode = 'sae_j1349',
}) => {
  const { unitSystem, theme, workspaceMode } = useAppPreferences();
  const [metric, setMetric] = useState<'whp' | 'tq'>('whp');
  const activeMetric = metric;

  const { dyno_bins, gear_clusters, compliance } = data;
  const corrScale = getCorrectionScale(compliance, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const tqUnit = torqueUnitLabel(unitSystem);

  const enrichedBins = useMemo(() => {
    const scaledBins = dyno_bins.map((b) => ({
      ...b,
      whp: Number((b.whp * corrScale).toFixed(1)),
      whp_ci_low: Number((b.whp_ci_low * corrScale).toFixed(1)),
      whp_ci_high: Number((b.whp_ci_high * corrScale).toFixed(1)),
      bhp: Number((b.bhp * corrScale).toFixed(1)),
      wtq_lbft:
        b.wtq_lbft !== undefined
          ? Number(convertTorque(b.wtq_lbft * corrScale, unitSystem).toFixed(1))
          : undefined,
      wtq_ci_low:
        b.wtq_ci_low !== undefined
          ? Number(convertTorque(b.wtq_ci_low * corrScale, unitSystem).toFixed(1))
          : undefined,
      wtq_ci_high:
        b.wtq_ci_high !== undefined
          ? Number(convertTorque(b.wtq_ci_high * corrScale, unitSystem).toFixed(1))
          : undefined,
      gear3_whp: b.gear3_whp != null ? Number((b.gear3_whp * corrScale).toFixed(1)) : null,
      gear4_whp: b.gear4_whp != null ? Number((b.gear4_whp * corrScale).toFixed(1)) : null,
      gear5_whp: b.gear5_whp != null ? Number((b.gear5_whp * corrScale).toFixed(1)) : null,
      gear3_wtq:
        b.gear3_wtq != null
          ? Number(convertTorque(b.gear3_wtq * corrScale, unitSystem).toFixed(1))
          : undefined,
      gear4_wtq:
        b.gear4_wtq != null
          ? Number(convertTorque(b.gear4_wtq * corrScale, unitSystem).toFixed(1))
          : undefined,
      gear5_wtq:
        b.gear5_wtq != null
          ? Number(convertTorque(b.gear5_wtq * corrScale, unitSystem).toFixed(1))
          : undefined,
    }));
    const enriched = enrichDynoBins(scaledBins, acceptedWhpLimit);
    if (unitSystem !== 'metric') return enriched;
    // enrichDynoBins recomputes gear*_wtq in lb-ft from gear*_whp when missing; ensure N·m scaling
    return enriched.map((row) => ({
      ...row,
      wtq_lbft: Number(convertTorque(row.wtq_lbft, 'metric').toFixed(1)),
      gear3_wtq: row.gear3_wtq != null ? Number(convertTorque(row.gear3_wtq, 'metric').toFixed(1)) : null,
      gear4_wtq: row.gear4_wtq != null ? Number(convertTorque(row.gear4_wtq, 'metric').toFixed(1)) : null,
      gear5_wtq: row.gear5_wtq != null ? Number(convertTorque(row.gear5_wtq, 'metric').toFixed(1)) : null,
    }));
  }, [dyno_bins, acceptedWhpLimit, corrScale, unitSystem]);

  const g3Total = dyno_bins.reduce((acc, b) => acc + b.gear3_count, 0);
  const g4Total = dyno_bins.reduce((acc, b) => acc + b.gear4_count, 0);
  const g5Total = dyno_bins.reduce((acc, b) => acc + b.gear5_count, 0);

  const g3Gamma = gear_clusters.find((c) => c.gear === 3)?.inertia_gamma;
  const g4Gamma = gear_clusters.find((c) => c.gear === 4)?.inertia_gamma;
  const g5Gamma = gear_clusters.find((c) => c.gear === 5)?.inertia_gamma;

  const g3Color = getGearColor(3, theme);
  const g4Color = getGearColor(4, theme);
  const g5Color = getGearColor(5, theme);

  const isGpsOnly = Boolean(data.gps_only_mode);
  const unitLabel =
    activeMetric === 'tq' ? `${tqUnit} (${modeMeta.shortLabel})` : `WHP (${modeMeta.shortLabel})`;

  if (isGpsOnly) {
    return (
      <div className="impound-panel p-5 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-[#F1F5F9]">
              Multi-Gear Power Check (3rd / 4th / 5th Gear)
            </h3>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-300">
              GPS-Only WHP Mode
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
            Multi-gear RPM overlap checks require an OBD-II or CAN{' '}
            <strong className="text-[#E2E8F0]">Engine Speed (RPM)</strong> channel to compare 3rd,
            4th, and 5th gear pulls at matched RPM.
          </p>
          <div className="mt-3 rounded-lg border border-[#1E293B] bg-[#0B0F17] p-3.5 text-xs text-[#CBD5E1] space-y-1.5">
            <div>
              <span className="text-[#94A3B8]">Aero Drag Reference:</span>{' '}
              <strong className="font-mono text-emerald-300">
                {data.fitted_cda_m2.toFixed(3)} m² Cd·A
              </strong>{' '}
              ({formatVehicleDisplayName(data.chassis.name, workspaceMode)})
            </div>
            <div className="text-[#94A3B8]">
              Pair a Bluetooth/Wi-Fi OBD-II adapter on your next session to unlock multi-gear parity
              and Wheel Torque curves.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="impound-panel p-4 flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F5F9]">
            Multi-Gear Power Check (3rd / 4th / 5th Gear)
          </h3>
          <p className="text-xs text-[#94A3B8]">
            Verifies that 3rd, 4th, and 5th gear full-throttle pulls match in{' '}
            {activeMetric === 'tq' ? 'wheel torque' : 'wheel power'} across different road speeds
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <div
            className="inline-flex rounded bg-[#0C1017] p-0.5 border border-[#2C3A4E] mr-1"
            role="group"
            aria-label="Multi-gear metric"
          >
            <button
              type="button"
              aria-pressed={activeMetric === 'whp'}
              onClick={() => setMetric('whp')}
              className={`touch-inline px-2.5 py-0.5 rounded cursor-pointer font-semibold ${
                activeMetric === 'whp' ? 'bg-amber-500/20 text-amber-300' : 'text-[#94A3B8]'
              }`}
            >
              WHP
            </button>
            <button
              type="button"
              aria-pressed={activeMetric === 'tq'}
              onClick={() => setMetric('tq')}
              className={`touch-inline px-2.5 py-0.5 rounded cursor-pointer font-semibold ${
                activeMetric === 'tq' ? 'bg-sky-500/20 text-sky-300' : 'text-[#94A3B8]'
              }`}
            >
              Torque ({tqUnit})
            </button>
          </div>
          <span
            title={
              g3Gamma != null
                ? `3rd gear full-throttle samples (rotational drivetrain inertia +${(g3Gamma * 100).toFixed(1)}%)`
                : '3rd gear full-throttle samples'
            }
            className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/35"
          >
            {getGearSymbol(3)} G3: {g3Total}
          </span>
          <span
            title={
              g4Gamma != null
                ? `4th gear full-throttle samples (rotational drivetrain inertia +${(g4Gamma * 100).toFixed(1)}%)`
                : '4th gear full-throttle samples'
            }
            className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/35"
          >
            {getGearSymbol(4)} G4: {g4Total}
          </span>
          <span
            title={
              g5Gamma != null
                ? `5th gear full-throttle samples (rotational drivetrain inertia +${(g5Gamma * 100).toFixed(1)}%)`
                : '5th gear full-throttle samples'
            }
            className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
          >
            {getGearSymbol(5)} G5: {g5Total}
          </span>
        </div>
      </div>

      {/* Chart */}
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={enrichedBins} margin={{ top: 10, right: 18, bottom: 6, left: 0 }}>
            <CartesianGrid
              stroke={theme === 'daylight' ? '#CBD5E1' : '#1E293B'}
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="rpm"
              type="number"
              domain={['dataMin - 100', 'dataMax + 100']}
              stroke={theme === 'daylight' ? '#475569' : '#94A3B8'}
              tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
            />
            <YAxis
              domain={['auto', 'auto']}
              stroke={theme === 'daylight' ? '#475569' : '#94A3B8'}
              tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
              width={52}
              label={{
                value: unitLabel,
                angle: -90,
                position: 'insideLeft',
                fill: theme === 'daylight' ? '#475569' : '#8E9EB3',
                fontSize: 12,
              }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: theme === 'daylight' ? '#FFFFFF' : '#0C1017',
                borderColor: theme === 'daylight' ? '#94A3B8' : '#334155',
                color: theme === 'daylight' ? '#0F172A' : '#F1F5F9',
                borderRadius: '8px',
                fontSize: '12px',
                fontFamily: 'JetBrains Mono',
              }}
              formatter={(val: unknown, name: unknown) => [
                val != null ? `${Number(val).toFixed(1)} ${unitLabel}` : 'No WOT Pulls',
                String(name),
              ]}
              labelFormatter={(rpm) => `${Number(rpm).toLocaleString()} RPM (250-RPM Bin)`}
            />
            <Legend wrapperStyle={{ fontSize: '12px', fontFamily: 'Inter' }} />

            <Line
              type="monotone"
              dataKey={activeMetric === 'tq' ? 'wtq_lbft' : 'whp'}
              name={`Combined Mean ${unitLabel}`}
              stroke={theme === 'daylight' ? '#64748B' : '#8E9EB3'}
              strokeWidth={1.6}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey={activeMetric === 'tq' ? 'gear3_wtq' : 'gear3_whp'}
              name="▲ 3rd Gear"
              stroke={g3Color}
              strokeWidth={2.5}
              connectNulls
              dot={{ r: 4, fill: g3Color, strokeWidth: 0 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey={activeMetric === 'tq' ? 'gear4_wtq' : 'gear4_whp'}
              name="● 4th Gear"
              stroke={g4Color}
              strokeWidth={2.5}
              connectNulls
              dot={{ r: 4, fill: g4Color, strokeWidth: 0 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey={activeMetric === 'tq' ? 'gear5_wtq' : 'gear5_whp'}
              name="■ 5th Gear"
              stroke={g5Color}
              strokeWidth={2.5}
              connectNulls
              dot={{ r: 4, fill: g5Color, strokeWidth: 0 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Detected Gear Ratio Strip (Responsive 2-col on mobile, 5-col on sm+) */}
      <div className="mt-3 pt-2.5 border-t border-[#1F2937]">
        <div className="text-xs text-[#94A3B8] mb-1.5">
          Detected Transmission Gear Ratios (
          <code className="font-mono">
            RPM per {unitSystem === 'metric' ? 'km/h' : 'mph'}
          </code>
          ):
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {gear_clusters.map((gc) => {
            const rpmPerSpeed =
              unitSystem === 'metric' ? gc.rpm_per_kmh : gc.rpm_per_kmh * KMH_PER_MPH;
            return (
              <div
                key={gc.gear}
                title={`Rotational inertia allowance: +${(gc.inertia_gamma * 100).toFixed(1)}%`}
                className="rounded bg-[#0C1017] border border-[#243042] px-2.5 py-1.5 text-center"
              >
                <div className="text-xs font-semibold text-[#94A3B8]">
                  {getGearSymbol(gc.gear)} Gear {gc.gear}
                </div>
                <div className="text-xs font-mono font-bold text-[#F1F5F9]">
                  {rpmPerSpeed.toFixed(1)}
                </div>
                <div className="text-xs font-mono text-sky-400">
                  {gc.relative_ratio.toFixed(2)}:1
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
