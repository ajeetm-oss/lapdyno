import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Search,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import type { SavedCarProfile } from '../localGarageStore';
import { useAppPreferences } from '../preferencesContext';
import {
  buildTelemetryHintModelSuggestions,
  DEFAULT_DRIVER_GEAR_WEIGHT_LBS,
  getBuiltInStockVehicleCatalog,
  HPDE_OPEN_WINDOWS_DELTA_CDA_M2,
  isMakeOnlyAmbiguousQuery,
  isStockSpecOverrideLabel,
  lookupStockVehicleSpecs,
  STOCK_SPEC_CDA_BOUND_PCT,
  type StockVehicleSpecResult,
} from '../stockSpecLookup';
import {
  VEHICLE_CATEGORY_OPTIONS,
  type ChassisProfile,
  type CustomVehicleCategory,
  type FrontierProviderConfig,
  type SolveParams,
} from '../types';
import { formatVehicleDisplayName, formatWeight } from '../unitSystem';

interface VehicleAeroSetupCardProps {
  chassisList: ChassisProfile[];
  savedCars: SavedCarProfile[];
  matchedSavedCar: SavedCarProfile | null;
  saveAsNewCarOverride: boolean;
  onChangeSaveAsNewCarOverride: (saveAsNew: boolean) => void;
  carTag: string;
  onChangeCarTag: (tag: string) => void;
  params: SolveParams;
  aeroConfirmed: boolean;
  aeroAutoDetectedReason: string | null;
  vehicleHeaderHint?: string | null;
  isDetectingFromLog?: boolean;
  providerConfig: FrontierProviderConfig;
  onSelectCatalogChassis: (chassis: ChassisProfile) => void;
  onApplyStockOrCustomVehicle: (opts: {
    makeModel: string;
    category: CustomVehicleCategory;
    baseCdaM2: number;
    effectiveCdaM2: number;
    cdaBoundPct: number;
    drivetrainLossPct: number;
    fuelTankLbs: number;
    suggestedTotalWeightLbs?: number | null;
    overrideLabel: string;
  }) => void;
  onSuggestedWeightAvailable?: (
    suggestedWeightLbs: number | null,
    sourceLabel: string | null
  ) => void;
  onOpenPhotoAeroRefiner: () => void;
  photoRefinerOpen: boolean;
  activePhotoCount: number;
}

