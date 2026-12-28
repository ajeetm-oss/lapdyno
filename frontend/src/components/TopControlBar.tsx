import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudSun,
  Download,
  FileSpreadsheet,
  Loader2,
  Mail,
  Pencil,
  RefreshCw,
  RotateCcw,
  Scale,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wind,
  X,
} from 'lucide-react';
import {
  computeAllCorrectionFactors,
  downloadDyno50RpmCsv,
  downloadDynojetWinpepCsv,
} from '../exportDynoCsv';
import { useAppPreferences } from '../preferencesContext';
import type {
  AnalysisResponse,
  ChassisProfile,
  CircuitWeatherRecognition,
  CorrectionDisplayMode,
  LapWindowMode,
  SamplePresetInfo,
  SolveParams,
  TireCompound,
} from '../types';
import {
  getTireCompoundOption,
  TIRE_COMPOUND_OPTIONS,
} from '../types';
import {
  canStillBecomeValidUserWeight,
  cToF,
  formatSpeedFromMph,
  formatTempFromF,
  formatVehicleDisplayName,
  formatWeight,
  formatWeightNumber,
  fToC,
  hpaToInhg,
  inhgToHpa,
  parseUserWeightToLbs,
  SCALE_WEIGHT_MAX_KG,
  SCALE_WEIGHT_MIN_KG,
  weightUnitLabel,
} from '../unitSystem';
import { degreesToCompassCardinal } from '../weatherCircuitEngine';
import { SessionDateControl } from './SessionDateControl';

interface TopControlBarProps {
  analysis: AnalysisResponse;
  chassisList: ChassisProfile[];
  presets: SamplePresetInfo[];
  params: SolveParams;
  aeroConfirmed: boolean;
  tireConfirmed: boolean;
  weightConfirmed: boolean;
  uploadedFilename: string | null;
  detectedPlatform: string | null;
  solveTimeMs: number | null;
  canReset: boolean;
  isLoading: boolean;
  isExportingPdf: boolean;
  showFrontierPanel: boolean;
  aiModeOpen: boolean;
  onToggleAiMode: () => void;
  teamTorqueMode: boolean;
  weatherRecognition: CircuitWeatherRecognition | null;
  isRecognizingWeather: boolean;
  sessionDateOverride?: string;
  onChangeSessionDate?: (dateIso: string) => void;
  onReapplyTracksideWeather: () => void;
  onSecretIconTrigger: () => void;
  onToggleFrontierPanel: () => void;
  onOpenPhotoPriorTab: () => void;
  onClearVisionOverride: () => void;
  onSelectPreset: (presetId: string) => void;
  onSelectChassisById: (chassisId: string) => void;
  onSelectTireCompound: (compound: TireCompound | '') => void;
  onUpdateParams: (patch: Partial<SolveParams>, isManualWeather?: boolean) => void;
  onStepWeight: (deltaLbs: number) => void;
  onStageFile: (file: File) => void;
  onStageFiles?: (files: File[]) => void;
  onReset: () => void;
  onExportPdf: () => void;
  onEmailDynoSheet?: () => void;
  correctionMode?: CorrectionDisplayMode;
  savedCarsCount?: number;
  carTag?: string | null;
}

