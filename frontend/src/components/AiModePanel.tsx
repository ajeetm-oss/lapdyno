import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  HelpCircle,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Scale,
  Send,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  askTelemetryAiQuestion,
  buildPresetExplanation,
  computeDisputeSensitivityAudit,
  generateAiPresetExplanation,
  type AiPresetTopic,
} from '../aiDisputeAssistant';
import {
  hasActiveGeminiKey,
  hasBackgroundGeminiKey,
  LATEST_GEMINI_MODEL_ALIAS,
  type RuntimeChatTurn,
} from '../firebaseRuntimeAi';
import { useEntitlement } from '../entitlements';
import { usabilityLogger } from '../usageTelemetry';
import type {
  AnalysisResponse,
  CircuitWeatherRecognition,
  CorrectionDisplayMode,
  FrontierProviderConfig,
  FrontierProviderMode,
  SolveParams,
} from '../types';

export type AiModeViewTab = 'summary' | 'clarify' | 'dispute' | 'qa';

interface AiModePanelProps {
  analysis: AnalysisResponse;
  params: SolveParams;
  weatherRecognition: CircuitWeatherRecognition | null;
  correctionMode: CorrectionDisplayMode;
  providerConfig: FrontierProviderConfig;
  onUpdateProviderConfig: (patch: Partial<FrontierProviderConfig>) => void;
  activeTab: AiModeViewTab;
  onSelectTab: (tab: AiModeViewTab) => void;
  onClose: () => void;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  badge?: string;
}

const STARTER_QUESTIONS = [
  'Why might this differ from a tuning-shop roller dyno?',
  'Did uphill or downhill slopes or wind affect this WHP?',
  'How well did different gears agree on this run?',
  'What if the car weighed 50 lbs less on the scales?',
  'Are there any data flags or sensor warnings in this file?',
];

const GEMINI_MODEL_OPTIONS = [
  {
    value: LATEST_GEMINI_MODEL_ALIAS,
    label: 'Auto — Always Latest Gemini (Default)',
  },
  {
    value: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Fast & Multimodal)',
  },
  {
    value: 'gemini-4-argon',
    label: 'Gemini 4 Argon (Frontier Reasoning)',
  },
  {
    value: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon (Deepest Reasoning)',
  },
  {
    value: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite (High-Speed)',
  },
];

function renderFormattedInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMarkdownBlock({ markdown }: { markdown: string }) {
  const lines = markdown.split('\n').filter((l) => l.trim().length > 0);
  return (
    <div className="space-y-2.5 text-base leading-relaxed text-slate-200">
      {lines.map((raw, i) => {
        const line = raw.trim();
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="text-lg font-bold text-white pt-1">
              {renderFormattedInline(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h4 key={i} className="text-lg font-bold text-white pt-1">
              {renderFormattedInline(line.slice(3))}
            </h4>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
              <div>{renderFormattedInline(line.slice(2))}</div>
            </div>
          );
        }
        const numbered = line.match(/^(\d+)\.\s+(.*)$/);
        if (numbered) {
          return (
            <div key={i} className="flex items-start gap-2.5 pl-1">
              <span className="font-mono font-bold text-amber-400 shrink-0">
                {numbered[1]}.
              </span>
              <div>{renderFormattedInline(numbered[2])}</div>
            </div>
          );
        }
        if (line.startsWith('*') && line.endsWith('*') && !line.startsWith('**')) {
          return (
            <p key={i} className="text-sm italic text-slate-400 pt-1">
              {line.slice(1, -1)}
            </p>
          );
        }
        return <p key={i}>{renderFormattedInline(line)}</p>;
      })}
    </div>
  );
}