export const VehicleAeroSetupCard: React.FC<VehicleAeroSetupCardProps> = ({
  chassisList,
  savedCars,
  matchedSavedCar,
  saveAsNewCarOverride,
  onChangeSaveAsNewCarOverride,
  carTag,
  onChangeCarTag,
  params,
  aeroConfirmed,
  aeroAutoDetectedReason,
  vehicleHeaderHint,
  isDetectingFromLog = false,
  providerConfig,
  onSelectCatalogChassis,
  onApplyStockOrCustomVehicle,
  onSuggestedWeightAvailable,
  onOpenPhotoAeroRefiner,
  photoRefinerOpen,
  activePhotoCount,
}) => {
  const { unitSystem, workspaceMode } = useAppPreferences();
  const stockCatalog = useMemo(() => getBuiltInStockVehicleCatalog(), []);

  const [userTypedQuery, setUserTypedQuery] = useState<string | null>(null);
  const searchQuery =
    userTypedQuery !== null ? userTypedQuery : params.custom_make_model || vehicleHeaderHint || '';
  // Distinguishes merely opening the menu (shows full list with active car highlighted) from actively typing a filter
  const [isFilteringByTyping, setIsFilteringByTyping] = useState<boolean>(false);
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [isLookingUpLive, setIsLookingUpLive] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedStockSpec, setSelectedStockSpec] = useState<StockVehicleSpecResult | null>(null);
  const [windowsDown, setWindowsDown] = useState<boolean>(false);
  const [fallbackCategory, setFallbackCategory] = useState<CustomVehicleCategory>(
    (params.custom_vehicle_category && params.custom_vehicle_category !== 'catalog_preset'
      ? params.custom_vehicle_category
      : 'sports_coupe') as CustomVehicleCategory
  );

  const comboboxContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Close dropdown automatically when clicking outside the combobox container
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutsideMouseDown = (e: MouseEvent) => {
      if (
        comboboxContainerRef.current &&
        !comboboxContainerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
        setIsFilteringByTyping(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () => document.removeEventListener('mousedown', handleOutsideMouseDown);
  }, [dropdownOpen]);

  const activeCatalogCar = useMemo(
    () =>
      aeroConfirmed
        ? chassisList.find((c) => c.id === params.chassis_id && c.id !== 'other') || null
        : null,
    [aeroConfirmed, chassisList, params.chassis_id]
  );

  const currentDisplayVehicle = useMemo(() => {
    if (!aeroConfirmed) {
      return '';
    }
    if (selectedStockSpec && params.chassis_id === 'other') {
      return params.custom_make_model || selectedStockSpec.canonical_name;
    }
    if (params.chassis_id === 'other' && params.custom_make_model) {
      return params.custom_make_model;
    }
    if (activeCatalogCar) {
      return formatVehicleDisplayName(activeCatalogCar.name, workspaceMode);
    }
    return '';
  }, [
    aeroConfirmed,
    activeCatalogCar,
    params.chassis_id,
    params.custom_make_model,
    selectedStockSpec,
    workspaceMode,
  ]);

  const effectiveFilterQuery = isFilteringByTyping ? searchQuery.trim() : '';

  const filteredCatalog = useMemo(() => {
    const q = effectiveFilterQuery.toLowerCase();
    const realCatalog = chassisList.filter((c) => c.id !== 'other');
    if (!q) {
      return {
        raceCatalog: realCatalog,
        stockSpecs: stockCatalog,
      };
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const matchesTokens = (text: string) => {
      const low = text.toLowerCase();
      return tokens.every((t) => low.includes(t));
    };
    return {
      raceCatalog: realCatalog.filter((c) =>
        matchesTokens(`${c.car_number} ${c.name} ${c.make_model} ${c.default_class}`)
      ),
      stockSpecs: stockCatalog.filter((s) =>
        matchesTokens(`${s.canonical_name} ${s.drivetrain} ${s.notes || ''}`)
      ),
    };
  }, [chassisList, effectiveFilterQuery, stockCatalog]);

  const computeBaselineAndNotify = (
    baseSpec: {
      makeModel: string;
      category: CustomVehicleCategory;
      baseCdaM2: number;
      drivetrainLossPct: number;
      fuelTankLbs: number;
      curbWeightLbs?: number | null;
    },
    nextWindowsDown: boolean
  ) => {
    const effectiveCda = Number(
      (baseSpec.baseCdaM2 + (nextWindowsDown ? HPDE_OPEN_WINDOWS_DELTA_CDA_M2 : 0)).toFixed(3)
    );
    const labelSuffix = nextWindowsDown
      ? 'Stock Aero (Windows Down)'
      : 'Stock Aero (Windows Up)';

    const estTotalWeight =
      baseSpec.curbWeightLbs && baseSpec.curbWeightLbs > 1000
        ? Math.round(baseSpec.curbWeightLbs + DEFAULT_DRIVER_GEAR_WEIGHT_LBS)
        : null;

    if (onSuggestedWeightAvailable) {
      onSuggestedWeightAvailable(
        estTotalWeight,
        estTotalWeight ? `${baseSpec.makeModel} curb + driver` : null
      );
    }

    onApplyStockOrCustomVehicle({
      makeModel: baseSpec.makeModel,
      category: baseSpec.category,
      baseCdaM2: baseSpec.baseCdaM2,
      effectiveCdaM2: effectiveCda,
      cdaBoundPct: STOCK_SPEC_CDA_BOUND_PCT,
      drivetrainLossPct: baseSpec.drivetrainLossPct,
      fuelTankLbs: baseSpec.fuelTankLbs,
      suggestedTotalWeightLbs: estTotalWeight,
      overrideLabel: `${baseSpec.makeModel} — ${labelSuffix}`,
    });
  };

  const applyStockSpecSelection = (spec: StockVehicleSpecResult) => {
    setSelectedStockSpec(spec);
    setUserTypedQuery(spec.canonical_name);
    setIsFilteringByTyping(false);
    setDropdownOpen(false);
    setLookupError(null);
    setFallbackCategory(spec.vehicle_category);
    computeBaselineAndNotify(
      {
        makeModel: spec.canonical_name,
        category: spec.vehicle_category,
        baseCdaM2: spec.stock_cda_m2,
        drivetrainLossPct: spec.drivetrain_loss_pct,
        fuelTankLbs: spec.fuel_tank_lbs,
        curbWeightLbs: spec.curb_weight_lbs,
      },
      windowsDown
    );
  };

  const handleSelectRaceChassis = (chassis: ChassisProfile) => {
    setSelectedStockSpec(null);
    setWindowsDown(false);
    setUserTypedQuery(formatVehicleDisplayName(chassis.name, workspaceMode));
    setIsFilteringByTyping(false);
    setDropdownOpen(false);
    setLookupError(null);
    if (onSuggestedWeightAvailable) {
      onSuggestedWeightAvailable(
        chassis.default_weight_lbs,
        `${formatVehicleDisplayName(chassis.name, workspaceMode)} ref weight`
      );
    }
    onSelectCatalogChassis(chassis);
  };

  const candidateLookupText = (
    isFilteringByTyping ? searchQuery : searchQuery || currentDisplayVehicle
  ).trim();

  const handleLiveVehicleLookup = async (explicitQuery?: string) => {
    const q = (explicitQuery ?? candidateLookupText).trim();
    if (q.length < 2) return;
    if (explicitQuery) {
      setUserTypedQuery(q);
    }
    setDropdownOpen(false);
    setIsFilteringByTyping(false);
    setLookupError(null);
    setIsLookingUpLive(true);
    try {
      const spec = await lookupStockVehicleSpecs(q, providerConfig);
      applyStockSpecSelection(spec);
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : 'Could not look up specs online — pick a body style below to set baseline aero immediately.'
      );
      const catOpt =
        VEHICLE_CATEGORY_OPTIONS.find((c) => c.value === fallbackCategory) ||
        VEHICLE_CATEGORY_OPTIONS[1];
      computeBaselineAndNotify(
        {
          makeModel: q,
          category: catOpt.value,
          baseCdaM2: catOpt.cdaRefM2,
          drivetrainLossPct: catOpt.drivetrainLossPct,
          fuelTankLbs: catOpt.fuelTankLbs,
          curbWeightLbs: null,
        },
        windowsDown
      );
    } finally {
      setIsLookingUpLive(false);
      setDropdownOpen(false);
    }
  };

  const currentBaseSpec = useMemo(() => {
    if (selectedStockSpec && params.chassis_id === 'other') {
      return {
        makeModel: params.custom_make_model || selectedStockSpec.canonical_name,
        category: selectedStockSpec.vehicle_category,
        baseCdaM2: selectedStockSpec.stock_cda_m2,
        drivetrainLossPct: selectedStockSpec.drivetrain_loss_pct,
        fuelTankLbs: selectedStockSpec.fuel_tank_lbs,
        curbWeightLbs: selectedStockSpec.curb_weight_lbs,
      };
    }
    if (params.chassis_id === 'other' && params.custom_make_model) {
      const matchedBuiltIn = stockCatalog.find(
        (s) => s.canonical_name.toLowerCase() === params.custom_make_model!.trim().toLowerCase()
      );
      if (matchedBuiltIn) {
        return {
          makeModel: matchedBuiltIn.canonical_name,
          category: matchedBuiltIn.vehicle_category,
          baseCdaM2: matchedBuiltIn.stock_cda_m2,
          drivetrainLossPct: matchedBuiltIn.drivetrain_loss_pct,
          fuelTankLbs: matchedBuiltIn.fuel_tank_lbs,
          curbWeightLbs: matchedBuiltIn.curb_weight_lbs,
        };
      }
      const catOpt =
        VEHICLE_CATEGORY_OPTIONS.find((c) => c.value === params.custom_vehicle_category) ||
        VEHICLE_CATEGORY_OPTIONS.find((c) => c.value === fallbackCategory) ||
        VEHICLE_CATEGORY_OPTIONS[1];
      return {
        makeModel: params.custom_make_model,
        category: catOpt.value,
        baseCdaM2: catOpt.cdaRefM2,
        drivetrainLossPct: params.custom_drivetrain_loss_pct ?? catOpt.drivetrainLossPct,
        fuelTankLbs: params.custom_fuel_tank_lbs ?? catOpt.fuelTankLbs,
        curbWeightLbs: null,
      };
    }
    if (activeCatalogCar) {
      return {
        makeModel: formatVehicleDisplayName(
          activeCatalogCar.make_model || activeCatalogCar.name,
          workspaceMode
        ),
        category: 'sports_coupe' as CustomVehicleCategory,
        baseCdaM2: activeCatalogCar.cda_ref_m2,
        drivetrainLossPct: activeCatalogCar.drivetrain_loss_pct,
        fuelTankLbs: activeCatalogCar.fuel_tank_lbs,
        curbWeightLbs: activeCatalogCar.default_weight_lbs - DEFAULT_DRIVER_GEAR_WEIGHT_LBS,
      };
    }
    const catOpt =
      VEHICLE_CATEGORY_OPTIONS.find((c) => c.value === fallbackCategory) ||
      VEHICLE_CATEGORY_OPTIONS[1];
    return {
      makeModel: searchQuery.trim() || params.custom_make_model || catOpt.label,
      category: catOpt.value,
      baseCdaM2: catOpt.cdaRefM2,
      drivetrainLossPct: catOpt.drivetrainLossPct,
      fuelTankLbs: catOpt.fuelTankLbs,
      curbWeightLbs: null,
    };
  }, [
    activeCatalogCar,
    fallbackCategory,
    params.chassis_id,
    params.custom_drivetrain_loss_pct,
    params.custom_fuel_tank_lbs,
    params.custom_make_model,
    params.custom_vehicle_category,
    searchQuery,
    selectedStockSpec,
    stockCatalog,
    workspaceMode,
  ]);

  const isPhotoAeroDetected = Boolean(
    activePhotoCount > 0 ||
      (params.cda_override_m2 != null &&
        params.vision_override_label &&
        !isStockSpecOverrideLabel(params.vision_override_label) &&
        !params.vision_override_label.includes('Stock Aero'))
  );

  const baselineCdaM2 = currentBaseSpec.baseCdaM2;
  const effectiveDisplayedCda = params.cda_override_m2 ?? baselineCdaM2;
  const displayedInputValue = isFilteringByTyping
    ? searchQuery
    : currentDisplayVehicle || searchQuery;

  return (
    <div
      id="prep-card-aero"
      data-confirmed={aeroConfirmed ? 'true' : 'false'}
      className={`h-full p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 ${
        aeroConfirmed
          ? 'bg-emerald-950/15 border-emerald-500/45'
          : 'bg-amber-950/10 border-amber-500/45'
      }`}
    >
      <div className="space-y-3">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="staged-vehicle-combobox-input"
            className="text-sm font-bold text-[#F8FAFC] flex items-center gap-1.5"
          >
            <Car className="w-4 h-4 text-amber-400 shrink-0" />
            <span>1. Car &amp; Aero Profile</span>
          </label>
          <div className="flex items-center gap-2">
            {aeroConfirmed ? (
              <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 rounded">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {aeroAutoDetectedReason ? 'AUTO' : 'READY'}
              </span>
            ) : (
              <span className="text-xs font-mono font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 rounded">
                REQUIRED
              </span>
            )}
          </div>
        </div>

        {/* Saved Car Match Disambiguation (Prevents multi-car same-chassis collisions) */}
        {workspaceMode === 'garage' && matchedSavedCar && (
          <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/35 space-y-2">
            <div className="text-xs text-sky-200 font-medium">
              Matches saved car <strong>{matchedSavedCar.displayName}</strong> (
              {formatWeight(matchedSavedCar.scaleWeightLbs, unitSystem)}).
            </div>
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Saved car destination"
            >
              <button
                type="button"
                aria-pressed={!saveAsNewCarOverride}
                onClick={() => onChangeSaveAsNewCarOverride(false)}
                className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer transition-colors ${
                  !saveAsNewCarOverride
                    ? 'bg-sky-500 text-slate-950 border-sky-300 font-bold'
                    : 'bg-[#0C1017] text-[#CBD5E1] border-[#2C3A4E] hover:border-sky-400/50'
                }`}
              >
                Add to {matchedSavedCar.displayName}
              </button>
              <button
                type="button"
                aria-pressed={saveAsNewCarOverride}
                onClick={() => onChangeSaveAsNewCarOverride(true)}
                className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer transition-colors ${
                  saveAsNewCarOverride
                    ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                    : 'bg-[#0C1017] text-[#CBD5E1] border-[#2C3A4E] hover:border-amber-400/50'
                }`}
              >
                Save as Separate / New Car
              </button>
            </div>
          </div>
        )}

        {/* Auto-Detection Status / AI Lookup Guidance when log cannot identify Year/Make/Model */}
        {!aeroConfirmed && (
          <div
            id="unidentified-car-prompt"
            className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/35 space-y-1.5"
          >
            {isDetectingFromLog ? (
              <div className="flex items-center gap-2 text-xs text-sky-200 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400 shrink-0" />
                <span>Checking telemetry log for vehicle Year, Make &amp; Model&hellip;</span>
              </div>
            ) : vehicleHeaderHint && isMakeOnlyAmbiguousQuery(vehicleHeaderHint) ? (
              <>
                <div className="text-xs text-amber-100 leading-snug">
                  Log lists <strong className="text-amber-300">&ldquo;{vehicleHeaderHint}&rdquo;</strong> without the
                  exact model &mdash; pick below or enter Year, Make &amp; Model for an <strong>AI Lookup</strong>:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {buildTelemetryHintModelSuggestions(vehicleHeaderHint)
                    .slice(0, 4)
                    .map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => void handleLiveVehicleLookup(sug)}
                        className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-xs font-semibold text-sky-200 cursor-pointer transition-colors"
                      >
                        {sug}
                      </button>
                    ))}
                </div>
              </>
            ) : (
              <div className="text-xs text-amber-100 leading-snug">
                <strong className="text-amber-200">Car not listed in telemetry log:</strong> enter your{' '}
                <strong>Year, Make &amp; Model</strong> below and click <strong>AI Lookup</strong> to pull factory
                aero &amp; curb weight.
              </div>
            )}
          </div>
        )}

        {/* Step A: Wide Searchable Combobox + AI Spec Lookup */}
        <div ref={comboboxContainerRef} className="relative">
          <div className="flex items-stretch gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#8E9EB3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                id="staged-vehicle-combobox-input"
                type="text"
                role="combobox"
                aria-expanded={dropdownOpen}
                aria-controls="staged-vehicle-listbox"
                aria-autocomplete="list"
                value={displayedInputValue}
                placeholder="Enter Year, Make & Model (e.g. 2022 Cayman GT4, 2004 BMW M3)..."
                onFocus={(e) => {
                  setDropdownOpen(true);
                  if (!isFilteringByTyping && displayedInputValue) {
                    e.currentTarget.select();
                  }
                }}
                onChange={(e) => {
                  setUserTypedQuery(e.target.value);
                  setIsFilteringByTyping(true);
                  setDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (
                      filteredCatalog.stockSpecs.length === 1 &&
                      filteredCatalog.raceCatalog.length === 0
                    ) {
                      applyStockSpecSelection(filteredCatalog.stockSpecs[0]);
                    } else if (
                      filteredCatalog.raceCatalog.length === 1 &&
                      filteredCatalog.stockSpecs.length === 0
                    ) {
                      handleSelectRaceChassis(filteredCatalog.raceCatalog[0]);
                    } else {
                      void handleLiveVehicleLookup();
                    }
                  } else if (e.key === 'Escape') {
                    setDropdownOpen(false);
                    setIsFilteringByTyping(false);
                  }
                }}
                className="impound-input w-full pl-9 pr-14 py-2 text-sm font-semibold placeholder:font-normal placeholder:text-[#8E9EB3]"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                {displayedInputValue && (
                  <button
                    type="button"
                    aria-label="Clear vehicle search"
                    title="Clear to search a different car"
                    onClick={() => {
                      setUserTypedQuery('');
                      setIsFilteringByTyping(true);
                      setDropdownOpen(true);
                      searchInputRef.current?.focus();
                    }}
                    className="touch-inline p-1 rounded text-[#8E9EB3] hover:text-[#F8FAFC] hover:bg-[#1A2434] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Toggle vehicle list"
                  onClick={() => {
                    setDropdownOpen((o) => {
                      const next = !o;
                      if (!next) setIsFilteringByTyping(false);
                      return next;
                    });
                  }}
                  className="touch-inline p-1 rounded text-[#8E9EB3] hover:text-[#F8FAFC] hover:bg-[#1A2434] cursor-pointer"
                >
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
            </div>

            <button
              id="staged-lookup-specs-btn"
              type="button"
              disabled={isLookingUpLive || candidateLookupText.length < 2}
              onClick={() => void handleLiveVehicleLookup()}
              title="Run AI Lookup for factory baseline Cd·A, drivetrain loss, and curb weight for any Year, Make & Model"
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold disabled:opacity-45 border cursor-pointer transition-colors ${
                !aeroConfirmed && candidateLookupText.length >= 2
                  ? 'bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.28)]'
                  : 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border-sky-400/50'
              }`}
            >
              {isLookingUpLive ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles
                  className={`w-4 h-4 ${
                    !aeroConfirmed && candidateLookupText.length >= 2
                      ? 'text-[#0A0D12]'
                      : 'text-sky-300'
                  }`}
                />
              )}
              <span>AI Lookup</span>
            </button>
          </div>

          {dropdownOpen && (
            <div
              id="staged-vehicle-listbox"
              role="listbox"
              className="absolute left-0 right-0 min-w-[min(100vw-2.5rem,26rem)] z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-[#384A64] bg-[#0F1520] shadow-2xl divide-y divide-[#1E293B]"
            >
              {effectiveFilterQuery.length >= 2 && (
                <div className="p-2 bg-[#0C1017]">
                  <button
                    type="button"
                    onClick={() => void handleLiveVehicleLookup()}
                    className="w-full text-left px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-sky-200 cursor-pointer"
                  >
                    <span className="min-w-0 truncate">
                      Look up baseline specs for &ldquo;{effectiveFilterQuery}&rdquo;
                    </span>
                    <Sparkles className="w-4 h-4 text-sky-300 shrink-0" />
                  </button>
                </div>
              )}

              {workspaceMode === 'garage' && savedCars.length > 0 && !effectiveFilterQuery && (
                <div className="p-2 space-y-0.5">
                  <div className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
                    My Saved Cars ({savedCars.length})
                  </div>
                  {savedCars.map((sc) => {
                    const isSelected = matchedSavedCar?.id === sc.id;
                    return (
                      <button
                        key={`saved_${sc.id}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          const found = chassisList.find((c) => c.id === sc.chassisId);
                          if (found && found.id !== 'other') {
                            handleSelectRaceChassis(found);
                          } else {
                            setUserTypedQuery(sc.displayName);
                            setIsFilteringByTyping(false);
                            setDropdownOpen(false);
                            computeBaselineAndNotify(
                              {
                                makeModel: sc.customMakeModel || sc.displayName,
                                category:
                                  (sc.customVehicleCategory &&
                                  sc.customVehicleCategory !== 'catalog_preset'
                                    ? sc.customVehicleCategory
                                    : 'sports_coupe') as CustomVehicleCategory,
                                baseCdaM2: sc.cdaOverrideM2 ?? 0.735,
                                drivetrainLossPct: sc.customDrivetrainLossPct ?? 14,
                                fuelTankLbs: sc.customFuelTankLbs ?? 95,
                                curbWeightLbs: sc.scaleWeightLbs - DEFAULT_DRIVER_GEAR_WEIGHT_LBS,
                              },
                              false
                            );
                          }
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-sm cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-amber-500/15 text-[#F8FAFC]'
                            : 'text-[#F8FAFC] hover:bg-[#1A2434]'
                        }`}
                      >
                        <span className="font-semibold min-w-0 flex-1 truncate flex items-center gap-1.5">
                          {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          <span className="truncate">{sc.displayName}</span>
                        </span>
                        <span className="text-xs font-mono text-amber-300 shrink-0">
                          {formatWeight(sc.scaleWeightLbs, unitSystem)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Show active catalog category first when unfiltered so the currently selected car is immediately visible at the top */}
              {(() => {
                const stockSection = filteredCatalog.stockSpecs.length > 0 && (
                  <div key="stock" className="p-2 space-y-0.5">
                    <div className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
                      Production &amp; HPDE Cars ({filteredCatalog.stockSpecs.length})
                    </div>
                    {filteredCatalog.stockSpecs.map((spec) => {
                      const isSelected = selectedStockSpec?.canonical_name === spec.canonical_name;
                      return (
                        <button
                          key={spec.canonical_name}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => applyStockSpecSelection(spec)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-sm cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-sky-500/15 text-[#F8FAFC]'
                              : 'text-[#F8FAFC] hover:bg-[#1A2434]'
                          }`}
                        >
                          <span className="min-w-0 flex-1 font-medium flex items-center gap-1.5">
                            {isSelected && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                            <span className="truncate">{spec.canonical_name}</span>
                          </span>
                          <span className="text-xs font-mono text-[#94A3B8] shrink-0">
                            Cd&middot;A {spec.stock_cda_m2.toFixed(2)} &bull; {spec.drivetrain}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );

                const raceSection = filteredCatalog.raceCatalog.length > 0 && (
                  <div key="race" className="p-2 space-y-0.5">
                    <div className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      Track / Spec Race Profiles ({filteredCatalog.raceCatalog.length})
                    </div>
                    {filteredCatalog.raceCatalog.map((c) => {
                      const isSelected =
                        aeroConfirmed && !selectedStockSpec && params.chassis_id === c.id;
                      const cleanRaceName = formatVehicleDisplayName(c.name, workspaceMode);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectRaceChassis(c)}
                          className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-3 text-sm cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-500/15 text-[#F8FAFC]'
                              : 'text-[#F8FAFC] hover:bg-[#1A2434]'
                          }`}
                        >
                          <span className="min-w-0 flex-1 font-medium flex items-center gap-1.5">
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            )}
                            <span className="truncate">{cleanRaceName}</span>
                          </span>
                          <span className="text-xs font-mono text-emerald-300 shrink-0">
                            Cd&middot;A {c.cda_ref_m2.toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );

                return activeCatalogCar && !selectedStockSpec && !effectiveFilterQuery ? (
                  <>
                    {raceSection}
                    {stockSection}
                  </>
                ) : (
                  <>
                    {stockSection}
                    {raceSection}
                  </>
                );
              })()}
            </div>
          )}
        </div>

        {lookupError && (
          <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35 space-y-2 text-xs text-amber-200">
            <div>{lookupError}</div>
            <div className="flex items-center gap-2">
              <label htmlFor="fallback-body-style-select" className="font-semibold shrink-0">
                Body Style:
              </label>
              <select
                id="fallback-body-style-select"
                value={fallbackCategory}
                onChange={(e) => {
                  const cat = e.target.value as CustomVehicleCategory;
                  setFallbackCategory(cat);
                  const opt =
                    VEHICLE_CATEGORY_OPTIONS.find((c) => c.value === cat) ||
                    VEHICLE_CATEGORY_OPTIONS[1];
                  computeBaselineAndNotify(
                    {
                      makeModel: searchQuery.trim() || opt.label,
                      category: opt.value,
                      baseCdaM2: opt.cdaRefM2,
                      drivetrainLossPct: opt.drivetrainLossPct,
                      fuelTankLbs: opt.fuelTankLbs,
                    },
                    windowsDown
                  );
                }}
                className="impound-input px-2 py-1 text-xs flex-1"
              >
                {VEHICLE_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} (Baseline Cd·A {opt.cdaRefM2.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Step B: Automatic Baseline Cd·A Readout + Photo Aero Auto-Detection (Never Manual Cd·A Numbers) */}
        <div className="p-3 rounded-xl bg-[#0B0F17] border border-[#1E2A3C] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
              <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>{isPhotoAeroDetected ? 'Photo-Detected Aero' : 'Baseline Aero Drag'}</span>
            </div>

            {aeroConfirmed ? (
              <div className="flex items-center gap-1.5 font-mono text-xs">
                {isPhotoAeroDetected && Math.abs(effectiveDisplayedCda - baselineCdaM2) >= 0.005 ? (
                  <>
                    <span className="text-[#94A3B8] line-through">
                      {baselineCdaM2.toFixed(3)}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 font-bold text-emerald-300">
                      Cd&middot;A {effectiveDisplayedCda.toFixed(3)} m²
                    </span>
                  </>
                ) : (
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 font-bold text-sky-200">
                    Baseline Cd&middot;A {effectiveDisplayedCda.toFixed(3)} m²
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs text-[#94A3B8]">
                Auto-populated when you select a car
              </span>
            )}
          </div>

          {!isPhotoAeroDetected && aeroConfirmed && params.chassis_id === 'other' && (
            <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={windowsDown}
                onChange={(e) => {
                  const nextWin = e.target.checked;
                  setWindowsDown(nextWin);
                  computeBaselineAndNotify(currentBaseSpec, nextWin);
                }}
                className="w-4 h-4 accent-sky-400 rounded"
              />
              <span>
                Windows down on track{' '}
                <span className="font-mono text-[#94A3B8]">
                  (+{HPDE_OPEN_WINDOWS_DELTA_CDA_M2.toFixed(3)} m²)
                </span>
              </span>
            </label>
          )}

          {/* 1-Click Photo Aero Auto-Detection Callout (Opens Above-the-Fold Modal) */}
          <button
            id="open-photo-aero-btn"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={photoRefinerOpen}
            onClick={onOpenPhotoAeroRefiner}
            className={`w-full px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2.5 ${
              isPhotoAeroDetected
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/50 text-emerald-100'
                : photoRefinerOpen
                  ? 'bg-sky-500/20 border-sky-400/60 text-[#F8FAFC]'
                  : 'bg-[#111826] hover:bg-[#172234] border-sky-500/35 hover:border-sky-400/60 text-[#E2E8F0]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                  isPhotoAeroDetected
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-sky-500/20 text-sky-300'
                }`}
              >
                <Camera className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold leading-tight truncate">
                  {isPhotoAeroDetected
                    ? `Aero Auto-Detected from Photo${activePhotoCount === 1 ? '' : 's'}${
                        activePhotoCount > 0 ? ` (${activePhotoCount})` : ''
                      }`
                    : 'Have a Wing or Splitter? Submit Photos'}
                </div>
                <div className="text-xs text-[#94A3B8] truncate mt-0.5">
                  {isPhotoAeroDetected
                    ? params.vision_override_label || 'Click to view, adjust, or clear car photos'
                    : 'Opens photo uploader to auto-detect aero drag'}
                </div>
              </div>
            </div>
            <span className="shrink-0 px-2.5 py-1 rounded-md bg-sky-500/15 border border-sky-400/40 text-xs font-semibold text-sky-200">
              {isPhotoAeroDetected ? 'Edit' : 'Upload'}
            </span>
          </button>
        </div>
      </div>

      {/* Footer: Optional Car Tag / Entrant # */}
      <div className="pt-2.5 border-t border-[#1E293B]/90 flex items-center gap-2">
        <label htmlFor="staged-car-tag-input" className="text-xs text-[#94A3B8] shrink-0">
          {workspaceMode === 'tech_inspect' ? 'Entrant / Car #:' : 'Nickname / # (opt):'}
        </label>
        <input
          id="staged-car-tag-input"
          type="text"
          maxLength={40}
          value={carTag}
          onChange={(e) => onChangeCarTag(e.target.value)}
          placeholder={
            workspaceMode === 'tech_inspect' ? 'e.g. #42 Jane Doe' : 'e.g. #42 Track Build'
          }
          className="impound-input px-2.5 py-1 text-xs flex-1 min-w-0"
        />
      </div>
    </div>
  );
};
