import React, { useMemo, useState } from 'react';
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
import type { AnalysisResponse, TrackMapStation } from '../types';

interface TrackGradeMapPanelProps {
  data: AnalysisResponse;
}

function gradeToColor(gradePct: number): string {
  if (gradePct >= 9.0) return '#EF4444';   // Steep climb (Turn 2)
  if (gradePct >= 4.0) return '#F97316';   // Moderate climb (Back Chute)
  if (gradePct >= 1.5) return '#F59E0B';   // Mild uphill
  if (gradePct <= -7.0) return '#0284C7';  // Steep drop (Carousel)
  if (gradePct <= -2.5) return '#38BDF8';  // Downhill Esses
  return '#64748B';                        // Flat / near-level
}

export const TrackGradeMapPanel: React.FC<TrackGradeMapPanelProps> = ({ data }) => {
  const { track_map } = data;
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const svgGeometry = useMemo(() => {
    if (!track_map.length) return null;
    const xs = track_map.map((p) => p.x_m);
    const ys = track_map.map((p) => p.y_m);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const spanX = Math.max(maxX - minX, 1);
    const spanY = Math.max(maxY - minY, 1);
    const width = 460;
    const height = 235;
    const pad = 22;

    const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
    const offsetX = (width - spanX * scale) / 2;
    const offsetY = (height - spanY * scale) / 2;

    const pts = track_map.map((p) => ({
      ...p,
      sx: offsetX + (p.x_m - minX) * scale,
      // Invert Y because SVG Y grows downward while North grows upward
      sy: height - (offsetY + (p.y_m - minY) * scale),
    }));

    return { width, height, pts };
  }, [track_map]);

  const activeStation: TrackMapStation | null =
    hoveredIdx !== null && track_map[hoveredIdx] ? track_map[hoveredIdx] : track_map[0] || null;

  const wotZoneCount = useMemo(
    () => track_map.filter((s) => s.is_wot_zone).length,
    [track_map]
  );

  return (
    <div className="impound-panel p-4 flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F5F9]">
            GPS Track Map, Road Grade &amp; Full-Throttle Zones
          </h3>
          <p className="text-xs text-[#94A3B8]">
            {data.track_name} &bull; Fastest Lap {data.golden_lap_number} ({data.golden_lap_time_formatted}, {data.track_length_m.toFixed(0)} m) &bull; Elevation Change {data.elevation_delta_m.toFixed(1)} m
          </p>
        </div>

        {/* Grade Color Legend */}
        <div className="flex items-center gap-2.5 text-xs font-mono">
          <span className="inline-flex items-center gap-1 text-sky-400">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
            Downhill ({data.max_drop_pct.toFixed(1)}%)
          </span>
          <span className="inline-flex items-center gap-1 text-amber-400">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
            Uphill (+{data.max_climb_pct.toFixed(1)}%)
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-300">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
            Full-Throttle ({wotZoneCount * 10}m)
          </span>
        </div>
      </div>

      {/* 2D GPS Track Map SVG */}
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
              const prev = i === 0 ? svgGeometry.pts[svgGeometry.pts.length - 1] : svgGeometry.pts[i - 1];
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

            {/* Start / Finish Marker */}
            {svgGeometry.pts[0] && (
              <g transform={`translate(${svgGeometry.pts[0].sx}, ${svgGeometry.pts[0].sy})`}>
                <circle r={6} fill="#F8FAFC" stroke="#0A0D12" strokeWidth={2} />
                <text
                  x={9}
                  y={4}
                  fill="#E2E8F0"
                  fontSize="12"
                  fontFamily="JetBrains Mono"
                  fontWeight="700"
                >
                  S/F
                </text>
              </g>
            )}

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
                Dist: <strong className="text-[#F1F5F9]">{activeStation.s_m.toFixed(0)} m</strong>
              </span>
              <span>
                Elevation: <strong className="text-sky-300">{activeStation.altitude_m.toFixed(1)} m</strong>
              </span>
              <span>
                Grade:{' '}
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
                WOT Samples:{' '}
                <strong className={activeStation.is_wot_zone ? 'text-emerald-400' : 'text-[#94A3B8]'}>
                  {activeStation.wot_count}
                  {activeStation.dominant_gear ? ` (G${activeStation.dominant_gear})` : ''}
                </strong>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Synchronized Consensus Altitude H(s) & Grade Strip */}
      <div className="h-28 w-full mt-2.5">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={track_map}
            margin={{ top: 4, right: 12, bottom: 0, left: -12 }}
            onMouseMove={(state) => {
              const idx = Number(state?.activeTooltipIndex);
              if (state?.activeTooltipIndex != null && !Number.isNaN(idx)) {
                setHoveredIdx(idx);
              }
            }}
          >
            <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="s_m"
              tickFormatter={(v) => `${v}m`}
              stroke="#64748B"
              tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
            />
            <YAxis
              yAxisId="alt"
              stroke="#64748B"
              tick={{ fontSize: 12, fontFamily: 'JetBrains Mono' }}
              width={42}
            />
            <YAxis
              yAxisId="grade"
              orientation="right"
              domain={[-18, 20]}
              hide
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0C1017',
                borderColor: '#334155',
                borderRadius: '6px',
                fontSize: '12px',
                fontFamily: 'JetBrains Mono',
              }}
              labelFormatter={(s) => `Station s = ${s} m`}
            />
            <ReferenceLine yAxisId="grade" y={0} stroke="#334155" />
            <Area
              yAxisId="alt"
              type="monotone"
              dataKey="altitude_m"
              name="Altitude H(s) [m]"
              stroke="#38BDF8"
              fill="#38BDF8"
              fillOpacity={0.14}
              strokeWidth={1.6}
              isAnimationActive={false}
            />
            <Line
              yAxisId="grade"
              type="monotone"
              dataKey="grade_pct"
              name="Grade dH/ds [%]"
              stroke="#F59E0B"
              strokeWidth={1.4}
              dot={false}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
