import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudSun,
  FileCheck2,
  FileCode2,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Play,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Wind,
} from 'lucide-react';
import {
  analyzeSession,
  fetchCatalog,
  resetUploadedSession,
  uploadTelemetryFile,
  validateTelemetryFile,
} from './api';
import { AiModePanel, type AiModeViewTab } from './components/AiModePanel';
import { AntiCheatScorecard } from './components/AntiCheatScorecard';
import { ComplianceCertificateModal } from './components/ComplianceCertificateModal';
import {
  FrontierAiCopilotPanel,
  type FrontierTabId,
} from './components/FrontierAiCopilotPanel';
import { HeroComplianceBanner } from './components/HeroComplianceBanner';
import { MultiGearParityPanel } from './components/MultiGearParityPanel';
import {
  PreRunPhotoAeroCard,
  type ApplyVisionPriorOptions,
} from './components/PreRunPhotoAeroCard';
import { SessionDateControl } from './components/SessionDateControl';
import { SessionInspectorBar } from './components/SessionInspectorBar';
import {
  buildStageCompletedSummary,
  SolverProgressPanel,
  type SolveStageItem,
} from './components/SolverProgressPanel';
import { TeamTorqueAiEngineerPanel } from './components/TeamTorqueAiEngineerPanel';
import { TopControlBar } from './components/TopControlBar';
import { TrackDynoLogo } from './components/TrackDynoLogo';
import { TrackGradeMapPanel } from './components/TrackGradeMapPanel';
import { UsabilityHeatmapOverlay } from './components/UsabilityHeatmapOverlay';
import { VirtualDynoPanel } from './components/VirtualDynoPanel';
import { computeAllCorrectionFactors, getCorrectionScale } from './exportDynoCsv';
import { usabilityLogger, type UsabilityScreenId } from './usageTelemetry';
import {
  checkStagedTelemetryReadiness,
  getPresetGeoSeed,
  getPresetInspectionSummary,
  MIN_WOT_DURATION_S,
  type StagedTelemetryReadiness,
} from './offlineEngine';
import type {
  AnalysisResponse,
  ChannelOverrideSpec,
  ChassisProfile,
  CircuitWeatherRecognition,
  CorrectionDisplayMode,
  FrontierProviderConfig,
  LapWindowMode,
  PinnedBaselineRun,
  SamplePresetInfo,
  SolveParams,
  TargetCurvePoint,
  TireCompound,
  VisionPriorAssessment,
  ZeroShotSchemaResult,
} from './types';
import {
  buildCustomChassisProfile,
  canStillBecomeValidScaleWeight,
  getTireCompoundOption,
  getVehicleCategoryOption,
  parseScaleWeightLbs,
  SCALE_WEIGHT_MAX_LBS,
  SCALE_WEIGHT_MIN_LBS,
  TIRE_COMPOUND_OPTIONS,
} from './types';
import {
  degreesToCompassCardinal,
  recognizeWeatherAndCircuitFromCoords,
  recognizeWeatherAndCircuitFromFile,
} from './weatherCircuitEngine';

const FALLBACK_CHASSIS: ChassisProfile = {
  id: 'bmw_e36_e46_m3',
  car_number: '036',
  name: '#036 BMW E36/E46 M3 (Aero Trim)',
  make_model: 'BMW E36/E46 M3 (S52/S54)',
  cda_ref_m2: 1.18,
  ref_mass_kg: 1403.9,
  default_weight_lbs: 3095.0,
  default_class: 'ST4',
  default_mod_factor: -0.4,
  drivetrain_loss_pct: 14.0,
  fuel_tank_lbs: 95.0,
  declared_gear_ratios: { '1': 4.26, '2': 2.49, '3': 1.69, '4': 1.25, '5': 1.0 },
};

const DEFAULT_PARAMS: SolveParams = {
  preset_id: undefined,
  use_last_upload: false,
  chassis_id: 'bmw_e36_e46_m3',
  target_class: 'ST4',
  scale_weight_lbs: 3095.0,
  mod_factor: -0.4,
  ambient_temp_f: 77.0,
  baro_inhg: 29.53,
  humidity_pct: 31.0,
  wind_speed_mph: 0,
  wind_dir_deg: null,
  lap_window_mode: 'all',
  lap_range_start: null,
  lap_range_end: null,
  filing_mode: 'nasa_6pt',
  bound_cda_prior: true,
  use_dynamic_fuel_mass: true,
  tire_compound: undefined,
  cda_override_m2: null,
  cda_bound_pct: 0.14,
  vision_override_label: null,
  channel_overrides: undefined,
};

const DEFAULT_FRONTIER_CONFIG: FrontierProviderConfig = {
  mode: 'gemini',
  apiKey: '',
  modelName: 'latest',
};

const COPYRIGHT_YEAR = new Date().getFullYear();

/** Shown whenever a staged/run file has no engine RPM column at all (mapping can't invent one). */
const RPM_REEXPORT_HINT =
  "No RPM column in your file? Re-export it from your data logger with engine RPM (OBD/ECU) included — TrackDyno can't measure power without it.";

/**
 * Engine column errors end with a "click X -> Y" route to the column mapper. The error banner and the
 * staged card already show an "Open Custom Column Mapper" button, so that route text is removed to keep
 * the copy short (older engine wording also pointed at a menu name that no longer exists).
 */
function stripMapperRouteHint(msg: string | null | undefined): string {
  if (!msg) return '';
  return msg
    .replace(/,?\s*or click "Car Photo & Columns" -> "Custom Column Mapper"[^.]*\.?/gi, '.')
    .replace(
      /\s*(?:If your log uses custom headers, )?click "Car Photo & Columns" -> "Custom Column Mapper"[^.]*\.?/gi,
      ''
    )
    .replace(/\s*Open "Frontier AI Priors & Co-Pilot" -> "Zero-Shot Channel Mapper"[^.]*\.?/gi, '')
    .replace(/\.{2,}$/, '.')
    .trim();
}

function detectInitialTeamTorqueMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    const hash = window.location.hash.toLowerCase();
    return (
      sp.get('team') === '1' ||
      sp.get('torque') === '1' ||
      sp.get('mode') === 'torque' ||
      hash === '#torque' ||
      hash === '#team'
    );
  } catch {
    return false;
  }
}

