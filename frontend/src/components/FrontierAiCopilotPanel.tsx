import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Cpu,
  EyeOff,
  FileCode2,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeVehiclePhotosForPriors,
  fileToResizedDataUrl,
  MAX_VEHICLE_PHOTOS,
  recomputeAssessmentFromFeatures,
  runZeroShotChannelMapper,
} from '../frontierAi';
import { archiveVehiclePhotoSubmission } from '../photoArchiveTelemetry';
import { useAppPreferences } from '../preferencesContext';
import { createObfuscatedCustomEcuDemoFile } from '../offlineEngine';
import { SAMPLE_IMPOUND_PHOTOS, type SampleImpoundPhoto } from '../sampleImpoundPhotos';
import {
  buildStockSpecOverrideLabel,
  computeEffectiveStockCdaM2,
  DEFAULT_DRIVER_GEAR_WEIGHT_LBS,
  HPDE_OPEN_WINDOWS_DELTA_CDA_M2,
  lookupStockVehicleSpecs,
  STOCK_SPEC_CDA_BOUND_PCT,
} from '../stockSpecLookup';
import type { ApplyVisionPriorOptions } from './PreRunPhotoAeroCard';
import type {
  ChannelOverrideSpec,
  ChassisProfile,
  FrontierProviderConfig,
  FrontierProviderMode,
  SolveParams,
  VisionPriorAssessment,
  ZeroShotChannelMapItem,
  ZeroShotSchemaResult,
} from '../types';

export type FrontierTabId = 'vision' | 'mapper';

interface FrontierAiCopilotPanelProps {
  activeTab: FrontierTabId;
  onSelectTab: (tab: FrontierTabId) => void;
  onClose: () => void;
  providerConfig: FrontierProviderConfig;
  onUpdateProviderConfig: (patch: Partial<FrontierProviderConfig>) => void;
  selectedChassis: ChassisProfile;
  params: SolveParams;
  stagedFile: File | null;
  visionAssessment: VisionPriorAssessment | null;
  onChangeVisionAssessment: (next: VisionPriorAssessment | null) => void;
  zeroShotSchema: ZeroShotSchemaResult | null;
  onChangeZeroShotSchema: (next: ZeroShotSchemaResult | null) => void;
  onApplyVisionPrior: (opts: ApplyVisionPriorOptions) => void;
  onClearVisionPrior: () => void;
  onStageCustomDemoFile: (file: File) => Promise<void>;
  onApplyChannelOverrides: (overrides: Record<string, ChannelOverrideSpec>) => void;
  onClearChannelOverrides: () => void;
}

interface PhotoInputItem {
  id: string;
  label: string;
  dataUrl: string;
  presetTags?: string[];
  presetChassisId?: string;
}

// ---------------------------------------------------------------------------
// Custom Column Mapper: GPS-Only WHP Mode only strictly requires Speed + GPS Lat/Lon;
// Engine Speed (RPM) is surfaced prominently at the top as Recommended (unlocks Torque & Gears).
// ---------------------------------------------------------------------------
const CORE_MAPPER_CHANNELS: { key: string; label: string; unit: string; required: boolean }[] = [
  // '' = Auto: the engines check the speed unit against the GPS track when the file is run.
  { key: 'velocity_kmh', label: 'Ground Speed', unit: '', required: true },
  { key: 'lat_deg', label: 'GPS Latitude', unit: 'deg', required: true },
  { key: 'lon_deg', label: 'GPS Longitude', unit: 'deg', required: true },
  { key: 'rpm', label: 'Engine Speed (RPM — optional for GPS-Only WHP)', unit: 'rpm', required: false },
];
const REQUIRED_MAPPER_CHANNELS = CORE_MAPPER_CHANNELS.filter((c) => c.required);
const REQUIRED_MAPPER_KEYS = new Set(REQUIRED_MAPPER_CHANNELS.map((c) => c.key));

const MAPPER_UNIT_OPTIONS: Record<string, string[]> = {
  velocity_kmh: ['', 'km/h', 'mph', 'm/s', 'knots'],
  rpm: ['rpm'],
  lat_deg: ['deg'],
  lon_deg: ['deg'],
  tps_pct: ['%', 'ratio'],
  alt_m: ['m', 'ft'],
  brake_bar: ['bar', 'psi', 'kPa', 'MPa', '%'],
  lat_g: ['g', 'm/s²'],
  time_s: ['s', 'ms'],
  satellites: ['count'],
};

const MAPPER_UNIT_LABELS: Record<string, string> = {
  '': 'Auto (GPS check)',
  '%': '% (0–100)',
  ratio: 'ratio (0–1)',
};

const mapperChannelLabel = (m: ZeroShotChannelMapItem): string =>
  CORE_MAPPER_CHANNELS.find((c) => c.key === m.canonical_key)?.label ?? m.canonical_label;

/** Unit choices for a row; always includes the currently detected unit so the select never shows blank. */
const mapperUnitOptions = (m: ZeroShotChannelMapItem): string[] => {
  const base = MAPPER_UNIT_OPTIONS[m.canonical_key] ?? [];
  const current = (m.inferred_unit || '').trim();
  if (current && !base.includes(current)) return [current, ...base];
  return base.length > 0 ? base : current ? [current] : [];
};

/** Guarantees a selectable row for every core channel (Speed, Lat, Lon, and optional RPM). */
const withRequiredMapperRows = (mappings: ZeroShotChannelMapItem[]): ZeroShotChannelMapItem[] => {
  const synthesized = CORE_MAPPER_CHANNELS.filter(
    (c) => !mappings.some((m) => m.canonical_key === c.key)
  ).map<ZeroShotChannelMapItem>((c) => ({
    canonical_key: c.key,
    canonical_label: c.label,
    source_column: null,
    inferred_unit: c.unit,
    confidence_pct: 0,
    rationale: c.required
      ? `Required — select ${c.label} column`
      : 'Recommended for Wheel Torque & Gears (leave blank for 10+ Hz GPS-Only WHP)',
  }));
  return synthesized.length > 0 ? [...synthesized, ...mappings] : mappings;
};

const buildOverridesFromMappings = (
  mappings: ZeroShotChannelMapItem[]
): Record<string, ChannelOverrideSpec> => {
  const overrides: Record<string, ChannelOverrideSpec> = {};
  for (const m of mappings) {
    if (m.source_column) {
      overrides[m.canonical_key] = {
        column: m.source_column,
        unit: m.inferred_unit,
      };
    }
  }
  return overrides;
};

const channelOverridesEqual = (
  a: Record<string, ChannelOverrideSpec> | undefined,
  b: Record<string, ChannelOverrideSpec> | undefined
): boolean => {
  const ka = Object.keys(a || {}).sort();
  const kb = Object.keys(b || {}).sort();
  if (ka.length !== kb.length) return false;
  return ka.every(
    (k, i) =>
      k === kb[i] &&
      a?.[k]?.column === b?.[k]?.column &&
      (a?.[k]?.unit || '') === (b?.[k]?.unit || '')
  );
};

