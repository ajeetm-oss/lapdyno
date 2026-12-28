import { doc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { getApps, initializeApp } from 'firebase/app';
import { FIREBASE_WEB_CONFIG } from './firebaseRuntimeAi';
import { STORAGE_KEYS } from './unitSystem';

function isUxTelemetryOptedOut(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.uxTelemetryOptOut) === '1';
  } catch {
    return false;
  }
}

export type UsabilityScreenId = 'upload' | 'setup' | 'solving' | 'results';

export type UsabilityEventType =
  | 'click'
  | 'rage_click'
  | 'dead_click'
  | 'screen_view'
  | 'screen_dwell'
  | 'funnel'
  | 'error'
  | 'scroll_depth'
  | 'ai_mode';

export interface UsabilityTelemetryEvent {
  t: UsabilityEventType;
  scr: UsabilityScreenId;
  x: number;
  y: number;
  sy: number;
  el: string;
  meta: string;
  ms: number;
}

const APP_VERSION = '2026.11.24';
const VISITOR_STORAGE_KEY = 'trackdyno_anon_visitor_v1';
const LOCAL_HEATMAP_STORAGE_KEY = 'trackdyno_local_heatmap_events_v1';
const MAX_BATCH_EVENTS = 50;
const FLUSH_INTERVAL_MS = 8000;
const MAX_LOCAL_STORED_EVENTS = 400;

function randomHex(len: number): string {
  const chars = '0123456789abcdef';
  let out = '';
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    for (let i = 0; i < len; i++) {
      out += chars[arr[i] % 16];
    }
    return out;
  }
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * 16)];
  }
  return out;
}

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'vis_server_fallback_0000';
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 12 && existing.length <= 64) {
      return existing;
    }
    const created = `vis_${Date.now()}_${randomHex(10)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, created);
    return created;
  } catch {
    return `vis_${Date.now()}_${randomHex(10)}`;
  }
}

function getFirestoreDb() {
  const existing = getApps();
  const app = existing.length > 0 ? existing[0] : initializeApp(FIREBASE_WEB_CONFIG);
  return getFirestore(app);
}

function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Number(val.toFixed(1))));
}

function describeTargetElement(target: EventTarget | null): {
  label: string;
  isInteractive: boolean;
  isRepeatableControl: boolean;
} {
  if (!(target instanceof Node)) {
    return { label: 'unknown', isInteractive: false, isRepeatableControl: false };
  }
  const elNode =
    target instanceof HTMLElement ? target : (target.parentElement as HTMLElement | null);
  if (!elNode) {
    return { label: 'unknown', isInteractive: false, isRepeatableControl: false };
  }

  const interactiveAncestor = elNode.closest(
    'button, a, select, input, textarea, label, summary, [role="button"], [role="tab"], svg'
  ) as HTMLElement | null;

  const isRepeatableControl = Boolean(
    elNode.closest(
      '#weight-step-down-btn, #weight-step-up-btn, [data-stepper="true"], input[type="number"], svg'
    )
  );

  const el = interactiveAncestor || elNode;
  const tag = el.tagName.toLowerCase();
  const idPart = el.id ? `#${el.id}` : '';
  const aria = el.getAttribute('aria-label') || '';

  // Never log user-entered text values inside inputs/textareas
  let readableText = '';
  if (tag !== 'input' && tag !== 'textarea' && tag !== 'select' && tag !== 'svg') {
    readableText = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48);
  } else if (tag === 'input') {
    const inputType = (el as HTMLInputElement).type || 'text';
    readableText = `input[${inputType}]`;
  } else if (tag === 'svg') {
    readableText = 'interactive_chart';
  }

  const rawLabel = [
    `${tag}${idPart}`,
    aria ? `(${aria.slice(0, 40)})` : readableText ? `"${readableText}"` : '',
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 110);

  return {
    label: rawLabel || tag,
    isInteractive: Boolean(interactiveAncestor),
    isRepeatableControl,
  };
}

