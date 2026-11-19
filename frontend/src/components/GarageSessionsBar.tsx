import React, { useState } from 'react';
import {
  AlertTriangle,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  History,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getCorrectionModeMeta, getCorrectionScale } from '../exportDynoCsv';
import {
  formatPullDurationPlain,
  getAccuracyTier,
  type ModShiftNotice,
  type SavedCarProfile,
  type StoredGarageSession,
} from '../localGarageStore';
import type { CorrectionDisplayMode } from '../types';

export type GarageResultViewMode = 'combined' | 'single';

interface GarageSessionsBarProps {
  car: SavedCarProfile;
  carSessions: StoredGarageSession[];
  activeSessionId: string | null;
  viewMode: GarageResultViewMode;
  correctionMode: CorrectionDisplayMode;
  modShiftNotice: ModShiftNotice | null;
  onChangeViewMode: (mode: GarageResultViewMode) => void;
  onSelectActiveSetup: (setupId: string) => void;
  onSelectSingleSession: (sessionId: string) => void;
  onToggleIncludeSession: (sessionId: string, included: boolean) => void;
  onDeleteSession: (sessionId: string) => void;
  onCreateNewSetup: (fromSessionId?: string) => void;
  onResolveModShift: (action: 'new_setup' | 'include_same' | 'exclude' | 'keep_split' | 'merge_split') => void;
}