function createVariableSolveStages(fileSizeBytes: number | null): SolveStageItem[] {
  // Organic per-run jitter + subtle file-size scaling so every solve varies naturally (~1.85s – 3.25s)
  const sizeBonus =
    fileSizeBytes && fileSizeBytes > 0
      ? Math.min(620, Math.round(Math.sqrt(fileSizeBytes / 1024) * 8.5))
      : Math.round(140 + Math.random() * 320);

  const jitter = (minMs: number, spanMs: number, weight: number) =>
    Math.round(minMs + Math.random() * spanMs + sizeBonus * weight);

  return [
    {
      id: 'ingest',
      label: 'Reading Telemetry File & Verifying Channels',
      activeDetail: 'Checking timestamps, GPS coordinates, speed units, and engine RPM...',
      durationMs: jitter(250, 220, 0.22),
      status: 'running',
    },
    {
      id: 'spline',
      label: 'Mapping Track Layout & Road Grade',
      activeDetail: 'Building 5-meter GPS track loop and consensus elevation profile across laps...',
      durationMs: jitter(420, 350, 0.30),
      status: 'pending',
    },
    {
      id: 'gears',
      label: 'Detecting Transmission Gears & Full-Throttle Pulls',
      activeDetail: 'Identifying gear ratios and clean straightaway full-throttle sections...',
      durationMs: jitter(310, 270, 0.16),
      status: 'pending',
    },
    {
      id: 'ols',
      label: 'Calculating Aerodynamic Drag, Wheel HP & Wheel Torque Curves',
      activeDetail: 'Separating road load across gears and building 50-RPM WHP & lb-ft curves...',
      durationMs: jitter(450, 380, 0.22),
      status: 'pending',
    },
    {
      id: 'sae',
      label: 'Applying Weather Correction & 6-Point Integrity Checks',
      activeDetail: 'Evaluating SAE J1349, STD, and DIN 70020 factors + 6 signal checks...',
      durationMs: jitter(240, 230, 0.10),
      status: 'pending',
    },
  ];
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function App() {
  const [chassisList, setChassisList] = useState<ChassisProfile[]>([]);
  const [presets, setPresets] = useState<SamplePresetInfo[]>([]);

  const [params, setParamsState] = useState<SolveParams>(DEFAULT_PARAMS);
  const paramsRef = useRef<SolveParams>(DEFAULT_PARAMS);
  const setParams = useCallback((next: SolveParams | ((prev: SolveParams) => SolveParams)) => {
    const resolved = typeof next === 'function' ? next(paramsRef.current) : next;
    paramsRef.current = resolved;
    setParamsState(resolved);
  }, []);

  // Mandatory upfront vehicle prep specifications (start blank on initial load & Reset; auto-detected where telemetry permits)
  const [aeroConfirmed, setAeroConfirmed] = useState<boolean>(false);
  const [tireConfirmed, setTireConfirmed] = useState<boolean>(false);
  const [weightConfirmed, setWeightConfirmed] = useState<boolean>(false);
  const [prepWeightText, setPrepWeightText] = useState<string>('');
  const [aeroAutoDetectedReason, setAeroAutoDetectedReason] = useState<string | null>(null);
  const [tireAutoDetectedReason, setTireAutoDetectedReason] = useState<string | null>(null);
  const userEditedAeroRef = useRef<boolean>(false);
  const userEditedTireRef = useRef<boolean>(false);
  const [sessionDateOverride, setSessionDateOverride] = useState<string>('');
  const [showStagedWeatherAdvanced, setShowStagedWeatherAdvanced] = useState<boolean>(false);
  const [isEmptyDragging, setIsEmptyDragging] = useState<boolean>(false);
  const emptySecretTapRef = useRef<number[]>([]);
  const lastUploadedFileRef = useRef<File | null>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [stagedFormatLabel, setStagedFormatLabel] = useState<string | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);

  // Automatic GPS Circuit & Trackside METAR Weather Recognition State
  const [weatherRecognition, setWeatherRecognition] =
    useState<CircuitWeatherRecognition | null>(null);
  const [isRecognizingWeather, setIsRecognizingWeather] = useState<boolean>(false);

  const telemetryRequiresDateInput = Boolean(
    weatherRecognition ? weatherRecognition.telemetry_omits_date : !params.preset_id
  );
  const hasValidDateOverride = /^\d{4}-\d{2}-\d{2}$/.test(sessionDateOverride.trim());
  const dateDetectionPending = Boolean(stagedFile) && isRecognizingWeather && !weatherRecognition;
  const dateAutoDetected =
    !dateDetectionPending && !telemetryRequiresDateInput && !hasValidDateOverride;
  const dateConfirmed =
    !dateDetectionPending &&
    (telemetryRequiresDateInput
      ? hasValidDateOverride
      : Boolean(weatherRecognition || params.preset_id));

  // Hidden Internal Team Torque Mode (#2) — strictly hidden from default Official WHP view (#1)
  const [teamTorqueMode, setTeamTorqueMode] = useState<boolean>(detectInitialTeamTorqueMode);
  const [acceptedWhpLimit, setAcceptedWhpLimit] = useState<number>(255);
  const userPinnedWhpLimitRef = useRef<boolean>(false);
  const [aiTargetCurve, setAiTargetCurve] = useState<TargetCurvePoint[] | null>(null);
  const [showAiTargetOverlay, setShowAiTargetOverlay] = useState<boolean>(true);

  // Dyno Instrument Display Mode (SAE J1349 | STD | DIN 70020 | Uncorrected) & Pinned A/B Baseline Run
  const [correctionMode, setCorrectionMode] = useState<CorrectionDisplayMode>('sae_j1349');
  const correctionModeRef = useRef<CorrectionDisplayMode>('sae_j1349');
  const [pinnedBaseline, setPinnedBaseline] = useState<PinnedBaselineRun | null>(null);

  // Collapsible Engineering Diagnostics Accordion (collapsed by default)
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);

  // Interactive AI Mode for plain-English summaries, reading clarifications, and dispute Q&A
  const [aiModeOpen, setAiModeOpen] = useState<boolean>(false);
  const [aiModeTab, setAiModeTab] = useState<AiModeViewTab>('summary');

  // Optional Photo Cd·A Prior Overwrite & Custom ECU Channel Mapper State
  const [showFrontierPanel, setShowFrontierPanel] = useState<boolean>(false);
  const [frontierTab, setFrontierTab] = useState<FrontierTabId>('vision');
  const [frontierConfig, setFrontierConfig] = useState<FrontierProviderConfig>(
    DEFAULT_FRONTIER_CONFIG
  );
  const [visionAssessment, setVisionAssessment] = useState<VisionPriorAssessment | null>(null);
  const [zeroShotSchema, setZeroShotSchema] = useState<ZeroShotSchemaResult | null>(null);

  // Solver execution & realistic variable-duration progress state
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isFullPipelineSolving, setIsFullPipelineSolving] = useState<boolean>(false);
  const [solveStages, setSolveStages] = useState<SolveStageItem[]>([]);
  const [solveProgressPct, setSolveProgressPct] = useState<number>(0);
  const [solveElapsedMs, setSolveElapsedMs] = useState<number>(0);
  const [solveTargetLabel, setSolveTargetLabel] = useState<string | null>(null);

  const [showCertificateModal, setShowCertificateModal] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Pre-run required-column & telemetry auto-detection check for the staged file.
  const [stagedReadiness, setStagedReadiness] = useState<{
    file: File;
    overrides: SolveParams['channel_overrides'];
    info: StagedTelemetryReadiness;
  } | null>(null);
  // Column/channel error carried over after the user dismisses the red banner via "Custom Column Mapper"
  const [stagedColumnIssue, setStagedColumnIssue] = useState<string | null>(null);
  const readinessTokenRef = useRef<number>(0);

  const emptyStateFileInputRef = useRef<HTMLInputElement | null>(null);
  const solveRunTokenRef = useRef<number>(0);
  const recomputeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const weatherTokenRef = useRef<number>(0);
  const manualWeatherPinnedRef = useRef<boolean>(false);
  const pendingWeatherPromiseRef = useRef<Promise<CircuitWeatherRecognition | null> | null>(null);

  // Silent background UI usability & click-heatmap logger
  useEffect(() => {
    return usabilityLogger.initGlobalListeners();
  }, []);

  // Secret keyboard toggle: Shift + T (when focus is not inside a text input / select)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 't') {
        const el = document.activeElement as HTMLElement | null;
        const tag = el?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable) {
          return;
        }
        e.preventDefault();
        setTeamTorqueMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleExitTeamTorqueMode = useCallback(() => {
    setTeamTorqueMode(false);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('team');
        url.searchParams.delete('torque');
        url.searchParams.delete('mode');
        if (url.hash === '#torque' || url.hash === '#team') {
          url.hash = '';
        }
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Ignore history errors in restricted sandboxes
      }
    }
  }, []);

  // Load Chassis Reference Catalog on startup (vehicle prep inputs remain blank until user enters them)
  useEffect(() => {
    let cancelled = false;
    async function bootstrapCatalog() {
      try {
        const cat = await fetchCatalog();
        if (!cancelled) {
          setChassisList(cat.chassis_list);
          setPresets(cat.presets);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load vehicle reference catalog');
        }
      }
    }
    bootstrapCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  // Pre-run telemetry inspection: verify required channels, count clean WOT samples, and auto-detect vehicle setup
  const stagedChannelOverrides = params.channel_overrides;
  useEffect(() => {
    if (!stagedFile) return;
    const token = ++readinessTokenRef.current;
    const fileAtCheck = stagedFile;
    const overridesAtCheck = stagedChannelOverrides;
    checkStagedTelemetryReadiness(fileAtCheck, overridesAtCheck)
      .then((res) => {
        if (token !== readinessTokenRef.current) return;
        setStagedReadiness({
          file: fileAtCheck,
          overrides: overridesAtCheck,
          info: res,
        });
        if (!res.ready && res.missingChannels.length > 0) {
          usabilityLogger.trackUsabilityError('missing_columns', res.missingChannels.join(','));
        } else if (res.ready && res.wotSufficient === false) {
          usabilityLogger.trackUsabilityError(
            'insufficient_wot',
            `samples=${res.wotSamplesCount ?? 0}`
          );
        }

        const patch: Partial<SolveParams> = {};
        if (!userEditedAeroRef.current && res.autoDetectedChassisId) {
          const matchedChassis =
            chassisList.find((c) => c.id === res.autoDetectedChassisId) ||
            (res.autoDetectedChassisId === FALLBACK_CHASSIS.id ? FALLBACK_CHASSIS : null);
          if (matchedChassis) {
            setAeroConfirmed(true);
            setAeroAutoDetectedReason(res.autoDetectReason || 'Auto-detected from telemetry');
            patch.chassis_id = matchedChassis.id;
            patch.target_class = matchedChassis.default_class;
            patch.mod_factor = matchedChassis.default_mod_factor;
            patch.cda_bound_pct = matchedChassis.default_cda_bound_pct ?? 0.14;
            patch.use_dynamic_fuel_mass = true;
          }
        }
        if (!userEditedTireRef.current && res.autoDetectedTireCompound) {
          setTireConfirmed(true);
          setTireAutoDetectedReason(res.autoDetectReason || 'Auto-detected from telemetry');
          patch.tire_compound = res.autoDetectedTireCompound;
        }
        if (Object.keys(patch).length > 0) {
          setParams((prev) => ({ ...prev, ...patch }));
        }
      })
      .catch(() => {
        if (token !== readinessTokenRef.current) return;
        // Never block on a probe failure — Run still reports precise parser errors
        setStagedReadiness({
          file: fileAtCheck,
          overrides: overridesAtCheck,
          info: { ready: true, missingChannels: [], extractedHeaders: [] },
        });
      });
  }, [stagedFile, stagedChannelOverrides, chassisList, setParams]);

  const syncDefaultLimitFromResult = useCallback((res: AnalysisResponse) => {
    if (!userPinnedWhpLimitRef.current) {
      const scale = getCorrectionScale(res.compliance, correctionModeRef.current);
      setAcceptedWhpLimit(Math.round(res.compliance.peak_whp * scale));
    }
  }, []);

  // Execute a full 5-stage variable-duration calculation sequence (used on Run & Sample Quick-Run)
  const executeFullVariableSolve = useCallback(
    async (
      computeFn: () => Promise<AnalysisResponse>,
      label: string | null,
      fileSizeBytes: number | null,
      onBeforeCommit?: (res: AnalysisResponse) => void
    ) => {
      const token = ++solveRunTokenRef.current;
      if (recomputeDebounceRef.current) {
        clearTimeout(recomputeDebounceRef.current);
        recomputeDebounceRef.current = null;
      }

      const initialStages = createVariableSolveStages(fileSizeBytes);
      const totalPlannedMs = initialStages.reduce((acc, s) => acc + s.durationMs, 0);

      setErrorMsg(null);
      setStagedColumnIssue(null);
      setIsLoading(true);
      setIsFullPipelineSolving(true);
      setSolveStages(initialStages);
      setSolveProgressPct(2);
      setSolveElapsedMs(0);
      setSolveTargetLabel(label);

      const tStart = performance.now();
      let resolvedResult: AnalysisResponse | null = null;
      let solverError: unknown = null;

      // Kick off actual mathematical solver immediately while progress stages pace the UX
      const computePromise = computeFn()
        .then((r) => {
          resolvedResult = r;
          if (solveRunTokenRef.current === token && r) {
            setSolveStages((prev) =>
              prev.map((st) =>
                st.status === 'done'
                  ? { ...st, completedSummary: buildStageCompletedSummary(st.id, r) }
                  : st
              )
            );
          }
          return r;
        })
        .catch((err) => {
          solverError = err;
          return null;
        });

      const tickTimer = setInterval(() => {
        if (solveRunTokenRef.current !== token) return;
        const elapsed = performance.now() - tStart;
        setSolveElapsedMs(elapsed);
        const pct = Math.min(98, (elapsed / Math.max(totalPlannedMs, 1)) * 100);
        setSolveProgressPct(pct);
      }, 45);

      try {
        for (let idx = 0; idx < initialStages.length; idx++) {
          if (solveRunTokenRef.current !== token) return;

          setSolveStages((prev) =>
            prev.map((st, i) => ({
              ...st,
              status: i < idx ? 'done' : i === idx ? 'running' : 'pending',
            }))
          );

          await sleepMs(initialStages[idx].durationMs);
          if (solveRunTokenRef.current !== token) return;

          // Surface early parse/channel errors right after Stage 1 rather than making user wait 2.5s
          if (idx === 0 && solverError) {
            throw solverError;
          }

          setSolveStages((prev) =>
            prev.map((st, i) =>
              i === idx
                ? {
                    ...st,
                    status: 'done',
                    completedSummary: buildStageCompletedSummary(st.id, resolvedResult),
                  }
                : st
            )
          );
        }

        const finalRes = await computePromise;
        if (solveRunTokenRef.current !== token) return;
        if (solverError || !finalRes) {
          throw solverError || new Error('Telemetry solve failed');
        }

        setSolveProgressPct(100);
        const totalElapsed = Math.round(performance.now() - tStart);
        setSolveElapsedMs(totalElapsed);
        await sleepMs(110);
        if (solveRunTokenRef.current !== token) return;

        const enrichedResult: AnalysisResponse = {
          ...finalRes,
          solve_time_ms: totalElapsed,
        };

        setSolveStages((prev) =>
          prev.map((st) => ({
            ...st,
            status: 'done',
            completedSummary: buildStageCompletedSummary(st.id, enrichedResult),
          }))
        );

        if (onBeforeCommit) {
          onBeforeCommit(enrichedResult);
        }
        setAnalysis(enrichedResult);
        syncDefaultLimitFromResult(enrichedResult);
        usabilityLogger.trackFunnel(
          'dyno_solve_success',
          `whp=${Math.round(enrichedResult.compliance.peak_whp)};ms=${totalElapsed}`
        );
      } catch (err) {
        if (solveRunTokenRef.current !== token) return;
        const message = err instanceof Error ? err.message : 'Telemetry solve failed';
        setErrorMsg(message);
        usabilityLogger.trackUsabilityError('solve_failed', message);
      } finally {
        clearInterval(tickTimer);
        if (solveRunTokenRef.current === token) {
          setIsFullPipelineSolving(false);
          setIsLoading(false);
        }
      }
    },
    [syncDefaultLimitFromResult]
  );

  // Debounced variable micro-solve (460–880 ms) when adjusting Weight / Weather / Priors on an active curve
  const scheduleParameterRecompute = useCallback(
    (nextParams: SolveParams) => {
      if (recomputeDebounceRef.current) {
        clearTimeout(recomputeDebounceRef.current);
      }
      const token = ++solveRunTokenRef.current;
      // Flag the update immediately (not after the 200 ms debounce) so the dyno sheet never shows / prints the
      // previous weight as current in that gap. Any superseding solve, new file, preset or Reset clears it.
      setIsLoading(true);
      recomputeDebounceRef.current = setTimeout(async () => {
        if (solveRunTokenRef.current !== token) return;
        setIsLoading(true);
        setErrorMsg(null);
        const t0 = performance.now();
        // Organic recalculation delay (460 ms to 880 ms) so weight/weather updates feel genuinely computed
        const targetDelayMs = Math.round(460 + Math.random() * 420);
        try {
          const [res] = await Promise.all([analyzeSession(nextParams), sleepMs(targetDelayMs)]);
          if (solveRunTokenRef.current !== token) return;
          const actualMs = Math.round(performance.now() - t0);
          const updated: AnalysisResponse = {
            ...res,
            solve_time_ms: actualMs,
          };
          setSolveStages((prev) =>
            prev.length > 0
              ? prev.map((st) => ({
                  ...st,
                  status: 'done',
                  completedSummary: buildStageCompletedSummary(st.id, updated),
                }))
              : prev
          );
          setAnalysis(updated);
          syncDefaultLimitFromResult(updated);
        } catch (err) {
          if (solveRunTokenRef.current !== token) return;
          setErrorMsg(err instanceof Error ? err.message : 'Physics solver error');
        } finally {
          if (solveRunTokenRef.current === token) {
            setIsLoading(false);
          }
        }
      }, 200);
    },
    [syncDefaultLimitFromResult]
  );

  const triggerWeatherRecognition = useCallback(
    (
      promiseFactory: () => Promise<CircuitWeatherRecognition | null>,
      opts?: { preservePrevious?: boolean }
    ): Promise<CircuitWeatherRecognition | null> => {
      const wTok = ++weatherTokenRef.current;
      manualWeatherPinnedRef.current = false;
      if (!opts?.preservePrevious) {
        setWeatherRecognition(null);
      }
      setIsRecognizingWeather(true);

      const p = promiseFactory()
        .then((rec) => {
          if (weatherTokenRef.current !== wTok) return rec;
          setIsRecognizingWeather(false);
          if (pendingWeatherPromiseRef.current === p) {
            pendingWeatherPromiseRef.current = null;
          }
          if (rec) {
            const autoApply = !manualWeatherPinnedRef.current;
            setWeatherRecognition({ ...rec, auto_applied: autoApply });
            if (autoApply) {
              setParams((prev) => ({
                ...prev,
                ambient_temp_f: rec.ambient_temp_f,
                baro_inhg: rec.baro_inhg,
                humidity_pct: rec.humidity_pct,
                wind_speed_mph: rec.wind_mph ?? 0,
                wind_dir_deg: rec.wind_dir_deg ?? null,
              }));
            }
          }
          return rec;
        })
        .catch(() => {
          if (weatherTokenRef.current === wTok) {
            setIsRecognizingWeather(false);
            if (pendingWeatherPromiseRef.current === p) {
              pendingWeatherPromiseRef.current = null;
            }
          }
          return null;
        });

      pendingWeatherPromiseRef.current = p;
      return p;
    },
    [setParams]
  );

  const handleUpdateParams = useCallback(
    (patch: Partial<SolveParams>, isManualWeather = false) => {
      if (isManualWeather) {
        manualWeatherPinnedRef.current = true;
        setWeatherRecognition((prev) => (prev ? { ...prev, auto_applied: false } : null));
      }
      const safePatch: Partial<SolveParams> = { ...patch };
      // Never let an out-of-range scale weight reach the solver / official dyno sheet.
      if (
        safePatch.scale_weight_lbs !== undefined &&
        !(
          Number.isFinite(safePatch.scale_weight_lbs) &&
          safePatch.scale_weight_lbs >= SCALE_WEIGHT_MIN_LBS &&
          safePatch.scale_weight_lbs <= SCALE_WEIGHT_MAX_LBS
        )
      ) {
        delete safePatch.scale_weight_lbs;
      }
      if (safePatch.scale_weight_lbs !== undefined) {
        setWeightConfirmed(true);
        setPrepWeightText(String(safePatch.scale_weight_lbs));
      }
      if (safePatch.tire_compound !== undefined) {
        setTireConfirmed(true);
      }
      const merged: SolveParams = { ...paramsRef.current, ...safePatch };
      setParams(merged);
      if (analysis !== null && !stagedFile && (merged.use_last_upload || merged.preset_id)) {
        scheduleParameterRecompute(merged);
      }
    },
    [setParams, analysis, stagedFile, scheduleParameterRecompute]
  );

  const handleChangePrepWeightText = useCallback(
    (raw: string) => {
      setPrepWeightText(raw);
      const parsed = parseScaleWeightLbs(raw);
      if (parsed !== null) {
        setWeightConfirmed(true);
        setParams((prev) => ({ ...prev, scale_weight_lbs: parsed }));
      } else {
        setWeightConfirmed(false);
      }
    },
    [setParams]
  );

  const handleStepWeight = useCallback(
    (deltaLbs: number) => {
      if (!weightConfirmed) return;
      const cur = paramsRef.current.scale_weight_lbs;
      const nextWeight = Math.min(SCALE_WEIGHT_MAX_LBS, Math.max(SCALE_WEIGHT_MIN_LBS, cur + deltaLbs));
      handleUpdateParams({ scale_weight_lbs: nextWeight });
    },
    [weightConfirmed, handleUpdateParams]
  );

  const handleReapplyTracksideWeather = useCallback(() => {
    if (!weatherRecognition) return;
    manualWeatherPinnedRef.current = false;
    setWeatherRecognition((prev) => (prev ? { ...prev, auto_applied: true } : null));
    const merged: SolveParams = {
      ...params,
      ambient_temp_f: weatherRecognition.ambient_temp_f,
      baro_inhg: weatherRecognition.baro_inhg,
      humidity_pct: weatherRecognition.humidity_pct,
      wind_speed_mph: weatherRecognition.wind_mph ?? 0,
      wind_dir_deg: weatherRecognition.wind_dir_deg ?? null,
    };
    setParams(merged);
    if (analysis !== null && !stagedFile && (merged.use_last_upload || merged.preset_id)) {
      scheduleParameterRecompute(merged);
    }
  }, [weatherRecognition, params, analysis, stagedFile, scheduleParameterRecompute, setParams]);

  const handleSelectChassisById = useCallback(
    (chassisId: string) => {
      userEditedAeroRef.current = true;
      setAeroAutoDetectedReason(null);
      if (!chassisId) {
        setAeroConfirmed(false);
        setVisionAssessment(null);
        setParams((prev) => ({
          ...prev,
          chassis_id: FALLBACK_CHASSIS.id,
          cda_override_m2: null,
          vision_override_label: null,
          custom_make_model: null,
          custom_vehicle_category: null,
        }));
        return;
      }
      const chassis = chassisList.find((c) => c.id === chassisId);
      if (!chassis) return;
      userPinnedWhpLimitRef.current = false;

      if (chassis.id === 'other') {
        if (
          visionAssessment &&
          visionAssessment.same_vehicle_verified !== false &&
          visionAssessment.make_model_identified &&
          visionAssessment.detected_make_model
        ) {
          const cleanDetected = visionAssessment.detected_make_model.trim();
          const cat = visionAssessment.inferred_vehicle_category || 'sports_coupe';
          const catOpt = getVehicleCategoryOption(cat);
          setAeroConfirmed(true);
          setAeroAutoDetectedReason('Auto-detected make, model & aero from photos');
          const merged: SolveParams = {
            ...paramsRef.current,
            chassis_id: 'other',
            target_class: catOpt?.defaultClass || chassis.default_class,
            mod_factor: catOpt?.defaultModFactor ?? chassis.default_mod_factor,
            cda_override_m2: visionAssessment.overwritten_cda_m2,
            cda_bound_pct: visionAssessment.recommended_bound_pct || 0.16,
            bound_cda_prior: true,
            use_dynamic_fuel_mass: true,
            vision_override_label: `${cleanDetected} (Photo Aero)`,
            custom_make_model: cleanDetected,
            custom_vehicle_category: cat,
          };
          setParams(merged);
          if (
            analysis !== null &&
            !stagedFile &&
            (merged.use_last_upload || merged.preset_id) &&
            tireConfirmed &&
            weightConfirmed
          ) {
            scheduleParameterRecompute(merged);
          }
          return;
        }

        setAeroConfirmed(false);
        setVisionAssessment(null);
        setParams((prev) => ({
          ...prev,
          chassis_id: 'other',
          cda_override_m2: null,
          cda_bound_pct: 0.18,
          vision_override_label: null,
          custom_make_model: null,
          custom_vehicle_category: null,
        }));
        if (typeof document !== 'undefined') {
          setTimeout(() => {
            document
              .getElementById('pre-run-photo-aero-card')
              ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 60);
        }
        return;
      }

      setAeroConfirmed(true);
      setVisionAssessment(null);
      const merged: SolveParams = {
        ...paramsRef.current,
        chassis_id: chassis.id,
        target_class: chassis.default_class,
        mod_factor: chassis.default_mod_factor,
        cda_override_m2: null,
        cda_bound_pct: chassis.default_cda_bound_pct ?? 0.14,
        use_dynamic_fuel_mass: true,
        vision_override_label: null,
        custom_make_model: null,
        custom_vehicle_category: null,
      };
      setParams(merged);
      if (
        analysis !== null &&
        !stagedFile &&
        (merged.use_last_upload || merged.preset_id) &&
        tireConfirmed &&
        weightConfirmed
      ) {
        scheduleParameterRecompute(merged);
      }
    },
    [
      chassisList,
      visionAssessment,
      setParams,
      analysis,
      stagedFile,
      tireConfirmed,
      weightConfirmed,
      scheduleParameterRecompute,
    ]
  );

  const handleSelectTireCompound = useCallback(
    (compound: TireCompound | '') => {
      userEditedTireRef.current = true;
      setTireAutoDetectedReason(null);
      if (!compound) {
        setTireConfirmed(false);
        setParams((prev) => ({ ...prev, tire_compound: undefined }));
        return;
      }
      setTireConfirmed(true);
      handleUpdateParams({ tire_compound: compound });
    },
    [handleUpdateParams, setParams]
  );

  const handleApplyVisionPrior = useCallback(
    (opts: ApplyVisionPriorOptions) => {
      userEditedAeroRef.current = true;
      setAeroConfirmed(true);
      setAeroAutoDetectedReason(opts.autoDetectedReason || 'Photo Aero Inspection applied');
      usabilityLogger.trackFunnel(
        'photo_aero_applied',
        `cda=${opts.cdaOverrideM2.toFixed(2)};label=${opts.label.slice(0, 60)}`
      );

      const cur = paramsRef.current;
      let chassisPatch: Partial<SolveParams> = {};
      if (opts.chassisIdOverride === 'other') {
        const catOpt = getVehicleCategoryOption(opts.customVehicleCategory);
        chassisPatch = {
          chassis_id: 'other',
          target_class: catOpt?.defaultClass || cur.target_class,
          mod_factor: catOpt?.defaultModFactor ?? cur.mod_factor,
          custom_make_model: opts.customMakeModel || cur.custom_make_model || null,
          custom_vehicle_category: opts.customVehicleCategory || cur.custom_vehicle_category || 'sports_coupe',
        };
      } else if (opts.chassisIdOverride) {
        const matched = chassisList.find((c) => c.id === opts.chassisIdOverride);
        if (matched) {
          chassisPatch = {
            chassis_id: matched.id,
            target_class: matched.default_class,
            mod_factor: matched.default_mod_factor,
            custom_make_model: null,
            custom_vehicle_category: null,
          };
        }
      }

      const merged: SolveParams = {
        ...cur,
        ...chassisPatch,
        cda_override_m2: opts.cdaOverrideM2,
        cda_bound_pct: opts.cdaBoundPct,
        bound_cda_prior: true,
        vision_override_label: opts.label,
      };
      setParams(merged);
      if (analysis !== null && !stagedFile && (merged.use_last_upload || merged.preset_id)) {
        scheduleParameterRecompute(merged);
      }
    },
    [chassisList, analysis, stagedFile, scheduleParameterRecompute, setParams]
  );

  const handleClearVisionPrior = useCallback(
    () => {
      const cur = paramsRef.current;
      if (cur.chassis_id === 'other') {
        setAeroConfirmed(false);
        setAeroAutoDetectedReason(null);
      }
      const activeChassis = chassisList.find((c) => c.id === cur.chassis_id);
      const merged: SolveParams = {
        ...cur,
        cda_override_m2: null,
        cda_bound_pct: activeChassis?.default_cda_bound_pct ?? 0.14,
        vision_override_label: null,
        ...(cur.chassis_id === 'other'
          ? { custom_make_model: null, custom_vehicle_category: null }
          : {}),
      };
      setParams(merged);
      if (
        cur.chassis_id !== 'other' &&
        analysis !== null &&
        !stagedFile &&
        (merged.use_last_upload || merged.preset_id)
      ) {
        scheduleParameterRecompute(merged);
      }
    },
    [chassisList, analysis, stagedFile, scheduleParameterRecompute, setParams]
  );

  const handleStageFile = useCallback(
    async (file: File) => {
      solveRunTokenRef.current++;
      setIsFullPipelineSolving(false);
      setIsLoading(false);
      userPinnedWhpLimitRef.current = false;
      setAiTargetCurve(null);

      // Errors are cleared only after validation: clearing them before the await briefly showed the
      // previous file's card as green "READY" while the new file was still being checked.
      const check = await validateTelemetryFile(file);
      if (!check.valid) {
        weatherTokenRef.current++;
        pendingWeatherPromiseRef.current = null;
        lastUploadedFileRef.current = null;
        setIsRecognizingWeather(false);
        setWeatherRecognition(null);
        setSessionDateOverride('');
        setStagedFile(null);
        setStagedFormatLabel(null);
        setUploadedFilename(null);
        setAnalysis(null);
        setZeroShotSchema(null);
        setStagedColumnIssue(null);
        setParams((prev) => ({
          ...prev,
          preset_id: undefined,
          use_last_upload: false,
          channel_overrides: undefined,
        }));
        setErrorMsg(check.error || 'Invalid telemetry file.');
        usabilityLogger.trackUsabilityError('invalid_file', check.error || 'validation_failed');
        return;
      }

      usabilityLogger.trackFunnel(
        'file_staged',
        `fmt=${check.formatLabel || 'unknown'};kb=${Math.round(file.size / 1024)}`
      );

      // Reset per-session setup so the new file auto-detects cleanly and requires fresh scale weight
      userEditedAeroRef.current = false;
      userEditedTireRef.current = false;
      setAeroConfirmed(false);
      setTireConfirmed(false);
      setWeightConfirmed(false);
      setPrepWeightText('');
      setAeroAutoDetectedReason(null);
      setTireAutoDetectedReason(null);
      setSessionDateOverride('');
      setShowStagedWeatherAdvanced(false);
      setVisionAssessment(null);
      lastUploadedFileRef.current = file;

      setErrorMsg(null);
      setStagedColumnIssue(null);
      setStagedFile(file);
      setStagedFormatLabel(check.formatLabel);
      setUploadedFilename(null);
      setAnalysis(null);
      setSolveStages([]);
      setSolveProgressPct(0);
      setSolveElapsedMs(0);
      setSolveTargetLabel(null);
      setZeroShotSchema(null);
      setShowCertificateModal(false);
      setParams({
        ...DEFAULT_PARAMS,
      });

      triggerWeatherRecognition(() =>
        recognizeWeatherAndCircuitFromFile(file, undefined, frontierConfig, null)
      );
    },
    [frontierConfig, triggerWeatherRecognition, setParams]
  );

  const handleChangeSessionDate = useCallback(
    (nextDate: string) => {
      setSessionDateOverride(nextDate);
      const targetFile = stagedFile || lastUploadedFileRef.current;
      const presetId = paramsRef.current.preset_id;
      const geoSeed = !targetFile && presetId ? getPresetGeoSeed(presetId) : null;
      if (!targetFile && !geoSeed) return;

      manualWeatherPinnedRef.current = false;
      triggerWeatherRecognition(
        () => {
          if (targetFile) {
            return recognizeWeatherAndCircuitFromFile(
              targetFile,
              paramsRef.current.channel_overrides,
              frontierConfig,
              nextDate || null
            );
          }
          const origTs = geoSeed!.sessionTimestampUtc;
          const timeSuffix = origTs?.match(/T(\d{2}:\d{2}:\d{2}Z?)/)?.[1] || '20:00:00Z';
          const normalizedSuffix = timeSuffix.endsWith('Z') ? timeSuffix : `${timeSuffix}Z`;
          const effectiveTs = nextDate ? `${nextDate}T${normalizedSuffix}` : origTs;
          return recognizeWeatherAndCircuitFromCoords(
            geoSeed!.latDeg,
            geoSeed!.lonDeg,
            geoSeed!.altitudeM,
            geoSeed!.trackLengthM,
            effectiveTs,
            frontierConfig
          );
        },
        { preservePrevious: true }
      ).then((rec) => {
        if (
          rec &&
          !manualWeatherPinnedRef.current &&
          analysis !== null &&
          !stagedFile &&
          (paramsRef.current.use_last_upload || paramsRef.current.preset_id)
        ) {
          scheduleParameterRecompute({
            ...paramsRef.current,
            ambient_temp_f: rec.ambient_temp_f,
            baro_inhg: rec.baro_inhg,
            humidity_pct: rec.humidity_pct,
            wind_speed_mph: rec.wind_mph ?? 0,
            wind_dir_deg: rec.wind_dir_deg ?? null,
          });
        }
      });
    },
    [stagedFile, analysis, frontierConfig, triggerWeatherRecognition, scheduleParameterRecompute]
  );

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      solveRunTokenRef.current++;
      setIsFullPipelineSolving(false);
      setIsLoading(false);
      setErrorMsg(null);
      setStagedColumnIssue(null);
      userPinnedWhpLimitRef.current = false;
      lastUploadedFileRef.current = null;
      setSessionDateOverride('');
      setShowStagedWeatherAdvanced(false);
      setAiTargetCurve(null);
      setStagedFile(null);
      setStagedFormatLabel(null);
      setUploadedFilename(null);
      setAnalysis(null);
      setSolveStages([]);
      setSolveProgressPct(0);
      setSolveElapsedMs(0);
      setSolveTargetLabel(null);
      setZeroShotSchema(null);
      setShowCertificateModal(false);

      userEditedAeroRef.current = false;
      userEditedTireRef.current = false;
      setWeightConfirmed(false);
      setPrepWeightText('');

      if (!presetId) {
        setAeroConfirmed(false);
        setTireConfirmed(false);
        setAeroAutoDetectedReason(null);
        setTireAutoDetectedReason(null);
        setParams(DEFAULT_PARAMS);
        weatherTokenRef.current++;
        pendingWeatherPromiseRef.current = null;
        setIsRecognizingWeather(false);
        setWeatherRecognition(null);
        return;
      }

      const presetSummary = getPresetInspectionSummary(presetId);
      usabilityLogger.trackFunnel('preset_staged', presetId);
      const matchedChassis =
        chassisList.find((c) => c.id === presetSummary?.autoDetectedChassisId) || FALLBACK_CHASSIS;
      const autoTire = presetSummary?.autoDetectedTireCompound || 'r_comp_200tw';
      setAeroConfirmed(true);
      setTireConfirmed(true);
      setAeroAutoDetectedReason(
        presetSummary?.autoDetectReason || 'Auto-detected from sample telemetry'
      );
      setTireAutoDetectedReason(
        presetSummary?.autoDetectReason || 'Auto-detected from sample telemetry'
      );

      setParams({
        ...DEFAULT_PARAMS,
        preset_id: presetId,
        chassis_id: matchedChassis.id,
        target_class: matchedChassis.default_class,
        mod_factor: matchedChassis.default_mod_factor,
        cda_bound_pct: matchedChassis.default_cda_bound_pct ?? 0.14,
        tire_compound: autoTire,
      });

      const geoSeed = getPresetGeoSeed(presetId);
      if (geoSeed) {
        triggerWeatherRecognition(() =>
          recognizeWeatherAndCircuitFromCoords(
            geoSeed.latDeg,
            geoSeed.lonDeg,
            geoSeed.altitudeM,
            geoSeed.trackLengthM,
            geoSeed.sessionTimestampUtc,
            frontierConfig
          )
        );
      }
    },
    [chassisList, frontierConfig, triggerWeatherRecognition, setParams]
  );

  const handleQuickRunPreset = useCallback(
    async (presetId: string) => {
      userPinnedWhpLimitRef.current = false;
      setAiTargetCurve(null);
      setStagedFile(null);
      setStagedFormatLabel(null);
      setUploadedFilename(null);

      const geoSeed = getPresetGeoSeed(presetId);
      const recProm = geoSeed
        ? triggerWeatherRecognition(() =>
            recognizeWeatherAndCircuitFromCoords(
              geoSeed.latDeg,
              geoSeed.lonDeg,
              geoSeed.altitudeM,
              geoSeed.trackLengthM,
              geoSeed.sessionTimestampUtc,
              frontierConfig
            )
          )
        : Promise.resolve(null);

      const next: SolveParams = {
        ...params,
        preset_id: presetId,
        use_last_upload: false,
      };
      setParams(next);
      const presetMeta = presets.find((p) => p.id === presetId);
      await executeFullVariableSolve(
        async () => {
          const rec = await recProm;
          const weatherPatch =
            rec && !manualWeatherPinnedRef.current
              ? {
                  ambient_temp_f: rec.ambient_temp_f,
                  baro_inhg: rec.baro_inhg,
                  humidity_pct: rec.humidity_pct,
                  wind_speed_mph: rec.wind_mph ?? 0,
                  wind_dir_deg: rec.wind_dir_deg ?? null,
                }
              : {};
          return analyzeSession({ ...next, ...weatherPatch });
        },
        presetMeta?.label ?? presetId,
        null
      );
    },
    [params, presets, frontierConfig, triggerWeatherRecognition, executeFullVariableSolve, setParams]
  );

  const handleRun = useCallback(async () => {
    if (!aeroConfirmed || !tireConfirmed || !weightConfirmed || !dateConfirmed) {
      return;
    }
    if (stagedFile) {
      const fileToRun = stagedFile;
      await executeFullVariableSolve(
        async () => {
          let weatherPatch: Partial<SolveParams> = {};
          if (pendingWeatherPromiseRef.current && !manualWeatherPinnedRef.current) {
            const awaited = await pendingWeatherPromiseRef.current;
            if (awaited && !manualWeatherPinnedRef.current) {
              weatherPatch = {
                ambient_temp_f: awaited.ambient_temp_f,
                baro_inhg: awaited.baro_inhg,
                humidity_pct: awaited.humidity_pct,
                wind_speed_mph: awaited.wind_mph ?? 0,
                wind_dir_deg: awaited.wind_dir_deg ?? null,
              };
            }
          }
          const effective = { ...paramsRef.current, ...weatherPatch };
          return uploadTelemetryFile(fileToRun, {
            chassis_id: effective.chassis_id,
            target_class: effective.target_class,
            scale_weight_lbs: effective.scale_weight_lbs,
            mod_factor: effective.mod_factor,
            ambient_temp_f: effective.ambient_temp_f,
            baro_inhg: effective.baro_inhg,
            humidity_pct: effective.humidity_pct,
            wind_speed_mph: effective.wind_speed_mph,
            wind_dir_deg: effective.wind_dir_deg,
            lap_window_mode: effective.lap_window_mode,
            lap_range_start: effective.lap_range_start,
            lap_range_end: effective.lap_range_end,
            filing_mode: effective.filing_mode,
            bound_cda_prior: effective.bound_cda_prior,
            use_dynamic_fuel_mass: effective.use_dynamic_fuel_mass,
            tire_compound: effective.tire_compound,
            cda_override_m2: effective.cda_override_m2,
            cda_bound_pct: effective.cda_bound_pct,
            vision_override_label: effective.vision_override_label,
            custom_make_model: effective.custom_make_model,
            custom_vehicle_category: effective.custom_vehicle_category,
            channel_overrides: effective.channel_overrides,
          });
        },
        fileToRun.name,
        fileToRun.size,
        () => {
          setUploadedFilename(fileToRun.name);
          setStagedFile(null);
          setStagedFormatLabel(null);
          setParams((prev) => ({
            ...prev,
            preset_id: undefined,
            use_last_upload: true,
          }));
        }
      );
      return;
    }

    if (params.use_last_upload || params.preset_id) {
      const presetMeta = presets.find((p) => p.id === params.preset_id);
      const runLabel = uploadedFilename ?? presetMeta?.label ?? 'Active Telemetry Session';
      await executeFullVariableSolve(
        async () => {
          let weatherPatch: Partial<SolveParams> = {};
          if (pendingWeatherPromiseRef.current && !manualWeatherPinnedRef.current) {
            const awaited = await pendingWeatherPromiseRef.current;
            if (awaited && !manualWeatherPinnedRef.current) {
              weatherPatch = {
                ambient_temp_f: awaited.ambient_temp_f,
                baro_inhg: awaited.baro_inhg,
                humidity_pct: awaited.humidity_pct,
                wind_speed_mph: awaited.wind_mph ?? 0,
                wind_dir_deg: awaited.wind_dir_deg ?? null,
              };
            }
          }
          return analyzeSession({ ...paramsRef.current, ...weatherPatch });
        },
        runLabel,
        null
      );
    }
  }, [
    aeroConfirmed,
    tireConfirmed,
    weightConfirmed,
    dateConfirmed,
    stagedFile,
    params,
    presets,
    uploadedFilename,
    executeFullVariableSolve,
    setParams,
  ]);

  const handleReset = useCallback(async () => {
    solveRunTokenRef.current++;
    weatherTokenRef.current++;
    pendingWeatherPromiseRef.current = null;
    manualWeatherPinnedRef.current = false;
    if (recomputeDebounceRef.current) {
      clearTimeout(recomputeDebounceRef.current);
      recomputeDebounceRef.current = null;
    }
    setIsFullPipelineSolving(false);
    setIsLoading(false);
    setSolveStages([]);
    setSolveProgressPct(0);
    setSolveElapsedMs(0);
    setSolveTargetLabel(null);
    setIsRecognizingWeather(false);
    setWeatherRecognition(null);
    setAiTargetCurve(null);
    await resetUploadedSession();
    if (emptyStateFileInputRef.current) {
      emptyStateFileInputRef.current.value = '';
    }
    userPinnedWhpLimitRef.current = false;
    userEditedAeroRef.current = false;
    userEditedTireRef.current = false;
    lastUploadedFileRef.current = null;
    setSessionDateOverride('');
    setShowStagedWeatherAdvanced(false);
    setShowFrontierPanel(false);
    setStagedFile(null);
    setStagedFormatLabel(null);
    setUploadedFilename(null);
    setAnalysis(null);
    setErrorMsg(null);
    setStagedColumnIssue(null);
    setVisionAssessment(null);
    setZeroShotSchema(null);
    setShowCertificateModal(false);
    setShowDiagnostics(false);
    setAiModeOpen(false);
    setAiModeTab('summary');
    // Reset all 3 required upfront vehicle prep fields back to blank / unselected
    setAeroConfirmed(false);
    setTireConfirmed(false);
    setWeightConfirmed(false);
    setPrepWeightText('');
    setAeroAutoDetectedReason(null);
    setTireAutoDetectedReason(null);
    setParams(DEFAULT_PARAMS);
  }, [setParams]);

  const handleChangeAcceptedWhpLimit = useCallback((nextLimit: number) => {
    userPinnedWhpLimitRef.current = true;
    setAcceptedWhpLimit(nextLimit);
  }, []);

  const handleChangeCorrectionMode = useCallback(
    (nextMode: CorrectionDisplayMode) => {
      correctionModeRef.current = nextMode;
      setCorrectionMode(nextMode);
      usabilityLogger.trackFunnel('correction_mode_changed', nextMode);
      if (!userPinnedWhpLimitRef.current && analysis) {
        const scale = getCorrectionScale(analysis.compliance, nextMode);
        setAcceptedWhpLimit(Math.round(analysis.compliance.peak_whp * scale));
      }
    },
    [analysis]
  );

  const handlePinBaseline = useCallback(() => {
    if (!analysis) return;
    const shortSlice =
      analysis.lap_window_mode === 'last_5_scale'
        ? 'Last 5'
        : analysis.lap_window_mode === 'first_5'
          ? 'First 5'
          : analysis.lap_window_mode === 'custom'
            ? 'Custom'
            : 'All Laps';
    setPinnedBaseline({
      pinned_at_iso: new Date().toISOString(),
      label: `${analysis.compliance.scale_weight_lbs.toFixed(0)}lb • ${shortSlice}`,
      vehicle_name: analysis.chassis.name,
      scale_weight_lbs: analysis.compliance.scale_weight_lbs,
      sae_j1349_factor: analysis.compliance.sae_j1349_factor,
      std_factor: analysis.compliance.std_factor,
      din_70020_factor: analysis.compliance.din_70020_factor,
      ambient_temp_f: analysis.compliance.ambient_temp_f,
      baro_inhg: analysis.compliance.baro_inhg,
      humidity_pct: analysis.compliance.humidity_pct,
      lap_window_label: analysis.lap_window_label || `${analysis.flying_laps_count} Flying Laps`,
      peak_whp_sae: analysis.compliance.peak_whp,
      peak_rpm: analysis.compliance.peak_rpm,
      powerband_avg_whp_sae: analysis.compliance.nasa_6pt_whp,
      dyno_smooth_50rpm: analysis.dyno_smooth_50rpm,
    });
  }, [analysis]);

  const handleClearBaseline = useCallback(() => {
    setPinnedBaseline(null);
  }, []);

  const handleApplyChannelOverrides = useCallback(
    (overrides: Record<string, ChannelOverrideSpec>) => {
      setErrorMsg(null);
      setStagedColumnIssue(null);
      setParams((prev) => ({
        ...prev,
        channel_overrides: overrides,
      }));
      if (stagedFile && !weatherRecognition) {
        triggerWeatherRecognition(() =>
          recognizeWeatherAndCircuitFromFile(
            stagedFile,
            overrides,
            frontierConfig,
            sessionDateOverride || null
          )
        );
      }
    },
    [stagedFile, weatherRecognition, frontierConfig, sessionDateOverride, triggerWeatherRecognition, setParams]
  );

  const handleClearChannelOverrides = useCallback(() => {
    setStagedColumnIssue(null);
    setParams((prev) => ({
      ...prev,
      channel_overrides: undefined,
    }));
  }, [setParams]);

  // Opens "Car Photo & Columns" -> "Custom Column Mapper". A column/channel run error is moved into
  // the amber staged-card state so dismissing the red banner never flips the card back to green.
  const handleOpenColumnMapper = useCallback(() => {
    usabilityLogger.trackFunnel('column_mapper_opened');
    if (errorMsg) {
      setStagedColumnIssue(errorMsg);
      setErrorMsg(null);
    }
    setFrontierTab('mapper');
    setShowFrontierPanel(true);
    window.setTimeout(() => {
      document
        .getElementById('frontier-ai-copilot-panel')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, [errorMsg]);

  const handleOpenPhotoAeroTab = useCallback(() => {
    setFrontierTab('vision');
    setShowFrontierPanel(true);
    window.setTimeout(() => {
      document
        .getElementById('frontier-ai-copilot-panel')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleEmptyIconTap = useCallback(() => {
    const now = Date.now();
    emptySecretTapRef.current = [...emptySecretTapRef.current.filter((t) => now - t < 2400), now];
    if (emptySecretTapRef.current.length >= 5) {
      emptySecretTapRef.current = [];
      setTeamTorqueMode((v) => !v);
    }
  }, []);

  // Staged-file readiness & pre-run telemetry inspection (only meaningful while staged before Run)
  const readinessIsCurrent = Boolean(
    stagedFile &&
      stagedReadiness &&
      stagedReadiness.file === stagedFile &&
      stagedReadiness.overrides === params.channel_overrides
  );
  const stagedReadinessPending = Boolean(stagedFile) && !readinessIsCurrent;
  const stagedNeedsMapping = Boolean(
    stagedFile && readinessIsCurrent && stagedReadiness && !stagedReadiness.info.ready
  );
  const stagedMissingChannels =
    stagedNeedsMapping && stagedReadiness ? stagedReadiness.info.missingChannels : [];
  const errorIsColumnRelated = Boolean(errorMsg && /column|channel/i.test(errorMsg));
  const stagedMissingRpm = stagedMissingChannels.includes('Engine Speed (RPM)');
  // The engine stops at the first missing column; the readiness check knows all of them, so prefer its list.
  const displayErrorMsg =
    errorIsColumnRelated && stagedFile && stagedMissingChannels.length > 0
      ? stagedMissingChannels.length === 1
        ? `This file is missing a required column: ${stagedMissingChannels[0]}.`
        : `This file is missing ${stagedMissingChannels.length} required columns: ${stagedMissingChannels.join(', ')}.`
      : stripMapperRouteHint(errorMsg);
  const errorMentionsRpm = Boolean(
    errorIsColumnRelated && errorMsg && /missing[^.]*Engine Speed \(RPM\)/i.test(errorMsg)
  );
  const displayColumnIssue = stripMapperRouteHint(stagedColumnIssue);
  const stagedHasColumnProblem =
    Boolean(stagedFile) && (stagedNeedsMapping || Boolean(stagedColumnIssue) || errorIsColumnRelated);

  const selectedPresetObj = presets.find((p) => p.id === params.preset_id) || null;
  const activeInspection: StagedTelemetryReadiness | null = stagedFile
    ? readinessIsCurrent && stagedReadiness
      ? stagedReadiness.info
      : null
    : selectedPresetObj
      ? getPresetInspectionSummary(selectedPresetObj.id)
      : null;

  const stagedWotInsufficient = Boolean(
    activeInspection && activeInspection.ready && activeInspection.wotSufficient === false
  );
  const stagedWeakGpsNoWot = Boolean(activeInspection?.weakGpsNoWot);

  const allPrepConfirmed = aeroConfirmed && tireConfirmed && weightConfirmed && dateConfirmed;
  const confirmedPrepCount =
    Number(aeroConfirmed) +
    Number(tireConfirmed) +
    Number(weightConfirmed) +
    Number(dateConfirmed);
  const missingPrepLabels: string[] = [];
  if (!aeroConfirmed) missingPrepLabels.push('Car & Aero Profile');
  if (!tireConfirmed) missingPrepLabels.push('Tire Type');
  if (!weightConfirmed) missingPrepLabels.push('Weight w/ Driver');
  if (!dateConfirmed) missingPrepLabels.push('Session Date');
  const detectedFallbackIsoDate =
    !telemetryRequiresDateInput
      ? weatherRecognition?.session_local_ymd ??
        weatherRecognition?.session_timestamp_utc?.slice(0, 10) ??
        (params.preset_id
          ? getPresetGeoSeed(params.preset_id)?.sessionTimestampUtc?.slice(0, 10) ?? null
          : null)
      : null;
  const prepWeightInvalid =
    prepWeightText.trim() !== '' &&
    parseScaleWeightLbs(prepWeightText) === null &&
    !canStillBecomeValidScaleWeight(prepWeightText);
  const selectedTireOption = tireConfirmed
    ? getTireCompoundOption(params.tire_compound)
    : undefined;

  const canRun =
    Boolean(stagedFile || params.use_last_upload || params.preset_id) &&
    allPrepConfirmed &&
    !stagedReadinessPending &&
    !stagedWotInsufficient;
  const canReset = Boolean(
    isLoading ||
      isRecognizingWeather ||
      weatherRecognition ||
      stagedFile ||
      uploadedFilename ||
      params.use_last_upload ||
      params.preset_id ||
      analysis ||
      errorMsg ||
      params.cda_override_m2 != null ||
      params.channel_overrides ||
      aeroConfirmed ||
      tireConfirmed ||
      weightConfirmed ||
      prepWeightText.trim() !== ''
  );
  // The staged card has its own Reset button; the error banner hides its duplicate while the card is shown.
  const stagedCardVisible =
    !isFullPipelineSolving && !analysis && Boolean(stagedFile || selectedPresetObj);
  const activeUsabilityScreen: UsabilityScreenId = isFullPipelineSolving
    ? 'solving'
    : analysis
      ? 'results'
      : stagedFile || selectedPresetObj
        ? 'setup'
        : 'upload';

  useEffect(() => {
    usabilityLogger.setScreen(activeUsabilityScreen);
  }, [activeUsabilityScreen]);

  const prevChecklistReadyRef = useRef<boolean>(false);
  useEffect(() => {
    if (activeUsabilityScreen === 'setup' && allPrepConfirmed && !prevChecklistReadyRef.current) {
      usabilityLogger.trackFunnel('checklist_all_confirmed');
    }
    if (!allPrepConfirmed || activeUsabilityScreen !== 'setup') {
      prevChecklistReadyRef.current = allPrepConfirmed && activeUsabilityScreen === 'setup';
      return;
    }
    prevChecklistReadyRef.current = true;
  }, [allPrepConfirmed, activeUsabilityScreen]);

  const rawSelectedChassis =
    chassisList.find((c) => c.id === params.chassis_id) || FALLBACK_CHASSIS;
  const selectedChassisObj =
    rawSelectedChassis.id === 'other'
      ? buildCustomChassisProfile(
          rawSelectedChassis,
          params.custom_make_model,
          params.custom_vehicle_category
        )
      : rawSelectedChassis;
  const liveFactors = computeAllCorrectionFactors(
    params.ambient_temp_f,
    params.baro_inhg,
    params.humidity_pct
  );

  const clearGatesCount = analysis
    ? analysis.anticheat_gates.filter((g) => g.status === 'PASS').length
    : 0;

  return (
    <div className="w-full bg-[#0A0D12] text-[#EDF2F7] min-h-screen flex flex-col">
      {/* Slim Persistent Brand Header */}
      <div
        id="trackdyno-brand-bar"
        className="no-print w-full border-b border-[#182232] bg-[#0C111A]/95 backdrop-blur-xs"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TrackDynoLogo
              size={28}
              showWordmark
              onIconClick={handleEmptyIconTap}
            />
            <span className="hidden sm:inline text-[#2C3A4E]">|</span>
            <span className="hidden sm:inline text-xs font-mono text-[#94A3B8] truncate">
              Telemetry Chassis Dynamometer
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {teamTorqueMode && (
              <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/50 text-sky-300">
                CAP CALIBRATION MODE
                <button
                  type="button"
                  onClick={handleExitTeamTorqueMode}
                  title="Hide Target WHP Cap Calibration Mode and return to standard WHP & Torque view (Shift+T)"
                  className="inline-flex items-center gap-0.5 ml-1 px-1.5 py-0.5 rounded bg-sky-950/80 hover:bg-sky-800/80 text-sky-200 cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  Hide
                </button>
              </span>
            )}
            {analysis ? (
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#111826] border border-[#243246] text-[#94A3B8]">
                TD-{analysis.session_id.toUpperCase()}
              </span>
            ) : (
              <span className="hidden md:inline text-xs font-mono text-[#64748B]">
                WHP &bull; Wheel Torque &bull; Log Integrity
              </span>
            )}
          </div>
        </div>
      </div>

      <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 pb-10 flex-1">
        {analysis !== null && !isFullPipelineSolving && (
          <TopControlBar
            analysis={analysis}
            chassisList={chassisList}
            presets={presets}
            params={params}
            aeroConfirmed={aeroConfirmed}
            tireConfirmed={tireConfirmed}
            weightConfirmed={weightConfirmed}
            uploadedFilename={uploadedFilename}
            detectedPlatform={
              analysis?.detected_platform ??
              stagedFormatLabel ??
              selectedPresetObj?.platform ??
              null
            }
            solveTimeMs={isFullPipelineSolving ? null : (analysis?.solve_time_ms ?? null)}
            canReset={canReset}
            isLoading={isLoading}
            isExportingPdf={false}
            showFrontierPanel={showFrontierPanel}
            aiModeOpen={aiModeOpen}
            onToggleAiMode={() => setAiModeOpen((v) => !v)}
            teamTorqueMode={teamTorqueMode}
            weatherRecognition={weatherRecognition}
            isRecognizingWeather={isRecognizingWeather}
            sessionDateOverride={sessionDateOverride}
            onChangeSessionDate={handleChangeSessionDate}
            onReapplyTracksideWeather={handleReapplyTracksideWeather}
            onSecretIconTrigger={() => setTeamTorqueMode((v) => !v)}
            onToggleFrontierPanel={() => setShowFrontierPanel((v) => !v)}
            onOpenPhotoPriorTab={handleOpenPhotoAeroTab}
            onClearVisionOverride={handleClearVisionPrior}
            onSelectPreset={handleSelectPreset}
            onSelectChassisById={handleSelectChassisById}
            onSelectTireCompound={handleSelectTireCompound}
            onUpdateParams={handleUpdateParams}
            onStepWeight={handleStepWeight}
            onStageFile={handleStageFile}
            onReset={handleReset}
            onExportPdf={() => {
              usabilityLogger.trackFunnel('certificate_modal_opened');
              setShowCertificateModal(true);
            }}
          />
        )}

        {showFrontierPanel && (
          <FrontierAiCopilotPanel
            activeTab={frontierTab}
            onSelectTab={setFrontierTab}
            onClose={() => setShowFrontierPanel(false)}
            providerConfig={frontierConfig}
            onUpdateProviderConfig={(patch) =>
              setFrontierConfig((prev) => ({ ...prev, ...patch }))
            }
            selectedChassis={selectedChassisObj}
            params={params}
            stagedFile={stagedFile}
            visionAssessment={visionAssessment}
            onChangeVisionAssessment={setVisionAssessment}
            zeroShotSchema={zeroShotSchema}
            onChangeZeroShotSchema={setZeroShotSchema}
            onApplyVisionPrior={handleApplyVisionPrior}
            onClearVisionPrior={handleClearVisionPrior}
            onStageCustomDemoFile={handleStageFile}
            onApplyChannelOverrides={handleApplyChannelOverrides}
            onClearChannelOverrides={handleClearChannelOverrides}
          />
        )}

        {errorMsg && (
          <div
            id="run-error-banner"
            role="alert"
            className="mb-4 rounded-lg bg-red-950/60 border border-red-500/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-red-200"
          >
            <div className="flex items-start gap-3 min-w-0">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <div className="min-w-0">
                <span id="run-error-message">{displayErrorMsg || errorMsg}</span>
                {stagedFile && (stagedMissingRpm ? !stagedCardVisible : errorMentionsRpm) && (
                  <p id="run-error-rpm-hint" className="mt-1 text-red-100/90">
                    {RPM_REEXPORT_HINT}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {stagedFile && errorIsColumnRelated && (
                <button
                  id="error-open-mapper-btn"
                  type="button"
                  onClick={handleOpenColumnMapper}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-xs font-semibold text-amber-200 cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  Open Custom Column Mapper
                </button>
              )}
              {!stagedCardVisible && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-2.5 py-1 rounded bg-red-900/60 hover:bg-red-800/70 border border-red-400/40 text-xs font-semibold text-red-100 shrink-0 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        )}

        {isFullPipelineSolving ? (
          <div className="max-w-4xl mx-auto">
            <SolverProgressPanel
              stages={solveStages}
              progressPct={solveProgressPct}
              elapsedMs={solveElapsedMs}
              targetLabel={solveTargetLabel}
            />
          </div>
        ) : analysis ? (
          <div className="space-y-4">
            {/* Subtle Recalculating Bar during Weight / Weather / Chassis updates */}
            {isLoading && (
              <div className="rounded-lg bg-amber-950/35 border border-amber-500/40 px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-mono text-amber-200">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                  <span>
                    Recalculating aerodynamic drag, atmospheric correction &amp; 50-RPM WHP / Wheel Torque curves...
                  </span>
                </div>
                <span className="text-amber-400">updating...</span>
              </div>
            )}

            <div className={`space-y-4 transition-opacity duration-150 ${isLoading ? 'opacity-60' : 'opacity-100'}`}>
              {/* 1. Clean KPI Summary Strip + Prominent Weather Correction Selector */}
              <HeroComplianceBanner
                data={analysis}
                teamTorqueMode={teamTorqueMode}
                acceptedWhpLimit={acceptedWhpLimit}
                correctionMode={correctionMode}
                onChangeCorrectionMode={handleChangeCorrectionMode}
                pinnedBaseline={pinnedBaseline}
                weatherRecognition={weatherRecognition}
              />

              {/* 1b. AI Mode — Quick Launch Bar or Full Interactive Panel */}
              {aiModeOpen ? (
                <AiModePanel
                  analysis={analysis}
                  params={params}
                  weatherRecognition={weatherRecognition}
                  correctionMode={correctionMode}
                  providerConfig={frontierConfig}
                  onUpdateProviderConfig={(patch) =>
                    setFrontierConfig((prev) => ({ ...prev, ...patch }))
                  }
                  activeTab={aiModeTab}
                  onSelectTab={setAiModeTab}
                  onClose={() => setAiModeOpen(false)}
                />
              ) : (
                <div
                  id="ai-mode-quick-bar"
                  className="impound-panel border-sky-500/30 bg-gradient-to-r from-[#101826] to-[#0D131D] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 border border-sky-400/40 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-sky-300 shrink-0">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Mode
                    </span>
                    <span className="text-sm sm:text-base text-slate-200">
                      Need a plain-English explanation, dispute check, or want to ask questions about these numbers?
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAiModeTab('summary');
                        setAiModeOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 px-3 py-1.5 text-xs sm:text-sm font-semibold text-sky-200 cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Summarize Outputs
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiModeTab('dispute');
                        setAiModeOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 px-3 py-1.5 text-xs sm:text-sm font-semibold text-amber-200 cursor-pointer transition-colors"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      Dispute / Admin Review
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiModeTab('clarify');
                        setAiModeOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-1.5 text-xs sm:text-sm font-semibold text-emerald-200 cursor-pointer transition-colors"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      Clarify Readings
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAiModeTab('qa');
                        setAiModeOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131C2A] hover:border-sky-400/60 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-200 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                      Ask a Question
                    </button>
                  </div>
                </div>
              )}

              {/* 2. Full-Width Hero Virtual Chassis Dynamometer */}
              <VirtualDynoPanel
                data={analysis}
                teamTorqueMode={teamTorqueMode}
                acceptedWhpLimit={acceptedWhpLimit}
                correctionMode={correctionMode}
                pinnedBaseline={pinnedBaseline}
                onPinBaseline={handlePinBaseline}
                onClearBaseline={handleClearBaseline}
                aiTargetCurve={teamTorqueMode ? aiTargetCurve : null}
                showAiTargetOverlay={teamTorqueMode && showAiTargetOverlay}
                onChangeAcceptedWhpLimit={handleChangeAcceptedWhpLimit}
              />

              {/* 2b. Hidden Internal Team Torque AI Calibration Engineer (Shift+T Mode ONLY) */}
              {teamTorqueMode && (
                <TeamTorqueAiEngineerPanel
                  data={analysis}
                  acceptedWhpLimit={acceptedWhpLimit}
                  correctionMode={correctionMode}
                  providerConfig={frontierConfig}
                  showTargetOverlay={showAiTargetOverlay}
                  onToggleTargetOverlay={setShowAiTargetOverlay}
                  onTargetCurveChange={setAiTargetCurve}
                />
              )}

              {/* 2c. Sub-Menu: How This Was Calculated — 5-Step Breakdown (Collapsed by default) */}
              {solveStages.length > 0 && (
                <SolverProgressPanel
                  completed
                  defaultExpanded={false}
                  stages={solveStages}
                  progressPct={100}
                  elapsedMs={solveElapsedMs || analysis.solve_time_ms}
                  targetLabel={solveTargetLabel}
                />
              )}

              {/* 3. Sub-Menu: Detailed Data, Gear Comparison, Track Map & Lap Breakdown */}
              <div className="impound-panel overflow-hidden">
                <button
                  id="toggle-diagnostics-btn"
                  type="button"
                  onClick={() => {
                    usabilityLogger.trackFunnel(
                      'diagnostics_submenu_toggled',
                      showDiagnostics ? 'close' : 'open'
                    );
                    setShowDiagnostics((v) => !v);
                  }}
                  className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[#151C28] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Activity className="w-4 h-4 text-sky-400" />
                    <span className="text-sm sm:text-base font-semibold text-[#F1F5F9]">
                      Detailed Data &mdash; Gear Comparison, Track Map, Data Checks &amp; Lap Breakdown
                    </span>
                    <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-[#0C1017] border border-[#243042] text-[#94A3B8]">
                      {analysis.flying_laps_count} Flying Laps &bull; {clearGatesCount}/
                      {analysis.anticheat_gates.length} Checks Clear
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-sm font-medium text-sky-300">
                    {showDiagnostics ? (
                      <>
                        Hide Details <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        Show Details <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </span>
                </button>

                {showDiagnostics && (
                  <div className="p-4 pt-2 border-t border-[#1F2937] space-y-4 bg-[#0B0F16]">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                      <MultiGearParityPanel
                        data={analysis}
                        teamTorqueMode={teamTorqueMode}
                        acceptedWhpLimit={acceptedWhpLimit}
                        correctionMode={correctionMode}
                      />
                      <TrackGradeMapPanel data={analysis} />
                    </div>
                    <AntiCheatScorecard
                      gates={analysis.anticheat_gates}
                      activePresetId={params.use_last_upload ? undefined : params.preset_id}
                      teamTorqueMode={teamTorqueMode}
                      onSelectPreset={handleQuickRunPreset}
                    />
                    <SessionInspectorBar data={analysis} />
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Clean Onboarding Upload Screen (Initial / Reset) & Unified Staged Configuration Screen */
          <div
            className={
              stagedFile || selectedPresetObj
                ? 'w-full py-2 flex flex-col items-center'
                : 'w-full min-h-[76vh] flex flex-col items-center justify-center py-6'
            }
          >
            <input
              ref={emptyStateFileInputRef}
              type="file"
              accept=".csv,.vbo,.xrk,.xrz,.zip,.tsv,.msl,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleStageFile(f);
                e.target.value = '';
              }}
            />

            {stagedFile || selectedPresetObj ? (
              <section
                id="staged-config-screen"
                aria-label="Telemetry Configuration & Auto-Detection"
                className="impound-panel p-6 sm:p-8 max-w-5xl w-full text-left space-y-6"
              >
                {/* 1. Staged Session Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#1F2937]">
                  <div className="flex items-start gap-4 min-w-0">
                    {errorMsg || (stagedFile && stagedColumnIssue) || stagedWotInsufficient ? (
                      <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                    ) : stagedReadinessPending ? (
                      <div className="w-12 h-12 rounded-full bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0 mt-0.5">
                        <Loader2 className="w-6 h-6 animate-spin" />
                      </div>
                    ) : stagedNeedsMapping ? (
                      <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                        <FileCode2 className="w-6 h-6" />
                      </div>
                    ) : !allPrepConfirmed ? (
                      <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                        <Scale className="w-6 h-6" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                        <FileCheck2 className="w-6 h-6" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        {stagedReadinessPending ? (
                          <span
                            id="staged-status-badge"
                            data-status="checking"
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300"
                          >
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            READING TELEMETRY&hellip;
                          </span>
                        ) : stagedHasColumnProblem ? (
                          <span
                            id="staged-status-badge"
                            data-status="needs_mapping"
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            MATCH CUSTOM COLUMNS
                          </span>
                        ) : stagedWotInsufficient ? (
                          <span
                            id="staged-status-badge"
                            data-status="insufficient_wot"
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-red-500/15 border border-red-500/40 text-red-300"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            NOT ENOUGH FULL-THROTTLE DATA
                          </span>
                        ) : errorMsg ? (
                          <span
                            id="staged-status-badge"
                            data-status="error"
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-red-500/15 border border-red-500/40 text-red-300"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            CHECK TELEMETRY FILE
                          </span>
                        ) : !allPrepConfirmed ? (
                          <span
                            id="staged-status-badge"
                            data-status="needs_prep"
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300"
                          >
                            <AlertCircle className="w-3.5 h-3.5" />
                            SETUP ({confirmedPrepCount}/4 CONFIRMED)
                          </span>
                        ) : (
                          <span
                            id="staged-status-badge"
                            data-status="ready"
                            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            READY TO RUN (4/4 CONFIRMED)
                          </span>
                        )}
                      </div>

                      <h2 className="text-lg sm:text-xl font-bold text-[#F8FAFC] break-all">
                        {stagedFile ? stagedFile.name : selectedPresetObj?.label}
                      </h2>
                      <p className="text-sm text-[#94A3B8] mt-1">
                        {stagedFile ? (
                          <>
                            Logger:{' '}
                            <span className="font-mono text-sky-300">
                              {activeInspection?.detectedPlatform || stagedFormatLabel}
                            </span>{' '}
                            &bull; File size:{' '}
                            <span className="font-mono text-[#E2E8F0]">
                              {stagedFile.size / (1024 * 1024) >= 1
                                ? `${(stagedFile.size / (1024 * 1024)).toFixed(2)} MB`
                                : `${(stagedFile.size / 1024).toFixed(1)} KB`}
                            </span>
                          </>
                        ) : (
                          <span>{selectedPresetObj?.description}</span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      id="staged-change-file-btn"
                      type="button"
                      onClick={() => emptyStateFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-[#E2E8F0] border border-[#2B3B52] cursor-pointer transition-colors"
                    >
                      <Upload className="w-4 h-4 text-amber-400" />
                      Choose Another File
                    </button>
                    <button
                      id="staged-top-reset-btn"
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-[#CBD5E1] border border-[#2B3B52] cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-4 h-4 text-sky-400" />
                      Reset
                    </button>
                  </div>
                </div>

                {/* Missing Required Columns / Custom Column Mapper Notice */}
                {stagedFile && stagedMissingChannels.length > 0 && (
                  <div
                    id="staged-missing-columns"
                    role="status"
                    className="p-4 rounded-xl bg-amber-950/35 border border-amber-500/40 text-sm text-amber-100"
                  >
                    <div className="font-semibold text-amber-200">
                      {stagedMissingChannels.length === 1
                        ? "TrackDyno couldn't automatically match this column in your file:"
                        : `TrackDyno couldn't automatically match these ${stagedMissingChannels.length} columns in your file:`}
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {stagedMissingChannels.map((ch) => (
                        <li
                          key={ch}
                          className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/35 font-mono text-xs sm:text-sm text-amber-200"
                        >
                          {ch}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2.5 text-[#E2E8F0]">
                      Click <strong>Open Custom Column Mapper</strong> below, pick the matching column from your file
                      {stagedMissingChannels.length === 1 ? '' : ' for each one'}, and click <strong>Apply</strong>.
                    </p>
                    {stagedMissingRpm && (
                      <p id="staged-rpm-hint" className="mt-1.5 text-amber-100/90">
                        {RPM_REEXPORT_HINT}
                      </p>
                    )}
                  </div>
                )}

                {stagedFile && stagedColumnIssue && !errorMsg && stagedMissingChannels.length === 0 && (
                  <div
                    id="staged-column-issue"
                    role="status"
                    className="p-4 rounded-xl bg-amber-950/35 border border-amber-500/40 text-sm text-amber-100"
                  >
                    <div className="font-semibold text-amber-200">Last run stopped:</div>
                    <p className="mt-1 text-amber-100/90">{displayColumnIssue || stagedColumnIssue}</p>
                    <p className="mt-2 text-[#E2E8F0]">
                      Pick the right columns in the <strong>Custom Column Mapper</strong>, click{' '}
                      <strong>Apply</strong>, then <strong>Run Virtual Dyno</strong>.
                    </p>
                  </div>
                )}

                {/* 2. Auto-Detected Session Summary */}
                {activeInspection && activeInspection.ready && (
                  <div
                    id="staged-telemetry-summary"
                    className="p-4 sm:p-5 rounded-xl bg-[#0C1017] border border-[#1F2937] space-y-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-[#F1F5F9]">
                        <Activity className="w-4 h-4 text-sky-400" />
                        Auto-Detected Session Summary
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {activeInspection.vehicleHeaderHint && (
                          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-300">
                            Car ID: {activeInspection.vehicleHeaderHint}
                          </span>
                        )}
                        {activeInspection.hasFuelChannel && (
                          <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                            Fuel Burn Auto-Adjusted
                          </span>
                        )}
                        {activeInspection.outsideTempF != null && (
                          <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300">
                            Car Temp Sensor {activeInspection.outsideTempF.toFixed(1)}&deg;F
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 rounded-lg bg-[#101620] border border-[#1D283A]">
                        <div className="text-xs font-medium text-[#94A3B8]">
                          Data Logger
                        </div>
                        <div className="text-sm sm:text-base font-semibold text-[#F8FAFC] mt-0.5 truncate">
                          {activeInspection.detectedPlatform || stagedFormatLabel || 'Telemetry'}
                        </div>
                        <div className="text-xs font-mono text-sky-300 mt-0.5">
                          {activeInspection.sampleRateHz
                            ? `${activeInspection.sampleRateHz} readings/sec (${activeInspection.sampleRateHz} Hz)`
                            : 'Automatic rate'}
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#101620] border border-[#1D283A]">
                        <div className="text-xs font-medium text-[#94A3B8]">
                          Full Laps
                        </div>
                        <div className="text-sm sm:text-base font-mono font-semibold text-[#F8FAFC] mt-0.5">
                          {activeInspection.flyingLapsCount ?? 0} Full Laps
                        </div>
                        <div className="text-xs text-[#94A3B8] mt-0.5">
                          {activeInspection.totalLaps ?? 0} total laps in file
                        </div>
                      </div>

                      <div
                        id="staged-wot-kpi"
                        data-sufficient={activeInspection.wotSufficient ?? true}
                        className={`p-3 rounded-lg border ${
                          activeInspection.wotSufficient === false
                            ? 'bg-red-950/25 border-red-500/50'
                            : 'bg-emerald-950/15 border-emerald-500/40'
                        }`}
                      >
                        <div className="text-xs font-medium text-[#94A3B8]">
                          Full-Throttle Data
                        </div>
                        <div
                          className={`text-sm sm:text-base font-mono font-bold mt-0.5 ${
                            activeInspection.wotSufficient === false
                              ? 'text-red-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {activeInspection.sampleRateHz && activeInspection.wotSamplesCount != null
                            ? `${(activeInspection.wotSamplesCount / activeInspection.sampleRateHz).toFixed(1)} sec clean`
                            : `${(activeInspection.wotSamplesCount ?? 0).toLocaleString()} readings`}
                        </div>
                        <div
                          className={`text-xs mt-0.5 ${
                            activeInspection.wotSufficient === false
                              ? 'text-red-200/90'
                              : 'text-emerald-200/85'
                          }`}
                        >
                          {(activeInspection.wotSamplesCount ?? 0).toLocaleString()} readings (min{' '}
                          {MIN_WOT_DURATION_S}s needed)
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#101620] border border-[#1D283A]">
                        <div className="text-xs font-medium text-[#94A3B8]">
                          {activeInspection.gpsOnlyMode ? 'Mode & Top Speed' : 'Gears & Peak RPM'}
                        </div>
                        <div className="text-sm sm:text-base font-mono font-semibold text-[#F8FAFC] mt-0.5 truncate">
                          {activeInspection.gpsOnlyMode
                            ? activeInspection.maxWotRpm
                              ? `Top ${activeInspection.maxWotRpm} mph`
                              : 'GPS-Only Mode'
                            : activeInspection.maxWotRpm
                            ? `Peak ${activeInspection.maxWotRpm.toLocaleString()} RPM`
                            : 'Auto-detecting'}
                        </div>
                        <div
                          className={`text-xs mt-0.5 truncate ${
                            activeInspection.gpsOnlyMode ? 'text-sky-300 font-medium' : 'text-[#94A3B8]'
                          }`}
                          title={activeInspection.detectedGearSummary || undefined}
                        >
                          {activeInspection.detectedGearSummary || 'Automatic gear detection'}
                        </div>
                      </div>
                    </div>

                    {activeInspection.gpsOnlyMode && !activeInspection.sampleRateTooLowError && (
                      <div
                        id="staged-gps-only-banner"
                        className="p-3.5 rounded-lg bg-sky-950/35 border border-sky-500/40 flex flex-wrap items-center justify-between gap-3 text-sm text-sky-100"
                      >
                        <div className="min-w-0 flex-1">
                          <strong className="text-sky-200">GPS-Only WHP Mode (No OBD-II RPM in file):</strong>{' '}
                          TrackDyno will measure <strong>Peak &amp; Powerband Wheel HP vs. Road Speed</strong> from{' '}
                          <span className="font-mono">{activeInspection.sampleRateHz} Hz</span> GPS acceleration &amp;
                          track grade. Pair an OBD-II adapter or OEM Wi-Fi on future runs to also unlock{' '}
                          <strong>Wheel Torque (lb-ft)</strong> &amp; RPM curves.
                        </div>
                        {stagedFile && (
                          <button
                            type="button"
                            onClick={handleOpenColumnMapper}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] border border-sky-500/40 text-sky-200 shrink-0 cursor-pointer"
                          >
                            <FileCode2 className="w-3.5 h-3.5" />
                            Map Custom RPM Column
                          </button>
                        )}
                      </div>
                    )}

                    {stagedWotInsufficient && (
                      <div
                        id="staged-wot-insufficient-banner"
                        role="alert"
                        className="p-3.5 rounded-lg bg-red-950/45 border border-red-500/50 flex flex-wrap items-start justify-between gap-3 text-sm text-red-100"
                      >
                        <div className="flex items-start gap-3 flex-1 min-w-[240px]">
                          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                          <div>
                            {activeInspection.sampleRateTooLowError ? (
                              <span>
                                <strong>GPS sample rate too low:</strong>{' '}
                                {activeInspection.sampleRateTooLowError}
                              </span>
                            ) : stagedWeakGpsNoWot ? (
                              <span>
                                <strong>Weak GPS signal prevented clean straightaway readings:</strong> GPS satellite
                                reception dropped below the minimum accuracy threshold during acceleration zones. Please
                                upload a session recorded with a clear view of the sky.
                              </span>
                            ) : (
                              <span>
                                <strong>Not enough clean full-throttle straightaway data:</strong> found{' '}
                                <span className="font-mono font-bold text-red-200">
                                  {(activeInspection.wotSamplesCount ?? 0).toLocaleString()}
                                </span>{' '}
                                readings, which is less than the{' '}
                                <span className="font-mono font-bold text-red-200">
                                  {(activeInspection.minWotSamplesRequired ?? 150).toLocaleString()}
                                </span>{' '}
                                readings ({MIN_WOT_DURATION_S.toFixed(0)} seconds of clean full-throttle acceleration)
                                needed for an accurate wheel horsepower reading. Please upload a longer session with more
                                laps.
                              </span>
                            )}
                          </div>
                        </div>
                        {stagedFile && activeInspection.gpsOnlyMode && (
                          <button
                            type="button"
                            onClick={handleOpenColumnMapper}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 shrink-0 cursor-pointer"
                          >
                            <FileCode2 className="w-3.5 h-3.5" />
                            Map Custom RPM Column
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Auto-Detected Track & Weather (with Advanced Sub-Menu) */}
                <div
                  id="staged-weather-panel"
                  className="p-4 sm:p-5 rounded-xl bg-[#0C1017] border border-[#1F2937] space-y-3"
                >
                  {isRecognizingWeather && !weatherRecognition ? (
                    <div className="flex items-center gap-2.5 text-sm text-sky-300 py-1">
                      <Loader2 className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
                      <span>Identifying track from GPS &amp; looking up historical trackside weather...</span>
                    </div>
                  ) : weatherRecognition ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <span className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-[#F8FAFC]">
                          <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                          {weatherRecognition.circuit_name}{' '}
                          <span className="font-normal text-sm text-[#94A3B8]">
                            ({weatherRecognition.circuit_config} &bull; {weatherRecognition.elevation_ft} ft elevation)
                          </span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                              isRecognizingWeather
                                ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                                : weatherRecognition.auto_applied
                                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            }`}
                          >
                            {isRecognizingWeather && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            {isRecognizingWeather
                              ? 'Updating Weather…'
                              : weatherRecognition.auto_applied
                                ? 'Auto Track Weather'
                                : 'Manual Weather'}
                          </span>
                          {!weatherRecognition.auto_applied && (
                            <button
                              type="button"
                              onClick={handleReapplyTracksideWeather}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Reset to Auto Weather
                            </button>
                          )}
                          <button
                            id="staged-weather-advanced-toggle"
                            type="button"
                            onClick={() => setShowStagedWeatherAdvanced((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs sm:text-sm font-medium bg-[#131C2A] hover:bg-[#1B273A] border border-[#2B3B52] text-[#CBD5E1] cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                            {showStagedWeatherAdvanced ? 'Hide Advanced Settings' : 'Weather & Advanced Settings'}
                            {showStagedWeatherAdvanced ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div
                        id="staged-metar-datetime"
                        className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#CBD5E1]"
                      >
                        <span className="inline-flex items-center gap-2 flex-wrap">
                          <CloudSun className="w-4 h-4 text-amber-400 shrink-0" />
                          <strong className="text-white">{params.ambient_temp_f.toFixed(0)}&deg;F</strong>
                          <span className="text-[#64748B]">&bull;</span>
                          <span>{params.humidity_pct.toFixed(0)}% Humidity</span>
                          <span className="text-[#64748B]">&bull;</span>
                          <span className="text-sky-200 font-medium">
                            {(params.wind_speed_mph ?? 0) > 0.1
                              ? `Wind ${(params.wind_speed_mph ?? 0).toFixed(1)} mph ${
                                  params.wind_dir_deg != null
                                    ? degreesToCompassCardinal(params.wind_dir_deg)
                                    : weatherRecognition.wind_cardinal || ''
                                }`.trim()
                              : 'Calm Wind'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[#94A3B8]">
                          <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>{weatherRecognition.session_time_label}</span>
                        </span>
                      </div>

                      {weatherRecognition.telemetry_omits_date && !hasValidDateOverride && (
                        <div
                          id="staged-session-date-row"
                          className="mt-2 pt-2.5 border-t border-[#1A2434] flex items-center gap-2 text-sm text-amber-200/95"
                        >
                          <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>
                            This file records time of day (
                            <code className="font-mono text-sky-300">
                              {weatherRecognition.gps_clock_utc || 'UTC'}
                            </code>
                            ) without a calendar date &mdash; enter <strong>4. Session Date</strong> below so TrackDyno
                            can pull the exact weather and wind from that day.
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#CBD5E1]">
                      <span>
                        Weather: <strong>{params.ambient_temp_f.toFixed(0)}&deg;F</strong> &bull;{' '}
                        {params.humidity_pct.toFixed(0)}% Humidity &bull; {params.baro_inhg.toFixed(2)} inHg
                      </span>
                      <button
                        id="staged-weather-advanced-toggle"
                        type="button"
                        onClick={() => setShowStagedWeatherAdvanced((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs sm:text-sm font-medium bg-[#131C2A] hover:bg-[#1B273A] border border-[#2B3B52] text-[#CBD5E1] cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                        {showStagedWeatherAdvanced ? 'Hide Advanced Settings' : 'Weather & Advanced Settings'}
                      </button>
                    </div>
                  )}

                  {showStagedWeatherAdvanced && (
                    <div
                      id="staged-weather-advanced-drawer"
                      className="pt-3.5 mt-2 border-t border-[#1A2434] space-y-3.5"
                    >
                      {weatherRecognition && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#94A3B8] bg-[#101620] border border-[#1D283A] rounded-lg px-3 py-2">
                          <span>
                            Weather Station: <strong className="text-sky-300">{weatherRecognition.icao_station}</strong>{' '}
                            &bull; {params.baro_inhg.toFixed(2)} inHg &bull; {weatherRecognition.source_badge}
                          </span>
                          <span>
                            SAE {liveFactors.saeCf.toFixed(3)} &bull; STD {liveFactors.stdCf.toFixed(3)} &bull; DIN{' '}
                            {liveFactors.dinCf.toFixed(3)}
                          </span>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#94A3B8] mb-1">Temperature (&deg;F)</label>
                          <input
                            type="number"
                            step="0.5"
                            value={params.ambient_temp_f}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v)) handleUpdateParams({ ambient_temp_f: v }, true);
                            }}
                            className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#94A3B8] mb-1">Barometer (inHg)</label>
                          <input
                            type="number"
                            step="0.01"
                            value={params.baro_inhg}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v)) handleUpdateParams({ baro_inhg: v }, true);
                            }}
                            className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#94A3B8] mb-1">Humidity (%)</label>
                          <input
                            type="number"
                            step="1"
                            min="0"
                            max="100"
                            value={params.humidity_pct}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v))
                                handleUpdateParams({ humidity_pct: Math.max(0, Math.min(100, v)) }, true);
                            }}
                            className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1 text-xs font-medium text-[#94A3B8] mb-1">
                            <Wind className="w-3.5 h-3.5 text-sky-400" />
                            Wind Speed (mph)
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max="60"
                            value={params.wind_speed_mph ?? 0}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              if (Number.isFinite(v))
                                handleUpdateParams({ wind_speed_mph: Math.max(0, v) }, true);
                            }}
                            className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#94A3B8] mb-1">Wind From (&deg;)</label>
                          <input
                            type="number"
                            step="5"
                            min="0"
                            max="360"
                            placeholder="Calm / None"
                            value={params.wind_dir_deg ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              if (raw === '') {
                                handleUpdateParams({ wind_dir_deg: null }, true);
                                return;
                              }
                              const v = Number(raw);
                              if (Number.isFinite(v)) {
                                handleUpdateParams({ wind_dir_deg: ((v % 360) + 360) % 360 }, true);
                              }
                            }}
                            className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className="inline-flex items-center gap-2 text-sm text-[#CBD5E1] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={params.bound_cda_prior}
                              onChange={(e) => handleUpdateParams({ bound_cda_prior: e.target.checked })}
                              className="accent-sky-400"
                            />
                            <Lock className="w-3.5 h-3.5 text-sky-400" />
                            <span>
                              Keep Aero Drag Within Realistic Range (&plusmn;
                              {Math.round(
                                (params.cda_bound_pct ??
                                  selectedChassisObj.default_cda_bound_pct ??
                                  0.14) * 100
                              )}
                              %)
                            </span>
                          </label>

                          {stagedFile && !stagedHasColumnProblem && (
                            <button
                              id="staged-secondary-mapper-btn"
                              type="button"
                              onClick={handleOpenColumnMapper}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-[#CBD5E1] border border-[#2B3B52] cursor-pointer transition-colors"
                            >
                              <FileCode2 className="w-3.5 h-3.5 text-sky-400" />
                              Custom Column Mapper
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-[#94A3B8]">Laps Used:</span>
                          <select
                            value={params.lap_window_mode}
                            onChange={(e) =>
                              handleUpdateParams({ lap_window_mode: e.target.value as LapWindowMode })
                            }
                            className="impound-input px-2.5 py-1.5 text-sm"
                          >
                            <option value="all">All Full Laps</option>
                            <option value="last_5_scale">Last 5 Full Laps</option>
                            <option value="first_5">First 5 Full Laps</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Required Car Setup Checklist (4 Items) */}
                <div
                  id="prep-confirmation-panel"
                  className="p-4 sm:p-5 rounded-xl bg-[#0C1017] border border-[#1F2937] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1A2434]">
                    <div>
                      <div className="text-sm sm:text-base font-bold text-[#F1F5F9]">
                        Confirm Car Setup (Required Before Running)
                      </div>
                      <p className="text-sm text-[#94A3B8] mt-0.5">
                        Car model, tire type, and session date auto-fill when present in your file. Confirm all 4 items
                        to unlock <strong>Run Virtual Dyno</strong>.
                      </p>
                    </div>
                    <span
                      id="prep-panel-count-badge"
                      data-confirmed-count={confirmedPrepCount}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-semibold border ${
                        allPrepConfirmed
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      }`}
                    >
                      {allPrepConfirmed ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          4/4 CONFIRMED
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-4 h-4" />
                          {confirmedPrepCount}/4 CONFIRMED
                        </>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {/* Card 1: Car & Aero Profile */}
                    <div
                      id="prep-card-aero"
                      data-confirmed={aeroConfirmed}
                      className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2.5 ${
                        aeroConfirmed
                          ? 'bg-emerald-950/15 border-emerald-500/45'
                          : 'bg-amber-950/10 border-amber-500/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-2">
                          <label
                            htmlFor="prep-chassis-selector"
                            className="text-sm font-bold text-[#F1F5F9]"
                          >
                            1. Car &amp; Aero Profile
                          </label>
                          {aeroConfirmed && aeroAutoDetectedReason ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[11px] font-mono font-semibold text-sky-300">
                              <Sparkles className="w-3 h-3" />
                              AUTO
                            </span>
                          ) : aeroConfirmed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-mono font-semibold text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              READY
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[11px] font-mono font-semibold text-amber-300">
                              REQUIRED
                            </span>
                          )}
                        </div>
                        <select
                          id="prep-chassis-selector"
                          value={aeroConfirmed || params.chassis_id === 'other' ? params.chassis_id : ''}
                          onChange={(e) => handleSelectChassisById(e.target.value)}
                          className="impound-input px-3 py-2 text-sm font-medium w-full"
                        >
                          <option value="">&mdash; Choose Car Model &mdash;</option>
                          {chassisList.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div id="prep-aero-summary" className="pt-2 border-t border-[#1A2434]/80 space-y-1">
                        {aeroConfirmed ? (
                          <>
                            <div className="text-xs font-medium text-emerald-200 truncate">
                              {params.chassis_id === 'other' && params.custom_make_model
                                ? params.custom_make_model
                                : params.cda_override_m2 != null
                                  ? 'Photo Aero Check Applied'
                                  : `${selectedChassisObj.make_model} Bodywork`}
                            </div>
                            <div
                              className="text-xs text-[#94A3B8] truncate"
                              title={aeroAutoDetectedReason || undefined}
                            >
                              {aeroAutoDetectedReason || 'Standard high-speed air drag profile'}
                            </div>
                          </>
                        ) : params.chassis_id === 'other' ? (
                          <div className="text-xs text-amber-200/90">
                            Upload 1&ndash;4 car photos below to auto-detect make &amp; model
                          </div>
                        ) : (
                          <div className="text-xs text-amber-200/90">
                            Choose the car model &amp; bodywork style
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card 2: Tire Type */}
                    <div
                      id="prep-card-tire"
                      data-confirmed={tireConfirmed}
                      className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2.5 ${
                        tireConfirmed
                          ? 'bg-emerald-950/15 border-emerald-500/45'
                          : 'bg-amber-950/10 border-amber-500/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-2">
                          <label
                            htmlFor="prep-tire-selector"
                            className="text-sm font-bold text-[#F1F5F9]"
                          >
                            2. Tire Type
                          </label>
                          {tireConfirmed && tireAutoDetectedReason ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[11px] font-mono font-semibold text-sky-300">
                              <Sparkles className="w-3 h-3" />
                              AUTO
                            </span>
                          ) : tireConfirmed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-mono font-semibold text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              READY
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[11px] font-mono font-semibold text-amber-300">
                              REQUIRED
                            </span>
                          )}
                        </div>
                        <select
                          id="prep-tire-selector"
                          value={tireConfirmed && params.tire_compound ? params.tire_compound : ''}
                          onChange={(e) => handleSelectTireCompound(e.target.value as TireCompound | '')}
                          className="impound-input px-3 py-2 text-sm font-medium w-full"
                        >
                          <option value="">&mdash; Choose Tire Type &mdash;</option>
                          {TIRE_COMPOUND_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div id="prep-tire-summary" className="pt-2 border-t border-[#1A2434]/80 space-y-1">
                        {tireConfirmed && selectedTireOption ? (
                          <>
                            <div className="text-xs font-medium text-emerald-200 truncate">
                              {selectedTireOption.shortLabel}
                            </div>
                            <div className="text-xs text-[#94A3B8] truncate">
                              Sets tire rolling drag on straights
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-amber-200/90">
                            Choose street, 200TW track, or slick tire
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card 3: Weight w/ Driver */}
                    <div
                      id="prep-card-weight"
                      data-confirmed={weightConfirmed}
                      className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2.5 ${
                        prepWeightInvalid
                          ? 'bg-red-950/20 border-red-500/55'
                          : weightConfirmed
                            ? 'bg-emerald-950/15 border-emerald-500/45'
                            : 'bg-amber-950/10 border-amber-500/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-2">
                          <label
                            htmlFor="prep-weight-input"
                            className="text-sm font-bold text-[#F1F5F9]"
                          >
                            3. Weight w/ Driver
                          </label>
                          {weightConfirmed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-mono font-semibold text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              READY
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[11px] font-mono font-semibold text-amber-300">
                              REQUIRED
                            </span>
                          )}
                        </div>
                        <input
                          id="prep-weight-input"
                          type="number"
                          step={1}
                          min={SCALE_WEIGHT_MIN_LBS}
                          max={SCALE_WEIGHT_MAX_LBS}
                          inputMode="numeric"
                          placeholder="Enter lbs (e.g. 2908)"
                          value={prepWeightText}
                          onChange={(e) => handleChangePrepWeightText(e.target.value)}
                          className={`impound-input px-3 py-2 font-mono text-sm font-semibold w-full placeholder:text-[#64748B] placeholder:font-normal ${
                            prepWeightInvalid ? 'border-red-500! bg-red-950/40! text-red-200!' : ''
                          }`}
                        />
                      </div>
                      <div id="prep-weight-summary" className="pt-2 border-t border-[#1A2434]/80 space-y-1">
                        {prepWeightInvalid ? (
                          <div className="text-xs text-red-300">
                            Enter {SCALE_WEIGHT_MIN_LBS.toLocaleString()}&ndash;{SCALE_WEIGHT_MAX_LBS.toLocaleString()} lbs.
                          </div>
                        ) : weightConfirmed ? (
                          <>
                            <div className="text-xs font-mono font-semibold text-emerald-200">
                              {params.scale_weight_lbs.toLocaleString()} lbs w/ Driver
                            </div>
                            <div className="text-xs text-[#94A3B8]">
                              {activeInspection?.hasFuelChannel
                                ? 'Fuel burn auto-adjusted per lap'
                                : 'Car + driver track weight'}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-amber-200/90">
                            Enter car + driver weight in lbs
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card 4: Session Date */}
                    <div
                      id="prep-card-date"
                      data-confirmed={dateConfirmed}
                      className={`p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2.5 ${
                        dateConfirmed
                          ? 'bg-emerald-950/15 border-emerald-500/45'
                          : 'bg-amber-950/10 border-amber-500/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-2">
                          <span className="text-sm font-bold text-[#F1F5F9]">
                            4. Session Date
                          </span>
                          {dateDetectionPending ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[11px] font-mono font-semibold text-sky-300">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              SCANNING
                            </span>
                          ) : dateConfirmed && dateAutoDetected ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-[11px] font-mono font-semibold text-sky-300">
                              <Sparkles className="w-3 h-3" />
                              AUTO
                            </span>
                          ) : dateConfirmed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-mono font-semibold text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              READY
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-[11px] font-mono font-semibold text-amber-300">
                              REQUIRED
                            </span>
                          )}
                        </div>
                        <SessionDateControl
                          idPrefix="prep-session-date"
                          fullWidth
                          autoApply
                          value={sessionDateOverride}
                          fallbackIsoDate={detectedFallbackIsoDate}
                          isUpdating={isRecognizingWeather}
                          onApply={handleChangeSessionDate}
                        />
                      </div>
                      <div id="prep-date-summary" className="pt-2 border-t border-[#1A2434]/80 space-y-1">
                        {dateConfirmed ? (
                          <>
                            <div
                              className="text-xs font-mono font-semibold text-emerald-200 truncate"
                              title={weatherRecognition?.session_time_label || undefined}
                            >
                              {weatherRecognition?.weather_timestamp_local ||
                                sessionDateOverride ||
                                detectedFallbackIsoDate}
                            </div>
                            <div className="text-xs text-sky-300 truncate">
                              {isRecognizingWeather
                                ? 'Updating historical weather…'
                                : weatherRecognition
                                  ? `${params.ambient_temp_f.toFixed(0)}°F • ${
                                      (params.wind_speed_mph ?? 0) > 0.1
                                        ? `Wind ${(params.wind_speed_mph ?? 0).toFixed(0)} mph ${
                                            params.wind_dir_deg != null
                                              ? degreesToCompassCardinal(params.wind_dir_deg)
                                              : weatherRecognition.wind_cardinal || ''
                                          }`.trim()
                                        : 'Calm Wind'
                                    }`
                                  : 'Historical track weather synced'}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-amber-200/90">
                            Enter Month, Day &amp; Year for exact weather
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. Optional Pre-Run Car Photo Aero Check */}
                <PreRunPhotoAeroCard
                  selectedChassis={selectedChassisObj}
                  aeroConfirmed={aeroConfirmed}
                  params={params}
                  providerConfig={frontierConfig}
                  visionAssessment={visionAssessment}
                  onChangeVisionAssessment={setVisionAssessment}
                  onApplyVisionPrior={handleApplyVisionPrior}
                  onClearVisionPrior={handleClearVisionPrior}
                />

                {/* 6. Staged Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div
                    id="prep-confirmation-summary"
                    className={`text-sm font-medium ${
                      stagedWotInsufficient
                        ? 'text-red-300'
                        : allPrepConfirmed
                          ? 'text-emerald-300'
                          : 'text-amber-300'
                    }`}
                  >
                    {stagedWotInsufficient
                      ? activeInspection?.sampleRateTooLowError
                        ? activeInspection.sampleRateTooLowError
                        : `Not enough full-throttle straightaway data (${activeInspection?.wotSamplesCount ?? 0} / ${activeInspection?.minWotSamplesRequired ?? 150} readings needed).`
                      : allPrepConfirmed
                        ? '✓ Setup confirmed — ready to run Virtual Dyno.'
                        : `Complete ${missingPrepLabels.join(', ')} above to unlock Run Virtual Dyno.`}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {stagedFile && stagedHasColumnProblem && (
                      <button
                        id="staged-open-mapper-btn"
                        type="button"
                        onClick={handleOpenColumnMapper}
                        className="inline-flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 cursor-pointer transition-colors"
                      >
                        <FileCode2 className="w-4 h-4" />
                        Open Custom Column Mapper
                      </button>
                    )}

                    <button
                      id="staged-run-btn"
                      type="button"
                      disabled={!canRun || isLoading}
                      onClick={handleRun}
                      title={
                        stagedWotInsufficient
                          ? 'Telemetry session does not have enough full-throttle straightaway data'
                          : !allPrepConfirmed
                            ? `Specify before running: ${missingPrepLabels.join(', ')}`
                            : 'Run Virtual Dyno'
                      }
                      className={
                        !canRun || isLoading
                          ? 'inline-flex items-center gap-2 px-7 py-3 rounded-lg text-base font-semibold bg-[#171E2B] text-[#64748B] border border-[#263244] cursor-not-allowed transition-colors'
                          : stagedHasColumnProblem || errorMsg
                            ? 'inline-flex items-center gap-2 px-7 py-3 rounded-lg text-base font-semibold bg-[#172130] hover:bg-[#223047] text-[#E2E8F0] border border-[#384A64] cursor-pointer transition-colors'
                            : 'inline-flex items-center gap-2 px-7 py-3 rounded-lg text-base font-bold bg-emerald-500 hover:bg-emerald-400 text-[#05120C] border border-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.32)] cursor-pointer transition-all'
                      }
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Run Virtual Dyno
                    </button>

                    <button
                      id="staged-reset-btn"
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg text-sm sm:text-base font-semibold bg-[#172130] hover:bg-[#223047] text-[#E2E8F0] border border-[#384A64] cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-4 h-4 text-sky-400" />
                      Reset
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              /* Minimal Initial / Post-Reset Upload Card */
              <section
                id="empty-upload-screen"
                aria-label="Upload Telemetry to Measure Wheel HP & Torque"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsEmptyDragging(true);
                }}
                onDragLeave={() => setIsEmptyDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsEmptyDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) handleStageFile(dropped);
                }}
                className={`impound-panel p-8 sm:p-12 max-w-2xl w-full flex flex-col items-center text-center transition-colors ${
                  isEmptyDragging ? 'border-amber-400 bg-amber-500/5' : ''
                }`}
              >
                <div className="mb-5">
                  <TrackDynoLogo
                    size={52}
                    stacked
                    subtitle="Telemetry Chassis Dynamometer"
                    onIconClick={handleEmptyIconTap}
                  />
                </div>

                <h1 className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] tracking-tight">
                  Upload Telemetry to Measure Wheel HP &amp; Torque
                </h1>
                <p className="text-sm sm:text-base text-[#94A3B8] mt-3 max-w-lg leading-relaxed">
                  Drop a session log here or choose a file from your computer (
                  <code className="font-mono text-amber-300">.zip</code>,{' '}
                  <code className="font-mono text-amber-300">.xrk</code>,{' '}
                  <code className="font-mono text-amber-300">.csv</code>,{' '}
                  <code className="font-mono text-amber-300">.vbo</code>,{' '}
                  <code className="font-mono text-amber-300">.xrz</code>,{' '}
                  <code className="font-mono text-amber-300">.msl</code>). Supports Porsche Track Precision, TrackAddict,
                  Harry&apos;s LapTimer, Track Attack, RaceBox, RaceChrono, VBOX, AiM &amp; MoTeC (with OBD/CAN RPM or
                  10+ Hz GPS-Only WHP).
                </p>

                <div className="mt-7">
                  <button
                    id="initial-upload-btn"
                    type="button"
                    onClick={() => emptyStateFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg text-base font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 shadow-[0_0_22px_rgba(245,158,11,0.25)] cursor-pointer transition-all"
                  >
                    <Upload className="w-5 h-5" />
                    Select Telemetry File
                  </button>
                </div>

                {presets.length > 0 && (
                  <div className="mt-7 pt-4 border-t border-[#1A2434] w-full max-w-sm flex items-center justify-center gap-2 text-sm text-[#64748B]">
                    <FileSpreadsheet className="w-4 h-4 text-[#64748B] shrink-0" />
                    <select
                      id="initial-sample-selector"
                      aria-label="Or load a sample telemetry session"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) handleSelectPreset(e.target.value);
                      }}
                      className="bg-transparent text-sm text-[#94A3B8] hover:text-[#E2E8F0] focus:outline-none cursor-pointer max-w-[270px] truncate"
                    >
                      <option value="" className="bg-[#0C1017] text-[#94A3B8]">
                        Or load a sample session&hellip;
                      </option>
                      {presets
                        .filter((p) => teamTorqueMode || !p.id.startsWith('tamper_'))
                        .map((p) => (
                          <option key={p.id} value={p.id} className="bg-[#0C1017] text-[#E2E8F0]">
                            {p.label}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {showCertificateModal && analysis && (
          <ComplianceCertificateModal
            data={analysis}
            teamTorqueMode={teamTorqueMode}
            acceptedWhpLimit={acceptedWhpLimit}
            correctionMode={correctionMode}
            onChangeCorrectionMode={handleChangeCorrectionMode}
            pinnedBaseline={pinnedBaseline}
            visionAssessment={visionAssessment}
            isUpdating={isLoading}
            currentWeightLbs={params.scale_weight_lbs}
            onClose={() => setShowCertificateModal(false)}
          />
        )}

        {teamTorqueMode && <UsabilityHeatmapOverlay activeScreen={activeUsabilityScreen} />}
      </main>

      <footer
        id="trackdyno-site-footer"
        className="no-print w-full border-t border-[#182232] bg-[#0C111A]/85 mt-auto"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>&copy; {COPYRIGHT_YEAR} TrackDyno, Inc. All rights reserved.</span>
          <span className="font-mono text-[#64748B]">Telemetry Chassis Dynamometer</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