class UsabilityLogger {
  private sessionId = `ses_${Date.now()}_${randomHex(10)}`;
  private visitorId = getOrCreateVisitorId();
  private currentScreen: UsabilityScreenId = 'upload';
  private screenEnteredAtMs: number = Date.now();
  private maxScrollMilestoneByScreen: Record<UsabilityScreenId, number> = {
    upload: 0,
    setup: 0,
    solving: 0,
    results: 0,
  };
  private pendingEvents: UsabilityTelemetryEvent[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private isFlushing = false;
  private initialized = false;
  private recentClicks: Array<{ t: number; xPx: number; yPx: number }> = [];

  public initGlobalListeners(): () => void {
    if (typeof window === 'undefined' || this.initialized) {
      return () => {};
    }
    this.initialized = true;
    this.screenEnteredAtMs = Date.now();
    this.enqueue({
      t: 'screen_view',
      scr: this.currentScreen,
      x: 0,
      y: 0,
      sy: 0,
      el: 'initial_load',
      meta: `referrer=${(document.referrer || 'direct').slice(0, 80)}`,
      ms: Date.now(),
    });

    const onPointerDown = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth || 1);
      const vh = Math.max(1, window.innerHeight || 1);
      const docH = Math.max(
        vh,
        document.documentElement?.scrollHeight || vh,
        document.body?.scrollHeight || vh
      );

      const xPct = clampPct((e.clientX / vw) * 100);
      const yPct = clampPct((e.clientY / vh) * 100);
      const syPct = clampPct(((e.clientY + window.scrollY) / docH) * 100);

      const { label, isInteractive, isRepeatableControl } = describeTargetElement(e.target);
      const now = Date.now();

      // Detect rapid rage-clicks (3+ clicks within 900ms inside 36px radius, excluding steppers/charts)
      this.recentClicks = this.recentClicks.filter((c) => now - c.t <= 900);
      this.recentClicks.push({ t: now, xPx: e.clientX, yPx: e.clientY });
      const clusterCount = this.recentClicks.filter(
        (c) => Math.hypot(c.xPx - e.clientX, c.yPx - e.clientY) <= 36
      ).length;

      const eventType: UsabilityEventType =
        clusterCount >= 3 && !isRepeatableControl
          ? 'rage_click'
          : isInteractive
          ? 'click'
          : 'dead_click';

      this.enqueue({
        t: eventType,
        scr: this.currentScreen,
        x: xPct,
        y: yPct,
        sy: syPct,
        el: label,
        meta: clusterCount >= 3 && !isRepeatableControl ? `burst=${clusterCount}` : '',
        ms: now,
      });
    };

    const onScroll = () => {
      const vh = Math.max(1, window.innerHeight || 1);
      const docH = Math.max(
        vh,
        document.documentElement?.scrollHeight || vh,
        document.body?.scrollHeight || vh
      );
      if (docH <= vh + 40) return;
      const depthPct = Math.min(100, Math.round(((window.scrollY + vh) / docH) * 100));
      const milestone =
        depthPct >= 95 ? 100 : depthPct >= 75 ? 75 : depthPct >= 50 ? 50 : depthPct >= 25 ? 25 : 0;
      if (milestone > this.maxScrollMilestoneByScreen[this.currentScreen]) {
        this.maxScrollMilestoneByScreen[this.currentScreen] = milestone;
        this.enqueue({
          t: 'scroll_depth',
          scr: this.currentScreen,
          x: 0,
          y: 0,
          sy: milestone,
          el: 'window_scroll',
          meta: `depth=${milestone}%`,
          ms: Date.now(),
        });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void this.flushNow();
      }
    };

    const onPageHide = () => {
      void this.flushNow();
    };

