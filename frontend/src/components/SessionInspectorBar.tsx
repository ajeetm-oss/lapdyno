import React, { useMemo, useState } from 'react';
import { Cable, ListOrdered, MapPin } from 'lucide-react';
import {
  formatCompactTrackTabLabel,
  resolveSessionTrackLayoutLabel,
  type StoredGarageSession,
} from '../localGarageStore';
import { useAppPreferences } from '../preferencesContext';
import type { AnalysisResponse, LapSummary } from '../types';
import {
  formatSpeedFromMph,
  formatTrackLengthFromMeters,
  formatWeight,
} from '../unitSystem';

interface SessionInspectorBarProps {
  data: AnalysisResponse;
  includedSessions?: StoredGarageSession[];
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

interface TaggedLapRow {
  rowKey: string;
  sessionId: string;
  trackKey: string;
  shortTrackLabel: string;
  sessionDateLabel: string;
  filename: string;
  lap: LapSummary;
}

export const SessionInspectorBar: React.FC<SessionInspectorBarProps> = ({
  data,
  includedSessions,
}) => {
  const { unitSystem } = useAppPreferences();
  const [activeTab, setActiveTab] = useState<'channels' | 'laps'>('laps');
  const [selectedTrackKey, setSelectedTrackKey] = useState<string>('__all__');
  const [selectedChannelSessionId, setSelectedChannelSessionId] = useState<string>('');

  const isMultiSession = Boolean(includedSessions && includedSessions.length >= 2);

  const multiMeta = useMemo(() => {
    if (!includedSessions || includedSessions.length < 2) return null;

    const sortedSessions = [...includedSessions].sort((a, b) => {
      const ta = a.sessionTimestampMs ?? a.uploadedAtMs;
      const tb = b.sessionTimestampMs ?? b.uploadedAtMs;
      return tb - ta;
    });

    const venueConfigSets = new Map<string, Set<string>>();
    for (const sess of sortedSessions) {
      const fullLabel = resolveSessionTrackLayoutLabel(sess);
      const venueBase = (fullLabel.split('(')[0] || fullLabel).trim().toLowerCase();
      const set = venueConfigSets.get(venueBase) || new Set<string>();
      set.add(fullLabel.toLowerCase());
      venueConfigSets.set(venueBase, set);
    }

    const trackPillsMap = new Map<
      string,
      { key: string; shortLabel: string; flyingLaps: number; totalLaps: number }
    >();
    const allLapRows: TaggedLapRow[] = [];

    for (const sess of sortedSessions) {
      const fullLabel = resolveSessionTrackLayoutLabel(sess);
      const tKey = fullLabel.toLowerCase();
      const venueBase = (fullLabel.split('(')[0] || fullLabel).trim().toLowerCase();
      const hasMulti = (venueConfigSets.get(venueBase)?.size || 0) > 1;
      const shortTrackLabel = formatCompactTrackTabLabel(fullLabel, hasMulti);

      const cur = trackPillsMap.get(tKey) || {
        key: tKey,
        shortLabel: shortTrackLabel,
        flyingLaps: 0,
        totalLaps: 0,
      };
      cur.flyingLaps += sess.analysisSnapshot.flying_laps_count;
      cur.totalLaps += sess.analysisSnapshot.total_laps;
      trackPillsMap.set(tKey, cur);

      const dateLabel = sess.sessionDateIso || 'Undated';
      for (const lp of sess.analysisSnapshot.laps) {
        allLapRows.push({
          rowKey: `${sess.id}_${lp.lap_number}`,
          sessionId: sess.id,
          trackKey: tKey,
          shortTrackLabel,
          sessionDateLabel: dateLabel,
          filename: sess.filename,
          lap: lp,
        });
      }
    }

    const platforms = Array.from(
      new Set(sortedSessions.map((s) => s.analysisSnapshot.detected_platform))
    );

    return {
      sortedSessions,
      trackPills: Array.from(trackPillsMap.values()),
      allLapRows,
      platformsLabel:
        platforms.length === 1 ? platforms[0] : `${platforms.length} Logger Formats`,
    };
  }, [includedSessions]);

  const effectiveTrackKey = useMemo(() => {
    if (!multiMeta) return '__all__';
    if (selectedTrackKey === '__all__') return '__all__';
    return multiMeta.trackPills.some((p) => p.key === selectedTrackKey)
      ? selectedTrackKey
      : '__all__';
  }, [multiMeta, selectedTrackKey]);

  const filteredMultiLaps = useMemo(() => {
    if (!multiMeta) return [];
    if (effectiveTrackKey === '__all__') return multiMeta.allLapRows;
    return multiMeta.allLapRows.filter((r) => r.trackKey === effectiveTrackKey);
  }, [multiMeta, effectiveTrackKey]);

  const activeChannelSession = useMemo(() => {
    if (!multiMeta) return null;
    return (
      multiMeta.sortedSessions.find((s) => s.id === selectedChannelSessionId) ||
      multiMeta.sortedSessions[0] ||
      null
    );
  }, [multiMeta, selectedChannelSessionId]);

  const channelMappings = activeChannelSession
    ? activeChannelSession.analysisSnapshot.channel_mappings
    : data.channel_mappings;

  return (
    <section aria-label="Telemetry Channel Mapping and Lap Audit" className="impound-panel p-4 mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-2">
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
            Detected File Columns ({multiMeta ? multiMeta.platformsLabel : data.detected_platform})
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
        <div className="space-y-2.5">
          {isMultiSession && multiMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1E293B] text-xs">
              <span className="text-[#94A3B8]">
                Inspecting mapped columns across {multiMeta.sortedSessions.length} combined files:
              </span>
              <select
                aria-label="Select session to inspect column mappings"
                value={activeChannelSession?.id || ''}
                onChange={(e) => setSelectedChannelSessionId(e.target.value)}
                className="px-2.5 py-1 rounded bg-[#0C1017] border border-[#263448] text-xs font-mono text-[#E2E8F0] max-w-full cursor-pointer"
              >
                {multiMeta.sortedSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.sessionDateIso ? `${s.sessionDateIso} • ` : ''}
                    {s.trackName} — {s.filename}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {channelMappings.map((ch) => (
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
        </div>
      ) : (
        <div className="space-y-2.5">
          {isMultiSession && multiMeta && multiMeta.trackPills.length >= 2 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTrackKey('__all__')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                  effectiveTrackKey === '__all__'
                    ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                    : 'bg-[#0C1017] border-[#243042] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                All Tracks ({data.flying_laps_count} Flying / {data.total_laps} Laps)
              </button>
              {multiMeta.trackPills.map((tp) => (
                <button
                  key={tp.key}
                  type="button"
                  onClick={() => setSelectedTrackKey(tp.key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                    effectiveTrackKey === tp.key
                      ? 'bg-sky-500/20 border-sky-400/55 text-sky-200'
                      : 'bg-[#0C1017] border-[#243042] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>{tp.shortLabel}</span>
                  <span className="font-mono text-[11px] opacity-80">
                    ({tp.flyingLaps}/{tp.totalLaps})
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="max-h-72 overflow-y-auto border border-[#1F2937] rounded-md bg-[#0C1017]">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-[#141B26] text-[#94A3B8] border-b border-[#2C3A4E]">
                <tr>
                  {isMultiSession && <th className="py-2 px-3">Track &amp; Date</th>}
                  <th className="py-2 px-3">Lap</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Lap Time</th>
                  <th className="py-2 px-3" title="2D GPS surveyed circuit loop circumference">
                    GPS Loop
                  </th>
                  <th className="py-2 px-3" title="Distance integrated from logger speed channel (∫ v·dt)">
                    Speed-Time Dist
                  </th>
                  <th className="py-2 px-3">Loop Diff</th>
                  <th className="py-2 px-3">Fuel</th>
                  <th className="py-2 px-3">Est. Weight</th>
                  <th className="py-2 px-3">Top Speed</th>
                  <th className="py-2 px-3">Pull Samples</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2230]">
                {isMultiSession && multiMeta
                  ? filteredMultiLaps.map((row) => {
                      const lp = row.lap;
                      return (
                        <tr
                          key={row.rowKey}
                          className={
                            lp.is_golden
                              ? 'bg-amber-500/15 text-amber-200'
                              : lp.is_flying
                                ? 'text-[#E2E8F0]'
                                : 'text-[#8E9EB3] bg-[#090C11]'
                          }
                        >
                          <td className="py-1.5 px-3 font-sans" title={row.filename}>
                            <span className="font-semibold text-[#F1F5F9]">
                              {row.shortTrackLabel}
                            </span>{' '}
                            <span className="font-mono text-xs text-[#94A3B8]">
                              ({row.sessionDateLabel})
                            </span>
                          </td>
                          <td className="py-1.5 px-3 font-bold">Lap {lp.lap_number}</td>
                          <td className="py-1.5 px-3">
                            {lp.is_golden ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#0A0D12] font-bold">
                                BEST LAP
                              </span>
                            ) : lp.is_flying ? (
                              <span className="text-emerald-400">FLYING</span>
                            ) : (
                              <span>OUT / IN LAP</span>
                            )}
                          </td>
                          <td className="py-1.5 px-3">{lp.lap_time_formatted}</td>
                          <td className="py-1.5 px-3">
                            {formatTrackLengthFromMeters(lp.gps_distance_m, unitSystem)}
                          </td>
                          <td className="py-1.5 px-3">
                            {formatTrackLengthFromMeters(lp.integrated_v_distance_m, unitSystem)}
                          </td>
                          <td
                            className={`py-1.5 px-3 ${
                              Math.abs(lp.distance_error_pct) > 0.5
                                ? 'text-red-400 font-bold'
                                : 'text-emerald-400'
                            }`}
                          >
                            {lp.distance_error_pct >= 0 ? '+' : ''}
                            {lp.distance_error_pct.toFixed(2)}%
                          </td>
                          <td className="py-1.5 px-3">
                            {lp.fuel_level_pct !== null ? `${lp.fuel_level_pct.toFixed(0)}%` : '—'}
                          </td>
                          <td className="py-1.5 px-3">
                            {formatWeight(lp.estimated_mass_lbs, unitSystem)}
                          </td>
                          <td className="py-1.5 px-3">
                            {formatSpeedFromMph(lp.top_speed_mph, unitSystem, 1)}
                          </td>
                          <td className="py-1.5 px-3 font-semibold">{lp.wot_sample_count}</td>
                        </tr>
                      );
                    })
                  : data.laps.map((lp) => (
                      <tr
                        key={lp.lap_number}
                        className={
                          lp.is_golden
                            ? 'bg-amber-500/15 text-amber-200'
                            : lp.is_flying
                              ? 'text-[#E2E8F0]'
                              : 'text-[#8E9EB3] bg-[#090C11]'
                        }
                      >
                        <td className="py-1.5 px-3 font-bold">Lap {lp.lap_number}</td>
                        <td className="py-1.5 px-3">
                          {lp.is_golden ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[#0A0D12] font-bold">
                              BEST LAP
                            </span>
                          ) : lp.is_flying ? (
                            <span className="text-emerald-400">FLYING</span>
                          ) : (
                            <span>OUT / IN LAP</span>
                          )}
                        </td>
                        <td className="py-1.5 px-3">{lp.lap_time_formatted}</td>
                        <td className="py-1.5 px-3">
                          {formatTrackLengthFromMeters(lp.gps_distance_m, unitSystem)}
                        </td>
                        <td className="py-1.5 px-3">
                          {formatTrackLengthFromMeters(lp.integrated_v_distance_m, unitSystem)}
                        </td>
                        <td
                          className={`py-1.5 px-3 ${
                            Math.abs(lp.distance_error_pct) > 0.5
                              ? 'text-red-400 font-bold'
                              : 'text-emerald-400'
                          }`}
                        >
                          {lp.distance_error_pct >= 0 ? '+' : ''}
                          {lp.distance_error_pct.toFixed(2)}%
                        </td>
                        <td className="py-1.5 px-3">
                          {lp.fuel_level_pct !== null ? `${lp.fuel_level_pct.toFixed(0)}%` : '—'}
                        </td>
                        <td className="py-1.5 px-3">
                          {formatWeight(lp.estimated_mass_lbs, unitSystem)}
                        </td>
                        <td className="py-1.5 px-3">
                          {formatSpeedFromMph(lp.top_speed_mph, unitSystem, 1)}
                        </td>
                        <td className="py-1.5 px-3 font-semibold">{lp.wot_sample_count}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
