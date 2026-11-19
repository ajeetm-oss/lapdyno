import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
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
import { SAMPLE_IMPOUND_PHOTOS, type SampleImpoundPhoto } from '../sampleImpoundPhotos';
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
  autoDetectedReason?: string;
}

interface PreRunPhotoAeroCardProps {
  selectedChassis: ChassisProfile;
  aeroConfirmed: boolean;
  params: SolveParams;
  providerConfig: FrontierProviderConfig;
  visionAssessment: VisionPriorAssessment | null;
  onChangeVisionAssessment: (next: VisionPriorAssessment | null) => void;
  onApplyVisionPrior: (opts: ApplyVisionPriorOptions) => void;
  onClearVisionPrior: () => void;
}

export const PreRunPhotoAeroCard: React.FC<PreRunPhotoAeroCardProps> = ({
  selectedChassis,
  aeroConfirmed,
  params,
  providerConfig,
  visionAssessment,
  onChangeVisionAssessment,
  onApplyVisionPrior,
  onClearVisionPrior,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stagedPhotos, setStagedPhotos] = useState<UploadedCarPhotoInput[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [showSamplePicker, setShowSamplePicker] = useState(false);
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [manualMakeModel, setManualMakeModel] = useState<string>(params.custom_make_model || '');
  const [manualCategory, setManualCategory] = useState<CustomVehicleCategory>(
    params.custom_vehicle_category && params.custom_vehicle_category !== 'catalog_preset'
      ? params.custom_vehicle_category
      : 'sports_coupe'
  );
  const userManuallyPickedCategoryRef = useRef(false);
  const inspectionRunIdRef = useRef(0);

  const isOtherSelected = params.chassis_id === 'other';
  const isApplied = params.cda_override_m2 != null;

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

  const runInspection = async (photosToInspect: UploadedCarPhotoInput[]) => {
    const runId = ++inspectionRunIdRef.current;
    if (photosToInspect.length === 0) {
      setIsAnalyzing(false);
      onChangeVisionAssessment(null);
      return;
    }
    const openMode = isOtherSelected || !aeroConfirmed;
    setIsAnalyzing(true);
    setPhotoError(null);
    try {
      const result = await analyzeVehiclePhotosForPriors(
        photosToInspect,
        selectedChassis,
        params.mod_factor,
        providerConfig,
        { openIdentificationMode: openMode }
      );
      if (runId !== inspectionRunIdRef.current) return;
      onChangeVisionAssessment(result);

      const inferredCat: CustomVehicleCategory =
        result.inferred_vehicle_category || 'sports_coupe';
      setManualCategory(inferredCat);

      if (result.same_vehicle_verified !== false) {
        if (openMode) {
          if (result.make_model_identified && result.detected_make_model) {
            const cleanDetected = result.detected_make_model.trim();
            setManualMakeModel(cleanDetected);

            if (!isOtherSelected && result.matched_catalog_chassis_id) {
              onApplyVisionPrior({
                cdaOverrideM2: result.overwritten_cda_m2,
                cdaBoundPct: result.recommended_bound_pct,
                label: buildOverrideLabel(result),
                chassisIdOverride: result.matched_catalog_chassis_id,
                autoDetectedReason: `Auto-detected ${cleanDetected} from car photos`,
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
                autoDetectedReason: 'Auto-detected make, model & aero from photos',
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
        } else {
          // Preselected catalog car mode: archive every real photo upload for reference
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

    const incoming = Array.from(fileList).slice(0, remainingSlots);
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
      setManualMakeModel('');
      onChangeVisionAssessment(null);
      if (isApplied || isOtherSelected) onClearVisionPrior();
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
    if (isApplied) {
      const activeCustomName =
        params.chassis_id === 'other'
          ? (manualMakeModel.trim() || params.custom_make_model || undefined)
          : undefined;
      onApplyVisionPrior({
        cdaOverrideM2: updated.overwritten_cda_m2,
        cdaBoundPct: updated.recommended_bound_pct,
        label: buildOverrideLabel(updated, activeCustomName),
        ...(params.chassis_id === 'other' && activeCustomName
          ? {
              chassisIdOverride: 'other',
              customMakeModel: activeCustomName,
              customVehicleCategory: manualCategory,
            }
          : {}),
      });
    }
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
      confidence_pct: visionAssessment.engine_badge.includes('BUILT-IN') ? 0 : visionAssessment.confidence_pct,
      static_cda_m2: catOpt ? catOpt.cdaRefM2 : visionAssessment.static_cda_m2,
      estimated_frontal_area_m2: catOpt ? catOpt.frontalAreaM2 : visionAssessment.estimated_frontal_area_m2,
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
      const cat = visionAssessment.inferred_vehicle_category || inferVehicleCategoryFromText(cleanDetected);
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
        autoDetectedReason: `Switched to detected ${cleanDetected}`,
      });
    }
  };

  const handleApplyToSetup = () => {
    if (!visionAssessment) return;
    if (isOtherSelected) {
      handleConfirmManualVehicle();
      return;
    }
    onApplyVisionPrior({
      cdaOverrideM2: visionAssessment.overwritten_cda_m2,
      cdaBoundPct: visionAssessment.recommended_bound_pct,
      label: buildOverrideLabel(visionAssessment),
    });
  };

  const handleClearAll = () => {
    setStagedPhotos([]);
    setPhotoError(null);
    setManualMakeModel('');
    onChangeVisionAssessment(null);
    onClearVisionPrior();
  };

  const mismatchWarning =
    visionAssessment &&
    (visionAssessment.same_vehicle_verified === false ||
      visionAssessment.chassis_match_verified === false);

  const needsManualMakeModel =
    Boolean(visionAssessment) &&
    visionAssessment?.same_vehicle_verified !== false &&
    (isOtherSelected || visionAssessment?.open_identification_mode === true) &&
    !visionAssessment?.make_model_identified &&
    !(params.chassis_id === 'other' && aeroConfirmed && (params.custom_make_model || '').trim().length >= 2);

  const showCustomCarEditor =
    Boolean(visionAssessment) &&
    visionAssessment?.same_vehicle_verified !== false &&
    (isOtherSelected || visionAssessment?.open_identification_mode === true);

  return (
    <div
      id="pre-run-photo-aero-card"
      className={`rounded-xl border p-4 sm:p-5 space-y-4 transition-colors ${
        isApplied && (!isOtherSelected || aeroConfirmed)
          ? 'bg-emerald-950/15 border-emerald-500/45'
          : isOtherSelected && !aeroConfirmed
            ? 'bg-amber-950/10 border-amber-500/45'
            : 'bg-[#0C1017] border-[#1F2937]'
      }`}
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
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Camera className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-white">
              {isOtherSelected
                ? 'Car Photo Identification & Aero Check'
                : 'Optional: Car Photo Aero Check'}
            </h3>
            {isApplied && (!isOtherSelected || aeroConfirmed) ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                APPLIED TO SETUP
              </span>
            ) : isOtherSelected ? (
              <span className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                REQUIRED FOR OTHER CAR
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                OPTIONAL STEP
              </span>
            )}
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isOtherSelected
              ? 'Upload 1–4 photos of your car (front, side, or rear) so TrackDyno can automatically detect the make, model, and aero parts.'
              : 'Upload 1–4 photos of the car (front, side, or rear) to check for wings, splitters, dive planes, or open windows before running. Skip this step if your car matches the standard profile above.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                Checking Photos...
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

          {(stagedPhotos.length > 0 || isApplied) && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#111722] hover:border-red-400/50 hover:text-red-200 px-3 py-2 text-xs sm:text-sm font-medium text-slate-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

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

      {/* Photo Thumbnails */}
      {stagedPhotos.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          {stagedPhotos.map((p, idx) => (
            <div
              key={`${p.name}_${idx}`}
              className="relative group rounded-lg overflow-hidden border border-slate-700 bg-slate-900"
            >
              <img
                src={p.dataUrl}
                alt={p.name}
                className="w-28 h-20 object-cover block"
              />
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

          {/* Auto-Detected or Manual Make/Model + Category Box for Unlisted / Other Cars */}
          {showCustomCarEditor && (
            <div
              className={`rounded-lg border p-3.5 space-y-3 ${
                needsManualMakeModel
                  ? 'border-amber-500/50 bg-amber-950/25'
                  : 'border-sky-500/35 bg-sky-950/20'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
                  {needsManualMakeModel
                    ? 'Specify Your Car Make & Model (Could Not Auto-Identify)'
                    : 'Detected Vehicle & Body Category'}
                </div>
                {!needsManualMakeModel && visionAssessment.confidence_pct > 0 && (
                  <span className="text-xs font-mono text-sky-300">
                    {visionAssessment.confidence_pct}% match confidence
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-6 space-y-1">
                  <label
                    htmlFor="custom-car-make-model-input"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Make &amp; Model {needsManualMakeModel ? '(Required)' : ''}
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
                    onBlur={() => {
                      if (!needsManualMakeModel && manualMakeModel.trim().length >= 2 && isApplied) {
                        handleConfirmManualVehicle();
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

              {needsManualMakeModel && (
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
              )}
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
                  +{Math.round((feat.delta_cda_m2 / Math.max(visionAssessment.static_cda_m2, 0.6)) * 100)}% drag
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
              {showTechDetails ? 'Hide Technical Drag Numbers' : 'Show Technical Drag Numbers'}
              {showTechDetails ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {isApplied && (!isOtherSelected || aeroConfirmed) ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-4 py-2 text-sm font-bold text-emerald-200">
                  <Check className="w-4 h-4 text-emerald-400" />
                  Photo Aero Applied
                </span>
              ) : (
                <button
                  id="apply-inline-photo-aero-btn"
                  type="button"
                  disabled={
                    Boolean(mismatchWarning) ||
                    (isOtherSelected && manualMakeModel.trim().length < 2)
                  }
                  onClick={handleApplyToSetup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4" />
                  Apply Photo Aero to Setup
                </button>
              )}
            </div>
          </div>

          {showTechDetails && (
            <div className="rounded-lg bg-slate-950/70 border border-slate-800/90 px-3.5 py-2.5 text-xs sm:text-sm font-mono text-slate-300 flex flex-wrap gap-x-5 gap-y-1">
              <span>Base Shell Cd&middot;A: {visionAssessment.static_cda_m2.toFixed(3)} m&sup2;</span>
              <span>Photo-Inspected Cd&middot;A: {visionAssessment.overwritten_cda_m2.toFixed(3)} m&sup2;</span>
              <span>Solver Range: &plusmn;{Math.round(visionAssessment.recommended_bound_pct * 100)}%</span>
              <span>Engine: {visionAssessment.engine_badge}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