export const TopControlBar: React.FC<TopControlBarProps> = ({
  analysis,
  chassisList,
  presets,
  params,
  aeroConfirmed,
  tireConfirmed,
  weightConfirmed,
  uploadedFilename,
  detectedPlatform,
  solveTimeMs,
  canReset,
  isLoading,
  isExportingPdf,
  showFrontierPanel,
  aiModeOpen,
  onToggleAiMode,
  teamTorqueMode,
  weatherRecognition,
  isRecognizingWeather,
  sessionDateOverride = '',
  onChangeSessionDate,
  onReapplyTracksideWeather,
  onSecretIconTrigger,
  onToggleFrontierPanel,
  onOpenPhotoPriorTab,
  onClearVisionOverride,
  onSelectPreset,
  onSelectChassisById,
  onSelectTireCompound,
  onUpdateParams,
  onStepWeight,
  onStageFile,
  onStageFiles,
  onReset,
  onExportPdf,
  onEmailDynoSheet,
  correctionMode = 'sae_j1349',
  savedCarsCount = 0,
  carTag = null,
}) => {
  const { unitSystem, workspaceMode } = useAppPreferences();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const secretTapTimestampsRef = useRef<number[]>([]);
  const [showSetupDrawer, setShowSetupDrawer] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);

  const [weightDraft, setWeightDraft] = useState<string | null>(null);
  const weightDraftRef = useRef<string | null>(null);
  const weightSelectOnMouseUpRef = useRef(false);
  const [weightRevertNotice, setWeightRevertNotice] = useState<string | null>(null);

  const minWeightDisplay = unitSystem === 'metric' ? SCALE_WEIGHT_MIN_KG : 1200;
  const maxWeightDisplay = unitSystem === 'metric' ? SCALE_WEIGHT_MAX_KG : 5500;
  const weightStepDeltaLbs = unitSystem === 'metric' ? 11.023 : 10; // ~5 kg or 10 lbs
  const weightStepLabel = unitSystem === 'metric' ? '5' : '10';

  const weightInputInvalid =
    weightDraft !== null &&
    weightDraft.trim() !== '' &&
    parseUserWeightToLbs(weightDraft, unitSystem) === null &&
    !canStillBecomeValidUserWeight(weightDraft, unitSystem);

  const updateWeightDraft = (next: string | null) => {
    weightDraftRef.current = next;
    setWeightDraft(next);
  };

  const commitWeightDraft = () => {
    const draft = weightDraftRef.current;
    updateWeightDraft(null);
    if (draft === null) return;
    const typed = draft.trim();
    const vLbs = parseUserWeightToLbs(typed, unitSystem);
    if (vLbs !== null) {
      setWeightRevertNotice(null);
      if (Math.abs(vLbs - params.scale_weight_lbs) > 0.05) {
        onUpdateParams({ scale_weight_lbs: vLbs });
      }
      return;
    }
    const kept = formatWeight(params.scale_weight_lbs, unitSystem);
    setWeightRevertNotice(
      typed === ''
        ? `Weight was left blank, so it stayed at ${kept}.`
        : `"${typed}" is outside ${minWeightDisplay.toLocaleString()}–${maxWeightDisplay.toLocaleString()} ${weightUnitLabel(unitSystem)}, so it stayed at ${kept}.`
    );
  };

  const handleGaugeIconClick = () => {
    const now = Date.now();
    const recent = secretTapTimestampsRef.current.filter((t) => now - t < 2800);
    recent.push(now);
    secretTapTimestampsRef.current = recent;
    if (recent.length >= 5) {
      secretTapTimestampsRef.current = [];
      onSecretIconTrigger();
    }
  };

  const handleResetClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    updateWeightDraft(null);
    setWeightRevertNotice(null);
    onReset();
  };

  const baselinePresets = presets.filter((p) => p.category === 'baseline');
  const platformPresets = presets.filter((p) => p.category === 'logger_platform');
  const integrityPresets = presets.filter((p) => p.category === 'anticheat_demo');

  const activePresetObj = presets.find((p) => p.id === params.preset_id);
  const activeFileDisplay = params.use_last_upload ? uploadedFilename : null;
  const sourceLabel =
    activeFileDisplay || activePresetObj?.filename || activePresetObj?.label || detectedPlatform || 'Session';

  const selectedTire = getTireCompoundOption(params.tire_compound ?? analysis.tire_compound);
  const failedGatesCount = analysis.anticheat_gates.filter((g) => g.status === 'FAIL').length;
  const passGatesCount = analysis.anticheat_gates.filter((g) => g.status === 'PASS').length;
  const totalGatesCount = analysis.anticheat_gates.length;

  const windSpeed = params.wind_speed_mph ?? 0;
  const windCardinal =
    params.wind_dir_deg != null
      ? degreesToCompassCardinal(params.wind_dir_deg)
      : weatherRecognition?.wind_cardinal || '';
  const windSummary =
    windSpeed > 0.1
      ? `Wind ${formatSpeedFromMph(windSpeed, unitSystem, 1)} ${windCardinal}`.trim()
      : 'Calm Wind';

  const detectedIsoDate =
    weatherRecognition?.session_local_ymd ??
    (weatherRecognition?.session_timestamp_utc
      ? weatherRecognition.session_timestamp_utc.slice(0, 10)
      : null);

  const hasCustomOverrides = Boolean(
    params.cda_override_m2 != null ||
      (params.channel_overrides && Object.keys(params.channel_overrides).length > 0) ||
      (weatherRecognition && !weatherRecognition.auto_applied)
  );

  const displayCarTitle = formatVehicleDisplayName(analysis.chassis.name, workspaceMode);

  return (
    <section
      id="results-session-header"
      aria-label="Active Vehicle and Session Controls"
      className="impound-panel p-4 sm:p-5 mb-3"
    >
      <input
        ref={fileInputRef}
        id="telemetry-file-input"
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : [];
          if (list.length > 0 && onStageFiles) {
            onStageFiles(list);
          } else if (list[0]) {
            onStageFile(list[0]);
          }
          e.target.value = '';
        }}
      />

      {/* Tier 1: Unified Vehicle Identity + Consolidated Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            id="back-to-my-cars-btn"
            type="button"
            disabled={!canReset || isLoading}
            onClick={handleResetClick}
            title={
              workspaceMode === 'tech_inspect'
                ? 'Start next vehicle inspection'
                : savedCarsCount > 0
                  ? 'Return to My Cars & Upload Home'
                  : 'Return to Upload Home'
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-[#CBD5E1] border border-[#2B3B52] shrink-0 cursor-pointer transition-colors disabled:opacity-45"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>
              {workspaceMode === 'tech_inspect'
                ? 'Next Car'
                : savedCarsCount > 0
                  ? `My Cars (${savedCarsCount})`
                  : 'Home'}
            </span>
          </button>

          <div
            onClick={handleGaugeIconClick}
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 select-none border ${
              failedGatesCount > 0
                ? 'bg-red-500/15 border-red-500/40 text-red-400'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
            }`}
          >
            {failedGatesCount > 0 ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#F8FAFC] leading-snug break-words">
              {displayCarTitle}
            </h1>
            {carTag && (
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300">
                {carTag}
              </span>
            )}
            <button
              id="topbar-edit-car-btn"
              type="button"
              onClick={onOpenPhotoPriorTab}
              title="Override detected car model, look up stock specs, or tweak Cd·A"
              className="touch-inline inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-sky-300 border border-[#2B3B52] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Pencil className="w-3 h-3 shrink-0" />
              <span>Edit Car</span>
            </button>
          </div>
        </div>

        {/* Deduplicated Primary Actions (4 clean controls instead of 10 scattered buttons) */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            id="topbar-upload-logs-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload additional telemetry logs or a .zip batch"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>+ Add Logs</span>
          </button>

          <button
            id="btn-weather-solver-options"
            type="button"
            aria-expanded={showSetupDrawer}
            onClick={() => setShowSetupDrawer((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
              showSetupDrawer
                ? 'bg-[#1B273A] border-amber-500/60 text-amber-300'
                : 'bg-[#131C2A] hover:bg-[#1B273A] text-[#E2E8F0] border-[#2B3B52]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Setup &amp; Weather</span>
            {hasCustomOverrides && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />}
            {showSetupDrawer ? (
              <ChevronUp className="w-4 h-4 text-[#94A3B8] shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#94A3B8] shrink-0" />
            )}
          </button>

          <button
            id="btn-ai-mode"
            type="button"
            aria-expanded={aiModeOpen}
            onClick={onToggleAiMode}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold border whitespace-nowrap transition-colors cursor-pointer ${
              aiModeOpen
                ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
                : 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border-sky-400/50'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>AI Analyst</span>
          </button>

          {/* Consolidated Share / Export Menu */}
          <div className="relative">
            <div className="inline-flex rounded-lg shadow-xs">
              <button
                id="export-pdf-btn"
                type="button"
                disabled={isExportingPdf}
                onClick={onExportPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-l-lg text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 whitespace-nowrap transition-colors disabled:opacity-45 cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{isExportingPdf ? 'Exporting...' : 'Dyno Sheet'}</span>
              </button>
              <button
                id="share-export-menu-btn"
                type="button"
                aria-label="More export and share options"
                aria-expanded={showShareMenu}
                onClick={() => setShowShareMenu((o) => !o)}
                className="inline-flex items-center px-2 py-1.5 rounded-r-lg bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border-y border-r border-amber-300 border-l border-l-[#0A0D12]/25 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>

            {showShareMenu && (
              <div
                role="menu"
                onMouseLeave={() => setShowShareMenu(false)}
                className="absolute right-0 z-30 mt-1.5 w-56 rounded-lg border border-[#384A64] bg-[#0F1520] shadow-2xl py-1 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowShareMenu(false);
                    onExportPdf();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#1A2434] flex items-center gap-2 text-[#F8FAFC] font-semibold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Preview &amp; Print PDF Sheet</span>
                </button>
                {onEmailDynoSheet && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowShareMenu(false);
                      onEmailDynoSheet();
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-[#1A2434] flex items-center gap-2 text-[#F8FAFC] cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-sky-400" />
                    <span>Email PDF Dyno Sheet</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowShareMenu(false);
                    downloadDynojetWinpepCsv(analysis, { correctionMode });
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#1A2434] flex items-center gap-2 text-[#F8FAFC] cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
                  <span>Download Dynojet CSV</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowShareMenu(false);
                    downloadDyno50RpmCsv(analysis, {
                      teamTorqueMode: false,
                      acceptedWhpLimit: 255,
                      correctionMode,
                    });
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#1A2434] flex items-center gap-2 text-[#F8FAFC] cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Download Full 50-RPM CSV</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tier 2: Compact Metadata Strip */}
      <div className="mt-2.5 pt-2.5 border-t border-[#1B2536] flex flex-wrap items-center justify-between gap-2 text-xs text-[#CBD5E1]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {failedGatesCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/50 text-red-200">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              {failedGatesCount} Integrity Flag{failedGatesCount > 1 ? 's' : ''}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {passGatesCount}/{totalGatesCount} Checks Clear
            </span>
          )}

          {isRecognizingWeather ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/35 text-sky-300">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              Updating Weather&hellip;
            </span>
          ) : weatherRecognition ? (
            <span
              className={`inline-flex items-center gap-1 font-medium px-2 py-0.5 rounded-full border ${
                weatherRecognition.auto_applied
                  ? 'bg-sky-500/10 border-sky-500/30 text-sky-300'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
              }`}
            >
              <CloudSun className="w-3.5 h-3.5 shrink-0" />
              {weatherRecognition.auto_applied ? 'Auto Track Weather' : 'Custom Weather'}
            </span>
          ) : null}

          <span className="font-mono text-sky-300 break-words">{sourceLabel}</span>
          <span className="text-[#8E9EB3]" aria-hidden="true">&bull;</span>
          <span>{analysis.track_name}</span>
          <span className="text-[#8E9EB3]" aria-hidden="true">&bull;</span>
          <strong className="font-semibold text-[#F8FAFC]">
            {formatWeight(params.scale_weight_lbs, unitSystem)} w/ Driver
          </strong>
          {selectedTire && (
            <>
              <span className="text-[#8E9EB3]" aria-hidden="true">&bull;</span>
              <span>{selectedTire.shortLabel}</span>
            </>
          )}
          <span className="text-[#8E9EB3]" aria-hidden="true">&bull;</span>
          <span>
            {formatTempFromF(params.ambient_temp_f, unitSystem, 0)}, {windSummary}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8]">
          {weatherRecognition && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{weatherRecognition.session_time_label}</span>
            </span>
          )}
          {solveTimeMs !== null && (
            <span className="font-mono text-[#8E9EB3]">
              ({solveTimeMs >= 1000 ? `${(solveTimeMs / 1000).toFixed(2)}s` : `${Math.max(1, Math.round(solveTimeMs))} ms`})
            </span>
          )}
        </div>
      </div>

      {/* Inline Session Date Bar when Telemetry Omits Calendar Date */}
      {weatherRecognition?.telemetry_omits_date && onChangeSessionDate && (
        <div
          id="results-session-date-row"
          className="mt-4 pt-3.5 border-t border-[#1F2937] flex flex-wrap items-center justify-between gap-2.5 text-xs"
        >
          <div className="flex items-center gap-2 text-amber-200/95">
            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              File logs GPS clock{' '}
              <code className="font-mono text-sky-300">
                {weatherRecognition.gps_clock_utc || 'UTC'}
              </code>{' '}
              without a calendar date. Set or update session date for exact historical METAR &amp; wind:
            </span>
          </div>
          <SessionDateControl
            idPrefix="topbar-session-date"
            compact
            value={sessionDateOverride}
            isUpdating={isRecognizingWeather}
            onApply={onChangeSessionDate}
          />
        </div>
      )}

      {/* Collapsible Unified Setup & Weather Drawer */}
      {showSetupDrawer && (() => {
        const liveCfs = computeAllCorrectionFactors(
          params.ambient_temp_f,
          params.baro_inhg,
          params.humidity_pct
        );
        return (
          <div
            id="results-setup-drawer"
            className="mt-4 pt-4 border-t border-[#1F2937] space-y-4"
          >
            {/* 1. Vehicle Setup Cards (Aero, Tire, Weight) */}
            <div className="p-3.5 rounded-lg bg-[#0C1017] border border-[#1F2937] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#E2E8F0]">
                  Vehicle Setup
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    id="btn-frontier-ai"
                    type="button"
                    onClick={onToggleFrontierPanel}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                      showFrontierPanel
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#131C2A] hover:bg-[#1B273A] border-[#2B3B52] text-sky-300'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5 text-sky-400" />
                    Car Photo &amp; Custom Columns
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] border border-[#2B3B52] text-[#E2E8F0] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    Upload / Add Telemetry File(s)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Aero Reference */}
                <div className="p-3 rounded-md bg-[#101620] border border-[#1E2A3C] space-y-1.5">
                  <div className="flex items-center justify-between gap-1.5">
                    <label htmlFor="chassis-selector" className="text-xs font-semibold text-[#E2E8F0]">
                      Aero Reference (<code className="font-mono text-sky-300">Cd&middot;A</code>)
                    </label>
                    {params.cda_override_m2 != null && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/45 text-[10px] font-mono text-emerald-300">
                        <button
                          type="button"
                          onClick={onOpenPhotoPriorTab}
                          className="hover:underline cursor-pointer"
                        >
                          {(params.vision_override_label || '').includes('Stock Spec')
                            ? 'Stock Spec'
                            : 'Photo'}{' '}
                          {params.cda_override_m2.toFixed(2)}m²
                        </button>
                        <button
                          type="button"
                          onClick={onClearVisionOverride}
                          title="Revert to standard vehicle reference Cd·A"
                          className="text-emerald-200 hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                  <select
                    id="chassis-selector"
                    value={aeroConfirmed ? params.chassis_id : ''}
                    onChange={(e) => onSelectChassisById(e.target.value)}
                    className="impound-input px-2.5 py-1.5 text-xs font-medium w-full"
                  >
                    <option value="">— Select Aero Reference —</option>
                    {chassisList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (
                        {aeroConfirmed && c.id === params.chassis_id && params.cda_override_m2 != null
                          ? `${
                              (params.vision_override_label || '').includes('Stock Spec')
                                ? 'Stock Spec'
                                : 'Photo'
                            } Cd·A ${params.cda_override_m2.toFixed(3)} m²`
                          : `Cd·A ${c.cda_ref_m2.toFixed(2)} m²`}
                        )
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tire Compound */}
                <div className="p-3 rounded-md bg-[#101620] border border-[#1E2A3C] space-y-1.5">
                  <label
                    htmlFor="tire-compound-select"
                    className="text-xs font-semibold text-[#E2E8F0] block"
                  >
                    Tire Compound (<code className="font-mono text-amber-300">Crr</code>)
                  </label>
                  <select
                    id="tire-compound-select"
                    value={tireConfirmed && params.tire_compound ? params.tire_compound : ''}
                    onChange={(e) => onSelectTireCompound(e.target.value as TireCompound | '')}
                    className="impound-input px-2.5 py-1.5 text-xs font-medium w-full"
                  >
                    <option value="">— Select Tire Compound —</option>
                    {TIRE_COMPOUND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Weight w/ Driver */}
                <div className="p-3 rounded-md bg-[#101620] border border-[#1E2A3C] space-y-1.5">
                  <label
                    htmlFor="weight-input"
                    className="text-xs font-semibold text-[#E2E8F0] flex items-center gap-1"
                  >
                    <Scale className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Weight w/ Driver ({weightUnitLabel(unitSystem)})</span>
                  </label>
                  <div className="flex items-center">
                    <button
                      id="weight-step-down-btn"
                      type="button"
                      disabled={!weightConfirmed}
                      aria-label={`Decrease weight by ${weightStepLabel} ${weightUnitLabel(unitSystem)}`}
                      onClick={() => {
                        setWeightRevertNotice(null);
                        onStepWeight(-weightStepDeltaLbs);
                      }}
                      className="px-3 py-1.5 bg-[#171E2B] hover:bg-[#222C3F] border border-[#2C3A4E] rounded-l text-xs font-mono whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      &minus;{weightStepLabel}
                    </button>
                    <input
                      id="weight-input"
                      type="number"
                      step={1}
                      min={minWeightDisplay}
                      max={maxWeightDisplay}
                      inputMode="numeric"
                      placeholder={`Enter ${weightUnitLabel(unitSystem)}`}
                      aria-invalid={weightInputInvalid}
                      value={weightDraft ?? formatWeightNumber(params.scale_weight_lbs, unitSystem, 0)}
                      onFocus={(e) => {
                        setWeightRevertNotice(null);
                        if (e.currentTarget.value) {
                          e.currentTarget.select();
                          weightSelectOnMouseUpRef.current = true;
                        }
                      }}
                      onMouseUp={(e) => {
                        if (weightSelectOnMouseUpRef.current) {
                          weightSelectOnMouseUpRef.current = false;
                          e.preventDefault();
                        }
                      }}
                      onChange={(e) => {
                        setWeightRevertNotice(null);
                        updateWeightDraft(e.target.value);
                      }}
                      onBlur={() => {
                        weightSelectOnMouseUpRef.current = false;
                        commitWeightDraft();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.currentTarget.blur();
                        } else if (e.key === 'Escape') {
                          updateWeightDraft(null);
                          setWeightRevertNotice(null);
                          e.currentTarget.blur();
                        }
                      }}
                      className={`impound-input rounded-none border-x-0 text-center font-mono text-xs font-semibold py-1.5 w-full min-w-0 ${
                        weightInputInvalid ? 'border-red-500! bg-red-950/40! text-red-200!' : ''
                      }`}
                    />
                    <button
                      id="weight-step-up-btn"
                      type="button"
                      disabled={!weightConfirmed}
                      aria-label={`Increase weight by ${weightStepLabel} ${weightUnitLabel(unitSystem)}`}
                      onClick={() => {
                        setWeightRevertNotice(null);
                        onStepWeight(weightStepDeltaLbs);
                      }}
                      className="px-3 py-1.5 bg-[#171E2B] hover:bg-[#222C3F] border border-[#2C3A4E] rounded-r text-xs font-mono whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      +{weightStepLabel}
                    </button>
                  </div>
                  {weightInputInvalid ? (
                    <p id="weight-input-error" role="alert" className="text-xs leading-snug text-red-300">
                      Enter {minWeightDisplay.toLocaleString()}–{maxWeightDisplay.toLocaleString()} {weightUnitLabel(unitSystem)}.
                    </p>
                  ) : weightRevertNotice ? (
                    <p id="weight-input-reverted" role="status" className="text-xs leading-snug text-amber-300">
                      {weightRevertNotice}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* 2. Weather, Session Date & Solver Settings */}
            <div className="p-3.5 rounded-lg bg-[#0C1017] border border-[#1F2937] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#E2E8F0]">
                    Atmosphere, Wind &amp; Solver Settings
                  </span>
                  <span className="text-[11px] font-mono text-[#94A3B8]">
                    SAE <strong className="text-amber-300">{liveCfs.saeCf.toFixed(4)}</strong> &bull; STD{' '}
                    <strong className="text-violet-300">{liveCfs.stdCf.toFixed(4)}</strong> &bull; DIN{' '}
                    <strong className="text-teal-300">{liveCfs.dinCf.toFixed(4)}</strong> &bull; &rho;{' '}
                    <strong className="text-sky-300">{liveCfs.rhoAir.toFixed(3)} kg/m&sup3;</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {weatherRecognition && !weatherRecognition.auto_applied && (
                    <button
                      type="button"
                      onClick={onReapplyTracksideWeather}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-xs font-semibold text-sky-200 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Re-Apply Auto Weather
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const activeChassis = aeroConfirmed
                        ? chassisList.find((c) => c.id === params.chassis_id)
                        : undefined;
                      onUpdateParams(
                        {
                          ambient_temp_f: 77.0,
                          baro_inhg: 29.53,
                          humidity_pct: 31.0,
                          wind_speed_mph: 0,
                          wind_dir_deg: null,
                          lap_window_mode: 'all',
                          lap_range_start: null,
                          lap_range_end: null,
                          bound_cda_prior: true,
                          use_dynamic_fuel_mass: true,
                          cda_bound_pct: activeChassis?.default_cda_bound_pct ?? 0.14,
                        },
                        true
                      );
                    }}
                    className="px-2.5 py-1 rounded text-xs font-medium bg-[#171E2B] hover:bg-[#222C3F] border border-[#2C3A4E] text-[#CBD5E1] cursor-pointer"
                  >
                    Reset SAE Std Day
                  </button>
                  <button
                    type="button"
                    onClick={handleResetClick}
                    className="px-2.5 py-1 rounded text-xs font-medium bg-[#171E2B] hover:bg-[#222C3F] border border-[#2C3A4E] text-[#CBD5E1] cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 inline mr-1 text-sky-400" />
                    Clear Session
                  </button>
                </div>
              </div>

              {/* Session Calendar Date */}
              {onChangeSessionDate && (
                <div className="p-2.5 rounded bg-[#101620] border border-[#1E2A3C] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[#CBD5E1]">
                    <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span title="Used to retrieve historical airport weather station (METAR) temperature, barometer, and wind">
                      Session Calendar Date (for automatic trackside weather &amp; wind):
                    </span>
                  </div>
                  <SessionDateControl
                    idPrefix="drawer-session-date"
                    compact
                    hideClear={Boolean(weatherRecognition?.telemetry_omits_date)}
                    value={sessionDateOverride}
                    fallbackIsoDate={detectedIsoDate}
                    isUpdating={isRecognizingWeather}
                    onApply={onChangeSessionDate}
                  />
                </div>
              )}

              {/* Weather & Wind Inputs */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end">
                <div>
                  <label htmlFor="temp-input" className="text-xs text-[#94A3B8] flex items-center gap-1 mb-1">
                    <CloudSun className="w-3.5 h-3.5 text-amber-400" />
                    Ambient Temp ({unitSystem === 'metric' ? '°C' : '°F'})
                  </label>
                  <input
                    id="temp-input"
                    type="number"
                    step={1}
                    value={
                      unitSystem === 'metric'
                        ? Number(fToC(params.ambient_temp_f).toFixed(1))
                        : Number(params.ambient_temp_f.toFixed(1))
                    }
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        onUpdateParams(
                          { ambient_temp_f: unitSystem === 'metric' ? cToF(v) : v },
                          true
                        );
                      }
                    }}
                    className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                  />
                </div>

                <div>
                  <label htmlFor="baro-input" className="text-xs text-[#94A3B8] block mb-1">
                    Station Baro ({unitSystem === 'metric' ? 'hPa' : 'inHg'})
                  </label>
                  <input
                    id="baro-input"
                    type="number"
                    step={unitSystem === 'metric' ? 1 : 0.05}
                    value={
                      unitSystem === 'metric'
                        ? Number(inhgToHpa(params.baro_inhg).toFixed(1))
                        : Number(params.baro_inhg.toFixed(2))
                    }
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        onUpdateParams(
                          { baro_inhg: unitSystem === 'metric' ? hpaToInhg(v) : v },
                          true
                        );
                      }
                    }}
                    className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                  />
                </div>

                <div>
                  <label htmlFor="humidity-input" className="text-xs text-[#94A3B8] block mb-1">
                    Rel. Humidity (%)
                  </label>
                  <input
                    id="humidity-input"
                    type="number"
                    step={5}
                    min={0}
                    max={100}
                    value={params.humidity_pct}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) onUpdateParams({ humidity_pct: v }, true);
                    }}
                    className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                  />
                </div>

                <div>
                  <label htmlFor="wind-speed-input" className="text-xs text-[#94A3B8] flex items-center gap-1 mb-1">
                    <Wind className="w-3.5 h-3.5 text-sky-400" />
                    Wind Speed (mph)
                  </label>
                  <input
                    id="wind-speed-input"
                    type="number"
                    step={0.5}
                    min={0}
                    max={65}
                    value={params.wind_speed_mph ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v) && v >= 0) {
                        onUpdateParams(
                          {
                            wind_speed_mph: v,
                            wind_dir_deg:
                              v > 0 && params.wind_dir_deg == null ? 270 : params.wind_dir_deg,
                          },
                          true
                        );
                      }
                    }}
                    className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wind-dir-input"
                    className="text-xs text-[#94A3B8] flex items-center justify-between mb-1"
                  >
                    <span>Wind From (°)</span>
                    {params.wind_dir_deg != null && (
                      <span className="font-mono text-sky-300">
                        {degreesToCompassCardinal(params.wind_dir_deg)}
                      </span>
                    )}
                  </label>
                  <input
                    id="wind-dir-input"
                    type="number"
                    step={5}
                    min={0}
                    max={359}
                    value={params.wind_dir_deg ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        onUpdateParams({ wind_dir_deg: ((v % 360) + 360) % 360 }, true);
                      }
                    }}
                    className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                  />
                </div>
              </div>

              {/* Solver Options + Sample Switcher */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end pt-1">
                <div className="lg:col-span-4">
                  <label htmlFor="lap-window-select" className="text-xs text-[#94A3B8] block mb-1">
                    Session Lap Window
                  </label>
                  <select
                    id="lap-window-select"
                    value={params.lap_window_mode || 'all'}
                    onChange={(e) =>
                      onUpdateParams({ lap_window_mode: e.target.value as LapWindowMode })
                    }
                    className="impound-input px-2.5 py-1.5 text-xs font-medium w-full"
                  >
                    <option value="all">All Flying Laps (Full Session Mean)</option>
                    <option value="last_5_scale">Last 5 Flying Laps (Scale Weight)</option>
                    <option value="first_5">First 5 Flying Laps (Cool Air)</option>
                    <option value="custom">Custom Lap Range...</option>
                  </select>
                </div>

                {params.lap_window_mode === 'custom' && (
                  <>
                    <div className="lg:col-span-2">
                      <label htmlFor="lap-start-input" className="text-xs text-[#94A3B8] block mb-1">
                        Start Lap #
                      </label>
                      <input
                        id="lap-start-input"
                        type="number"
                        min={1}
                        max={99}
                        value={params.lap_range_start ?? 1}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          if (!Number.isNaN(v) && v >= 1) {
                            onUpdateParams({ lap_range_start: v });
                          }
                        }}
                        className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                      />
                    </div>
                    <div className="lg:col-span-2">
                      <label htmlFor="lap-end-input" className="text-xs text-[#94A3B8] block mb-1">
                        End Lap #
                      </label>
                      <input
                        id="lap-end-input"
                        type="number"
                        min={1}
                        max={99}
                        value={params.lap_range_end ?? 10}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          if (!Number.isNaN(v) && v >= 1) {
                            onUpdateParams({ lap_range_end: v });
                          }
                        }}
                        className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                      />
                    </div>
                  </>
                )}

                <label
                  title="Keeps fitted aerodynamic drag within the vehicle's realistic Cd·A range so gusts or gear-map skew cannot distort WHP"
                  className="lg:col-span-3 flex items-center gap-2 bg-[#101620] border border-[#263549] rounded-md px-3 py-1.5 cursor-pointer select-none"
                >
                  <input
                    id="toggle-bound-cda"
                    type="checkbox"
                    checked={params.bound_cda_prior}
                    onChange={(e) => onUpdateParams({ bound_cda_prior: e.target.checked })}
                    className="accent-amber-500"
                  />
                  <span className="text-xs text-[#E2E8F0]">
                    Lock Drag (&plusmn;{Math.round((params.cda_bound_pct ?? 0.14) * 100)}%)
                  </span>
                </label>

                <div
                  title="Fuel level mass compensation is always active whenever telemetry logs fuel level"
                  className="lg:col-span-3 flex items-center gap-2 bg-emerald-950/20 border border-emerald-500/35 rounded-md px-3 py-1.5 select-none"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-xs text-emerald-200 truncate">Fuel Level Auto-Comp</span>
                </div>

                {presets.length > 0 && (
                  <div className="lg:col-span-2">
                    <label
                      htmlFor="preset-selector"
                      className="text-xs text-[#94A3B8] mb-1 flex items-center gap-1"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-sky-400" />
                      Sample Log
                    </label>
                    <select
                      id="preset-selector"
                      value={activeFileDisplay ? '__uploaded__' : params.preset_id || ''}
                      onChange={(e) => {
                        if (e.target.value && e.target.value !== '__uploaded__') {
                          onSelectPreset(e.target.value);
                        }
                      }}
                      className="impound-input px-2 py-1.5 text-xs font-medium w-full"
                    >
                      {activeFileDisplay && (
                        <option value="__uploaded__">Uploaded: {activeFileDisplay}</option>
                      )}
                      <optgroup label="Race Session Reference">
                        {baselinePresets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Data Logger Platforms">
                        {platformPresets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </optgroup>
                      {(teamTorqueMode ||
                        integrityPresets.some((p) => p.id === params.preset_id)) && (
                        <optgroup label="Signal Anomaly Demos">
                          {integrityPresets.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </section>
  );
};
