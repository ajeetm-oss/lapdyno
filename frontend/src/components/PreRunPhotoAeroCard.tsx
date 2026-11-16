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
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeVehiclePhotosForPriors,
  fileToResizedDataUrl,
  MAX_VEHICLE_PHOTOS,
  recomputeAssessmentFromFeatures,
  type UploadedCarPhotoInput,
} from '../frontierAi';
import { useEntitlement } from '../entitlements';
import { SAMPLE_IMPOUND_PHOTOS, type SampleImpoundPhoto } from '../sampleImpoundPhotos';
import type {
  ChassisProfile,
  FrontierProviderConfig,
  SolveParams,
  VisionPriorAssessment,
} from '../types';

interface PreRunPhotoAeroCardProps {
  selectedChassis: ChassisProfile;
  aeroConfirmed: boolean;
  params: SolveParams;
  providerConfig: FrontierProviderConfig;
  visionAssessment: VisionPriorAssessment | null;
  onChangeVisionAssessment: (next: VisionPriorAssessment | null) => void;
  onApplyVisionPrior: (opts: {
    cdaOverrideM2: number;
    cdaBoundPct: number;
    label: string;
  }) => void;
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
  const { hasTier, openUpgradeModal } = useEntitlement();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stagedPhotos, setStagedPhotos] = useState<UploadedCarPhotoInput[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [showSamplePicker, setShowSamplePicker] = useState(false);
  const [showTechDetails, setShowTechDetails] = useState(false);

  const isApplied = params.cda_override_m2 != null;

  const runInspection = async (photosToInspect: UploadedCarPhotoInput[]) => {
    if (photosToInspect.length === 0) {
      onChangeVisionAssessment(null);
      return;
    }
    if (!hasTier('consumer')) {
      openUpgradeModal('consumer', 'photo_aero');
      return;
    }
    setIsAnalyzing(true);
    setPhotoError(null);
    try {
      const result = await analyzeVehiclePhotosForPriors(
        photosToInspect,
        selectedChassis,
        params.mod_factor,
        providerConfig
      );
      onChangeVisionAssessment(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to inspect vehicle photos.';
      setPhotoError(msg);
    } finally {
      setIsAnalyzing(false);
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
    const converted: UploadedCarPhotoInput[] = [];
    for (const file of incoming) {
      const dataUrl = await fileToResizedDataUrl(file);
      converted.push({
        name: file.name,
        dataUrl,
      });
    }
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
      onChangeVisionAssessment(null);
      if (isApplied) onClearVisionPrior();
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
      const detectedCount = updated.aero_features.filter((f) => f.detected).length;
      onApplyVisionPrior({
        cdaOverrideM2: updated.overwritten_cda_m2,
        cdaBoundPct: updated.recommended_bound_pct,
        label:
          detectedCount > 0
            ? `Photo Check (${detectedCount} aero item${detectedCount > 1 ? 's' : ''})`
            : 'Photo Check (Stock Bodywork)',
      });
    }
  };

  const handleApplyToSetup = () => {
    if (!visionAssessment) return;
    const detectedCount = visionAssessment.aero_features.filter((f) => f.detected).length;
    onApplyVisionPrior({
      cdaOverrideM2: visionAssessment.overwritten_cda_m2,
      cdaBoundPct: visionAssessment.recommended_bound_pct,
      label:
        detectedCount > 0
          ? `Photo Check (${detectedCount} aero item${detectedCount > 1 ? 's' : ''})`
          : 'Photo Check (Stock Bodywork)',
    });
  };

  const handleClearAll = () => {
    setStagedPhotos([]);
    setPhotoError(null);
    onChangeVisionAssessment(null);
    onClearVisionPrior();
  };

  const mismatchWarning =
    visionAssessment &&
    (visionAssessment.same_vehicle_verified === false ||
      visionAssessment.chassis_match_verified === false);

  return (
    <div
      id="pre-run-photo-aero-card"
      className={`rounded-xl border p-4 sm:p-5 space-y-4 transition-colors ${
        isApplied
          ? 'bg-emerald-950/15 border-emerald-500/45'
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
              Optional: Car Photo Aero Check
            </h3>
            {isApplied ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" />
                APPLIED TO SETUP
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-xs font-semibold text-slate-300">
                OPTIONAL STEP
              </span>
            )}
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Upload 1–4 photos of the car (front, side, or rear) to check for wings, splitters, dive planes, or open windows before running. Skip this step if your car matches the standard profile above.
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

      {!aeroConfirmed && stagedPhotos.length === 0 && (
        <div className="text-xs sm:text-sm text-slate-400">
          Tip: Select your car in <strong>1. Car &amp; Aero Profile</strong> above first so photos are checked against the right make and model.
        </div>
      )}

      {/* Collapsible Sample Photos Sub-Menu */}
      {showSamplePicker && (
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
            <div className="rounded-lg border border-amber-500/50 bg-amber-950/35 p-3 flex items-start gap-2.5 text-sm text-amber-100">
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
              {isApplied ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-4 py-2 text-sm font-bold text-emerald-200">
                  <Check className="w-4 h-4 text-emerald-400" />
                  Photo Aero Applied
                </span>
              ) : (
                <button
                  id="apply-inline-photo-aero-btn"
                  type="button"
                  disabled={Boolean(mismatchWarning)}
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
              <span>Standard Profile Cd&middot;A: {visionAssessment.static_cda_m2.toFixed(3)} m&sup2;</span>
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
