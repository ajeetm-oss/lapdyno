import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyThemeToDocument } from '../unitSystem';
import type { AnalysisResponse } from '../types';
import { CarDetail } from './CarDetail';
import { paddockApi } from './paddockApi';
import type { CarStage, InboxItem, InboxResponse, PaddockCar, PaddockEvent } from './paddockTypes';
import { carStage, LOGGER_OPTIONS, STAGE_META } from './paddockTypes';
import { Badge, Btn, fmtBytes, fmtTime, inputCls, labelCls, mutedCls, StageBadge } from './ui';

const STAGE_ORDER: CarStage[] = ['signed_up', 'data_in', 'sheet_in', 'solved', 'flagged', 'reviewed', 'ready', 'drafted', 'sent'];

function carNumberFromFilename(name: string): string | null {
  const m = name.match(/^car([a-z0-9-]+)_/i);
  return m ? m[1] : null;
}

/** Recursively unpacks files when a user drags a whole driver folder onto the browser window. */
async function extractDroppedFiles(dt: DataTransfer): Promise<File[]> {
  const items = Array.from(dt.items || []);
  const entries = items
    .map((i) => (i as DataTransferItem & { webkitGetAsEntry?: () => FileSystemEntry | null }).webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => Boolean(e));
  if (!entries.some((e) => e.isDirectory)) {
    return Array.from(dt.files || []);
  }
  const out: File[] = [];
  const walk = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const f = await new Promise<File | null>((resolve) =>
        (entry as FileSystemFileEntry).file(
          (file) => resolve(file),
          () => resolve(null)
        )
      );
      if (f && !f.name.startsWith('.')) out.push(f);
    } else if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      let batch: FileSystemEntry[] = [];
      do {
        batch = await new Promise<FileSystemEntry[]>((resolve) =>
          reader.readEntries(
            (res) => resolve(res),
            () => resolve([])
          )
        );
        for (const child of batch) await walk(child);
      } while (batch.length > 0);
    }
  };
  for (const e of entries) await walk(e);
  return out;
}

