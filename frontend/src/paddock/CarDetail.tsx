import React, { useMemo, useRef, useState } from 'react';
import { getCorrectionModeMeta } from '../exportDynoCsv';
import { computeEffectiveStockCdaM2, DEFAULT_DRIVER_GEAR_WEIGHT_LBS, lookupStockVehicleSpecs } from '../stockSpecLookup';
import type { AnalysisResponse, TireCompound } from '../types';
import { TIRE_COMPOUND_OPTIONS } from '../types';
import { paddockApi } from './paddockApi';
import {
  alignmentIssues,
  autoWeatherForCar,
  buildSheetPdf,
  catalogChassis,
  chassisDisplayName,
  computeComparison,
  correctionFor,
  defaultEmail,
  effectiveAeroForCar,
  friendlySolveError,
  PADDOCK_OFFLINE_PROVIDER,
  reviewChecks,
  sheetFilename,
  solveBlockers,
  solveCar,
  stockBaseCdaForCar,
  vehicleLabel,
} from './paddockSolve';
import type {
  AeroPhotoAnalysisResponse,
  AeroTrimLevel,
  DynoPull,
  PaddockCar,
  PaddockEvent,
  PaddockWeather,
  ReviewStatus,
  WeightSource,
} from './paddockTypes';
import {
  AERO_FEATURE_OPTIONS,
  AERO_TRIM_OPTIONS,
  bestDynoPull,
  carStage,
  DYNO_CORRECTION_OPTIONS,
  LOGGER_OPTIONS,
  WEIGHT_SOURCE_OPTIONS,
} from './paddockTypes';
import { Badge, Btn, fmtBytes, fmtTime, inputCls, selectCls, labelCls, mutedCls, numOrNull, Section, StageBadge } from './ui';

