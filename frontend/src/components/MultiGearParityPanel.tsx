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
import { enrichDynoBins } from '../torquePhysics';
import type { AnalysisResponse, CorrectionDisplayMode } from '../types';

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
  const [metric, setMetric] = useState<'whp' | 'tq'>('whp');
  const activeMetric = metric;

  const { dyno_bins, gear_clusters, compliance } = data;
  const corrScale = getCorrectionScale(compliance, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);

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
      gear3_whp: b.gear3_whp != null ? Number((b.gear3_whp * corrScale).toFixed(1)) : null,
      gear4_whp: b.gear4_whp != null ? Number((b.gear4_whp * corrScale).toFixed(1)) : null,
      gear5_whp: b.gear5_whp != null ? Number((b.gear5_whp * corrScale).toFixed(1)) : null,
      gear3_wtq: b.gear3_wtq != null ? Number((b.gear3_wtq * corrScale).toFixed(1)) : undefined,
      gear4_wtq: b.gear4_wtq != null ? Number((b.gear4_wtq * corrScale).toFixed(1)) : undefined,
      gear5_wtq: b.gear5_wtq != null ? Number((b.gear5_wtq * corrScale).toFixed(1)) : undefined,
    }));
    return enrichDynoBins(scaledBins, acceptedWhpLimit);
  }, [dyno_bins, acceptedWhpLimit, corrScale]);

  const g3Total = dyno_bins.reduce((acc, b) => acc + b.gear3_count, 0);
  const g4Total = dyno_bins.reduce((acc, b) => acc + b.gear4_count, 0);
  const g5Total = dyno_bins.reduce((acc, b) => acc + b.gear5_count, 0);

  const g3Gamma = gear_clusters.find((c) => c.gear === 3)?.inertia_gamma;
  const g4Gamma = gear_clusters.find((c) => c.gear === 4)?.inertia_gamma;
  const g5Gamma = gear_clusters.find((c) => c.gear === 5)?.inertia_gamma;

  const isGpsOnly = Boolean(data.gps_only_mode);
  const unitLabel =
    activeMetric === 'tq' ? `lb-ft (${modeMeta.shortLabel})` : `WHP (${modeMeta.shortLabel})`;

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
            Multi-gear RPM overlap parity requires an OBD-II or CAN <strong className="text-[#E2E8F0]">Engine Speed (RPM)</strong> channel to separate 3rd, 4th, and 5th gear pulls at matched RPM.
          </p>
          <div className="mt-3 rounded-lg border border-[#1E293B] bg-[#0B0F17] p-3.5 text-xs text-[#CBD5E1] space-y-1.5">
            <div>
              <span className="text-[#94A3B8]">Aero Drag Anchor:</span>{' '}
              <strong className="font-mono text-emerald-300">
                Locked to {data.fitted_cda_m2.toFixed(3)} m² Cd·A Prior
              </strong>{' '}
              {data.vision_override_active ? '(Photo Vision Refined)' : `(${data.chassis.name})`}
            </div>
            <div className="text-[#94A3B8]">
              Pair a Bluetooth/Wi-Fi OBD-II adapter (OBDLink MX+/CX, Veepeak) or Porsche Track Precision Wi-Fi on your next session to unlock 3rd/4th/5th gear parity &amp; Wheel Torque curves.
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
          <div className="inline-flex rounded bg-[#0C1017] p-0.5 border border-[#2C3A4E] mr-1">
            <button
              type="button"
              onClick={() => setMetric('whp')}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                activeMetric === 'whp' ? 'bg-amber-500/20 text-amber-300' : 'text-[#94A3B8]'
              }`}
            >
              WHP
            </button>
            <button
              type="button"
              onClick={() => setMetric('tq')}
              className={`px-2 py-0.5 rounded cursor-pointer ${
                activeMetric === 'tq' ? 'bg-sky-500/20 text-sky-300' : 'text-[#94A3B8]'
              }`}
            >
              Torque
            </button>
          </div>
          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
            G3: {g3Total}
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
            G4: {g4Total}
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            G5: {g5Total}
          </span>
        </div>
      </div>

      {/* Chart */}
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={enrichedBins} margin={{ top: 10, right: 18, bottom: 6, left: 0 }}>
            <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
            <XAxis
              dataKey="rpm"
              type="number"
              domain={['dataMin - 100', 'dataMax + 100']}
              stroke="#94A3B8"
              tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
            />
            <YAxis
              domain={['auto', 'auto']}
              stroke="#94A3B8"
              tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
              width={48}
              label={{
                value: unitLabel,
                angle: -90,
                position: 'insideLeft',
                fill: '#64748B',
                fontSize: 12,
              }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0C1017',
                borderColor: '#334155',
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
              stroke="#64748B"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey={activeMetric === 'tq' ? 'gear3_wtq' : 'gear3_whp'}
              name={g3Gamma != null ? `3rd Gear (γ=${g3Gamma.toFixed(3)})` : '3rd Gear'}
              stroke="#F59E0B"
              strokeWidth={2.4}
              connectNulls
              dot={{ r: 4, fill: '#F59E0B', strokeWidth: 0 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey={activeMetric === 'tq' ? 'gear4_wtq' : 'gear4_whp'}
              name={g4Gamma != null ? `4th Gear (γ=${g4Gamma.toFixed(3)})` : '4th Gear'}
              stroke="#38BDF8"
              strokeWidth={2.4}
              connectNulls
              dot={{ r: 4, fill: '#38BDF8', strokeWidth: 0 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey={activeMetric === 'tq' ? 'gear5_wtq' : 'gear5_whp'}
              name={g5Gamma != null ? `5th Gear (γ=${g5Gamma.toFixed(3)})` : '5th Gear'}
              stroke="#10B981"
              strokeWidth={2.4}
              connectNulls
              dot={{ r: 4, fill: '#10B981', strokeWidth: 0 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Detected Gear Ratio Strip */}
      <div className="mt-3 pt-2.5 border-t border-[#1F2937]">
        <div className="text-xs text-[#94A3B8] mb-1.5">
          Detected Transmission Gear Ratios (<code className="font-mono">RPM / km/h</code>):
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {gear_clusters.map((gc) => (
            <div
              key={gc.gear}
              className="rounded bg-[#0C1017] border border-[#243042] px-2 py-1 text-center"
            >
              <div className="text-xs font-semibold text-[#94A3B8]">Gear {gc.gear}</div>
              <div className="text-xs font-mono font-bold text-[#F1F5F9]">
                {gc.rpm_per_kmh.toFixed(2)}
              </div>
              <div className="text-xs font-mono text-sky-400">{gc.relative_ratio.toFixed(2)}:1</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
