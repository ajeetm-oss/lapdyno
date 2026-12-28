import React, { useMemo, useState } from 'react';
import { LayoutGrid, MapPin } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCompactTrackTabLabel,
  resolveSessionTrackLayoutLabel,
  type StoredGarageSession,
} from '../localGarageStore';
import { useAppPreferences } from '../preferencesContext';
import type { AnalysisResponse, TrackMapStation } from '../types';
import {
  convertElevationFromMeters,
  elevationUnitLabel,
  formatElevationFromMeters,
  formatStationDistanceFromMeters,
  formatTrackLengthFromMeters,
  MI_PER_M,
} from '../unitSystem';
import { alignClosedLoopTrackMapToStartFinish } from '../weatherCircuitEngine';

interface TrackGradeMapPanelProps {
  data: AnalysisResponse;
  includedSessions?: StoredGarageSession[];
}

interface TrackLayoutGroup {
  key: string;
  fullLabel: string;
  shortLabel: string;
  sessions: StoredGarageSession[];
  mergedTrackMap: TrackMapStation[];
  refAnalysis: AnalysisResponse;
  totalFlyingLaps: number;
  totalWotSamples: number;
  fastestLapFormatted: string;
  fastestLapNumber: number;
}

function gradeToColor(gradePct: number): string {
  if (gradePct >= 9.0) return '#EF4444';   // Steep climb (Turn 2)
  if (gradePct >= 4.0) return '#F97316';   // Moderate climb (Back Chute)
  if (gradePct >= 1.5) return '#F59E0B';   // Mild uphill
  if (gradePct <= -7.0) return '#0284C7';  // Steep drop (Carousel)
  if (gradePct <= -2.5) return '#38BDF8';  // Downhill Esses
  return '#64748B';                        // Flat / near-level
}

interface ProjectedSvgGeometry {
  width: number;
  height: number;
  pts: Array<TrackMapStation & { sx: number; sy: number }>;
}

function projectTrackMapToSvg(
  trackMap: TrackMapStation[],
  width: number,
  height: number,
  pad: number
): ProjectedSvgGeometry | null {
  if (!trackMap || trackMap.length === 0) return null;
  const xs = trackMap.map((p) => p.x_m);
  const ys = trackMap.map((p) => p.y_m);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);

  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  const pts = trackMap.map((p) => ({
    ...p,
    sx: offsetX + (p.x_m - minX) * scale,
    // Invert Y because SVG Y grows downward while North grows upward
    sy: height - (offsetY + (p.y_m - minY) * scale),
  }));

  return { width, height, pts };
}