/** Number input that keeps the typed text while editing and commits on blur / Enter. */
const NumField: React.FC<{
  id: string;
  value: number | null | undefined;
  onCommit: (v: number | null) => void;
  placeholder?: string;
  suffix?: string;
  step?: string;
}> = ({ id, value, onCommit, placeholder, suffix, step }) => {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value == null ? '' : String(value));
  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        step={step}
        value={shown}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text !== null) onCommit(numOrNull(text));
          setText(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        className={`${inputCls} font-mono ${suffix ? 'pr-14' : ''}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[var(--text-muted)]">
          {suffix}
        </span>
      )}
    </div>
  );
};

/** Text input that commits on blur (avoids a save per keystroke). */
const TextField: React.FC<{
  id: string;
  value: string | undefined;
  onCommit: (v: string) => void;
  placeholder?: string;
  type?: string;
}> = ({ id, value, onCommit, placeholder, type = 'text' }) => {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      id={id}
      type={type}
      value={text ?? value ?? ''}
      placeholder={placeholder}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        if (text !== null && text !== (value ?? '')) onCommit(text.trim());
        setText(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className={inputCls}
    />
  );
};

interface CarDetailProps {
  car: PaddockCar;
  /** Latest saved/optimistic copy of this car (avoids merging nested edits into a stale render). */
  getLatest: () => PaddockCar;
  event: PaddockEvent | null;
  mode: 'trackside' | 'review';
  onSwitchMode: (mode: 'trackside' | 'review') => void;
  onPatch: (patch: Partial<PaddockCar>) => Promise<PaddockCar | void>;
  onReplace: (car: PaddockCar) => void;
  onDelete: () => void;
  analysisCache: React.MutableRefObject<Map<string, AnalysisResponse>>;
  inboxSuggestions: number;
  smartDropRef?: React.MutableRefObject<((files: File[]) => void) | null>;
}

export const CarDetail: React.FC<CarDetailProps> = ({
  car,
  getLatest,
  event,
  mode,
  onSwitchMode,
  onPatch,
  onReplace,
  onDelete,
  analysisCache,
  inboxSuggestions,
  smartDropRef,
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ at: string; msg: string } | null>(null);
  const [showDriverEdit, setShowDriverEdit] = useState(false);
  const [stockQuery, setStockQuery] = useState('');
  const [stockMsg, setStockMsg] = useState<string | null>(null);
  const [aeroNotice, setAeroNotice] = useState<string | null>(null);
  const [dynoScanMsg, setDynoScanMsg] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [smartSummary, setSmartSummary] = useState<{ classified: string[]; notices: string[] } | null>(null);
  const [aeroDraft, setAeroDraft] = useState<{
    baseCda: number;
    featureIds: string[];
    detectedVehicle: string;
    reasoning: string;
    modelUsed: string;
  } | null>(null);
  const [emailDraft, setEmailDraft] = useState<{ subject: string; body_md: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const photoRef = useRef<HTMLInputElement | null>(null);
  const carPhotoRef = useRef<HTMLInputElement | null>(null);
  const smartRef = useRef<HTMLInputElement | null>(null);

  const stage = carStage(car);
  const chassisList = useMemo(() => catalogChassis(), []);
  const corrMode = correctionFor(car, event);
  const corrLabel = getCorrectionModeMeta(corrMode).shortLabel;
  const best = bestDynoPull(car.dyno);
  const requireCorr = mode === 'review';
  const blockers = solveBlockers(car, requireCorr);
  const checks = reviewChecks(car, event);
  const allChecksOk = checks.every((c) => c.ok);
  const resultStale = Boolean(
    car.result && (blockers.length > 0 || (car.dyno?.correction && car.result.correction !== car.dyno.correction))
  );

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (e) {
      const raw = e instanceof Error ? e.message : String(e);
      const msg = label === 'solve' ? friendlySolveError(raw) : raw;
      setError({ at: label, msg });
      if (label === 'solve') void onPatch({ last_solve_error: msg });
    } finally {
      setBusy(null);
    }
  };

  /** Any change to the numbers after review sends the car back for review and invalidates the email. */
  const invalidateReview = (cur: PaddockCar): Partial<PaddockCar> => {
    const out: Partial<PaddockCar> = {};
    if (cur.review?.status && cur.review.status !== 'pending') out.review = { ...cur.review, status: 'pending' };
    if (cur.email_status === 'ready' || cur.email_status === 'drafted') {
      out.email_status = 'none';
      out.email_draft = undefined;
    }
    return out;
  };

  const setDyno = (patch: Partial<PaddockCar['dyno']>) => {
    const cur = getLatest();
    const dyno = { ...cur.dyno, pulls: cur.dyno?.pulls || [], ...patch };
    const next: Partial<PaddockCar> = { dyno };
    if (cur.result) {
      next.comparison = computeComparison({ ...cur, dyno }, cur.result, event);
      const before = cur.comparison;
      const changed =
        dyno.correction !== cur.dyno?.correction ||
        (before?.delta_pct ?? null) !== (next.comparison?.delta_pct ?? null);
      if (changed) Object.assign(next, invalidateReview(cur));
    }
    void onPatch(next);
  };

  const setPull = (i: number, patch: Partial<DynoPull>) => {
    const pulls = [...(getLatest().dyno?.pulls || [])];
    while (pulls.length <= i) pulls.push({});
    pulls[i] = { ...pulls[i], ...patch };
    setDyno({ pulls });
  };

  const applyAeroVision = async (res: AeroPhotoAnalysisResponse): Promise<PaddockCar> => {
    if (res.status !== 'ok') {
      setAeroDraft(null);
      setAeroNotice(res.message || 'Auto-detect unavailable — pick car model & aero trim manually.');
      return getLatest();
    }
    const cur = getLatest();
    const baseCda = res.base_shell_cda_m2 ?? stockBaseCdaForCar(cur);
    const featureIds = res.detected_feature_ids || [];
    const totalCda = res.suggested_cda_m2 ?? baseCda;
    const patch: Partial<PaddockCar> = {
      aero: {
        trim: 'photo',
        cda_m2: totalCda,
        base_shell_cda_m2: baseCda,
        feature_ids: featureIds,
        detected_vehicle: res.detected_vehicle || '',
        label: `Photo Aero (${featureIds.length} ${featureIds.length === 1 ? 'feature' : 'features'})`,
      },
    };
    if (!cur.vehicle?.mode) {
      const catMatch = res.matched_chassis_id
        ? chassisList.find((c) => c.id === res.matched_chassis_id)
        : undefined;
      if (catMatch) {
        patch.vehicle = { mode: 'catalog', chassis_id: catMatch.id, label: chassisDisplayName(catMatch) };
      } else if (res.detected_vehicle) {
        patch.vehicle = {
          mode: 'stock',
          label: res.detected_vehicle,
          stock: {
            makeModel: res.detected_vehicle,
            category: res.vehicle_category || 'sports_coupe',
            cdaM2: baseCda,
            drivetrainLossPct: res.drivetrain_loss_pct ?? 14.0,
            fuelTankLbs: res.fuel_tank_lbs ?? 90,
          },
        };
      }
    }
    if (!cur.tires) patch.tires = 'r_comp_200tw';
    let filledWeight: number | null = null;
    if (!cur.weight_lbs && res.curb_weight_lbs) {
      filledWeight = Math.round(res.curb_weight_lbs + DEFAULT_DRIVER_GEAR_WEIGHT_LBS);
      patch.weight_lbs = filledWeight;
      patch.weight_source = 'estimated';
      patch.weight_confirmed = false;
    }
    const saved = await onPatch(patch);
    const notes: string[] = [];
    if (res.detected_vehicle) notes.push(`Car: ${res.detected_vehicle}`);
    notes.push(`Aero: ${totalCda.toFixed(2)} m²`);
    if (filledWeight) notes.push(`Unconfirmed stock weight guess: ${filledWeight} lbs — enter actual race weight above`);
    setAeroNotice(`✓ Auto-detected — ${notes.join(' · ')}`);
    setAeroDraft({
      baseCda,
      featureIds,
      detectedVehicle: res.detected_vehicle || '',
      reasoning: res.reasoning || '',
      modelUsed: res.model_used || '',
    });
    return saved || getLatest();
  };

  const handleAnalyzeCarPhoto = async (carId: string) => {
    setAeroNotice('Identifying car & aero from photo…');
    const res = await paddockApi.analyzeCarAeroPhoto(carId);
    if (res.car) onReplace(res.car);
    await applyAeroVision(res);
  };

  const applyDynoVision = async (res: import('./paddockTypes').DynoSheetScanResponse): Promise<PaddockCar> => {
    if (res.status !== 'ok') {
      setDynoScanMsg({ tone: 'warn', text: res.message || 'Auto-scan unavailable — enter dyno numbers manually.' });
      return getLatest();
    }
    const cur = getLatest();
    const nextDyno: PaddockCar['dyno'] = {
      ...cur.dyno,
      pulls: res.pulls && res.pulls.length > 0 ? res.pulls : cur.dyno?.pulls || [],
      ...(res.make ? { make: res.make } : {}),
      ...(res.correction ? { correction: res.correction } : {}),
      ...(res.cf != null ? { cf: res.cf } : {}),
      ...(res.sheet_date ? { sheet_date: res.sheet_date } : {}),
      ...(res.gear ? { gear: res.gear } : {}),
      ...(res.six_pt_whp != null ? { six_pt_whp: res.six_pt_whp } : {}),
    };
    const nextPatch: Partial<PaddockCar> = { dyno: nextDyno };
    if (cur.result) {
      nextPatch.comparison = computeComparison({ ...cur, dyno: nextDyno }, cur.result, event);
      Object.assign(nextPatch, invalidateReview(cur));
    }
    const saved = await onPatch(nextPatch);
    const bestScanned = bestDynoPull(nextDyno);
    const corrTag = nextDyno.correction ? getCorrectionModeMeta(nextDyno.correction).shortLabel : '';
    const bits = [
      nextDyno.make,
      corrTag,
      bestScanned
        ? `${nextDyno.pulls.length} pull${nextDyno.pulls.length === 1 ? '' : 's'} (best ${Number(bestScanned.whp).toFixed(1)} WHP${
            bestScanned.wtq ? ` / ${Number(bestScanned.wtq).toFixed(1)} lb-ft` : ''
          })`
        : '',
      nextDyno.sheet_date,
    ].filter(Boolean);
    setDynoScanMsg({
      tone: 'ok',
      text: `✓ Scanned dyno sheet: ${bits.join(' · ') || res.summary || 'values populated'} — verify numbers below.`,
    });
    return saved || getLatest();
  };

  const handleScanDynoSheet = async (carId: string) => {
    setDynoScanMsg({ tone: 'warn', text: 'Scanning dyno sheet with Gemini Vision…' });
    const res = await paddockApi.scanDynoSheet(carId);
    await applyDynoVision(res);
  };

  const handleSmartUpload = (files: File[]) =>
    run('smart', async () => {
      setSmartSummary({ classified: ['Uploading & sorting files…'], notices: [] });
      const res = await paddockApi.smartIngest(car.id, files);
      onReplace(res.car);
      const kindLabel: Record<string, string> = {
        telemetry: 'Telemetry',
        car_photo: 'Car photo',
        dyno_sheet: 'Dyno sheet',
        ignored: 'Skipped',
      };
      setSmartSummary({
        classified: res.classified.map((c) => `${kindLabel[c.kind] || c.kind}: ${c.name}`),
        notices: res.notices || [],
      });
      if (res.aero_result) await applyAeroVision(res.aero_result);
      if (res.dyno_result) await applyDynoVision(res.dyno_result);
      const readyCar = getLatest();
      if (solveBlockers(readyCar, false).length === 0) {
        const out = await solveCar(readyCar, event, false);
        analysisCache.current.set(readyCar.id, out.analysis);
        const updated = await onPatch({
          result: out.result,
          comparison: out.comparison,
          track_weather: out.weather,
          last_solve_error: null,
        });
        const pdf = buildSheetPdf(out.analysis, out.result.correction);
        const withSheet = await paddockApi.uploadSheet(readyCar.id, pdf, sheetFilename(readyCar));
        onReplace({ ...(updated || readyCar), ...withSheet });
      }
    });

  if (smartDropRef) {
    smartDropRef.current = (files: File[]) => {
      void handleSmartUpload(files);
    };
  }

  const setWeather = (patch: Partial<PaddockWeather>) =>
    void onPatch({ track_weather: { ...getLatest().track_weather, ...patch, source: 'manual', source_label: 'Entered by hand' } });

  const errFor = (...labels: string[]) =>
    error && labels.includes(error.at) ? (
      <div role="alert" className="mb-3 rounded-lg border border-red-400 bg-red-50 px-4 py-3 text-base text-red-800">
        {error.msg}
      </div>
    ) : null;

  const handleSolve = () =>
    run('solve', async () => {
      const out = await solveCar(car, event, requireCorr);
      analysisCache.current.set(car.id, out.analysis);
      const cur = getLatest();
      const numbersChanged =
        !cur.result ||
        cur.result.peak_whp !== out.result.peak_whp ||
        cur.result.correction !== out.result.correction ||
        (cur.comparison?.delta_pct ?? null) !== (out.comparison?.delta_pct ?? null);
      const updated = await onPatch({
        result: out.result,
        comparison: out.comparison,
        track_weather: out.weather,
        last_solve_error: null,
        ...(numbersChanged ? invalidateReview(cur) : {}),
      });
      const pdf = buildSheetPdf(out.analysis, out.result.correction);
      const withSheet = await paddockApi.uploadSheet(car.id, pdf, sheetFilename(car));
      onReplace({ ...(updated || car), ...withSheet });
    });

  const handleLookupStock = () =>
    run('lookup', async () => {
      setStockMsg(null);
      const spec = await lookupStockVehicleSpecs(stockQuery, PADDOCK_OFFLINE_PROVIDER);
      const cda = computeEffectiveStockCdaM2(spec.stock_cda_m2, false);
      await onPatch({
        vehicle: {
          mode: 'stock',
          label: spec.canonical_name,
          stock: {
            makeModel: spec.canonical_name,
            category: spec.vehicle_category,
            cdaM2: cda,
            drivetrainLossPct: spec.drivetrain_loss_pct,
            fuelTankLbs: spec.fuel_tank_lbs,
          },
        },
      });
      setStockMsg(
        `Using ${spec.canonical_name} (${spec.drivetrain}). Stock weight is about ${Math.round(
          spec.curb_weight_lbs + DEFAULT_DRIVER_GEAR_WEIGHT_LBS
        )} lbs with driver; the weight you type in is what's used.`
      );
    });

  const toggleSelected = (name: string) => {
    const sel = new Set(car.selected_files || []);
    if (sel.has(name)) sel.delete(name);
    else sel.add(name);
    // A different file means a different session: drop old auto weather and the old result.
    void onPatch({
      selected_files: [...sel],
      track_weather: car.track_weather?.source === 'auto' ? {} : car.track_weather,
      result: null,
      comparison: null,
      last_solve_error: null,
    });
  };

  const setReview = (status: ReviewStatus) => void onPatch({ review: { ...getLatest().review, status } });

  const emailForEdit = emailDraft ?? car.email_draft ?? defaultEmail(car, event);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="impound-panel p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-3xl font-black font-mono text-[var(--text-primary)]">#{car.car_number || '—'}</span>
            <span className="text-2xl font-bold text-[var(--text-primary)] truncate">{car.driver_name || 'Unnamed'}</span>
            <StageBadge stage={stage} />
          </div>
          <div className={`${mutedCls} mt-1`}>
            {vehicleLabel(car) || 'Car model not set'} · {car.email || 'no email'} ·{' '}
            {car.consent ? 'OK to share' : 'NO consent yet'}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Btn kind="ghost" small onClick={() => setShowDriverEdit((v) => !v)}>
            {showDriverEdit ? 'Hide driver' : 'Edit driver'}
          </Btn>
          <Btn kind="ghost" small onClick={() => onSwitchMode(mode === 'trackside' ? 'review' : 'trackside')}>
            {mode === 'trackside' ? 'Review & Email →' : '← Trackside'}
          </Btn>
          <Btn kind="ghost" small onClick={onDelete} title="Remove this car from the list (data is kept on disk)">
            Remove car
          </Btn>
        </div>
      </div>

      {/* Shared hidden dyno-sheet photo input (used in both Trackside & Review modes) */}
      <input
        ref={photoRef}
        type="file"
        accept="image/*,.pdf,.heic"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (list.length)
            void run('photo', async () => {
              const updated = await paddockApi.uploadPhotos(car.id, list);
              onReplace(updated);
              await handleScanDynoSheet(car.id);
            });
        }}
      />

      {/* Collapsible Driver Edit */}
      {showDriverEdit && (
      <Section n={0} title="Driver details" done={Boolean(car.driver_name && car.car_number && car.consent && car.email)}>
        <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-3 items-end">
          <div>
            <label className={labelCls} htmlFor="d-num">Car #</label>
            <TextField id="d-num" value={car.car_number} onCommit={(v) => void onPatch({ car_number: v })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="d-name">Name</label>
            <TextField id="d-name" value={car.driver_name} onCommit={(v) => void onPatch({ driver_name: v })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="d-email">Email</label>
            <TextField id="d-email" type="email" value={car.email} onCommit={(v) => void onPatch({ email: v })} />
          </div>
          <div>
            <label className={labelCls} htmlFor="d-logger">Logger</label>
            <select
              id="d-logger"
              value={car.logger}
              onChange={(e) => void onPatch({ logger: e.target.value as PaddockCar['logger'] })}
              className={selectCls}
            >
              <option value="">—</option>
              {LOGGER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
        <label className="mt-3 inline-flex items-center gap-2 text-base cursor-pointer">
          <input
            type="checkbox"
            className="h-5 w-5 accent-emerald-600"
            checked={car.consent}
            onChange={(e) => void onPatch({ consent: e.target.checked })}
          />
          Driver said OK to use their data and email results
        </label>
      </Section>
      )}

      {/* Unified 1-click upload for Trackside (telemetry + car photos + dyno sheet all at once) */}
      {mode === 'trackside' && (
        <div className="impound-panel p-4 border-2 border-dashed border-amber-400/80 bg-amber-50/40 space-y-2.5">
          <input
            ref={smartRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const list = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = '';
              if (list.length) void handleSmartUpload(list);
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-base font-bold">Drop a driver folder or upload everything at once</div>
              <div className={mutedCls}>
                Car photos + telemetry file(s) + dyno sheet (optional) — sorted, scanned &amp; cross-checked automatically.
              </div>
            </div>
            <Btn kind="primary" disabled={busy === 'smart'} onClick={() => smartRef.current?.click()}>
              {busy === 'smart' ? 'Sorting & scanning…' : 'Upload all files…'}
            </Btn>
          </div>

          {/* Above-the-fold Weight Confirmation Strip (never silently solves on an unconfirmed photo guess) */}
          {(() => {
            const needsWeight = !car.weight_lbs || car.weight_confirmed === false;
            return (
              <div
                className={`rounded-lg border p-3 ${
                  needsWeight ? 'border-amber-500 bg-amber-50' : 'border-emerald-300 bg-emerald-50/70'
                }`}
              >
                <div className="flex flex-wrap items-end gap-2.5">
                  <div className="w-40">
                    <label className={labelCls} htmlFor="top-weight">
                      Weight w/ driver {needsWeight ? '⚠' : '✓'}
                    </label>
                    <NumField
                      id="top-weight"
                      value={car.weight_lbs}
                      onCommit={(v) => void onPatch({ weight_lbs: v, weight_confirmed: v != null })}
                      placeholder="e.g. 3150"
                      suffix="lbs"
                    />
                  </div>
                  <div className="w-48">
                    <label className={labelCls} htmlFor="top-wsrc">Weight source</label>
                    <select
                      id="top-wsrc"
                      value={car.weight_source || 'estimated'}
                      onChange={(e) =>
                        void onPatch({
                          weight_source: e.target.value as WeightSource,
                          ...(car.weight_lbs ? { weight_confirmed: true } : {}),
                        })
                      }
                      className={selectCls}
                    >
                      {WEIGHT_SOURCE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                  </div>
                  {needsWeight && car.weight_lbs ? (
                    <Btn
                      kind="primary"
                      small
                      disabled={busy === 'solve'}
                      onClick={() =>
                        void run('solve', async () => {
                          const confirmed = (await onPatch({ weight_confirmed: true })) || {
                            ...getLatest(),
                            weight_confirmed: true,
                          };
                          if (solveBlockers(confirmed, false).length === 0) {
                            const out = await solveCar(confirmed, event, false);
                            analysisCache.current.set(confirmed.id, out.analysis);
                            const updated = await onPatch({
                              result: out.result,
                              comparison: out.comparison,
                              track_weather: out.weather,
                              last_solve_error: null,
                            });
                            const pdf = buildSheetPdf(out.analysis, out.result.correction);
                            const withSheet = await paddockApi.uploadSheet(confirmed.id, pdf, sheetFilename(confirmed));
                            onReplace({ ...(updated || confirmed), ...withSheet });
                          }
                        })
                      }
                    >
                      Confirm {car.weight_lbs} lbs &amp; Solve
                    </Btn>
                  ) : null}
                  <div className="text-sm flex-1 min-w-[12rem] pb-1">
                    {!car.weight_lbs ? (
                      <span className="font-semibold text-amber-900">
                        Enter car + driver weight to unlock Solve.
                      </span>
                    ) : car.weight_confirmed === false ? (
                      <span className="font-semibold text-amber-900">
                        Photo guess ({car.weight_lbs} lbs = factory curb + driver). Race cars are often 300–500 lbs lighter — edit or confirm above.
                      </span>
                    ) : (
                      <span className="text-emerald-900">
                        Confirmed <strong>{car.weight_lbs} lbs</strong> (
                        {WEIGHT_SOURCE_OPTIONS.find((o) => o.value === (car.weight_source || 'estimated'))?.label}).
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
          {errFor('smart')}
          {smartSummary && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-sm space-y-1">
              <div className="flex flex-wrap gap-2">
                {smartSummary.classified.map((line, i) => (
                  <Badge key={i} tone="sky">{line}</Badge>
                ))}
              </div>
              {smartSummary.notices.map((n, i) => (
                <div key={i} className={mutedCls}>{n}</div>
              ))}
            </div>
          )}
          {(() => {
            const issues = alignmentIssues(car, event);
            if (issues.length > 0) {
              return (
                <div className="rounded-lg border border-red-400 bg-red-50 px-3 py-2 text-sm text-red-900 space-y-1">
                  <div className="font-bold">⚠ Alignment check — please verify:</div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {issues.map((it, idx) => (
                      <li key={idx} className={it.level === 'error' ? 'font-semibold text-red-900' : 'text-amber-900'}>
                        {it.text}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            }
            if (car.result && (car.car_photos?.length || car.photos?.length)) {
              return (
                <div className="rounded-lg border border-emerald-400 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
                  ✓ Alignment check passed — car, telemetry{best ? `, and dyno sheet (${best.whp} WHP)` : ''} match cleanly.
                </div>
              );
            }
            return null;
          })()}
        </div>
      )}

      {/* Trackside: Logger data + instant test solve */}
      {mode === 'trackside' && (
      <>
      <Section
        n={1}
        title="Logger data & instant test"
        done={Boolean(car.result && !car.last_solve_error)}
        right={
          <div className="flex flex-wrap gap-2">
            <Btn small onClick={() => fileRef.current?.click()}>Add file…</Btn>
            <Btn kind="primary" small disabled={blockers.length > 0 || busy === 'solve'} onClick={handleSolve}>
              {busy === 'solve' ? 'Testing…' : car.result ? 'Re-test' : 'Test Solve'}
            </Btn>
          </div>
        }
      >
        {errFor('upload', 'remove')}
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const list = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = '';
            if (list.length)
              void run('upload', async () => {
                const r = await paddockApi.uploadCarFiles(car.id, list, 'file-picker');
                onReplace(r.car);
              });
          }}
        />
        {car.files.length === 0 ? (
          <p className="text-base text-[var(--text-secondary)]">
            No file yet. Download the AiM in RaceStudio 3 and click <strong>Attach</strong> on the new file in the
            Inbox{inboxSuggestions > 0 ? ` (${inboxSuggestions} new)` : ''}, or drag a file anywhere onto this window.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {car.files.map((f) => {
              const sel = car.selected_files.includes(f.name);
              return (
                <li key={f.name} className="flex flex-wrap items-center gap-3 py-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-amber-600"
                      checked={sel}
                      onChange={() => toggleSelected(f.name)}
                    />
                    <span className="font-mono text-base break-words min-w-0">{f.name}</span>
                  </label>
                  <span className={mutedCls}>
                    {fmtBytes(f.size)} · {fmtTime(f.mtime)} · {f.source}
                  </span>
                  <Btn
                    kind="ghost"
                    small
                    onClick={() =>
                      void run('remove', async () => onReplace(await paddockApi.removeCarFile(car.id, f.name)))
                    }
                  >
                    Remove file
                  </Btn>
                </li>
              );
            })}
          </ul>
        )}
        {car.files.length > 1 && (
          <p className={`${mutedCls} mt-2`}>
            Tick the session to use. Tick several only for per-lap files from one session (VBOX laps, MoTeC .ld + .ldx).
          </p>
        )}

        {/* Instant Trackside Health Verdict */}
        <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] space-y-2">
          {errFor('solve') ||
            (car.last_solve_error && (
              <div role="alert" className="rounded-lg border border-red-400 bg-red-50 px-4 py-3 text-base text-red-800">
                <strong>Data problem:</strong> {car.last_solve_error}
              </div>
            ))}
          {blockers.length > 0 && (
            <p className="text-sm text-amber-800">To run a test solve: {blockers.join(' · ')}</p>
          )}
          {car.result && !car.last_solve_error && (
            <div
              className={`rounded-lg border p-3 ${
                car.result.warnings.length > 0
                  ? 'border-amber-400 bg-amber-50'
                  : 'border-emerald-400 bg-emerald-50'
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-lg font-bold">
                  {car.result.warnings.length > 0 ? '⚠ Solved with warnings' : '✓ Good data'} —{' '}
                  <span className="font-mono text-2xl">{car.result.peak_whp.toFixed(1)} WHP</span>{' '}
                  <span className="text-sm font-semibold">({getCorrectionModeMeta(car.result.correction).shortLabel})</span>
                  {car.result.peak_wtq != null && (
                    <span className="text-base font-mono font-semibold"> · {car.result.peak_wtq.toFixed(1)} lb-ft</span>
                  )}
                </div>
                <span className={mutedCls}>
                  @ <strong>{car.result.weight_lbs} lbs</strong> (
                  {WEIGHT_SOURCE_OPTIONS.find((o) => o.value === (car.weight_source || 'estimated'))?.label}) ·{' '}
                  {car.result.flying_laps}/{car.result.laps} laps · {car.result.wot_seconds}s WOT · {car.result.platform}
                </span>
              </div>
              {car.result.warnings.length > 0 && (
                <ul className="mt-1.5 space-y-0.5">
                  {car.result.warnings.map((w) => (
                    <li key={w} className="text-sm text-amber-900">⚠ {w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </Section>

      {/* 2. Car setup */}
      <Section n={2} title="Car setup, aero & weight" done={Boolean(car.vehicle?.mode && car.tires && car.weight_lbs)}>
        {errFor('lookup')}
        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className={labelCls} htmlFor="v-catalog">Car model</label>
            <select
              id="v-catalog"
              value={car.vehicle?.mode === 'catalog' ? car.vehicle.chassis_id : car.vehicle?.mode === 'stock' ? '__stock' : ''}
              onChange={(e) => {
                const id = e.target.value;
                if (!id || id === '__stock') return;
                const c = chassisList.find((x) => x.id === id);
                void onPatch({ vehicle: { mode: 'catalog', chassis_id: id, label: c ? chassisDisplayName(c) : id } });
              }}
              className={selectCls}
            >
              <option value="">Pick a race car profile…</option>
              {chassisList.map((c) => (
                <option key={c.id} value={c.id}>{chassisDisplayName(c)} ({c.default_class})</option>
              ))}
              {car.vehicle?.mode === 'stock' && <option value="__stock">{car.vehicle.stock?.makeModel} (looked up)</option>}
            </select>
            <div className="flex gap-2">
              <input
                value={stockQuery}
                onChange={(e) => setStockQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && stockQuery.trim()) handleLookupStock();
                }}
                placeholder="Not listed? Look up"
                className={inputCls}
              />
              <Btn small className="whitespace-nowrap" disabled={!stockQuery.trim() || busy === 'lookup'} onClick={handleLookupStock}>
                {busy === 'lookup' ? 'Looking…' : 'Look up'}
              </Btn>
            </div>
            {stockMsg && <p className={mutedCls}>{stockMsg}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 content-start items-end">
            <div>
              <label className={labelCls} htmlFor="v-tires">Tires</label>
              <select
                id="v-tires"
                value={car.tires || ''}
                onChange={(e) => void onPatch({ tires: e.target.value as TireCompound })}
                className={selectCls}
              >
                <option value="">Pick…</option>
                {TIRE_COMPOUND_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>{t.shortLabel}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="v-weight">Weight w/ driver</label>
              <NumField
                id="v-weight"
                value={car.weight_lbs}
                onCommit={(v) => void onPatch({ weight_lbs: v, weight_confirmed: v != null })}
                placeholder="3150"
                suffix="lbs"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="v-wsrc">Weight source</label>
              <select
                id="v-wsrc"
                value={car.weight_source || 'estimated'}
                onChange={(e) => void onPatch({ weight_source: e.target.value as WeightSource })}
                className={selectCls}
              >
                {WEIGHT_SOURCE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 pb-2 text-base cursor-pointer">
              <input
                type="checkbox"
                className="h-5 w-5 accent-red-600"
                checked={Boolean(car.car_changed)}
                onChange={(e) => void onPatch({ car_changed: e.target.checked })}
              />
              Car changed since dyno
            </label>
          </div>
        </div>

        {/* Aero Trim (offline fallback) + Car Photo -> Auto Aero */}
        <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-3">
          {errFor('aero')}
          <input
            ref={carPhotoRef}
            type="file"
            accept="image/*,.heic"
            multiple
            className="hidden"
            onChange={(e) => {
              const list = e.target.files ? Array.from(e.target.files) : [];
              e.target.value = '';
              if (!list.length) return;
              void run('aero', async () => {
                setAeroNotice(null);
                const updated = await paddockApi.uploadCarPhotos(car.id, list);
                onReplace(updated);
                await handleAnalyzeCarPhoto(car.id);
              });
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_11rem_auto] gap-3 items-end">
            <div>
              <label className={labelCls} htmlFor="v-aero-trim">Aero trim</label>
              <select
                id="v-aero-trim"
                value={car.aero?.trim || 'default'}
                onChange={(e) => {
                  const trim = e.target.value as AeroTrimLevel;
                  const cur = getLatest();
                  if (trim === 'default') {
                    void onPatch({ aero: { trim: 'default', cda_m2: null } });
                    return;
                  }
                  if (trim === 'manual') {
                    const fallback = effectiveAeroForCar(cur).cdaM2 ?? stockBaseCdaForCar(cur);
                    void onPatch({ aero: { ...cur.aero, trim: 'manual', cda_m2: cur.aero?.cda_m2 ?? fallback } });
                    return;
                  }
                  if (trim === 'photo') {
                    void onPatch({ aero: { ...cur.aero, trim: 'photo' } });
                    return;
                  }
                  const opt = AERO_TRIM_OPTIONS.find((o) => o.value === trim);
                  const cda = Number(Math.max(0.45, Math.min(1.65, stockBaseCdaForCar(cur) + (opt?.deltaM2 ?? 0))).toFixed(3));
                  void onPatch({ aero: { trim, cda_m2: cda, label: opt?.label } });
                }}
                className={selectCls}
              >
                {AERO_TRIM_OPTIONS.filter((o) => o.value !== 'photo' || car.aero?.trim === 'photo').map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="v-aero-cda">Drag override</label>
              <NumField
                id="v-aero-cda"
                value={car.aero?.trim === 'manual' || car.aero?.trim === 'photo' ? car.aero?.cda_m2 : effectiveAeroForCar(car).cdaM2}
                onCommit={(v) => {
                  const cur = getLatest();
                  if (v == null) {
                    void onPatch({ aero: { trim: 'default', cda_m2: null } });
                  } else {
                    const clamped = Number(Math.max(0.4, Math.min(1.8, v)).toFixed(3));
                    void onPatch({ aero: { ...cur.aero, trim: 'manual', cda_m2: clamped, label: `Manual (${clamped.toFixed(2)} m²)` } });
                  }
                }}
                placeholder={stockBaseCdaForCar(car).toFixed(2)}
                suffix="m²"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn small disabled={busy === 'aero'} onClick={() => carPhotoRef.current?.click()}>
                {busy === 'aero' ? 'Scanning photo…' : 'Add car photo…'}
              </Btn>
              {(car.car_photos?.length || 0) > 0 && (
                <Btn
                  small
                  kind="primary"
                  disabled={busy === 'aero'}
                  onClick={() => void run('aero', () => handleAnalyzeCarPhoto(car.id))}
                >
                  {busy === 'aero' ? 'Checking photo…' : 'Re-scan photo'}
                </Btn>
              )}
            </div>
          </div>

          {effectiveAeroForCar(car).cdaM2 != null && (
            <p className={mutedCls}>
              Using <strong>{effectiveAeroForCar(car).label}</strong> ({effectiveAeroForCar(car).cdaM2?.toFixed(2)} m², tightened ±
              {Math.round((effectiveAeroForCar(car).boundPct ?? 0.07) * 100)}% bound).
            </p>
          )}

          {(car.car_photos?.length || 0) > 0 && (
            <div className="flex flex-wrap gap-2">
              {(car.car_photos || []).map((p) => (
                <div key={p.name} className="relative rounded-md border border-[var(--border-subtle)] overflow-hidden">
                  <a href={paddockApi.carPhotoUrl(car.id, p.name)} target="_blank" rel="noreferrer" title={p.name}>
                    {/\.(jpe?g|png|webp)$/i.test(p.name) ? (
                      <img src={paddockApi.carPhotoUrl(car.id, p.name)} alt={p.name} className="h-20 w-auto object-cover" />
                    ) : (
                      <span className="block px-3 py-6 text-sm font-mono">{p.name}</span>
                    )}
                  </a>
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() =>
                      void run('aero', async () => onReplace(await paddockApi.removeCarPhoto(car.id, p.name)))
                    }
                    className="absolute top-1 right-1 rounded bg-slate-900/80 px-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {aeroNotice && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {aeroNotice}
            </div>
          )}

          {aeroDraft && (
            <div className="rounded-lg border border-sky-300 bg-sky-50/70 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-base">
                  Photo aero review{aeroDraft.detectedVehicle ? ` — ${aeroDraft.detectedVehicle}` : ''}
                </div>
                <span className="font-mono text-sm font-semibold">
                  Est.{' '}
                  {(
                    aeroDraft.baseCda +
                    AERO_FEATURE_OPTIONS.filter((f) => aeroDraft.featureIds.includes(f.id)).reduce(
                      (acc, f) => acc + f.delta_cda_m2,
                      0
                    )
                  ).toFixed(3)}{' '}
                  m²
                </span>
              </div>
              {aeroDraft.reasoning && <p className="text-sm text-[var(--text-secondary)]">{aeroDraft.reasoning}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {AERO_FEATURE_OPTIONS.map((f) => {
                  const checked = aeroDraft.featureIds.includes(f.id);
                  return (
                    <label key={f.id} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-sky-600"
                        checked={checked}
                        onChange={() =>
                          setAeroDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  featureIds: checked
                                    ? prev.featureIds.filter((id) => id !== f.id)
                                    : [...prev.featureIds, f.id],
                                }
                              : null
                          )
                        }
                      />
                      <span>
                        {f.label} <span className={mutedCls}>(+{f.delta_cda_m2.toFixed(3)})</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Btn
                  small
                  kind="primary"
                  onClick={() => {
                    const total = Number(
                      Math.max(
                        0.48,
                        Math.min(
                          1.65,
                          aeroDraft.baseCda +
                            AERO_FEATURE_OPTIONS.filter((f) => aeroDraft.featureIds.includes(f.id)).reduce(
                              (acc, f) => acc + f.delta_cda_m2,
                              0
                            )
                        )
                      ).toFixed(3)
                    );
                    const count = aeroDraft.featureIds.length;
                    void onPatch({
                      aero: {
                        trim: 'photo',
                        cda_m2: total,
                        base_shell_cda_m2: aeroDraft.baseCda,
                        feature_ids: aeroDraft.featureIds,
                        detected_vehicle: aeroDraft.detectedVehicle,
                        label: `Photo Aero (${count} ${count === 1 ? 'feature' : 'features'})`,
                      },
                    });
                    setAeroDraft(null);
                  }}
                >
                  Apply aero
                </Btn>
                <Btn small kind="ghost" onClick={() => setAeroDraft(null)}>Cancel</Btn>
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* 3. Optional Dyno Sheet capture on trackside */}
      <Section
        n={3}
        title="Dyno sheet (optional today)"
        done={Boolean(car.photos?.length || best)}
        right={
          <div className="flex flex-wrap gap-2">
            <Btn small disabled={busy === 'photo'} onClick={() => photoRef.current?.click()}>
              {busy === 'photo' ? 'Scanning…' : 'Add sheet photo…'}
            </Btn>
            {(car.photos?.length || 0) > 0 && (
              <Btn small disabled={busy === 'photo'} onClick={() => void run('photo', () => handleScanDynoSheet(car.id))}>
                Scan sheet
              </Btn>
            )}
            <Btn small kind="ghost" onClick={() => onSwitchMode('review')}>Enter pulls / Review →</Btn>
          </div>
        }
      >
        {errFor('photo')}
        {dynoScanMsg && (
          <div
            className={`mb-2 rounded-lg border px-3 py-2 text-sm ${
              dynoScanMsg.tone === 'ok'
                ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            {dynoScanMsg.text}
          </div>
        )}
        {car.photos?.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {car.photos.map((p) => (
              <a
                key={p.name}
                href={paddockApi.photoUrl(car.id, p.name)}
                target="_blank"
                rel="noreferrer"
                className="block rounded-md border border-[var(--border-subtle)] overflow-hidden"
                title={p.name}
              >
                {/\.(jpe?g|png|webp)$/i.test(p.name) ? (
                  <img src={paddockApi.photoUrl(car.id, p.name)} alt={p.name} className="h-20 w-auto object-cover" />
                ) : (
                  <span className="block px-3 py-6 text-sm font-mono">{p.name}</span>
                )}
              </a>
            ))}
          </div>
        ) : (
          <p className={mutedCls}>
            No dyno sheet yet — driver can email a photo later (subject: <strong>Car {car.car_number || '36'}</strong>).
          </p>
        )}
      </Section>
      </>
      )}

      {/* Review & Email Mode: Dyno sheet, Track weather, Compare & Review, Results email */}
      {mode === 'review' && (
      <>
      <Section
        n={1}
        title="Dyno sheet"
        done={Boolean(best && car.dyno?.correction)}
        right={
          <div className="flex flex-wrap gap-2">
            <Btn small disabled={busy === 'photo'} onClick={() => photoRef.current?.click()}>
              {busy === 'photo' ? 'Scanning…' : 'Add sheet photo…'}
            </Btn>
            {(car.photos?.length || 0) > 0 && (
              <Btn small kind="primary" disabled={busy === 'photo'} onClick={() => void run('photo', () => handleScanDynoSheet(car.id))}>
                Scan sheet
              </Btn>
            )}
          </div>
        }
      >
        {errFor('photo')}
        {dynoScanMsg && (
          <div
            className={`mb-3 rounded-lg border px-3 py-2 text-sm ${
              dynoScanMsg.tone === 'ok'
                ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            {dynoScanMsg.text}
          </div>
        )}
        {car.photos?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {car.photos.map((p) => (
              <a
                key={p.name}
                href={paddockApi.photoUrl(car.id, p.name)}
                target="_blank"
                rel="noreferrer"
                className="block rounded-md border border-[var(--border-subtle)] overflow-hidden"
                title={p.name}
              >
                {/\.(jpe?g|png|webp)$/i.test(p.name) ? (
                  <img src={paddockApi.photoUrl(car.id, p.name)} alt={p.name} className="h-24 w-auto object-cover" />
                ) : (
                  <span className="block px-3 py-8 text-sm font-mono">{p.name}</span>
                )}
              </a>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 items-end">
          <div>
            <label className={labelCls} htmlFor="dy-corr">Correction</label>
            <select
              id="dy-corr"
              value={car.dyno?.correction || ''}
              onChange={(e) => setDyno({ correction: (e.target.value || undefined) as PaddockCar['dyno']['correction'] })}
              className={`${selectCls} ${car.dyno?.correction ? '' : 'border-amber-500!'}`}
            >
              <option value="">Pick SAE / STD…</option>
              {DYNO_CORRECTION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="dy-cf">Correction factor</label>
            <NumField id="dy-cf" value={car.dyno?.cf} onCommit={(v) => setDyno({ cf: v })} placeholder="e.g. 1.02" />
          </div>
          <div>
            <label className={labelCls} htmlFor="dy-gear">Gear</label>
            <TextField id="dy-gear" value={car.dyno?.gear} onCommit={(v) => setDyno({ gear: v })} placeholder="e.g. 4th" />
          </div>
          <div>
            <label className={labelCls} htmlFor="dy-make">Dyno</label>
            <TextField
              id="dy-make"
              value={car.dyno?.make || event?.dyno_make}
              onCommit={(v) => setDyno({ make: v })}
              placeholder="Dynojet"
            />
          </div>
        </div>
        <div className="mt-4">
          <div className="grid grid-cols-[3rem_1fr_1fr] sm:grid-cols-[4rem_10rem_10rem_1fr] gap-2 items-center">
            <span className={labelCls}>Pull</span>
            <span className={labelCls}>Peak WHP</span>
            <span className={labelCls}>Peak WTQ</span>
            <span className={`${labelCls} hidden sm:block`}>Note</span>
            {[0, 1, 2, 3].map((i) => {
              const p = car.dyno?.pulls?.[i] || {};
              const isBest = best && p === best;
              return (
                <React.Fragment key={i}>
                  <span className="font-mono text-base">
                    {i + 1}
                    {isBest ? ' ★' : ''}
                  </span>
                  <NumField id={`pull-whp-${i}`} value={p.whp} onCommit={(v) => setPull(i, { whp: v })} />
                  <NumField id={`pull-wtq-${i}`} value={p.wtq} onCommit={(v) => setPull(i, { wtq: v })} />
                  <div className="hidden sm:block">
                    <TextField id={`pull-note-${i}`} value={p.note} onCommit={(v) => setPull(i, { note: v })} />
                  </div>
                </React.Fragment>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg items-end">
            <div>
              <label className={labelCls} htmlFor="dy-6pt">6-point avg WHP</label>
              <NumField id="dy-6pt" value={car.dyno?.six_pt_whp} onCommit={(v) => setDyno({ six_pt_whp: v })} placeholder="Optional" />
            </div>
            <div>
              <label className={labelCls} htmlFor="dy-date">Dyno sheet date</label>
              <input
                id="dy-date"
                type="date"
                value={car.dyno?.sheet_date || ''}
                onChange={(e) => setDyno({ sheet_date: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
          <p className={`${mutedCls} mt-2`}>★ = best pull, used for the comparison.</p>
        </div>
      </Section>

      {/* 5. Track weather */}
      <Section
        n={2}
        title="Track weather (at session time)"
        done={Boolean(car.track_weather?.ambient_temp_f && car.track_weather?.baro_inhg)}
        right={
          <Btn
            small
            disabled={!car.selected_files.length || busy === 'weather'}
            onClick={() =>
              void run('weather', async () => {
                const w = await autoWeatherForCar(car);
                await onPatch({ track_weather: w.weather });
              })
            }
          >
            {busy === 'weather' ? 'Fetching…' : 'Auto from logger GPS + time'}
          </Btn>
        }
      >
        {errFor('weather')}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 items-end">
          <div>
            <label className={labelCls} htmlFor="w-t">Temp</label>
            <NumField id="w-t" value={car.track_weather?.ambient_temp_f} onCommit={(v) => setWeather({ ambient_temp_f: v })} suffix="°F" />
          </div>
          <div>
            <label className={labelCls} htmlFor="w-b">Baro</label>
            <NumField id="w-b" value={car.track_weather?.baro_inhg} onCommit={(v) => setWeather({ baro_inhg: v })} suffix="inHg" />
          </div>
          <div>
            <label className={labelCls} htmlFor="w-h">Humidity</label>
            <NumField id="w-h" value={car.track_weather?.humidity_pct} onCommit={(v) => setWeather({ humidity_pct: v })} suffix="%" />
          </div>
          <div>
            <label className={labelCls} htmlFor="w-w">Wind</label>
            <NumField id="w-w" value={car.track_weather?.wind_speed_mph} onCommit={(v) => setWeather({ wind_speed_mph: v })} suffix="mph" />
          </div>
        </div>
        <p className={`${mutedCls} mt-2`}>
          {car.track_weather?.source_label || 'Leave blank to auto-fill on solve.'} This is the weather on track, not
          in the dyno bay.
        </p>
      </Section>

      {/* 6. Compare & review */}
      <Section
        n={3}
        title={`Compare (${car.dyno?.correction ? corrLabel : 'SAE/STD not set'})`}
        done={car.review?.status === 'ok' || car.review?.status === 'ok_with_note'}
        right={
          <Btn kind="primary" disabled={blockers.length > 0 || busy === 'solve'} onClick={handleSolve}>
            {busy === 'solve' ? 'Solving…' : car.result ? 'Re-solve' : 'Solve LapDyno'}
          </Btn>
        }
      >
        {errFor('solve') ||
          (car.last_solve_error && (
            <div role="alert" className="mb-3 rounded-lg border border-red-400 bg-red-50 px-4 py-3 text-base text-red-800">
              Last solve failed: {car.last_solve_error}
            </div>
          ))}
        {blockers.length > 0 && <p className="text-base text-amber-800 mb-3">Before solving: {blockers.join(' · ')}</p>}
        {car.result && (
          <div className={resultStale ? 'opacity-45 pointer-events-none select-none' : ''}>
            {resultStale && <p className="text-base font-semibold mb-2">Old result (out of date until you solve again):</p>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-recessed)] p-3">
                <div className={mutedCls}>Dyno best pull</div>
                <div className="text-3xl font-black font-mono">{best ? Number(best.whp).toFixed(1) : '—'}</div>
                <div className={mutedCls}>WHP {best?.wtq ? `· ${Number(best.wtq).toFixed(1)} lb-ft` : ''}</div>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-recessed)] p-3">
                <div className={mutedCls}>LapDyno peak</div>
                <div className="text-3xl font-black font-mono">{car.result.peak_whp.toFixed(1)}</div>
                <div className={mutedCls}>
                  WHP @ {car.result.peak_rpm} RPM{car.result.peak_wtq ? ` · ${car.result.peak_wtq.toFixed(1)} lb-ft` : ''}
                </div>
              </div>
              <div
                className={`rounded-lg border p-3 ${
                  !car.comparison
                    ? 'border-[var(--border-subtle)] bg-[var(--bg-recessed)]'
                    : car.comparison.flagged
                      ? 'border-red-400 bg-red-50'
                      : 'border-emerald-400 bg-emerald-50'
                }`}
              >
                <div className={mutedCls}>Difference</div>
                <div className="text-3xl font-black font-mono">
                  {car.comparison ? `${car.comparison.delta_pct >= 0 ? '+' : ''}${car.comparison.delta_pct.toFixed(1)}%` : '—'}
                </div>
                <div className={mutedCls}>
                  {car.comparison
                    ? `${car.comparison.delta_whp >= 0 ? '+' : ''}${car.comparison.delta_whp.toFixed(1)} WHP${
                        car.comparison.flagged ? ' · FLAGGED' : ''
                      }`
                    : 'Enter dyno pulls'}
                </div>
              </div>
            </div>
            <div className={`${mutedCls} mt-2`}>
              {car.result.platform} · {car.result.flying_laps}/{car.result.laps} laps · {car.result.wot_seconds}s full
              throttle · 6-point avg {car.result.six_pt_whp.toFixed(1)} WHP · {getCorrectionModeMeta(car.result.correction).shortLabel} ·{' '}
              {car.result.session_time || 'session time unknown'}
              {car.sheet_pdf && (
                <>
                  {' · '}
                  <a className="underline text-sky-700" href={paddockApi.sheetUrl(car.id)} target="_blank" rel="noreferrer">
                    LapDyno sheet (PDF)
                  </a>
                </>
              )}
            </div>
            {car.result.warnings.length > 0 && (
              <ul className="mt-2 space-y-1">
                {car.result.warnings.map((w) => (
                  <li key={w} className="text-base text-amber-800">⚠ {w}</li>
                ))}
              </ul>
            )}

            <div className="mt-4 rounded-lg border border-[var(--border-subtle)] p-3">
              <div className="font-bold text-base mb-2">Review before sending</div>
              <ul className="space-y-1">
                {checks.map((c) => (
                  <li key={c.label} className={`text-base ${c.ok ? 'text-emerald-800' : 'text-red-800'}`}>
                    {c.ok ? '✓' : '✗'} {c.label}
                  </li>
                ))}
              </ul>
              <label className={`${labelCls} mt-3`} htmlFor="rv-notes">Review notes (shown in the email if "OK with note")</label>
              <textarea
                id="rv-notes"
                defaultValue={car.review?.notes}
                key={`${car.id}-notes`}
                onBlur={(e) => void onPatch({ review: { ...getLatest().review, notes: e.target.value } })}
                rows={2}
                className={inputCls}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <Btn kind="success" disabled={!allChecksOk} onClick={() => setReview('ok')} title={allChecksOk ? '' : 'All checks must pass. Use "OK with note" after reviewing with Tony.'}>
                  Reviewed OK
                </Btn>
                <Btn onClick={() => setReview('ok_with_note')} disabled={!car.review?.notes?.trim()} title="Send with an explanation (add review notes first)">
                  OK with note
                </Btn>
                <Btn onClick={() => setReview('needs_tony')}>Needs 2nd review</Btn>
                <Btn kind="danger" onClick={() => setReview('hold')}>Hold (don't send)</Btn>
                <Badge tone={car.review?.status === 'ok' || car.review?.status === 'ok_with_note' ? 'emerald' : car.review?.status === 'pending' ? 'slate' : 'red'}>
                  {{ pending: 'Not reviewed', ok: 'Reviewed OK', ok_with_note: 'OK with note', needs_tony: 'Needs 2nd review', hold: 'On hold' }[car.review?.status || 'pending']}
                </Badge>
              </div>
            </div>
          </div>
        )}
      </Section>

      {/* 7. Results email */}
      <Section n={4} title="Results email" done={car.email_status !== 'none'}>
        {errFor('outbox')}
        {!(car.review?.status === 'ok' || car.review?.status === 'ok_with_note') ? (
          <p className="text-base text-[var(--text-secondary)]">Available after the comparison is reviewed. Nothing is sent on the day.</p>
        ) : (
          <div className="space-y-3">
            <div>
              <label className={labelCls} htmlFor="em-subj">Subject</label>
              <input
                id="em-subj"
                value={emailForEdit.subject}
                onChange={(e) => setEmailDraft({ ...emailForEdit, subject: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="em-body">Email text (**word** shows as bold)</label>
              <textarea
                id="em-body"
                rows={14}
                value={emailForEdit.body_md}
                onChange={(e) => setEmailDraft({ ...emailForEdit, body_md: e.target.value })}
                className={`${inputCls} font-mono text-sm`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Btn
                kind="primary"
                disabled={!car.email || !car.sheet_pdf || busy === 'outbox'}
                onClick={() =>
                  void run('outbox', async () => {
                    await onPatch({ email_draft: emailForEdit });
                    await paddockApi.writeOutbox(car.id, emailForEdit.subject, emailForEdit.body_md);
                    onReplace({ ...car, email_draft: emailForEdit, email_status: 'ready' });
                  })
                }
              >
                {car.email_status === 'none' ? 'Put in outbox' : 'Update outbox'}
              </Btn>
              <Btn small kind="ghost" onClick={() => setEmailDraft(defaultEmail(car, event))}>Reset text</Btn>
              {car.email_status !== 'none' && (
                <select
                  value={car.email_status}
                  onChange={(e) => void onPatch({ email_status: e.target.value as PaddockCar['email_status'] })}
                  className="impound-input px-2 py-1 text-base"
                  aria-label="Email status"
                >
                  <option value="ready">In outbox</option>
                  <option value="drafted">Draft in Gmail</option>
                  <option value="sent">Sent</option>
                </select>
              )}
              {!car.email && <span className="text-base text-red-800">Add an email address in step 1.</span>}
              {!car.sheet_pdf && <span className="text-base text-red-800">Solve first to make the PDF sheet.</span>}
            </div>
            <p className={mutedCls}>
              Outbox emails become Gmail drafts when you ask Antigravity: <em>"Create Gmail drafts from the LapDyno
              outbox."</em> You review and press send in Gmail.
            </p>
          </div>
        )}
      </Section>
      </>
      )}

      <Section n={mode === 'trackside' ? 4 : 5} title="Notes">
        <textarea
          key={`${car.id}-carnotes`}
          defaultValue={car.notes}
          onBlur={(e) => void onPatch({ notes: e.target.value })}
          rows={2}
          placeholder="Anything worth remembering: tune, issues, weather, driver comments…"
          className={inputCls}
        />
      </Section>
    </div>
  );
};
