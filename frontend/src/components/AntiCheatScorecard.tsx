import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  RotateCcw,
  ShieldX,
} from 'lucide-react';
import {
  formatCompactTrackTabLabel,
  resolveSessionTrackLayoutLabel,
  type StoredGarageSession,
} from '../localGarageStore';
import { useAppPreferences } from '../preferencesContext';
import type { AntiCheatGateResult } from '../types';

interface AntiCheatScorecardProps {
  gates: AntiCheatGateResult[];
  includedSessions?: StoredGarageSession[];
  activePresetId?: string;
  teamTorqueMode?: boolean;
  onSelectPreset: (presetId: string) => void;
}

const GATE_DEMO_PRESET: Record<string, string> = {
  'GATE-01': 'tamper_gate01',
  'GATE-02': 'tamper_gate02',
  'GATE-03': 'tamper_gate03',
  'GATE-05': 'tamper_gate05',
};

const FRIENDLY_GATE_NAMES: Record<string, string> = {
  'GATE-01': 'Throttle & Brake Signal',
  'GATE-02': 'Corner-Exit Consistency',
  'GATE-03': 'Cross-Gear Match (3rd vs 4th)',
  'GATE-04': 'Lap-to-Lap Consistency',
  'GATE-05': 'GPS & Speed Accuracy',
  'GATE-06': 'Fuel Burn & Stint Balance',
};

function formatFriendlyGateDetail(detail: string, keepStrictLabels: boolean): string {
  if (keepStrictLabels) return detail;
  return detail
    .replace(/^TAMPER DETECTED:\s*/i, 'Integrity Flag: ')
    .replace(/^SANDBAGGING DETECTED:\s*/i, 'Lap Variation Flag: ')
    .replace(/\bWOT\b/g, 'full-throttle');
}

