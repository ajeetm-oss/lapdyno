import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Flame } from 'lucide-react';
import {
  usabilityLogger,
  type UsabilityScreenId,
  type UsabilityTelemetryEvent,
} from '../usageTelemetry';

interface UsabilityHeatmapOverlayProps {
  activeScreen: UsabilityScreenId;
}

export const UsabilityHeatmapOverlay: React.FC<UsabilityHeatmapOverlayProps> = ({
  activeScreen,
}) => {
  const [enabled, setEnabled] = useState(false);
  const [events, setEvents] = useState<UsabilityTelemetryEvent[]>(() =>
    usabilityLogger.getLocalStoredEvents()
  );
  const [docHeight, setDocHeight] = useState<number>(() =>
    typeof document !== 'undefined'
      ? Math.max(window.innerHeight, document.documentElement?.scrollHeight || 0)
      : 900
  );

  // Only poll localStorage when the heatmap overlay is actively toggled ON (eliminating background polling leak)
  useEffect(() => {
    const refresh = () => {
      setEvents(usabilityLogger.getLocalStoredEvents());
      if (typeof document !== 'undefined') {
        setDocHeight(
          Math.max(
            window.innerHeight,
            document.documentElement?.scrollHeight || 0,
            document.body?.scrollHeight || 0
          )
        );
      }
    };
    refresh();
    if (!enabled) return;
    const timer = window.setInterval(refresh, 1200);
    window.addEventListener('resize', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', refresh);
    };
  }, [enabled, activeScreen]);

  const screenClicks = useMemo(
    () =>
      events.filter(
        (ev) =>
          ev.scr === activeScreen &&
          (ev.t === 'click' || ev.t === 'rage_click' || ev.t === 'dead_click')
      ),
    [events, activeScreen]
  );

  const rageCount = useMemo(
    () => screenClicks.filter((ev) => ev.t === 'rage_click').length,
    [screenClicks]
  );
  const deadCount = useMemo(
    () => screenClicks.filter((ev) => ev.t === 'dead_click').length,
    [screenClicks]
  );

  return (
    <>
      {enabled && (
        <div
          id="usability-heatmap-canvas"
          aria-hidden="true"
          style={{ height: `${docHeight}px` }}
          className="absolute inset-x-0 top-0 z-40 pointer-events-none overflow-hidden"
        >
          {screenClicks.map((pt, idx) => {
            const isRage = pt.t === 'rage_click';
            const isDead = pt.t === 'dead_click';
            const bg = isRage
              ? 'radial-gradient(circle, rgba(239,68,68,0.68) 0%, rgba(245,158,11,0.34) 45%, rgba(239,68,68,0) 72%)'
              : isDead
                ? 'radial-gradient(circle, rgba(168,85,247,0.52) 0%, rgba(56,189,248,0.22) 48%, rgba(168,85,247,0) 72%)'
                : 'radial-gradient(circle, rgba(245,158,11,0.55) 0%, rgba(16,185,129,0.26) 48%, rgba(16,185,129,0) 72%)';
            // Anchor vertically to document scroll % (`sy`) so scrolled clicks stay pinned to their real DOM vertical offset!
            const docTopPct = pt.sy > 0 ? pt.sy : pt.y;
            return (
              <div
                key={`${pt.ms}_${idx}`}
                style={{
                  position: 'absolute',
                  left: `${pt.x}%`,
                  top: `${docTopPct}%`,
                  width: isRage ? '76px' : '62px',
                  height: isRage ? '76px' : '62px',
                  transform: 'translate(-50%, -50%)',
                  background: bg,
                  mixBlendMode: 'screen',
                  borderRadius: '9999px',
                }}
              />
            );
          })}
        </div>
      )}

      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-amber-500/45 bg-[#0C111B]/95 px-3.5 py-2 shadow-xl backdrop-blur">
        <Flame className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="text-xs font-mono text-slate-200">
          Heatmap ({activeScreen}): <strong>{screenClicks.length}</strong> clicks
          {deadCount > 0 ? ` • ${deadCount} dead` : ''}
          {rageCount > 0 ? ` • ${rageCount} rage` : ''}
        </span>
        <button
          id="toggle-heatmap-overlay-btn"
          type="button"
          aria-pressed={enabled}
          onClick={() => setEnabled((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
            enabled
              ? 'bg-amber-500 text-[#0A0D12]'
              : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
          }`}
        >
          {enabled ? (
            <>
              <EyeOff className="w-3.5 h-3.5" /> Hide
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" /> Show
            </>
          )}
        </button>
      </div>
    </>
  );
};
