import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Calendar,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudSun,
  FileCheck2,
  FileCode2,
  FileSpreadsheet,
  Gauge,
  Layers,
  ListChecks,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Moon,
  Play,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Upload,
  Wind,
  X,
} from 'lucide-react';
import {
  analyzeSession,
  expandUploadedTelemetryFiles,
  fetchCatalog,
  getMergedLapGroupInfo,
  resetUploadedSession,
  uploadTelemetryFile,
  validateTelemetryFile,
} from './api';
import { AiModePanel, type AiModeViewTab } from './components/AiModePanel';
import { AntiCheatScorecard } from './components/AntiCheatScorecard';
import { BetaDisclaimerModal } from './components/BetaDisclaimerModal';
import { ComplianceCertificateModal } from './components/ComplianceCertificateModal';
import { EmailDynoSheetModal } from './components/EmailDynoSheetModal';
import {
  FrontierAiCopilotPanel,
  type FrontierTabId,
} from './components/FrontierAiCopilotPanel';
import { HeroComplianceBanner } from './components/HeroComplianceBanner';
import { ModalShell } from './components/ModalShell';
import { MultiGearParityPanel } from './components/MultiGearParityPanel';
import {
  PreRunPhotoAeroCard,
  type ApplyVisionPriorOptions,
} from './components/PreRunPhotoAeroCard';
import { SessionDateControl } from './components/SessionDateControl';
import { SessionInspectorBar } from './components/SessionInspectorBar';
import { SolverProgressPanel } from './components/SolverProgressPanel';
import { TeamTorqueAiEngineerPanel } from './components/TeamTorqueAiEngineerPanel';
import { TopControlBar } from './components/TopControlBar';
import { TrackDynoLogo } from './components/TrackDynoLogo';
import { TrackGradeMapPanel } from './components/TrackGradeMapPanel';
import { UsabilityHeatmapOverlay } from './components/UsabilityHeatmapOverlay';
import { UserFeedbackModal } from './components/UserFeedbackModal';
import { VehicleAeroSetupCard } from './components/VehicleAeroSetupCard';
import { VirtualDynoPanel, type DynoComparisonOption } from './components/VirtualDynoPanel';
import {
  GarageSessionsBar,
  type CreateGarageSetupOptions,
  type GarageResultViewMode,
} from './components/GarageSessionsBar';
import { MyCarsBar } from './components/MyCarsBar';
import { computeAllCorrectionFactors, getCorrectionScale } from './exportDynoCsv';
import type { UploadedCarPhotoInput } from './frontierAi';
import {
  buildCombinedAnalysisResponse,
  buildPinnedBaselineFromAnalysis,
  buildStoredSessionFromAnalysis,
  compareSessionAgainstGroupPct,
  computeFileSha256Hex,
  deleteGarageCar,
  deleteGarageSession,
  detectBatchSetupSplit,
  formatPlainGearSummary,
  formatPullDurationPlain,
  getFullGarageSessionRecord,
  loadAllGarageState,
  loadStoredSessionRawFile,
  matchInspectionToSavedCar,
  rescaleStoredSessionWeight,
  resolveSessionTrackLayoutLabel,
  restoreFullGarageSessionRecord,
  saveGarageCar,
  saveGarageSession,
  updateGarageSessionMeta,
  type ModShiftNotice,
  type SavedCarProfile,
  type StoredGarageSession,
} from './localGarageStore';
import {
  checkStagedTelemetryReadiness,
  getPresetGeoSeed,
  getPresetInspectionSummary,
  MIN_WOT_DURATION_S,
  recomputeSessionWithParams,
  type StagedTelemetryReadiness,
} from './offlineEngine';
import { AppPreferencesContext } from './preferencesContext';
import { buildStageCompletedSummary, type SolveStageItem } from './solverStages';
import {
  DEFAULT_DRIVER_GEAR_WEIGHT_LBS,
  isMakeOnlyAmbiguousQuery,
  lookupStockVehicleSpecs,
  STOCK_SPEC_CDA_BOUND_PCT,
} from './stockSpecLookup';
import { archiveTelemetryLogSubmission } from './telemetryArchiveSync';
import type {
  AnalysisResponse,
  ChannelOverrideSpec,
  ChassisProfile,
  CircuitWeatherRecognition,
  CorrectionDisplayMode,
  CustomVehicleCategory,
  FrontierProviderConfig,
  LapWindowMode,
  NasaClassRule,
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
  getTireCompoundOption,
  getVehicleCategoryOption,
  SCALE_WEIGHT_MAX_LBS,
  SCALE_WEIGHT_MIN_LBS,
  TIRE_COMPOUND_OPTIONS,
} from './types';
import {
  applyThemeToDocument,
  canStillBecomeValidUserWeight,
  cToF,
  formatBaroFromInhg,
  formatElevationFromMeters,
  formatSpeedFromMph,
  formatTempFromF,
  formatVehicleDisplayName,
  formatWeight,
  formatWeightNumber,
  fToC,
  hpaToInhg,
  inhgToHpa,
  loadInitialTheme,
  loadInitialUnitSystem,
  loadInitialWorkspaceMode,
  parseUserWeightToLbs,
  SCALE_WEIGHT_MAX_KG,
  SCALE_WEIGHT_MIN_KG,
  speedUnitLabel,
  STORAGE_KEYS,
  weightUnitLabel,
  type AppTheme,
  type TechRuleMode,
  type UnitSystem,
  type WorkspaceMode,
} from './unitSystem';
import { usabilityLogger, type UsabilityScreenId } from './usageTelemetry';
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
  custom_drivetrain_loss_pct: null,
  custom_fuel_tank_lbs: null,
  channel_overrides: undefined,
};

const DEFAULT_FRONTIER_CONFIG: FrontierProviderConfig = {
  mode: 'gemini',
  apiKey: '',
  modelName: 'latest',
};

const COPYRIGHT_YEAR = new Date().getFullYear();

/** Shown when a staged/run file lacks an RPM column and GPS sample rate is too low for GPS-Only WHP. */
const RPM_REEXPORT_HINT =
  'No engine RPM column detected — LapDyno solves GPS-Only Wheel HP on 10+ Hz logs, or re-export with OBD/ECU RPM to unlock Wheel Torque & gear curves.';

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