function mergeTrackGroupMap(sessions: StoredGarageSession[]): {
  refSess: StoredGarageSession;
  mergedMap: TrackMapStation[];
} {
  const sortedByFastest = [...sessions].sort(
    (a, b) => a.analysisSnapshot.golden_lap_time_s - b.analysisSnapshot.golden_lap_time_s
  );
  const refSess =
    sortedByFastest.find((s) => s.analysisSnapshot.track_map.length > 0) || sortedByFastest[0];
  const baseMap = alignClosedLoopTrackMapToStartFinish(refSess.analysisSnapshot.track_map);
  if (sessions.length <= 1 || baseMap.length === 0) {
    return { refSess, mergedMap: baseMap };
  }

  const refLen = Math.max(refSess.analysisSnapshot.track_length_m, 1);
  const pooled = baseMap.map((st) => ({ ...st }));

  for (const sess of sessions) {
    if (sess.id === refSess.id) continue;
    const otherMap = sess.analysisSnapshot.track_map;
    const otherLen = Math.max(sess.analysisSnapshot.track_length_m, 1);
    if (otherMap.length === 0 || Math.abs(otherLen - refLen) / refLen > 0.12) continue;

    // Match stations by normalized lap fraction (or nearest lat/lon when S/F offset differs)
    for (const oSt of otherMap) {
      if (oSt.wot_count <= 0 && !oSt.is_wot_zone) continue;
      let bestIdx = Math.min(
        pooled.length - 1,
        Math.max(0, Math.round((oSt.s_m / otherLen) * (pooled.length - 1)))
      );
      if (Math.abs(oSt.lat_deg) > 0.1 && Math.abs(pooled[bestIdx].lat_deg) > 0.1) {
        let bestDistSq = Infinity;
        for (let i = 0; i < pooled.length; i++) {
          const dLat = pooled[i].lat_deg - oSt.lat_deg;
          const dLon = pooled[i].lon_deg - oSt.lon_deg;
          const dSq = dLat * dLat + dLon * dLon;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
      pooled[bestIdx].wot_count += oSt.wot_count;
      if (oSt.is_wot_zone) pooled[bestIdx].is_wot_zone = true;
      if (!pooled[bestIdx].dominant_gear && oSt.dominant_gear) {
        pooled[bestIdx].dominant_gear = oSt.dominant_gear;
      }
    }
  }

  return { refSess, mergedMap: pooled };
}

export const TrackGradeMapPanel: React.FC<TrackGradeMapPanelProps> = ({
  data,
  includedSessions,
}) => {
  const { unitSystem, theme } = useAppPreferences();
  const trackGroups = useMemo<TrackLayoutGroup[]>(() => {
    if (!includedSessions || includedSessions.length < 2) return [];

    const byKey = new Map<string, { fullLabel: string; sessions: StoredGarageSession[] }>();
    const venueConfigSets = new Map<string, Set<string>>();

    for (const sess of includedSessions) {
      const fullLabel = resolveSessionTrackLayoutLabel(sess);
      const key = fullLabel.toLowerCase();
      const existing = byKey.get(key);
      if (existing) {
        existing.sessions.push(sess);
      } else {
        byKey.set(key, { fullLabel, sessions: [sess] });
      }
      const venueBase = (fullLabel.split('(')[0] || fullLabel).trim().toLowerCase();
      const cfgSet = venueConfigSets.get(venueBase) || new Set<string>();
      cfgSet.add(key);
      venueConfigSets.set(venueBase, cfgSet);
    }

    const groups: TrackLayoutGroup[] = [];
    for (const [key, entry] of byKey.entries()) {
      const venueBase = (entry.fullLabel.split('(')[0] || entry.fullLabel).trim().toLowerCase();
      const hasMultiConfigs = (venueConfigSets.get(venueBase)?.size || 0) > 1;
      const { refSess, mergedMap } = mergeTrackGroupMap(entry.sessions);
      const totalFlyingLaps = entry.sessions.reduce((a, s) => a + s.flyingLapsCount, 0);
      const totalWotSamples = entry.sessions.reduce((a, s) => a + s.wotSamplesCount, 0);
      groups.push({
        key,
        fullLabel: entry.fullLabel,
        shortLabel: formatCompactTrackTabLabel(entry.fullLabel, hasMultiConfigs),
        sessions: entry.sessions,
        mergedTrackMap: mergedMap,
        refAnalysis: refSess.analysisSnapshot,
        totalFlyingLaps,
        totalWotSamples,
        fastestLapFormatted: refSess.analysisSnapshot.golden_lap_time_formatted,
        fastestLapNumber: refSess.analysisSnapshot.golden_lap_number,
      });
    }

    return groups.sort((a, b) => b.totalWotSamples - a.totalWotSamples);
  }, [includedSessions]);

  const hasMultiTracks = trackGroups.length >= 2;
  const [selectedTrackKey, setSelectedTrackKey] = useState<string>('__all__');
  const [selectedSubSessionId, setSelectedSubSessionId] = useState<string>('__pooled__');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const effectiveSelectedKey = useMemo(() => {
    if (!hasMultiTracks) {
      return trackGroups[0]?.key || '__single__';
    }
    if (selectedTrackKey === '__all__') return '__all__';
    return trackGroups.some((g) => g.key === selectedTrackKey) ? selectedTrackKey : '__all__';
  }, [hasMultiTracks, trackGroups, selectedTrackKey]);

  const activeGroup = useMemo(
    () => trackGroups.find((g) => g.key === effectiveSelectedKey) || trackGroups[0] || null,
    [trackGroups, effectiveSelectedKey]
  );

  const activeSubSession = useMemo(() => {
    if (!activeGroup || selectedSubSessionId === '__pooled__') return null;
    return activeGroup.sessions.find((s) => s.id === selectedSubSessionId) || null;
  }, [activeGroup, selectedSubSessionId]);

  const activeAnalysis: AnalysisResponse = activeSubSession
    ? activeSubSession.analysisSnapshot
    : activeGroup
      ? activeGroup.refAnalysis
      : data;

  const rawActiveTrackMap: TrackMapStation[] = activeSubSession
    ? activeSubSession.analysisSnapshot.track_map
    : activeGroup
      ? activeGroup.mergedTrackMap
      : data.track_map;

  const activeTrackMap = useMemo(
    () => alignClosedLoopTrackMapToStartFinish(rawActiveTrackMap),
    [rawActiveTrackMap]
  );

  const activeDisplayTitle = activeSubSession
    ? `${resolveSessionTrackLayoutLabel(activeSubSession)}${
        activeSubSession.sessionDateIso ? ` (${activeSubSession.sessionDateIso})` : ''
      }`
    : activeGroup
      ? activeGroup.sessions.length > 1
        ? `${activeGroup.fullLabel} (${activeGroup.sessions.length} Sessions)`
        : activeGroup.fullLabel
      : data.track_name;

  const svgGeometry = useMemo(
    () => projectTrackMapToSvg(activeTrackMap, 460, 235, 22),
    [activeTrackMap]
  );

  const activeStation: TrackMapStation | null =
    hoveredIdx !== null && activeTrackMap[hoveredIdx]
      ? activeTrackMap[hoveredIdx]
      : activeTrackMap[0] || null;

  const wotZoneCount = useMemo(
    () => activeTrackMap.filter((s) => s.is_wot_zone).length,
    [activeTrackMap]
  );

  return (
    <div id="track-grade-map-panel" className="impound-panel p-4 flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F5F9]">
            GPS Track Map, Road Grade &amp; Full-Throttle Zones
          </h3>
          {effectiveSelectedKey === '__all__' && hasMultiTracks ? (
            <p className="text-xs text-[#94A3B8]">
              Showing all {trackGroups.length} track layouts ({includedSessions?.length || 0} sessions)
              &mdash; click any track to inspect elevation &amp; full-throttle zones
            </p>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              {activeDisplayTitle} &bull; Fastest Lap {activeAnalysis.golden_lap_number} (
              {activeAnalysis.golden_lap_time_formatted},{' '}
              {formatTrackLengthFromMeters(activeAnalysis.track_length_m, unitSystem)}) &bull;
              Elevation Change{' '}
              {formatElevationFromMeters(activeAnalysis.elevation_delta_m, unitSystem, 0)}
            </p>
          )}
        </div>

        {/* Grade Color Legend */}
        {effectiveSelectedKey !== '__all__' && (
          <div className="flex items-center gap-2.5 text-xs font-mono">
            <span className="inline-flex items-center gap-1 text-sky-400">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
              Downhill ({activeAnalysis.max_drop_pct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1 text-amber-400">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
              Uphill (+{activeAnalysis.max_climb_pct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
              Full-Throttle ({formatStationDistanceFromMeters(wotZoneCount * 10, unitSystem)})
            </span>
          </div>
        )}
      </div>

      {/* Multi-Track Selector Pill Bar */}
      {hasMultiTracks && (
        <div
          id="track-map-selector-bar"
          role="tablist"
          aria-label="Select track map to inspect"
          className="flex flex-wrap items-center gap-1.5 mb-3 pb-2.5 border-b border-[#1E293B]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveSelectedKey === '__all__'}
            onClick={() => {
              setSelectedTrackKey('__all__');
              setSelectedSubSessionId('__pooled__');
              setHoveredIdx(null);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              effectiveSelectedKey === '__all__'
                ? 'bg-amber-500/20 border-amber-400/55 text-amber-200'
                : 'bg-[#0C1017] border-[#243042] text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            All Tracks ({trackGroups.length})
          </button>

          {trackGroups.map((grp) => {
            const isSelected = effectiveSelectedKey === grp.key;
            return (
              <button
                key={grp.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedTrackKey(grp.key);
                  setSelectedSubSessionId('__pooled__');
                  setHoveredIdx(null);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-sky-500/20 border-sky-400/55 text-sky-200'
                    : 'bg-[#0C1017] border-[#243042] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <MapPin className="w-3 h-3 shrink-0" />
                <span>{grp.shortLabel}</span>
                <span className="font-mono text-[11px] opacity-80">({grp.sessions.length})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Optional Per-Date Session Sub-Selector when viewing one Track that has multiple sessions */}
      {effectiveSelectedKey !== '__all__' && activeGroup && activeGroup.sessions.length >= 2 && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs">
          <span className="text-[#94A3B8]">
            {activeGroup.sessions.length} sessions recorded on this layout ({activeGroup.totalFlyingLaps}{' '}
            flying laps):
          </span>
          <select
            aria-label="Filter track map by session date"
            value={activeSubSession ? activeSubSession.id : '__pooled__'}
            onChange={(e) => {
              setSelectedSubSessionId(e.target.value);
              setHoveredIdx(null);
            }}
            className="px-2 py-1 rounded bg-[#0C1017] border border-[#263448] text-xs font-mono text-[#E2E8F0] cursor-pointer"
          >
            <option value="__pooled__">
              Combined WOT Zones ({activeGroup.sessions.length} sessions)
            </option>
            {activeGroup.sessions.map((s, idx) => (
              <option key={s.id} value={s.id}>
                {s.sessionDateIso || `Session ${idx + 1}`} — {s.flyingLapsCount} laps •{' '}
                {s.peakWhpSae.toFixed(1)} WHP
              </option>
            ))}
          </select>
        </div>
      )}

      {/* VIEW A: All Tracks Overview Mini-Map Grid */}
      {effectiveSelectedKey === '__all__' && hasMultiTracks ? (
        <div
          id="multi-track-minimap-grid"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-0.5"
        >
          {trackGroups.map((grp) => {
            const miniGeo = projectTrackMapToSvg(grp.mergedTrackMap, 220, 118, 12);
            const grpWotMeters = grp.mergedTrackMap.filter((s) => s.is_wot_zone).length * 10;

            return (
              <button
                key={grp.key}
                type="button"
                onClick={() => {
                  setSelectedTrackKey(grp.key);
                  setSelectedSubSessionId('__pooled__');
                  setHoveredIdx(null);
                }}
                className="group rounded-lg bg-[#0B0F16] border border-[#1E293B] hover:border-sky-400/60 p-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#F1F5F9] group-hover:text-sky-300 truncate">
                      {grp.shortLabel}
                    </div>
                    <div className="text-[11px] font-mono text-[#94A3B8] truncate">
                      {grp.sessions.length} {grp.sessions.length === 1 ? 'session' : 'sessions'} &bull;{' '}
                      {grp.totalFlyingLaps} laps &bull; Best {grp.fastestLapFormatted}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 shrink-0">
                    {(grp.refAnalysis.track_length_m / 1609.344).toFixed(2)} mi
                  </span>
                </div>

                {miniGeo && (
                  <svg
                    viewBox={`0 0 ${miniGeo.width} ${miniGeo.height}`}
                    className="w-full h-24 select-none"
                    aria-label={`${grp.fullLabel} GPS Track Mini-Map`}
                  >
                    <polyline
                      fill="none"
                      stroke="#1E293B"
                      strokeWidth={6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={miniGeo.pts.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
                    />
                    {miniGeo.pts.map((pt, i) => {
                      if (i === 0 || !pt.is_wot_zone) return null;
                      const prev = miniGeo.pts[i - 1];
                      return (
                        <line
                          key={`mwot-${i}`}
                          x1={prev.sx}
                          y1={prev.sy}
                          x2={pt.sx}
                          y2={pt.sy}
                          stroke="#10B981"
                          strokeOpacity={0.5}
                          strokeWidth={7.5}
                          strokeLinecap="round"
                        />
                      );
                    })}
                    {miniGeo.pts.map((pt, i) => {
                      const prev =
                        i === 0 ? miniGeo.pts[miniGeo.pts.length - 1] : miniGeo.pts[i - 1];
                      return (
                        <line
                          key={`mseg-${i}`}
                          x1={prev.sx}
                          y1={prev.sy}
                          x2={pt.sx}
                          y2={pt.sy}
                          stroke={gradeToColor(pt.grade_pct)}
                          strokeWidth={2.6}
                          strokeLinecap="round"
                        />
                      );
                    })}
                    {miniGeo.pts[0] && (
                      <circle
                        cx={miniGeo.pts[0].sx}
                        cy={miniGeo.pts[0].sy}
                        r={3.5}
                        fill="#F8FAFC"
                        stroke="#0A0D12"
                        strokeWidth={1.5}
                      />
                    )}
                  </svg>
                )}

                <div className="mt-1 pt-1.5 border-t border-[#182232] flex items-center justify-between gap-2 text-[11px] font-mono text-[#94A3B8]">
                  <span>
                    &Delta;Elev {grp.refAnalysis.elevation_delta_m.toFixed(0)}m (
                    {grp.refAnalysis.max_drop_pct.toFixed(0)}% / +{grp.refAnalysis.max_climb_pct.toFixed(0)}
                    %)
                  </span>
                  <span className="text-emerald-300">WOT {grpWotMeters}m &rarr;</span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* VIEW B: Full Interactive Single-Track SVG + Elevation Strip */
        <>
          {svgGeometry && (
            <div className="relative rounded-md bg-[#0B0F16] border border-[#1E293B] p-2">
              <svg
                viewBox={`0 0 ${svgGeometry.width} ${svgGeometry.height}`}
                className="w-full h-52 select-none"
                role="img"
                aria-label="2D GPS Track Elevation Grade and WOT Harvest Map"
              >
                {/* Base dark track casing */}
                <polyline
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth={9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={svgGeometry.pts.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(' ')}
                />

                {/* Highlighted WOT Harvest Straightaway Halos */}
                {svgGeometry.pts.map((pt, i) => {
                  if (i === 0 || !pt.is_wot_zone) return null;
                  const prev = svgGeometry.pts[i - 1];
                  return (
                    <line
                      key={`wot-${i}`}
                      x1={prev.sx}
                      y1={prev.sy}
                      x2={pt.sx}
                      y2={pt.sy}
                      stroke="#10B981"
                      strokeOpacity={0.48}
                      strokeWidth={11}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Road Grade Colored Segments */}
                {svgGeometry.pts.map((pt, i) => {
                  const prev =
                    i === 0 ? svgGeometry.pts[svgGeometry.pts.length - 1] : svgGeometry.pts[i - 1];
                  return (
                    <line
                      key={`seg-${i}`}
                      x1={prev.sx}
                      y1={prev.sy}
                      x2={pt.sx}
                      y2={pt.sy}
                      stroke={gradeToColor(pt.grade_pct)}
                      strokeWidth={3.8}
                      strokeLinecap="round"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoveredIdx(i)}
                    />
                  );
                })}

                {/* Start / Finish Marker (Perpendicular Gate Tick + Smart Label Placement) */}
                {svgGeometry.pts[0] &&
                  (() => {
                    const p0 = svgGeometry.pts[0];
                    const pNext = svgGeometry.pts[Math.min(2, svgGeometry.pts.length - 1)] || p0;
                    const pPrev =
                      svgGeometry.pts[
                        svgGeometry.pts.length > 3 ? svgGeometry.pts.length - 2 : 0
                      ] || p0;
                    const dx = pNext.sx - pPrev.sx;
                    const dy = pNext.sy - pPrev.sy;
                    const dLen = Math.hypot(dx, dy);
                    const nx = dLen > 0.5 ? -dy / dLen : 1;
                    const ny = dLen > 0.5 ? dx / dLen : 0;
                    const placeLeft = p0.sx > svgGeometry.width - 52;
                    return (
                      <g
                        id="track-map-sf-marker"
                        transform={`translate(${p0.sx}, ${p0.sy})`}
                      >
                        <line
                          x1={-nx * 8}
                          y1={-ny * 8}
                          x2={nx * 8}
                          y2={ny * 8}
                          stroke="#F8FAFC"
                          strokeWidth={3}
                          strokeLinecap="round"
                        />
                        <circle r={5.5} fill="#10B981" stroke="#F8FAFC" strokeWidth={2} />
                        <text
                          x={placeLeft ? -10 : 10}
                          y={4}
                          textAnchor={placeLeft ? 'end' : 'start'}
                          fill="#F8FAFC"
                          stroke="#0A0D12"
                          strokeWidth={3}
                          paintOrder="stroke"
                          fontSize="12"
                          fontFamily="JetBrains Mono"
                          fontWeight="700"
                        >
                          S/F
                        </text>
                      </g>
                    );
                  })()}

                {/* Hovered Station Indicator */}
                {hoveredIdx !== null && svgGeometry.pts[hoveredIdx] && (
                  <circle
                    cx={svgGeometry.pts[hoveredIdx].sx}
                    cy={svgGeometry.pts[hoveredIdx].sy}
                    r={5.5}
                    fill="#FBBF24"
                    stroke="#0A0D12"
                    strokeWidth={2}
                  />
                )}
              </svg>

              {/* Live Station Readout Pill */}
              {activeStation && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#111722]/95 border border-[#263346] text-xs font-mono">
                  <span>
                    Dist:{' '}
                    <strong className="text-[#F1F5F9]">
                      {formatStationDistanceFromMeters(activeStation.s_m, unitSystem)}
                    </strong>
                  </span>
                  <span>
                    Elevation:{' '}
                    <strong className="text-sky-300">
                      {formatElevationFromMeters(activeStation.altitude_m, unitSystem, 0)}
                    </strong>
                  </span>
                  <span>
                    Road Grade:{' '}
                    <strong
                      className={
                        activeStation.grade_pct > 1.5
                          ? 'text-amber-400'
                          : activeStation.grade_pct < -1.5
                            ? 'text-sky-400'
                            : 'text-[#E2E8F0]'
                      }
                    >
                      {activeStation.grade_pct >= 0 ? '+' : ''}
                      {activeStation.grade_pct.toFixed(1)}%
                    </strong>
                  </span>
                  <span>
                    Full-Throttle Points:{' '}
                    <strong
                      className={activeStation.is_wot_zone ? 'text-emerald-400' : 'text-[#94A3B8]'}
                    >
                      {activeStation.wot_count}
                      {activeStation.dominant_gear ? ` (G${activeStation.dominant_gear})` : ''}
                    </strong>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Synchronized Track Elevation & Road Grade Strip */}
          <div className="h-32 w-full mt-2.5">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={activeTrackMap.map((st) => ({
                  ...st,
                  dispAlt: Number(convertElevationFromMeters(st.altitude_m, unitSystem).toFixed(1)),
                }))}
                margin={{ top: 4, right: 6, bottom: 0, left: -8 }}
                onMouseMove={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  if (state?.activeTooltipIndex != null && !Number.isNaN(idx)) {
                    setHoveredIdx(idx);
                  }
                }}
              >
                <CartesianGrid
                  stroke={theme === 'daylight' ? '#CBD5E1' : '#1E293B'}
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="s_m"
                  minTickGap={40}
                  tickFormatter={(v) =>
                    unitSystem === 'metric'
                      ? `${v}m`
                      : `${(Number(v) * MI_PER_M).toFixed(1)}mi`
                  }
                  stroke={theme === 'daylight' ? '#475569' : '#8E9EB3'}
                  tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  yAxisId="alt"
                  stroke={theme === 'daylight' ? '#0284C7' : '#38BDF8'}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  width={44}
                />
                <YAxis
                  yAxisId="grade"
                  orientation="right"
                  domain={[-18, 20]}
                  tickFormatter={(v) => `${v}%`}
                  stroke={theme === 'daylight' ? '#B45309' : '#F59E0B'}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  width={38}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: theme === 'daylight' ? '#FFFFFF' : '#0C1017',
                    borderColor: theme === 'daylight' ? '#94A3B8' : '#334155',
                    color: theme === 'daylight' ? '#0F172A' : '#F1F5F9',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                  labelFormatter={(s) =>
                    `Distance ${formatStationDistanceFromMeters(Number(s), unitSystem)}`
                  }
                />
                <ReferenceLine yAxisId="grade" y={0} stroke="#64748B" />
                <Area
                  yAxisId="alt"
                  type="monotone"
                  dataKey="dispAlt"
                  name={`Elevation (${elevationUnitLabel(unitSystem)})`}
                  stroke={theme === 'daylight' ? '#0284C7' : '#38BDF8'}
                  fill="#38BDF8"
                  fillOpacity={0.14}
                  strokeWidth={1.6}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="grade"
                  type="monotone"
                  dataKey="grade_pct"
                  name="Road Grade (%)"
                  stroke={theme === 'daylight' ? '#D97706' : '#F59E0B'}
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
};