export const GarageSessionsBar: React.FC<GarageSessionsBarProps> = ({
  car,
  carSessions,
  activeSessionId,
  viewMode,
  correctionMode,
  modShiftNotice,
  onChangeViewMode,
  onSelectActiveSetup,
  onSelectSingleSession,
  onToggleIncludeSession,
  onDeleteSession,
  onCreateNewSetup,
  onResolveModShift,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const setupSessions = carSessions
    .filter((s) => s.setupId === car.activeSetupId)
    .sort((a, b) => {
      const ta = a.sessionTimestampMs ?? a.uploadedAtMs;
      const tb = b.sessionTimestampMs ?? b.uploadedAtMs;
      return tb - ta;
    });
  const includedSessions = setupSessions.filter((s) => s.included);
  const acc = getAccuracyTier(Math.max(1, includedSessions.length));
  const modeMeta = getCorrectionModeMeta(correctionMode);

  return (
    <div id="garage-sessions-bar" className="space-y-2.5">
      {/* Smart Mod / Tune Jump Prompt (only shown when >6% power shift or mid-batch split occurred) */}
      {modShiftNotice && (
        <div
          id="mod-shift-prompt-banner"
          className="impound-panel border-amber-500/50 bg-amber-950/25 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-100 leading-relaxed">
              {modShiftNotice.kind === 'batch_auto_split' ? (
                modShiftNotice.undatedSplit ? (
                  <>
                    <strong>Two distinct power levels spotted in your batch</strong> (
                    <span className="font-mono font-bold">
                      ~{modShiftNotice.setup1Whp?.toFixed(0)} WHP
                    </span>{' '}
                    across {modShiftNotice.setup1Count} file
                    {modShiftNotice.setup1Count === 1 ? '' : 's'} vs.{' '}
                    <span className="font-mono font-bold">
                      ~{modShiftNotice.setup2Whp?.toFixed(0)} WHP
                    </span>{' '}
                    across {modShiftNotice.setup2Count} file
                    {modShiftNotice.setup2Count === 1 ? '' : 's'}). We split them into{' '}
                    <strong>2 Setups</strong> so they don&apos;t average together.
                  </>
                ) : (
                  <>
                    <strong>
                      Spotted a {modShiftNotice.deltaWhp >= 0 ? '+' : ''}
                      {modShiftNotice.deltaWhp.toFixed(0)} WHP (
                      {modShiftNotice.deltaPct >= 0 ? '+' : ''}
                      {modShiftNotice.deltaPct.toFixed(0)}%) shift
                    </strong>
                    {modShiftNotice.splitDateLabel
                      ? ` starting ${modShiftNotice.splitDateLabel}`
                      : ''}{' '}
                    &mdash; we split your batch into{' '}
                    <strong>Setup 1 ({modShiftNotice.setup1Count})</strong> and{' '}
                    <strong>Setup 2 ({modShiftNotice.setup2Count})</strong> so old runs don&apos;t
                    water down your current numbers.
                  </>
                )
              ) : modShiftNotice.deltaWhp >= 0 ? (
                <>
                  This session is{' '}
                  <strong className="font-mono text-emerald-300">
                    +{modShiftNotice.deltaWhp.toFixed(1)} WHP (+
                    {modShiftNotice.deltaPct.toFixed(1)}%)
                  </strong>{' '}
                  higher than your saved <strong>{car.displayName}</strong> average. Did you add
                  mods or a tune?
                </>
              ) : (
                <>
                  This session is{' '}
                  <strong className="font-mono text-rose-300">
                    {modShiftNotice.deltaWhp.toFixed(1)} WHP ({modShiftNotice.deltaPct.toFixed(1)}
                    %)
                  </strong>{' '}
                  lower than your saved <strong>{car.displayName}</strong> average (hot day,
                  passenger, or detune?).
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {modShiftNotice.kind === 'batch_auto_split' ? (
              <>
                <button
                  type="button"
                  onClick={() => onResolveModShift('keep_split')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 cursor-pointer"
                >
                  Keep Split
                </button>
                <button
                  type="button"
                  onClick={() => onResolveModShift('merge_split')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-slate-200 border border-slate-600 cursor-pointer"
                >
                  Combine All Anyway
                </button>
              </>
            ) : modShiftNotice.deltaWhp >= 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => onResolveModShift('new_setup')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 cursor-pointer"
                >
                  Save as New Setup / Tune
                </button>
                <button
                  type="button"
                  onClick={() => onResolveModShift('include_same')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-slate-200 border border-slate-600 cursor-pointer"
                >
                  Same Setup (Include)
                </button>
                <button
                  type="button"
                  onClick={() => onResolveModShift('exclude')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-slate-300 border border-slate-700 cursor-pointer"
                >
                  Keep Excluded
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onResolveModShift('exclude')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 cursor-pointer"
                >
                  Keep Excluded (Hot / Traffic Day)
                </button>
                <button
                  type="button"
                  onClick={() => onResolveModShift('include_same')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-slate-200 border border-slate-600 cursor-pointer"
                >
                  Same Setup (Include)
                </button>
                <button
                  type="button"
                  onClick={() => onResolveModShift('new_setup')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#131C2A] hover:bg-[#1B273A] text-slate-300 border border-slate-700 cursor-pointer"
                >
                  Save as New Setup
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Main Car + Accuracy + Combined vs. This Session Strip */}
      <div className="impound-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#0E1420] border-[#223044]">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F8FAFC]">
            <Car className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{car.displayName}</span>
          </div>

          {car.setups.length > 1 && (
            <select
              aria-label="Select Car Setup"
              value={car.activeSetupId}
              onChange={(e) => onSelectActiveSetup(e.target.value)}
              className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#141D2B] border border-amber-500/40 text-amber-200 cursor-pointer"
            >
              {car.setups.map((st) => {
                const cnt = carSessions.filter((s) => s.setupId === st.id && s.included).length;
                return (
                  <option key={st.id} value={st.id}>
                    {st.name} ({cnt})
                  </option>
                );
              })}
            </select>
          )}

          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${acc.toneClass}`}
          >
            {acc.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {includedSessions.length >= 2 && (
            <div
              role="group"
              aria-label="Combined vs Single Session View"
              className="inline-flex items-center rounded-lg bg-[#090D14] p-0.5 border border-[#263348]"
            >
              <button
                type="button"
                onClick={() => onChangeViewMode('combined')}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === 'combined'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Combined ({includedSessions.length} sessions)
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('single')}
                className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === 'single'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                This session
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#141D2B] hover:bg-[#1B273A] border border-[#2C3B52] text-slate-200 cursor-pointer transition-colors"
          >
            <History className="w-3.5 h-3.5 text-sky-400" />
            Past Sessions ({setupSessions.length})
            {drawerOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Past Sessions Drawer */}
      {drawerOpen && (
        <div className="impound-panel p-4 bg-[#0B0F17] border-[#1F2C40] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1A2434]">
            <div className="text-xs text-[#94A3B8]">
              Check or uncheck sessions to include in your{' '}
              <strong className="text-slate-200">Combined</strong> dyno numbers, or click a session
              to inspect it individually.
            </div>
            <button
              type="button"
              onClick={() => onCreateNewSetup(activeSessionId || undefined)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Setup / Tune
            </button>
          </div>

          <div className="divide-y divide-[#182232]">
            {setupSessions.map((sess) => {
              const scale = getCorrectionScale(sess.analysisSnapshot.compliance, correctionMode);
              const dispWhp = sess.peakWhpSae * scale;
              const dispWtq = sess.peakWtqSae * scale;
              const isSelectedSingle = viewMode === 'single' && activeSessionId === sess.id;

              return (
                <div
                  key={sess.id}
                  className={`py-2.5 px-2 rounded-lg flex flex-wrap items-center justify-between gap-3 ${
                    isSelectedSingle ? 'bg-sky-500/10 border border-sky-500/30' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={sess.included}
                      title={
                        sess.included
                          ? 'Included in Combined average (click to exclude)'
                          : 'Excluded from Combined average (click to include)'
                      }
                      onClick={() => onToggleIncludeSession(sess.id, !sess.included)}
                      className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 cursor-pointer ${
                        sess.included
                          ? 'bg-emerald-500 border-emerald-400 text-[#05120C]'
                          : 'bg-[#0E1420] border-[#334155] text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectSingleSession(sess.id)}
                          className="text-xs sm:text-sm font-semibold text-[#F1F5F9] hover:text-sky-300 truncate cursor-pointer text-left"
                        >
                          {sess.trackName}
                        </button>
                        <span className="text-xs font-mono text-[#94A3B8]">
                          {sess.sessionDateIso || 'No date'}
                        </span>
                        {sess.dateWasEstimated && (
                          <span
                            title="File had no date; used typical daytime weather for this track"
                            className="inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            Est. weather
                          </span>
                        )}
                        {!sess.included && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                            Excluded
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#64748B] truncate mt-0.5">
                        {sess.filename} &bull; {sess.ambientTempF.toFixed(0)}&deg;F &bull;{' '}
                        {formatPullDurationPlain(
                          sess.wotSamplesCount,
                          sess.analysisSnapshot.sample_rate_hz
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono text-xs sm:text-sm">
                      <strong className="text-amber-300">{dispWhp.toFixed(1)} WHP</strong>
                      {!sess.gpsOnlyMode && dispWtq > 0 && (
                        <>
                          {' '}
                          <span className="text-[#64748B]">/</span>{' '}
                          <strong className="text-sky-300">{dispWtq.toFixed(1)} lb-ft</strong>
                        </>
                      )}{' '}
                      <span className="text-[11px] text-[#64748B]">({modeMeta.shortLabel})</span>
                    </div>

                    <button
                      type="button"
                      title="Delete session"
                      onClick={() => onDeleteSession(sess.id)}
                      className="p-1 rounded text-[#64748B] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