export const AntiCheatScorecard: React.FC<AntiCheatScorecardProps> = ({
  gates,
  includedSessions,
  activePresetId,
  teamTorqueMode = false,
  onSelectPreset,
}) => {
  const { workspaceMode } = useAppPreferences();
  const [expandedGate, setExpandedGate] = useState<string | null>(null);
  const [showProSpecs, setShowProSpecs] = useState<Record<string, boolean>>({});
  const [selectedSessionId, setSelectedSessionId] = useState<string>('__all__');

  const sortedSessions = useMemo(() => {
    if (!includedSessions || includedSessions.length < 2) return [];
    return [...includedSessions].sort((a, b) => {
      const ta = a.sessionTimestampMs ?? a.uploadedAtMs;
      const tb = b.sessionTimestampMs ?? b.uploadedAtMs;
      return tb - ta;
    });
  }, [includedSessions]);

  const activeSingleSess = useMemo(() => {
    if (selectedSessionId === '__all__' || sortedSessions.length === 0) return null;
    return sortedSessions.find((s) => s.id === selectedSessionId) || null;
  }, [selectedSessionId, sortedSessions]);

  const activeGates = activeSingleSess ? activeSingleSess.analysisSnapshot.anticheat_gates : gates;

  const passCount = activeGates.filter((g) => g.status === 'PASS').length;
  const failCount = activeGates.filter((g) => g.status === 'FAIL').length;
  const warnCount = activeGates.filter((g) => g.status === 'WARN').length;
  const isTamperPreset = Boolean(activePresetId?.startsWith('tamper_'));
  const keepStrictLabels = workspaceMode === 'tech_inspect' || teamTorqueMode || isTamperPreset;

  return (
    <div className="impound-panel p-4 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F5F9]">
            {keepStrictLabels ? '6-Gate Telemetry & Kinematic Integrity Audit' : '6-Point Log Quality & Integrity Checks'}
          </h3>
          <p className="text-xs text-[#94A3B8]">
            {keepStrictLabels
              ? 'Automated physics validation of GPS velocity loop lock, TPS/brake thresholds & cross-gear convergence'
              : 'Checks GPS accuracy, throttle & brake signals, consistency across gears, and fuel weight'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sortedSessions.length >= 2 && (
            <select
              aria-label="Filter data quality checks by track session"
              value={activeSingleSess ? activeSingleSess.id : '__all__'}
              onChange={(e) => setSelectedSessionId(e.target.value)}
              className="px-2.5 py-1 rounded bg-[#0C1017] border border-[#263448] text-xs font-mono text-[#E2E8F0] cursor-pointer max-w-[260px]"
            >
              <option value="__all__">All {sortedSessions.length} Combined Sessions</option>
              {sortedSessions.map((s) => {
                const shortTrack = formatCompactTrackTabLabel(
                  resolveSessionTrackLayoutLabel(s),
                  true
                );
                return (
                  <option key={s.id} value={s.id}>
                    {s.sessionDateIso ? `${s.sessionDateIso} • ` : ''}
                    {shortTrack}
                  </option>
                );
              })}
            </select>
          )}
          {isTamperPreset && (
            <button
              type="button"
              onClick={() => onSelectPreset('sonoma_vbox_34laps')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Clean Baseline
            </button>
          )}
          <span
            className={`px-2.5 py-1 rounded text-xs font-mono font-bold border ${
              failCount > 0
                ? 'bg-red-500/20 border-red-500/50 text-red-200'
                : warnCount > 0
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-300'
                  : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
            }`}
          >
            {failCount > 0
              ? `${failCount} FLAG${failCount > 1 ? 'S' : ''} • ${passCount}/${activeGates.length} CLEAR`
              : `${passCount} / ${activeGates.length} CLEAR`}
          </span>
        </div>
      </div>

      {/* Keyboard-Accessible 6-Check Table with Consistent Red FAIL vs Amber WARN */}
      <div className="divide-y divide-[#1E293B] border border-[#1E293B] rounded-md bg-[#0C1017] overflow-hidden">
        {activeGates.map((gate) => {
          const isOpen = expandedGate === gate.gate_id || gate.status === 'FAIL';
          const demoPreset = GATE_DEMO_PRESET[gate.gate_id];
          const displayTitle = keepStrictLabels
            ? gate.name
            : FRIENDLY_GATE_NAMES[gate.gate_id] || gate.name;
          const techExpanded = Boolean(showProSpecs[gate.gate_id]) || keepStrictLabels;

          const badge =
            gate.status === 'PASS' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                OK
              </span>
            ) : gate.status === 'WARN' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <AlertTriangle className="w-3.5 h-3.5" />
                NOTE
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-red-500/20 text-red-300 border border-red-500/50">
                <ShieldX className="w-3.5 h-3.5 text-red-400" />
                FLAG
              </span>
            );

          return (
            <div
              key={gate.gate_id}
              className={`transition-colors ${
                gate.status === 'FAIL' ? 'bg-red-950/25' : 'hover:bg-[#111722]'
              }`}
            >
              <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpandedGate((prev) => (prev === gate.gate_id ? null : gate.gate_id))
                  }
                  className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer py-0.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {badge}
                    {keepStrictLabels && (
                      <span className="text-xs font-mono text-[#94A3B8]">{gate.gate_id}</span>
                    )}
                    <span className="text-xs sm:text-sm font-semibold text-[#F1F5F9] truncate">
                      {displayTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <span className="text-xs font-mono text-[#CBD5E1] bg-[#141B26] px-2 py-0.5 rounded border border-[#243042]">
                      {gate.metric_value}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#8E9EB3]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#8E9EB3]" />
                    )}
                  </div>
                </button>

                {teamTorqueMode && demoPreset && activePresetId !== demoPreset && (
                  <button
                    type="button"
                    title={`Load ${gate.gate_id} Tamper Simulation Log`}
                    onClick={() => onSelectPreset(demoPreset)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-[#171E2B] hover:bg-amber-500/20 hover:text-amber-300 text-[#94A3B8] border border-[#2C3A4E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <FlaskConical className="w-3 h-3 shrink-0" />
                    Simulate
                  </button>
                )}
              </div>

              {isOpen && (
                <div className="px-3 pb-2.5 pt-1 border-t border-[#161F2C] text-xs space-y-1.5 bg-[#090D13]/70">
                  <div className="text-[#CBD5E1]">
                    {analysisSafeDetail(formatFriendlyGateDetail(gate.detail, keepStrictLabels))}
                  </div>
                  {!keepStrictLabels && (
                    <button
                      type="button"
                      aria-expanded={techExpanded}
                      onClick={() =>
                        setShowProSpecs((prev) => ({
                          ...prev,
                          [gate.gate_id]: !prev[gate.gate_id],
                        }))
                      }
                      className="touch-inline py-1 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                    >
                      {techExpanded ? 'Hide technical threshold' : 'Show technical threshold'}
                    </button>
                  )}
                  {techExpanded && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#94A3B8] pt-0.5">
                      <span>
                        <strong className="text-[#CBD5E1]">Check:</strong> {gate.countermeasure}
                      </span>
                      <span>
                        <strong className="text-[#CBD5E1]">Limit:</strong>{' '}
                        <code className="font-mono text-amber-300">{gate.threshold_label}</code>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

function analysisSafeDetail(s: string): string {
  return s;
}
