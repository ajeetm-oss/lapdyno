import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FolderInput,
  History,
  Pencil,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getCorrectionModeMeta, getCorrectionScale } from '../exportDynoCsv';
import {
  downloadStoredSessionRawFile,
  formatPullDurationPlain,
  getAccuracyTier,
  type ModShiftNotice,
  type SavedCarProfile,
  type StoredGarageSession,
} from '../localGarageStore';
import { useAppPreferences } from '../preferencesContext';
import type { CorrectionDisplayMode } from '../types';
import { convertTorque, formatTempFromF, torqueUnitLabel } from '../unitSystem';

export type GarageResultViewMode = 'combined' | 'single';

export interface CreateGarageSetupOptions {
  id?: string;
  name: string;
  moveSessionIds: string[];
}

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
  onAddTelemetryFiles: (files: File[], targetSetupId?: string) => void;
  onCreateNewSetup: (opts: CreateGarageSetupOptions) => Promise<string | null>;
  onRenameSetup: (setupId: string, nextName: string) => void;
  onMoveSessionToSetup: (sessionId: string, targetSetupId: string) => void;
  onDeleteSetup: (setupId: string) => void;
  onResolveModShift: (
    action: 'new_setup' | 'include_same' | 'exclude' | 'keep_split' | 'merge_split'
  ) => void;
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
  onAddTelemetryFiles,
  onCreateNewSetup,
  onRenameSetup,
  onMoveSessionToSetup,
  onDeleteSetup,
  onResolveModShift,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showNewSetupCreator, setShowNewSetupCreator] = useState(false);
  const [newSetupName, setNewSetupName] = useState('');
  const [showMoveSessionPicker, setShowMoveSessionPicker] = useState(false);
  const [selectedMoveIds, setSelectedMoveIds] = useState<string[]>([]);

  const [renamingSetupId, setRenamingSetupId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const addFilesInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadSetupIdRef = useRef<string | null>(null);

  const activeSetupObj =
    car.setups.find((st) => st.id === car.activeSetupId) || car.setups[0] || null;
  const activeSetupName = activeSetupObj?.name || 'Setup 1';

  const setupSessions = carSessions
    .filter((s) => s.setupId === car.activeSetupId)
    .sort((a, b) => {
      const ta = a.sessionTimestampMs ?? a.uploadedAtMs;
      const tb = b.sessionTimestampMs ?? b.uploadedAtMs;
      return tb - ta;
    });
  const includedSessions = setupSessions.filter((s) => s.included);
  const isEmptySetup = setupSessions.length === 0;
  const acc = getAccuracyTier(Math.max(1, includedSessions.length));
  const modeMeta = getCorrectionModeMeta(correctionMode);

  const openNewSetupPanel = () => {
    const defaultLabel = `Setup ${car.setups.length + 1}`;
    setNewSetupName(defaultLabel);
    if (viewMode === 'single' && activeSessionId && setupSessions.some((s) => s.id === activeSessionId)) {
      setSelectedMoveIds([activeSessionId]);
      setShowMoveSessionPicker(true);
    } else {
      setSelectedMoveIds([]);
      setShowMoveSessionPicker(false);
    }
    setShowNewSetupCreator(true);
  };

  const triggerFilePickerForSetup = (targetSetupId: string) => {
    pendingUploadSetupIdRef.current = targetSetupId;
    addFilesInputRef.current?.click();
  };

  const handleCreateAndUpload = () => {
    const cleanName = newSetupName.trim() || `Setup ${car.setups.length + 1}`;
    const preGenId = `setup_${Date.now()}`;
    // Trigger file picker synchronously inside the user gesture before awaiting IndexedDB
    triggerFilePickerForSetup(preGenId);
    setShowNewSetupCreator(false);
    void onCreateNewSetup({
      id: preGenId,
      name: cleanName,
      moveSessionIds: [],
    });
  };

  const handleCreateWithMovedOrEmpty = async () => {
    const cleanName = newSetupName.trim() || `Setup ${car.setups.length + 1}`;
    await onCreateNewSetup({
      name: cleanName,
      moveSessionIds: selectedMoveIds,
    });
    setShowNewSetupCreator(false);
    setSelectedMoveIds([]);
  };

  const toggleMoveCandidate = (sessionId: string) => {
    setSelectedMoveIds((prev) =>
      prev.includes(sessionId) ? prev.filter((id) => id !== sessionId) : [...prev, sessionId]
    );
  };

  const startRenameActiveSetup = () => {
    if (!activeSetupObj) return;
    setRenamingSetupId(activeSetupObj.id);
    setRenameDraft(activeSetupObj.name);
  };

  const commitRenameSetup = () => {
    if (renamingSetupId && renameDraft.trim().length > 0) {
      onRenameSetup(renamingSetupId, renameDraft.trim());
    }
    setRenamingSetupId(null);
    setRenameDraft('');
  };

  const { unitSystem } = useAppPreferences();
  const otherSetups = car.setups.filter((st) => st.id !== car.activeSetupId);
  const quarantinedCount = setupSessions.filter((s) => s.integrityFlagged && !s.included).length;

  return (
    <div id="garage-sessions-bar" className="space-y-2">
      <input
        ref={addFilesInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : [];
          const targetSetup = pendingUploadSetupIdRef.current || car.activeSetupId;
          pendingUploadSetupIdRef.current = null;
          if (list.length > 0) {
            onAddTelemetryFiles(list, targetSetup);
          }
          e.target.value = '';
        }}
      />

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

      {/* Compact Car Setup + View Mode + Past Sessions Strip (Deduplicated: single upload CTA lives in TopControlBar) */}
      <div className="impound-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 bg-[#0E1420] border-[#223044]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#F8FAFC]">
            <Car className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Active Setup:</span>
          </div>

          {renamingSetupId === activeSetupObj?.id ? (
            <div className="inline-flex items-center gap-1.5">
              <input
                type="text"
                aria-label="Setup or Tune Name"
                value={renameDraft}
                autoFocus
                onChange={(e) => setRenameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitRenameSetup();
                  } else if (e.key === 'Escape') {
                    setRenamingSetupId(null);
                    setRenameDraft('');
                  }
                }}
                className="impound-input px-2.5 py-1 text-xs font-semibold w-40"
              />
              <button
                type="button"
                onClick={commitRenameSetup}
                className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[#05120C] text-xs font-bold cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenamingSetupId(null);
                  setRenameDraft('');
                }}
                className="icon-action-btn p-1.5 rounded text-slate-400 hover:text-white cursor-pointer"
                aria-label="Cancel rename"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <select
                aria-label="Select Car Setup"
                value={car.activeSetupId}
                onChange={(e) => {
                  if (e.target.value === '__create_new__') {
                    openNewSetupPanel();
                    return;
                  }
                  onSelectActiveSetup(e.target.value);
                }}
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
                <option value="__create_new__">+ New Setup / Tune…</option>
              </select>

              <button
                type="button"
                onClick={startRenameActiveSetup}
                title={`Rename "${activeSetupName}"`}
                aria-label={`Rename ${activeSetupName}`}
                className="icon-action-btn p-1.5 rounded text-[#8E9EB3] hover:text-amber-300 hover:bg-[#162032] cursor-pointer transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>

              {isEmptySetup && car.setups.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteSetup(car.activeSetupId)}
                  title={`Delete empty setup "${activeSetupName}"`}
                  aria-label={`Delete empty setup ${activeSetupName}`}
                  className="icon-action-btn p-1.5 rounded text-[#8E9EB3] hover:text-rose-400 hover:bg-rose-950/30 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {isEmptySetup ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-amber-500/15 border-amber-500/40 text-amber-300">
              Empty Setup &mdash; Click + Add Logs above
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${acc.toneClass}`}
            >
              {acc.label}
            </span>
          )}

          {quarantinedCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-500/15 border border-red-500/45 text-red-200">
              <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
              {quarantinedCount} Flagged Excluded
            </span>
          )}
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
                aria-pressed={viewMode === 'combined'}
                onClick={() => onChangeViewMode('combined')}
                className={`touch-inline px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  viewMode === 'combined'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Combined ({includedSessions.length})
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'single'}
                onClick={() => onChangeViewMode('single')}
                className={`touch-inline px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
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
            id="garage-past-sessions-btn"
            type="button"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#141D2B] hover:bg-[#1B273A] border border-[#2C3B52] text-slate-200 cursor-pointer transition-colors"
          >
            <History className="w-3.5 h-3.5 text-sky-400" />
            <span>Sessions ({setupSessions.length})</span>
            {drawerOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Inline New Setup / Tune Creator Card */}
      {showNewSetupCreator && (
        <div
          id="new-setup-creator-panel"
          className="impound-panel p-4 sm:p-5 bg-[#0C121E] border-amber-500/50 space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#F8FAFC]">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span>New Setup / Tune for {car.displayName}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#94A3B8]">
                Track power changes from a new tune, engine build, exhaust, or restrictor separately
                from <strong className="text-slate-200">{activeSetupName}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewSetupCreator(false)}
              aria-label="Close new setup panel"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#182234] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6 space-y-1">
              <label
                htmlFor="new-setup-name-input"
                className="block text-xs font-semibold text-slate-300"
              >
                Setup / Tune Name
              </label>
              <input
                id="new-setup-name-input"
                type="text"
                value={newSetupName}
                autoFocus
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setNewSetupName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (selectedMoveIds.length > 0) {
                      void handleCreateWithMovedOrEmpty();
                    } else {
                      void handleCreateAndUpload();
                    }
                  } else if (e.key === 'Escape') {
                    setShowNewSetupCreator(false);
                  }
                }}
                placeholder="e.g. Stage 2 E85, Header + Tune, Detuned Cap"
                className="impound-input px-3 py-2 text-sm font-medium w-full placeholder:text-slate-500"
              />
            </div>

            <div className="sm:col-span-6 flex flex-wrap items-center gap-2">
              <button
                id="confirm-new-setup-upload-btn"
                type="button"
                onClick={() => void handleCreateAndUpload()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 shrink-0" />
                Create &amp; Upload Logs…
              </button>

              <button
                id="confirm-new-setup-move-or-empty-btn"
                type="button"
                onClick={() => void handleCreateWithMovedOrEmpty()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#141D2B] hover:bg-[#1D2A3E] text-slate-200 border border-[#2D3E58] cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4 text-sky-400 shrink-0" />
                {selectedMoveIds.length > 0
                  ? `Create & Move ${selectedMoveIds.length} Session${selectedMoveIds.length > 1 ? 's' : ''}`
                  : 'Create Empty Setup'}
              </button>
            </div>
          </div>

          {setupSessions.length > 0 && (
            <div className="pt-2 border-t border-[#1A2434] space-y-2">
              <button
                type="button"
                onClick={() => setShowMoveSessionPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                <FolderInput className="w-3.5 h-3.5" />
                <span>
                  {showMoveSessionPicker
                    ? 'Hide existing session selector'
                    : `Already uploaded the new tune's log into ${activeSetupName}? Select session(s) to move…`}
                </span>
                {showMoveSessionPicker ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showMoveSessionPicker && (
                <div className="rounded-lg bg-[#090D14] border border-[#1E2B3E] divide-y divide-[#162030] max-h-52 overflow-y-auto">
                  {setupSessions.map((sess) => {
                    const checked = selectedMoveIds.includes(sess.id);
                    const scale = getCorrectionScale(
                      sess.analysisSnapshot.compliance,
                      correctionMode
                    );
                    const dispWhp = sess.peakWhpSae * scale;
                    return (
                      <label
                        key={`move_${sess.id}`}
                        className="px-3 py-2 flex items-center justify-between gap-3 text-xs cursor-pointer hover:bg-[#111927]"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMoveCandidate(sess.id)}
                            className="accent-amber-400 w-3.5 h-3.5 shrink-0"
                          />
                          <span className="font-semibold text-slate-200 truncate">
                            {sess.trackName}
                          </span>
                          <span className="font-mono text-slate-400 shrink-0">
                            {sess.sessionDateIso || 'No date'}
                          </span>
                          <span className="text-slate-500 truncate hidden sm:inline">
                            ({sess.filename})
                          </span>
                        </span>
                        <span className="font-mono font-semibold text-amber-300 shrink-0">
                          {dispWhp.toFixed(1)} WHP
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Expandable Past Sessions Drawer */}
      {drawerOpen && (
        <div className="impound-panel p-4 bg-[#0B0F17] border-[#1F2C40] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1A2434]">
            <div className="text-xs text-[#94A3B8]">
              {setupSessions.length > 0 ? (
                <>
                  Check or uncheck sessions to include in your{' '}
                  <strong className="text-slate-200">Combined</strong> dyno numbers, or click a
                  session to inspect it individually.
                </>
              ) : (
                <>
                  No sessions saved in <strong className="text-slate-200">{activeSetupName}</strong>{' '}
                  yet &mdash; click <strong className="text-emerald-300">+ Add Telemetry</strong> to
                  upload logs for this setup.
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => triggerFilePickerForSetup(car.activeSetupId)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Add Telemetry
              </button>
              <button
                id="drawer-new-setup-btn"
                type="button"
                onClick={openNewSetupPanel}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer transition-colors ${
                  showNewSetupCreator
                    ? 'bg-amber-500 text-[#0A0D12] border-amber-300 font-bold'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-200'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                New Setup / Tune
              </button>
            </div>
          </div>

          {setupSessions.length === 0 ? (
            <div className="py-4 text-center text-xs sm:text-sm text-[#94A3B8]">
              No sessions in <strong className="text-slate-200">{activeSetupName}</strong> yet.
              Upload one or more telemetry files or a <code className="font-mono text-amber-300">.zip</code>{' '}
              batch to populate this setup.
            </div>
          ) : (
            <div className="divide-y divide-[#182232]">
              {setupSessions.map((sess) => {
                const scale = getCorrectionScale(sess.analysisSnapshot.compliance, correctionMode);
                const dispWhp = sess.peakWhpSae * scale;
                const dispWtq = convertTorque(sess.peakWtqSae * scale, unitSystem);
                const tqUnit = torqueUnitLabel(unitSystem);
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
                        aria-label={`Include ${sess.trackName} (${sess.filename}) in Combined average`}
                        title={
                          sess.included
                            ? 'Included in Combined average (click to exclude)'
                            : 'Excluded from Combined average (click to include)'
                        }
                        onClick={() => onToggleIncludeSession(sess.id, !sess.included)}
                        className={`icon-action-btn w-6 h-6 rounded flex items-center justify-center border shrink-0 cursor-pointer ${
                          sess.included
                            ? 'bg-emerald-500 border-emerald-400 text-[#05120C]'
                            : 'bg-[#0E1420] border-[#526580] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectSingleSession(sess.id)}
                            className="touch-inline text-xs sm:text-sm font-semibold text-[#F1F5F9] hover:text-sky-300 truncate cursor-pointer text-left"
                          >
                            {sess.trackName}
                          </button>
                          <span className="text-xs font-mono text-[#94A3B8]">
                            {sess.sessionDateIso || 'No date'}
                          </span>
                          {sess.dateWasEstimated && (
                            <span
                              title="File had no date; used typical daytime weather for this track"
                              className="inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300"
                            >
                              <AlertTriangle className="w-3 h-3" />
                              Est. weather
                            </span>
                          )}
                          {sess.integrityFlagged && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-red-500/20 border border-red-500/50 text-red-200">
                              <ShieldAlert className="w-3 h-3 text-red-400" />
                              {sess.included ? 'Integrity Flag (Included)' : 'Integrity Flag — Excluded'}
                            </span>
                          )}
                          {!sess.included && !sess.integrityFlagged && (
                            <span className="text-xs px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                              Excluded
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#8E9EB3] truncate mt-0.5">
                          {sess.filename} &bull; {formatTempFromF(sess.ambientTempF, unitSystem, 0)} &bull;{' '}
                          {formatPullDurationPlain(
                            sess.wotSamplesCount,
                            sess.analysisSnapshot.sample_rate_hz
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono text-xs sm:text-sm">
                        <strong className="text-amber-300">{dispWhp.toFixed(1)} WHP</strong>
                        {!sess.gpsOnlyMode && dispWtq > 0 && (
                          <>
                            {' '}
                            <span className="text-[#8E9EB3]">/</span>{' '}
                            <strong className="text-sky-300">{dispWtq.toFixed(1)} {tqUnit}</strong>
                          </>
                        )}{' '}
                        <span className="text-xs text-[#8E9EB3]">({modeMeta.shortLabel})</span>
                      </div>

                      {sess.hasRawFileSaved && (
                        <button
                          type="button"
                          onClick={() => void downloadStoredSessionRawFile(sess.id)}
                          title={`Download original telemetry log (${sess.filename})`}
                          aria-label={`Download original telemetry log ${sess.filename}`}
                          className="icon-action-btn inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-[#131C2A] hover:bg-[#1B273A] border border-[#2A3950] text-sky-300 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Raw Log</span>
                        </button>
                      )}

                      {otherSetups.length > 0 && (
                        <select
                          aria-label={`Move ${sess.filename} to another setup`}
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              onMoveSessionToSetup(sess.id, e.target.value);
                            }
                          }}
                          className="px-2 py-1 rounded text-xs bg-[#131C2A] border border-[#2A3950] text-slate-300 hover:border-sky-400/50 cursor-pointer"
                        >
                          <option value="">Move to…</option>
                          {otherSetups.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        title={`Delete session ${sess.filename}`}
                        aria-label={`Delete session ${sess.filename}`}
                        onClick={() => onDeleteSession(sess.id)}
                        className="icon-action-btn p-1.5 rounded text-[#8E9EB3] hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
