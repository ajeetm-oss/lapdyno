import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, FlaskConical, RotateCcw, ShieldX } from 'lucide-react';
import type { AntiCheatGateResult } from '../types';

interface AntiCheatScorecardProps {
  gates: AntiCheatGateResult[];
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

export const AntiCheatScorecard: React.FC<AntiCheatScorecardProps> = ({
  gates,
  activePresetId,
  teamTorqueMode = false,
  onSelectPreset,
}) => {
  const [expandedGate, setExpandedGate] = useState<string | null>(null);

  const passCount = gates.filter((g) => g.status === 'PASS').length;
  const isTamperPreset = activePresetId?.startsWith('tamper_');

  return (
    <div className="impound-panel p-4 flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F5F9]">
            Telemetry Signal &amp; Kinematic Integrity Checks
          </h3>
          <p className="text-xs text-[#94A3B8]">
            Automated physics validation of GPS velocity loop lock, TPS/brake thresholds &amp; cross-gear convergence
          </p>
        </div>

        <div className="flex items-center gap-2">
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
              passCount === gates.length
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
                : 'bg-red-500/15 border-red-500/45 text-red-400'
            }`}
          >
            {passCount} / {gates.length} GATES CLEAR
          </span>
        </div>
      </div>

      {/* 6-Gate Table */}
      <div className="divide-y divide-[#1E293B] border border-[#1E293B] rounded-md bg-[#0C1017] overflow-hidden">
        {gates.map((gate) => {
          const isOpen = expandedGate === gate.gate_id || gate.status === 'FAIL';
          const demoPreset = GATE_DEMO_PRESET[gate.gate_id];

          const badge =
            gate.status === 'PASS' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                PASS
              </span>
            ) : gate.status === 'WARN' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <AlertTriangle className="w-3.5 h-3.5" />
                WARN
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-bold bg-red-500/20 text-red-400 border border-red-500/45">
                <ShieldX className="w-3.5 h-3.5" />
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
              <div
                onClick={() =>
                  setExpandedGate((prev) => (prev === gate.gate_id ? null : gate.gate_id))
                }
                className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {badge}
                  <span className="text-xs font-mono text-[#94A3B8]">{gate.gate_id}</span>
                  <span className="text-xs sm:text-sm font-semibold text-[#F1F5F9] truncate">
                    {gate.name}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <span className="text-xs font-mono text-[#CBD5E1] bg-[#141B26] px-2 py-0.5 rounded border border-[#243042]">
                    {gate.metric_value}
                  </span>
                  {teamTorqueMode && demoPreset && activePresetId !== demoPreset && (
                    <button
                      type="button"
                      title={`Load ${gate.gate_id} Tamper Simulation Log`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPreset(demoPreset);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-[#171E2B] hover:bg-amber-500/20 hover:text-amber-300 text-[#94A3B8] border border-[#2C3A4E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <FlaskConical className="w-3 h-3 shrink-0" />
                      Simulate Tamper
                    </button>
                  )}
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#64748B]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#64748B]" />
                  )}
                </div>
              </div>

              {isOpen && (
                <div className="px-3 pb-2.5 pt-1 border-t border-[#161F2C] text-xs space-y-1 bg-[#090D13]/70">
                  <div className="text-[#CBD5E1]">{gate.detail}</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#94A3B8]">
                    <span>
                      <strong className="text-[#CBD5E1]">Vector:</strong> {gate.exploit_vector}
                    </span>
                    <span>
                      <strong className="text-[#CBD5E1]">Threshold:</strong>{' '}
                      <code className="font-mono text-amber-300">{gate.threshold_label}</code>
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
