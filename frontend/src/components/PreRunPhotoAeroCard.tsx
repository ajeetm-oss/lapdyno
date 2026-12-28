import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeVehiclePhotosForPriors,
  fileToResizedDataUrl,
  inferVehicleCategoryFromText,
  MAX_VEHICLE_PHOTOS,
  recomputeAssessmentFromFeatures,
  type UploadedCarPhotoInput,
} from '../frontierAi';
import { archiveVehiclePhotoSubmission } from '../photoArchiveTelemetry';
import { useAppPreferences } from '../preferencesContext';
import { SAMPLE_IMPOUND_PHOTOS, type SampleImpoundPhoto } from '../sampleImpoundPhotos';
import {
  buildStockSpecOverrideLabel,
  getBuiltInStockVehicleCatalog,
  HPDE_OPEN_WINDOWS_DELTA_CDA_M2,
  STOCK_SPEC_CDA_BOUND_PCT,
} from '../stockSpecLookup';
import {
  getVehicleCategoryOption,
  VEHICLE_CATEGORY_OPTIONS,
  type ChassisProfile,
  type CustomVehicleCategory,
  type FrontierProviderConfig,
  type SolveParams,
  type VisionPriorAssessment,
} from '../types';

export interface ApplyVisionPriorOptions {
  cdaOverrideM2: number;
  cdaBoundPct: number;
  label: string;
  chassisIdOverride?: string;
  customMakeModel?: string;
  customVehicleCategory?: CustomVehicleCategory;
  customDrivetrainLossPct?: number | null;
  customFuelTankLbs?: number | null;
  scaleWeightLbsOverride?: number | null;
  forceWeightSync?: boolean;
  autoDetectedReason?: string;
}

interface PreRunPhotoAeroCardProps {
  selectedChassis: ChassisProfile;
  aeroConfirmed: boolean;
  weightConfirmed?: boolean;
  params: SolveParams;
  telemetryVehicleHint?: string | null;
  providerConfig: FrontierProviderConfig;
  visionAssessment: VisionPriorAssessment | null;
  onChangeVisionAssessment: (next: VisionPriorAssessment | null) => void;
  onApplyVisionPrior: (opts: ApplyVisionPriorOptions) => void;
  onClearVisionPrior: () => void;
  onSwitchToOtherCar?: () => void;
  stagedPhotosProp?: UploadedCarPhotoInput[];
  onChangeStagedPhotos?: (next: UploadedCarPhotoInput[]) => void;
  inModal?: boolean;
  onCloseModal?: () => void;
}