export const PaddockApp: React.FC = () => {
  const [event, setEvent] = useState<PaddockEvent | null>(null);
  const [cars, setCars] = useState<PaddockCar[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'trackside' | 'review'>('trackside');
  const [showCheckin, setShowCheckin] = useState<boolean>(false);
  const [inbox, setInbox] = useState<InboxResponse | null>(null);
  const [scanningUsb, setScanningUsb] = useState(false);
  const [serverDown, setServerDown] = useState(false);
  const [filter, setFilter] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<{ label: string; run: () => void } | null>(null);
  const [dupCar, setDupCar] = useState<PaddockCar | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [dropUrls, setDropUrls] = useState<string[]>([]);
  const [checkin, setCheckin] = useState({ car_number: '', driver_name: '', email: '', logger: 'aim', consent: true });
  const analysisCache = useRef(new Map<string, AnalysisResponse>());
  const smartDropRef = useRef<((files: File[]) => void) | null>(null);
  const queues = useRef(new Map<string, { chain: Promise<unknown>; pending: number }>());
  const usbUntil = useRef(0);
  /** Always-current copy of each car, so rapid edits never merge into a stale object. */
  const latest = useRef(new Map<string, PaddockCar>());
  const [attaching, setAttaching] = useState<string | null>(null);

  useEffect(() => {
    applyThemeToDocument('daylight');
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setToastAction(null);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 4000);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [ev, list] = await Promise.all([paddockApi.getEvent(), paddockApi.listCars()]);
      setEvent(ev);
      latest.current = new Map(list.map((c) => [c.id, c]));
      setCars(list);
      setServerDown(false);
    } catch {
      setServerDown(true);
    }
  }, []);

  const loadInbox = useCallback(async (forceUsb = false) => {
    try {
      const includeUsb = forceUsb || Date.now() < usbUntil.current;
      const r = await paddockApi.inbox(includeUsb);
      setInbox(r);
      setServerDown(false);
    } catch {
      setServerDown(true);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    void loadInbox();
    void paddockApi.netinfo().then((n) => setDropUrls(n.drop_urls)).catch(() => undefined);
    const t = window.setInterval(() => void loadInbox(), 4000);
    return () => window.clearInterval(t);
  }, [loadAll, loadInbox]);

  const replaceCar = useCallback((car: PaddockCar) => {
    latest.current.set(car.id, car);
    setCars((prev) => {
      const i = prev.findIndex((c) => c.id === car.id);
      if (i < 0) return [...prev, car];
      const next = [...prev];
      next[i] = car;
      return next;
    });
  }, []);

  /** Optimistic update + serialized PUTs per car so responses never arrive out of order. */
  const patchCar = useCallback(
    (id: string, patch: Partial<PaddockCar>): Promise<PaddockCar | void> => {
      const cur = latest.current.get(id);
      if (cur) latest.current.set(id, { ...cur, ...patch });
      setCars((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      const q = queues.current.get(id) || { chain: Promise.resolve(), pending: 0 };
      q.pending += 1;
      const p = q.chain.then(async () => {
        try {
          const saved = await paddockApi.updateCar(id, patch);
          q.pending -= 1;
          if (q.pending === 0) replaceCar(saved);
          return saved;
        } catch (e) {
          q.pending -= 1;
          flash(`Save failed: ${e instanceof Error ? e.message : e}`);
          return undefined;
        }
      });
      q.chain = p;
      queues.current.set(id, q);
      return p as Promise<PaddockCar | void>;
    },
    [replaceCar, flash]
  );

  const selected = cars.find((c) => c.id === selectedId) || null;

  const counts = useMemo(() => {
    const m = new Map<CarStage, number>();
    cars.forEach((c) => m.set(carStage(c), (m.get(carStage(c)) || 0) + 1));
    return m;
  }, [cars]);

  const visibleCars = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return cars;
    return cars.filter((c) => `${c.car_number} ${c.driver_name} ${c.email}`.toLowerCase().includes(q));
  }, [cars, filter]);

  const handleCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkin.car_number.trim() && !checkin.driver_name.trim()) return;
    await doCheckin(false);
  };

  const doCheckin = async (force: boolean) => {
    const dup = cars.find((c) => c.car_number && c.car_number === checkin.car_number.trim());
    if (dup && !force) {
      setDupCar(dup);
      return;
    }
    setDupCar(null);
    try {
      const car = await paddockApi.createCar({
        car_number: checkin.car_number.trim(),
        driver_name: checkin.driver_name.trim(),
        email: checkin.email.trim(),
        logger: checkin.logger as PaddockCar['logger'],
        consent: checkin.consent,
        dyno: { pulls: [], make: event?.dyno_make || '', correction: event?.default_correction || 'sae_j1349' },
      });
      replaceCar(car);
      setSelectedId(car.id);
      setShowCheckin(false);
      setCheckin({ car_number: '', driver_name: '', email: '', logger: 'aim', consent: true });
      flash(`Checked in #${car.car_number} ${car.driver_name}`);
    } catch (err) {
      flash(`Check-in failed: ${err instanceof Error ? err.message : err}`);
    }
  };

  const assignTo = async (items: InboxItem[], car: PaddockCar) => {
    if (attaching) return;
    setAttaching(items[0]?.key || 'x');
    try {
      const r = await paddockApi.assign(items.map((i) => i.key), car.id);
      replaceCar(r.car);
      const msg = `Attached ${items.length === 1 ? items[0].name : `${items.length} files`} to #${car.car_number}`;
      setToast(msg);
      setToastAction({
        label: 'Undo',
        run: () => {
          void (async () => {
            let latest: PaddockCar | null = null;
            for (const a of r.added) latest = await paddockApi.removeCarFile(car.id, a.name);
            if (latest) replaceCar(latest);
            setToast(null);
            setToastAction(null);
            void loadInbox();
          })();
        },
      });
      window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 8000);
      void loadInbox();
    } catch (err) {
      flash(`Attach failed: ${err instanceof Error ? err.message : err}`);
    } finally {
      setAttaching(null);
    }
  };

  const handleDropFiles = async (files: File[]) => {
    if (!files.length) return;
    try {
      if (selected && smartDropRef.current) {
        smartDropRef.current(files);
        return;
      }
      if (selected) {
        const r = await paddockApi.uploadCarFiles(selected.id, files, 'drag-drop');
        replaceCar(r.car);
        flash(`Attached ${files.length} file(s) to #${selected.car_number}`);
      } else {
        const fd = new FormData();
        files.forEach((f) => fd.append('files', f, f.name));
        fd.append('pin', event?.drop_pin || '');
        const res = await fetch('./api/paddock/inbox/upload', { method: 'POST', body: fd });
        if (!res.ok) throw new Error((await res.json()).detail || res.statusText);
        flash(`${files.length} file(s) added to the Inbox`);
        void loadInbox();
      }
    } catch (err) {
      flash(`Upload failed: ${err instanceof Error ? err.message : err}`);
    }
  };

  const unassigned = (inbox?.items || []).filter((i) => !i.assigned_to);
  const assigned = (inbox?.items || []).filter((i) => i.assigned_to);
  const readyEmails = counts.get('ready') || 0;

  return (
    <div
      className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void extractDroppedFiles(e.dataTransfer).then((files) => {
          if (files.length) void handleDropFiles(files);
        });
      }}
    >
      {dragOver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-amber-500/20 border-4 border-dashed border-amber-500 pointer-events-none">
          <div className="rounded-xl bg-white px-8 py-6 text-2xl font-bold shadow-xl">
            {selected ? `Drop to attach to #${selected.car_number} ${selected.driver_name}` : 'Drop to add to the Inbox'}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xl font-black tracking-tight">
              LapDyno Paddock <span className="font-semibold text-[var(--text-muted)]">· {event?.name || '…'}</span>
            </div>
            <div className={mutedCls}>
              {event?.date} · {cars.length} {cars.length === 1 ? 'car' : 'cars'} ·{' '}
              {STAGE_ORDER.filter((s) => counts.get(s)).map((s) => `${counts.get(s)} ${STAGE_META[s].label.toLowerCase()}`).join(' · ') || 'no cars yet'}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Console mode"
              className="inline-flex rounded-lg border border-[var(--border-strong)] bg-[var(--bg-recessed)] p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'trackside'}
                onClick={() => setViewMode('trackside')}
                className={`px-3 py-1.5 rounded-md text-sm font-bold cursor-pointer transition-colors ${
                  viewMode === 'trackside'
                    ? 'bg-amber-500 text-slate-900'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                Trackside
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'review'}
                onClick={() => setViewMode('review')}
                className={`px-3 py-1.5 rounded-md text-sm font-bold cursor-pointer transition-colors ${
                  viewMode === 'review'
                    ? 'bg-amber-500 text-slate-900'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                }`}
              >
                Review &amp; Email
              </button>
            </div>
            {readyEmails > 0 && <Badge tone="amber">{readyEmails} {readyEmails === 1 ? 'email' : 'emails'} in outbox</Badge>}
            <a
              href={paddockApi.exportCsvUrl()}
              className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] px-4 py-2 text-base font-semibold hover:bg-[var(--bg-elevated)]"
            >
              Export CSV
            </a>
            <Btn onClick={() => setShowBackup(true)}>Backup</Btn>
            <Btn onClick={() => setShowSettings(true)}>Settings</Btn>
          </div>
        </div>
        {serverDown && (
          <div className="bg-red-600 px-4 py-2 text-base font-semibold text-white">
            Can't reach the paddock server. Is the start_paddock window still open?
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[19rem_1fr] xl:grid-cols-[19rem_1fr_22rem] gap-4 p-4">
        {/* Left rail: + New Car toggle + compact 20-car list */}
        <aside className="space-y-3 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <div className="flex items-center gap-2">
            <Btn
              kind={showCheckin || cars.length === 0 ? 'secondary' : 'primary'}
              className="w-full"
              onClick={() => setShowCheckin((v) => !v)}
            >
              {showCheckin ? 'Hide check-in' : '+ New Car'}
            </Btn>
          </div>
          {(showCheckin || cars.length === 0) && (
          <form onSubmit={handleCheckin} className="impound-panel p-4 space-y-2.5" aria-label="Check in a car">
            <div className="text-lg font-bold">Check in</div>
            <div className="grid grid-cols-[5.5rem_1fr] gap-2">
              <div>
                <label className={labelCls} htmlFor="ci-num">Car #</label>
                <input
                  id="ci-num"
                  value={checkin.car_number}
                  onChange={(e) => setCheckin({ ...checkin, car_number: e.target.value })}
                  className={`${inputCls} font-mono`}
                  autoComplete="off"
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="ci-name">Name</label>
                <input
                  id="ci-name"
                  value={checkin.driver_name}
                  onChange={(e) => setCheckin({ ...checkin, driver_name: e.target.value })}
                  className={inputCls}
                  autoComplete="off"
                />
              </div>
            </div>
            <div>
              <label className={labelCls} htmlFor="ci-email">Email</label>
              <input
                id="ci-email"
                type="email"
                value={checkin.email}
                onChange={(e) => setCheckin({ ...checkin, email: e.target.value })}
                className={inputCls}
                autoComplete="off"
              />
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className={labelCls} htmlFor="ci-logger">Logger</label>
                <select
                  id="ci-logger"
                  value={checkin.logger}
                  onChange={(e) => setCheckin({ ...checkin, logger: e.target.value })}
                  className={inputCls}
                >
                  {LOGGER_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-1.5 pb-2 text-base cursor-pointer">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-emerald-600"
                  checked={checkin.consent}
                  onChange={(e) => setCheckin({ ...checkin, consent: e.target.checked })}
                />
                OK to use data
              </label>
            </div>
            <Btn kind="primary" type="submit" className="w-full">Check in</Btn>
            {dupCar && (
              <div role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-base text-amber-900 space-y-2">
                <div>
                  Car #{dupCar.car_number} ({dupCar.driver_name}) is already checked in.
                </div>
                <div className="flex flex-wrap gap-2">
                  <Btn
                    small
                    kind="primary"
                    onClick={() => {
                      setSelectedId(dupCar.id);
                      setDupCar(null);
                      setShowCheckin(false);
                      setCheckin({ car_number: '', driver_name: '', email: '', logger: 'aim', consent: true });
                    }}
                  >
                    Open #{dupCar.car_number}
                  </Btn>
                  <Btn small onClick={() => void doCheckin(true)}>Add as a different car</Btn>
                </div>
              </div>
            )}
          </form>
          )}

          <div className="impound-panel p-3">
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search # or name"
              className={`${inputCls} mb-2`}
              aria-label="Search cars"
            />
            {visibleCars.length === 0 ? (
              <p className={`${mutedCls} p-2`}>No cars checked in yet.</p>
            ) : (
              <ul className="space-y-1 max-h-[70vh] overflow-y-auto">
                {visibleCars.map((c) => {
                  const hasData = c.selected_files.length > 0;
                  const hasSetup = Boolean(c.vehicle?.mode && c.tires && c.weight_lbs);
                  const hasSheet = Boolean((c.photos?.length || 0) > 0 || (c.dyno?.pulls || []).some((p) => Number(p.whp) > 0));
                  return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full text-left rounded-lg px-2.5 py-2 border cursor-pointer transition-colors ${
                        c.id === selectedId
                          ? 'border-amber-500 bg-amber-50'
                          : 'border-transparent hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono font-bold text-base truncate">
                          #{c.car_number || '—'} <span className="font-sans font-semibold">{c.driver_name}</span>
                        </span>
                        <StageBadge stage={carStage(c)} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-xs font-mono text-[var(--text-muted)]">
                        <span>
                          {hasData ? 'Data✓' : 'Data–'} · {hasSetup ? 'Setup✓' : 'Setup–'} · {hasSheet ? 'Sheet✓' : 'Sheet⏳'}
                        </span>
                        {c.comparison ? (
                          <span className={c.comparison.flagged ? 'text-red-700 font-bold' : 'text-emerald-700 font-bold'}>
                            {c.result?.peak_whp.toFixed(0)} HP ({c.comparison.delta_pct >= 0 ? '+' : ''}{c.comparison.delta_pct.toFixed(1)}%)
                          </span>
                        ) : c.result ? (
                          <span className="text-emerald-700 font-bold">{c.result.peak_whp.toFixed(0)} WHP</span>
                        ) : null}
                      </div>
                    </button>
                  </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Main */}
        <main className="min-w-0">
          {selected ? (
            <CarDetail
              key={selected.id}
              car={selected}
              event={event}
              mode={viewMode}
              onSwitchMode={setViewMode}
              onPatch={(p) => patchCar(selected.id, p)}
              getLatest={() => latest.current.get(selected.id) || selected}
              onReplace={replaceCar}
              onDelete={() => {
                if (!window.confirm(`Remove #${selected.car_number} ${selected.driver_name} from the list? Files stay on disk.`)) return;
                void paddockApi.deleteCar(selected.id).then(() => {
                  setCars((prev) => prev.filter((c) => c.id !== selected.id));
                  setSelectedId(null);
                });
              }}
              analysisCache={analysisCache}
              inboxSuggestions={unassigned.length}
              smartDropRef={smartDropRef}
            />
          ) : (
            <div className="impound-panel p-8 text-center">
              <div className="text-2xl font-bold">Check in a car, or pick one from the list</div>
              <p className="mt-2 text-base text-[var(--text-secondary)]">
                Per car: check in → download AiM → attach from Inbox → photo the dyno sheet. Numbers and review can wait
                until the evening.
              </p>
            </div>
          )}
        </main>

        {/* Inbox */}
        <aside className="lg:col-span-2 xl:col-span-1 space-y-4 xl:sticky xl:top-20 xl:self-start xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
          <div className="impound-panel p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-lg font-bold">Inbox {unassigned.length > 0 && <Badge tone="amber">{unassigned.length} new</Badge>}</div>
              <Btn
                small
                disabled={scanningUsb}
                onClick={async () => {
                  setScanningUsb(true);
                  usbUntil.current = Date.now() + 5 * 60 * 1000;
                  await loadInbox(true);
                  setScanningUsb(false);
                }}
              >
                {scanningUsb ? 'Scanning…' : 'Scan USB / SD'}
              </Btn>
            </div>
            {inbox && inbox.drives.length > 0 && Date.now() < usbUntil.current && (
              <p className={`${mutedCls} mb-2`}>Drives: {inbox.drives.map((d) => d.label).join(', ')}</p>
            )}
            {unassigned.length === 0 ? (
              <p className={mutedCls}>
                New logger files show up here: RaceStudio downloads, Downloads folder, phone uploads, and USB/SD (after
                Scan).
              </p>
            ) : (
              <ul className="space-y-2 max-h-[55vh] overflow-y-auto">
                {unassigned.map((it) => {
                  const numHint = carNumberFromFilename(it.name);
                  const hintCar = numHint ? cars.find((c) => c.car_number.toLowerCase() === numHint.toLowerCase()) : null;
                  return (
                    <li key={it.key} className="rounded-lg border border-[var(--border-subtle)] p-2.5">
                      <div className="font-mono text-sm break-words font-semibold">{it.name}</div>
                      <div className={mutedCls}>
                        {it.kind === 'watch' ? 'Watch folder' : it.kind === 'usb' ? 'USB/SD' : 'Uploaded'} · {fmtBytes(it.size)} ·{' '}
                        {fmtTime(it.mtime)}
                      </div>
                      {it.unsupported_hint && <div className="text-sm text-amber-800">{it.unsupported_hint}</div>}
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {!it.stable ? (
                          <Badge tone="sky">Still copying…</Badge>
                        ) : (
                          <>
                            {hintCar && hintCar.id !== selected?.id && (
                              <Btn small kind="primary" disabled={Boolean(attaching)} onClick={() => void assignTo([it], hintCar)}>
                                {attaching === it.key ? 'Attaching…' : `Attach to #${hintCar.car_number}`}
                              </Btn>
                            )}
                            {selected && (
                              <Btn small kind="secondary" disabled={Boolean(attaching)} onClick={() => void assignTo([it], selected)}>
                                {attaching === it.key ? 'Attaching…' : `Attach to #${selected.car_number}`}
                              </Btn>
                            )}
                            {!selected && !hintCar && <span className={mutedCls}>Select a car to attach</span>}
                          </>
                        )}
                        <Btn
                          small
                          kind="ghost"
                          onClick={() => void paddockApi.dismiss([it.key]).then(() => loadInbox())}
                          title="Hide this file from the Inbox"
                        >
                          Hide
                        </Btn>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {assigned.length > 0 && (
              <details className="mt-3">
                <summary className={`${mutedCls} cursor-pointer`}>{assigned.length} already attached</summary>
                <ul className="mt-1 space-y-1">
                  {assigned.slice(0, 40).map((it) => {
                    const c = cars.find((x) => x.id === it.assigned_to);
                    return (
                      <li key={it.key} className="text-sm font-mono break-all text-[var(--text-muted)]">
                        {it.name} → #{c?.car_number || '?'}
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}
          </div>

          <div className="impound-panel p-4 space-y-1.5">
            <div className="font-bold text-base">Watching</div>
            {(inbox?.watch_folders || []).map((f, i) => (
              <div key={f} className="text-sm font-mono break-all">
                {inbox?.watch_folders_found[i] ? '✓' : '✗ not found:'} {f}
              </div>
            ))}
            <div className={mutedCls}>Phone uploads: email {'ajeetm@gmail.com'} (subject: car # + name)</div>
            {dropUrls.length > 0 && <div className={mutedCls}>Local drop page (if Wi-Fi allows): {dropUrls[0]}</div>}
          </div>
        </aside>
      </div>

      {toast && (
        <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-slate-900 px-5 py-3 text-base font-semibold text-white shadow-xl">
          {toast}
          {toastAction && (
            <button type="button" onClick={toastAction.run} className="ml-4 underline font-bold text-amber-300 cursor-pointer">
              {toastAction.label}
            </button>
          )}
        </div>
      )}

      {showSettings && event && (
        <SettingsModal
          event={event}
          onClose={() => setShowSettings(false)}
          onSave={async (patch) => {
            const ev = await paddockApi.putEvent(patch);
            setEvent(ev);
            setShowSettings(false);
            void loadInbox();
            flash('Settings saved');
          }}
        />
      )}
      {showBackup && (
        <BackupModal
          drives={inbox?.drives || []}
          onClose={() => setShowBackup(false)}
          onDone={(msg) => {
            setShowBackup(false);
            flash(msg);
          }}
        />
      )}
    </div>
  );
};

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
    <div
      role="dialog"
      aria-label={title}
      className="impound-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xl font-bold">{title}</h2>
        <Btn kind="ghost" small onClick={onClose}>Close</Btn>
      </div>
      {children}
    </div>
  </div>
);

const SettingsModal: React.FC<{
  event: PaddockEvent;
  onClose: () => void;
  onSave: (patch: Partial<PaddockEvent>) => Promise<void>;
}> = ({ event, onClose, onSave }) => {
  const [d, setD] = useState({ ...event, watch_text: event.watch_folders.join('\n') });
  return (
    <Modal title="Event settings" onClose={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="s-name">Event name</label>
          <input id="s-name" className={inputCls} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </div>
        <div>
          <label className={labelCls} htmlFor="s-date">Event date</label>
          <input id="s-date" type="date" className={inputCls} value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </div>
        <div>
          <label className={labelCls} htmlFor="s-dyno">Dyno (default for new cars)</label>
          <input id="s-dyno" className={inputCls} value={d.dyno_make} placeholder="e.g. MCE Dynojet" onChange={(e) => setD({ ...d, dyno_make: e.target.value })} />
        </div>
        <div>
          <label className={labelCls} htmlFor="s-flag">Flag gap over (%)</label>
          <input id="s-flag" type="number" className={inputCls} value={d.flag_threshold_pct} onChange={(e) => setD({ ...d, flag_threshold_pct: Number(e.target.value) })} />
        </div>
        <div>
          <label className={labelCls} htmlFor="s-pin">Drop page PIN</label>
          <input id="s-pin" className={inputCls} value={d.drop_pin} onChange={(e) => setD({ ...d, drop_pin: e.target.value })} />
        </div>
        <div>
          <label className={labelCls} htmlFor="s-look">Show files changed in the last (hours)</label>
          <input id="s-look" type="number" className={inputCls} value={d.lookback_hours} onChange={(e) => setD({ ...d, lookback_hours: Number(e.target.value) })} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="s-watch">Watch folders (one per line)</label>
          <textarea id="s-watch" rows={4} className={`${inputCls} font-mono text-sm`} value={d.watch_text} onChange={(e) => setD({ ...d, watch_text: e.target.value })} />
          <p className={mutedCls}>
            Add the folder RaceStudio 3 saves downloads to (check RS3 → Settings → Database / data folder).
          </p>
        </div>
        <p className={`${mutedCls} sm:col-span-2`}>Data folder: <span className="font-mono">{event._event_dir}</span></p>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn
          kind="primary"
          onClick={() =>
            void onSave({
              name: d.name,
              date: d.date,
              dyno_make: d.dyno_make,
              flag_threshold_pct: d.flag_threshold_pct,
              drop_pin: d.drop_pin,
              lookback_hours: d.lookback_hours,
              watch_folders: d.watch_text.split('\n').map((s) => s.trim()).filter(Boolean),
            })
          }
        >
          Save
        </Btn>
      </div>
    </Modal>
  );
};

const BackupModal: React.FC<{
  drives: { path: string; label: string }[];
  onClose: () => void;
  onDone: (msg: string) => void;
}> = ({ drives, onClose, onDone }) => {
  const [dest, setDest] = useState(drives[0]?.path || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal title="Backup event data" onClose={onClose}>
      <p className="text-base mb-3">Saves a zip of everything (cars, files, sheet photos, results) to a USB stick or folder.</p>
      {drives.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {drives.map((d) => (
            <Btn key={d.path} small kind={dest === d.path ? 'primary' : 'secondary'} onClick={() => setDest(d.path)}>
              {d.label}
            </Btn>
          ))}
        </div>
      )}
      <label className={labelCls} htmlFor="b-dest">Destination folder</label>
      <input id="b-dest" className={`${inputCls} font-mono`} value={dest} placeholder="Leave blank for paddock_data/backups" onChange={(e) => setDest(e.target.value)} />
      {err && <p className="text-base text-red-800 mt-2">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn
          kind="primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              const r = await paddockApi.backup(dest.trim() || undefined);
              onDone(`Backup saved: ${r.path} (${fmtBytes(r.bytes)})`);
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Saving…' : 'Back up now'}
        </Btn>
      </div>
    </Modal>
  );
};