export const AiModePanel: React.FC<AiModePanelProps> = ({
  analysis,
  params,
  weatherRecognition,
  correctionMode,
  providerConfig,
  onUpdateProviderConfig,
  activeTab,
  onSelectTab,
  onClose,
}) => {
  const { hasTier, openUpgradeModal } = useEntitlement();
  const canUseDispute = hasTier('business');
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [chatEntries, setChatEntries] = useState<ChatEntry[]>([]);
  const [copiedReport, setCopiedReport] = useState(false);
  const [showEngineSettings, setShowEngineSettings] = useState(false);
  const [presetAiCache, setPresetAiCache] = useState<
    Record<string, { markdown: string; badge: string }>
  >({});
  const [refreshNonce, setRefreshNonce] = useState(0);

  const backgroundKeyConfigured = hasBackgroundGeminiKey();
  const geminiKeyReady = hasActiveGeminiKey(providerConfig);
  const cloudProviderReady =
    providerConfig.mode !== 'offline_edge' &&
    (geminiKeyReady || (providerConfig.mode === 'openai' && Boolean(providerConfig.apiKey.trim())));

  const audit = useMemo(
    () => computeDisputeSensitivityAudit(analysis, params, weatherRecognition),
    [analysis, params, weatherRecognition]
  );

  const fallbackPresetMarkdown = useMemo(() => {
    if (activeTab === 'qa') return '';
    return buildPresetExplanation(activeTab, analysis, params, weatherRecognition);
  }, [activeTab, analysis, params, weatherRecognition]);

  const sessionSignature = `${analysis.session_label}|${analysis.compliance.peak_whp.toFixed(1)}|${analysis.compliance.scale_weight_lbs}|${correctionMode}|${providerConfig.mode}|${providerConfig.modelName}`;
  const currentPresetKey =
    activeTab === 'qa' ? '' : `${sessionSignature}|${activeTab}|${refreshNonce}`;
  const cachedPreset = currentPresetKey ? presetAiCache[currentPresetKey] : undefined;
  const isGeneratingPreset = activeTab !== 'qa' && cloudProviderReady && !cachedPreset;

  useEffect(() => {
    usabilityLogger.trackAiMode('view_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'qa') return;
    if (cachedPreset) return;
    if (!cloudProviderReady) return;

    let cancelled = false;
    const topic: AiPresetTopic = activeTab;

    void generateAiPresetExplanation(
      topic,
      analysis,
      params,
      weatherRecognition,
      correctionMode,
      providerConfig
    ).then((res) => {
      if (cancelled) return;
      setPresetAiCache((prev) => ({
        ...prev,
        [currentPresetKey]: {
          markdown: res.markdown,
          badge: res.engineBadge,
        },
      }));
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    analysis,
    cachedPreset,
    cloudProviderReady,
    correctionMode,
    currentPresetKey,
    params,
    providerConfig,
    weatherRecognition,
  ]);

  const activeEngineBadge =
    cachedPreset?.badge ||
    [...chatEntries].reverse().find((c) => c.badge)?.badge ||
    (geminiKeyReady ? 'Gemini (Latest Model Ready)' : 'Built-In Telemetry AI Analyst');

  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isAsking) return;

    const isStarter = STARTER_QUESTIONS.includes(trimmed);
    usabilityLogger.trackAiMode(
      'ask_question',
      isStarter ? `starter:${trimmed.slice(0, 64)}` : `custom_len=${trimmed.length}`
    );

    onSelectTab('qa');
    setQuestionInput('');
    const userMsg: ChatEntry = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const nextHistory: RuntimeChatTurn[] = chatEntries.map((c) => ({
      role: c.role,
      content: c.content,
    }));

    setChatEntries((prev) => [...prev, userMsg]);
    setIsAsking(true);
    try {
      const res = await askTelemetryAiQuestion(
        trimmed,
        analysis,
        params,
        weatherRecognition,
        correctionMode,
        nextHistory,
        providerConfig
      );
      setChatEntries((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: res.answerMarkdown,
          badge: res.engineBadge,
        },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to answer question.';
      setChatEntries((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: `Unable to complete request: ${msg}`,
        },
      ]);
    } finally {
      setIsAsking(false);
    }
  };

  const handleCopyAdminReport = async () => {
    usabilityLogger.trackAiMode('copy_dispute_report');
    try {
      await navigator.clipboard.writeText(audit.adminCopyText);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <section
      id="ai-mode-panel"
      className="impound-panel border-sky-500/40 bg-gradient-to-b from-[#111927] to-[#0E141E] p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/90 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 border border-sky-400/40 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-300">
              <Sparkles className="w-3.5 h-3.5" />
              AI Mode
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Session Explainer &amp; Dispute Review Assistant
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/35 px-2.5 py-0.5 text-xs font-mono text-emerald-300">
              {activeEngineBadge}
            </span>
          </div>
          <p className="text-sm sm:text-base text-slate-300">
            Summarize readings in plain English, check &ldquo;what-if&rdquo; weight &amp; aero scenarios for disputed numbers, or ask questions about this file.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEngineSettings((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0B0F16] px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
          >
            <Settings2 className="w-4 h-4 text-slate-400" />
            AI Settings
            {showEngineSettings ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Mode"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0B0F16] px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            Close
          </button>
        </div>
      </div>

      {/* Collapsible Optional Cloud AI Settings Sub-Menu */}
      {showEngineSettings && (
        <div className="rounded-lg border border-slate-800 bg-[#0A0E15] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-slate-200">
                AI Model &amp; Background Key Configuration
              </div>
              <p className="text-xs sm:text-sm text-slate-400">
                Defaults to Google&rsquo;s latest Gemini model automatically in the background. You can optionally switch models or enter a custom API key override below.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Provider
              </label>
              <select
                value={providerConfig.mode}
                onChange={(e) => {
                  const nextMode = e.target.value as FrontierProviderMode;
                  onUpdateProviderConfig({
                    mode: nextMode,
                    modelName:
                      nextMode === 'openai'
                        ? 'gpt-4o'
                        : LATEST_GEMINI_MODEL_ALIAS,
                  });
                }}
                className="impound-input w-full px-3 py-2 text-sm"
              >
                <option value="gemini">Google Gemini (Latest — Default)</option>
                <option value="openai">OpenAI API Key</option>
                <option value="offline_edge">Built-In Physics Only</option>
              </select>
            </div>
            {providerConfig.mode === 'gemini' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Gemini Model
                  </label>
                  <select
                    value={
                      GEMINI_MODEL_OPTIONS.some((o) => o.value === providerConfig.modelName)
                        ? providerConfig.modelName
                        : LATEST_GEMINI_MODEL_ALIAS
                    }
                    onChange={(e) => onUpdateProviderConfig({ modelName: e.target.value })}
                    className="impound-input w-full px-3 py-2 text-sm"
                  >
                    {GEMINI_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    {backgroundKeyConfigured && !providerConfig.apiKey
                      ? 'Background Key Active (Optional Override)'
                      : 'Gemini API Key Override'}
                  </label>
                  <input
                    type="password"
                    value={providerConfig.apiKey}
                    onChange={(e) => onUpdateProviderConfig({ apiKey: e.target.value })}
                    placeholder={
                      backgroundKeyConfigured
                        ? 'Using background Gemini key ••••'
                        : 'Optional personal Gemini API key (AIza...)'
                    }
                    className="impound-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
              </>
            )}
            {providerConfig.mode === 'openai' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    OpenAI Model
                  </label>
                  <input
                    type="text"
                    value={providerConfig.modelName}
                    onChange={(e) => onUpdateProviderConfig({ modelName: e.target.value })}
                    className="impound-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    OpenAI API Key
                  </label>
                  <input
                    type="password"
                    value={providerConfig.apiKey}
                    onChange={(e) => onUpdateProviderConfig({ apiKey: e.target.value })}
                    placeholder="sk-..."
                    className="impound-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mode Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onSelectTab('summary')}
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-left text-sm sm:text-base font-semibold transition-colors cursor-pointer ${
            activeTab === 'summary'
              ? 'border-sky-400 bg-sky-500/15 text-white'
              : 'border-slate-800 bg-[#0B0F16] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Summarize Outputs</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!canUseDispute) {
              openUpgradeModal('business', 'steward_dispute');
              return;
            }
            onSelectTab('dispute');
          }}
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-left text-sm sm:text-base font-semibold transition-colors cursor-pointer ${
            activeTab === 'dispute' && canUseDispute
              ? 'border-amber-400 bg-amber-500/15 text-white'
              : 'border-slate-800 bg-[#0B0F16] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          {!canUseDispute ? (
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Scale className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span>Dispute / Admin Review</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('clarify')}
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-left text-sm sm:text-base font-semibold transition-colors cursor-pointer ${
            activeTab === 'clarify'
              ? 'border-emerald-400 bg-emerald-500/15 text-white'
              : 'border-slate-800 bg-[#0B0F16] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <HelpCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Clarify Readings</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('qa')}
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-left text-sm sm:text-base font-semibold transition-colors cursor-pointer ${
            activeTab === 'qa'
              ? 'border-sky-400 bg-sky-500/15 text-white'
              : 'border-slate-800 bg-[#0B0F16] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Ask Questions ({chatEntries.filter((c) => c.role === 'assistant').length})</span>
        </button>
      </div>

      {/* Active Preset View (Summary / Dispute / Clarify) */}
      {activeTab !== 'qa' && (
        <div className="rounded-xl border border-slate-800 bg-[#0B0F16] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
            <span className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-300">
              {isGeneratingPreset ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                  Generating with latest Gemini model&hellip;
                </>
              ) : (
                cachedPreset?.badge || activeEngineBadge
              )}
            </span>
            {(geminiKeyReady || (providerConfig.mode === 'openai' && providerConfig.apiKey.trim())) && (
              <button
                type="button"
                disabled={isGeneratingPreset}
                onClick={() => setRefreshNonce((n) => n + 1)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900/80 hover:border-sky-400/60 px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isGeneratingPreset ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
          </div>

          <FormattedMarkdownBlock markdown={cachedPreset?.markdown || fallbackPresetMarkdown} />

          {/* Extra What-If Sensitivity Table + Copy Admin Summary in Dispute Mode */}
          {activeTab === 'dispute' && (
            <div className="space-y-4 pt-3 border-t border-slate-800/90">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h5 className="text-base font-bold text-white">
                    Live &ldquo;What-If&rdquo; Sensitivity Table (This Telemetry File)
                  </h5>
                  <p className="text-sm text-slate-400">
                    Shows exactly how much Peak WHP and Powerband Average WHP move if scale weight, bodywork drag, or tire type are disputed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyAdminReport}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-3.5 py-2 text-sm font-semibold text-amber-300 transition-colors cursor-pointer"
                >
                  {copiedReport ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      Copied Admin Summary
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-4 h-4" />
                      Copy Admin Summary
                    </>
                  )}
                </button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left border-collapse text-sm sm:text-base">
                  <thead>
                    <tr className="bg-slate-900/90 border-b border-slate-800 text-xs sm:text-sm uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-3.5 font-semibold">Scenario</th>
                      <th className="py-2.5 px-3.5 font-semibold">Assumption</th>
                      <th className="py-2.5 px-3.5 text-right font-semibold">Peak WHP</th>
                      <th className="py-2.5 px-3.5 text-right font-semibold">Powerband Avg</th>
                      <th className="py-2.5 px-3.5 text-right font-semibold">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {audit.rows.map((row) => (
                      <tr
                        key={row.id}
                        className={
                          row.is_baseline
                            ? 'bg-sky-500/10 text-white font-semibold'
                            : 'text-slate-200 hover:bg-slate-900/40'
                        }
                      >
                        <td className="py-2.5 px-3.5">{row.label}</td>
                        <td className="py-2.5 px-3.5 text-slate-400 text-sm">{row.detail}</td>
                        <td className="py-2.5 px-3.5 text-right font-mono font-bold text-white">
                          {row.peak_whp.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-mono text-slate-200">
                          {row.avg_whp.toFixed(1)}
                        </td>
                        <td
                          className={`py-2.5 px-3.5 text-right font-mono font-semibold ${
                            row.is_baseline
                              ? 'text-sky-300'
                              : row.delta_peak_whp > 0
                              ? 'text-amber-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {row.is_baseline
                            ? 'Baseline'
                            : `${row.delta_peak_whp >= 0 ? '+' : ''}${row.delta_peak_whp.toFixed(1)} HP`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Q&A Chat History (when in Q&A tab or when questions have been asked) */}
      {activeTab === 'qa' && chatEntries.length > 0 && (
        <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
          {chatEntries.map((entry) => (
            <div
              key={entry.id}
              className={`rounded-xl p-4 ${
                entry.role === 'user'
                  ? 'ml-6 sm:ml-16 bg-sky-500/15 border border-sky-500/30 text-white'
                  : 'mr-2 bg-[#0B0F16] border border-slate-800 text-slate-200'
              }`}
            >
              {entry.role === 'user' ? (
                <div className="text-base font-medium">{entry.content}</div>
              ) : (
                <div className="space-y-2">
                  {entry.badge && (
                    <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                      {entry.badge}
                    </div>
                  )}
                  <FormattedMarkdownBlock markdown={entry.content} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Always-Accessible Question Input + Starter Prompts */}
      <div className="rounded-xl border border-slate-800 bg-[#0B0F16] p-4 space-y-3">
        <div className="text-sm font-semibold text-slate-200">
          Ask a question about this session (try custom weights like &ldquo;What if weight was{' '}
          {(Math.round(analysis.compliance.scale_weight_lbs) + 50).toLocaleString()} lbs?&rdquo;):
        </div>

        <div className="flex flex-wrap gap-2">
          {STARTER_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isAsking}
              onClick={() => void submitQuestion(q)}
              className="rounded-full border border-slate-700/90 bg-slate-900/80 hover:border-sky-400/60 hover:text-white px-3.5 py-1.5 text-xs sm:text-sm text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion(questionInput);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask anything about the WHP numbers, weather, laps, gears, weight, or aero..."
            className="impound-input flex-1 px-4 py-3 text-base placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={!questionInput.trim() || isAsking}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 px-5 py-3 text-base font-bold text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            {isAsking ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Ask AI
              </>
            )}
          </button>
        </form>
      </div>
    </section>
  );
};