export const PreRunPhotoAeroCard: React.FC<PreRunPhotoAeroCardProps> = ({
  selectedChassis,
  aeroConfirmed,
  params,
  telemetryVehicleHint,
  providerConfig,
  visionAssessment,
  onChangeVisionAssessment,
  onApplyVisionPrior,
  onClearVisionPrior,
  onSwitchToOtherCar,
  stagedPhotosProp,
  onChangeStagedPhotos,
  inModal = false,
  onCloseModal,
}) => {
  const { archivePhotosConsent, setArchivePhotosConsent } = useAppPreferences();
  const stockCatalog = useMemo(() => getBuiltInStockVehicleCatalog(), []);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [localStagedPhotos, setLocalStagedPhotos] = useState<UploadedCarPhotoInput[]>([]);
  const stagedPhotos = stagedPhotosProp ?? localStagedPhotos;
  const setStagedPhotos = onChangeStagedPhotos ?? setLocalStagedPhotos;
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [showSamplePicker, setShowSamplePicker] = useState(false);
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [manualMakeModelState, setManualMakeModel] = useState<string | null>(null);
  const manualMakeModel =
    manualMakeModelState !== null
      ? manualMakeModelState
      : params.custom_make_model || telemetryVehicleHint || '';
  const [manualCategory, setManualCategory] = useState<CustomVehicleCategory>(
    params.custom_vehicle_category && params.custom_vehicle_category !== 'catalog_preset'
      ? params.custom_vehicle_category
      : 'sports_coupe'
  );
  const userManuallyPickedCategoryRef = useRef(false);
  const inspectionRunIdRef = useRef(0);

  const isOtherSelected = params.chassis_id === 'other' || !aeroConfirmed;
  const hasKnownCustomCar =
    isOtherSelected && aeroConfirmed && Boolean((params.custom_make_model || '').trim().length >= 2);

  // Resolve the clean baseline shell Cd·A for whichever car is selected in Card 1
  const resolvedBaselineSpec = useMemo(() => {
    if (!isOtherSelected) {
      return {
        carName: selectedChassis.make_model || selectedChassis.name,
        baseCdaM2: selectedChassis.cda_ref_m2,
        frontalAreaM2: 1.98,
        category: 'sports_coupe' as CustomVehicleCategory,
        dtLossPct: selectedChassis.drivetrain_loss_pct,
        fuelTankLbs: selectedChassis.fuel_tank_lbs,
      };
    }

    const customName = (params.custom_make_model || '').trim();
    const builtInMatch = customName
      ? stockCatalog.find((s) => s.canonical_name.toLowerCase() === customName.toLowerCase())
      : null;

    if (builtInMatch) {
      return {
        carName: builtInMatch.canonical_name,
        baseCdaM2: builtInMatch.stock_cda_m2,
        frontalAreaM2: builtInMatch.frontal_area_m2,
        category: builtInMatch.vehicle_category,
        dtLossPct: params.custom_drivetrain_loss_pct ?? builtInMatch.drivetrain_loss_pct,
        fuelTankLbs: params.custom_fuel_tank_lbs ?? builtInMatch.fuel_tank_lbs,
      };
    }

    const catOpt =
      getVehicleCategoryOption(params.custom_vehicle_category) ||
      getVehicleCategoryOption(manualCategory) ||
      VEHICLE_CATEGORY_OPTIONS[1];

    let inferredBaseCda = catOpt.cdaRefM2;
    if (
      typeof params.cda_override_m2 === 'number' &&
      params.cda_override_m2 > 0.3 &&
      !visionAssessment
    ) {
      const hadWinDown = Boolean(params.vision_override_label?.includes('Windows Down'));
      inferredBaseCda = Number(
        Math.max(
          0.4,
          params.cda_override_m2 - (hadWinDown ? HPDE_OPEN_WINDOWS_DELTA_CDA_M2 : 0)
        ).toFixed(3)
      );
    }

    return {
      carName: customName || catOpt.label,
      baseCdaM2: inferredBaseCda,
      frontalAreaM2: catOpt.frontalAreaM2,
      category: catOpt.value,
      dtLossPct: params.custom_drivetrain_loss_pct ?? catOpt.drivetrainLossPct,
      fuelTankLbs: params.custom_fuel_tank_lbs ?? catOpt.fuelTankLbs,
    };
  }, [
    isOtherSelected,
    manualCategory,
    params.cda_override_m2,
    params.custom_drivetrain_loss_pct,
    params.custom_fuel_tank_lbs,
    params.custom_make_model,
    params.custom_vehicle_category,
    params.vision_override_label,
    selectedChassis,
    stockCatalog,
    visionAssessment,
  ]);

  const isPhotoApplied = Boolean(
    visionAssessment &&
      params.cda_override_m2 != null &&
      Math.abs(params.cda_override_m2 - visionAssessment.overwritten_cda_m2) < 0.002
  );

  const buildOverrideLabel = (
    assessment: VisionPriorAssessment,
    carNameOverride?: string
  ): string => {
    const detectedCount = assessment.aero_features.filter((f) => f.detected).length;
    const aeroSuffix =
      detectedCount > 0
        ? `${detectedCount} aero item${detectedCount > 1 ? 's' : ''}`
        : 'Stock Bodywork';
    if (carNameOverride) {
      return `${carNameOverride} (${aeroSuffix})`;
    }
    return `Photo Check (${aeroSuffix})`;
  };

  const restoreBaselineWithoutPhotos = () => {
    onChangeVisionAssessment(null);
    if (hasKnownCustomCar && params.custom_make_model) {
      onApplyVisionPrior({
        cdaOverrideM2: resolvedBaselineSpec.baseCdaM2,
        cdaBoundPct: STOCK_SPEC_CDA_BOUND_PCT,
        label: buildStockSpecOverrideLabel(params.custom_make_model, false),
        chassisIdOverride: 'other',
        customMakeModel: params.custom_make_model,
        customVehicleCategory: resolvedBaselineSpec.category,
        customDrivetrainLossPct: resolvedBaselineSpec.dtLossPct,
        customFuelTankLbs: resolvedBaselineSpec.fuelTankLbs,
        autoDetectedReason: `Baseline Cd·A (${resolvedBaselineSpec.baseCdaM2.toFixed(3)} m²)`,
      });
    } else {
      onClearVisionPrior();
    }
  };

  const runInspection = async (photosToInspect: UploadedCarPhotoInput[]) => {
    const runId = ++inspectionRunIdRef.current;
    if (photosToInspect.length === 0) {
      setIsAnalyzing(false);
      onChangeVisionAssessment(null);
      return;
    }

    // Only run open car Make/Model identification if the user hasn't picked a car in Card 1 yet
    const openMode = !aeroConfirmed;
    const chassisForVision: ChassisProfile = hasKnownCustomCar
      ? {
          ...selectedChassis,
          name: resolvedBaselineSpec.carName,
          make_model: resolvedBaselineSpec.carName,
          cda_ref_m2: resolvedBaselineSpec.baseCdaM2,
          drivetrain_loss_pct: resolvedBaselineSpec.dtLossPct,
          fuel_tank_lbs: resolvedBaselineSpec.fuelTankLbs,
        }
      : selectedChassis;

    setIsAnalyzing(true);
    setPhotoError(null);
    try {
      const rawResult = await analyzeVehiclePhotosForPriors(
        photosToInspect,
        chassisForVision,
        params.mod_factor,
        providerConfig,
        { openIdentificationMode: openMode }
      );
      if (runId !== inspectionRunIdRef.current) return;

      // Anchor static_cda_m2 to the selected car's baseline Cd·A when a car is already confirmed
      const result = hasKnownCustomCar
        ? recomputeAssessmentFromFeatures(
            {
              ...rawResult,
              static_cda_m2: resolvedBaselineSpec.baseCdaM2,
              estimated_frontal_area_m2: resolvedBaselineSpec.frontalAreaM2,
            },
            rawResult.aero_features
          )
        : rawResult;

      onChangeVisionAssessment(result);

      const inferredCat: CustomVehicleCategory =
        result.inferred_vehicle_category || resolvedBaselineSpec.category || 'sports_coupe';
      setManualCategory(inferredCat);

      if (result.same_vehicle_verified !== false) {
        if (openMode) {
          if (result.make_model_identified && result.detected_make_model) {
            const cleanDetected = result.detected_make_model.trim();
            setManualMakeModel(cleanDetected);

            if (result.matched_catalog_chassis_id) {
              onApplyVisionPrior({
                cdaOverrideM2: result.overwritten_cda_m2,
                cdaBoundPct: result.recommended_bound_pct,
                label: buildOverrideLabel(result),
                chassisIdOverride: result.matched_catalog_chassis_id,
                autoDetectedReason: `Auto-detected ${cleanDetected} + aero from photos`,
              });
              void archiveVehiclePhotoSubmission({
                photos: photosToInspect,
                assessment: result,
                isUnlistedCar: false,
                catalogChassisId: result.matched_catalog_chassis_id,
                identificationSource: 'vision_ai',
                resolvedMakeModel: cleanDetected,
                vehicleCategory: 'catalog_preset',
                scaleWeightLbs: params.scale_weight_lbs,
                overwrittenCdaM2: result.overwritten_cda_m2,
              });
            } else {
              onApplyVisionPrior({
                cdaOverrideM2: result.overwritten_cda_m2,
                cdaBoundPct: result.recommended_bound_pct,
                label: buildOverrideLabel(result, cleanDetected),
                chassisIdOverride: 'other',
                customMakeModel: cleanDetected,
                customVehicleCategory: inferredCat,
                customDrivetrainLossPct: null,
                customFuelTankLbs: null,
                autoDetectedReason: 'Auto-detected car & aero from photos',
              });
              void archiveVehiclePhotoSubmission({
                photos: photosToInspect,
                assessment: result,
                isUnlistedCar: true,
                catalogChassisId: 'other',
                identificationSource: 'vision_ai',
                resolvedMakeModel: cleanDetected,
                vehicleCategory: inferredCat,
                scaleWeightLbs: params.scale_weight_lbs,
                overwrittenCdaM2: result.overwritten_cda_m2,
              });
            }
          } else {
            setManualMakeModel('');
            void archiveVehiclePhotoSubmission({
              photos: photosToInspect,
              assessment: result,
              isUnlistedCar: true,
              catalogChassisId: 'other',
              identificationSource: 'vision_ai',
              resolvedMakeModel: 'Unidentified Vehicle',
              vehicleCategory: inferredCat,
              scaleWeightLbs: params.scale_weight_lbs,
              overwrittenCdaM2: result.overwritten_cda_m2,
            });
          }
        } else if (hasKnownCustomCar && params.custom_make_model) {
          if (result.chassis_match_verified !== false) {
            onApplyVisionPrior({
              cdaOverrideM2: result.overwritten_cda_m2,
              cdaBoundPct: result.recommended_bound_pct,
              label: buildOverrideLabel(result, params.custom_make_model),
              chassisIdOverride: 'other',
              customMakeModel: params.custom_make_model,
              customVehicleCategory: resolvedBaselineSpec.category,
              customDrivetrainLossPct: resolvedBaselineSpec.dtLossPct,
              customFuelTankLbs: resolvedBaselineSpec.fuelTankLbs,
              autoDetectedReason: `Photo aero detected (${result.overwritten_cda_m2.toFixed(3)} m²)`,
            });
          }
          void archiveVehiclePhotoSubmission({
            photos: photosToInspect,
            assessment: result,
            isUnlistedCar: true,
            catalogChassisId: 'other',
            identificationSource: 'user_manual',
            resolvedMakeModel: params.custom_make_model,
            vehicleCategory: resolvedBaselineSpec.category,
            scaleWeightLbs: params.scale_weight_lbs,
            overwrittenCdaM2: result.overwritten_cda_m2,
          });
        } else {
          // Catalog race car: auto-apply immediately when vehicle matches
          if (result.chassis_match_verified !== false) {
            onApplyVisionPrior({
              cdaOverrideM2: result.overwritten_cda_m2,
              cdaBoundPct: result.recommended_bound_pct,
              label: buildOverrideLabel(result),
              autoDetectedReason: `Photo aero detected (${result.overwritten_cda_m2.toFixed(3)} m²)`,
            });
          }
          const isMismatchUnlisted =
            result.chassis_match_verified === false && !result.matched_catalog_chassis_id;
          void archiveVehiclePhotoSubmission({
            photos: photosToInspect,
            assessment: result,
            isUnlistedCar: isMismatchUnlisted,
            catalogChassisId: isMismatchUnlisted
              ? 'other'
              : result.matched_catalog_chassis_id || selectedChassis.id,
            identificationSource:
              result.chassis_match_verified === false ? 'vision_ai' : 'catalog_selected',
            resolvedMakeModel:
              (result.detected_make_model || '').trim() || selectedChassis.make_model,
            vehicleCategory: isMismatchUnlisted ? inferredCat : 'catalog_preset',
            scaleWeightLbs: params.scale_weight_lbs,
            overwrittenCdaM2: result.overwritten_cda_m2,
          });
        }
      }
    } catch (err: unknown) {
      if (runId !== inspectionRunIdRef.current) return;
      const msg = err instanceof Error ? err.message : 'Unable to inspect vehicle photos.';
      setPhotoError(msg);
    } finally {
      if (runId === inspectionRunIdRef.current) {
        setIsAnalyzing(false);
      }
    }
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPhotoError(null);
    const remainingSlots = MAX_VEHICLE_PHOTOS - stagedPhotos.length;
    if (remainingSlots <= 0) {
      setPhotoError(`Up to ${MAX_VEHICLE_PHOTOS} photos can be checked at once.`);
      return;
    }

    const incoming = Array.from(fileList)
      .filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name))
      .slice(0, remainingSlots);
    if (incoming.length === 0) return;

    const converted = await Promise.all(
      incoming.map(async (file) => ({
        name: file.name,
        dataUrl: await fileToResizedDataUrl(file),
      }))
    );
    const nextPhotos = [...stagedPhotos, ...converted].slice(0, MAX_VEHICLE_PHOTOS);
    setStagedPhotos(nextPhotos);
    await runInspection(nextPhotos);
  };

  const handleSelectSamplePhoto = async (sample: SampleImpoundPhoto) => {
    setPhotoError(null);
    const nextPhotos: UploadedCarPhotoInput[] = [
      {
        name: sample.label,
        dataUrl: sample.dataUrl,
        presetTags: sample.presetTags,
        presetChassisId: sample.chassisId,
      },
    ];
    setStagedPhotos(nextPhotos);
    setShowSamplePicker(false);
    await runInspection(nextPhotos);
  };

  const handleRemovePhotoAt = async (idx: number) => {
    const nextPhotos = stagedPhotos.filter((_, i) => i !== idx);
    setStagedPhotos(nextPhotos);
    if (nextPhotos.length === 0) {
      setManualMakeModel(null);
      restoreBaselineWithoutPhotos();
    } else {
      await runInspection(nextPhotos);
    }
  };

  const handleToggleFeature = (featureId: string) => {
    if (!visionAssessment) return;
    const updatedFeatures = visionAssessment.aero_features.map((f) =>
      f.id === featureId ? { ...f, detected: !f.detected } : f
    );
    const updated = recomputeAssessmentFromFeatures(visionAssessment, updatedFeatures);
    onChangeVisionAssessment(updated);

    const activeCustomName = isOtherSelected
      ? (params.custom_make_model || manualMakeModel).trim() || undefined
      : undefined;

    onApplyVisionPrior({
      cdaOverrideM2: updated.overwritten_cda_m2,
      cdaBoundPct: updated.recommended_bound_pct,
      label: buildOverrideLabel(updated, activeCustomName),
      ...(isOtherSelected && activeCustomName
        ? {
            chassisIdOverride: 'other',
            customMakeModel: activeCustomName,
            customVehicleCategory: resolvedBaselineSpec.category,
            customDrivetrainLossPct: resolvedBaselineSpec.dtLossPct,
            customFuelTankLbs: resolvedBaselineSpec.fuelTankLbs,
          }
        : {}),
      autoDetectedReason: `Photo aero updated (${updated.overwritten_cda_m2.toFixed(3)} m²)`,
    });
  };

  const handleChangeManualCategory = (nextCat: CustomVehicleCategory, fromUserSelect = true) => {
    if (fromUserSelect) {
      userManuallyPickedCategoryRef.current = true;
    }
    setManualCategory(nextCat);
    if (!visionAssessment) return;
    const catOpt = getVehicleCategoryOption(nextCat);
    if (!catOpt) return;
    const rebased: VisionPriorAssessment = {
      ...visionAssessment,
      static_cda_m2: catOpt.cdaRefM2,
      estimated_frontal_area_m2: catOpt.frontalAreaM2,
      static_mod_factor: catOpt.defaultModFactor,
      inferred_vehicle_category: nextCat,
    };
    const updated = recomputeAssessmentFromFeatures(rebased, visionAssessment.aero_features);
    onChangeVisionAssessment(updated);

    const trimmedName = manualMakeModel.trim();
    if (params.chassis_id === 'other' && trimmedName.length >= 2) {
      onApplyVisionPrior({
        cdaOverrideM2: updated.overwritten_cda_m2,
        cdaBoundPct: updated.recommended_bound_pct,
        label: buildOverrideLabel(updated, trimmedName),
        chassisIdOverride: 'other',
        customMakeModel: trimmedName,
        customVehicleCategory: nextCat,
        customDrivetrainLossPct: null,
        customFuelTankLbs: null,
      });
    }
  };

  const handleConfirmManualVehicle = () => {
    if (!visionAssessment) return;
    const trimmed = manualMakeModel.trim();
    if (trimmed.length < 2) return;
    const activeCat = userManuallyPickedCategoryRef.current
      ? manualCategory
      : inferVehicleCategoryFromText(trimmed);
    setManualCategory(activeCat);
    const catOpt = getVehicleCategoryOption(activeCat);
    const updatedBase: VisionPriorAssessment = {
      ...visionAssessment,
      detected_make_model: trimmed,
      detected_vehicle: trimmed,
      make_model_identified: true,
      chassis_match_verified: true,
      confidence_pct: visionAssessment.engine_badge.includes('BUILT-IN')
        ? 0
        : visionAssessment.confidence_pct,
      static_cda_m2: catOpt ? catOpt.cdaRefM2 : visionAssessment.static_cda_m2,
      estimated_frontal_area_m2: catOpt
        ? catOpt.frontalAreaM2
        : visionAssessment.estimated_frontal_area_m2,
      recommended_bound_pct: Math.max(0.14, visionAssessment.recommended_bound_pct),
      inferred_vehicle_category: activeCat,
    };
    const updated = recomputeAssessmentFromFeatures(updatedBase, visionAssessment.aero_features);
    onChangeVisionAssessment(updated);

    onApplyVisionPrior({
      cdaOverrideM2: updated.overwritten_cda_m2,
      cdaBoundPct: updated.recommended_bound_pct,
      label: buildOverrideLabel(updated, trimmed),
      chassisIdOverride: 'other',
      customMakeModel: trimmed,
      customVehicleCategory: activeCat,
      customDrivetrainLossPct: null,
      customFuelTankLbs: null,
      autoDetectedReason: `User-specified vehicle (${catOpt?.shortLabel || 'Custom'}) + Photo Aero`,
    });

    void archiveVehiclePhotoSubmission({
      photos: stagedPhotos,
      assessment: updated,
      isUnlistedCar: true,
      catalogChassisId: 'other',
      identificationSource: 'user_manual',
      resolvedMakeModel: trimmed,
      vehicleCategory: activeCat,
      scaleWeightLbs: params.scale_weight_lbs,
      overwrittenCdaM2: updated.overwritten_cda_m2,
    });
  };

  const handleSwitchToDetectedVehicle = () => {
    if (!visionAssessment) return;
    const cleanDetected = (visionAssessment.detected_make_model || '').trim();
    if (!cleanDetected) return;

    const updated: VisionPriorAssessment = {
      ...visionAssessment,
      chassis_match_verified: true,
      open_identification_mode: true,
    };
    onChangeVisionAssessment(updated);

    if (visionAssessment.matched_catalog_chassis_id) {
      onApplyVisionPrior({
        cdaOverrideM2: updated.overwritten_cda_m2,
        cdaBoundPct: updated.recommended_bound_pct,
        label: buildOverrideLabel(updated),
        chassisIdOverride: visionAssessment.matched_catalog_chassis_id,
        autoDetectedReason: `Switched to detected ${cleanDetected}`,
      });
    } else {
      const cat =
        visionAssessment.inferred_vehicle_category || inferVehicleCategoryFromText(cleanDetected);
      const catOpt = getVehicleCategoryOption(cat);
      const rebased = recomputeAssessmentFromFeatures(
        {
          ...updated,
          static_cda_m2: catOpt ? catOpt.cdaRefM2 : 0.72,
          estimated_frontal_area_m2: catOpt ? catOpt.frontalAreaM2 : 1.95,
          recommended_bound_pct: 0.16,
        },
        updated.aero_features
      );
      onChangeVisionAssessment(rebased);
      setManualMakeModel(cleanDetected);
      setManualCategory(cat);
      onApplyVisionPrior({
        cdaOverrideM2: rebased.overwritten_cda_m2,
        cdaBoundPct: rebased.recommended_bound_pct,
        label: buildOverrideLabel(rebased, cleanDetected),
        chassisIdOverride: 'other',
        customMakeModel: cleanDetected,
        customVehicleCategory: cat,
        customDrivetrainLossPct: null,
        customFuelTankLbs: null,
        autoDetectedReason: `Switched to detected ${cleanDetected}`,
      });
    }
  };

  const handleApplyToSetup = () => {
    if (!visionAssessment) return;
    if (isOtherSelected && !hasKnownCustomCar) {
      handleConfirmManualVehicle();
      return;
    }
    const customName = hasKnownCustomCar ? params.custom_make_model || undefined : undefined;
    onApplyVisionPrior({
      cdaOverrideM2: visionAssessment.overwritten_cda_m2,
      cdaBoundPct: visionAssessment.recommended_bound_pct,
      label: buildOverrideLabel(visionAssessment, customName),
      ...(hasKnownCustomCar && customName
        ? {
            chassisIdOverride: 'other',
            customMakeModel: customName,
            customVehicleCategory: resolvedBaselineSpec.category,
            customDrivetrainLossPct: resolvedBaselineSpec.dtLossPct,
            customFuelTankLbs: resolvedBaselineSpec.fuelTankLbs,
          }
        : {}),
      autoDetectedReason: `Photo aero detected (${visionAssessment.overwritten_cda_m2.toFixed(3)} m²)`,
    });
  };

  const handleClearAll = () => {
    setStagedPhotos([]);
    setPhotoError(null);
    setManualMakeModel(null);
    restoreBaselineWithoutPhotos();
  };

  const mismatchWarning =
    visionAssessment &&
    (visionAssessment.same_vehicle_verified === false ||
      visionAssessment.chassis_match_verified === false);

  const needsManualMakeModel =
    Boolean(visionAssessment) &&
    visionAssessment?.same_vehicle_verified !== false &&
    visionAssessment?.open_identification_mode === true &&
    !visionAssessment?.make_model_identified &&
    !hasKnownCustomCar;

  const showUnidentifiedFallback =
    Boolean(visionAssessment) &&
    visionAssessment?.same_vehicle_verified !== false &&
    needsManualMakeModel;

  return (
    <div
      id="pre-run-photo-aero-card"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setIsDraggingPhoto(true);
      }}
      onDragLeave={() => setIsDraggingPhoto(false)}
      onDrop={(e) => {
        setIsDraggingPhoto(false);
        const files = e.dataTransfer.files;
        if (!files || files.length === 0) return;
        const hasImg = Array.from(files).some(
          (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name)
        );
        if (!hasImg) return;
        e.preventDefault();
        e.stopPropagation();
        void handleUploadFiles(files);
      }}
      className={
        inModal
          ? `space-y-4 transition-colors ${isDraggingPhoto ? 'rounded-xl p-2 bg-sky-500/10' : ''}`
          : `rounded-xl border p-4 sm:p-5 space-y-4 transition-colors ${
              isDraggingPhoto
                ? 'border-sky-400 bg-sky-500/10'
                : isPhotoApplied
                  ? 'bg-emerald-950/15 border-emerald-500/45'
                  : 'bg-[#0C1017] border-[#1F2937]'
            }`
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {!inModal ? (
          <div className="space-y-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Camera className="w-4 h-4 text-sky-400 shrink-0" />
              <h3 className="text-sm sm:text-base font-bold text-white">
                Auto-Detect Aero from Car Photos
              </h3>
              {isPhotoApplied ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  APPLIED TO SETUP
                </span>
              ) : aeroConfirmed ? (
                <span className="inline-flex items-center rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-xs font-mono text-sky-200">
                  Baseline Cd&middot;A {resolvedBaselineSpec.baseCdaM2.toFixed(3)} m²
                </span>
              ) : null}
            </div>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Drop or upload 1&ndash;4 photos of the car (front 3/4, side, or rear) to automatically
              detect wings, splitters, dive planes, or open-window drag on top of your car&apos;s
              baseline <code className="font-mono text-sky-300">Cd&middot;A</code>.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {isPhotoApplied ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                APPLIED TO CAR SETUP
              </span>
            ) : aeroConfirmed ? (
              <span className="inline-flex items-center rounded-full bg-slate-800 border border-slate-700 px-2.5 py-1 text-xs font-mono text-sky-200">
                Baseline Cd&middot;A {resolvedBaselineSpec.baseCdaM2.toFixed(3)} m²
              </span>
            ) : (
              <span className="text-xs text-slate-300">
                AI Vision also identifies Make &amp; Model if not entered yet
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isOtherSelected && onSwitchToOtherCar && (
            <button
              id="switch-to-other-car-override-btn"
              type="button"
              onClick={onSwitchToOtherCar}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-2 text-xs sm:text-sm font-semibold text-amber-200 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-300" />
              Override Car Model
            </button>
          )}

          <button
            id="staged-inline-photo-upload-btn"
            type="button"
            disabled={isAnalyzing || stagedPhotos.length >= MAX_VEHICLE_PHOTOS}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 px-3.5 py-2 text-xs sm:text-sm font-semibold text-sky-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing Photos...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 text-sky-300" />
                {stagedPhotos.length > 0
                  ? `Add Photo (${stagedPhotos.length}/${MAX_VEHICLE_PHOTOS})`
                  : 'Upload Car Photos'}
              </>
            )}
          </button>

          {!isOtherSelected && (
            <button
              type="button"
              onClick={() => setShowSamplePicker((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111722] hover:border-slate-500 px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 transition-colors cursor-pointer"
            >
              Sample Photos
              {showSamplePicker ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {(stagedPhotos.length > 0 || isPhotoApplied) && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111722] hover:border-red-400/50 hover:text-red-200 px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Baseline
            </button>
          )}
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={archivePhotosConsent}
          onChange={(e) => setArchivePhotosConsent(e.target.checked)}
          className="accent-sky-400 w-4 h-4 shrink-0"
        />
        <span>
          Help calibrate LapDyno aero priors by archiving compressed car photo thumbnails (uncheck
          to keep photos strictly local in this browser).
        </span>
      </label>

      {/* Collapsible Sample Photos Sub-Menu */}
      {showSamplePicker && !isOtherSelected && (
        <div className="rounded-lg border border-slate-800 bg-[#090D14] p-3.5 space-y-2.5">
          <div className="text-xs sm:text-sm font-semibold text-slate-300">
            Try a sample trackside inspection photo:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SAMPLE_IMPOUND_PHOTOS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => void handleSelectSamplePhoto(sample)}
                className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#101621] hover:border-sky-500/50 p-2.5 text-left transition-colors cursor-pointer"
              >
                <img
                  src={sample.dataUrl}
                  alt={sample.label}
                  className="w-16 h-12 rounded object-cover border border-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-white truncate">
                    {sample.label}
                  </div>
                  <div className="text-xs text-slate-400 truncate">{sample.subtitle}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {photoError && (
        <div className="rounded-lg border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-sm text-red-200">
          {photoError}
        </div>
      )}

      {/* Clean Drag-and-Drop Photo Prompt when 0 photos are staged */}
      {stagedPhotos.length === 0 && !visionAssessment && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className="rounded-xl border border-dashed border-sky-500/40 hover:border-sky-400 bg-[#090D14] hover:bg-[#0D1420] p-5 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors"
        >
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-sky-200">
              Drop 1&ndash;4 Car Photos Here or Click to Browse
            </div>
            <p className="text-xs text-slate-400">
              Include front 3/4 and rear 3/4 angles if the car runs both a front splitter/canards
              and a rear wing.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-950 transition-colors">
            <Upload className="w-4 h-4" />
            Choose Photos
          </span>
        </div>
      )}

      {/* Photo Thumbnails */}
      {stagedPhotos.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          {stagedPhotos.map((p, idx) => (
            <div
              key={`${p.name}_${idx}`}
              className="relative group rounded-lg overflow-hidden border border-slate-700 bg-slate-900"
            >
              <img src={p.dataUrl} alt={p.name} className="w-28 h-20 object-cover block" />
              <button
                type="button"
                onClick={() => void handleRemovePhotoAt(idx)}
                aria-label={`Remove photo ${idx + 1}`}
                className="absolute top-1 right-1 rounded-full bg-slate-950/85 border border-slate-600 p-1 text-slate-200 hover:text-red-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Inspection Result & Plain-English Aero Checkboxes */}
      {visionAssessment && (
        <div className="rounded-lg border border-slate-800 bg-[#090D14] p-4 space-y-3.5">
          {mismatchWarning && (
            <div className="rounded-lg border border-amber-500/50 bg-amber-950/35 p-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-100">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-amber-200">Photo / Car Mismatch Warning</div>
                  {visionAssessment.same_vehicle_verified === false && (
                    <p>{visionAssessment.same_vehicle_summary}</p>
                  )}
                  {visionAssessment.chassis_match_verified === false && (
                    <p>{visionAssessment.chassis_match_summary}</p>
                  )}
                </div>
              </div>
              {visionAssessment.same_vehicle_verified !== false &&
                visionAssessment.chassis_match_verified === false &&
                visionAssessment.make_model_identified &&
                visionAssessment.detected_make_model && (
                  <button
                    id="switch-to-detected-vehicle-btn"
                    type="button"
                    onClick={handleSwitchToDetectedVehicle}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs sm:text-sm font-bold text-slate-950 shrink-0 cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Use Detected Car: {visionAssessment.detected_make_model}
                  </button>
                )}
            </div>
          )}

          {/* Fallback only if user didn't select a car in Card 1 AND Vision couldn't identify Make/Model */}
          {showUnidentifiedFallback && (
            <div className="rounded-lg border border-amber-500/50 bg-amber-950/25 p-3.5 space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                Specify Your Car Make &amp; Model (Could Not Auto-Identify from Angle)
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-6 space-y-1">
                  <label
                    htmlFor="custom-car-make-model-input"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Make &amp; Model (Required)
                  </label>
                  <input
                    id="custom-car-make-model-input"
                    type="text"
                    value={manualMakeModel}
                    placeholder="e.g. 2006 Lotus Exige S2"
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setManualMakeModel(nextVal);
                      if (!userManuallyPickedCategoryRef.current && nextVal.trim().length >= 3) {
                        setManualCategory(inferVehicleCategoryFromText(nextVal));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmManualVehicle();
                      }
                    }}
                    className="impound-input px-3 py-2 text-sm font-medium w-full placeholder:text-slate-500"
                  />
                </div>

                <div className="sm:col-span-6 space-y-1">
                  <label
                    htmlFor="custom-car-category-select"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Body Style Category
                  </label>
                  <select
                    id="custom-car-category-select"
                    value={manualCategory}
                    onChange={(e) =>
                      handleChangeManualCategory(e.target.value as CustomVehicleCategory)
                    }
                    className="impound-input px-3 py-2 text-sm font-medium w-full"
                  >
                    {VEHICLE_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end">
                <button
                  id="confirm-manual-vehicle-btn"
                  type="button"
                  disabled={manualMakeModel.trim().length < 2}
                  onClick={handleConfirmManualVehicle}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4" />
                  Confirm Vehicle &amp; Apply Aero
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <div className="text-sm sm:text-base font-semibold text-white">
              Detected Bodywork &amp; Aero Parts (check or uncheck to adjust):
            </div>
            <p className="text-sm text-slate-300">{visionAssessment.reasoning_summary}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {visionAssessment.aero_features.map((feat) => (
              <label
                key={feat.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                  feat.detected
                    ? 'border-sky-500/45 bg-sky-500/10 text-white'
                    : 'border-slate-800 bg-[#0E141F] text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={feat.detected}
                    onChange={() => handleToggleFeature(feat.id)}
                    className="accent-sky-400 w-4 h-4 shrink-0"
                  />
                  <span className="truncate">{feat.label.split(' (')[0]}</span>
                </span>
                <span className="text-xs font-mono text-slate-400 shrink-0">
                  +
                  {Math.round(
                    (feat.delta_cda_m2 / Math.max(visionAssessment.static_cda_m2, 0.6)) * 100
                  )}
                  % drag
                </span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => setShowTechDetails((v) => !v)}
              className="inline-flex items-center gap-1 text-xs sm:text-sm text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              {showTechDetails ? 'Hide Technical Drag Summary' : 'Show Technical Drag Summary'}
              {showTechDetails ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {isPhotoApplied && aeroConfirmed ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-emerald-200">
                    <Check className="w-4 h-4 text-emerald-400" />
                    Photo Aero Applied ({visionAssessment.overwritten_cda_m2.toFixed(3)} m²)
                  </span>
                  {inModal && onCloseModal && (
                    <button
                      id="done-photo-aero-modal-btn"
                      type="button"
                      onClick={onCloseModal}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-xs sm:text-sm font-bold text-[#05120C] border border-emerald-300 cursor-pointer transition-colors"
                    >
                      Done
                    </button>
                  )}
                </>
              ) : (
                <button
                  id="apply-inline-photo-aero-btn"
                  type="button"
                  disabled={
                    Boolean(mismatchWarning) ||
                    (!hasKnownCustomCar && isOtherSelected && manualMakeModel.trim().length < 2)
                  }
                  onClick={() => {
                    handleApplyToSetup();
                    if (inModal && onCloseModal) onCloseModal();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4" />
                  Apply Photo Aero ({visionAssessment.overwritten_cda_m2.toFixed(3)} m²)
                </button>
              )}
            </div>
          </div>

          {showTechDetails && (
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/90 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-slate-300 flex flex-wrap gap-x-5 gap-y-1">
              <span>Baseline Cd&middot;A: {visionAssessment.static_cda_m2.toFixed(3)} m&sup2;</span>
              <span>
                Photo-Detected Cd&middot;A: {visionAssessment.overwritten_cda_m2.toFixed(3)} m&sup2;
              </span>
              <span>
                Solver Range: &plusmn;{Math.round(visionAssessment.recommended_bound_pct * 100)}%
              </span>
              <span>Engine: {visionAssessment.engine_badge}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