    const onOnline = () => {
      void this.flushNow();
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('online', onOnline);

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('online', onOnline);
      this.initialized = false;
    };
  }

  public setScreen(nextScreen: UsabilityScreenId): void {
    if (nextScreen === this.currentScreen) return;
    const now = Date.now();
    const dwellMs = Math.max(0, now - this.screenEnteredAtMs);
    if (dwellMs >= 250) {
      this.enqueue({
        t: 'screen_dwell',
        scr: this.currentScreen,
        x: 0,
        y: 0,
        sy: 0,
        el: `leave_${this.currentScreen}`,
        meta: `dwell_ms=${dwellMs};next=${nextScreen}`,
        ms: dwellMs,
      });
    }
    this.currentScreen = nextScreen;
    this.screenEnteredAtMs = now;
    this.enqueue({
      t: 'screen_view',
      scr: nextScreen,
      x: 0,
      y: 0,
      sy: 0,
      el: `enter_${nextScreen}`,
      meta: '',
      ms: now,
    });
    void this.flushNow();
  }

  public trackFunnel(stepName: string, detail = ''): void {
    this.enqueue({
      t: 'funnel',
      scr: this.currentScreen,
      x: 0,
      y: 0,
      sy: 0,
      el: stepName.slice(0, 110),
      meta: detail.slice(0, 230),
      ms: Date.now(),
    });
  }

  public trackAiMode(action: string, detail = ''): void {
    this.enqueue({
      t: 'ai_mode',
      scr: this.currentScreen,
      x: 0,
      y: 0,
      sy: 0,
      el: action.slice(0, 110),
      meta: detail.slice(0, 230),
      ms: Date.now(),
    });
  }

  public trackUsabilityError(errorCategory: string, message: string): void {
    this.enqueue({
      t: 'error',
      scr: this.currentScreen,
      x: 0,
      y: 0,
      sy: 0,
      el: errorCategory.slice(0, 110),
      meta: message.slice(0, 230),
      ms: Date.now(),
    });
    void this.flushNow();
  }

  public getLocalStoredEvents(): UsabilityTelemetryEvent[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(LOCAL_HEATMAP_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as UsabilityTelemetryEvent[]) : [];
    } catch {
      return [];
    }
  }

  private mirrorToLocalHeatmapBuffer(ev: UsabilityTelemetryEvent): void {
    if (typeof window === 'undefined') return;
    if (ev.t !== 'click' && ev.t !== 'rage_click' && ev.t !== 'dead_click') return;
    try {
      const existing = this.getLocalStoredEvents();
      existing.push(ev);
      const trimmed = existing.slice(-MAX_LOCAL_STORED_EVENTS);
      window.localStorage.setItem(LOCAL_HEATMAP_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota issues silently
    }
  }

  private enqueue(ev: UsabilityTelemetryEvent): void {
    if (isUxTelemetryOptedOut()) return;
    this.mirrorToLocalHeatmapBuffer(ev);
    this.pendingEvents.push(ev);

    if (this.pendingEvents.length >= MAX_BATCH_EVENTS) {
      void this.flushNow();
      return;
    }

    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        void this.flushNow();
      }, FLUSH_INTERVAL_MS);
    }
  }

  public async flushNow(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (isUxTelemetryOptedOut()) {
      this.pendingEvents = [];
      return;
    }
    if (this.isFlushing || this.pendingEvents.length === 0) return;
    if (typeof window === 'undefined' || navigator.onLine === false) return;
    if (window.location.search.includes('_cb=')) return;

    this.isFlushing = true;
    const batch = this.pendingEvents.splice(0, MAX_BATCH_EVENTS);

    try {
      const vw = Math.max(100, Math.min(10000, Math.round(window.innerWidth || 1280)));
      const vh = Math.max(100, Math.min(10000, Math.round(window.innerHeight || 800)));
      const deviceType: 'desktop' | 'tablet' | 'mobile' =
        vw < 640 ? 'mobile' : vw < 1024 ? 'tablet' : 'desktop';
      const screensSeen = Array.from(new Set(batch.map((b) => b.scr))).slice(0, 10);
      const batchId = `b_${Date.now()}_${randomHex(12)}`;

      const db = getFirestoreDb();
      await setDoc(doc(db, 'usability_batches', batchId), {
        session_id: this.sessionId,
        visitor_id: this.visitorId,
        app_version: APP_VERSION,
        host: (window.location.hostname || 'unknown').slice(0, 120),
        viewport_w: vw,
        viewport_h: vh,
        device_type: deviceType,
        created_at_ms: Date.now(),
        created_at: serverTimestamp(),
        event_count: batch.length,
        screens_seen: screensSeen.length > 0 ? screensSeen : [this.currentScreen],
        events: batch,
      });
    } catch {
      // Never surface telemetry network errors to end users; requeue up to 1 batch on transient failure
      if (this.pendingEvents.length < MAX_BATCH_EVENTS) {
        this.pendingEvents = [...batch.slice(-25), ...this.pendingEvents].slice(
          0,
          MAX_BATCH_EVENTS
        );
      }
    } finally {
      this.isFlushing = false;
      if (this.pendingEvents.length > 0 && !this.flushTimer) {
        this.flushTimer = setTimeout(() => {
          this.flushTimer = null;
          void this.flushNow();
        }, FLUSH_INTERVAL_MS);
      }
    }
  }

  public getIdentity(): { sessionId: string; visitorId: string; appVersion: string } {
    return {
      sessionId: this.sessionId,
      visitorId: this.visitorId,
      appVersion: APP_VERSION,
    };
  }

  public getCurrentScreen(): UsabilityScreenId {
    return this.currentScreen;
  }
}