function detectInitialHeatmapOverlay(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const sp = new URLSearchParams(window.location.search);
    return sp.get('heatmap') === '1' || window.location.hash.toLowerCase() === '#heatmap';
  } catch {
    return false;
  }
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function createVariableSolveStages(_fileSizeBytes: number | null): SolveStageItem[] {
  // Snappy ~320ms visual stage progression (0ms when prefers-reduced-motion is active)
  const reduced = prefersReducedMotionNow();
  const dur = (ms: number) => (reduced ? 0 : ms);

  return [
    {
      id: 'ingest',
      label: 'Reading Telemetry File & Verifying Channels',
      activeDetail: 'Checking timestamps, GPS coordinates, speed units, and engine RPM...',
      durationMs: dur(55),
      status: 'running',
    },
    {
      id: 'spline',
      label: 'Mapping Track Layout & Road Grade',
      activeDetail: 'Building 5-meter GPS track loop and consensus elevation profile across laps...',
      durationMs: dur(70),
      status: 'pending',
    },
    {
      id: 'gears',
      label: 'Detecting Transmission Gears & Full-Throttle Pulls',
      activeDetail: 'Identifying gear ratios and clean straightaway full-throttle sections...',
      durationMs: dur(65),
      status: 'pending',
    },
    {
      id: 'ols',
      label: 'Calculating Aerodynamic Drag, Wheel HP & Wheel Torque Curves',
      activeDetail: 'Separating road load across gears and building 50-RPM WHP & torque curves...',
      durationMs: dur(75),
      status: 'pending',
    },
    {
      id: 'sae',
      label: 'Applying Weather Correction & 6-Point Integrity Checks',
      activeDetail: 'Evaluating SAE J1349, STD, and DIN 70020 factors + 6 signal checks...',
      durationMs: dur(55),
      status: 'pending',
    },
  ];
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface DroppedEntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (success: (f: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (
      success: (entries: DroppedEntryLike[]) => void,
      error?: (err: unknown) => void
    ) => void;
  };
}

async function readDroppedEntryRecursive(entry: DroppedEntryLike): Promise<File[]> {
  if (!entry || entry.name.startsWith('.') || entry.name === '__MACOSX') {
    return [];
  }
  if (entry.isFile && typeof entry.file === 'function') {
    return new Promise<File[]>((resolve) => {
      entry.file!(
        (f) => resolve([f]),
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory && typeof entry.createReader === 'function') {
    const reader = entry.createReader();
    const children: DroppedEntryLike[] = [];
    while (true) {
      const batch = await new Promise<DroppedEntryLike[]>((resolve) => {
        reader.readEntries(
          (res) => resolve(res || []),
          () => resolve([])
        );
      });
      if (batch.length === 0) break;
      children.push(...batch);
    }
    const nested = await Promise.all(children.map((ch) => readDroppedEntryRecursive(ch)));
    return nested.flat();
  }
  return [];
}

/**
 * Snapshot DataTransfer items synchronously during a drop event and recursively expand any dropped
 * folders (e.g. dragging "Full Session Data" from Finder) into flat File objects.
 */
function snapshotDroppedFilesPromise(dt: DataTransfer): {
  hasDirectory: boolean;
  syncFiles: File[];
  filesPromise: Promise<File[]>;
} {
  const syncFiles = dt.files ? Array.from(dt.files) : [];
  const items = dt.items ? Array.from(dt.items) : [];
  const entries: DroppedEntryLike[] = [];
  let hasDirectory = false;

  for (const item of items) {
    if (item.kind !== 'file') continue;
    const withEntry = item as DataTransferItem & {
      webkitGetAsEntry?: () => DroppedEntryLike | null;
    };
    const entry = typeof withEntry.webkitGetAsEntry === 'function' ? withEntry.webkitGetAsEntry() : null;
    if (entry) {
      if (entry.isDirectory) hasDirectory = true;
      entries.push(entry);
    }
  }

  if (entries.length === 0 || !hasDirectory) {
    return {
      hasDirectory: false,
      syncFiles,
      filesPromise: Promise.resolve(syncFiles),
    };
  }

  const filesPromise = Promise.all(entries.map((ent) => readDroppedEntryRecursive(ent))).then(
    (nested) => {
      const flat = nested
        .flat()
        .filter((f) => !f.name.startsWith('.') && f.name.toLowerCase() !== 'thumbs.db');
      flat.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      return flat.length > 0 ? flat : syncFiles;
    }
  );

  return { hasDirectory: true, syncFiles, filesPromise };
}

function formatTelemetryFileDisplayName(file: File): string {
  const merged = getMergedLapGroupInfo(file);
  if (merged && merged.fileCount >= 2) {
    return `${merged.sessionPrefix} (${merged.fileCount} Lap Files Combined)`;
  }
  return file.name;
}

interface StagedBatchFileItem {
  file: File;
  sha256: string;
  status: 'checking' | 'ready' | 'duplicate' | 'skipped';
  skipReason?: string;
  inspection?: StagedTelemetryReadiness | null;
  weatherRec?: CircuitWeatherRecognition | null;
  dateOverride: string;
}

interface StagedTargetGarageContext {
  carId: string;
  setupId: string;
}

type DiagnosticTabId = 'integrity' | 'track_gears' | 'laps' | 'how_it_works';

interface UndoDeletedSessionState {
  record: StoredGarageSession;
  carBackup: SavedCarProfile | null;
}

export function App() {
  const [chassisList, setChassisList] = useState<ChassisProfile[]>([]);
  const [nasaClasses, setNasaClasses] = useState<NasaClassRule[]>([]);
  const [presets, setPresets] = useState<SamplePresetInfo[]>([]);

  // Global Preferences (Units, Daylight/Dark Theme, Workspace Mode, Privacy Consents)
  const [unitSystem, setUnitSystemState] = useState<UnitSystem>(loadInitialUnitSystem);
  const unitSystemRef = useRef<UnitSystem>(unitSystem);
  const [theme, setThemeState] = useState<AppTheme>(loadInitialTheme);
  const [workspaceMode, setWorkspaceModeState] = useState<WorkspaceMode>(loadInitialWorkspaceMode);
  const workspaceModeRef = useRef<WorkspaceMode>(workspaceMode);
  const [archiveLogsConsent, setArchiveLogsConsentState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.archiveLogsConsent);
      if (saved !== null) return saved !== 'false';
      return loadInitialWorkspaceMode() !== 'tech_inspect';
    } catch {
      return true;
    }
  });
  const [archivePhotosConsent, setArchivePhotosConsentState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(STORAGE_KEYS.archivePhotosConsent) !== 'false';
    } catch {
      return true;
    }
  });
  const [uxTelemetryOptOut, setUxTelemetryOptOutState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(STORAGE_KEYS.uxTelemetryOptOut) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((next: AppTheme) => {
    setThemeState(next);
    applyThemeToDocument(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEYS.theme, next);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const setArchiveLogsConsent = useCallback((next: boolean) => {
    setArchiveLogsConsentState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEYS.archiveLogsConsent, next ? 'true' : 'false');
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const setArchivePhotosConsent = useCallback((next: boolean) => {
    setArchivePhotosConsentState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEYS.archivePhotosConsent, next ? 'true' : 'false');
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const setUxTelemetryOptOut = useCallback((next: boolean) => {
    setUxTelemetryOptOutState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEYS.uxTelemetryOptOut, next ? '1' : '0');
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const setWorkspaceMode = useCallback((next: WorkspaceMode) => {
    workspaceModeRef.current = next;
    setWorkspaceModeState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEYS.workspaceMode, next);
        const explicitLogPref = window.localStorage.getItem(STORAGE_KEYS.archiveLogsConsent);
        if (explicitLogPref === null) {
          setArchiveLogsConsentState(next !== 'tech_inspect');
        }
      } catch {
        // Ignore storage quota errors
      }
    }
    usabilityLogger.trackFunnel('workspace_mode_changed', next);
  }, []);

  // Tech / Class Inspection Rule Mode State
  const [techRuleMode, setTechRuleMode] = useState<TechRuleMode>('nasa_class');
  const [customTargetWtHp, setCustomTargetWtHp] = useState<number>(10.0);
  const [customMaxWhpCap, setCustomMaxWhpCap] = useState<number>(255);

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
  const userEditedWeightRef = useRef<boolean>(false);
  const [saveAsNewCarOverride, setSaveAsNewCarOverride] = useState<boolean>(false);
  const [carTag, setCarTag] = useState<string>('');
  const [suggestedStockWeightLbs, setSuggestedStockWeightLbs] = useState<number | null>(null);
  const [suggestedStockWeightLabel, setSuggestedStockWeightLabel] = useState<string | null>(null);
  const [isAutoLookingUpLogVehicle, setIsAutoLookingUpLogVehicle] = useState<boolean>(false);
  const [showOptionalPhotoRefiner, setShowOptionalPhotoRefiner] = useState<boolean>(false);
  const [sharedStagedPhotos, setSharedStagedPhotos] = useState<UploadedCarPhotoInput[]>([]);
  const [showStagedTelemetryDetails, setShowStagedTelemetryDetails] = useState<boolean>(false);
  const [showMissingPrepHighlight, setShowMissingPrepHighlight] = useState<boolean>(false);
  const [sessionDateOverride, setSessionDateOverride] = useState<string>('');
  const [showStagedWeatherAdvanced, setShowStagedWeatherAdvanced] = useState<boolean>(false);
  const [isEmptyDragging, setIsEmptyDragging] = useState<boolean>(false);
  const [isResultsDragging, setIsResultsDragging] = useState<boolean>(false);
  const resultsDragDepthRef = useRef<number>(0);
  const emptySetupFileInputRef = useRef<HTMLInputElement | null>(null);
  const emptySecretTapRef = useRef<number[]>([]);
  const lastUploadedFileRef = useRef<File | null>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [stagedFormatLabel, setStagedFormatLabel] = useState<string | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);

  const setUnitSystem = useCallback(
    (next: UnitSystem) => {
      unitSystemRef.current = next;
      setUnitSystemState(next);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_KEYS.unitSystem, next);
        } catch {
          // Ignore storage errors
        }
      }
      if (weightConfirmed) {
        setPrepWeightText(formatWeightNumber(paramsRef.current.scale_weight_lbs, next, 0));
      }
      usabilityLogger.trackFunnel('unit_system_changed', next);
    },
    [weightConfirmed]
  );

  // Local "My Cars" Multi-Session Garage & Batch Upload State
  const [garageCars, setGarageCars] = useState<SavedCarProfile[]>([]);
  const garageCarsRef = useRef<SavedCarProfile[]>([]);
  const [garageSessions, setGarageSessions] = useState<StoredGarageSession[]>([]);
  const garageSessionsRef = useRef<StoredGarageSession[]>([]);
  const [activeGarageCarId, setActiveGarageCarId] = useState<string | null>(null);
  const [activeGarageSessionId, setActiveGarageSessionId] = useState<string | null>(null);
  const [garageViewMode, setGarageViewMode] = useState<GarageResultViewMode>('combined');
  const [modShiftNotice, setModShiftNotice] = useState<ModShiftNotice | null>(null);
  const [matchedStagedCar, setMatchedStagedCar] = useState<SavedCarProfile | null>(null);
  const [stagedTargetGarageCtx, setStagedTargetGarageCtxState] =
    useState<StagedTargetGarageContext | null>(null);
  const stagedTargetGarageCtxRef = useRef<StagedTargetGarageContext | null>(null);
  const setStagedTargetGarageCtx = useCallback((next: StagedTargetGarageContext | null) => {
    stagedTargetGarageCtxRef.current = next;
    setStagedTargetGarageCtxState(next);
  }, []);
  const [stagedReturnCarId, setStagedReturnCarId] = useState<string | null>(null);
  const [allowEstimatedWeatherForUndated, setAllowEstimatedWeatherForUndated] =
    useState<boolean>(false);
  const [stagedBatchItems, setStagedBatchItems] = useState<StagedBatchFileItem[]>([]);
  const [batchSourceArchiveName, setBatchSourceArchiveName] = useState<string | null>(null);
  const batchTokenRef = useRef<number>(0);
  const [undoDeletedSession, setUndoDeletedSession] = useState<UndoDeletedSessionState | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Automatic GPS Circuit & Trackside METAR Weather Recognition State
  const [weatherRecognition, setWeatherRecognition] =
    useState<CircuitWeatherRecognition | null>(null);
  const [isRecognizingWeather, setIsRecognizingWeather] = useState<boolean>(false);
  const [showMergedLapFilesList, setShowMergedLapFilesList] = useState<boolean>(false);

  const isMultiFileBatch = stagedBatchItems.length >= 2;
  const batchCheckingCount = stagedBatchItems.filter((b) => b.status === 'checking').length;
  const readyBatchItems = stagedBatchItems.filter((b) => b.status === 'ready');
  const stagedMergedLapGroup = useMemo(() => getMergedLapGroupInfo(stagedFile), [stagedFile]);

  const telemetryRequiresDateInput = Boolean(
    weatherRecognition ? weatherRecognition.telemetry_omits_date : !params.preset_id
  );
  const hasValidDateOverride = /^\d{4}-\d{2}-\d{2}$/.test(sessionDateOverride.trim());
  const dateDetectionPending =
    !isMultiFileBatch && Boolean(stagedFile) && isRecognizingWeather && !weatherRecognition;
  const dateAutoDetected =
    !isMultiFileBatch &&
    !dateDetectionPending &&
    !telemetryRequiresDateInput &&
    !hasValidDateOverride;
  const dateAutoEstimated =
    !isMultiFileBatch &&
    !dateDetectionPending &&
    telemetryRequiresDateInput &&
    !hasValidDateOverride &&
    Boolean(weatherRecognition || allowEstimatedWeatherForUndated);
  const dateConfirmed = isMultiFileBatch
    ? batchCheckingCount === 0 && readyBatchItems.length >= 1
    : !dateDetectionPending &&
      (hasValidDateOverride ||
        Boolean(weatherRecognition || params.preset_id || allowEstimatedWeatherForUndated));

  // Hidden Internal Team Torque Mode (#2) — strictly hidden from default Official WHP view (#1)
  const [teamTorqueMode, setTeamTorqueMode] = useState<boolean>(detectInitialTeamTorqueMode);
  const [showHeatmapOverlay] = useState<boolean>(detectInitialHeatmapOverlay);
  const [acceptedWhpLimit, setAcceptedWhpLimit] = useState<number>(255);
  const userPinnedWhpLimitRef = useRef<boolean>(false);
  const [aiTargetCurve, setAiTargetCurve] = useState<TargetCurvePoint[] | null>(null);
  const [showAiTargetOverlay, setShowAiTargetOverlay] = useState<boolean>(true);

  // Dyno Instrument Display Mode (SAE J1349 | STD | DIN 70020 | Uncorrected) & Pinned A/B Baseline Run
  const [correctionMode, setCorrectionMode] = useState<CorrectionDisplayMode>('sae_j1349');
  const correctionModeRef = useRef<CorrectionDisplayMode>('sae_j1349');
  const [pinnedBaseline, setPinnedBaseline] = useState<PinnedBaselineRun | null>(null);
  const [activeComparisonValue, setActiveComparisonValue] = useState<string>('none');

  // Accessible Lower Diagnostic Tabs on Solved Dashboard
  const [activeDiagTab, setActiveDiagTab] = useState<DiagnosticTabId>('track_gears');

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

  // Solver execution & progress state
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isFullPipelineSolving, setIsFullPipelineSolving] = useState<boolean>(false);
  const [solveStages, setSolveStages] = useState<SolveStageItem[]>([]);
  const [solveProgressPct, setSolveProgressPct] = useState<number>(0);
  const [solveElapsedMs, setSolveElapsedMs] = useState<number>(0);
  const [solveTargetLabel, setSolveTargetLabel] = useState<string | null>(null);

  const [showCertificateModal, setShowCertificateModal] = useState<boolean>(false);
  const [showEmailDynoModal, setShowEmailDynoModal] = useState<boolean>(false);
  const [showBetaDisclaimerModal, setShowBetaDisclaimerModal] = useState<boolean>(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const h = window.location.hash.toLowerCase();
    const p = new URLSearchParams(window.location.search);
    return h === '#feedback' || p.get('feedback') === '1' || p.get('feedback') === 'true';
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOpenFeedbackModal = useCallback((source: string) => {
    usabilityLogger.trackFunnel('feedback_modal_opened', source);
    setShowFeedbackModal(true);
  }, []);

  const handleCloseFeedbackModal = useCallback(() => {
    setShowFeedbackModal(false);
    if (typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#feedback') {
      try {
        const url = new URL(window.location.href);
        url.hash = '';
        window.history.replaceState({}, '', url.toString());
      } catch {
        // Ignore URL cleanup errors
      }
    }
  }, []);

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

  const syncGarageCars = useCallback((next: SavedCarProfile[]) => {
    const sorted = [...next].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    garageCarsRef.current = sorted;
    setGarageCars(sorted);
  }, []);

  const syncGarageSessions = useCallback((next: StoredGarageSession[]) => {
    garageSessionsRef.current = next;
    setGarageSessions(next);
  }, []);

  const applySavedCarToPrep = useCallback(
    (car: SavedCarProfile) => {
      setMatchedStagedCar(car);
      setSaveAsNewCarOverride(false);
      setCarTag(car.carTag || '');
      setAeroConfirmed(true);
      setTireConfirmed(true);
      setWeightConfirmed(true);
      setPrepWeightText(formatWeightNumber(car.scaleWeightLbs, unitSystemRef.current, 0));
      setAeroAutoDetectedReason(`Matched saved car (${car.displayName})`);
      setTireAutoDetectedReason(`Matched saved car (${car.displayName})`);
      setParams((prev) => ({
        ...prev,
        chassis_id: car.chassisId,
        custom_make_model: car.customMakeModel,
        custom_vehicle_category: car.customVehicleCategory,
        custom_drivetrain_loss_pct: car.customDrivetrainLossPct ?? null,
        custom_fuel_tank_lbs: car.customFuelTankLbs ?? null,
        scale_weight_lbs: car.scaleWeightLbs,
        tire_compound: car.tireCompound,
        target_class: car.targetClass,
        mod_factor: car.modFactor,
        cda_override_m2: car.cdaOverrideM2,
        cda_bound_pct: car.cdaBoundPct,
        vision_override_label: car.visionOverrideLabel,
        use_dynamic_fuel_mass: true,
      }));
    },
    [setParams]
  );

  // Load Chassis Reference Catalog + Local Browser Garage on startup
  useEffect(() => {
    let cancelled = false;
    async function bootstrapCatalog() {
      try {
        const [cat, garage] = await Promise.all([fetchCatalog(), loadAllGarageState()]);
        if (!cancelled) {
          setChassisList(cat.chassis_list);
          setNasaClasses(cat.classes || []);
          setPresets(cat.presets);
          syncGarageCars(garage.cars);
          syncGarageSessions(garage.sessions);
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
  }, [syncGarageCars, syncGarageSessions]);

  // Pre-run telemetry inspection: verify required channels, count clean WOT samples, and auto-detect vehicle setup
  const stagedChannelOverrides = params.channel_overrides;
  useEffect(() => {
    if (!stagedFile || isMultiFileBatch) return;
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

        // First check if this file matches a previously saved car in My Cars (skipped in ephemeral Tech Inspection mode)
        if (
          workspaceModeRef.current === 'garage' &&
          !userEditedAeroRef.current &&
          !userEditedTireRef.current
        ) {
          const savedMatch = matchInspectionToSavedCar(res, garageCarsRef.current);
          if (savedMatch) {
            applySavedCarToPrep(savedMatch);
            return;
          }
        }

        const patch: Partial<SolveParams> = {};
        const logVehQuery = (res.inferredVehicleQuery || res.vehicleHeaderHint || '').trim();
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
        } else if (!userEditedAeroRef.current && logVehQuery.length >= 2) {
          patch.chassis_id = 'other';
          patch.custom_make_model = logVehQuery;
          if (!isMakeOnlyAmbiguousQuery(logVehQuery)) {
            setIsAutoLookingUpLogVehicle(true);
            void lookupStockVehicleSpecs(logVehQuery, frontierConfig)
              .then((spec) => {
                if (token !== readinessTokenRef.current || userEditedAeroRef.current) return;
                if (!spec.recognized) return;
                const catOpt = getVehicleCategoryOption(spec.vehicle_category);
                const estWt =
                  spec.curb_weight_lbs > 1000
                    ? Math.round(spec.curb_weight_lbs + DEFAULT_DRIVER_GEAR_WEIGHT_LBS)
                    : null;
                setSuggestedStockWeightLbs(estWt);
                setSuggestedStockWeightLabel(
                  estWt ? `${spec.canonical_name} curb + driver` : null
                );
                setAeroConfirmed(true);
                setAeroAutoDetectedReason(
                  res.autoDetectReason || 'Auto-detected from telemetry log'
                );
                setParams((prev) => ({
                  ...prev,
                  chassis_id: 'other',
                  target_class: catOpt?.defaultClass || prev.target_class,
                  mod_factor: catOpt?.defaultModFactor ?? prev.mod_factor,
                  cda_override_m2: spec.stock_cda_m2,
                  cda_bound_pct: STOCK_SPEC_CDA_BOUND_PCT,
                  bound_cda_prior: true,
                  use_dynamic_fuel_mass: true,
                  vision_override_label: `${spec.canonical_name} — Stock Aero (Windows Up)`,
                  custom_make_model: spec.canonical_name,
                  custom_vehicle_category: spec.vehicle_category,
                  custom_drivetrain_loss_pct: spec.drivetrain_loss_pct,
                  custom_fuel_tank_lbs: spec.fuel_tank_lbs,
                }));
              })
              .catch(() => {
                // Leave unconfirmed so user is prompted to refine Year/Make/Model & run AI Lookup
              })
              .finally(() => {
                if (token === readinessTokenRef.current) {
                  setIsAutoLookingUpLogVehicle(false);
                }
              });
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
        setIsAutoLookingUpLogVehicle(false);
        // Never block on a probe failure — Run still reports precise parser errors
        setStagedReadiness({
          file: fileAtCheck,
          overrides: overridesAtCheck,
          info: { ready: true, missingChannels: [], extractedHeaders: [] },
        });
      });
  }, [
    stagedFile,
    isMultiFileBatch,
    stagedChannelOverrides,
    chassisList,
    frontierConfig,
    applySavedCarToPrep,
    setParams,
  ]);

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
        const realSolveMs =
          typeof finalRes.solve_time_ms === 'number' && finalRes.solve_time_ms > 0
            ? Math.round(finalRes.solve_time_ms)
            : Math.max(1, totalElapsed);
        setSolveElapsedMs(realSolveMs);

        const enrichedResult: AnalysisResponse = {
          ...finalRes,
          solve_time_ms: realSolveMs,
        };

        setSolveStages((prev) =>
          prev.map((st) => ({
            ...st,
            status: 'done',
            completedSummary: buildStageCompletedSummary(st.id, enrichedResult),
          }))
        );

        if (enrichedResult.anticheat_gates.some((g) => g.status === 'FAIL')) {
          setActiveDiagTab('integrity');
        } else {
          setActiveDiagTab('track_gears');
        }

        if (onBeforeCommit) {
          onBeforeCommit(enrichedResult);
        }
        setAnalysis(enrichedResult);
        syncDefaultLimitFromResult(enrichedResult);
        usabilityLogger.trackFunnel(
          'dyno_solve_success',
          `whp=${Math.round(enrichedResult.compliance.peak_whp)};ms=${realSolveMs}`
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

  // Instant (<50 ms) parameter recompute when adjusting Weight / Weather / Priors on an active curve
  const scheduleParameterRecompute = useCallback(
    (nextParams: SolveParams) => {
      if (recomputeDebounceRef.current) {
        clearTimeout(recomputeDebounceRef.current);
      }
      const token = ++solveRunTokenRef.current;
      setIsLoading(true);
      recomputeDebounceRef.current = setTimeout(async () => {
        if (solveRunTokenRef.current !== token) return;
        setErrorMsg(null);
        const t0 = performance.now();
        try {
          const res = await analyzeSession(nextParams);
          if (solveRunTokenRef.current !== token) return;
          const actualMs = Math.max(1, Math.round(performance.now() - t0));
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
          if (activeGarageSessionId && nextParams.use_last_upload) {
            const existingSess = garageSessionsRef.current.find(
              (s) => s.id === activeGarageSessionId
            );
            if (existingSess) {
              const refreshed = buildStoredSessionFromAnalysis({
                id: existingSess.id,
                carId: existingSess.carId,
                setupId: existingSess.setupId,
                filename: existingSess.filename,
                fileSizeBytes: existingSess.fileSizeBytes,
                sessionDateIso: existingSess.sessionDateIso,
                dateWasEstimated: existingSess.dateWasEstimated,
                tireCompound: nextParams.tire_compound || existingSess.tireCompound,
                analysis: updated,
              });
              const mergedSess: StoredGarageSession = {
                ...refreshed,
                included: existingSess.included,
                uploadedAtMs: existingSess.uploadedAtMs,
                hasRawFileSaved: existingSess.hasRawFileSaved,
              };
              syncGarageSessions(
                garageSessionsRef.current.map((s) =>
                  s.id === mergedSess.id ? mergedSess : s
                )
              );
              void updateGarageSessionMeta(mergedSess.id, mergedSess);
            }
          }
          syncDefaultLimitFromResult(updated);
        } catch (err) {
          if (solveRunTokenRef.current !== token) return;
          setErrorMsg(err instanceof Error ? err.message : 'Physics solver error');
        } finally {
          if (solveRunTokenRef.current === token) {
            setIsLoading(false);
          }
        }
      }, 35);
    },
    [activeGarageSessionId, syncGarageSessions, syncDefaultLimitFromResult]
  );

  // Live recomputation for Saved Cars & Multi-Session Batches (when use_last_upload is false)
  const recomputeSavedCarSessionsLive = useCallback(
    async (
      carId: string,
      mergedParams: SolveParams,
      patch: Partial<SolveParams>,
      isManualWeather: boolean
    ) => {
      const targetCar = garageCarsRef.current.find((c) => c.id === carId);
      if (targetCar) {
        const updatedCar: SavedCarProfile = {
          ...targetCar,
          scaleWeightLbs: mergedParams.scale_weight_lbs,
          tireCompound: mergedParams.tire_compound || targetCar.tireCompound,
          targetClass: mergedParams.target_class,
          modFactor: mergedParams.mod_factor,
          cdaOverrideM2: mergedParams.cda_override_m2 ?? null,
          cdaBoundPct: mergedParams.cda_bound_pct ?? targetCar.cdaBoundPct,
          updatedAtMs: Date.now(),
        };
        syncGarageCars([
          updatedCar,
          ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
        ]);
        void saveGarageCar(updatedCar);
      }

      const lapWindowChanged =
        patch.lap_window_mode !== undefined ||
        patch.lap_range_start !== undefined ||
        patch.lap_range_end !== undefined;

      if (lapWindowChanged) {
        const token = ++solveRunTokenRef.current;
        setIsLoading(true);
        try {
          const carSessions = garageSessionsRef.current.filter((s) => s.carId === carId);
          const rebuiltById = new Map<string, StoredGarageSession>();
          for (const s of carSessions) {
            const rawFile = await loadStoredSessionRawFile(s.id);
            const sessParams: SolveParams = {
              ...mergedParams,
              ambient_temp_f: isManualWeather ? mergedParams.ambient_temp_f : s.ambientTempF,
              baro_inhg: isManualWeather ? mergedParams.baro_inhg : s.baroInhg,
              humidity_pct: isManualWeather ? mergedParams.humidity_pct : s.humidityPct,
              wind_speed_mph: isManualWeather ? mergedParams.wind_speed_mph : s.windMph,
              wind_dir_deg: isManualWeather
                ? mergedParams.wind_dir_deg
                : (s.analysisSnapshot.wind_applied_dir_deg ?? null),
              tire_compound: mergedParams.tire_compound || s.tireCompound,
            };
            const nextSnap = rawFile
              ? await uploadTelemetryFile(rawFile, {
                  chassis_id: sessParams.chassis_id,
                  target_class: sessParams.target_class,
                  scale_weight_lbs: sessParams.scale_weight_lbs,
                  mod_factor: sessParams.mod_factor,
                  ambient_temp_f: sessParams.ambient_temp_f,
                  baro_inhg: sessParams.baro_inhg,
                  humidity_pct: sessParams.humidity_pct,
                  wind_speed_mph: sessParams.wind_speed_mph,
                  wind_dir_deg: sessParams.wind_dir_deg,
                  lap_window_mode: sessParams.lap_window_mode,
                  lap_range_start: sessParams.lap_range_start,
                  lap_range_end: sessParams.lap_range_end,
                  filing_mode: sessParams.filing_mode,
                  bound_cda_prior: sessParams.bound_cda_prior,
                  use_dynamic_fuel_mass: sessParams.use_dynamic_fuel_mass,
                  tire_compound: sessParams.tire_compound,
                  cda_override_m2: sessParams.cda_override_m2,
                  cda_bound_pct: sessParams.cda_bound_pct,
                  vision_override_label: sessParams.vision_override_label,
                  custom_make_model: sessParams.custom_make_model,
                  custom_vehicle_category: sessParams.custom_vehicle_category,
                  custom_drivetrain_loss_pct: sessParams.custom_drivetrain_loss_pct,
                  custom_fuel_tank_lbs: sessParams.custom_fuel_tank_lbs,
                  channel_overrides: sessParams.channel_overrides,
                })
              : recomputeSessionWithParams(s.analysisSnapshot, sessParams);

            const rebuilt: StoredGarageSession = {
              ...buildStoredSessionFromAnalysis({
                id: s.id,
                carId: s.carId,
                setupId: s.setupId,
                filename: s.filename,
                fileSizeBytes: s.fileSizeBytes,
                sessionDateIso: s.sessionDateIso,
                dateWasEstimated: s.dateWasEstimated,
                trackNameOverride: s.trackName,
                tireCompound: sessParams.tire_compound || s.tireCompound,
                analysis: nextSnap,
              }),
              included: s.included,
              uploadedAtMs: s.uploadedAtMs,
              hasRawFileSaved: s.hasRawFileSaved,
            };
            rebuiltById.set(s.id, rebuilt);
            void updateGarageSessionMeta(s.id, rebuilt);
          }
          if (solveRunTokenRef.current === token) {
            syncGarageSessions(
              garageSessionsRef.current.map((s) => rebuiltById.get(s.id) || s)
            );
          }
        } finally {
          if (solveRunTokenRef.current === token) {
            setIsLoading(false);
          }
        }
        return;
      }

      // Fast synchronous <5ms physics recompute across sessions
      const updatedSessions = garageSessionsRef.current.map((s) => {
        if (s.carId !== carId) return s;
        const applyWeatherHere =
          isManualWeather &&
          (garageViewMode === 'combined' || !activeGarageSessionId || s.id === activeGarageSessionId);
        const sessParams: SolveParams = {
          ...mergedParams,
          ambient_temp_f: applyWeatherHere ? mergedParams.ambient_temp_f : s.ambientTempF,
          baro_inhg: applyWeatherHere ? mergedParams.baro_inhg : s.baroInhg,
          humidity_pct: applyWeatherHere ? mergedParams.humidity_pct : s.humidityPct,
          wind_speed_mph: applyWeatherHere ? mergedParams.wind_speed_mph : s.windMph,
          wind_dir_deg: applyWeatherHere
            ? mergedParams.wind_dir_deg
            : (s.analysisSnapshot.wind_applied_dir_deg ?? null),
          tire_compound: mergedParams.tire_compound || s.tireCompound,
        };
        const recomputedSnap = recomputeSessionWithParams(s.analysisSnapshot, sessParams);
        const rebuilt: StoredGarageSession = {
          ...buildStoredSessionFromAnalysis({
            id: s.id,
            carId: s.carId,
            setupId: s.setupId,
            filename: s.filename,
            fileSizeBytes: s.fileSizeBytes,
            sessionDateIso: s.sessionDateIso,
            dateWasEstimated: s.dateWasEstimated,
            trackNameOverride: s.trackName,
            tireCompound: sessParams.tire_compound || s.tireCompound,
            analysis: recomputedSnap,
          }),
          included: s.included,
          uploadedAtMs: s.uploadedAtMs,
          hasRawFileSaved: s.hasRawFileSaved,
        };
        void updateGarageSessionMeta(s.id, rebuilt);
        return rebuilt;
      });
      syncGarageSessions(updatedSessions);
    },
    [activeGarageSessionId, garageViewMode, syncGarageCars, syncGarageSessions]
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
        setPrepWeightText(formatWeightNumber(safePatch.scale_weight_lbs, unitSystemRef.current, 0));
      }
      if (safePatch.tire_compound !== undefined) {
        setTireConfirmed(true);
      }
      const merged: SolveParams = { ...paramsRef.current, ...safePatch };
      setParams(merged);
      if (activeGarageCarId) {
        const keys = Object.keys(safePatch);
        const onlyWeight = keys.length === 1 && safePatch.scale_weight_lbs !== undefined;
        if (onlyWeight && safePatch.scale_weight_lbs !== undefined) {
          const nextW = safePatch.scale_weight_lbs;
          const targetCar = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
          if (targetCar) {
            const updatedCar: SavedCarProfile = {
              ...targetCar,
              scaleWeightLbs: nextW,
              updatedAtMs: Date.now(),
            };
            syncGarageCars([
              updatedCar,
              ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
            ]);
            void saveGarageCar(updatedCar);
          }
          const updatedSessions = garageSessionsRef.current.map((s) => {
            if (s.carId !== activeGarageCarId) return s;
            const rescaled = rescaleStoredSessionWeight(s, nextW);
            void updateGarageSessionMeta(s.id, rescaled);
            return rescaled;
          });
          syncGarageSessions(updatedSessions);
        } else {
          void recomputeSavedCarSessionsLive(
            activeGarageCarId,
            merged,
            safePatch,
            isManualWeather
          );
        }
      }
      if (analysis !== null && !stagedFile) {
        if (merged.use_last_upload || merged.preset_id) {
          scheduleParameterRecompute(merged);
        } else if (!activeGarageCarId) {
          setAnalysis((prev) => (prev ? recomputeSessionWithParams(prev, merged) : prev));
        }
      }
    },
    [
      setParams,
      activeGarageCarId,
      syncGarageCars,
      syncGarageSessions,
      recomputeSavedCarSessionsLive,
      analysis,
      stagedFile,
      scheduleParameterRecompute,
    ]
  );

  const handleChangePrepWeightText = useCallback(
    (raw: string) => {
      userEditedWeightRef.current = raw.trim().length > 0;
      setPrepWeightText(raw);
      const parsed = parseUserWeightToLbs(raw, unitSystemRef.current);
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
    const weatherPatch: Partial<SolveParams> = {
      ambient_temp_f: weatherRecognition.ambient_temp_f,
      baro_inhg: weatherRecognition.baro_inhg,
      humidity_pct: weatherRecognition.humidity_pct,
      wind_speed_mph: weatherRecognition.wind_mph ?? 0,
      wind_dir_deg: weatherRecognition.wind_dir_deg ?? null,
    };
    const merged: SolveParams = { ...params, ...weatherPatch };
    setParams(merged);
    if (activeGarageCarId) {
      void recomputeSavedCarSessionsLive(activeGarageCarId, merged, weatherPatch, true);
    }
    if (analysis !== null && !stagedFile && (merged.use_last_upload || merged.preset_id)) {
      scheduleParameterRecompute(merged);
    }
  }, [
    weatherRecognition,
    params,
    activeGarageCarId,
    recomputeSavedCarSessionsLive,
    analysis,
    stagedFile,
    scheduleParameterRecompute,
    setParams,
  ]);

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
          custom_drivetrain_loss_pct: null,
          custom_fuel_tank_lbs: null,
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
            custom_drivetrain_loss_pct: null,
            custom_fuel_tank_lbs: null,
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
          custom_make_model: prev.custom_make_model || null,
          custom_vehicle_category: null,
          custom_drivetrain_loss_pct: null,
          custom_fuel_tank_lbs: null,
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
        custom_drivetrain_loss_pct: null,
        custom_fuel_tank_lbs: null,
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

  const handleSelectCatalogChassis = useCallback(
    (chassis: ChassisProfile) => {
      userEditedAeroRef.current = true;
      setAeroConfirmed(true);
      setAeroAutoDetectedReason(null);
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
        custom_drivetrain_loss_pct: null,
        custom_fuel_tank_lbs: null,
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
    [analysis, stagedFile, tireConfirmed, weightConfirmed, scheduleParameterRecompute, setParams]
  );

  const handleApplyStockOrCustomVehicle = useCallback(
    (opts: {
      makeModel: string;
      category: CustomVehicleCategory;
      baseCdaM2: number;
      effectiveCdaM2: number;
      cdaBoundPct: number;
      drivetrainLossPct: number;
      fuelTankLbs: number;
      suggestedTotalWeightLbs?: number | null;
      overrideLabel: string;
    }) => {
      userEditedAeroRef.current = true;
      setAeroConfirmed(true);
      setAeroAutoDetectedReason(opts.overrideLabel);
      const catOpt = getVehicleCategoryOption(opts.category);
      const cur = paramsRef.current;
      const merged: SolveParams = {
        ...cur,
        chassis_id: 'other',
        target_class: catOpt?.defaultClass || cur.target_class,
        mod_factor: catOpt?.defaultModFactor ?? cur.mod_factor,
        cda_override_m2: opts.effectiveCdaM2,
        cda_bound_pct: opts.cdaBoundPct,
        bound_cda_prior: true,
        use_dynamic_fuel_mass: true,
        vision_override_label: opts.overrideLabel,
        custom_make_model: opts.makeModel,
        custom_vehicle_category: opts.category,
        custom_drivetrain_loss_pct: opts.drivetrainLossPct,
        custom_fuel_tank_lbs: opts.fuelTankLbs,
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
    [analysis, stagedFile, tireConfirmed, weightConfirmed, scheduleParameterRecompute, setParams]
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
          custom_vehicle_category:
            opts.customVehicleCategory || cur.custom_vehicle_category || 'sports_coupe',
          custom_drivetrain_loss_pct:
            opts.customDrivetrainLossPct !== undefined
              ? opts.customDrivetrainLossPct
              : (cur.custom_drivetrain_loss_pct ?? null),
          custom_fuel_tank_lbs:
            opts.customFuelTankLbs !== undefined
              ? opts.customFuelTankLbs
              : (cur.custom_fuel_tank_lbs ?? null),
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
            custom_drivetrain_loss_pct: null,
            custom_fuel_tank_lbs: null,
          };
        }
      }

      let weightPatch: Partial<SolveParams> = {};
      if (
        typeof opts.scaleWeightLbsOverride === 'number' &&
        Number.isFinite(opts.scaleWeightLbsOverride) &&
        opts.scaleWeightLbsOverride >= SCALE_WEIGHT_MIN_LBS &&
        opts.scaleWeightLbsOverride <= SCALE_WEIGHT_MAX_LBS &&
        (opts.forceWeightSync || !userEditedWeightRef.current)
      ) {
        const roundedLbs = Math.round(opts.scaleWeightLbsOverride);
        setPrepWeightText(String(roundedLbs));
        setWeightConfirmed(true);
        weightPatch = { scale_weight_lbs: roundedLbs };
      }

      const merged: SolveParams = {
        ...cur,
        ...chassisPatch,
        ...weightPatch,
        cda_override_m2: opts.cdaOverrideM2,
        cda_bound_pct: opts.cdaBoundPct,
        bound_cda_prior: true,
        vision_override_label: opts.label,
      };
      setParams(merged);

      // If viewing a saved garage car on the results screen, update the saved car & recompute all its sessions live
      if (activeGarageCarId) {
        const targetCar = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
        if (targetCar) {
          const nextDisplayName =
            merged.chassis_id === 'other'
              ? merged.custom_make_model?.trim() || targetCar.displayName
              : chassisList.find((c) => c.id === merged.chassis_id)?.make_model ||
                targetCar.displayName;
          const updatedCar: SavedCarProfile = {
            ...targetCar,
            displayName: nextDisplayName,
            chassisId: merged.chassis_id,
            customMakeModel: merged.custom_make_model ?? null,
            customVehicleCategory: merged.custom_vehicle_category ?? null,
            customDrivetrainLossPct: merged.custom_drivetrain_loss_pct ?? null,
            customFuelTankLbs: merged.custom_fuel_tank_lbs ?? null,
            scaleWeightLbs: merged.scale_weight_lbs,
            targetClass: merged.target_class,
            modFactor: merged.mod_factor,
            cdaOverrideM2: merged.cda_override_m2 ?? null,
            cdaBoundPct: merged.cda_bound_pct ?? 0.14,
            visionOverrideLabel: merged.vision_override_label ?? null,
            updatedAtMs: Date.now(),
          };
          syncGarageCars([
            updatedCar,
            ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
          ]);
          void saveGarageCar(updatedCar);
        }

        const updatedSessions = garageSessionsRef.current.map((s) => {
          if (s.carId !== activeGarageCarId) return s;
          const sessParams: SolveParams = {
            ...merged,
            ambient_temp_f: s.ambientTempF,
            baro_inhg: s.baroInhg,
            humidity_pct: s.humidityPct,
            wind_speed_mph: s.windMph,
            wind_dir_deg: s.analysisSnapshot.wind_applied_dir_deg ?? null,
            tire_compound: s.tireCompound,
          };
          const recomputedSnap = recomputeSessionWithParams(s.analysisSnapshot, sessParams);
          const rebuilt: StoredGarageSession = {
            ...buildStoredSessionFromAnalysis({
              id: s.id,
              carId: s.carId,
              setupId: s.setupId,
              filename: s.filename,
              fileSizeBytes: s.fileSizeBytes,
              sessionDateIso: s.sessionDateIso,
              dateWasEstimated: s.dateWasEstimated,
              trackNameOverride: s.trackName,
              tireCompound: s.tireCompound,
              analysis: recomputedSnap,
            }),
            included: s.included,
            uploadedAtMs: s.uploadedAtMs,
          };
          void updateGarageSessionMeta(s.id, rebuilt);
          return rebuilt;
        });
        syncGarageSessions(updatedSessions);
      }

      if (analysis !== null && !stagedFile) {
        if (merged.use_last_upload || merged.preset_id) {
          scheduleParameterRecompute(merged);
        } else {
          setAnalysis((prev) => (prev ? recomputeSessionWithParams(prev, merged) : prev));
        }
      }
    },
    [
      chassisList,
      activeGarageCarId,
      syncGarageCars,
      syncGarageSessions,
      analysis,
      stagedFile,
      scheduleParameterRecompute,
      setParams,
    ]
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
          ? {
              custom_make_model: null,
              custom_vehicle_category: null,
              custom_drivetrain_loss_pct: null,
              custom_fuel_tank_lbs: null,
            }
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
    async (
      file: File,
      sourceArchiveName?: string | null,
      targetGarageCtx?: StagedTargetGarageContext | null
    ) => {
      const prevReturnCarId = targetGarageCtx?.carId || activeGarageCarId || null;
      solveRunTokenRef.current++;
      batchTokenRef.current++;
      setIsFullPipelineSolving(false);
      setIsLoading(false);
      userPinnedWhpLimitRef.current = false;
      setAiTargetCurve(null);
      setStagedBatchItems([]);
      setBatchSourceArchiveName(sourceArchiveName || null);
      setMatchedStagedCar(null);
      setStagedTargetGarageCtx(targetGarageCtx || null);
      setStagedReturnCarId(prevReturnCarId);
      setAllowEstimatedWeatherForUndated(false);
      setActiveGarageCarId(null);
      setActiveGarageSessionId(null);
      setModShiftNotice(null);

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
        setBatchSourceArchiveName(null);
        setStagedTargetGarageCtx(null);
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
      // (unless explicitly adding telemetry to an active saved car)
      const lockedCar = targetGarageCtx
        ? garageCarsRef.current.find((c) => c.id === targetGarageCtx.carId) || null
        : null;

      userEditedAeroRef.current = Boolean(lockedCar);
      userEditedTireRef.current = Boolean(lockedCar);
      userEditedWeightRef.current = Boolean(lockedCar);
      setSaveAsNewCarOverride(false);
      setCarTag(lockedCar?.carTag || '');
      setSuggestedStockWeightLbs(null);
      setSuggestedStockWeightLabel(null);
      setIsAutoLookingUpLogVehicle(false);
      setShowOptionalPhotoRefiner(false);
      setSharedStagedPhotos([]);
      setShowStagedTelemetryDetails(false);
      setShowMergedLapFilesList(false);
      setShowMissingPrepHighlight(false);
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
      setStagedFormatLabel(
        sourceArchiveName ? `${check.formatLabel} (from ${sourceArchiveName})` : check.formatLabel
      );
      setUploadedFilename(null);
      setAnalysis(null);
      setSolveStages([]);
      setSolveProgressPct(0);
      setSolveElapsedMs(0);
      setSolveTargetLabel(null);
      setZeroShotSchema(null);
      setShowCertificateModal(false);
      setShowEmailDynoModal(false);
      setParams({
        ...DEFAULT_PARAMS,
      });
      if (lockedCar) {
        applySavedCarToPrep(lockedCar);
      }

      triggerWeatherRecognition(() =>
        recognizeWeatherAndCircuitFromFile(file, undefined, frontierConfig, null)
      );
    },
    [
      activeGarageCarId,
      applySavedCarToPrep,
      frontierConfig,
      setParams,
      setStagedTargetGarageCtx,
      triggerWeatherRecognition,
    ]
  );

  const handleStageBatchFiles = useCallback(
    async (
      files: File[],
      sourceArchiveName?: string | null,
      targetGarageCtx?: StagedTargetGarageContext | null
    ) => {
      if (files.length === 0) return;
      if (files.length === 1) {
        await handleStageFile(files[0], sourceArchiveName, targetGarageCtx);
        return;
      }

      const prevReturnCarId = targetGarageCtx?.carId || activeGarageCarId || null;
      const lockedCar = targetGarageCtx
        ? garageCarsRef.current.find((c) => c.id === targetGarageCtx.carId) || null
        : null;

      solveRunTokenRef.current++;
      weatherTokenRef.current++;
      const bToken = ++batchTokenRef.current;
      pendingWeatherPromiseRef.current = null;
      setIsFullPipelineSolving(false);
      setIsLoading(false);
      setIsRecognizingWeather(false);
      setWeatherRecognition(null);
      userPinnedWhpLimitRef.current = false;
      userEditedAeroRef.current = Boolean(lockedCar);
      userEditedTireRef.current = Boolean(lockedCar);
      userEditedWeightRef.current = Boolean(lockedCar);
      setAiTargetCurve(null);
      setBatchSourceArchiveName(sourceArchiveName || null);
      setMatchedStagedCar(null);
      setStagedTargetGarageCtx(targetGarageCtx || null);
      setStagedReturnCarId(prevReturnCarId);
      setAllowEstimatedWeatherForUndated(false);
      setActiveGarageCarId(null);
      setActiveGarageSessionId(null);
      setModShiftNotice(null);
      setSaveAsNewCarOverride(false);
      setCarTag(lockedCar?.carTag || '');
      setSuggestedStockWeightLbs(null);
      setSuggestedStockWeightLabel(null);
      setIsAutoLookingUpLogVehicle(false);
      setShowOptionalPhotoRefiner(false);
      setSharedStagedPhotos([]);
      setShowStagedTelemetryDetails(false);
      setShowMergedLapFilesList(false);
      setShowMissingPrepHighlight(false);
      setAeroConfirmed(false);
      setTireConfirmed(false);
      setWeightConfirmed(false);
      setPrepWeightText('');
      setAeroAutoDetectedReason(null);
      setTireAutoDetectedReason(null);
      setSessionDateOverride('');
      setShowStagedWeatherAdvanced(false);
      setVisionAssessment(null);
      setErrorMsg(null);
      setStagedColumnIssue(null);
      setUploadedFilename(null);
      setAnalysis(null);
      setSolveStages([]);
      setSolveProgressPct(0);
      setSolveElapsedMs(0);
      setSolveTargetLabel(null);
      setZeroShotSchema(null);
      setShowCertificateModal(false);
      setShowEmailDynoModal(false);
      setParams({ ...DEFAULT_PARAMS });
      if (lockedCar) {
        applySavedCarToPrep(lockedCar);
      }

      const initialItems: StagedBatchFileItem[] = files.map((f) => ({
        file: f,
        sha256: '',
        status: 'checking',
        dateOverride: '',
      }));
      setStagedBatchItems(initialItems);
      setStagedFile(files[0]);
      setStagedFormatLabel(
        sourceArchiveName
          ? `ZIP Batch (${files.length} files from ${sourceArchiveName})`
          : `Batch (${files.length} files)`
      );

      const savedGarageHashes = new Set<string>(
        garageSessionsRef.current
          .filter((s) => !targetGarageCtx || s.setupId === targetGarageCtx.setupId)
          .map((s) => s.id)
      );
      const batchSeenHashes = new Set<string>();
      const alreadySavedIndices = new Set<number>();
      const workingItems: StagedBatchFileItem[] = [...initialItems];

      const CHUNK_SIZE = 3;
      for (let start = 0; start < files.length; start += CHUNK_SIZE) {
        if (batchTokenRef.current !== bToken) return;
        const end = Math.min(files.length, start + CHUNK_SIZE);
        const sliceIndices: number[] = [];
        for (let i = start; i < end; i++) sliceIndices.push(i);

        await Promise.all(
          sliceIndices.map(async (idx) => {
            const f = files[idx];
            const vCheck = await validateTelemetryFile(f);
            if (!vCheck.valid) {
              workingItems[idx] = {
                file: f,
                sha256: '',
                status: 'skipped',
                skipReason: vCheck.error || 'Unsupported or empty file',
                dateOverride: '',
              };
              return;
            }
            const sha = await computeFileSha256Hex(f);
            if (batchSeenHashes.has(sha)) {
              workingItems[idx] = {
                file: f,
                sha256: sha,
                status: 'duplicate',
                skipReason: 'Duplicate copy in this upload',
                dateOverride: '',
              };
              return;
            }
            batchSeenHashes.add(sha);

            const [readyInfo, wRec] = await Promise.all([
              checkStagedTelemetryReadiness(f).catch(() => null),
              recognizeWeatherAndCircuitFromFile(f, undefined, frontierConfig, null).catch(() => null),
            ]);

            if (!readyInfo || !readyInfo.ready) {
              workingItems[idx] = {
                file: f,
                sha256: sha,
                status: 'skipped',
                skipReason: 'Missing required speed or GPS columns',
                inspection: readyInfo,
                weatherRec: wRec,
                dateOverride: '',
              };
              return;
            }
            if (readyInfo.wotSufficient === false) {
              workingItems[idx] = {
                file: f,
                sha256: sha,
                status: 'skipped',
                skipReason:
                  readyInfo.sampleRateTooLowError ||
                  'Not enough clean full-throttle straightaway data',
                inspection: readyInfo,
                weatherRec: wRec,
                dateOverride: '',
              };
              return;
            }

            if (savedGarageHashes.has(sha)) {
              alreadySavedIndices.add(idx);
            }
            workingItems[idx] = {
              file: f,
              sha256: sha,
              status: 'ready',
              inspection: readyInfo,
              weatherRec: wRec,
              dateOverride: '',
            };
          })
        );

        if (batchTokenRef.current !== bToken) return;
        setStagedBatchItems([...workingItems]);
        await sleepMs(0);
      }

      if (batchTokenRef.current !== bToken) return;

      // If at least one brand-new ready session is present alongside already-saved sessions, skip re-solving
      // the already-saved ones (they combine automatically). If ALL ready sessions were already saved (e.g.
      // re-uploading the same ZIP after Reset), keep them ready so re-running works seamlessly.
      const brandNewReadyCount = workingItems.filter(
        (it, idx) => it.status === 'ready' && !alreadySavedIndices.has(idx)
      ).length;
      const resolvedItems: StagedBatchFileItem[] =
        brandNewReadyCount >= 1 && alreadySavedIndices.size > 0
          ? workingItems.map((it, idx) =>
              alreadySavedIndices.has(idx)
                ? {
                    ...it,
                    status: 'duplicate',
                    skipReason: 'Already saved in My Cars (included automatically)',
                  }
                : it
            )
          : workingItems;

      setStagedBatchItems(resolvedItems);

      const firstReady =
        resolvedItems.find((it) => it.status === 'ready') ||
        resolvedItems.find((it) => Boolean(it.inspection?.ready));
      if (firstReady) {
        lastUploadedFileRef.current = firstReady.file;
        setStagedFile(firstReady.file);
        if (firstReady.inspection) {
          setStagedReadiness({
            file: firstReady.file,
            overrides: undefined,
            info: firstReady.inspection,
          });
          if (!lockedCar) {
            const savedMatch = matchInspectionToSavedCar(
              firstReady.inspection,
              garageCarsRef.current
            );
            if (savedMatch) {
              applySavedCarToPrep(savedMatch);
            } else {
              const patch: Partial<SolveParams> = {};
              const batchVehQuery = (
                firstReady.inspection.inferredVehicleQuery ||
                firstReady.inspection.vehicleHeaderHint ||
                ''
              ).trim();
              if (firstReady.inspection.autoDetectedChassisId) {
                const mc = chassisList.find(
                  (c) => c.id === firstReady.inspection!.autoDetectedChassisId
                );
                if (mc) {
                  setAeroConfirmed(true);
                  setAeroAutoDetectedReason(
                    firstReady.inspection.autoDetectReason || 'Auto-detected from telemetry'
                  );
                  patch.chassis_id = mc.id;
                  patch.target_class = mc.default_class;
                  patch.mod_factor = mc.default_mod_factor;
                  patch.cda_bound_pct = mc.default_cda_bound_pct ?? 0.14;
                }
              } else if (batchVehQuery.length >= 2) {
                patch.chassis_id = 'other';
                patch.custom_make_model = batchVehQuery;
                if (!isMakeOnlyAmbiguousQuery(batchVehQuery)) {
                  setIsAutoLookingUpLogVehicle(true);
                  void lookupStockVehicleSpecs(batchVehQuery, frontierConfig)
                    .then((spec) => {
                      if (batchTokenRef.current !== bToken || userEditedAeroRef.current) return;
                      if (!spec.recognized) return;
                      const catOpt = getVehicleCategoryOption(spec.vehicle_category);
                      const estWt =
                        spec.curb_weight_lbs > 1000
                          ? Math.round(spec.curb_weight_lbs + DEFAULT_DRIVER_GEAR_WEIGHT_LBS)
                          : null;
                      setSuggestedStockWeightLbs(estWt);
                      setSuggestedStockWeightLabel(
                        estWt ? `${spec.canonical_name} curb + driver` : null
                      );
                      setAeroConfirmed(true);
                      setAeroAutoDetectedReason(
                        firstReady.inspection?.autoDetectReason ||
                          'Auto-detected from telemetry log'
                      );
                      setParams((prev) => ({
                        ...prev,
                        chassis_id: 'other',
                        target_class: catOpt?.defaultClass || prev.target_class,
                        mod_factor: catOpt?.defaultModFactor ?? prev.mod_factor,
                        cda_override_m2: spec.stock_cda_m2,
                        cda_bound_pct: STOCK_SPEC_CDA_BOUND_PCT,
                        bound_cda_prior: true,
                        use_dynamic_fuel_mass: true,
                        vision_override_label: `${spec.canonical_name} — Stock Aero (Windows Up)`,
                        custom_make_model: spec.canonical_name,
                        custom_vehicle_category: spec.vehicle_category,
                        custom_drivetrain_loss_pct: spec.drivetrain_loss_pct,
                        custom_fuel_tank_lbs: spec.fuel_tank_lbs,
                      }));
                    })
                    .catch(() => {
                      // Leave unconfirmed so user is prompted to refine Year/Make/Model & run AI Lookup
                    })
                    .finally(() => {
                      if (batchTokenRef.current === bToken) {
                        setIsAutoLookingUpLogVehicle(false);
                      }
                    });
                }
              }
              if (firstReady.inspection.autoDetectedTireCompound) {
                setTireConfirmed(true);
                patch.tire_compound = firstReady.inspection.autoDetectedTireCompound;
              }
              if (Object.keys(patch).length > 0) {
                setParams((prev) => ({ ...prev, ...patch }));
              }
            }
          }
        }
        if (firstReady.weatherRec) {
          setWeatherRecognition(firstReady.weatherRec);
        }
      }
    },
    [
      activeGarageCarId,
      applySavedCarToPrep,
      chassisList,
      frontierConfig,
      handleStageFile,
      setParams,
      setStagedTargetGarageCtx,
    ]
  );

  const handleIncomingTelemetryFiles = useCallback(
    async (rawFiles: File[], targetGarageCtx?: StagedTargetGarageContext | null) => {
      if (rawFiles.length === 0) return;
      if (rawFiles.some((f) => f.name.trim().toLowerCase().endsWith('.zip'))) {
        await sleepMs(0);
      }
      const expanded = await expandUploadedTelemetryFiles(rawFiles);
      if (expanded.files.length > 1) {
        await handleStageBatchFiles(expanded.files, expanded.sourceArchiveName, targetGarageCtx);
      } else if (expanded.files.length === 1) {
        await handleStageFile(expanded.files[0], expanded.sourceArchiveName, targetGarageCtx);
      }
    },
    [handleStageBatchFiles, handleStageFile]
  );

  const handleChangeBatchItemDate = useCallback(
    async (sha256: string, nextDate: string) => {
      setStagedBatchItems((prev) =>
        prev.map((it) => (it.sha256 === sha256 ? { ...it, dateOverride: nextDate } : it))
      );
      if (/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
        const target = stagedBatchItems.find((it) => it.sha256 === sha256);
        if (target) {
          const updatedRec = await recognizeWeatherAndCircuitFromFile(
            target.file,
            undefined,
            frontierConfig,
            nextDate
          ).catch(() => null);
          if (updatedRec) {
            setStagedBatchItems((prev) =>
              prev.map((it) => (it.sha256 === sha256 ? { ...it, weatherRec: updatedRec } : it))
            );
          }
        }
      }
    },
    [stagedBatchItems, frontierConfig]
  );

  const handleChangeSessionDate = useCallback(
    (nextDate: string) => {
      setSessionDateOverride(nextDate);
      const targetFile = stagedFile || lastUploadedFileRef.current;
      const presetId = paramsRef.current.preset_id;
      let geoSeed = !targetFile && presetId ? getPresetGeoSeed(presetId) : null;

      // Also support live date -> historical weather re-sync on reopened Saved Cars
      if (!targetFile && !geoSeed && activeGarageCarId) {
        const activeSess =
          garageSessionsRef.current.find((s) => s.id === activeGarageSessionId) ||
          garageSessionsRef.current.find((s) => s.carId === activeGarageCarId);
        const firstMapPt = activeSess?.analysisSnapshot?.track_map?.[0];
        if (
          firstMapPt &&
          Number.isFinite(firstMapPt.lat_deg) &&
          Number.isFinite(firstMapPt.lon_deg)
        ) {
          geoSeed = {
            latDeg: firstMapPt.lat_deg,
            lonDeg: firstMapPt.lon_deg,
            altitudeM: firstMapPt.altitude_m || 50,
            trackLengthM: activeSess!.analysisSnapshot.track_length_m || 4000,
            sessionTimestampUtc: activeSess!.sessionDateIso
              ? `${activeSess!.sessionDateIso}T20:00:00Z`
              : '2025-06-15T20:00:00Z',
          };
        }
      }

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
        if (rec && !manualWeatherPinnedRef.current && analysis !== null && !stagedFile) {
          const weatherPatch: Partial<SolveParams> = {
            ambient_temp_f: rec.ambient_temp_f,
            baro_inhg: rec.baro_inhg,
            humidity_pct: rec.humidity_pct,
            wind_speed_mph: rec.wind_mph ?? 0,
            wind_dir_deg: rec.wind_dir_deg ?? null,
          };
          const merged = { ...paramsRef.current, ...weatherPatch };
          setParams(merged);
          if (activeGarageCarId) {
            void recomputeSavedCarSessionsLive(activeGarageCarId, merged, weatherPatch, true);
          }
          if (paramsRef.current.use_last_upload || paramsRef.current.preset_id) {
            scheduleParameterRecompute(merged);
          }
        }
      });
    },
    [
      stagedFile,
      activeGarageCarId,
      activeGarageSessionId,
      analysis,
      frontierConfig,
      triggerWeatherRecognition,
      recomputeSavedCarSessionsLive,
      scheduleParameterRecompute,
      setParams,
    ]
  );

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      solveRunTokenRef.current++;
      batchTokenRef.current++;
      setIsFullPipelineSolving(false);
      setIsLoading(false);
      setErrorMsg(null);
      setStagedColumnIssue(null);
      userPinnedWhpLimitRef.current = false;
      lastUploadedFileRef.current = null;
      setSessionDateOverride('');
      setShowStagedWeatherAdvanced(false);
      setAiTargetCurve(null);
      setStagedBatchItems([]);
      setBatchSourceArchiveName(null);
      setMatchedStagedCar(null);
      setStagedTargetGarageCtx(null);
      setStagedReturnCarId(null);
      setAllowEstimatedWeatherForUndated(false);
      setActiveGarageCarId(null);
      setActiveGarageSessionId(null);
      setModShiftNotice(null);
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
      setShowEmailDynoModal(false);

      userEditedAeroRef.current = false;
      userEditedTireRef.current = false;
      userEditedWeightRef.current = false;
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
    [chassisList, frontierConfig, triggerWeatherRecognition, setParams, setStagedTargetGarageCtx]
  );

  const handleQuickRunPreset = useCallback(
    async (presetId: string) => {
      batchTokenRef.current++;
      userPinnedWhpLimitRef.current = false;
      setAiTargetCurve(null);
      setStagedBatchItems([]);
      setBatchSourceArchiveName(null);
      setMatchedStagedCar(null);
      setStagedTargetGarageCtx(null);
      setStagedReturnCarId(null);
      setAllowEstimatedWeatherForUndated(false);
      setActiveGarageCarId(null);
      setActiveGarageSessionId(null);
      setModShiftNotice(null);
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
    [
      params,
      presets,
      frontierConfig,
      triggerWeatherRecognition,
      executeFullVariableSolve,
      setParams,
      setStagedTargetGarageCtx,
    ]
  );

  // 1-Click Sample Session Runner from Initial Upload Screen (auto-fills chassis, tire & factory weight)
  const handleQuickRunSampleFromHome = useCallback(
    async (presetId: string) => {
      if (!presetId) return;
      batchTokenRef.current++;
      userPinnedWhpLimitRef.current = false;
      setAiTargetCurve(null);
      setStagedBatchItems([]);
      setBatchSourceArchiveName(null);
      setMatchedStagedCar(null);
      setStagedTargetGarageCtx(null);
      setStagedReturnCarId(null);
      setAllowEstimatedWeatherForUndated(false);
      setActiveGarageCarId(null);
      setActiveGarageSessionId(null);
      setModShiftNotice(null);
      setStagedFile(null);
      setStagedFormatLabel(null);
      setUploadedFilename(null);
      setErrorMsg(null);
      setStagedColumnIssue(null);

      const presetSummary = getPresetInspectionSummary(presetId);
      const matchedChassis =
        chassisList.find((c) => c.id === presetSummary?.autoDetectedChassisId) || FALLBACK_CHASSIS;
      const autoTire = presetSummary?.autoDetectedTireCompound || 'r_comp_200tw';
      const defaultWeight = matchedChassis.default_weight_lbs || 3095;

      setAeroConfirmed(true);
      setTireConfirmed(true);
      setWeightConfirmed(true);
      setPrepWeightText(formatWeightNumber(defaultWeight, unitSystemRef.current, 0));
      setAeroAutoDetectedReason(
        presetSummary?.autoDetectReason || 'Sample telemetry profile'
      );
      setTireAutoDetectedReason('Sample telemetry tire profile');

      const next: SolveParams = {
        ...DEFAULT_PARAMS,
        preset_id: presetId,
        use_last_upload: false,
        chassis_id: matchedChassis.id,
        target_class: matchedChassis.default_class,
        mod_factor: matchedChassis.default_mod_factor,
        cda_bound_pct: matchedChassis.default_cda_bound_pct ?? 0.14,
        scale_weight_lbs: defaultWeight,
        tire_compound: autoTire,
      };
      setParams(next);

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

      const presetMeta = presets.find((p) => p.id === presetId);
      usabilityLogger.trackFunnel('sample_quick_run_1click', presetId);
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
    [
      chassisList,
      presets,
      frontierConfig,
      triggerWeatherRecognition,
      executeFullVariableSolve,
      setParams,
      setStagedTargetGarageCtx,
    ]
  );

  const resolveOrCreateSavedCar = useCallback(
    (
      effective: SolveParams,
      solvedRes: AnalysisResponse,
      headerHints: Array<string | null | undefined>
    ): SavedCarProfile => {
      const cleanHints = Array.from(
        new Set(
          headerHints
            .map((h) => (h || '').trim().toLowerCase())
            .filter((h) => h.length >= 3)
        )
      );
      const primaryHintRaw = headerHints.map((h) => (h || '').trim()).find((h) => h.length >= 3);
      const displayName =
        effective.chassis_id === 'other'
          ? effective.custom_make_model?.trim() ||
            primaryHintRaw ||
            solvedRes.chassis.make_model ||
            'Custom Track Car'
          : solvedRes.chassis.make_model || solvedRes.chassis.name;

      const gearSig = (solvedRes.gear_clusters || [])
        .filter((gc) => gc.gear === 3 || gc.gear === 4 || gc.gear === 5)
        .sort((a, b) => a.gear - b.gear)
        .map((gc) => gc.rpm_per_kmh);

      const lockedCtx = stagedTargetGarageCtxRef.current;
      const lockedExisting = lockedCtx
        ? garageCarsRef.current.find((c) => c.id === lockedCtx.carId) || null
        : null;
      const cleanCarTag = carTag.trim() || null;

      let existing: SavedCarProfile | null = null;
      if (!saveAsNewCarOverride) {
        existing =
          lockedExisting && lockedExisting.chassisId === effective.chassis_id
            ? lockedExisting
            : matchedStagedCar && matchedStagedCar.chassisId === effective.chassis_id
              ? garageCarsRef.current.find((c) => c.id === matchedStagedCar.id) || matchedStagedCar
              : null;

        if (!existing) {
          existing =
            garageCarsRef.current.find((c) => {
              if (c.chassisId !== effective.chassis_id) return false;
              const existingTag = (c.carTag || '').trim().toLowerCase();
              const incomingTag = (cleanCarTag || '').toLowerCase();
              if (existingTag && incomingTag && existingTag !== incomingTag) return false;
              if (!existingTag && incomingTag) return false;
              if (effective.chassis_id === 'other') {
                return c.displayName.toLowerCase() === displayName.toLowerCase();
              }
              return true;
            }) || null;
        }
      }

      const now = Date.now();
      if (existing) {
        const mergedHints = Array.from(new Set([...existing.vehicleHeaderHints, ...cleanHints]));
        const resolvedSetupId =
          lockedCtx &&
          existing.id === lockedCtx.carId &&
          existing.setups.some((st) => st.id === lockedCtx.setupId)
            ? lockedCtx.setupId
            : existing.activeSetupId;
        return {
          ...existing,
          displayName,
          carTag: cleanCarTag ?? existing.carTag ?? null,
          customMakeModel: effective.custom_make_model ?? existing.customMakeModel,
          customVehicleCategory: effective.custom_vehicle_category ?? existing.customVehicleCategory,
          customDrivetrainLossPct:
            effective.custom_drivetrain_loss_pct ?? existing.customDrivetrainLossPct ?? null,
          customFuelTankLbs:
            effective.custom_fuel_tank_lbs ?? existing.customFuelTankLbs ?? null,
          scaleWeightLbs: effective.scale_weight_lbs,
          tireCompound: effective.tire_compound || existing.tireCompound || 'r_comp_200tw',
          targetClass: effective.target_class,
          modFactor: effective.mod_factor,
          cdaOverrideM2: effective.cda_override_m2 ?? null,
          cdaBoundPct: effective.cda_bound_pct ?? existing.cdaBoundPct,
          visionOverrideLabel: effective.vision_override_label ?? null,
          vehicleHeaderHints: mergedHints,
          gearSignature: gearSig.length >= 2 ? gearSig : existing.gearSignature,
          activeSetupId: resolvedSetupId,
          updatedAtMs: now,
        };
      }

      const setupId = 'setup_1';
      return {
        id: `car_${now}_${Math.random().toString(36).slice(2, 7)}`,
        displayName,
        carTag: cleanCarTag,
        chassisId: effective.chassis_id,
        customMakeModel: effective.custom_make_model ?? null,
        customVehicleCategory: effective.custom_vehicle_category ?? null,
        customDrivetrainLossPct: effective.custom_drivetrain_loss_pct ?? null,
        customFuelTankLbs: effective.custom_fuel_tank_lbs ?? null,
        scaleWeightLbs: effective.scale_weight_lbs,
        tireCompound: effective.tire_compound || 'r_comp_200tw',
        targetClass: effective.target_class,
        modFactor: effective.mod_factor,
        cdaOverrideM2: effective.cda_override_m2 ?? null,
        cdaBoundPct: effective.cda_bound_pct ?? 0.14,
        visionOverrideLabel: effective.vision_override_label ?? null,
        vehicleHeaderHints: cleanHints,
        gearSignature: gearSig,
        setups: [{ id: setupId, name: 'Setup 1', createdAtMs: now }],
        activeSetupId: setupId,
        updatedAtMs: now,
      };
    },
    [matchedStagedCar, saveAsNewCarOverride, carTag]
  );

  const handleRun = useCallback(async () => {
    if (!aeroConfirmed || !tireConfirmed || !weightConfirmed || !dateConfirmed) {
      return;
    }

    // Multi-file batch upload path: solve each ready session on its own track grade map & historical weather
    if (isMultiFileBatch && readyBatchItems.length >= 1) {
      const itemsToSolve = [...readyBatchItems];
      const totalBytes = itemsToSolve.reduce((acc, it) => acc + it.file.size, 0);
      const batchRunLabel =
        itemsToSolve.length === 1
          ? itemsToSolve[0].file.name
          : batchSourceArchiveName
            ? `${batchSourceArchiveName} (${itemsToSolve.length} Track Sessions)`
            : `Batch (${itemsToSolve.length} Track Sessions)`;

      let commitCallback: (() => void) | null = null;
      await executeFullVariableSolve(
        async () => {
          const activeToken = solveRunTokenRef.current;
          const baseEffective = { ...paramsRef.current };
          const solvedRecords: Array<{
            item: StagedBatchFileItem;
            res: AnalysisResponse;
            rawBytes: Uint8Array;
            sessionDateIso: string | null;
            dateWasEstimated: boolean;
            circuitName: string | null;
          }> = [];

          for (const item of itemsToSolve) {
            if (solveRunTokenRef.current !== activeToken) {
              throw new Error('Cancelled');
            }
            let rec = item.weatherRec || null;
            const cleanOverride = /^\d{4}-\d{2}-\d{2}$/.test(item.dateOverride.trim())
              ? item.dateOverride.trim()
              : null;
            if (cleanOverride && rec?.session_local_ymd !== cleanOverride) {
              rec =
                (await recognizeWeatherAndCircuitFromFile(
                  item.file,
                  baseEffective.channel_overrides,
                  frontierConfig,
                  cleanOverride
                ).catch(() => rec)) || rec;
            }
            const itemTempF = rec?.ambient_temp_f ?? baseEffective.ambient_temp_f;
            const itemBaro = rec?.baro_inhg ?? baseEffective.baro_inhg;
            const itemHum = rec?.humidity_pct ?? baseEffective.humidity_pct;
            const itemWindMph = rec ? (rec.wind_mph ?? 0) : (baseEffective.wind_speed_mph ?? 0);
            const itemWindDir = rec ? (rec.wind_dir_deg ?? null) : (baseEffective.wind_dir_deg ?? null);

            const res = await uploadTelemetryFile(item.file, {
              chassis_id: baseEffective.chassis_id,
              target_class: baseEffective.target_class,
              scale_weight_lbs: baseEffective.scale_weight_lbs,
              mod_factor: baseEffective.mod_factor,
              ambient_temp_f: itemTempF,
              baro_inhg: itemBaro,
              humidity_pct: itemHum,
              wind_speed_mph: itemWindMph,
              wind_dir_deg: itemWindDir,
              lap_window_mode: baseEffective.lap_window_mode,
              lap_range_start: baseEffective.lap_range_start,
              lap_range_end: baseEffective.lap_range_end,
              filing_mode: baseEffective.filing_mode,
              bound_cda_prior: baseEffective.bound_cda_prior,
              use_dynamic_fuel_mass: baseEffective.use_dynamic_fuel_mass,
              tire_compound: baseEffective.tire_compound,
              cda_override_m2: baseEffective.cda_override_m2,
              cda_bound_pct: baseEffective.cda_bound_pct,
              vision_override_label: baseEffective.vision_override_label,
              custom_make_model: baseEffective.custom_make_model,
              custom_vehicle_category: baseEffective.custom_vehicle_category,
              custom_drivetrain_loss_pct: baseEffective.custom_drivetrain_loss_pct,
              custom_fuel_tank_lbs: baseEffective.custom_fuel_tank_lbs,
              channel_overrides: baseEffective.channel_overrides,
            });
            const rawBytes = new Uint8Array(await item.file.arrayBuffer());
            const detectedYmd =
              cleanOverride ||
              (!rec?.telemetry_omits_date
                ? rec?.session_local_ymd || rec?.session_timestamp_utc?.slice(0, 10) || null
                : null);
            const dateWasEstimated = !detectedYmd;
            solvedRecords.push({
              item,
              res,
              rawBytes,
              sessionDateIso: detectedYmd,
              dateWasEstimated,
              circuitName: rec?.circuit_name || null,
            });
            await sleepMs(0);
          }

          let car = resolveOrCreateSavedCar(
            baseEffective,
            solvedRecords[0].res,
            solvedRecords.map((r) => r.item.inspection?.vehicleHeaderHint)
          );

          const newBatchIds = new Set(solvedRecords.map((r) => r.item.sha256));
          const existingIncluded = garageSessionsRef.current.filter(
            (s) => s.carId === car.id && s.setupId === car.activeSetupId && s.included && !newBatchIds.has(s.id)
          );

          let batchSessions: StoredGarageSession[] = solvedRecords.map((rec) =>
            buildStoredSessionFromAnalysis({
              id: rec.item.sha256,
              carId: car.id,
              setupId: car.activeSetupId,
              filename: formatTelemetryFileDisplayName(rec.item.file),
              fileSizeBytes: rec.item.file.size,
              sessionDateIso: rec.sessionDateIso,
              dateWasEstimated: rec.dateWasEstimated,
              trackNameOverride: rec.circuitName,
              tireCompound: baseEffective.tire_compound || 'r_comp_200tw',
              analysis: rec.res,
            })
          );

          let nextNotice: ModShiftNotice | null = null;
          let nextViewMode: GarageResultViewMode = 'combined';

          if (
            existingIncluded.length === 0 &&
            batchSessions.length >= 2 &&
            !(stagedTargetGarageCtxRef.current && car.setups.length > 1)
          ) {
            const split = detectBatchSetupSplit(batchSessions);
            if (split?.splitDetected) {
              const s1 = car.setups.find((st) => st.id === car.activeSetupId) ||
                car.setups[0] || {
                  id: 'setup_1',
                  name: 'Setup 1',
                  createdAtMs: Date.now(),
                };
              const s2 = {
                id: `setup_${Date.now()}_2`,
                name: `Setup ${car.setups.length + 1}`,
                createdAtMs: Date.now() + 1,
              };
              car = {
                ...car,
                setups: [s1, ...car.setups.filter((st) => st.id !== s1.id), s2],
                activeSetupId: s2.id,
              };
              const g2Set = new Set(split.group2Ids);
              batchSessions = batchSessions.map((bs) => ({
                ...bs,
                setupId: g2Set.has(bs.id) ? s2.id : s1.id,
                included: true,
              }));
              nextNotice = {
                kind: 'batch_auto_split',
                deltaWhp: split.deltaWhp,
                deltaPct: split.deltaPct,
                splitDateLabel: split.splitDateIso,
                undatedSplit: split.undatedSplit,
                setup1Id: s1.id,
                setup2Id: s2.id,
                setup1Count: split.group1Ids.length,
                setup2Count: split.group2Ids.length,
                setup1Whp: split.group1MeanWhp,
                setup2Whp: split.group2MeanWhp,
              };
            }
          } else if (existingIncluded.length >= 1 && batchSessions.length === 1) {
            const singleCand = batchSessions[0];
            const { deltaPct, deltaWhp } = compareSessionAgainstGroupPct(
              singleCand,
              existingIncluded
            );
            if (Math.abs(deltaPct) >= 6.0 && Math.abs(deltaWhp) >= 12.0) {
              batchSessions = [{ ...singleCand, included: false }];
              nextViewMode = 'single';
              nextNotice = {
                kind: 'single_upload_shift',
                deltaWhp,
                deltaPct,
                sessionId: singleCand.id,
              };
            }
          } else if (existingIncluded.length >= 1 && batchSessions.length >= 2) {
            const oldMean =
              existingIncluded.reduce((a, s) => a + s.peakWhpSae, 0) / existingIncluded.length;
            const newMean =
              batchSessions.reduce((a, s) => a + s.peakWhpSae, 0) / batchSessions.length;
            const dWhp = newMean - oldMean;
            const dPct = (dWhp / Math.max(oldMean, 1)) * 100;
            if (Math.abs(dPct) >= 6.5 && Math.abs(dWhp) >= 12.0) {
              const prevSetupId = car.activeSetupId;
              const sNew = {
                id: `setup_${Date.now()}_b`,
                name: `Setup ${car.setups.length + 1}`,
                createdAtMs: Date.now(),
              };
              car = {
                ...car,
                setups: [...car.setups, sNew],
                activeSetupId: sNew.id,
              };
              batchSessions = batchSessions.map((bs) => ({ ...bs, setupId: sNew.id }));
              nextNotice = {
                kind: 'batch_auto_split',
                deltaWhp: Number(dWhp.toFixed(1)),
                deltaPct: Number(dPct.toFixed(1)),
                splitDateLabel: batchSessions[0].sessionDateIso,
                undatedSplit: false,
                setup1Id: prevSetupId,
                setup2Id: sNew.id,
                setup1Count: existingIncluded.length,
                setup2Count: batchSessions.length,
                setup1Whp: Number(oldMean.toFixed(1)),
                setup2Whp: Number(newMean.toFixed(1)),
              };
            }
          }

          await saveGarageCar(car);
          for (let i = 0; i < batchSessions.length; i++) {
            const gzBytes = await saveGarageSession(batchSessions[i], solvedRecords[i].rawBytes);
            batchSessions[i] = {
              ...batchSessions[i],
              hasRawFileSaved: Boolean(gzBytes && gzBytes.byteLength > 0),
            };
            if (archiveLogsConsent) {
              void archiveTelemetryLogSubmission({
                file: solvedRecords[i].item.file,
                fileSha256Hex: solvedRecords[i].item.sha256,
                gzippedBytes: gzBytes,
                analysis: solvedRecords[i].res,
                resolvedMakeModel: car.displayName,
                catalogChassisId: baseEffective.chassis_id,
                tireCompound: baseEffective.tire_compound,
              });
            }
          }

          const mergedSessions = [
            ...garageSessionsRef.current.filter((s) => !newBatchIds.has(s.id)),
            ...batchSessions,
          ];
          const activeSetupPool = mergedSessions.filter(
            (s) => s.carId === car.id && s.setupId === car.activeSetupId && s.included
          );
          const anchorSess =
            nextViewMode === 'single'
              ? batchSessions[batchSessions.length - 1]
              : activeSetupPool[activeSetupPool.length - 1] || batchSessions[batchSessions.length - 1];
          const finalViewMode: GarageResultViewMode =
            nextViewMode === 'single' || activeSetupPool.length < 2 ? 'single' : 'combined';
          const combinedRes =
            finalViewMode === 'combined'
              ? buildCombinedAnalysisResponse(activeSetupPool, anchorSess)
              : anchorSess.analysisSnapshot;

          commitCallback = () => {
            syncGarageCars([car, ...garageCarsRef.current.filter((c) => c.id !== car.id)]);
            syncGarageSessions(mergedSessions);
            setActiveGarageCarId(car.id);
            setActiveGarageSessionId(anchorSess.id);
            setGarageViewMode(finalViewMode);
            setModShiftNotice(nextNotice);
            setUploadedFilename(
              activeSetupPool.length >= 2
                ? `${car.displayName} (${activeSetupPool.length} sessions)`
                : anchorSess.filename
            );
            setStagedBatchItems([]);
            setBatchSourceArchiveName(null);
            setStagedFile(null);
            setStagedFormatLabel(null);
            setMatchedStagedCar(null);
            setStagedTargetGarageCtx(null);
            setStagedReturnCarId(null);
            setParams((prev) => ({
              ...prev,
              preset_id: undefined,
              use_last_upload: solvedRecords.length === 1,
            }));
          };

          return combinedRes || solvedRecords[solvedRecords.length - 1].res;
        },
        batchRunLabel,
        totalBytes,
        () => {
          if (commitCallback) commitCallback();
        }
      );
      return;
    }

    if (stagedFile) {
      const fileToRun = stagedFile;
      let commitSingleCallback: (() => void) | null = null;
      await executeFullVariableSolve(
        async () => {
          let awaitedRec: CircuitWeatherRecognition | null = weatherRecognition;
          let weatherPatch: Partial<SolveParams> = {};
          if (pendingWeatherPromiseRef.current && !manualWeatherPinnedRef.current) {
            const awaited = await pendingWeatherPromiseRef.current;
            if (awaited) {
              awaitedRec = awaited;
              if (!manualWeatherPinnedRef.current) {
                weatherPatch = {
                  ambient_temp_f: awaited.ambient_temp_f,
                  baro_inhg: awaited.baro_inhg,
                  humidity_pct: awaited.humidity_pct,
                  wind_speed_mph: awaited.wind_mph ?? 0,
                  wind_dir_deg: awaited.wind_dir_deg ?? null,
                };
              }
            }
          }
          const effective = { ...paramsRef.current, ...weatherPatch };
          const [singleRes, sha, rawBuf] = await Promise.all([
            uploadTelemetryFile(fileToRun, {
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
              custom_drivetrain_loss_pct: effective.custom_drivetrain_loss_pct,
              custom_fuel_tank_lbs: effective.custom_fuel_tank_lbs,
              channel_overrides: effective.channel_overrides,
            }),
            computeFileSha256Hex(fileToRun),
            fileToRun.arrayBuffer(),
          ]);

          // Ephemeral Tech / Class Inspection mode: do not pollute or overwrite personal My Cars garage
          if (workspaceModeRef.current === 'tech_inspect') {
            if (archiveLogsConsent) {
              void archiveTelemetryLogSubmission({
                file: fileToRun,
                fileSha256Hex: sha,
                analysis: singleRes,
                resolvedMakeModel:
                  effective.chassis_id === 'other'
                    ? effective.custom_make_model?.trim() || 'Inspected Car'
                    : singleRes.chassis.make_model || singleRes.chassis.name,
                catalogChassisId: effective.chassis_id,
                tireCompound: effective.tire_compound,
              });
            }
            commitSingleCallback = () => {
              setActiveGarageCarId(null);
              setActiveGarageSessionId(null);
              setGarageViewMode('single');
              setModShiftNotice(null);
              setUploadedFilename(formatTelemetryFileDisplayName(fileToRun));
              setStagedFile(null);
              setStagedFormatLabel(null);
              setMatchedStagedCar(null);
              setStagedTargetGarageCtx(null);
              setStagedReturnCarId(null);
              setParams((prev) => ({
                ...prev,
                preset_id: undefined,
                use_last_upload: true,
              }));
            };
            return singleRes;
          }

          const car = resolveOrCreateSavedCar(effective, singleRes, [
            stagedReadiness?.info?.vehicleHeaderHint,
          ]);
          const cleanDateOverride = /^\d{4}-\d{2}-\d{2}$/.test(sessionDateOverride.trim())
            ? sessionDateOverride.trim()
            : null;
          const resolvedDateIso =
            cleanDateOverride ||
            (!awaitedRec?.telemetry_omits_date
              ? awaitedRec?.session_local_ymd ||
                awaitedRec?.session_timestamp_utc?.slice(0, 10) ||
                null
              : null);
          const dateWasEstimated = !resolvedDateIso;

          let stored = buildStoredSessionFromAnalysis({
            id: sha,
            carId: car.id,
            setupId: car.activeSetupId,
            filename: formatTelemetryFileDisplayName(fileToRun),
            fileSizeBytes: fileToRun.size,
            sessionDateIso: resolvedDateIso,
            dateWasEstimated,
            trackNameOverride: awaitedRec?.circuit_name || null,
            tireCompound: effective.tire_compound || 'r_comp_200tw',
            analysis: singleRes,
          });

          const existingIncluded = garageSessionsRef.current.filter(
            (s) =>
              s.carId === car.id &&
              s.setupId === car.activeSetupId &&
              s.included &&
              s.id !== sha
          );

          let nextViewMode: GarageResultViewMode =
            existingIncluded.length >= 1 && stored.included ? 'combined' : 'single';
          let nextNotice: ModShiftNotice | null = null;

          if (existingIncluded.length >= 1 && stored.included) {
            const { deltaPct, deltaWhp } = compareSessionAgainstGroupPct(
              stored,
              existingIncluded
            );
            if (Math.abs(deltaPct) >= 6.0 && Math.abs(deltaWhp) >= 12.0) {
              stored = { ...stored, included: false };
              nextViewMode = 'single';
              nextNotice = {
                kind: 'single_upload_shift',
                deltaWhp,
                deltaPct,
                sessionId: sha,
              };
            }
          }

          await saveGarageCar(car);
          const gzBytes = await saveGarageSession(stored, new Uint8Array(rawBuf));
          stored = {
            ...stored,
            hasRawFileSaved: Boolean(gzBytes && gzBytes.byteLength > 0),
          };
          if (archiveLogsConsent) {
            void archiveTelemetryLogSubmission({
              file: fileToRun,
              fileSha256Hex: sha,
              gzippedBytes: gzBytes,
              analysis: singleRes,
              resolvedMakeModel: car.displayName,
              catalogChassisId: effective.chassis_id,
              tireCompound: effective.tire_compound,
            });
          }

          const mergedSessions = [
            ...garageSessionsRef.current.filter((s) => s.id !== sha),
            stored,
          ];
          const activePool = mergedSessions.filter(
            (s) => s.carId === car.id && s.setupId === car.activeSetupId && s.included
          );
          const displayRes =
            nextViewMode === 'combined' && activePool.length >= 2
              ? buildCombinedAnalysisResponse(activePool, stored) || singleRes
              : singleRes;

          commitSingleCallback = () => {
            syncGarageCars([car, ...garageCarsRef.current.filter((c) => c.id !== car.id)]);
            syncGarageSessions(mergedSessions);
            setActiveGarageCarId(car.id);
            setActiveGarageSessionId(sha);
            setGarageViewMode(nextViewMode);
            setModShiftNotice(nextNotice);
            setUploadedFilename(fileToRun.name);
            setStagedFile(null);
            setStagedFormatLabel(null);
            setMatchedStagedCar(null);
            setStagedTargetGarageCtx(null);
            setStagedReturnCarId(null);
            setParams((prev) => ({
              ...prev,
              preset_id: undefined,
              use_last_upload: true,
            }));
          };

          return displayRes;
        },
        fileToRun.name,
        fileToRun.size,
        () => {
          if (commitSingleCallback) commitSingleCallback();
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
    isMultiFileBatch,
    readyBatchItems,
    batchSourceArchiveName,
    frontierConfig,
    resolveOrCreateSavedCar,
    syncGarageCars,
    syncGarageSessions,
    stagedFile,
    stagedReadiness,
    sessionDateOverride,
    weatherRecognition,
    params,
    presets,
    uploadedFilename,
    executeFullVariableSolve,
    archiveLogsConsent,
    setParams,
    setStagedTargetGarageCtx,
  ]);

  const handleOpenSavedCar = useCallback(
    (carId: string) => {
      const car = garageCarsRef.current.find((c) => c.id === carId);
      if (!car) return;
      const carSess = garageSessionsRef.current.filter((s) => s.carId === carId);
      const setupIncluded = carSess.filter((s) => s.setupId === car.activeSetupId && s.included);
      const pool =
        setupIncluded.length > 0
          ? setupIncluded
          : carSess.filter((s) => s.setupId === car.activeSetupId);
      const effectivePool = pool.length > 0 ? pool : carSess;
      if (effectivePool.length === 0) return;

      const latest = [...effectivePool].sort(
        (a, b) => (b.sessionTimestampMs ?? b.uploadedAtMs) - (a.sessionTimestampMs ?? a.uploadedAtMs)
      )[0];
      const nextMode: GarageResultViewMode =
        pool.length > 0 && setupIncluded.length >= 2 ? 'combined' : 'single';
      const nextAnalysis =
        nextMode === 'combined'
          ? buildCombinedAnalysisResponse(setupIncluded, latest) || latest.analysisSnapshot
          : latest.analysisSnapshot;

      setErrorMsg(null);
      setShowFrontierPanel(false);
      setStagedColumnIssue(null);
      setStagedBatchItems([]);
      setBatchSourceArchiveName(null);
      setStagedFile(null);
      setStagedFormatLabel(null);
      setMatchedStagedCar(null);
      setStagedTargetGarageCtx(null);
      setStagedReturnCarId(null);
      setModShiftNotice(null);
      setCarTag(car.carTag || '');
      setPinnedBaseline(car.pinnedBaseline || null);
      setActiveComparisonValue(
        car.activeCompareSelection || (car.pinnedBaseline ? 'pinned' : 'none')
      );
      setAeroConfirmed(true);
      setTireConfirmed(true);
      setWeightConfirmed(true);
      setPrepWeightText(formatWeightNumber(car.scaleWeightLbs, unitSystemRef.current, 0));
      setParams({
        ...DEFAULT_PARAMS,
        preset_id: undefined,
        use_last_upload: false,
        chassis_id: car.chassisId,
        custom_make_model: car.customMakeModel,
        custom_vehicle_category: car.customVehicleCategory,
        custom_drivetrain_loss_pct: car.customDrivetrainLossPct ?? null,
        custom_fuel_tank_lbs: car.customFuelTankLbs ?? null,
        scale_weight_lbs: car.scaleWeightLbs,
        tire_compound: car.tireCompound,
        target_class: car.targetClass,
        mod_factor: car.modFactor,
        cda_override_m2: car.cdaOverrideM2,
        cda_bound_pct: car.cdaBoundPct,
        vision_override_label: car.visionOverrideLabel,
        ambient_temp_f: nextAnalysis.compliance.ambient_temp_f,
        baro_inhg: nextAnalysis.compliance.baro_inhg,
        humidity_pct: nextAnalysis.compliance.humidity_pct,
      });
      setUploadedFilename(
        pool.length > 0 && setupIncluded.length >= 2
          ? `${car.displayName} (${setupIncluded.length} sessions)`
          : latest.filename
      );
      setActiveGarageCarId(car.id);
      setActiveGarageSessionId(pool.length > 0 ? latest.id : null);
      setGarageViewMode(nextMode);
      setActiveDiagTab(
        nextAnalysis.anticheat_gates.some((g) => g.status === 'FAIL')
          ? 'integrity'
          : 'track_gears'
      );
      setAnalysis(nextAnalysis);
      syncDefaultLimitFromResult(nextAnalysis);
    },
    [setParams, setStagedTargetGarageCtx, syncDefaultLimitFromResult]
  );

  const handleReturnToSavedCar = useCallback(() => {
    setShowFrontierPanel(false);
    setErrorMsg(null);
    if (stagedReturnCarId && garageCarsRef.current.some((c) => c.id === stagedReturnCarId)) {
      handleOpenSavedCar(stagedReturnCarId);
    }
  }, [handleOpenSavedCar, stagedReturnCarId]);

  const handleUnlockStagedTargetCar = useCallback(() => {
    setStagedTargetGarageCtx(null);
    setMatchedStagedCar(null);
    userEditedAeroRef.current = false;
    userEditedTireRef.current = false;
    setAeroConfirmed(false);
    setTireConfirmed(false);
    setWeightConfirmed(false);
    setPrepWeightText('');
    setAeroAutoDetectedReason(null);
    setTireAutoDetectedReason(null);

    const insp = stagedReadiness?.info || readyBatchItems[0]?.inspection || null;
    const nextParams: SolveParams = {
      ...DEFAULT_PARAMS,
      ambient_temp_f: paramsRef.current.ambient_temp_f,
      baro_inhg: paramsRef.current.baro_inhg,
      humidity_pct: paramsRef.current.humidity_pct,
      wind_speed_mph: paramsRef.current.wind_speed_mph,
      wind_dir_deg: paramsRef.current.wind_dir_deg,
      channel_overrides: paramsRef.current.channel_overrides,
    };
    if (insp?.autoDetectedChassisId) {
      const mc = chassisList.find((c) => c.id === insp.autoDetectedChassisId);
      if (mc) {
        setAeroConfirmed(true);
        setAeroAutoDetectedReason(insp.autoDetectReason || 'Auto-detected from telemetry');
        nextParams.chassis_id = mc.id;
        nextParams.target_class = mc.default_class;
        nextParams.mod_factor = mc.default_mod_factor;
        nextParams.cda_bound_pct = mc.default_cda_bound_pct ?? 0.14;
      }
    } else if (insp?.vehicleHeaderHint && insp.vehicleHeaderHint.length >= 3) {
      nextParams.chassis_id = 'other';
      nextParams.custom_make_model = insp.vehicleHeaderHint;
    }
    if (insp?.autoDetectedTireCompound) {
      setTireConfirmed(true);
      setTireAutoDetectedReason(insp.autoDetectReason || 'Auto-detected from telemetry');
      nextParams.tire_compound = insp.autoDetectedTireCompound;
    }
    setParams(nextParams);
  }, [chassisList, readyBatchItems, setParams, setStagedTargetGarageCtx, stagedReadiness]);

  const handleDeleteSavedCar = useCallback(
    async (carId: string) => {
      await deleteGarageCar(carId);
      syncGarageCars(garageCarsRef.current.filter((c) => c.id !== carId));
      syncGarageSessions(garageSessionsRef.current.filter((s) => s.carId !== carId));
      if (activeGarageCarId === carId) {
        setActiveGarageCarId(null);
        setActiveGarageSessionId(null);
        setModShiftNotice(null);
        setAnalysis(null);
      }
    },
    [activeGarageCarId, syncGarageCars, syncGarageSessions]
  );

  const handleToggleIncludeGarageSession = useCallback(
    async (sessionId: string, included: boolean) => {
      await updateGarageSessionMeta(sessionId, { included });
      const nextSessions = garageSessionsRef.current.map((s) =>
        s.id === sessionId ? { ...s, included } : s
      );
      syncGarageSessions(nextSessions);
      if (activeGarageCarId) {
        const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
        if (car) {
          const cnt = nextSessions.filter(
            (s) => s.carId === car.id && s.setupId === car.activeSetupId && s.included
          ).length;
          if (cnt >= 2 && included) {
            setGarageViewMode('combined');
          } else if (cnt < 2) {
            setGarageViewMode('single');
          }
        }
      }
    },
    [activeGarageCarId, syncGarageSessions]
  );

  const handleDeleteGarageSession = useCallback(
    async (sessionId: string) => {
      const target = garageSessionsRef.current.find((s) => s.id === sessionId);
      const fullBackup = await getFullGarageSessionRecord(sessionId);
      const parentCarBackup = target
        ? garageCarsRef.current.find((c) => c.id === target.carId) || null
        : null;

      await deleteGarageSession(sessionId);
      const remaining = garageSessionsRef.current.filter((s) => s.id !== sessionId);
      syncGarageSessions(remaining);

      if (fullBackup) {
        if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
        setUndoDeletedSession({
          record: fullBackup,
          carBackup: parentCarBackup,
        });
        undoTimerRef.current = setTimeout(() => {
          setUndoDeletedSession(null);
          undoTimerRef.current = null;
        }, 5500);
      }

      if (target) {
        const carRemaining = remaining.filter((s) => s.carId === target.carId);
        if (carRemaining.length === 0) {
          await deleteGarageCar(target.carId);
          syncGarageCars(garageCarsRef.current.filter((c) => c.id !== target.carId));
          if (activeGarageCarId === target.carId) {
            setActiveGarageCarId(null);
            setActiveGarageSessionId(null);
            setModShiftNotice(null);
            setAnalysis(null);
          }
          return;
        }
        const setupRemaining = carRemaining.filter((s) => s.setupId === target.setupId);
        if (setupRemaining.length === 0) {
          setActiveGarageSessionId(null);
          setGarageViewMode('single');
        } else {
          const incCnt = setupRemaining.filter((s) => s.included).length;
          if (activeGarageSessionId === sessionId) {
            setActiveGarageSessionId(setupRemaining[setupRemaining.length - 1].id);
          }
          if (incCnt < 2) {
            setGarageViewMode('single');
          }
        }
      }
    },
    [activeGarageCarId, activeGarageSessionId, syncGarageCars, syncGarageSessions]
  );

  const handleUndoDeleteSession = useCallback(async () => {
    if (!undoDeletedSession) return;
    const { record, carBackup } = undoDeletedSession;
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoDeletedSession(null);

    if (carBackup && !garageCarsRef.current.some((c) => c.id === carBackup.id)) {
      await saveGarageCar(carBackup);
      syncGarageCars([carBackup, ...garageCarsRef.current]);
    }
    await restoreFullGarageSessionRecord(record);
    const lightRestored: StoredGarageSession = {
      ...record,
      hasRawFileSaved:
        Boolean(record.gzippedRawBytes && record.gzippedRawBytes.byteLength > 0) ||
        Boolean(record.hasRawFileSaved),
    };
    delete lightRestored.gzippedRawBytes;
    const nextSessions = [
      ...garageSessionsRef.current.filter((s) => s.id !== lightRestored.id),
      lightRestored,
    ];
    syncGarageSessions(nextSessions);
    if (carBackup) {
      handleOpenSavedCar(carBackup.id);
    }
  }, [undoDeletedSession, syncGarageCars, syncGarageSessions, handleOpenSavedCar]);

  const handleSelectGarageSetup = useCallback(
    async (setupId: string) => {
      if (!activeGarageCarId) return;
      const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
      if (!car) return;
      const updatedCar: SavedCarProfile = {
        ...car,
        activeSetupId: setupId,
        updatedAtMs: Date.now(),
      };
      syncGarageCars([
        updatedCar,
        ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
      ]);
      setModShiftNotice(null);
      const setupSess = garageSessionsRef.current.filter(
        (s) => s.carId === updatedCar.id && s.setupId === setupId
      );
      const inc = setupSess.filter((s) => s.included);
      if (setupSess.length > 0) {
        setActiveGarageSessionId((inc[inc.length - 1] || setupSess[0]).id);
        setGarageViewMode(inc.length >= 2 ? 'combined' : 'single');
      } else {
        setActiveGarageSessionId(null);
        setGarageViewMode('single');
      }
      await saveGarageCar(updatedCar);
    },
    [activeGarageCarId, syncGarageCars]
  );

  const handleSelectSingleGarageSession = useCallback((sessionId: string) => {
    setActiveGarageSessionId(sessionId);
    setGarageViewMode('single');
  }, []);

  const handleCreateNewGarageSetup = useCallback(
    async (opts: CreateGarageSetupOptions): Promise<string | null> => {
      if (!activeGarageCarId) return null;
      const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
      if (!car) return null;
      const cleanName = opts.name.trim() || `Setup ${car.setups.length + 1}`;
      const newSetup = {
        id: opts.id || `setup_${Date.now()}`,
        name: cleanName,
        createdAtMs: Date.now(),
      };
      const updatedCar: SavedCarProfile = {
        ...car,
        setups: [...car.setups, newSetup],
        activeSetupId: newSetup.id,
        updatedAtMs: Date.now(),
      };
      // Update in-memory ref & React state immediately before awaiting IndexedDB
      syncGarageCars([
        updatedCar,
        ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
      ]);
      setModShiftNotice(null);

      const moveIds = opts.moveSessionIds.filter((sid) =>
        garageSessionsRef.current.some((s) => s.id === sid && s.carId === car.id)
      );
      if (moveIds.length > 0) {
        const moveSet = new Set(moveIds);
        syncGarageSessions(
          garageSessionsRef.current.map((s) =>
            moveSet.has(s.id) ? { ...s, setupId: newSetup.id, included: true } : s
          )
        );
        setActiveGarageSessionId(moveIds[moveIds.length - 1]);
        setGarageViewMode(moveIds.length >= 2 ? 'combined' : 'single');
        await saveGarageCar(updatedCar);
        await Promise.all(
          moveIds.map((sid) =>
            updateGarageSessionMeta(sid, {
              setupId: newSetup.id,
              included: true,
            })
          )
        );
      } else {
        setActiveGarageSessionId(null);
        setGarageViewMode('single');
        await saveGarageCar(updatedCar);
      }
      return newSetup.id;
    },
    [activeGarageCarId, syncGarageCars, syncGarageSessions]
  );

  const handleRenameGarageSetup = useCallback(
    async (setupId: string, nextName: string) => {
      if (!activeGarageCarId) return;
      const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
      if (!car) return;
      const trimmed = nextName.trim();
      if (!trimmed) return;
      const updatedCar: SavedCarProfile = {
        ...car,
        setups: car.setups.map((st) => (st.id === setupId ? { ...st, name: trimmed } : st)),
        updatedAtMs: Date.now(),
      };
      syncGarageCars([
        updatedCar,
        ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
      ]);
      await saveGarageCar(updatedCar);
    },
    [activeGarageCarId, syncGarageCars]
  );

  const handleMoveSessionToSetup = useCallback(
    async (sessionId: string, targetSetupId: string) => {
      if (!activeGarageCarId) return;
      const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
      if (!car || !car.setups.some((st) => st.id === targetSetupId)) return;
      const nextSessions = garageSessionsRef.current.map((s) =>
        s.id === sessionId ? { ...s, setupId: targetSetupId, included: true } : s
      );
      syncGarageSessions(nextSessions);

      const remainingInActive = nextSessions.filter(
        (s) => s.carId === car.id && s.setupId === car.activeSetupId
      );
      if (remainingInActive.length === 0) {
        setActiveGarageSessionId(null);
        setGarageViewMode('single');
      } else {
        const inc = remainingInActive.filter((s) => s.included);
        if (activeGarageSessionId === sessionId) {
          setActiveGarageSessionId((inc[inc.length - 1] || remainingInActive[0]).id);
        }
        setGarageViewMode(inc.length >= 2 ? 'combined' : 'single');
      }
      await updateGarageSessionMeta(sessionId, { setupId: targetSetupId, included: true });
    },
    [activeGarageCarId, activeGarageSessionId, syncGarageSessions]
  );

  const handleDeleteGarageSetup = useCallback(
    async (setupId: string) => {
      if (!activeGarageCarId) return;
      const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
      if (!car || car.setups.length <= 1) return;
      const remainingSetups = car.setups.filter((st) => st.id !== setupId);
      if (remainingSetups.length === 0) return;
      const fallbackSetup = remainingSetups[remainingSetups.length - 1];
      const nextActiveSetupId =
        car.activeSetupId === setupId ? fallbackSetup.id : car.activeSetupId;

      const updatedCar: SavedCarProfile = {
        ...car,
        setups: remainingSetups,
        activeSetupId: nextActiveSetupId,
        updatedAtMs: Date.now(),
      };
      syncGarageCars([
        updatedCar,
        ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
      ]);

      const nextSessions = garageSessionsRef.current.map((s) => {
        if (s.carId === car.id && s.setupId === setupId) {
          void updateGarageSessionMeta(s.id, { setupId: fallbackSetup.id });
          return { ...s, setupId: fallbackSetup.id };
        }
        return s;
      });
      syncGarageSessions(nextSessions);

      const activePool = nextSessions.filter(
        (s) => s.carId === car.id && s.setupId === nextActiveSetupId
      );
      const inc = activePool.filter((s) => s.included);
      if (activePool.length > 0) {
        setActiveGarageSessionId((inc[inc.length - 1] || activePool[0]).id);
        setGarageViewMode(inc.length >= 2 ? 'combined' : 'single');
      } else {
        setActiveGarageSessionId(null);
        setGarageViewMode('single');
      }
      await saveGarageCar(updatedCar);
    },
    [activeGarageCarId, syncGarageCars, syncGarageSessions]
  );

  const handleAddTelemetryForActiveCar = useCallback(
    (files: File[], targetSetupId?: string) => {
      if (files.length === 0) return;
      const activeCar = activeGarageCarId
        ? garageCarsRef.current.find((c) => c.id === activeGarageCarId) || null
        : null;
      const ctx: StagedTargetGarageContext | null = activeCar
        ? {
            carId: activeCar.id,
            setupId: targetSetupId || activeCar.activeSetupId,
          }
        : null;
      void handleIncomingTelemetryFiles(files, ctx);
    },
    [activeGarageCarId, handleIncomingTelemetryFiles]
  );

  const handleResolveModShift = useCallback(
    async (action: 'new_setup' | 'include_same' | 'exclude' | 'keep_split' | 'merge_split') => {
      const notice = modShiftNotice;
      setModShiftNotice(null);
      if (!notice || !activeGarageCarId) return;

      if (action === 'keep_split' || action === 'exclude') {
        return;
      }
      if (action === 'new_setup' && notice.sessionId) {
        const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
        await handleCreateNewGarageSetup({
          name: `Setup ${(car?.setups.length ?? 1) + 1}`,
          moveSessionIds: [notice.sessionId],
        });
        return;
      }
      if (action === 'include_same' && notice.sessionId) {
        await handleToggleIncludeGarageSession(notice.sessionId, true);
        setGarageViewMode('combined');
        return;
      }
      if (action === 'merge_split' && notice.setup1Id && notice.setup2Id) {
        const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
        if (!car) return;
        const targetSetupId = notice.setup1Id;
        const updatedCar: SavedCarProfile = {
          ...car,
          setups: car.setups.filter((st) => st.id !== notice.setup2Id),
          activeSetupId: targetSetupId,
          updatedAtMs: Date.now(),
        };
        await saveGarageCar(updatedCar);
        syncGarageCars([
          updatedCar,
          ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
        ]);
        const nextSessions = garageSessionsRef.current.map((s) => {
          if (s.carId === car.id && s.setupId === notice.setup2Id) {
            void updateGarageSessionMeta(s.id, { setupId: targetSetupId, included: true });
            return { ...s, setupId: targetSetupId, included: true };
          }
          return s;
        });
        syncGarageSessions(nextSessions);
        setGarageViewMode('combined');
      }
    },
    [
      modShiftNotice,
      activeGarageCarId,
      handleCreateNewGarageSetup,
      handleToggleIncludeGarageSession,
      syncGarageCars,
      syncGarageSessions,
    ]
  );

  const handleReset = useCallback(async () => {
    solveRunTokenRef.current++;
    weatherTokenRef.current++;
    batchTokenRef.current++;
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
    if (emptySetupFileInputRef.current) {
      emptySetupFileInputRef.current.value = '';
    }
    resultsDragDepthRef.current = 0;
    setIsResultsDragging(false);
    userPinnedWhpLimitRef.current = false;
    userEditedAeroRef.current = false;
    userEditedTireRef.current = false;
    lastUploadedFileRef.current = null;
    setSessionDateOverride('');
    setShowStagedWeatherAdvanced(false);
    setShowFrontierPanel(false);
    setStagedBatchItems([]);
    setBatchSourceArchiveName(null);
    setMatchedStagedCar(null);
    setStagedTargetGarageCtx(null);
    setStagedReturnCarId(null);
    setAllowEstimatedWeatherForUndated(false);
    setActiveGarageCarId(null);
    setActiveGarageSessionId(null);
    setModShiftNotice(null);
    setStagedFile(null);
    setStagedFormatLabel(null);
    setUploadedFilename(null);
    setAnalysis(null);
    setErrorMsg(null);
    setStagedColumnIssue(null);
    setVisionAssessment(null);
    setZeroShotSchema(null);
    setShowCertificateModal(false);
    setActiveDiagTab('track_gears');
    setPinnedBaseline(null);
    setActiveComparisonValue('none');
    setSaveAsNewCarOverride(false);
    setCarTag('');
    setSuggestedStockWeightLbs(null);
    setSuggestedStockWeightLabel(null);
    setShowOptionalPhotoRefiner(false);
    setSharedStagedPhotos([]);
    setShowStagedTelemetryDetails(false);
    setShowMissingPrepHighlight(false);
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
  }, [setParams, setStagedTargetGarageCtx]);

  const activeGarageCar = useMemo(
    () => (activeGarageCarId ? garageCars.find((c) => c.id === activeGarageCarId) || null : null),
    [activeGarageCarId, garageCars]
  );

  const activeCarSessions = useMemo(
    () => (activeGarageCar ? garageSessions.filter((s) => s.carId === activeGarageCar.id) : []),
    [activeGarageCar, garageSessions]
  );

  const activeSetupSessions = useMemo(
    () =>
      activeGarageCar
        ? activeCarSessions.filter((s) => s.setupId === activeGarageCar.activeSetupId)
        : [],
    [activeGarageCar, activeCarSessions]
  );

  const isActiveGarageSetupEmpty = Boolean(activeGarageCar && activeSetupSessions.length === 0);

  const combinedDiagnosticsSessions = useMemo<StoredGarageSession[] | undefined>(() => {
    if (!activeGarageCar || garageViewMode !== 'combined') return undefined;
    const included = activeSetupSessions.filter((s) => s.included);
    if (included.length < 2) return undefined;
    const activeSingle =
      activeSetupSessions.find((s) => s.id === activeGarageSessionId) ||
      included[included.length - 1];
    const compatible = included.filter((s) => s.gpsOnlyMode === activeSingle.gpsOnlyMode);
    return compatible.length >= 2 ? compatible : undefined;
  }, [activeGarageCar, garageViewMode, activeSetupSessions, activeGarageSessionId]);

  const combinedTrackLayoutCount = useMemo(() => {
    if (!combinedDiagnosticsSessions) return 0;
    return new Set(
      combinedDiagnosticsSessions.map((s) => resolveSessionTrackLayoutLabel(s).toLowerCase())
    ).size;
  }, [combinedDiagnosticsSessions]);

  const displayedAnalysis = useMemo<AnalysisResponse | null>(() => {
    if (!activeGarageCar || analysis === null) return analysis;
    const includedSessions = activeSetupSessions.filter((s) => s.included);
    const activeSingle =
      activeSetupSessions.find((s) => s.id === activeGarageSessionId) ||
      includedSessions[includedSessions.length - 1] ||
      activeSetupSessions[0] ||
      activeCarSessions[0] ||
      null;

    if (garageViewMode === 'combined' && includedSessions.length >= 2) {
      return (
        buildCombinedAnalysisResponse(includedSessions, activeSingle) ||
        activeSingle?.analysisSnapshot ||
        analysis
      );
    }
    if (activeSingle) {
      return activeSingle.analysisSnapshot;
    }
    return analysis;
  }, [analysis, activeGarageCar, activeCarSessions, activeSetupSessions, activeGarageSessionId, garageViewMode]);

  useEffect(() => {
    if (displayedAnalysis) {
      syncDefaultLimitFromResult(displayedAnalysis);
    }
  }, [displayedAnalysis, syncDefaultLimitFromResult]);

  const handleChangeAcceptedWhpLimit = useCallback((nextLimit: number) => {
    userPinnedWhpLimitRef.current = true;
    setAcceptedWhpLimit(nextLimit);
  }, []);

  const handleChangeCorrectionMode = useCallback(
    (nextMode: CorrectionDisplayMode) => {
      correctionModeRef.current = nextMode;
      setCorrectionMode(nextMode);
      usabilityLogger.trackFunnel('correction_mode_changed', nextMode);
      if (!userPinnedWhpLimitRef.current && displayedAnalysis) {
        const scale = getCorrectionScale(displayedAnalysis.compliance, nextMode);
        setAcceptedWhpLimit(Math.round(displayedAnalysis.compliance.peak_whp * scale));
      }
    },
    [displayedAnalysis]
  );

  const persistCarCompareState = useCallback(
    (nextBaseline: PinnedBaselineRun | null, nextSelection: string) => {
      if (!activeGarageCarId) return;
      const car = garageCarsRef.current.find((c) => c.id === activeGarageCarId);
      if (!car) return;
      const updatedCar: SavedCarProfile = {
        ...car,
        pinnedBaseline: nextBaseline,
        activeCompareSelection: nextSelection,
        updatedAtMs: Date.now(),
      };
      syncGarageCars([
        updatedCar,
        ...garageCarsRef.current.filter((c) => c.id !== updatedCar.id),
      ]);
      void saveGarageCar(updatedCar);
    },
    [activeGarageCarId, syncGarageCars]
  );

  const handlePinBaseline = useCallback(() => {
    if (!displayedAnalysis) return;
    const shortSlice =
      displayedAnalysis.lap_window_mode === 'last_5_scale'
        ? 'Last 5'
        : displayedAnalysis.lap_window_mode === 'first_5'
          ? 'First 5'
          : displayedAnalysis.lap_window_mode === 'custom'
            ? 'Custom'
            : 'All Laps';
    const label = `${formatWeight(displayedAnalysis.compliance.scale_weight_lbs, unitSystemRef.current, 0)} • ${shortSlice}`;
    const built = buildPinnedBaselineFromAnalysis(displayedAnalysis, label);
    setPinnedBaseline(built);
    setActiveComparisonValue('pinned');
    persistCarCompareState(built, 'pinned');
  }, [displayedAnalysis, persistCarCompareState]);

  const handleClearBaseline = useCallback(() => {
    setPinnedBaseline(null);
    setActiveComparisonValue('none');
    persistCarCompareState(null, 'none');
  }, [persistCarCompareState]);

  const comparisonOptions = useMemo<DynoComparisonOption[]>(() => {
    const opts: DynoComparisonOption[] = [];
    if (activeGarageCar) {
      for (const st of activeGarageCar.setups) {
        if (st.id === activeGarageCar.activeSetupId) continue;
        const stSess = activeCarSessions.filter((s) => s.setupId === st.id);
        if (stSess.length === 0) continue;
        const inc = stSess.filter((s) => s.included);
        const pool = inc.length > 0 ? inc : stSess;
        const comb =
          pool.length >= 2
            ? buildCombinedAnalysisResponse(pool, pool[pool.length - 1])
            : pool[pool.length - 1].analysisSnapshot;
        const whp = comb?.compliance.peak_whp ?? pool[0].peakWhpSae;
        opts.push({
          value: `setup:${st.id}`,
          label: `${st.name} (${whp.toFixed(1)} WHP)`,
        });
      }
      const otherSessions = activeCarSessions
        .filter((s) => !(garageViewMode === 'single' && s.id === activeGarageSessionId))
        .slice(0, 8);
      for (const s of otherSessions) {
        const shortTrack = s.trackName.split('(')[0].trim();
        opts.push({
          value: `session:${s.id}`,
          label: `Session: ${shortTrack}${s.sessionDateIso ? ` ${s.sessionDateIso}` : ''} (${s.peakWhpSae.toFixed(1)} WHP)`,
        });
      }
    }
    if (pinnedBaseline && activeComparisonValue === 'pinned') {
      opts.push({
        value: 'pinned',
        label: `Pinned: ${pinnedBaseline.label}`,
      });
    }
    return opts;
  }, [
    activeGarageCar,
    activeCarSessions,
    garageViewMode,
    activeGarageSessionId,
    pinnedBaseline,
    activeComparisonValue,
  ]);

  const handleSelectComparison = useCallback(
    (val: string) => {
      if (!val || val === 'none') {
        handleClearBaseline();
        return;
      }
      if (val === 'pin_current') {
        handlePinBaseline();
        return;
      }
      if (val.startsWith('setup:') && activeGarageCar) {
        const setupId = val.slice('setup:'.length);
        const st = activeGarageCar.setups.find((x) => x.id === setupId);
        const stSess = activeCarSessions.filter((s) => s.setupId === setupId);
        if (!st || stSess.length === 0) return;
        const inc = stSess.filter((s) => s.included);
        const pool = inc.length > 0 ? inc : stSess;
        const comb =
          pool.length >= 2
            ? buildCombinedAnalysisResponse(pool, pool[pool.length - 1]) ||
              pool[pool.length - 1].analysisSnapshot
            : pool[pool.length - 1].analysisSnapshot;
        const built = buildPinnedBaselineFromAnalysis(comb, st.name);
        setPinnedBaseline(built);
        setActiveComparisonValue(val);
        persistCarCompareState(built, val);
        return;
      }
      if (val.startsWith('session:')) {
        const sessId = val.slice('session:'.length);
        const target = activeCarSessions.find((s) => s.id === sessId);
        if (!target) return;
        const shortTrack = target.trackName.split('(')[0].trim();
        const label = `${shortTrack}${target.sessionDateIso ? ` ${target.sessionDateIso}` : ''}`;
        const built = buildPinnedBaselineFromAnalysis(target.analysisSnapshot, label);
        setPinnedBaseline(built);
        setActiveComparisonValue(val);
        persistCarCompareState(built, val);
      }
    },
    [activeGarageCar, activeCarSessions, handleClearBaseline, handlePinBaseline, persistCarCompareState]
  );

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
  const stagedReadinessPending = isMultiFileBatch
    ? batchCheckingCount > 0
    : Boolean(stagedFile) && !readinessIsCurrent;
  const stagedNeedsMapping = isMultiFileBatch
    ? false
    : Boolean(stagedFile && readinessIsCurrent && stagedReadiness && !stagedReadiness.info.ready);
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
  const stagedHasColumnProblem = isMultiFileBatch
    ? false
    : Boolean(stagedFile) &&
      (stagedNeedsMapping || Boolean(stagedColumnIssue) || errorIsColumnRelated);

  const selectedPresetObj = presets.find((p) => p.id === params.preset_id) || null;
  const activeInspection: StagedTelemetryReadiness | null = stagedFile
    ? readinessIsCurrent && stagedReadiness
      ? stagedReadiness.info
      : null
    : selectedPresetObj
      ? getPresetInspectionSummary(selectedPresetObj.id)
      : null;

  const stagedWotInsufficient = isMultiFileBatch
    ? batchCheckingCount === 0 && readyBatchItems.length === 0
    : Boolean(activeInspection && activeInspection.ready && activeInspection.wotSufficient === false);
  const stagedWeakGpsNoWot = Boolean(!isMultiFileBatch && activeInspection?.weakGpsNoWot);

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
    parseUserWeightToLbs(prepWeightText, unitSystem) === null &&
    !canStillBecomeValidUserWeight(prepWeightText, unitSystem);
  const selectedTireOption = tireConfirmed
    ? getTireCompoundOption(params.tire_compound)
    : undefined;

  const canRun = isMultiFileBatch
    ? readyBatchItems.length >= 1 && allPrepConfirmed && batchCheckingCount === 0
    : Boolean(stagedFile || params.use_last_upload || params.preset_id) &&
      allPrepConfirmed &&
      !stagedReadinessPending &&
      !stagedWotInsufficient;
  const canReset = Boolean(
    isLoading ||
      isRecognizingWeather ||
      weatherRecognition ||
      stagedFile ||
      stagedBatchItems.length > 0 ||
      uploadedFilename ||
      params.use_last_upload ||
      params.preset_id ||
      displayedAnalysis ||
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
    !isFullPipelineSolving && !displayedAnalysis && Boolean(stagedFile || selectedPresetObj);
  const activeUsabilityScreen: UsabilityScreenId = isFullPipelineSolving
    ? 'solving'
    : displayedAnalysis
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
          params.custom_vehicle_category,
          params.custom_drivetrain_loss_pct,
          params.custom_fuel_tank_lbs
        )
      : rawSelectedChassis;
  const liveFactors = computeAllCorrectionFactors(
    params.ambient_temp_f,
    params.baro_inhg,
    params.humidity_pct
  );

  const clearGatesCount = displayedAnalysis
    ? displayedAnalysis.anticheat_gates.filter((g) => g.status === 'PASS').length
    : 0;
  const failedGatesCount = displayedAnalysis
    ? displayedAnalysis.anticheat_gates.filter((g) => g.status === 'FAIL').length
    : 0;

  const prefsContextValue = useMemo(
    () => ({
      unitSystem,
      setUnitSystem,
      theme,
      setTheme,
      workspaceMode,
      setWorkspaceMode,
      archiveLogsConsent,
      setArchiveLogsConsent,
      archivePhotosConsent,
      setArchivePhotosConsent,
      uxTelemetryOptOut,
      setUxTelemetryOptOut,
    }),
    [
      unitSystem,
      setUnitSystem,
      theme,
      setTheme,
      workspaceMode,
      setWorkspaceMode,
      archiveLogsConsent,
      setArchiveLogsConsent,
      archivePhotosConsent,
      setArchivePhotosConsent,
      uxTelemetryOptOut,
      setUxTelemetryOptOut,
    ]
  );

  const handleRunAttempt = useCallback(() => {
    if (!canRun || isLoading) {
      if (!allPrepConfirmed) {
        setShowMissingPrepHighlight(true);
        const firstMissingId = !aeroConfirmed
          ? 'prep-card-aero'
          : !tireConfirmed
            ? 'prep-card-tire'
            : !weightConfirmed
              ? 'prep-card-weight'
              : 'prep-card-date';
        if (typeof document !== 'undefined') {
          document
            .getElementById(firstMissingId)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      return;
    }
    void handleRun();
  }, [
    canRun,
    isLoading,
    allPrepConfirmed,
    aeroConfirmed,
    tireConfirmed,
    weightConfirmed,
    handleRun,
  ]);

  return (
    <AppPreferencesContext.Provider value={prefsContextValue}>
      <div
        id="trackdyno-app-shell"
        className="w-full bg-[#0A0D12] text-[#EDF2F7] min-h-screen flex flex-col"
      >
        <a href="#trackdyno-main-content" className="skip-to-main-link">
          Skip to main content
        </a>

        {/* Slim Persistent Brand Header with Workspace Mode, Units & Daylight Theme Toggles */}
        <header
          id="trackdyno-brand-bar"
          className="no-print w-full border-b border-[#182232] bg-[#0C111A]/95 backdrop-blur-xs"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-12 py-1.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <a
                id="trackdyno-home-link"
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  if (!canReset) {
                    handleEmptyIconTap();
                  }
                  void handleReset();
                  if (typeof window !== 'undefined') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                title="Reset and return to top screen"
                aria-label="LapDyno — Reset and return to top screen"
                className="inline-flex items-center rounded-md cursor-pointer hover:opacity-85 transition-opacity shrink-0"
              >
                <TrackDynoLogo size={28} showWordmark />
              </a>
              <span className="hidden lg:inline text-[#2C3A4E]">|</span>
              <span className="hidden lg:inline text-xs font-mono text-[#94A3B8] truncate">
                {workspaceMode === 'tech_inspect'
                  ? 'Tech / Class Compliance Dyno'
                  : 'Multi-Lap Telemetry Dynamometer'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {teamTorqueMode && (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/50 text-sky-300">
                  CAP CALIBRATION
                  <button
                    type="button"
                    onClick={handleExitTeamTorqueMode}
                    title="Hide Target WHP Cap Calibration Mode (Shift+T)"
                    className="inline-flex items-center gap-0.5 ml-1 px-1.5 py-0.5 rounded bg-sky-950/80 hover:bg-sky-800/80 text-sky-200 cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    Hide
                  </button>
                </span>
              )}

              {/* Workspace Mode Toggle: Hidden from public header by default; accessible via ?inspect=1 or Shift+T */}
              {(teamTorqueMode || workspaceMode === 'tech_inspect') && (
                <div
                  role="group"
                  aria-label="Workspace mode"
                  className="inline-flex items-center rounded-lg bg-[#111826] border border-[#243246] p-0.5 text-xs"
                >
                  <button
                    id="workspace-mode-garage-btn"
                    type="button"
                    aria-pressed={workspaceMode === 'garage'}
                    onClick={() => setWorkspaceMode('garage')}
                    title="Personal Garage mode — saves cars locally and combines multi-session curves"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      workspaceMode === 'garage'
                        ? 'bg-sky-500/20 text-sky-200 border border-sky-400/45'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Car className="w-3.5 h-3.5 shrink-0" />
                    <span>My Cars</span>
                  </button>
                  <button
                    id="workspace-mode-inspect-btn"
                    type="button"
                    aria-pressed={workspaceMode === 'tech_inspect'}
                    onClick={() => setWorkspaceMode('tech_inspect')}
                    title="Tech / Class Inspection mode — ephemeral class Wt/HP & WHP cap verification"
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                      workspaceMode === 'tech_inspect'
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Tech Inspect</span>
                  </button>
                </div>
              )}

              {/* US / Metric Unit Toggle */}
              <button
                id="topbar-unit-toggle-btn"
                type="button"
                aria-label={`Switch units (currently ${unitSystem === 'imperial' ? 'US Imperial' : 'Metric'})`}
                title="Switch between US Imperial (lbs, lb-ft, mph, °F) and Metric (kg, N·m, km/h, °C)"
                onClick={() => setUnitSystem(unitSystem === 'imperial' ? 'metric' : 'imperial')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-[#111826] hover:bg-[#1A2436] border border-[#243246] text-[#E2E8F0] cursor-pointer transition-colors"
              >
                <span>{unitSystem === 'imperial' ? 'US' : 'Metric'}</span>
              </button>

              {/* 1-Tap Daylight / Night Theme Toggle */}
              <button
                id="topbar-theme-toggle-btn"
                type="button"
                aria-label={
                  theme === 'daylight'
                    ? 'Switch to Dark mode'
                    : 'Switch to Daylight high-contrast sun mode'
                }
                title={
                  theme === 'daylight'
                    ? 'Switch to Dark mode'
                    : 'Switch to Daylight Sun mode for bright trackside screens'
                }
                onClick={() => setTheme(theme === 'dark' ? 'daylight' : 'dark')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#111826] hover:bg-[#1A2436] border border-[#243246] text-[#E2E8F0] cursor-pointer transition-colors"
              >
                {theme === 'daylight' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="hidden sm:inline">Night</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="hidden sm:inline">Daylight</span>
                  </>
                )}
              </button>

              <a
                id="topbar-feedback-link"
                href="#feedback"
                onClick={(e) => {
                  e.preventDefault();
                  handleOpenFeedbackModal('topbar');
                }}
                title="Share candid feedback, request a feature, or report a bug"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-400/45 transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="hidden md:inline">Feedback</span>
              </a>
            </div>
          </div>
        </header>

        <main
          id="trackdyno-main-content"
          className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 pb-10 flex-1"
        >
          {displayedAnalysis !== null && !isFullPipelineSolving && (
            <TopControlBar
              analysis={displayedAnalysis}
              chassisList={chassisList}
              presets={presets}
              params={params}
              aeroConfirmed={aeroConfirmed}
              tireConfirmed={tireConfirmed}
              weightConfirmed={weightConfirmed}
              uploadedFilename={
                activeGarageCar
                  ? garageViewMode === 'combined' &&
                    activeSetupSessions.filter((s) => s.included).length >= 2
                    ? `${formatVehicleDisplayName(activeGarageCar.displayName, workspaceMode)} (${activeSetupSessions.filter((s) => s.included).length} sessions combined)`
                    : (
                        activeSetupSessions.find((s) => s.id === activeGarageSessionId) ||
                        activeSetupSessions.filter((s) => s.included).slice(-1)[0] ||
                        activeSetupSessions[0] ||
                        activeCarSessions[0]
                      )?.filename ?? uploadedFilename
                  : uploadedFilename
              }
              detectedPlatform={
                displayedAnalysis?.detected_platform ??
                stagedFormatLabel ??
                selectedPresetObj?.platform ??
                null
              }
              solveTimeMs={isFullPipelineSolving ? null : (displayedAnalysis?.solve_time_ms ?? null)}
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
              onStageFile={(f) => handleAddTelemetryForActiveCar([f])}
              onStageFiles={(list) => handleAddTelemetryForActiveCar(list)}
              onReset={handleReset}
              correctionMode={correctionMode}
              savedCarsCount={garageCars.length}
              carTag={activeGarageCar?.carTag || carTag || null}
              onExportPdf={() => {
                usabilityLogger.trackFunnel('certificate_modal_opened');
                setShowCertificateModal(true);
              }}
              onEmailDynoSheet={() => {
                usabilityLogger.trackFunnel('email_dyno_modal_opened');
                setShowEmailDynoModal(true);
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
            onStageCustomDemoFile={(f) => handleIncomingTelemetryFiles([f])}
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
        ) : displayedAnalysis ? (
          <div
            className="space-y-4 relative"
            onDragEnter={(e) => {
              if (!e.dataTransfer.types.includes('Files')) return;
              resultsDragDepthRef.current += 1;
              setIsResultsDragging(true);
            }}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes('Files')) return;
              e.preventDefault();
              if (!isResultsDragging) setIsResultsDragging(true);
            }}
            onDragLeave={(e) => {
              if (!e.dataTransfer.types.includes('Files')) return;
              resultsDragDepthRef.current = Math.max(0, resultsDragDepthRef.current - 1);
              if (resultsDragDepthRef.current === 0) {
                setIsResultsDragging(false);
              }
            }}
            onDrop={(e) => {
              resultsDragDepthRef.current = 0;
              setIsResultsDragging(false);
              const snap = snapshotDroppedFilesPromise(e.dataTransfer);
              if (!snap.hasDirectory && snap.syncFiles.length === 0) return;
              const allImages =
                !snap.hasDirectory &&
                snap.syncFiles.every(
                  (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name)
                );
              if (allImages) return;
              e.preventDefault();
              void snap.filesPromise.then((files) => {
                if (files.length > 0) {
                  handleAddTelemetryForActiveCar(files);
                }
              });
            }}
          >
            {isResultsDragging && (
              <div
                id="results-drop-banner"
                className="rounded-xl bg-emerald-950/85 border-2 border-dashed border-emerald-400 px-4 py-3.5 flex items-center justify-between gap-3 text-sm font-semibold text-emerald-100 shadow-lg"
              >
                <div className="flex items-center gap-2.5">
                  <Upload className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>
                    Drop telemetry file(s) or a <code className="font-mono text-emerald-200">.zip</code>{' '}
                    archive anywhere here to add sessions
                    {activeGarageCar
                      ? ` to ${activeGarageCar.displayName} (${
                          activeGarageCar.setups.find((st) => st.id === activeGarageCar.activeSetupId)
                            ?.name || 'Active Setup'
                        })`
                      : ''}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {workspaceMode === 'tech_inspect' && !activeGarageCar && (
                <div
                  id="tech-inspect-ephemeral-banner"
                  className="rounded-lg bg-amber-950/30 border border-amber-500/40 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200"
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                    <strong>Tech / Class Inspection Mode:</strong> Ephemeral inspection run &mdash; competitor logs do not overwrite your saved My Cars garage.
                  </span>
                  {isLoading && (
                    <span className="inline-flex items-center gap-1 font-mono text-amber-300">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Recomputing...
                    </span>
                  )}
                </div>
              )}

              {/* 0. Saved Car Multi-Session Accuracy & Combined / Single Session Toggle */}
              {activeGarageCar && (
                <GarageSessionsBar
                  car={activeGarageCar}
                  carSessions={activeCarSessions}
                  activeSessionId={activeGarageSessionId}
                  viewMode={garageViewMode}
                  correctionMode={correctionMode}
                  modShiftNotice={modShiftNotice}
                  onChangeViewMode={setGarageViewMode}
                  onSelectActiveSetup={handleSelectGarageSetup}
                  onSelectSingleSession={handleSelectSingleGarageSession}
                  onToggleIncludeSession={handleToggleIncludeGarageSession}
                  onDeleteSession={handleDeleteGarageSession}
                  onAddTelemetryFiles={handleAddTelemetryForActiveCar}
                  onCreateNewSetup={handleCreateNewGarageSetup}
                  onRenameSetup={handleRenameGarageSetup}
                  onMoveSessionToSetup={handleMoveSessionToSetup}
                  onDeleteSetup={handleDeleteGarageSetup}
                  onResolveModShift={handleResolveModShift}
                />
              )}

              {isActiveGarageSetupEmpty && activeGarageCar ? (
                <section
                  id="empty-setup-dropzone"
                  aria-label="Upload telemetry for new setup"
                  className="impound-panel border-dashed border-2 border-emerald-500/40 bg-gradient-to-b from-[#0E1623] to-[#0B0F17] p-8 sm:p-10 flex flex-col items-center text-center space-y-4"
                >
                  <input
                    ref={emptySetupFileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const list = e.target.files ? Array.from(e.target.files) : [];
                      if (list.length > 0) {
                        handleAddTelemetryForActiveCar(list, activeGarageCar.activeSetupId);
                      }
                      e.target.value = '';
                    }}
                  />

                  <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                    <Upload className="w-6 h-6" />
                  </div>

                  <div className="max-w-xl space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-xs font-mono font-semibold text-sky-300">
                      {activeGarageCar.setups.find((st) => st.id === activeGarageCar.activeSetupId)
                        ?.name || 'New Setup'}{' '}
                      &bull; 0 Sessions
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#F8FAFC]">
                      Add Telemetry for{' '}
                      {activeGarageCar.setups.find((st) => st.id === activeGarageCar.activeSetupId)
                        ?.name || 'This Setup'}
                    </h2>
                    <p className="text-sm text-[#94A3B8] leading-relaxed">
                      Your saved car settings for{' '}
                      <strong>{formatVehicleDisplayName(activeGarageCar.displayName, workspaceMode)}</strong> (
                      <span className="font-mono">
                        {formatWeight(activeGarageCar.scaleWeightLbs, unitSystem)}
                      </span>
                      ) are pre-filled and kept separate from your other setup(s). Drop telemetry files or a{' '}
                      <code className="font-mono text-amber-300">.zip</code> batch here, or move an existing
                      session from <strong>Past Sessions</strong>.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <button
                      id="empty-setup-upload-btn"
                      type="button"
                      onClick={() => emptySetupFileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold bg-emerald-500 hover:bg-emerald-400 text-[#05120C] border border-emerald-300 shadow-[0_0_18px_rgba(16,185,129,0.28)] cursor-pointer transition-all"
                    >
                      <Upload className="w-4 h-4" />
                      Upload Telemetry Logs / .ZIP
                    </button>

                    {activeGarageCar.setups.length > 1 && (() => {
                      const prevSetup = activeGarageCar.setups.find(
                        (st) => st.id !== activeGarageCar.activeSetupId
                      );
                      return prevSetup ? (
                        <>
                          <button
                            id="empty-setup-switch-back-btn"
                            type="button"
                            onClick={() => void handleSelectGarageSetup(prevSetup.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-[#E2E8F0] border border-[#2B3B52] cursor-pointer transition-colors"
                          >
                            <ArrowLeft className="w-4 h-4 text-sky-400" />
                            Switch to {prevSetup.name}
                          </button>
                          <button
                            id="empty-setup-delete-btn"
                            type="button"
                            onClick={() => void handleDeleteGarageSetup(activeGarageCar.activeSetupId)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold bg-red-950/35 hover:bg-red-900/50 text-red-200 border border-red-500/40 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                            Delete Empty Setup
                          </button>
                        </>
                      ) : null;
                    })()}
                  </div>
                </section>
              ) : (
                <>
                  {/* 1. Compact KPI Summary Strip + Inline Weather Correction + Tech Inspection Verdict */}
                  <HeroComplianceBanner
                    data={displayedAnalysis}
                    teamTorqueMode={teamTorqueMode}
                    acceptedWhpLimit={acceptedWhpLimit}
                    correctionMode={correctionMode}
                    onChangeCorrectionMode={handleChangeCorrectionMode}
                    pinnedBaseline={pinnedBaseline}
                    weatherRecognition={
                      activeGarageCar && garageViewMode === 'combined' ? null : weatherRecognition
                    }
                    onJumpToIntegrityTab={() => {
                      setActiveDiagTab('integrity');
                      window.setTimeout(() => {
                        document
                          .getElementById('solved-diagnostics-tabs')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 40);
                    }}
                    nasaClasses={nasaClasses}
                    params={params}
                    techRuleMode={techRuleMode}
                    onChangeTechRuleMode={setTechRuleMode}
                    customTargetWtHp={customTargetWtHp}
                    onChangeCustomTargetWtHp={setCustomTargetWtHp}
                    customMaxWhpCap={customMaxWhpCap}
                    onChangeCustomMaxWhpCap={setCustomMaxWhpCap}
                    onUpdateTechParams={(patch) => handleUpdateParams(patch)}
                  />

                  {/* 1b. Optional AI Analyst Panel (opened via TopControlBar "AI Analyst" button) */}
                  {aiModeOpen && (
                    <AiModePanel
                      analysis={displayedAnalysis}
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
                  )}

                  {/* 2. Above-the-Fold Hero Virtual Chassis Dynamometer */}
                  <VirtualDynoPanel
                    data={displayedAnalysis}
                    teamTorqueMode={teamTorqueMode}
                    acceptedWhpLimit={acceptedWhpLimit}
                    correctionMode={correctionMode}
                    pinnedBaseline={pinnedBaseline}
                    onPinBaseline={handlePinBaseline}
                    onClearBaseline={handleClearBaseline}
                    comparisonOptions={comparisonOptions}
                    activeComparisonValue={activeComparisonValue}
                    onSelectComparison={handleSelectComparison}
                    aiTargetCurve={teamTorqueMode ? aiTargetCurve : null}
                    showAiTargetOverlay={teamTorqueMode && showAiTargetOverlay}
                    onChangeAcceptedWhpLimit={handleChangeAcceptedWhpLimit}
                  />

                  {/* 2b. Hidden Internal Team Torque AI Calibration Engineer (Shift+T Mode ONLY) */}
                  {teamTorqueMode && (
                    <TeamTorqueAiEngineerPanel
                      data={displayedAnalysis}
                      acceptedWhpLimit={acceptedWhpLimit}
                      correctionMode={correctionMode}
                      providerConfig={frontierConfig}
                      showTargetOverlay={showAiTargetOverlay}
                      onToggleTargetOverlay={setShowAiTargetOverlay}
                      onTargetCurveChange={setAiTargetCurve}
                    />
                  )}

                  {/* 3. Accessible Lower Diagnostic Tabs: Log Integrity | Track & Gears | Laps | How It Works */}
                  <div id="solved-diagnostics-tabs" className="impound-panel overflow-hidden">
                    <div
                      role="tablist"
                      aria-label="Session Diagnostics"
                      className="flex flex-wrap items-center gap-1 px-3 sm:px-4 py-2.5 bg-[#0C1017] border-b border-[#1F2937]"
                    >
                      <button
                        id="diag-tab-integrity"
                        role="tab"
                        type="button"
                        aria-selected={activeDiagTab === 'integrity'}
                        aria-controls="diag-panel-integrity"
                        onClick={() => {
                          usabilityLogger.trackFunnel('diag_tab_selected', 'integrity');
                          setActiveDiagTab('integrity');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          activeDiagTab === 'integrity'
                            ? failedGatesCount > 0
                              ? 'bg-red-500/20 text-red-200 border border-red-400/50'
                              : 'bg-sky-500/20 text-sky-200 border border-sky-400/45'
                            : failedGatesCount > 0
                              ? 'text-red-300 hover:bg-red-950/30 border border-red-500/35'
                              : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#131C2A] border border-transparent'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          Log Integrity ({clearGatesCount}/{displayedAnalysis.anticheat_gates.length})
                        </span>
                        {failedGatesCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/25 border border-red-400/50 text-xs font-mono font-bold text-red-200">
                            {failedGatesCount} FLAG
                          </span>
                        )}
                      </button>

                      <button
                        id="diag-tab-track-gears"
                        role="tab"
                        type="button"
                        aria-selected={activeDiagTab === 'track_gears'}
                        aria-controls="diag-panel-track-gears"
                        onClick={() => {
                          usabilityLogger.trackFunnel('diag_tab_selected', 'track_gears');
                          setActiveDiagTab('track_gears');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          activeDiagTab === 'track_gears'
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-400/45'
                            : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#131C2A] border border-transparent'
                        }`}
                      >
                        <Layers className="w-4 h-4 shrink-0" />
                        <span>
                          Track{combinedTrackLayoutCount >= 2 ? `s (${combinedTrackLayoutCount})` : ''} &amp; Gears
                        </span>
                      </button>

                      <button
                        id="diag-tab-laps"
                        role="tab"
                        type="button"
                        aria-selected={activeDiagTab === 'laps'}
                        aria-controls="diag-panel-laps"
                        onClick={() => {
                          usabilityLogger.trackFunnel('diag_tab_selected', 'laps');
                          setActiveDiagTab('laps');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          activeDiagTab === 'laps'
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-400/45'
                            : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#131C2A] border border-transparent'
                        }`}
                      >
                        <ListChecks className="w-4 h-4 shrink-0" />
                        <span>Laps ({displayedAnalysis.flying_laps_count})</span>
                      </button>

                      <button
                        id="diag-tab-how"
                        role="tab"
                        type="button"
                        aria-selected={activeDiagTab === 'how_it_works'}
                        aria-controls="diag-panel-how"
                        onClick={() => {
                          usabilityLogger.trackFunnel('diag_tab_selected', 'how_it_works');
                          setActiveDiagTab('how_it_works');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                          activeDiagTab === 'how_it_works'
                            ? 'bg-sky-500/20 text-sky-200 border border-sky-400/45'
                            : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#131C2A] border border-transparent'
                        }`}
                      >
                        <Gauge className="w-4 h-4 shrink-0" />
                        <span>How It Works</span>
                      </button>
                    </div>

                    <div className="p-4 bg-[#0B0F16]">
                      {activeDiagTab === 'integrity' && (
                        <div id="diag-panel-integrity" role="tabpanel" aria-labelledby="diag-tab-integrity">
                          <AntiCheatScorecard
                            gates={displayedAnalysis.anticheat_gates}
                            includedSessions={combinedDiagnosticsSessions}
                            activePresetId={params.use_last_upload ? undefined : params.preset_id}
                            teamTorqueMode={teamTorqueMode}
                            onSelectPreset={handleQuickRunPreset}
                          />
                        </div>
                      )}

                      {activeDiagTab === 'track_gears' && (
                        <div
                          id="diag-panel-track-gears"
                          role="tabpanel"
                          aria-labelledby="diag-tab-track-gears"
                          className="grid grid-cols-1 xl:grid-cols-2 gap-4"
                        >
                          <MultiGearParityPanel
                            data={displayedAnalysis}
                            teamTorqueMode={teamTorqueMode}
                            acceptedWhpLimit={acceptedWhpLimit}
                            correctionMode={correctionMode}
                          />
                          <TrackGradeMapPanel
                            data={displayedAnalysis}
                            includedSessions={combinedDiagnosticsSessions}
                          />
                        </div>
                      )}

                      {activeDiagTab === 'laps' && (
                        <div id="diag-panel-laps" role="tabpanel" aria-labelledby="diag-tab-laps">
                          <SessionInspectorBar
                            data={displayedAnalysis}
                            includedSessions={combinedDiagnosticsSessions}
                          />
                        </div>
                      )}

                      {activeDiagTab === 'how_it_works' && (
                        <div id="diag-panel-how" role="tabpanel" aria-labelledby="diag-tab-how">
                          <SolverProgressPanel
                            completed
                            defaultExpanded
                            stages={solveStages}
                            analysisFallback={displayedAnalysis}
                            progressPct={100}
                            elapsedMs={solveElapsedMs || displayedAnalysis.solve_time_ms}
                            targetLabel={solveTargetLabel}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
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
              multiple
              className="hidden"
              onChange={(e) => {
                const list = e.target.files ? Array.from(e.target.files) : [];
                if (list.length > 0) {
                  void handleIncomingTelemetryFiles(list, stagedTargetGarageCtxRef.current);
                }
                e.target.value = '';
              }}
            />

            {stagedFile || selectedPresetObj ? (
              <section
                id="staged-config-screen"
                aria-label="Telemetry Configuration & Auto-Detection"
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes('Files')) return;
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  const snap = snapshotDroppedFilesPromise(e.dataTransfer);
                  if (!snap.hasDirectory && snap.syncFiles.length === 0) return;
                  const allImages =
                    !snap.hasDirectory &&
                    snap.syncFiles.every(
                      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name)
                    );
                  if (allImages) return;
                  e.preventDefault();
                  void snap.filesPromise.then((files) => {
                    if (files.length > 0) {
                      void handleIncomingTelemetryFiles(files, stagedTargetGarageCtxRef.current);
                    }
                  });
                }}
                className="impound-panel p-5 sm:p-7 max-w-5xl w-full text-left space-y-5"
              >
                {/* 1. Staged Session Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#1F2937]">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {errorMsg || (stagedFile && stagedColumnIssue) || stagedWotInsufficient ? (
                      <div className="w-11 h-11 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                        <AlertCircle className="w-5 h-5" />
                      </div>
                    ) : stagedReadinessPending ? (
                      <div className="w-11 h-11 rounded-full bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0 mt-0.5">
                        <Loader2 className="w-5 h-5 animate-spin" />
                      </div>
                    ) : stagedNeedsMapping ? (
                      <div className="w-11 h-11 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                        <FileCode2 className="w-5 h-5" />
                      </div>
                    ) : !allPrepConfirmed ? (
                      <div className="w-11 h-11 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                        <Scale className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                        <FileCheck2 className="w-5 h-5" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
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

                        {stagedMergedLapGroup && stagedMergedLapGroup.fileCount >= 2 && (
                          <span
                            id="staged-merged-laps-badge"
                            className="inline-flex items-center gap-1 text-xs font-mono font-semibold px-2.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/45 text-emerald-200"
                          >
                            <Layers className="w-3 h-3 text-emerald-300" />
                            {stagedMergedLapGroup.fileCount} LAP FILES STITCHED
                          </span>
                        )}

                        {workspaceMode === 'tech_inspect' && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/45 text-amber-200">
                            <ShieldCheck className="w-3 h-3" />
                            TECH INSPECT
                          </span>
                        )}
                      </div>

                      <h1 className="text-lg sm:text-xl font-bold text-[#F8FAFC] break-all">
                        {isMultiFileBatch
                          ? batchCheckingCount > 0
                            ? `Scanning ${stagedBatchItems.length} Telemetry Files (${stagedBatchItems.length - batchCheckingCount}/${stagedBatchItems.length} checked)…`
                            : `Batch Upload — ${readyBatchItems.length} of ${stagedBatchItems.length} Sessions Ready`
                          : stagedMergedLapGroup && stagedMergedLapGroup.fileCount >= 2
                            ? `${stagedMergedLapGroup.sessionPrefix} — ${stagedMergedLapGroup.fileCount} Per-Lap Files Combined`
                            : stagedFile
                              ? stagedFile.name
                              : selectedPresetObj?.label}
                      </h1>
                      <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
                        {isMultiFileBatch ? (
                          <span>
                            {batchSourceArchiveName ? (
                              <>
                                Unpacked from{' '}
                                <span className="font-mono text-sky-300">{batchSourceArchiveName}</span> &bull;{' '}
                              </>
                            ) : null}
                            Each track session solves on its own GPS road grade &amp; weather before combining.
                          </span>
                        ) : stagedFile ? (
                          <>
                            {stagedMergedLapGroup && stagedMergedLapGroup.fileCount >= 2 ? (
                              <>
                                All{' '}
                                <strong className="text-emerald-300 font-mono">
                                  {stagedMergedLapGroup.fileCount}
                                </strong>{' '}
                                uploaded lap files accepted into 1 multi-lap session &bull;{' '}
                              </>
                            ) : null}
                            Logger:{' '}
                            <span className="font-mono text-sky-300">
                              {activeInspection?.detectedPlatform || stagedFormatLabel}
                            </span>{' '}
                            &bull; Size:{' '}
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

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {stagedReturnCarId && garageCars.some((c) => c.id === stagedReturnCarId) && (
                      <button
                        id="staged-back-to-dyno-btn"
                        type="button"
                        onClick={handleReturnToSavedCar}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 border border-sky-400/45 cursor-pointer transition-colors"
                      >
                        <ArrowLeft className="w-4 h-4 text-sky-300" />
                        Back to Dyno
                      </button>
                    )}
                    <button
                      id="staged-change-file-btn"
                      type="button"
                      onClick={() => emptyStateFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-[#E2E8F0] border border-[#2B3B52] cursor-pointer transition-colors"
                    >
                      <Upload className="w-4 h-4 text-amber-400" />
                      Choose File(s)
                    </button>
                    <button
                      id="staged-top-reset-btn"
                      type="button"
                      onClick={handleReset}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-[#CBD5E1] border border-[#2B3B52] cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-4 h-4 text-sky-400" />
                      Reset
                    </button>
                  </div>
                </div>

                {/* Critical File Blockers (Missing Columns / Insufficient Straightaway WOT) */}
                {!isMultiFileBatch && stagedFile && stagedMissingChannels.length > 0 && (
                  <div
                    id="staged-missing-columns"
                    role="status"
                    className="p-4 rounded-xl bg-amber-950/35 border border-amber-500/40 text-sm text-amber-100"
                  >
                    <div className="font-semibold text-amber-200">
                      {stagedMissingChannels.length === 1
                        ? "LapDyno couldn't automatically match this column in your file:"
                        : `LapDyno couldn't automatically match these ${stagedMissingChannels.length} columns in your file:`}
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

                {!isMultiFileBatch &&
                  stagedFile &&
                  stagedColumnIssue &&
                  !errorMsg &&
                  stagedMissingChannels.length === 0 && (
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

                {!isMultiFileBatch && activeInspection && stagedWotInsufficient && (
                  <div
                    id="staged-wot-insufficient-banner"
                    role="alert"
                    className="p-3.5 rounded-xl bg-red-950/45 border border-red-500/50 flex flex-wrap items-start justify-between gap-3 text-sm text-red-100"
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
                            <strong>Not enough clean full-throttle straightaway data:</strong> this file has less than{' '}
                            {MIN_WOT_DURATION_S.toFixed(0)} seconds of clean full-throttle acceleration. Please upload
                            a longer session with more laps.
                          </span>
                        )}
                      </div>
                    </div>
                    {stagedFile && Boolean(activeInspection.sampleRateTooLowError) && (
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

                {/* Auto-Matched / Target Saved Car Notice */}
                {matchedStagedCar && workspaceMode === 'garage' && (
                  <div
                    id="matched-saved-car-banner"
                    className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm text-emerald-100"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Car className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        {stagedTargetGarageCtx && stagedTargetGarageCtx.carId === matchedStagedCar.id ? (
                          <>
                            Adding telemetry to{' '}
                            <strong>{formatVehicleDisplayName(matchedStagedCar.displayName, workspaceMode)}</strong>{' '}
                            &mdash;{' '}
                            <strong className="text-emerald-300">
                              {matchedStagedCar.setups.find(
                                (st) => st.id === stagedTargetGarageCtx.setupId
                              )?.name || 'Active Setup'}
                            </strong>{' '}
                            (
                            <span className="font-mono">
                              {formatWeight(matchedStagedCar.scaleWeightLbs, unitSystem)}
                            </span>
                            ).
                          </>
                        ) : saveAsNewCarOverride ? (
                          <>
                            Saving as a <strong>Separate / New Car</strong> instead of merging into{' '}
                            <strong>{formatVehicleDisplayName(matchedStagedCar.displayName, workspaceMode)}</strong>.
                          </>
                        ) : (
                          <>
                            Matched your saved car:{' '}
                            <strong>{formatVehicleDisplayName(matchedStagedCar.displayName, workspaceMode)}</strong> (
                            <span className="font-mono">
                              {formatWeight(matchedStagedCar.scaleWeightLbs, unitSystem)}
                            </span>
                            ) &mdash; setup pre-filled below.
                          </>
                        )}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        id="unlock-staged-car-btn"
                        type="button"
                        onClick={handleUnlockStagedTargetCar}
                        className="px-2.5 py-1 rounded-lg bg-[#131C2A] hover:bg-[#1B273A] border border-[#2B3B52] text-xs font-semibold text-slate-200 cursor-pointer transition-colors"
                      >
                        Different car? Clear pre-fill
                      </button>
                    </div>
                  </div>
                )}

                {/* Multi-File Batch Sessions Breakdown */}
                {isMultiFileBatch && (
                  <div
                    id="staged-batch-files-panel"
                    className="p-4 rounded-xl bg-[#0C1017] border border-[#1F2937] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#F1F5F9]">
                        Sessions in Batch ({readyBatchItems.length} usable of {stagedBatchItems.length})
                      </span>
                      <span className="text-xs text-[#94A3B8]">
                        Different race tracks &amp; dates are handled automatically per file
                      </span>
                    </div>

                    <div className="divide-y divide-[#1A2434] max-h-60 overflow-y-auto pr-1">
                      {stagedBatchItems.map((item, idx) => {
                        const autoDate =
                          !item.weatherRec?.telemetry_omits_date
                            ? item.weatherRec?.session_local_ymd ||
                              item.weatherRec?.session_timestamp_utc?.slice(0, 10) ||
                              null
                            : null;
                        const needsOptionalDate = item.status === 'ready' && !autoDate;

                        return (
                          <div
                            key={`${item.file.name}_${idx}`}
                            className="py-2 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              {item.status === 'checking' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-xs font-mono text-sky-300 shrink-0">
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  SCANNING
                                </span>
                              ) : item.status === 'ready' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-xs font-mono text-emerald-300 shrink-0">
                                  READY
                                </span>
                              ) : item.status === 'duplicate' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-500/15 border border-slate-500/35 text-xs font-mono text-slate-300 shrink-0">
                                  DUPLICATE
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-xs font-mono text-amber-300 shrink-0">
                                  SKIPPED
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-[#F8FAFC] truncate">
                                  {formatTelemetryFileDisplayName(item.file)}
                                </div>
                                {item.status === 'ready' ? (
                                  <div className="text-xs text-[#94A3B8] flex flex-wrap items-center gap-1.5 mt-0.5">
                                    <span className="text-sky-300 font-medium">
                                      {item.weatherRec?.circuit_name || 'Track GPS'}
                                    </span>
                                    <span>&bull;</span>
                                    <span>
                                      {formatPullDurationPlain(
                                        item.inspection?.wotSamplesCount,
                                        item.inspection?.sampleRateHz
                                      )}
                                    </span>
                                    {autoDate && (
                                      <>
                                        <span>&bull;</span>
                                        <span className="font-mono text-emerald-300">{autoDate}</span>
                                      </>
                                    )}
                                    {item.weatherRec && (
                                      <>
                                        <span>&bull;</span>
                                        <span className="font-mono text-amber-200">
                                          {formatTempFromF(item.weatherRec.ambient_temp_f, unitSystem, 0)} &bull;{' '}
                                          {formatBaroFromInhg(item.weatherRec.baro_inhg, unitSystem)}
                                        </span>
                                        <span>&bull;</span>
                                        <span className="text-sky-200">
                                          {(item.weatherRec.wind_mph ?? 0) > 0.1
                                            ? `Wind ${formatSpeedFromMph(item.weatherRec.wind_mph ?? 0, unitSystem, 0)} ${item.weatherRec.wind_cardinal || ''}`.trim()
                                            : 'Calm Wind'}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                ) : item.skipReason ? (
                                  <div className="text-xs text-[#94A3B8] mt-0.5">{item.skipReason}</div>
                                ) : null}
                              </div>
                            </div>

                            {needsOptionalDate && (
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs text-amber-300">
                                  {item.dateOverride ? 'Exact weather' : 'Est. weather — add date:'}
                                </span>
                                <input
                                  type="date"
                                  aria-label={`Optional session date for ${item.file.name}`}
                                  value={item.dateOverride}
                                  onChange={(e) =>
                                    void handleChangeBatchItemDate(item.sha256, e.target.value)
                                  }
                                  className="impound-input px-2 py-1 text-xs font-mono"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Above-the-Fold Auto-Detected Track, Weather & Multi-Lap File Breakdown */}
                {!isMultiFileBatch && stagedFile && (
                  <div
                    id="staged-auto-context-bar"
                    className="px-4 py-3 rounded-xl bg-[#0C1017] border border-[#1F2937] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center gap-2 text-[#CBD5E1]">
                        {isRecognizingWeather && !weatherRecognition ? (
                          <span className="inline-flex items-center gap-2 text-sky-300">
                            <Loader2 className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
                            <span>Auto-detecting race track &amp; atmospheric weather from GPS&hellip;</span>
                          </span>
                        ) : weatherRecognition ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
                              <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                              {weatherRecognition.circuit_name}
                            </span>
                            <span className="text-xs text-[#94A3B8]">
                              ({formatElevationFromMeters(weatherRecognition.elevation_ft / 3.280839895, unitSystem)}{' '}
                              elev)
                            </span>
                            <span className="text-[#64748B]">&bull;</span>
                            <span className="inline-flex items-center gap-1.5 font-mono text-amber-200">
                              <CloudSun className="w-4 h-4 text-amber-400 shrink-0" />
                              <strong>{formatTempFromF(params.ambient_temp_f, unitSystem, 0)}</strong>
                              <span className="text-[#64748B]">&bull;</span>
                              <span>{formatBaroFromInhg(params.baro_inhg, unitSystem)}</span>
                              <span className="text-[#64748B]">&bull;</span>
                              <span>{params.humidity_pct.toFixed(0)}% RH</span>
                            </span>
                            <span className="text-[#64748B]">&bull;</span>
                            <span className="text-sky-200 font-medium">
                              {(params.wind_speed_mph ?? 0) > 0.1
                                ? `Wind ${formatSpeedFromMph(params.wind_speed_mph ?? 0, unitSystem, 0)} ${
                                    params.wind_dir_deg != null
                                      ? degreesToCompassCardinal(params.wind_dir_deg)
                                      : weatherRecognition.wind_cardinal || ''
                                  }`.trim()
                                : 'Calm Wind'}
                            </span>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
                            <CloudSun className="w-4 h-4 text-amber-400 shrink-0" />
                            <span>
                              Weather: <strong>{formatTempFromF(params.ambient_temp_f, unitSystem, 0)}</strong> &bull;{' '}
                              {formatBaroFromInhg(params.baro_inhg, unitSystem)} &bull; {params.humidity_pct.toFixed(0)}%
                              RH
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {weatherRecognition && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                            <Sparkles className="w-3 h-3" />
                            {weatherRecognition.auto_applied ? 'Auto Track Weather' : 'Custom Weather'}
                          </span>
                        )}

                        {stagedMergedLapGroup && stagedMergedLapGroup.fileCount >= 2 && (
                          <button
                            id="staged-merged-laps-toggle"
                            type="button"
                            aria-expanded={showMergedLapFilesList}
                            onClick={() => setShowMergedLapFilesList((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-200 cursor-pointer transition-colors"
                          >
                            <ListChecks className="w-3.5 h-3.5 text-emerald-300" />
                            <span>
                              {showMergedLapFilesList
                                ? `Hide ${stagedMergedLapGroup.fileCount} Lap Files`
                                : `View All ${stagedMergedLapGroup.fileCount} Accepted Files`}
                            </span>
                            {showMergedLapFilesList ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    {showMergedLapFilesList &&
                      stagedMergedLapGroup &&
                      stagedMergedLapGroup.fileCount >= 2 && (
                        <div
                          id="staged-merged-laps-list"
                          className="pt-2.5 border-t border-[#1A2434] space-y-2"
                        >
                          <div className="text-xs text-[#94A3B8]">
                            All <strong className="text-[#F1F5F9]">{stagedMergedLapGroup.fileCount}</strong> per-lap
                            files were combined into one continuous multi-lap session sharing the track grade map &amp;
                            auto-detected weather above:
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                            {stagedMergedLapGroup.filenames.map((fname, idx) => (
                              <div
                                key={`${fname}_${idx}`}
                                className="px-2.5 py-1.5 rounded-lg bg-[#101620] border border-[#1D283A] flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-mono text-[#E2E8F0] truncate" title={fname}>
                                  {fname}
                                </span>
                                <span className="font-mono text-emerald-300 shrink-0">
                                  Lap {stagedMergedLapGroup.lapNumbers[idx]}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                )}

                {/* 2. Action-First Car Setup Checklist (4 Cards Above the Fold) */}
                <div
                  id="prep-confirmation-panel"
                  className="p-4 sm:p-5 rounded-xl bg-[#0C1017] border border-[#1F2937] space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#1A2434]">
                    <div>
                      <div className="text-sm sm:text-base font-bold text-[#F1F5F9]">
                        Confirm Car Setup
                      </div>
                      <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
                        Search any Year/Make/Model or choose a race profile, confirm tire &amp; weight, and run.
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

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    {/* Left Column (50% Desktop Width): Unified Searchable Car & Aero Setup Card */}
                    <div className="lg:col-span-6">
                      <VehicleAeroSetupCard
                        key={
                          stagedFile
                            ? `${stagedFile.name}_${stagedFile.size}`
                            : selectedPresetObj?.id || 'empty'
                        }
                        chassisList={chassisList}
                        savedCars={workspaceMode === 'garage' ? garageCars : []}
                        matchedSavedCar={workspaceMode === 'garage' ? matchedStagedCar : null}
                        saveAsNewCarOverride={saveAsNewCarOverride}
                        onChangeSaveAsNewCarOverride={setSaveAsNewCarOverride}
                        carTag={carTag}
                        onChangeCarTag={setCarTag}
                        params={params}
                        aeroConfirmed={aeroConfirmed}
                        aeroAutoDetectedReason={aeroAutoDetectedReason}
                        vehicleHeaderHint={
                          activeInspection?.inferredVehicleQuery ||
                          activeInspection?.vehicleHeaderHint ||
                          readyBatchItems[0]?.inspection?.inferredVehicleQuery ||
                          readyBatchItems[0]?.inspection?.vehicleHeaderHint ||
                          null
                        }
                        isDetectingFromLog={
                          stagedReadinessPending ||
                          isAutoLookingUpLogVehicle ||
                          (isMultiFileBatch && batchCheckingCount > 0)
                        }
                        providerConfig={frontierConfig}
                        onSelectCatalogChassis={handleSelectCatalogChassis}
                        onApplyStockOrCustomVehicle={handleApplyStockOrCustomVehicle}
                        onSuggestedWeightAvailable={(wLbs, srcLabel) => {
                          setSuggestedStockWeightLbs(wLbs);
                          setSuggestedStockWeightLabel(srcLabel);
                        }}
                        onOpenPhotoAeroRefiner={() => setShowOptionalPhotoRefiner(true)}
                        photoRefinerOpen={showOptionalPhotoRefiner}
                        activePhotoCount={sharedStagedPhotos.length}
                      />
                    </div>

                    {/* Right Column (50% Desktop Width): Zero-Dead-Space Bento Stack (2. Tire Tiles + [3. Weight | 4. Date]) */}
                    <div className="lg:col-span-6 flex flex-col justify-between gap-3.5">
                      {/* Card 2: 1-Click Tire Compound Selector (2x2 Grid — Zero Dropdown or Empty Void) */}
                      <div
                        id="prep-card-tire"
                        data-confirmed={tireConfirmed}
                        className={`p-3.5 sm:p-4 rounded-xl border transition-colors space-y-2.5 ${
                          tireConfirmed
                            ? 'bg-emerald-950/15 border-emerald-500/45'
                            : showMissingPrepHighlight
                              ? 'bg-amber-950/20 border-amber-400 ring-2 ring-amber-400/50'
                              : 'bg-amber-950/10 border-amber-500/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#F1F5F9]">2. Tire Type</span>
                            <span className="hidden sm:inline text-xs text-[#94A3B8]">
                              {tireConfirmed && selectedTireOption
                                ? `• Crr ${selectedTireOption.crr.toFixed(4)}`
                                : '• Straightaway rolling drag'}
                            </span>
                          </div>
                          {tireConfirmed && tireAutoDetectedReason ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-xs font-mono font-semibold text-sky-300">
                              <Sparkles className="w-3 h-3" />
                              AUTO
                            </span>
                          ) : tireConfirmed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono font-semibold text-emerald-300">
                              <CheckCircle2 className="w-3 h-3" />
                              READY
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-xs font-mono font-semibold text-amber-300">
                              REQUIRED
                            </span>
                          )}
                        </div>

                        <div
                          role="radiogroup"
                          aria-label="Select tire type"
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                        >
                          {(
                            [
                              {
                                value: 'street' as TireCompound,
                                title: 'Street (300TW+)',
                                examples: 'PS4S, ECS02, Touring',
                              },
                              {
                                value: 'hoosier_rces' as TireCompound,
                                title: 'Endurance 200TW',
                                examples: 'RS4, ECF, RCES Spec',
                              },
                              {
                                value: 'r_comp_200tw' as TireCompound,
                                title: '200TW / R-Comp',
                                examples: 'RE-71RS, A052, VR2, RR',
                              },
                              {
                                value: 'slick' as TireCompound,
                                title: 'Full Racing Slick',
                                examples: 'Hoosier R7 / A7, Slick',
                              },
                            ] as const
                          ).map((tile) => {
                            const isSelected = tireConfirmed && params.tire_compound === tile.value;
                            const optMeta = TIRE_COMPOUND_OPTIONS.find(
                              (o) => o.value === tile.value
                            );
                            return (
                              <button
                                key={tile.value}
                                id={`prep-tire-btn-${tile.value}`}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                onClick={() => handleSelectTireCompound(tile.value)}
                                title={optMeta?.label || tile.title}
                                className={`touch-inline px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                                  isSelected
                                    ? 'bg-emerald-500/15 border-emerald-400 text-[#F8FAFC]'
                                    : 'bg-[#0C1017] border-[#243246] hover:border-sky-400/60 text-[#CBD5E1] hover:text-[#F8FAFC]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-semibold leading-tight truncate">
                                    {tile.title}
                                  </div>
                                  <div className="text-xs text-[#94A3B8] mt-0.5 truncate">
                                    {tile.examples}
                                  </div>
                                </div>
                                <span
                                  className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                    isSelected
                                      ? 'border-emerald-400 bg-emerald-500 text-[#04120C]'
                                      : 'border-[#384A64] bg-transparent'
                                  }`}
                                >
                                  {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Bottom Row: Card 3 (Weight w/ Driver) + Card 4 (Session Date) Side-by-Side */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
                        {/* Card 3: Weight w/ Driver (US / Metric + 1-Click Est. Weight Chip) */}
                        <div
                          id="prep-card-weight"
                          data-confirmed={weightConfirmed}
                          className={`p-3.5 sm:p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2.5 ${
                            prepWeightInvalid
                              ? 'bg-red-950/20 border-red-500/55'
                              : weightConfirmed
                                ? 'bg-emerald-950/15 border-emerald-500/45'
                                : showMissingPrepHighlight
                                  ? 'bg-amber-950/20 border-amber-400 ring-2 ring-amber-400/50'
                                  : 'bg-amber-950/10 border-amber-500/40'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-1.5">
                              <label
                                htmlFor="prep-weight-input"
                                className="text-sm font-bold text-[#F1F5F9]"
                              >
                                3. Weight w/ Driver
                              </label>
                              {weightConfirmed ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono font-semibold text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3" />
                                  READY
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-xs font-mono font-semibold text-amber-300">
                                  REQUIRED
                                </span>
                              )}
                            </div>

                            <div className="relative">
                              <input
                                id="prep-weight-input"
                                type="number"
                                step={1}
                                min={
                                  unitSystem === 'metric'
                                    ? SCALE_WEIGHT_MIN_KG
                                    : SCALE_WEIGHT_MIN_LBS
                                }
                                max={
                                  unitSystem === 'metric'
                                    ? SCALE_WEIGHT_MAX_KG
                                    : SCALE_WEIGHT_MAX_LBS
                                }
                                inputMode="numeric"
                                placeholder={
                                  unitSystem === 'metric' ? 'e.g. 1585' : 'e.g. 3495'
                                }
                                value={prepWeightText}
                                onChange={(e) => handleChangePrepWeightText(e.target.value)}
                                className={`impound-input pl-3 pr-12 py-2 font-mono text-sm font-semibold w-full placeholder:text-[#8E9EB3] placeholder:font-normal ${
                                  prepWeightInvalid
                                    ? 'border-red-500! bg-red-950/40! text-red-200!'
                                    : ''
                                }`}
                              />
                              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-[#94A3B8]">
                                {weightUnitLabel(unitSystem)}
                              </span>
                            </div>
                          </div>

                          <div id="prep-weight-summary" className="space-y-1.5">
                            {(() => {
                              const candidateWeightLbs =
                                suggestedStockWeightLbs ||
                                (aeroConfirmed && params.chassis_id !== 'other'
                                  ? selectedChassisObj.default_weight_lbs
                                  : null);
                              if (
                                candidateWeightLbs &&
                                (!weightConfirmed ||
                                  Math.abs(params.scale_weight_lbs - candidateWeightLbs) >= 2)
                              ) {
                                return (
                                  <button
                                    id="use-estimated-weight-chip"
                                    type="button"
                                    onClick={() => {
                                      userEditedWeightRef.current = true;
                                      handleUpdateParams({
                                        scale_weight_lbs: Math.round(candidateWeightLbs),
                                      });
                                    }}
                                    title={
                                      suggestedStockWeightLabel ||
                                      `Use reference track weight for ${formatVehicleDisplayName(selectedChassisObj.make_model, workspaceMode)}`
                                    }
                                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-xs font-semibold text-sky-200 cursor-pointer transition-colors"
                                  >
                                    Use Est. {formatWeight(candidateWeightLbs, unitSystem, 0)} (Curb + Driver)
                                  </button>
                                );
                              }
                              return null;
                            })()}

                            {prepWeightInvalid ? (
                              <div className="text-xs text-red-300">
                                {unitSystem === 'metric'
                                  ? `Enter ${SCALE_WEIGHT_MIN_KG.toLocaleString()}–${SCALE_WEIGHT_MAX_KG.toLocaleString()} kg.`
                                  : `Enter ${SCALE_WEIGHT_MIN_LBS.toLocaleString()}–${SCALE_WEIGHT_MAX_LBS.toLocaleString()} lbs.`}
                              </div>
                            ) : weightConfirmed ? (
                              <div className="text-xs text-[#94A3B8] truncate">
                                <span className="font-mono font-semibold text-emerald-200">
                                  {formatWeight(params.scale_weight_lbs, unitSystem, 0)}
                                </span>{' '}
                                &bull;{' '}
                                {activeInspection?.hasFuelChannel
                                  ? 'Fuel burn auto-adjusted'
                                  : 'Car + driver weight'}
                              </div>
                            ) : (
                              <div className="text-xs text-[#94A3B8]">
                                Car + driver track weight ({weightUnitLabel(unitSystem)})
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Card 4: Session Date (Native <input type="date"> + 1-Click Est. Weather) */}
                        <div
                          id="prep-card-date"
                          data-confirmed={dateConfirmed}
                          className={`p-3.5 sm:p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2.5 ${
                            dateConfirmed
                              ? 'bg-emerald-950/15 border-emerald-500/45'
                              : showMissingPrepHighlight
                                ? 'bg-amber-950/20 border-amber-400 ring-2 ring-amber-400/50'
                                : 'bg-amber-950/10 border-amber-500/40'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-sm font-bold text-[#F1F5F9]">
                                4. Session Date
                              </span>
                              {dateDetectionPending ||
                              (isMultiFileBatch && batchCheckingCount > 0) ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-xs font-mono font-semibold text-sky-300">
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  SCANNING
                                </span>
                              ) : dateConfirmed && (dateAutoDetected || isMultiFileBatch) ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-xs font-mono font-semibold text-sky-300">
                                  <Sparkles className="w-3 h-3" />
                                  AUTO
                                </span>
                              ) : dateConfirmed && dateAutoEstimated ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-xs font-mono font-semibold text-sky-300">
                                  <Sparkles className="w-3 h-3" />
                                  AUTO WEATHER
                                </span>
                              ) : dateConfirmed ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono font-semibold text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3" />
                                  READY
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-xs font-mono font-semibold text-amber-300">
                                  REQUIRED
                                </span>
                              )}
                            </div>

                            {isMultiFileBatch ? (
                              <div className="px-3 py-2 rounded-lg bg-[#101620] border border-[#1E2A3C] text-xs font-medium text-emerald-200">
                                Per-file dates &amp; weather synced above
                              </div>
                            ) : (
                              <SessionDateControl
                                idPrefix="prep-session-date"
                                fullWidth
                                autoApply
                                value={sessionDateOverride}
                                fallbackIsoDate={detectedFallbackIsoDate}
                                isUpdating={isRecognizingWeather}
                                onApply={handleChangeSessionDate}
                              />
                            )}
                          </div>

                          <div id="prep-date-summary" className="space-y-1.5">
                            {!isMultiFileBatch &&
                              !dateConfirmed &&
                              telemetryRequiresDateInput &&
                              !hasValidDateOverride &&
                              !allowEstimatedWeatherForUndated && (
                                <button
                                  id="use-estimated-weather-btn"
                                  type="button"
                                  onClick={() => setAllowEstimatedWeatherForUndated(true)}
                                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-xs font-semibold text-sky-200 cursor-pointer transition-colors"
                                >
                                  No date? Use estimated weather
                                </button>
                              )}

                            {isMultiFileBatch ? (
                              <div className="text-xs text-sky-300 truncate">
                                <span className="font-mono font-semibold text-emerald-200">
                                  {readyBatchItems.length} session
                                  {readyBatchItems.length === 1 ? '' : 's'}
                                </span>{' '}
                                &bull; Auto track weather
                              </div>
                            ) : dateConfirmed ? (
                              <div
                                className="text-xs text-sky-300 truncate"
                                title={weatherRecognition?.session_time_label || undefined}
                              >
                                {isRecognizingWeather
                                  ? 'Updating historical weather…'
                                  : weatherRecognition
                                    ? dateAutoEstimated
                                      ? `Auto: ${formatTempFromF(params.ambient_temp_f, unitSystem, 0)} • ${formatBaroFromInhg(params.baro_inhg, unitSystem)} (add date for wind)`
                                      : `${formatTempFromF(params.ambient_temp_f, unitSystem, 0)} • ${formatBaroFromInhg(params.baro_inhg, unitSystem)} • ${
                                          (params.wind_speed_mph ?? 0) > 0.1
                                            ? `Wind ${formatSpeedFromMph(params.wind_speed_mph ?? 0, unitSystem, 0)} ${
                                                params.wind_dir_deg != null
                                                  ? degreesToCompassCardinal(params.wind_dir_deg)
                                                  : weatherRecognition.wind_cardinal || ''
                                              }`.trim()
                                            : 'Calm Wind'
                                        }`
                                    : 'Historical track weather synced'}
                              </div>
                            ) : (
                              <div className="text-xs text-[#94A3B8]">
                                Historical airport weather for SAE
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Inline Privacy Consent + Sticky Mobile Action Bar */}
                <div className="space-y-3">
                  {stagedFile && (
                    <label className="flex items-start gap-2.5 text-xs text-[#94A3B8] cursor-pointer select-none">
                      <input
                        id="staged-archive-logs-consent-checkbox"
                        type="checkbox"
                        checked={archiveLogsConsent}
                        onChange={(e) => setArchiveLogsConsent(e.target.checked)}
                        className="mt-0.5 accent-sky-400 w-4 h-4 shrink-0"
                      />
                      <span>
                        Help calibrate LapDyno physics &amp; parser support by archiving a compressed copy of this telemetry log (&le;10 MB gzipped). Uncheck to keep telemetry strictly local in this browser.
                      </span>
                    </label>
                  )}

                  <div className="sticky bottom-2 z-20 sm:static rounded-xl bg-[#0E1420]/95 sm:bg-transparent backdrop-blur-xs sm:backdrop-blur-none border border-[#243246] sm:border-0 p-3 sm:p-0 flex flex-wrap items-center justify-between gap-3">
                    <div
                      id="prep-confirmation-summary"
                      className={`text-xs sm:text-sm font-medium ${
                        stagedWotInsufficient
                          ? 'text-red-300'
                          : allPrepConfirmed
                            ? 'text-emerald-300'
                            : 'text-amber-300'
                      }`}
                    >
                      {stagedWotInsufficient
                        ? isMultiFileBatch
                          ? 'None of the selected files had enough clean full-throttle straightaway data.'
                          : activeInspection?.sampleRateTooLowError
                            ? activeInspection.sampleRateTooLowError
                            : 'Not enough clean full-throttle straightaway data in this file.'
                        : allPrepConfirmed
                          ? isMultiFileBatch
                            ? `✓ Setup confirmed — ready to solve & combine ${readyBatchItems.length} sessions.`
                            : '✓ Setup confirmed — ready to run Virtual Dyno.'
                          : `Confirm ${missingPrepLabels.join(', ')} above to run Virtual Dyno.`}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
                      {stagedFile && stagedHasColumnProblem && (
                        <button
                          id="staged-open-mapper-btn"
                          type="button"
                          onClick={handleOpenColumnMapper}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 cursor-pointer transition-colors"
                        >
                          <FileCode2 className="w-4 h-4" />
                          Open Custom Column Mapper
                        </button>
                      )}

                      <button
                        id="staged-run-btn"
                        type="button"
                        aria-disabled={!canRun || isLoading}
                        onClick={handleRunAttempt}
                        title={
                          stagedWotInsufficient
                            ? 'Telemetry session does not have enough full-throttle straightaway data'
                            : !allPrepConfirmed
                              ? `Specify before running: ${missingPrepLabels.join(', ')}`
                              : 'Run Virtual Dyno'
                        }
                        className={
                          !canRun || isLoading
                            ? 'flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-base font-semibold bg-[#171E2B] text-[#94A3B8] border border-[#2B3B52] cursor-pointer transition-colors'
                            : stagedHasColumnProblem || errorMsg
                              ? 'flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-base font-semibold bg-[#172130] hover:bg-[#223047] text-[#E2E8F0] border border-[#384A64] cursor-pointer transition-colors'
                              : 'flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg text-base font-bold bg-emerald-500 hover:bg-emerald-400 text-[#05120C] border border-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.32)] cursor-pointer transition-all'
                        }
                      >
                        <Play className="w-4 h-4 fill-current" />
                        {isMultiFileBatch && readyBatchItems.length >= 2
                          ? `Run Virtual Dyno (${readyBatchItems.length} Sessions)`
                          : 'Run Virtual Dyno'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 4. Compact Expandable Auto-Detected Telemetry & Track Weather Summary Strip */}
                {!isMultiFileBatch && (
                  <div
                    id="staged-telemetry-weather-strip"
                    className="rounded-xl bg-[#0C1017] border border-[#1F2937] p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center gap-2 text-[#CBD5E1]">
                        <Activity className="w-4 h-4 text-sky-400 shrink-0" />
                        {activeInspection?.ready ? (
                          <>
                            <strong className="text-[#F8FAFC]">
                              {activeInspection.flyingLapsCount ?? 0} Full Laps
                            </strong>
                            <span className="text-[#64748B]">&bull;</span>
                            <span className="text-emerald-300 font-mono font-semibold">
                              {formatPullDurationPlain(
                                activeInspection.wotSamplesCount,
                                activeInspection.sampleRateHz
                              )}
                            </span>
                            {activeInspection.gpsOnlyMode && (
                              <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-xs font-mono text-sky-200">
                                GPS-Only WHP ({activeInspection.sampleRateHz} Hz)
                              </span>
                            )}
                          </>
                        ) : (
                          <span>Auto-detected telemetry &amp; track weather</span>
                        )}

                        {weatherRecognition && (
                          <>
                            <span className="text-[#64748B]">&bull;</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#F8FAFC]">
                              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              {weatherRecognition.circuit_name}
                            </span>
                            <span className="text-[#64748B]">&bull;</span>
                            <span className="inline-flex items-center gap-1 font-mono text-amber-200">
                              <CloudSun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              {formatTempFromF(params.ambient_temp_f, unitSystem, 0)} &bull;{' '}
                              {formatBaroFromInhg(params.baro_inhg, unitSystem)}
                            </span>
                            {weatherRecognition.session_time_label && (
                              <span className="hidden md:inline-flex items-center gap-1 text-xs text-[#94A3B8]">
                                <Clock className="w-3 h-3 text-sky-400" />
                                {weatherRecognition.session_time_label}
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {activeInspection?.ready && (
                          <button
                            id="staged-telemetry-details-toggle"
                            type="button"
                            aria-expanded={showStagedTelemetryDetails}
                            onClick={() => setShowStagedTelemetryDetails((v) => !v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#131C2A] hover:bg-[#1B273A] border border-[#2B3B52] text-[#CBD5E1] cursor-pointer"
                          >
                            <span>Session Details</span>
                            {showStagedTelemetryDetails ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          id="staged-weather-advanced-toggle"
                          type="button"
                          aria-expanded={showStagedWeatherAdvanced}
                          onClick={() => setShowStagedWeatherAdvanced((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#131C2A] hover:bg-[#1B273A] border border-[#2B3B52] text-[#CBD5E1] cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                          <span>Weather &amp; Laps</span>
                          {showStagedWeatherAdvanced ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {weatherRecognition?.telemetry_omits_date && !hasValidDateOverride && (
                      <div
                        id="staged-session-date-row"
                        className="pt-2 border-t border-[#1A2434] flex items-center gap-2 text-xs sm:text-sm text-amber-200"
                      >
                        <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          File records time of day (
                          <code className="font-mono text-sky-300">
                            {weatherRecognition.gps_clock_utc || 'UTC'}
                          </code>
                          ) without a calendar date &mdash; pick <strong>4. Session Date</strong> above for exact weather.
                        </span>
                      </div>
                    )}

                    {showStagedTelemetryDetails && activeInspection?.ready && (
                      <div
                        id="staged-telemetry-summary"
                        className="pt-3 border-t border-[#1A2434] space-y-3"
                      >
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3 rounded-lg bg-[#101620] border border-[#1D283A]">
                            <div className="text-xs font-medium text-[#94A3B8]">Data Logger</div>
                            <div className="text-sm font-semibold text-[#F8FAFC] mt-0.5 truncate">
                              {activeInspection.detectedPlatform || stagedFormatLabel || 'Telemetry'}
                            </div>
                            <div className="text-xs font-mono text-sky-300 mt-0.5">
                              {activeInspection.sampleRateHz
                                ? `${activeInspection.sampleRateHz} Hz`
                                : 'Auto rate'}
                            </div>
                          </div>

                          <div className="p-3 rounded-lg bg-[#101620] border border-[#1D283A]">
                            <div className="text-xs font-medium text-[#94A3B8]">Full Laps</div>
                            <div className="text-sm font-mono font-semibold text-[#F8FAFC] mt-0.5">
                              {activeInspection.flyingLapsCount ?? 0} Full Laps
                            </div>
                            <div className="text-xs text-[#94A3B8] mt-0.5">
                              {activeInspection.totalLaps ?? 0} total laps in file
                            </div>
                          </div>

                          <div
                            id="staged-wot-kpi"
                            data-sufficient={activeInspection.wotSufficient ?? true}
                            className="p-3 rounded-lg bg-[#101620] border border-[#1D283A]"
                          >
                            <div className="text-xs font-medium text-[#94A3B8]">Full-Throttle Data</div>
                            <div className="text-sm font-mono font-bold text-emerald-300 mt-0.5">
                              {formatPullDurationPlain(
                                activeInspection.wotSamplesCount,
                                activeInspection.sampleRateHz
                              )}
                            </div>
                            <div className="text-xs text-[#94A3B8] mt-0.5">
                              Clean straightaway pulls
                            </div>
                          </div>

                          <div className="p-3 rounded-lg bg-[#101620] border border-[#1D283A]">
                            <div className="text-xs font-medium text-[#94A3B8]">
                              {activeInspection.gpsOnlyMode ? 'Mode & Top Speed' : 'Gears & Peak RPM'}
                            </div>
                            <div className="text-sm font-mono font-semibold text-[#F8FAFC] mt-0.5 truncate">
                              {activeInspection.gpsOnlyMode
                                ? activeInspection.maxWotRpm
                                  ? `Top ${formatSpeedFromMph(activeInspection.maxWotRpm, unitSystem, 0)}`
                                  : 'GPS-Only Mode'
                                : activeInspection.maxWotRpm
                                  ? `Peak ${activeInspection.maxWotRpm.toLocaleString()} RPM`
                                  : 'Auto-detecting'}
                            </div>
                            <div className="text-xs text-[#94A3B8] mt-0.5 truncate">
                              {formatPlainGearSummary(
                                activeInspection.detectedGearSummary,
                                activeInspection.gpsOnlyMode
                              )}
                            </div>
                          </div>
                        </div>

                        {activeInspection.gpsOnlyMode && !activeInspection.sampleRateTooLowError && (
                          <div
                            id="staged-gps-only-banner"
                            className="p-3 rounded-lg bg-sky-950/35 border border-sky-500/40 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-sky-100"
                          >
                            <span className="min-w-0 flex-1">
                              <strong className="text-sky-200">GPS-Only WHP Mode:</strong> Measures Wheel HP vs. Road Speed from{' '}
                              <span className="font-mono">{activeInspection.sampleRateHz} Hz</span> GPS acceleration &amp; road grade. If your log actually has a custom RPM column, map it here:
                            </span>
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
                      </div>
                    )}

                    {showStagedWeatherAdvanced && (
                      <div
                        id="staged-weather-advanced-drawer"
                        className="pt-3 border-t border-[#1A2434] space-y-3.5"
                      >
                        {weatherRecognition && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#94A3B8] bg-[#101620] border border-[#1D283A] rounded-lg px-3 py-2">
                            <span>
                              Weather Station:{' '}
                              <strong className="text-sky-300">{weatherRecognition.icao_station}</strong> &bull;{' '}
                              {formatElevationFromMeters(weatherRecognition.elevation_ft / 3.280839895, unitSystem)}{' '}
                              elevation &bull; {weatherRecognition.source_badge}
                            </span>
                            <span>
                              SAE {liveFactors.saeCf.toFixed(3)} &bull; STD {liveFactors.stdCf.toFixed(3)} &bull; DIN{' '}
                              {liveFactors.dinCf.toFixed(3)}
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          <div>
                            <label
                              htmlFor="staged-temp-input"
                              className="block text-xs font-medium text-[#94A3B8] mb-1"
                            >
                              Temperature ({unitSystem === 'metric' ? '°C' : '°F'})
                            </label>
                            <input
                              id="staged-temp-input"
                              type="number"
                              step="0.5"
                              value={
                                unitSystem === 'metric'
                                  ? Number(fToC(params.ambient_temp_f).toFixed(1))
                                  : Number(params.ambient_temp_f.toFixed(1))
                              }
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (Number.isFinite(v)) {
                                  handleUpdateParams(
                                    { ambient_temp_f: unitSystem === 'metric' ? cToF(v) : v },
                                    true
                                  );
                                }
                              }}
                              className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="staged-baro-input"
                              className="block text-xs font-medium text-[#94A3B8] mb-1"
                            >
                              Barometer ({unitSystem === 'metric' ? 'hPa' : 'inHg'})
                            </label>
                            <input
                              id="staged-baro-input"
                              type="number"
                              step={unitSystem === 'metric' ? '0.5' : '0.01'}
                              value={
                                unitSystem === 'metric'
                                  ? Number(inhgToHpa(params.baro_inhg).toFixed(1))
                                  : Number(params.baro_inhg.toFixed(2))
                              }
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (Number.isFinite(v)) {
                                  handleUpdateParams(
                                    { baro_inhg: unitSystem === 'metric' ? hpaToInhg(v) : v },
                                    true
                                  );
                                }
                              }}
                              className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="staged-humidity-input"
                              className="block text-xs font-medium text-[#94A3B8] mb-1"
                            >
                              Humidity (%)
                            </label>
                            <input
                              id="staged-humidity-input"
                              type="number"
                              step="1"
                              min="0"
                              max="100"
                              value={params.humidity_pct}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (Number.isFinite(v)) {
                                  handleUpdateParams({ humidity_pct: Math.max(0, Math.min(100, v)) }, true);
                                }
                              }}
                              className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="staged-wind-speed-input"
                              className="flex items-center gap-1 text-xs font-medium text-[#94A3B8] mb-1"
                            >
                              <Wind className="w-3.5 h-3.5 text-sky-400" />
                              Wind ({speedUnitLabel(unitSystem)})
                            </label>
                            <input
                              id="staged-wind-speed-input"
                              type="number"
                              step="0.5"
                              min="0"
                              max="100"
                              value={
                                unitSystem === 'metric'
                                  ? Number(((params.wind_speed_mph ?? 0) * 1.609344).toFixed(1))
                                  : Number((params.wind_speed_mph ?? 0).toFixed(1))
                              }
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (Number.isFinite(v)) {
                                  const mph = unitSystem === 'metric' ? v / 1.609344 : v;
                                  handleUpdateParams({ wind_speed_mph: Math.max(0, mph) }, true);
                                }
                              }}
                              className="impound-input px-2.5 py-1.5 text-sm font-mono w-full"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="staged-wind-dir-input"
                              className="block text-xs font-medium text-[#94A3B8] mb-1"
                            >
                              Wind From (&deg;)
                            </label>
                            <input
                              id="staged-wind-dir-input"
                              type="number"
                              step="5"
                              min="0"
                              max="360"
                              placeholder="Calm"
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

                            {!weatherRecognition?.auto_applied && weatherRecognition && (
                              <button
                                type="button"
                                onClick={handleReapplyTracksideWeather}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reset to Auto Weather
                              </button>
                            )}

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
                            <label htmlFor="staged-laps-window-select" className="text-[#94A3B8]">
                              Laps Used:
                            </label>
                            <select
                              id="staged-laps-window-select"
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
                )}
              </section>
            ) : (
              /* Minimal Initial / Post-Reset Upload Card + 1-Click Samples + Personal "My Cars" Garage Bar */
              <>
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
                    const snap = snapshotDroppedFilesPromise(e.dataTransfer);
                    void snap.filesPromise.then((files) => {
                      if (files.length > 0) {
                        void handleIncomingTelemetryFiles(files);
                      }
                    });
                  }}
                  className={`impound-panel p-8 sm:p-11 max-w-2xl w-full flex flex-col items-center text-center transition-colors ${
                    isEmptyDragging ? 'border-amber-400 bg-amber-500/5' : ''
                  }`}
                >
                  <div className="mb-5">
                    <TrackDynoLogo
                      size={52}
                      stacked
                      subtitle={
                        workspaceMode === 'tech_inspect'
                          ? 'Tech / Class Compliance Dyno'
                          : 'Multi-Lap Telemetry Dynamometer'
                      }
                      onIconClick={handleEmptyIconTap}
                    />
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-bold text-[#F8FAFC] tracking-tight">
                    {workspaceMode === 'tech_inspect'
                      ? 'Inspect Competitor Telemetry for Class Wt/HP & WHP'
                      : 'Upload Telemetry to Measure Wheel HP & Torque'}
                  </h1>
                  <p className="text-sm sm:text-base text-[#94A3B8] mt-3 max-w-lg leading-relaxed">
                    Drop one or more native session logs here or choose files from your computer (
                    <code className="font-mono text-amber-300">.xrk</code>,{' '}
                    <code className="font-mono text-amber-300">.xrz</code>,{' '}
                    <code className="font-mono text-amber-300">.zrk</code>,{' '}
                    <code className="font-mono text-amber-300">.vbo</code>,{' '}
                    <code className="font-mono text-amber-300">.ld</code>,{' '}
                    <code className="font-mono text-amber-300">.ibt</code>,{' '}
                    <code className="font-mono text-amber-300">.csv</code>,{' '}
                    <code className="font-mono text-amber-300">.msl</code>, or{' '}
                    <code className="font-mono text-amber-300">.zip</code>). Supports AiM RaceStudio, Racelogic VBOX,
                    Porsche Track Precision, MoTeC i2, TrackAddict, Harry&apos;s LapTimer, RaceBox, RaceChrono &amp;
                    iRacing (OBD/CAN RPM or 10+ Hz GPS-Only WHP).
                  </p>

                  <div className="mt-7">
                    <button
                      id="initial-upload-btn"
                      type="button"
                      onClick={() => emptyStateFileInputRef.current?.click()}
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-lg text-base font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 shadow-[0_0_22px_rgba(245,158,11,0.25)] cursor-pointer transition-all"
                    >
                      <Upload className="w-5 h-5" />
                      Select Telemetry File(s)
                    </button>
                  </div>

                  {presets.length > 0 && (
                    <div className="mt-7 pt-4 border-t border-[#1A2434] w-full max-w-lg space-y-2.5">
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                          1-Click Instant Demo:
                        </span>
                        {presets
                          .filter((p) => !p.id.startsWith('tamper_'))
                          .slice(0, 2)
                          .map((p) => (
                            <button
                              key={p.id}
                              id={`quick-sample-btn-${p.id}`}
                              type="button"
                              onClick={() => void handleQuickRunSampleFromHome(p.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-sky-200 border border-sky-500/40 cursor-pointer transition-colors"
                            >
                              <Play className="w-3 h-3 fill-current text-emerald-400" />
                              <span>{formatVehicleDisplayName(p.label, workspaceMode)}</span>
                            </button>
                          ))}
                      </div>

                      <div className="flex items-center justify-center gap-2 text-xs sm:text-sm text-[#94A3B8]">
                        <FileSpreadsheet className="w-4 h-4 text-[#94A3B8] shrink-0" />
                        <select
                          id="initial-sample-selector"
                          aria-label="Or run any sample telemetry session immediately"
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              void handleQuickRunSampleFromHome(e.target.value);
                            }
                          }}
                          className="bg-transparent text-xs sm:text-sm text-[#94A3B8] hover:text-[#E2E8F0] focus:outline-none cursor-pointer max-w-[300px] truncate"
                        >
                          <option value="" className="bg-[#0C1017] text-[#94A3B8]">
                            More sample sessions ({presets.filter((p) => workspaceMode === 'tech_inspect' || teamTorqueMode || !p.id.startsWith('tamper_')).length})&hellip;
                          </option>
                          {presets
                            .filter(
                              (p) =>
                                workspaceMode === 'tech_inspect' ||
                                teamTorqueMode ||
                                !p.id.startsWith('tamper_')
                            )
                            .map((p) => (
                              <option key={p.id} value={p.id} className="bg-[#0C1017] text-[#E2E8F0]">
                                {formatVehicleDisplayName(p.label, workspaceMode)}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  )}
                </section>

                {workspaceMode === 'garage' ? (
                  <MyCarsBar
                    cars={garageCars}
                    sessions={garageSessions}
                    onOpenCar={handleOpenSavedCar}
                    onDeleteCar={handleDeleteSavedCar}
                  />
                ) : (
                  <div className="mt-4 max-w-2xl w-full rounded-xl bg-amber-950/25 border border-amber-500/40 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-200">
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>
                        <strong>Tech / Class Inspection Mode:</strong> Inspected logs run ephemerally and never modify your saved cars.
                      </span>
                    </span>
                    {garageCars.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setWorkspaceMode('garage')}
                        className="px-2.5 py-1 rounded-lg bg-[#131C2A] hover:bg-[#1B273A] border border-[#2B3B52] text-xs font-semibold text-sky-200 shrink-0 cursor-pointer"
                      >
                        Switch to My Cars ({garageCars.length})
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Non-blocking 5-Second Undo Toast after deleting a garage session */}
        {undoDeletedSession && (
          <div
            id="session-delete-undo-toast"
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-5 right-5 z-40 rounded-xl bg-[#0F172A] border border-sky-400/50 shadow-2xl px-4 py-3 flex items-center gap-3 text-xs sm:text-sm text-[#F8FAFC]"
          >
            <span>
              Removed <strong>{undoDeletedSession.record.filename}</strong>
            </span>
            <button
              id="undo-delete-session-btn"
              type="button"
              onClick={() => void handleUndoDeleteSession()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold cursor-pointer transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
          </div>
        )}
      </main>

      <footer
        id="trackdyno-site-footer"
        className="no-print w-full border-t border-[#182232] bg-[#0C111A]/85 mt-auto"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>&copy; {COPYRIGHT_YEAR} LapDyno &bull; Beta Preview</span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                id="open-beta-disclaimer-btn"
                type="button"
                onClick={() => setShowBetaDisclaimerModal(true)}
                className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 underline underline-offset-2 font-medium cursor-pointer transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Privacy, Terms &amp; Beta Disclaimer</span>
              </button>
              <span className="hidden sm:inline text-[#2C3A4E]" aria-hidden="true">|</span>
              <span className="font-mono text-[#94A3B8]">Multi-Lap Telemetry Dynamometer</span>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-[#94A3B8]">
            <strong className="font-semibold text-[#E2E8F0]">Beta Disclaimer:</strong> LapDyno
            Beta is experimental software provided &ldquo;AS IS&rdquo; without warranty for
            off-track informational and evaluation use only. All WHP, torque, aerodynamic drag, and
            class figures are mathematical estimates derived from user-supplied logs and
            inputs&mdash;not physical dyno measurements, ECU tuning advice, or official
            sanctioning-body compliance certifications. Motorsport involves inherent risk; never use
            while driving, and do not rely on these estimates for engine calibration, vehicle
            safety, or competition eligibility.
          </p>
        </div>
      </footer>

      {showCertificateModal && displayedAnalysis && (
        <ComplianceCertificateModal
          data={displayedAnalysis}
          teamTorqueMode={teamTorqueMode}
          acceptedWhpLimit={acceptedWhpLimit}
          correctionMode={correctionMode}
          onChangeCorrectionMode={handleChangeCorrectionMode}
          pinnedBaseline={pinnedBaseline}
          visionAssessment={visionAssessment}
          isUpdating={isLoading}
          currentWeightLbs={params.scale_weight_lbs}
          onEmailPdf={() => {
            setShowCertificateModal(false);
            setShowEmailDynoModal(true);
          }}
          onClose={() => setShowCertificateModal(false)}
        />
      )}

      {showEmailDynoModal && displayedAnalysis && (
        <EmailDynoSheetModal
          data={displayedAnalysis}
          correctionMode={correctionMode}
          teamTorqueMode={teamTorqueMode}
          acceptedWhpLimit={acceptedWhpLimit}
          pinnedBaseline={pinnedBaseline}
          isUpdating={isLoading}
          currentWeightLbs={params.scale_weight_lbs}
          onClose={() => setShowEmailDynoModal(false)}
        />
      )}

      {showOptionalPhotoRefiner && (stagedFile || selectedPresetObj) && (
        <ModalShell
          id="photo-aero-modal"
          ariaLabelledBy="photo-aero-modal-title"
          onClose={() => setShowOptionalPhotoRefiner(false)}
          maxWidthClass="max-w-2xl"
        >
          <div className="impound-panel p-5 sm:p-6 space-y-4 border border-sky-500/35 shadow-2xl">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1E293B]">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Camera className="w-5 h-5 text-sky-400 shrink-0" />
                  <h2 id="photo-aero-modal-title" className="text-base sm:text-lg font-bold text-[#F8FAFC]">
                    Submit Car Photos &mdash; AI Aero Detection
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#94A3B8]">
                  Drop or upload 1&ndash;4 photos of your car (front 3/4, side, or rear) to automatically detect wings,
                  splitters, dive planes, and aerodynamic drag.
                </p>
              </div>
              <button
                id="close-photo-aero-modal-btn"
                type="button"
                aria-label="Close photo aero modal"
                onClick={() => setShowOptionalPhotoRefiner(false)}
                className="p-1.5 rounded-lg bg-[#131C2A] hover:bg-[#1E2B3E] border border-[#2B3B52] text-[#CBD5E1] hover:text-white cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PreRunPhotoAeroCard
              inModal
              onCloseModal={() => setShowOptionalPhotoRefiner(false)}
              selectedChassis={selectedChassisObj}
              aeroConfirmed={aeroConfirmed}
              weightConfirmed={weightConfirmed}
              params={params}
              telemetryVehicleHint={
                activeInspection?.inferredVehicleQuery ||
                activeInspection?.vehicleHeaderHint ||
                readyBatchItems[0]?.inspection?.inferredVehicleQuery ||
                readyBatchItems[0]?.inspection?.vehicleHeaderHint ||
                null
              }
              providerConfig={frontierConfig}
              visionAssessment={visionAssessment}
              onChangeVisionAssessment={setVisionAssessment}
              onApplyVisionPrior={handleApplyVisionPrior}
              onClearVisionPrior={handleClearVisionPrior}
              stagedPhotosProp={sharedStagedPhotos}
              onChangeStagedPhotos={setSharedStagedPhotos}
            />
          </div>
        </ModalShell>
      )}

      {showBetaDisclaimerModal && (
        <BetaDisclaimerModal onClose={() => setShowBetaDisclaimerModal(false)} />
      )}

      {showFeedbackModal && (
        <UserFeedbackModal
          activeScreen={activeUsabilityScreen}
          contextSummary={[
            `Screen: ${activeUsabilityScreen}`,
            `Mode: ${workspaceMode}`,
            displayedAnalysis?.chassis?.name
              ? `Car: ${displayedAnalysis.chassis.name}`
              : stagedFile
                ? `Staged: ${stagedFile.name}`
                : null,
            displayedAnalysis?.detected_platform
              ? `Logger: ${displayedAnalysis.detected_platform}`
              : stagedFormatLabel
                ? `Logger: ${stagedFormatLabel}`
                : null,
            displayedAnalysis?.track_name ? `Track: ${displayedAnalysis.track_name}` : null,
            displayedAnalysis
              ? `Peak: ${displayedAnalysis.compliance.peak_whp.toFixed(1)} WHP`
              : null,
          ]
            .filter(Boolean)
            .join(' • ')
            .slice(0, 300)}
          onClose={handleCloseFeedbackModal}
        />
      )}

      {showHeatmapOverlay && <UsabilityHeatmapOverlay activeScreen={activeUsabilityScreen} />}
      </div>
    </AppPreferencesContext.Provider>
  );
}

export default App;