const MAPPER_SELECT_CLASS =
  'w-full rounded-md border bg-[#0C1017] px-2 py-1 text-xs font-mono [color-scheme:dark] focus:outline-none focus:border-amber-500 cursor-pointer';

export const FrontierAiCopilotPanel: React.FC<FrontierAiCopilotPanelProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  providerConfig,
  onUpdateProviderConfig,
  selectedChassis,
  params,
  stagedFile,
  visionAssessment,
  onChangeVisionAssessment,
  zeroShotSchema,
  onChangeZeroShotSchema,
  onApplyVisionPrior,
  onClearVisionPrior,
  onStageCustomDemoFile,
  onApplyChannelOverrides,
  onClearChannelOverrides,
}) => {
  const { archivePhotosConsent, setArchivePhotosConsent } = useAppPreferences();
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const lastAnalyzedChassisIdRef = useRef<string>(selectedChassis.id);
  const [showAdvancedAiSettings, setShowAdvancedAiSettings] = useState(false);
  const [photos, setPhotos] = useState<PhotoInputItem[]>(() =>
    (visionAssessment?.photo_thumbnails || []).map((dataUrl, i) => ({
      id: `seeded_photo_${i}`,
      label: visionAssessment?.photo_viewpoints?.[i]?.photo_name || `Photo ${i + 1}`,
      dataUrl,
    }))
  );
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [isBusyVision, setIsBusyVision] = useState(false);
  const [isBusyMapper, setIsBusyMapper] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Quick Stock Car Override & Baseline Lookup (never requires manual numerical Cd·A entry)
  const [quickCarQuery, setQuickCarQuery] = useState<string>(
    params.custom_make_model || (params.chassis_id === 'other' ? '' : selectedChassis.make_model)
  );
  const [quickDriverLbsText, setQuickDriverLbsText] = useState<string>(
    String(DEFAULT_DRIVER_GEAR_WEIGHT_LBS)
  );
  const [quickWindowsDown, setQuickWindowsDown] = useState<boolean>(true);
  const [isLookingUpQuickSpec, setIsLookingUpQuickSpec] = useState<boolean>(false);
  const [quickSpecStatus, setQuickSpecStatus] = useState<string | null>(null);

  const handleQuickStockLookupAndApply = async () => {
    const q = quickCarQuery.trim();
    if (q.length < 2) {
      setLocalError('Enter Year, Make & Model first (e.g. "2019 Audi RS3").');
      return;
    }
    setLocalError(null);
    setQuickSpecStatus(null);
    setIsLookingUpQuickSpec(true);
    try {
      const spec = await lookupStockVehicleSpecs(q, providerConfig);
      const effCda = computeEffectiveStockCdaM2(spec.stock_cda_m2, quickWindowsDown);
      const drv = Number(quickDriverLbsText);
      const driverLbs = Number.isFinite(drv) && drv >= 0 && drv <= 500 ? Math.round(drv) : 190;
      const totalLbs = Math.round(spec.curb_weight_lbs + driverLbs);
      setQuickCarQuery(spec.canonical_name);
      onApplyVisionPrior({
        cdaOverrideM2: effCda,
        cdaBoundPct: STOCK_SPEC_CDA_BOUND_PCT,
        label: buildStockSpecOverrideLabel(spec.canonical_name, quickWindowsDown),
        chassisIdOverride: 'other',
        customMakeModel: spec.canonical_name,
        customVehicleCategory: spec.vehicle_category,
        customDrivetrainLossPct: spec.drivetrain_loss_pct,
        customFuelTankLbs: spec.fuel_tank_lbs,
        scaleWeightLbsOverride: totalLbs,
        forceWeightSync: true,
        autoDetectedReason: `Stock spec lookup (${effCda.toFixed(3)} m²)`,
      });
      setQuickSpecStatus(
        `Applied ${spec.canonical_name}: Baseline Cd·A ${effCda.toFixed(3)} m², ${totalLbs.toLocaleString()} lbs (${spec.curb_weight_lbs.toLocaleString()} curb + ${driverLbs} driver), ${spec.drivetrain} ${spec.drivetrain_loss_pct.toFixed(1)}% loss.`
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to look up stock vehicle specs.');
    } finally {
      setIsLookingUpQuickSpec(false);
    }
  };

  const runVisionOnPhotos = async (
    nextPhotos: PhotoInputItem[],
    preserveNotice?: string | null
  ) => {
    if (nextPhotos.length === 0) {
      onChangeVisionAssessment(null);
      return;
    }
    if (!preserveNotice) {
      setLocalError(null);
    }
    setIsBusyVision(true);
    try {
      const photoInputs = nextPhotos.map((p) => ({
        name: p.label,
        dataUrl: p.dataUrl,
        presetTags: p.presetTags,
        presetChassisId: p.presetChassisId,
      }));
      const res = await analyzeVehiclePhotosForPriors(
        photoInputs,
        selectedChassis,
        selectedChassis.default_mod_factor,
        providerConfig,
        { openIdentificationMode: selectedChassis.id === 'other' }
      );
      lastAnalyzedChassisIdRef.current = selectedChassis.id;
      onChangeVisionAssessment(res);
      if (res.same_vehicle_verified !== false) {
        const isUnlisted =
          selectedChassis.id === 'other' ||
          (res.chassis_match_verified === false && !res.matched_catalog_chassis_id);
        void archiveVehiclePhotoSubmission({
          photos: photoInputs,
          assessment: res,
          isUnlistedCar: isUnlisted,
          catalogChassisId: isUnlisted ? 'other' : selectedChassis.id,
          identificationSource:
            selectedChassis.id === 'other' || res.chassis_match_verified === false
              ? 'vision_ai'
              : 'catalog_selected',
          resolvedMakeModel:
            (res.detected_make_model || '').trim() || selectedChassis.make_model,
          vehicleCategory: isUnlisted
            ? res.inferred_vehicle_category || 'sports_coupe'
            : 'catalog_preset',
          scaleWeightLbs: params.scale_weight_lbs,
          overwrittenCdaM2: res.overwritten_cda_m2,
        });
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Vision prior analysis failed');
    } finally {
      setIsBusyVision(false);
    }
  };

  // Re-verify make/model match automatically if the user changes the expected chassis while photos are staged
  useEffect(() => {
    if (photos.length > 0 && lastAnalyzedChassisIdRef.current !== selectedChassis.id) {
      lastAnalyzedChassisIdRef.current = selectedChassis.id;
      void runVisionOnPhotos(photos);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChassis.id]);

  // Auto-inspect staged file when opening Custom Column Mapper tab
  useEffect(() => {
    if (activeTab === 'mapper' && stagedFile && !zeroShotSchema && !isBusyMapper) {
      void handleInspectFileSchema(stagedFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, stagedFile]);

  const handleUploadPhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);

    const remainingSlots = MAX_VEHICLE_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setLocalError(
        `Maximum of ${MAX_VEHICLE_PHOTOS} vehicle photos reached (${MAX_VEHICLE_PHOTOS} / ${MAX_VEHICLE_PHOTOS}). Remove a photo or click Clear before adding another angle.`
      );
      return;
    }

    const imageFiles = Array.from(fileList).filter(
      (f) => f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name)
    );
    if (imageFiles.length === 0) {
      setLocalError('Please select up to 4 vehicle image files (.jpg, .png, .webp).');
      return;
    }

    let capNotice: string | null = null;
    if (imageFiles.length > remainingSlots) {
      capNotice = `Selected ${imageFiles.length} photos — loaded the first ${remainingSlots} to enforce the ${MAX_VEHICLE_PHOTOS}-photo maximum.`;
      setLocalError(capNotice);
    }

    setIsBusyVision(true);
    try {
      const toLoad = imageFiles.slice(0, remainingSlots);
      const added: PhotoInputItem[] = [];
      for (let i = 0; i < toLoad.length; i++) {
        const f = toLoad[i];
        const dataUrl = await fileToResizedDataUrl(f, 768, 512);
        added.push({
          id: `${f.name}-${Date.now()}-${i}`,
          label: f.name,
          dataUrl,
        });
      }
      const combined = [...photos, ...added].slice(0, MAX_VEHICLE_PHOTOS);
      setPhotos(combined);
      await runVisionOnPhotos(combined, capNotice);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to read vehicle photo');
      setIsBusyVision(false);
    }
  };

  const handleRemovePhoto = async (photoId: string) => {
    const next = photos.filter((p) => p.id !== photoId);
    setPhotos(next);
    setLocalError(null);
    if (next.length === 0) {
      onChangeVisionAssessment(null);
      if (params.cda_override_m2 != null) {
        onClearVisionPrior();
      }
    } else {
      await runVisionOnPhotos(next);
    }
  };

  const handleLoadSamplePhoto = async (sample: SampleImpoundPhoto) => {
    const item: PhotoInputItem = {
      id: sample.id,
      label: sample.label,
      dataUrl: sample.dataUrl,
      presetTags: sample.presetTags,
      presetChassisId: sample.chassisId,
    };
    setPhotos([item]);
    await runVisionOnPhotos([item]);
  };

  const handleClearPhotos = () => {
    setPhotos([]);
    onChangeVisionAssessment(null);
    setLocalError(null);
  };

  const handleToggleAeroFeature = (featureId: string) => {
    if (!visionAssessment) return;
    const updatedFeatures = visionAssessment.aero_features.map((f) =>
      f.id === featureId ? { ...f, detected: !f.detected } : f
    );
    const recomputed = recomputeAssessmentFromFeatures(visionAssessment, updatedFeatures);
    onChangeVisionAssessment(recomputed);
  };

  const stagedFileRef = useRef<File | null>(stagedFile);
  const autoInspectAttemptRef = useRef<File | null>(null);

  useEffect(() => {
    stagedFileRef.current = stagedFile;
  }, [stagedFile]);

  const handleInspectFileSchema = async (
    targetFile: File | null,
    forceLocalInstant = false
  ) => {
    if (!targetFile) {
      setLocalError('Stage a telemetry file (.xrk, .xrz, .csv, .vbo, .zip, .tsv, .msl, .txt) first or click Stage Sample Custom ECU Log.');
      return;
    }
    setLocalError(null);
    setIsBusyMapper(true);
    try {
      const effectiveCfg: FrontierProviderConfig = forceLocalInstant
        ? { mode: 'offline_edge', apiKey: '', modelName: 'offline-edge-v1' }
        : providerConfig;
      const { schema } = await runZeroShotChannelMapper(targetFile, effectiveCfg);
      // Ignore results for a file that is no longer staged (user dropped a new file mid-scan)
      if (stagedFileRef.current === targetFile) {
        onChangeZeroShotSchema(schema);
        autoInspectAttemptRef.current = null;
      }
    } catch (err) {
      if (stagedFileRef.current === targetFile) {
        setLocalError(err instanceof Error ? err.message : 'Custom column inspection failed');
      }
    } finally {
      setIsBusyMapper(false);
    }
  };

  // Opening the Custom Column Mapper with a staged file auto-scans it instantaneously (<5ms)
  // using the deterministic local header analyzer; optional cloud AI runs on explicit click.
  const inspectFileSchemaRef = useRef(handleInspectFileSchema);
  useEffect(() => {
    inspectFileSchemaRef.current = handleInspectFileSchema;
  });
  useEffect(() => {
    if (activeTab !== 'mapper' || !stagedFile || zeroShotSchema || isBusyMapper) {
      return;
    }
    if (autoInspectAttemptRef.current === stagedFile) return;
    autoInspectAttemptRef.current = stagedFile;
    void inspectFileSchemaRef.current(stagedFile, true);
  }, [activeTab, stagedFile, zeroShotSchema, isBusyMapper]);

  const handleLoadAndInspectCustomEcuDemo = async () => {
    setLocalError(null);
    setIsBusyMapper(true);
    try {
      const demoFile = createObfuscatedCustomEcuDemoFile();
      await onStageCustomDemoFile(demoFile);
      const { schema } = await runZeroShotChannelMapper(demoFile, providerConfig);
      onChangeZeroShotSchema(schema);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to stage custom ECU demo file');
    } finally {
      setIsBusyMapper(false);
    }
  };

  // ---- Interactive Custom Column Mapper state (derived from the editable schema) ----
  const mapperRows = zeroShotSchema ? withRequiredMapperRows(zeroShotSchema.mappings) : [];
  const mapperColumnOptions: string[] = [];
  if (zeroShotSchema) {
    const seen = new Set<string>();
    for (const col of [
      ...(zeroShotSchema.extracted_columns || []),
      ...mapperRows.map((m) => m.source_column || ''),
    ]) {
      if (!col || !col.trim() || seen.has(col)) continue;
      seen.add(col);
      mapperColumnOptions.push(col);
    }
  }
  const mapperColumnUsedBy = new Map<string, string>();
  for (const m of mapperRows) {
    if (m.source_column && !mapperColumnUsedBy.has(m.source_column)) {
      mapperColumnUsedBy.set(m.source_column, mapperChannelLabel(m));
    }
  }
  const mapperMissingRequired = mapperRows.filter(
    (m) => REQUIRED_MAPPER_KEYS.has(m.canonical_key) && !m.source_column
  );
  const mapperMissingLabels = mapperMissingRequired.map(mapperChannelLabel);
  const mapperOverrides = buildOverridesFromMappings(mapperRows);
  const hasChannelOverrides =
    Boolean(params.channel_overrides) && Object.keys(params.channel_overrides || {}).length > 0;
  const isMappingAppliedAndCurrent =
    hasChannelOverrides && channelOverridesEqual(mapperOverrides, params.channel_overrides);
  const applyMappingLabel = isMappingAppliedAndCurrent
    ? 'Column Mapping Applied (Click Run)'
    : hasChannelOverrides
      ? 'Apply Updated Column Mapping'
      : 'Apply Custom Column Mapping';
  // Hide static analyzer warnings like "Missing Engine Speed (RPM): ..." once the user maps that channel
  const visibleMapperWarnings = zeroShotSchema
    ? zeroShotSchema.warnings.filter((w) => {
        const wl = w.trim().toLowerCase();
        if (!wl.startsWith('missing ')) return true;
        return !mapperRows.some(
          (m) =>
            m.source_column &&
            (wl.startsWith(`missing ${m.canonical_label.toLowerCase()}`) ||
              wl.startsWith(`missing ${mapperChannelLabel(m).toLowerCase()}`))
        );
      })
    : [];

  const handleChangeMapperRow = (
    canonicalKey: string,
    patch: { source_column?: string | null; inferred_unit?: string }
  ) => {
    if (!zeroShotSchema) return;
    const target = mapperRows.find((m) => m.canonical_key === canonicalKey);
    if (!target) return;
    const targetLabel = mapperChannelLabel(target);
    const newCol = patch.source_column;
    const nextRows = mapperRows.map((m) => {
      const isRequired = REQUIRED_MAPPER_KEYS.has(m.canonical_key);
      const label = mapperChannelLabel(m);
      if (m.canonical_key === canonicalKey) {
        const next: ZeroShotChannelMapItem = { ...m, user_selected: true };
        if (newCol !== undefined) {
          next.source_column = newCol;
          next.confidence_pct = newCol ? 100 : 0;
          next.rationale = newCol
            ? `Selected manually: file column "${newCol}".`
            : isRequired
              ? `Required — select ${label} column`
              : 'Optional — not mapped';
        }
        if (patch.inferred_unit !== undefined) {
          next.inferred_unit = patch.inferred_unit;
          if (next.source_column) {
            next.rationale = patch.inferred_unit
              ? `Selected manually: file column "${next.source_column}" in ${patch.inferred_unit}.`
              : `Selected manually: file column "${next.source_column}", unit on Auto (checked against GPS on Run).`;
          }
        }
        return next;
      }
      // A file column can only feed one channel: un-assign it from any other row
      if (newCol && m.source_column === newCol) {
        return {
          ...m,
          source_column: null,
          confidence_pct: 0,
          user_selected: true,
          rationale: isRequired
            ? `Required — "${newCol}" is now used for ${targetLabel}; select another column`
            : `Not mapped — "${newCol}" is now used for ${targetLabel}`,
        };
      }
      return m;
    });
    onChangeZeroShotSchema({ ...zeroShotSchema, mappings: nextRows });
  };

  const handleApplyZeroShotMappings = () => {
    if (!zeroShotSchema || mapperMissingRequired.length > 0) return;
    onApplyChannelOverrides(mapperOverrides);
    onClose();
    if (typeof document !== 'undefined') {
      window.setTimeout(() => {
        document.getElementById('staged-run-btn')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  };

  const isVisionOverrideApplied =
    params.cda_override_m2 !== undefined && params.cda_override_m2 !== null;
  const isVisionMatchingCurrentAssessment =
    isVisionOverrideApplied &&
    visionAssessment !== null &&
    Math.abs((params.cda_override_m2 || 0) - visionAssessment.overwritten_cda_m2) < 0.0005;

  return (
    <section
      id="frontier-ai-copilot-panel"
      aria-label="Car Photo Aero Check and Custom Column Mapper"
      className="impound-panel p-4 mb-4 border-sky-500/40 bg-[#0E141E]"
    >
      {/* Top Bar: Title + Optional Cloud Mode Selector + Close */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[#1F2A3C]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-8 h-8 rounded-md bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold tracking-tight text-[#F8FAFC]">
                Car Photo Aero Check &amp; Custom Column Mapper
              </h2>
              {isVisionOverrideApplied && (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                  ACTIVE PHOTO Cd·A: {params.cda_override_m2?.toFixed(3)} m²
                </span>
              )}
              {hasChannelOverrides && (
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300">
                  CUSTOM COLUMN MAPPING ACTIVE
                </span>
              )}
            </div>
            <p className="text-xs text-[#94A3B8]">
              Inspect car photos to refine aerodynamic drag (<code className="font-mono text-amber-300">Cd·A</code>) or map custom CSV/ECU column names and units.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <button
            type="button"
            aria-expanded={showAdvancedAiSettings}
            onClick={() => setShowAdvancedAiSettings((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#0A0E15] border border-[#283548] text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-sky-400" />
            <span>Advanced AI Settings</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Car Photo and Custom Column Mapper panel"
            title="Close panel (active settings remain applied)"
            className="icon-action-btn p-2 rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1B2434] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showAdvancedAiSettings && (
        <div className="mb-3 p-3 rounded-lg bg-[#0A0E15] border border-[#283548] flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="frontier-provider-select" className="text-xs font-semibold text-[#CBD5E1]">
              Analyzer Engine:
            </label>
            <select
              id="frontier-provider-select"
              value={providerConfig.mode}
              onChange={(e) => {
                const mode = e.target.value as FrontierProviderMode;
                onUpdateProviderConfig({
                  mode,
                  modelName:
                    mode === 'gemini'
                      ? 'latest'
                      : mode === 'openai'
                        ? 'gpt-4o'
                        : 'offline-edge-v1',
                });
              }}
              className="impound-input px-2.5 py-1.5 text-xs font-mono"
            >
              <option value="gemini">Built-in Cloud + Offline AI (Auto)</option>
              <option value="offline_edge">Strict Offline Local Analyzer</option>
              <option value="openai">Custom OpenAI GPT-4o (BYO Key)</option>
            </select>
          </div>

          {providerConfig.mode !== 'offline_edge' && (
            <div className="flex items-center gap-2">
              <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <label htmlFor="frontier-byo-api-key" className="text-xs text-[#94A3B8]">
                Custom API Key (opt):
              </label>
              <input
                id="frontier-byo-api-key"
                type="password"
                placeholder={`${providerConfig.mode === 'gemini' ? 'Gemini' : 'OpenAI'} API key (optional)`}
                value={providerConfig.apiKey}
                onChange={(e) => onUpdateProviderConfig({ apiKey: e.target.value })}
                className="impound-input px-2.5 py-1 text-xs font-mono w-48"
              />
            </div>
          )}
        </div>
      )}

      {/* 2 Clean Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          id="tab-frontier-vision"
          type="button"
          onClick={() => onSelectTab('vision')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
            activeTab === 'vision'
              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
              : 'bg-[#0A0E15] border-[#263346] text-[#94A3B8] hover:text-[#E2E8F0]'
          }`}
        >
          <Camera className="w-3.5 h-3.5 text-sky-400" />
          1. Car Model Override, Stock Lookup &amp; Photo Aero (Cd·A)
        </button>

        <button
          id="tab-frontier-mapper"
          type="button"
          onClick={() => onSelectTab('mapper')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
            activeTab === 'mapper'
              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
              : 'bg-[#0A0E15] border-[#263346] text-[#94A3B8] hover:text-[#E2E8F0]'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5 text-amber-400" />
          2. Custom Column Mapper
        </button>
      </div>

      {localError && (
        <div className="mb-3 rounded-md bg-red-950/60 border border-red-500/50 px-3 py-2 flex items-center justify-between gap-2 text-xs text-red-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{localError}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss error banner"
            onClick={() => setLocalError(null)}
            className="icon-action-btn p-1.5 text-red-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== TAB 1: VISION CHASSIS PRIOR OVERWRITE ==================== */}
      {activeTab === 'vision' && (
        <div className="space-y-4">
          {/* Quick Car Model Lookup & Automatic Baseline Cd·A Readout */}
          <div className="rounded-lg border border-sky-500/35 bg-[#0A0E15] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-white">
                <Search className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Search / Lookup Car Baseline Specs (or Drop Photos Below for Aero)</span>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={quickWindowsDown}
                  onChange={(e) => setQuickWindowsDown(e.target.checked)}
                  className="accent-sky-400 w-3.5 h-3.5"
                />
                <span>Windows Down (+{HPDE_OPEN_WINDOWS_DELTA_CDA_M2.toFixed(3)} m²)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-5 space-y-1">
                <label htmlFor="frontier-quick-car-input" className="block text-xs font-semibold text-slate-300">
                  Year, Make &amp; Model
                </label>
                <input
                  id="frontier-quick-car-input"
                  type="text"
                  value={quickCarQuery}
                  placeholder="e.g. 2019 Audi RS3"
                  onChange={(e) => setQuickCarQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleQuickStockLookupAndApply();
                    }
                  }}
                  className="impound-input px-2.5 py-1.5 text-xs sm:text-sm font-medium w-full"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="frontier-quick-driver-input" className="block text-xs font-semibold text-slate-300">
                  Driver (lbs)
                </label>
                <input
                  id="frontier-quick-driver-input"
                  type="number"
                  min={0}
                  max={500}
                  step={5}
                  value={quickDriverLbsText}
                  onChange={(e) => setQuickDriverLbsText(e.target.value)}
                  className="impound-input px-2 py-1.5 font-mono text-xs sm:text-sm w-full"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  disabled={isLookingUpQuickSpec || quickCarQuery.trim().length < 2}
                  onClick={() => void handleQuickStockLookupAndApply()}
                  className="w-full inline-flex items-center justify-center gap-1 rounded-md bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 cursor-pointer transition-colors"
                >
                  {isLookingUpQuickSpec ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Lookup &amp; Apply
                </button>
              </div>

              <div className="sm:col-span-3 space-y-1">
                <span className="block text-xs font-semibold text-slate-300">
                  Active Drag Area (Cd&middot;A)
                </span>
                <div className="rounded-md bg-[#111826] border border-slate-700/90 px-2.5 py-1.5 font-mono text-xs sm:text-sm font-bold text-sky-200">
                  {(params.cda_override_m2 ?? selectedChassis.cda_ref_m2).toFixed(3)} m²
                </div>
              </div>
            </div>

            {quickSpecStatus && (
              <div className="text-xs font-medium text-emerald-300">{quickSpecStatus}</div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div
              id="vehicle-photo-dropzone"
              role="button"
              tabIndex={0}
              aria-label="Upload car photos to refine aerodynamic drag"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPhoto(true);
              }}
              onDragLeave={() => setIsDraggingPhoto(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingPhoto(false);
                handleUploadPhotoFiles(e.dataTransfer.files);
              }}
              onClick={() => photoInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  photoInputRef.current?.click();
                }
              }}
              className={`rounded-lg border border-dashed p-4 text-center cursor-pointer transition-colors ${
                isDraggingPhoto
                  ? 'border-sky-400 bg-sky-500/15'
                  : 'border-[#33455E] bg-[#0A0E15] hover:border-sky-400/70 hover:bg-[#0F1622]'
              }`}
            >
              <input
                ref={photoInputRef}
                id="vehicle-photo-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleUploadPhotoFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-9 h-9 rounded-full bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
                  {isBusyVision ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                </div>
                <div className="text-xs font-semibold text-[#F1F5F9]">
                  {photos.length >= MAX_VEHICLE_PHOTOS
                    ? `4 / ${MAX_VEHICLE_PHOTOS} Vehicle Photos Staged (Max Reached)`
                    : 'Drop or Multi-Select Car Photos (.jpg, .png, .webp)'}
                </div>
                <div className="text-xs text-[#94A3B8]">
                  Multi-select up to {MAX_VEHICLE_PHOTOS} photos max (same vehicle &bull; front &amp; rear angles recommended)
                </div>
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-[#94A3B8] cursor-pointer px-0.5">
              <input
                type="checkbox"
                checked={archivePhotosConsent}
                onChange={(e) => setArchivePhotosConsent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-sky-400 rounded shrink-0"
              />
              <span>
                Help improve aero estimates by sharing anonymized car photo &amp; Cd·A — uncheck to keep strictly on-device.
              </span>
            </label>

            {photos.length > 0 && (
              <div className="p-3 rounded-lg bg-[#0A0E15] border border-[#223044] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#E2E8F0]">
                    Staged Vehicle Photos ({photos.length} / {MAX_VEHICLE_PHOTOS} Max)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusyVision}
                      onClick={() => runVisionOnPhotos(photos)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isBusyVision ? 'animate-spin' : ''}`} />
                      Re-Analyze
                    </button>
                    <button
                      type="button"
                      onClick={handleClearPhotos}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {photos.map((p, idx) => {
                    const vp = visionAssessment?.photo_viewpoints?.[idx];
                    return (
                      <div
                        key={p.id}
                        className="relative rounded-md overflow-hidden border border-[#2C3A4E] bg-[#111722] group"
                      >
                        <img
                          src={p.dataUrl}
                          alt={p.label}
                          className="w-full h-28 object-cover"
                        />
                        {vp && (
                          <span className="absolute left-1.5 top-1.5 px-1.5 py-0.5 rounded bg-[#070B11]/85 border border-sky-400/40 text-[10px] font-mono uppercase text-sky-200">
                            {vp.viewpoint.replace(/_/g, ' ')}
                          </span>
                        )}
                        <button
                          type="button"
                          title={`Remove ${p.label}`}
                          onClick={() => void handleRemovePhoto(p.id)}
                          className="absolute right-1.5 top-1.5 w-5 h-5 rounded-full bg-[#070B11]/85 hover:bg-red-600 text-[#E2E8F0] hover:text-white border border-[#384A64] flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="px-2 py-1 text-xs text-[#CBD5E1] truncate font-mono">
                          #{idx + 1} {p.label}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 1-Click Sample Car Photos */}
            <div className="p-3 rounded-lg bg-[#0A0E15] border border-[#1E293B] space-y-2">
              <div className="text-xs font-mono font-semibold text-[#94A3B8] uppercase tracking-wider">
                Or Test with Sample Race Car Photos:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SAMPLE_IMPOUND_PHOTOS.map((sample) => {
                  const activeSample = photos.some((p) => p.id === sample.id);
                  return (
                    <button
                      key={sample.id}
                      id={`sample-photo-${sample.id}`}
                      type="button"
                      onClick={() => handleLoadSamplePhoto(sample)}
                      className={`text-left rounded-md overflow-hidden border transition-all cursor-pointer ${
                        activeSample
                          ? 'border-sky-400 bg-sky-500/10'
                          : 'border-[#283548] bg-[#111722] hover:border-sky-400/60'
                      }`}
                    >
                      <img
                        src={sample.dataUrl}
                        alt={sample.label}
                        className="w-full h-24 object-cover"
                      />
                      <div className="p-2">
                        <div className="text-xs font-semibold text-[#F1F5F9] leading-snug">
                          {sample.label}
                        </div>
                        <div className="text-xs text-[#94A3B8] mt-0.5 line-clamp-2">
                          {sample.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            {visionAssessment ? (
              (() => {
                const sameVehicleOk = visionAssessment.same_vehicle_verified !== false;
                const chassisMatchOk = visionAssessment.chassis_match_verified !== false;
                const isVehicleValidationFailed = !sameVehicleOk || !chassisMatchOk;
                const occludedIds = new Set(visionAssessment.occluded_feature_ids || []);

                return (
                  <div className="p-4 rounded-lg bg-[#0A0E15] border border-[#263549] space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[#1E293B]">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-300">
                            {visionAssessment.engine_badge}
                          </span>
                          <span className="text-xs font-mono text-emerald-400">
                            Confidence: {visionAssessment.confidence_pct}%
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-[#F8FAFC] mt-1">
                          {visionAssessment.detected_vehicle}
                        </h3>
                      </div>

                      {isVisionMatchingCurrentAssessment && !isVehicleValidationFailed && (
                        <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2.5 py-1 rounded bg-emerald-500 text-[#04120C]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          PHOTO AERO APPLIED
                        </span>
                      )}
                    </div>

                    {/* Vehicle Consistency & Make/Model Verification Checks */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div
                        className={`p-2.5 rounded-md border text-xs ${
                          sameVehicleOk
                            ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
                            : 'bg-red-950/45 border-red-500/60 text-red-200'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-mono font-bold uppercase text-[11px]">
                          {sameVehicleOk ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          )}
                          <span>
                            {sameVehicleOk
                              ? `Same Vehicle Verified (${visionAssessment.photo_count || photos.length}/${MAX_VEHICLE_PHOTOS})`
                              : 'Multi-Photo Vehicle Mismatch'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#CBD5E1] leading-snug">
                          {visionAssessment.same_vehicle_summary ||
                            'All uploaded angles belong to the same vehicle.'}
                        </p>
                      </div>

                      <div
                        className={`p-2.5 rounded-md border text-xs ${
                          chassisMatchOk
                            ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
                            : 'bg-red-950/45 border-red-500/60 text-red-200'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-mono font-bold uppercase text-[11px]">
                          {chassisMatchOk ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          )}
                          <span>
                            {chassisMatchOk
                              ? 'Expected Make/Model Matched'
                              : 'Make/Model Mismatch'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#CBD5E1] leading-snug">
                          {visionAssessment.chassis_match_summary ||
                            `Matches ${selectedChassis.make_model}.`}
                        </p>
                      </div>
                    </div>

                    {isVehicleValidationFailed && (
                      <div className="p-3 rounded-md bg-red-950/60 border border-red-500/60 flex items-start gap-2 text-xs text-red-200">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-red-100">
                            Photo Aero Check Blocked &mdash; Vehicle Verification Failed
                          </div>
                          <div className="mt-0.5 text-red-200/90">
                            Ensure all uploaded photos (up to 4 max) depict the exact same physical car and match the selected expected vehicle (<span className="font-mono">{selectedChassis.make_model}</span>) before applying a photo <code className="font-mono">Cd·A</code> value.
                          </div>
                        </div>
                      </div>
                    )}

                    <p className="text-xs text-[#CBD5E1] leading-relaxed">
                      {visionAssessment.reasoning_summary}
                    </p>

                    {occludedIds.size > 0 && (
                      <div className="px-3 py-2 rounded-md bg-[#111826] border border-[#2A3B52] flex items-center gap-2 text-xs text-[#94A3B8]">
                        <EyeOff className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>
                          Unseen camera angles (
                          {Array.from(occludedIds)
                            .map((id) => id.replace(/_/g, ' '))
                            .join(', ')}
                          ) are not assumed. Add a front photo if you want front aero inspected.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-md bg-[#111722] border border-[#263346]">
                        <div className="text-xs font-mono text-[#94A3B8] uppercase">
                          Standard Vehicle Reference
                        </div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span
                            className={`text-xl font-mono font-bold ${
                              Math.abs(visionAssessment.overwritten_cda_m2 - visionAssessment.static_cda_m2) >=
                              0.005
                                ? 'text-[#94A3B8] line-through decoration-red-400/70'
                                : 'text-[#E2E8F0]'
                            }`}
                          >
                            {visionAssessment.static_cda_m2.toFixed(3)}
                          </span>
                          <span className="text-xs font-mono text-[#94A3B8]">
                            {Math.abs(visionAssessment.overwritten_cda_m2 - visionAssessment.static_cda_m2) >=
                            0.005
                              ? 'm² Cd·A (±14% range)'
                              : 'm² Cd·A (Matches Reference)'}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-[#94A3B8] mt-1">
                          {selectedChassis.name}
                        </div>
                      </div>

                      <div className="p-3 rounded-md bg-sky-950/30 border border-sky-500/50">
                        <div className="text-xs font-mono text-sky-300 uppercase font-semibold">
                          Photo-Inspected Aero Drag
                        </div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-xl font-mono font-bold text-sky-300">
                            {visionAssessment.overwritten_cda_m2.toFixed(3)}
                          </span>
                          <span className="text-xs font-mono text-sky-200">
                            m² Cd·A (&plusmn;{Math.round(visionAssessment.recommended_bound_pct * 100)}% range)
                          </span>
                        </div>
                        <div className="text-xs font-mono text-[#CBD5E1] mt-1">
                          Cd {visionAssessment.estimated_cd.toFixed(3)} &times; A{' '}
                          {visionAssessment.estimated_frontal_area_m2.toFixed(2)} m²
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-[#E2E8F0] flex items-center gap-1.5">
                          <Sliders className="w-3.5 h-3.5 text-amber-400" />
                          Detected Aero &amp; Tire Drag Modifiers
                        </span>
                        <span className="text-xs text-[#94A3B8]">
                          Toggle to refine photo Cd·A
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {visionAssessment.aero_features.map((feat) => {
                          const isOccluded = occludedIds.has(feat.id) && !feat.detected;
                          return (
                            <label
                              key={feat.id}
                              className={`flex items-start gap-2.5 p-2 rounded-md border text-xs cursor-pointer select-none transition-colors ${
                                feat.detected
                                  ? 'bg-amber-500/10 border-amber-500/45 text-[#F8FAFC]'
                                  : 'bg-[#101620] border-[#222E3F] text-[#94A3B8]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={feat.detected}
                                onChange={() => handleToggleAeroFeature(feat.id)}
                                className="mt-0.5 accent-amber-500"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-medium leading-tight">{feat.label}</div>
                                <div className="font-mono text-xs mt-0.5 text-[#94A3B8] flex items-center gap-2 flex-wrap">
                                  <span className={feat.detected ? 'text-amber-300' : ''}>
                                    +{feat.delta_cda_m2.toFixed(3)} m² Cd·A
                                  </span>
                                  {isOccluded && (
                                    <span className="text-xs px-1.5 py-0.5 rounded bg-[#1A2435] border border-[#2F415B] text-sky-300">
                                      not visible in angle
                                    </span>
                                  )}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#1E293B] flex flex-wrap items-center justify-end gap-2">
                      {isVisionOverrideApplied && (
                        <button
                          id="btn-revert-static-cda"
                          type="button"
                          onClick={onClearVisionPrior}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#172130] hover:bg-[#223047] text-[#E2E8F0] border border-[#384A64] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                          Revert to Standard Reference ({selectedChassis.cda_ref_m2.toFixed(2)} m²)
                        </button>
                      )}

                      <button
                        id="btn-apply-photo-cda"
                        type="button"
                        disabled={isVehicleValidationFailed}
                        onClick={() => {
                          if (isVehicleValidationFailed) return;
                          onApplyVisionPrior({
                            cdaOverrideM2: visionAssessment.overwritten_cda_m2,
                            cdaBoundPct: visionAssessment.recommended_bound_pct,
                            label: `Photo Aero (${visionAssessment.overwritten_cda_m2.toFixed(3)} m²)`,
                          });
                        }}
                        className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold border transition-colors ${
                          isVehicleValidationFailed
                            ? 'bg-[#1E293B] text-[#64748B] border-[#334155] cursor-not-allowed'
                            : 'bg-sky-400 hover:bg-sky-300 text-[#061018] border-sky-200 cursor-pointer'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        {isVehicleValidationFailed
                          ? 'Verification Required Before Applying'
                          : `Apply Photo Cd·A (${visionAssessment.overwritten_cda_m2.toFixed(3)} m²)`}
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="h-full min-h-[250px] p-6 rounded-lg bg-[#0A0E15] border border-[#1E293B] flex flex-col items-center justify-center text-center">
                <Camera className="w-8 h-8 text-sky-400/80 mb-2.5" />
                <div className="text-sm font-semibold text-[#F1F5F9]">
                  No Vehicle Photo Analyzed Yet
                </div>
                <p className="text-xs text-[#94A3B8] max-w-md mt-1 leading-relaxed">
                  Standard vehicle profiles assume a reference body (<code className="font-mono text-amber-300">Cd·A = {selectedChassis.cda_ref_m2.toFixed(2)} m²</code>). Select up to 4 photos of the car on the left &mdash; or click either sample car photo &mdash; to verify vehicle make/model, inspect visible aero &amp; tire drag modifiers, and refine aerodynamic drag.
                </p>
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: CUSTOM COLUMN & UNIT MAPPER ==================== */}
      {activeTab === 'mapper' && (
        <div className="space-y-3.5">
          <div className="p-3.5 rounded-lg bg-[#0A0E15] border border-[#243246] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#F1F5F9]">
                Automatic Custom Column &amp; Unit Mapper
              </div>
              <div className="text-xs text-[#94A3B8] mt-0.5">
                Automatically detects custom ECU column names, verifies speed units (<code className="font-mono">mph</code> vs <code className="font-mono">km/h</code> vs <code className="font-mono">m/s</code>) against GPS distance, and separates Throttle Blade from Pedal position.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id="btn-stage-obfuscated-ecu"
                type="button"
                disabled={isBusyMapper}
                onClick={handleLoadAndInspectCustomEcuDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#172130] hover:bg-[#223047] text-amber-300 border border-amber-500/40 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Stage Sample Custom ECU Log (.csv)
              </button>

              <button
                id="btn-inspect-staged-schema"
                type="button"
                disabled={!stagedFile || isBusyMapper}
                onClick={() => handleInspectFileSchema(stagedFile)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
              >
                {isBusyMapper ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Inspecting...
                  </>
                ) : (
                  <>
                    <FileCode2 className="w-3.5 h-3.5" />
                    Inspect Staged File{stagedFile ? ` (${stagedFile.name})` : ''}
                  </>
                )}
              </button>

              {hasChannelOverrides && (
                <button
                  type="button"
                  onClick={onClearChannelOverrides}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#141C28] text-[#CBD5E1] border border-[#2E3D52] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Mapping
                </button>
              )}
            </div>
          </div>

          {!zeroShotSchema && isBusyMapper && (
            <div
              id="zeroshot-mapper-scanning"
              className="p-4 rounded-lg bg-[#0A0E15] border border-[#263549] flex items-center gap-2 text-xs text-sky-200"
            >
              <Loader2 className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
              Reading column names from {stagedFile ? <strong className="font-mono">{stagedFile.name}</strong> : 'the staged file'}...
            </div>
          )}

          {zeroShotSchema && (
            <div
              id="zeroshot-mapper-result"
              className="p-3 sm:p-4 rounded-lg bg-[#0A0E15] border border-[#263549] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300">
                    {zeroShotSchema.engine_badge}
                  </span>
                  <span className="text-xs font-mono text-[#E2E8F0] break-all">
                    File: <strong>{zeroShotSchema.filename}</strong> ({zeroShotSchema.total_columns} cols)
                  </span>
                </div>

                <button
                  id="btn-apply-zeroshot-mapping"
                  type="button"
                  disabled={mapperMissingRequired.length > 0}
                  onClick={handleApplyZeroShotMappings}
                  title={
                    mapperMissingRequired.length > 0
                      ? `Select a file column for: ${mapperMissingLabels.join(', ')}`
                      : isMappingAppliedAndCurrent
                        ? 'This column mapping is active — click Run'
                        : 'Use these columns for the next Run'
                  }
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold border transition-colors ${
                    mapperMissingRequired.length > 0
                      ? 'bg-[#171E2B] text-[#64748B] border-[#263244] cursor-not-allowed'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-[#04120C] border-emerald-300 cursor-pointer'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {applyMappingLabel}
                </button>
              </div>

              {/* Live required-channel status */}
              {mapperMissingRequired.length > 0 ? (
                <div
                  id="mapper-required-status"
                  data-status="missing"
                  role="alert"
                  className="p-2.5 rounded bg-red-950/45 border border-red-500/50 text-xs text-red-200 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>
                      {mapperMissingRequired.length === 1
                        ? '1 required column is missing:'
                        : `${mapperMissingRequired.length} required columns are missing:`}
                    </strong>{' '}
                    {mapperMissingLabels.join(', ')}. Pick the matching column from your file in the{' '}
                    <strong>Mapped File Column</strong> list below. <strong>Apply</strong> unlocks once Ground Speed,
                    GPS Latitude, and GPS Longitude are selected (Engine Speed RPM is recommended for Torque &amp; Gears,
                    or leave unmapped for 10+ Hz GPS-Only WHP).
                  </span>
                </div>
              ) : isMappingAppliedAndCurrent ? (
                <div
                  id="mapper-required-status"
                  data-status="applied"
                  className="p-2.5 rounded bg-emerald-950/35 border border-emerald-500/40 text-xs text-emerald-200 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Column mapping is active. Click <strong>Run</strong> to measure wheel horsepower.
                  </span>
                </div>
              ) : (
                <div
                  id="mapper-required-status"
                  data-status="ready"
                  className="p-2.5 rounded bg-sky-950/35 border border-sky-500/40 text-xs text-sky-200 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    All 4 required channels are selected. Click <strong>{applyMappingLabel}</strong>, then{' '}
                    <strong>Run</strong>.
                  </span>
                </div>
              )}

              <div className="p-2.5 rounded bg-sky-950/35 border border-sky-500/40 text-xs font-mono text-sky-200 break-words">
                <strong>GPS Speed &amp; Unit Check:</strong> {zeroShotSchema.kinematic_proof}
              </div>

              {visibleMapperWarnings.map((w, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded bg-amber-950/40 border border-amber-500/45 text-xs text-amber-200 flex items-start gap-2 break-words"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span className="min-w-0">{w}</span>
                </div>
              ))}

              <div className="overflow-x-auto rounded-md border border-[#1F2A3C]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#131B28] text-[#94A3B8] border-b border-[#243246]">
                      <th className="py-2 px-2 sm:px-3">Channel</th>
                      <th className="py-2 px-2 sm:px-3">Mapped File Column</th>
                      <th className="py-2 px-2 sm:px-3">Detected Unit</th>
                      <th className="py-2 px-3 hidden sm:table-cell">Confidence</th>
                      <th className="py-2 px-3 hidden md:table-cell">Verification Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A2332]">
                    {mapperRows.map((m) => {
                      const isRequired = REQUIRED_MAPPER_KEYS.has(m.canonical_key);
                      const isMissingRequired = isRequired && !m.source_column;
                      const label = mapperChannelLabel(m);
                      const unitOptions = mapperUnitOptions(m);
                      const statusNode = isMissingRequired ? (
                        <span className="font-mono font-bold text-red-400">Required (Missing)</span>
                      ) : m.source_column && m.user_selected ? (
                        <span className="font-mono font-semibold text-sky-300">Manual</span>
                      ) : m.source_column ? (
                        <span
                          className={`font-mono ${
                            m.confidence_pct >= 85 ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {m.confidence_pct > 0 ? `${m.confidence_pct}%` : 'Mapped'}
                        </span>
                      ) : (
                        <span className="font-mono text-[#64748B]">Optional</span>
                      );
                      return (
                        <tr
                          key={m.canonical_key}
                          id={`mapper-row-${m.canonical_key}`}
                          data-required={isRequired ? 'true' : 'false'}
                          data-missing={isMissingRequired ? 'true' : 'false'}
                          className={isMissingRequired ? 'bg-red-950/25' : 'bg-[#0D131D]'}
                        >
                          <td className="py-1.5 px-2 sm:px-3 align-top">
                            <div className="font-semibold text-[#F1F5F9]">{label}</div>
                            <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                              {isRequired ? (
                                <span className="text-[10px] font-mono font-bold uppercase tracking-wide text-amber-300">
                                  Required
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono uppercase tracking-wide text-[#64748B]">
                                  Optional
                                </span>
                              )}
                              <span className="sm:hidden text-[11px]">{isRequired || m.source_column ? statusNode : null}</span>
                            </div>
                          </td>
                          <td className="py-1.5 px-2 sm:px-3 align-top min-w-[132px]">
                            <select
                              id={`mapper-col-${m.canonical_key}`}
                              aria-label={`File column for ${label}`}
                              value={m.source_column ?? ''}
                              onChange={(e) =>
                                handleChangeMapperRow(m.canonical_key, {
                                  source_column: e.target.value || null,
                                })
                              }
                              className={`${MAPPER_SELECT_CLASS} ${
                                isMissingRequired
                                  ? 'border-red-500/70 text-red-200'
                                  : m.source_column
                                    ? 'border-[#2C3A4E] text-amber-300'
                                    : 'border-[#2C3A4E] text-[#94A3B8]'
                              }`}
                            >
                              <option value="">
                                {isRequired ? '— Select column (required) —' : '— Not mapped —'}
                              </option>
                              {mapperColumnOptions.map((col) => {
                                const usedBy = mapperColumnUsedBy.get(col);
                                return (
                                  <option key={col} value={col}>
                                    {usedBy && usedBy !== label ? `${col} — used for ${usedBy}` : col}
                                  </option>
                                );
                              })}
                            </select>
                          </td>
                          <td className="py-1.5 px-2 sm:px-3 align-top">
                            {unitOptions.length > 1 ? (
                              <select
                                id={`mapper-unit-${m.canonical_key}`}
                                aria-label={`Unit for ${label}`}
                                value={(m.inferred_unit || '').trim() || unitOptions[0]}
                                onChange={(e) =>
                                  handleChangeMapperRow(m.canonical_key, { inferred_unit: e.target.value })
                                }
                                className={`${MAPPER_SELECT_CLASS} min-w-[84px] border-[#2C3A4E] text-sky-300`}
                              >
                                {unitOptions.map((u) => (
                                  <option key={u} value={u}>
                                    {MAPPER_UNIT_LABELS[u] ?? u}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                id={`mapper-unit-${m.canonical_key}`}
                                className="inline-block py-1 font-mono text-sky-300"
                              >
                                {unitOptions[0] ?? m.inferred_unit}
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-3 hidden sm:table-cell align-top whitespace-nowrap">
                            {statusNode}
                          </td>
                          <td className="py-1.5 px-3 text-[#CBD5E1] hidden md:table-cell align-top">
                            {m.rationale}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
