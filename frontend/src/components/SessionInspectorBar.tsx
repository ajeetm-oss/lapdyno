import React, { useState } from 'react';
import { Cable, ListOrdered } from 'lucide-react';
import type { AnalysisResponse } from '../types';

interface SessionInspectorBarProps {
  data: AnalysisResponse;
}

const CHANNEL_FRIENDLY_LABELS: Record<string, string> = {
  velocity_kmh: 'Ground / GPS Speed',
  lat_deg: 'GPS Latitude',
  lon_deg: 'GPS Longitude',
  alt_m: 'Track Elevation',
  satellites: 'GPS Satellites',
  rpm: 'Engine Speed (RPM)',
  tps_pct: 'Throttle Position',
  brake_bar: 'Brake Pressure / Gate',
  lat_g: 'Lateral G',
  steer_deg: 'Steering Angle',
  time_s: 'Session Clock / Time',
  dist_m: 'Lap Distance',
  fuel_pct: 'Fuel Level',
  lap_col: 'Lap Marker',
};

export const SessionInspectorBar: React.FC<SessionInspectorBarProps> = ({ data }) => {
  const [activeTab, setActiveTab] = useState<'channels' | 'laps'>('channels');

  return (
    <section aria-label="Telemetry Channel Mapping and Lap Audit" className="impound-panel p-4 mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('channels')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'channels'
                ? 'bg-[#1E293B] border-sky-500/50 text-sky-300'
                : 'bg-[#0C1017] border-[#243042] text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Cable className="w-3.5 h-3.5" />
            Detected File Columns ({data.detected_platform})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('laps')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === 'laps'
                ? 'bg-[#1E293B] border-amber-500/50 text-amber-300'
                : 'bg-[#0C1017] border-[#243042] text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            Lap-by-Lap Breakdown ({data.flying_laps_count} Flying / {data.total_laps} Total Laps)
          </button>
        </div>

        <div className="text-xs font-mono text-[#94A3B8]">
          Rate: <strong className="text-[#E2E8F0]">{data.sample_rate_hz.toFixed(1)} Hz</strong> &bull; Total Rows:{' '}
          <strong className="text-[#E2E8F0]">{data.total_samples.toLocaleString()}</strong> &bull; WOT Rows:{' '}
          <strong className="text-emerald-400">{data.wot_samples.toLocaleString()}</strong>
        </div>
      </div>

      {activeTab === 'channels' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
          {data.channel_mappings.map((ch) => (
            <div
              key={ch.canonical_name}
              className="rounded-md bg-[#0C1017] border border-[#1F2937] px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#E2E8F0] truncate">
                  {CHANNEL_FRIENDLY_LABELS[ch.canonical_name] || ch.canonical_name}
                </div>
                <div className="text-xs font-mono text-[#94A3B8] truncate" title={ch.source_column}>
                  col: <span className="text-sky-300">{ch.source_column}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`text-xs font-mono px-1.5 py-0.5 rounded ${
                    ch.status === 'mapped'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                      : 'bg-amber-500/10 text-amber-300 border border-amber-500/25'
                  }`}
                >
                  {ch.source_unit === ch.target_unit
                    ? ch.target_unit
                    : `${ch.source_unit}→${ch.target_unit}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto border border-[#1F2937] rounded-md bg-[#0C1017]">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead className="sticky top-0 bg-[#141B26] text-[#94A3B8] border-b border-[#2C3A4E]">
              <tr>
                <th className="py-2 px-3">Lap</th>
                <th className="py-2 px-3">Classification</th>
                <th className="py-2 px-3">Lap Time</th>
                <th className="py-2 px-3">2D GPS Loop</th>
                <th className="py-2 px-3">&int; v&middot;dt Dist</th>
                <th className="py-2 px-3">Loop Error</th>
                <th className="py-2 px-3">Fuel Level</th>
                <th className="py-2 px-3">Est. Mass</th>
                <th className="py-2 px-3">Top Speed</th>
                <th className="py-2 px-3">WOT Samples</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2230]">
              {data.laps.map((lp) => (
                <tr
                  key={lp.lap_number}
                  className={
                    lp.is_golden
                      ? 'bg-amber-500/15 text-amber-200'
                      : lp.is_flying
                      ? 'text-[#E2E8F0]'
                      : 'text-[#64748B] bg-[#090C11]'
                  }
                >
                  <td className="py-1.5 px-3 font-bold">Lap {lp.lap_number}</td>
                  <td className="py-1.5 px-3">
                    {lp.is_golden ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#0A0D12] font-bold">
                        GOLDEN LAP
                      </span>
                    ) : lp.is_flying ? (
                      <span className="text-emerald-400">FLYING</span>
                    ) : (
                      <span>OUT / IN LAP</span>
                    )}
                  </td>
                  <td className="py-1.5 px-3">{lp.lap_time_formatted}</td>
                  <td className="py-1.5 px-3">{lp.gps_distance_m.toFixed(1)} m</td>
                  <td className="py-1.5 px-3">{lp.integrated_v_distance_m.toFixed(1)} m</td>
                  <td
                    className={`py-1.5 px-3 ${
                      Math.abs(lp.distance_error_pct) > 0.5 ? 'text-red-400 font-bold' : 'text-emerald-400'
                    }`}
                  >
                    {lp.distance_error_pct >= 0 ? '+' : ''}
                    {lp.distance_error_pct.toFixed(2)}%
                  </td>
                  <td className="py-1.5 px-3">
                    {lp.fuel_level_pct !== null ? `${lp.fuel_level_pct.toFixed(0)}%` : '—'}
                  </td>
                  <td className="py-1.5 px-3">{lp.estimated_mass_lbs.toFixed(0)} lbs</td>
                  <td className="py-1.5 px-3">
                    {lp.top_speed_mph.toFixed(1)} mph ({lp.top_speed_kmh.toFixed(0)} km/h)
                  </td>
                  <td className="py-1.5 px-3 font-semibold">{lp.wot_sample_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
