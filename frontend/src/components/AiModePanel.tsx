import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  ClipboardCopy,
  Copy,
  HelpCircle,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Scale,
  Send,
  Settings2,
  Sparkles,
  Trash2,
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
import { useAppPreferences } from '../preferencesContext';
import { formatWeight, kgToLbs } from '../unitSystem';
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

interface QATurn {
  id: string;
  question: string;
  answerMarkdown: string | null;
  badge?: string;
  isError?: boolean;
  collapsed?: boolean;
}

const GEMINI_MODEL_OPTIONS = [
  {
    value: LATEST_GEMINI_MODEL_ALIAS,
    label: 'Auto — Latest Gemini (Default)',
  },
  {
    value: 'gemini-3-flash-preview',
    label: 'Gemini 3 Flash (Fast Interactive)',
  },
  {
    value: 'gemini-4-neon',
    label: 'Gemini 4 Neon (Fast & Multimodal)',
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

const TAB_ORDER: AiModeViewTab[] = ['summary', 'dispute', 'clarify', 'qa'];

function renderFormattedInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#F8FAFC]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#131C2A] border border-[#243246] text-sky-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMarkdownBlock({ markdown }: { markdown: string }) {
  const rawLines = markdown.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();
    if (!trimmed || trimmed === '---') {
      i += 1;
      continue;
    }

    // Markdown pipe table support
    if (
      trimmed.startsWith('|') &&
      trimmed.endsWith('|') &&
      i + 1 < rawLines.length &&
      /^\|\s*[-:]+/.test(rawLines[i + 1].trim())
    ) {
      const headerCells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      i += 2; // Skip header + separator
      const bodyRows: string[][] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('|')) {
        const rowStr = rawLines[i].trim();
        const cells = rowStr
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
        bodyRows.push(cells);
        i += 1;
      }
      blocks.push(
        <div key={`tbl_${i}`} className="overflow-x-auto rounded-lg border border-[#1E293B] my-1.5">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#111826] border-b border-[#1E293B] text-[#94A3B8] uppercase text-xs">
                {headerCells.map((hc, cIdx) => (
                  <th key={cIdx} className="py-2 px-3 font-semibold">
                    {renderFormattedInline(hc)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2434]">
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx} className="text-[#E2E8F0]">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="py-1.5 px-3">
                      {renderFormattedInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
      const titleText = trimmed.replace(/^#{2,3}\s+/, '');
      blocks.push(
        <h4 key={i} className="text-sm sm:text-base font-bold text-[#F8FAFC] pt-0.5">
          {renderFormattedInline(titleText)}
        </h4>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
      const itemText = trimmed.replace(/^[-*•]\s+/, '');
      blocks.push(
        <div key={i} className="flex items-start gap-2 pl-0.5">
          <span className="mt-2 h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
          <div className="min-w-0 flex-1">{renderFormattedInline(itemText)}</div>
        </div>
      );
      i += 1;
      continue;
    }

    const numbered = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numbered) {
      blocks.push(
        <div key={i} className="flex items-start gap-2 pl-0.5">
          <span className="font-mono font-bold text-amber-400 shrink-0 text-xs mt-0.5">
            {numbered[1]}.
          </span>
          <div className="min-w-0 flex-1">{renderFormattedInline(numbered[2])}</div>
        </div>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('*') && trimmed.endsWith('*') && !trimmed.startsWith('**')) {
      blocks.push(
        <p key={i} className="text-xs italic text-[#94A3B8] pt-0.5">
          {trimmed.slice(1, -1)}
        </p>
      );
      i += 1;
      continue;
    }

    blocks.push(<p key={i}>{renderFormattedInline(trimmed)}</p>);
    i += 1;
  }

  return <div className="space-y-2 text-sm leading-relaxed text-[#E2E8F0]">{blocks}</div>;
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
  const { workspaceMode, unitSystem } = useAppPreferences();
  const isTechInspect = workspaceMode === 'tech_inspect';

  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  // Scope Q&A conversation threads per session so switching cars/sessions never mixes threads
  const [turnsBySession, setTurnsBySession] = useState<Record<string, QATurn[]>>({});
  const [copiedReport, setCopiedReport] = useState(false);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [copiedThread, setCopiedThread] = useState(false);
  const [showEngineSettings, setShowEngineSettings] = useState(false);
  const [presetAiCache, setPresetAiCache] = useState<
    Record<string, { markdown: string; badge: string }>
  >({});
  const [refreshNonce, setRefreshNonce] = useState(0);

  const threadScrollRef = useRef<HTMLDivElement | null>(null);
  const latestTurnRef = useRef<HTMLDivElement | null>(null);
  const questionInputRef = useRef<HTMLInputElement | null>(null);
  const turnSeqRef = useRef(0);

  const sessionThreadKey = `${analysis.session_label}|${analysis.chassis.id}`;
  const turns = useMemo(
    () => turnsBySession[sessionThreadKey] ?? [],
    [turnsBySession, sessionThreadKey]
  );

  const updateCurrentTurns = (updater: (prev: QATurn[]) => QATurn[]) => {
    setTurnsBySession((prevMap) => {
      const current = prevMap[sessionThreadKey] ?? [];
      return {
        ...prevMap,
        [sessionThreadKey]: updater(current),
      };
    });
  };

  const backgroundKeyConfigured = hasBackgroundGeminiKey();
  const geminiKeyReady = hasActiveGeminiKey(providerConfig);
  const cloudProviderReady =
    providerConfig.mode !== 'offline_edge' &&
    (geminiKeyReady || (providerConfig.mode === 'openai' && Boolean(providerConfig.apiKey.trim())));

  const audit = useMemo(
    () => computeDisputeSensitivityAudit(analysis, params, weatherRecognition, unitSystem),
    [analysis, params, weatherRecognition, unitSystem]
  );

  const starterQuestions = useMemo(() => {
    const baseLbs = Math.round(analysis.compliance.scale_weight_lbs);
    const deltaLbs = unitSystem === 'metric' ? Math.round(kgToLbs(25)) : 50;
    const lighterLabel = formatWeight(Math.max(1200, baseLbs - deltaLbs), unitSystem);
    const heavierLabel = formatWeight(Math.min(5500, baseLbs + deltaLbs), unitSystem);
    return [
      'Why might this differ from a shop roller dyno?',
      'Did track slope or wind affect this WHP?',
      'How closely did different gears agree on this run?',
      `What if the car weighed ${lighterLabel}?`,
      'Are there any log integrity or sensor flags?',
      `What if the car weighed ${heavierLabel}?`,
    ];
  }, [analysis.compliance.scale_weight_lbs, unitSystem]);

  // Filter out prompts already asked in this session so follow-up chips stay fresh and uncluttered
  const availableSuggestions = useMemo(() => {
    const askedLower = new Set(turns.map((t) => t.question.trim().toLowerCase()));
    const remaining = starterQuestions.filter((q) => !askedLower.has(q.trim().toLowerCase()));
    return turns.length === 0 ? remaining.slice(0, 4) : remaining.slice(0, 3);
  }, [starterQuestions, turns]);

  const fallbackPresetMarkdown = useMemo(() => {
    if (activeTab === 'qa') return '';
    return buildPresetExplanation(activeTab, analysis, params, weatherRecognition, unitSystem);
  }, [activeTab, analysis, params, weatherRecognition, unitSystem]);

  const sessionSignature = `${analysis.session_label}|${analysis.compliance.peak_whp.toFixed(1)}|${analysis.compliance.scale_weight_lbs}|${correctionMode}|${unitSystem}|${providerConfig.mode}|${providerConfig.modelName}`;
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
      providerConfig,
      unitSystem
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
    unitSystem,
    weatherRecognition,
  ]);

  // Smoothly scroll inside the Q&A thread container whenever a new question is asked or answered
  const lastTurnStateSig = useMemo(() => {
    const last = turns[turns.length - 1];
    if (!last) return 'empty';
    return `${turns.length}:${last.id}:${last.answerMarkdown ? 'done' : 'pending'}`;
  }, [turns]);

  useEffect(() => {
    if (activeTab !== 'qa' || turns.length === 0) return;
    const container = threadScrollRef.current;
    const latestEl = latestTurnRef.current;
    if (!container || !latestEl) return;

    const raf = window.requestAnimationFrame(() => {
      // Position the latest Q&A card near the top of the thread viewport so both question & answer start are immediately readable
      const targetTop = Math.max(0, latestEl.offsetTop - container.offsetTop - 8);
      container.scrollTo({ top: targetTop, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeTab, lastTurnStateSig, turns.length]);

  const activeEngineBadge =
    cachedPreset?.badge ||
    [...turns].reverse().find((t) => t.badge)?.badge ||
    (geminiKeyReady ? 'Gemini Ready' : 'Built-In Physics AI');

  const submitQuestion = async (rawQuestion: string, focusComposerAfter = false) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isAsking) return;

    const isStarter = starterQuestions.includes(trimmed);
    usabilityLogger.trackAiMode(
      'ask_question',
      isStarter ? `starter:${trimmed.slice(0, 64)}` : `custom_len=${trimmed.length}`
    );

    const historyForModel: RuntimeChatTurn[] = [];
    for (const t of turns) {
      if (t.answerMarkdown && !t.isError) {
        historyForModel.push({ role: 'user', content: t.question });
        historyForModel.push({ role: 'assistant', content: t.answerMarkdown });
      }
    }

    turnSeqRef.current += 1;
    const turnId = `qa_${turnSeqRef.current}`;
    onSelectTab('qa');
    setQuestionInput('');
    updateCurrentTurns((prev) => [
      ...prev,
      {
        id: turnId,
        question: trimmed,
        answerMarkdown: null,
        collapsed: false,
      },
    ]);
    setIsAsking(true);

    if (focusComposerAfter) {
      window.requestAnimationFrame(() => {
        questionInputRef.current?.focus({ preventScroll: true });
      });
    }

    try {
      const res = await askTelemetryAiQuestion(
        trimmed,
        analysis,
        params,
        weatherRecognition,
        correctionMode,
        historyForModel,
        providerConfig,
        unitSystem
      );
      updateCurrentTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                answerMarkdown: res.answerMarkdown,
                badge: res.engineBadge,
                isError: false,
              }
            : t
        )
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to answer question.';
      updateCurrentTurns((prev) =>
        prev.map((t) =>
          t.id === turnId
            ? {
                ...t,
                answerMarkdown: `Unable to complete request: ${msg}`,
                isError: true,
              }
            : t
        )
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleRetryTurn = (turn: QATurn) => {
    if (isAsking) return;
    updateCurrentTurns((prev) => prev.filter((t) => t.id !== turn.id));
    void submitQuestion(turn.question);
  };

  const handleToggleTurnCollapsed = (turnId: string) => {
    updateCurrentTurns((prev) =>
      prev.map((t) => (t.id === turnId ? { ...t, collapsed: !t.collapsed } : t))
    );
  };

  const olderTurnsCount = Math.max(0, turns.length - 1);
  const areOlderCollapsed =
    olderTurnsCount > 0 && turns.slice(0, -1).every((t) => Boolean(t.collapsed));

  const handleToggleCollapseOlder = () => {
    const nextCollapsed = !areOlderCollapsed;
    updateCurrentTurns((prev) =>
      prev.map((t, idx) =>
        idx < prev.length - 1 ? { ...t, collapsed: nextCollapsed } : { ...t, collapsed: false }
      )
    );
  };

  const handleClearChat = () => {
    if (isAsking) return;
    updateCurrentTurns(() => []);
    window.requestAnimationFrame(() => {
      questionInputRef.current?.focus({ preventScroll: true });
    });
  };

  const handleCopySingleTurn = async (turn: QATurn) => {
    if (!turn.answerMarkdown) return;
    try {
      await navigator.clipboard.writeText(`Q: ${turn.question}\n\n${turn.answerMarkdown}`);
      setCopiedTurnId(turn.id);
      setTimeout(() => setCopiedTurnId((cur) => (cur === turn.id ? null : cur)), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyFullThread = async () => {
    const answered = turns.filter((t) => t.answerMarkdown);
    if (answered.length === 0) return;
    const text = [
      `LapDyno AI Analyst Q&A — ${analysis.session_label}`,
      ...answered.map((t, idx) => `\n[Q${idx + 1}] ${t.question}\n${t.answerMarkdown}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedThread(true);
      setTimeout(() => setCopiedThread(false), 2000);
    } catch {
      // Clipboard unavailable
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

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const idx = TAB_ORDER.indexOf(activeTab);
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_ORDER.length
        : (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    const nextTab = TAB_ORDER[nextIdx];
    onSelectTab(nextTab);
    document.getElementById(`ai-mode-tab-${nextTab}`)?.focus();
  };

  const answeredCount = turns.filter((t) => t.answerMarkdown !== null).length;
  const exampleWeightLabel = formatWeight(
    Math.round(analysis.compliance.scale_weight_lbs) +
      (unitSystem === 'metric' ? Math.round(kgToLbs(25)) : 50),
    unitSystem
  );

  const renderComposerBar = (compactEmbedded: boolean) => (
    <div
      className={
        compactEmbedded
          ? 'border-t border-[#1E293B] bg-[#0E1420] p-3 sm:p-3.5 space-y-2.5'
          : 'rounded-xl border border-[#1E293B] bg-[#0B0F16] p-3.5 space-y-2.5'
      }
    >
      {availableSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-mono uppercase tracking-wider text-[#94A3B8] mr-0.5">
            {turns.length === 0 ? 'Try:' : 'Follow-up:'}
          </span>
          {availableSuggestions.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isAsking}
              onClick={() => void submitQuestion(q, false)}
              className="touch-inline rounded-full border border-[#243246] bg-[#111826] hover:bg-[#172130] hover:border-sky-400/60 px-2.5 py-1 text-xs text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-50 text-left"
            >
              {q}
            </button>
          ))}
          {!compactEmbedded && turns.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('qa')}
              className="touch-inline ml-auto inline-flex items-center gap-1 rounded-full border border-sky-400/45 bg-sky-500/15 hover:bg-sky-500/25 px-2.5 py-1 text-xs font-semibold text-sky-200 cursor-pointer"
            >
              <MessageSquare className="w-3 h-3" />
              View Q&amp;A ({turns.length})
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(questionInput, true);
        }}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
      >
        <input
          ref={questionInputRef}
          id="ai-analyst-question-input"
          type="text"
          aria-label="Ask a question about this session"
          value={questionInput}
          onChange={(e) => setQuestionInput(e.target.value)}
          placeholder={`Ask a follow-up or what-if (e.g. "What if weight was ${exampleWeightLabel}?")...`}
          className="impound-input flex-1 px-3.5 py-2 text-sm placeholder:text-[#64748B]"
        />
        <button
          id="ai-analyst-submit-btn"
          type="submit"
          disabled={!questionInput.trim() || isAsking}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-[#171E2B] disabled:text-[#64748B] border border-sky-300/60 disabled:border-[#243246] px-4 py-2 text-sm font-bold text-[#061018] transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          {isAsking ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Thinking&hellip;</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span>Ask AI</span>
            </>
          )}
        </button>
      </form>
    </div>
  );

  return (
    <section
      id="ai-mode-panel"
      aria-label="AI Analyst"
      className="impound-panel border-sky-500/40 bg-[#0E141E] p-4 sm:p-5 space-y-3.5"
    >
      {/* Compact Instrument Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 border border-sky-400/40 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-sky-300">
            <Sparkles className="w-3.5 h-3.5" />
            AI Analyst
          </span>
          <h2 className="text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
            {isTechInspect
              ? 'Session Explainer & Class Review'
              : 'Session Explainer & What-If Analyst'}
          </h2>
          <span className="hidden md:inline-flex items-center rounded-full bg-emerald-500/10 border border-emerald-500/35 px-2 py-0.5 text-xs font-mono text-emerald-300">
            {activeEngineBadge}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id="ai-analyst-settings-toggle"
            type="button"
            aria-expanded={showEngineSettings}
            onClick={() => setShowEngineSettings((v) => !v)}
            title="AI model & optional API key settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#243246] bg-[#111826] hover:bg-[#172130] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Model</span>
            {showEngineSettings ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            id="ai-analyst-close-btn"
            type="button"
            onClick={onClose}
            aria-label="Close AI Analyst"
            className="inline-flex items-center gap-1 rounded-lg border border-[#243246] bg-[#111826] hover:bg-[#172130] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close</span>
          </button>
        </div>
      </div>

      {/* Collapsible Optional Cloud AI Settings Sub-Menu */}
      {showEngineSettings && (
        <div className="rounded-lg border border-[#243246] bg-[#0B0F16] p-3.5 space-y-2.5">
          <div className="text-xs text-[#94A3B8]">
            Uses Google&rsquo;s latest Gemini model automatically when online, with instant physics fallback offline. Optionally switch models or supply your own key:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="ai-analyst-provider-select"
                className="block text-xs font-semibold text-[#CBD5E1] mb-1"
              >
                Provider
              </label>
              <select
                id="ai-analyst-provider-select"
                value={providerConfig.mode}
                onChange={(e) => {
                  const nextMode = e.target.value as FrontierProviderMode;
                  onUpdateProviderConfig({
                    mode: nextMode,
                    modelName: nextMode === 'openai' ? 'gpt-4o' : LATEST_GEMINI_MODEL_ALIAS,
                  });
                }}
                className="impound-input w-full px-2.5 py-1.5 text-xs sm:text-sm"
              >
                <option value="gemini">Google Gemini (Auto)</option>
                <option value="openai">OpenAI API Key</option>
                <option value="offline_edge">Built-In Physics Only</option>
              </select>
            </div>
            {providerConfig.mode === 'gemini' && (
              <>
                <div>
                  <label
                    htmlFor="ai-analyst-gemini-model-select"
                    className="block text-xs font-semibold text-[#CBD5E1] mb-1"
                  >
                    Gemini Model
                  </label>
                  <select
                    id="ai-analyst-gemini-model-select"
                    value={
                      GEMINI_MODEL_OPTIONS.some((o) => o.value === providerConfig.modelName)
                        ? providerConfig.modelName
                        : LATEST_GEMINI_MODEL_ALIAS
                    }
                    onChange={(e) => onUpdateProviderConfig({ modelName: e.target.value })}
                    className="impound-input w-full px-2.5 py-1.5 text-xs sm:text-sm"
                  >
                    {GEMINI_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="ai-analyst-gemini-key-input"
                    className="block text-xs font-semibold text-[#CBD5E1] mb-1"
                  >
                    {backgroundKeyConfigured && !providerConfig.apiKey
                      ? 'API Key (Background Active)'
                      : 'Gemini API Key Override'}
                  </label>
                  <input
                    id="ai-analyst-gemini-key-input"
                    type="password"
                    value={providerConfig.apiKey}
                    onChange={(e) => onUpdateProviderConfig({ apiKey: e.target.value })}
                    placeholder={
                      backgroundKeyConfigured ? 'Using built-in key ••••' : 'Optional AIza...'
                    }
                    className="impound-input w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono"
                  />
                </div>
              </>
            )}
            {providerConfig.mode === 'openai' && (
              <>
                <div>
                  <label
                    htmlFor="ai-analyst-openai-model-input"
                    className="block text-xs font-semibold text-[#CBD5E1] mb-1"
                  >
                    OpenAI Model
                  </label>
                  <input
                    id="ai-analyst-openai-model-input"
                    type="text"
                    value={providerConfig.modelName}
                    onChange={(e) => onUpdateProviderConfig({ modelName: e.target.value })}
                    className="impound-input w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ai-analyst-openai-key-input"
                    className="block text-xs font-semibold text-[#CBD5E1] mb-1"
                  >
                    OpenAI API Key
                  </label>
                  <input
                    id="ai-analyst-openai-key-input"
                    type="password"
                    value={providerConfig.apiKey}
                    onChange={(e) => onUpdateProviderConfig({ apiKey: e.target.value })}
                    placeholder="sk-..."
                    className="impound-input w-full px-2.5 py-1.5 text-xs sm:text-sm font-mono"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Segmented ARIA Tab Strip */}
      <div
        role="tablist"
        aria-label="AI Analyst views"
        onKeyDown={handleTabKeyDown}
        className="flex flex-wrap items-center gap-1.5 border-b border-[#1E293B] pb-2.5"
      >
        <button
          id="ai-mode-tab-summary"
          type="button"
          role="tab"
          aria-selected={activeTab === 'summary'}
          tabIndex={activeTab === 'summary' ? 0 : -1}
          onClick={() => onSelectTab('summary')}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'summary'
              ? 'border-sky-400 bg-sky-500/20 text-[#F8FAFC]'
              : 'border-[#1E293B] bg-[#0B0F16] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#2C3A4E]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>Summary</span>
        </button>

        <button
          id="ai-mode-tab-dispute"
          type="button"
          role="tab"
          aria-selected={activeTab === 'dispute'}
          tabIndex={activeTab === 'dispute' ? 0 : -1}
          onClick={() => onSelectTab('dispute')}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'dispute'
              ? 'border-amber-400 bg-amber-500/20 text-[#F8FAFC]'
              : 'border-[#1E293B] bg-[#0B0F16] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#2C3A4E]'
          }`}
        >
          <Scale className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{isTechInspect ? 'Dispute / Admin Review' : 'What-If Sensitivity'}</span>
        </button>

        <button
          id="ai-mode-tab-clarify"
          type="button"
          role="tab"
          aria-selected={activeTab === 'clarify'}
          tabIndex={activeTab === 'clarify' ? 0 : -1}
          onClick={() => onSelectTab('clarify')}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'clarify'
              ? 'border-emerald-400 bg-emerald-500/20 text-[#F8FAFC]'
              : 'border-[#1E293B] bg-[#0B0F16] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#2C3A4E]'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Readings Guide</span>
        </button>

        <button
          id="ai-mode-tab-qa"
          type="button"
          role="tab"
          aria-selected={activeTab === 'qa'}
          tabIndex={activeTab === 'qa' ? 0 : -1}
          onClick={() => onSelectTab('qa')}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'qa'
              ? 'border-sky-400 bg-sky-500/20 text-[#F8FAFC]'
              : 'border-[#1E293B] bg-[#0B0F16] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#2C3A4E]'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span>Q&amp;A Chat</span>
          {turns.length > 0 && (
            <span className="ml-0.5 rounded-full bg-sky-500/25 border border-sky-400/45 px-1.5 py-0.2 text-xs font-mono text-sky-200">
              {turns.length}
            </span>
          )}
        </button>
      </div>

      {/* ==================== PRESET VIEWS (Summary / What-If / Readings Guide) ==================== */}
      {activeTab !== 'qa' && (
        <>
          <div
            role="tabpanel"
            aria-labelledby={`ai-mode-tab-${activeTab}`}
            aria-live="polite"
            className="rounded-xl border border-[#1E293B] bg-[#0B0F16] p-4 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1A2434]">
              <span className="inline-flex items-center gap-1.5 text-xs font-mono text-sky-300">
                {isGeneratingPreset ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                    Refining explanation with Gemini&hellip;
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
                  className="touch-inline inline-flex items-center gap-1 rounded-md border border-[#243246] bg-[#111826] hover:bg-[#172130] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isGeneratingPreset ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              )}
            </div>

            <FormattedMarkdownBlock markdown={cachedPreset?.markdown || fallbackPresetMarkdown} />

            {/* Live What-If Sensitivity Table + Copy Summary in Dispute/Sensitivity Tab */}
            {activeTab === 'dispute' && (
              <div className="space-y-3 pt-3 border-t border-[#1A2434]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h5 className="text-sm font-bold text-[#F8FAFC]">
                      Live &ldquo;What-If&rdquo; Sensitivity Table
                    </h5>
                    <p className="text-xs text-[#94A3B8]">
                      Exact Peak &amp; Powerband Average WHP shifts if weight, aero drag, or tire compound change.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAdminReport}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors cursor-pointer"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        Copied Summary
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="w-3.5 h-3.5" />
                        {isTechInspect ? 'Copy Admin Summary' : 'Copy Sensitivity Summary'}
                      </>
                    )}
                  </button>
                </div>

                <div className="overflow-x-auto rounded-lg border border-[#1E293B]">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#111826] border-b border-[#1E293B] text-xs uppercase tracking-wider text-[#94A3B8]">
                        <th className="py-2 px-3 font-semibold">Scenario</th>
                        <th className="py-2 px-3 font-semibold">Assumption</th>
                        <th className="py-2 px-3 text-right font-semibold">Peak WHP</th>
                        <th className="py-2 px-3 text-right font-semibold">Band Avg</th>
                        <th className="py-2 px-3 text-right font-semibold">Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1A2434]">
                      {audit.rows.map((row) => (
                        <tr
                          key={row.id}
                          className={
                            row.is_baseline
                              ? 'bg-sky-500/10 text-[#F8FAFC] font-semibold'
                              : 'text-[#E2E8F0] hover:bg-[#111826]'
                          }
                        >
                          <td className="py-2 px-3">{row.label}</td>
                          <td className="py-2 px-3 text-[#94A3B8] text-xs">{row.detail}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-[#F8FAFC]">
                            {row.peak_whp.toFixed(1)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-[#CBD5E1]">
                            {row.avg_whp.toFixed(1)}
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-mono font-semibold ${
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

          {renderComposerBar(false)}
        </>
      )}

      {/* ==================== UNIFIED MULTI-QUESTION Q&A CONVERSATION CARD ==================== */}
      {activeTab === 'qa' && (
        <div
          role="tabpanel"
          aria-labelledby="ai-mode-tab-qa"
          className="rounded-xl border border-[#1E293B] bg-[#0B0F16] overflow-hidden"
        >
          {/* Thread Action Toolbar (appears as soon as 1+ questions exist) */}
          {turns.length > 0 && (
            <div
              id="ai-qa-thread-toolbar"
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#111826] border-b border-[#1E293B]"
            >
              <div className="flex items-center gap-2 text-xs text-[#94A3B8] min-w-0">
                <span className="font-mono font-semibold text-sky-300">
                  {turns.length} {turns.length === 1 ? 'question' : 'questions'}
                </span>
                <span>&bull;</span>
                <span className="truncate">{analysis.session_label}</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {olderTurnsCount > 0 && (
                  <button
                    id="ai-qa-collapse-older-btn"
                    type="button"
                    onClick={handleToggleCollapseOlder}
                    className="touch-inline inline-flex items-center gap-1 rounded-md border border-[#243246] bg-[#0B0F16] hover:bg-[#172130] px-2 py-1 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    {areOlderCollapsed ? (
                      <>
                        <ChevronsUpDown className="w-3.5 h-3.5 text-sky-400" />
                        <span>Expand all ({turns.length})</span>
                      </>
                    ) : (
                      <>
                        <ChevronsDownUp className="w-3.5 h-3.5 text-sky-400" />
                        <span>Collapse older ({olderTurnsCount})</span>
                      </>
                    )}
                  </button>
                )}

                {answeredCount > 0 && (
                  <button
                    id="ai-qa-copy-thread-btn"
                    type="button"
                    onClick={handleCopyFullThread}
                    className="touch-inline inline-flex items-center gap-1 rounded-md border border-[#243246] bg-[#0B0F16] hover:bg-[#172130] px-2 py-1 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    {copiedThread ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-sky-400" />
                        <span>Copy Q&amp;A</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  id="ai-qa-clear-btn"
                  type="button"
                  disabled={isAsking}
                  onClick={handleClearChat}
                  className="touch-inline inline-flex items-center gap-1 rounded-md border border-[#243246] bg-[#0B0F16] hover:bg-rose-950/30 hover:border-rose-500/40 px-2 py-1 text-xs font-medium text-[#94A3B8] hover:text-rose-300 cursor-pointer disabled:opacity-45"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          )}

          {/* Conversation Body */}
          {turns.length === 0 ? (
            <div className="px-4 py-6 text-center space-y-1.5">
              <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-300">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div className="text-sm font-semibold text-[#F8FAFC]">
                Ask anything about this dyno session
              </div>
              <p className="text-xs text-[#94A3B8] max-w-lg mx-auto">
                Test exact counterfactual weights (e.g. &ldquo;What if weight was {exampleWeightLabel}?&rdquo;), compare SAE vs. shop roller dynos, or inspect gear agreement and weather correction.
              </p>
            </div>
          ) : (
            <div
              ref={threadScrollRef}
              id="ai-qa-thread-list"
              aria-live="polite"
              className="max-h-[420px] overflow-y-auto p-3 sm:p-3.5 space-y-2.5"
            >
              {turns.map((turn, idx) => {
                const isLatest = idx === turns.length - 1;
                const isPending = turn.answerMarkdown === null;
                const isCollapsed = Boolean(turn.collapsed) && !isPending;

                return (
                  <div
                    key={turn.id}
                    ref={isLatest ? latestTurnRef : undefined}
                    data-qa-turn-index={idx + 1}
                    className={`rounded-lg border transition-colors ${
                      isLatest
                        ? 'border-sky-500/40 bg-[#0E1420]'
                        : 'border-[#1E293B] bg-[#0C111A]'
                    }`}
                  >
                    {/* Question Header Row (Click to Collapse/Expand) */}
                    <div className="flex items-start justify-between gap-2 px-3 py-2.5 bg-[#111826] rounded-t-lg border-b border-[#1A2434]">
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        onClick={() => {
                          if (!isPending) handleToggleTurnCollapsed(turn.id);
                        }}
                        className="touch-inline flex items-start gap-2 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <span className="shrink-0 mt-0.5 rounded bg-sky-500/20 border border-sky-400/40 px-1.5 py-0.2 font-mono text-xs font-bold text-sky-300">
                          Q{idx + 1}
                        </span>
                        <span className="text-sm font-semibold text-[#F8FAFC] leading-snug">
                          {turn.question}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {turn.answerMarkdown && !turn.isError && (
                          <button
                            type="button"
                            title="Copy question and answer"
                            aria-label={`Copy answer ${idx + 1}`}
                            onClick={() => void handleCopySingleTurn(turn)}
                            className="touch-inline inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1A2434] cursor-pointer"
                          >
                            {copiedTurnId === turn.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-300">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span className="hidden sm:inline">Copy</span>
                              </>
                            )}
                          </button>
                        )}
                        {turn.isError && (
                          <button
                            type="button"
                            disabled={isAsking}
                            onClick={() => handleRetryTurn(turn)}
                            className="touch-inline inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/15 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Retry</span>
                          </button>
                        )}
                        {!isPending && (
                          <button
                            type="button"
                            aria-label={isCollapsed ? `Expand answer ${idx + 1}` : `Collapse answer ${idx + 1}`}
                            onClick={() => handleToggleTurnCollapsed(turn.id)}
                            className="touch-inline p-1 rounded text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1A2434] cursor-pointer"
                          >
                            {isCollapsed ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronUp className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Answer Body */}
                    {!isCollapsed && (
                      <div className="px-3.5 py-3 space-y-2">
                        {isPending ? (
                          <div className="flex items-center gap-2 text-xs sm:text-sm text-sky-300 py-1">
                            <Loader2 className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
                            <span>
                              Analyzing session telemetry &amp; force-balance sensitivity&hellip;
                            </span>
                          </div>
                        ) : (
                          <>
                            <FormattedMarkdownBlock markdown={turn.answerMarkdown || ''} />
                            {turn.badge && (
                              <div className="pt-1 flex items-center justify-end">
                                <span className="text-xs font-mono text-[#64748B]">
                                  {turn.badge}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Embedded Bottom Composer */}
          {renderComposerBar(true)}
        </div>
      )}
    </section>
  );
};