export const usabilityLogger = new UsabilityLogger();

export type UserFeedbackCategory = 'candid_feedback' | 'feature_request' | 'bug_report';

export interface SubmitUserFeedbackInput {
  feedbackType: UserFeedbackCategory;
  rating: number; // 0 = skipped, 1..5 = stars
  message: string;
  contact?: string;
  contextSummary?: string;
  activeScreen?: UsabilityScreenId;
}

export async function submitUserFeedback(input: SubmitUserFeedbackInput): Promise<void> {
  const cleanMessage = (input.message || '').trim().slice(0, 3500);
  if (cleanMessage.length < 3) {
    throw new Error('Please enter at least a few words of feedback before submitting.');
  }
  if (typeof window !== 'undefined' && navigator.onLine === false) {
    throw new Error('You appear to be offline. Please reconnect to the internet and try again.');
  }

  const { sessionId, visitorId, appVersion } = usabilityLogger.getIdentity();
  const vw =
    typeof window !== 'undefined'
      ? Math.max(100, Math.min(10000, Math.round(window.innerWidth || 1280)))
      : 1280;
  const deviceType: 'desktop' | 'tablet' | 'mobile' =
    vw < 640 ? 'mobile' : vw < 1024 ? 'tablet' : 'desktop';
  const host =
    typeof window !== 'undefined'
      ? (window.location.hostname || 'unknown').slice(0, 120) || 'unknown'
      : 'unknown';
  const activeScreen: UsabilityScreenId =
    input.activeScreen || usabilityLogger.getCurrentScreen() || 'upload';
  const ratingInt = Math.max(0, Math.min(5, Math.round(Number(input.rating) || 0)));
  const cleanContact = (input.contact || '').trim().slice(0, 160);
  const cleanContext = (input.contextSummary || '').trim().slice(0, 300);
  const uaShort =
    typeof navigator !== 'undefined' ? (navigator.userAgent || '').trim().slice(0, 160) : '';

  const nowMs = Date.now();
  const feedbackId = `fb_${nowMs}_${randomHex(12)}`;
  const db = getFirestoreDb();

  await Promise.race([
    setDoc(doc(db, 'user_feedback', feedbackId), {
      session_id: sessionId.slice(0, 64),
      visitor_id: visitorId.slice(0, 64),
      app_version: appVersion.slice(0, 32),
      host,
      device_type: deviceType,
      active_screen: activeScreen,
      feedback_type: input.feedbackType,
      rating: ratingInt,
      message: cleanMessage,
      contact: cleanContact,
      context_summary: cleanContext,
      user_agent_short: uaShort,
      created_at_ms: nowMs,
      created_at: serverTimestamp(),
    }),
    new Promise<never>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new Error(
              'Feedback request timed out. Please check your internet connection or ad-blocker and try again.'
            )
          ),
        8000
      )
    ),
  ]);

  usabilityLogger.trackFunnel(
    'feedback_submitted',
    `type=${input.feedbackType};rating=${ratingInt || 'none'}`
  );
  void usabilityLogger.flushNow();
}
