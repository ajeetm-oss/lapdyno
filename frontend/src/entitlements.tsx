import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { FIREBASE_WEB_CONFIG } from './firebaseRuntimeAi';
import { usabilityLogger } from './usageTelemetry';

export type SubscriptionTier = 'free' | 'consumer' | 'business';

export const TIER_RANK: Record<SubscriptionTier, number> = {
  free: 0,
  consumer: 1,
  business: 2,
};

export type UpgradeTrigger =
  | 'export_download'
  | 'torque_kpi'
  | 'torque_curve'
  | 'team_torque_mode'
  | 'ai_mode'
  | 'photo_aero'
  | 'ai_column_map'
  | 'anticheat_gates'
  | 'steward_dispute'
  | 'offline_mode'
  | 'header_upgrade';

export interface EntitlementState {
  authenticated: boolean;
  uid: string | null;
  email: string | null;
  tier: SubscriptionTier;
  status: 'free' | 'active' | 'trialing' | 'past_due' | 'canceled';
  validUntilMs: number | null;
  orgId: string | null;
  billingMode: 'stripe_live' | 'sandbox_preview';
  offlineLeaseActive: boolean;
  offlineLeaseExpiresAtMs: number | null;
  simulateOffline: boolean;
}

export interface BusinessOfflineEngineModule {
  analyzeOfflinePreset: (params: unknown) => unknown;
  parseAndSolveUploadedFile: (file: File, params: unknown) => Promise<unknown>;
  recomputeSessionWithParams: (base: unknown, params: unknown) => unknown;
  clearLastUploadedSession: () => void;
}

const SANDBOX_UID_KEY = 'trackdyno_sandbox_uid_v1';
const PREVIEW_TIER_KEY = 'trackdyno_preview_tier_v1';
const OFFLINE_IDB_NAME = 'trackdyno_business_offline_db';
const OFFLINE_IDB_STORE = 'leases';
const OFFLINE_LEASE_RECORD_ID = 'active_business_lease';

interface StoredOfflineLease {
  lease_token: string;
  issued_at_ms: number;
  expires_at_ms: number;
  solver_bundle_mjs: string;
}

let currentIdToken: string | null = null;
let currentPreviewTier: SubscriptionTier | null = readInitialPreviewTier();
let currentSimulateOffline = false;
let cachedOfflineModule: BusinessOfflineEngineModule | null = null;

function readInitialPreviewTier(): SubscriptionTier | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (!isLocal) return null;
  try {
    const v = window.localStorage.getItem(PREVIEW_TIER_KEY);
    if (v === 'free' || v === 'consumer' || v === 'business') return v;
  } catch {
    // ignore storage error
  }
  return null;
}

function getOrCreateSandboxUid(): string {
  if (typeof window === 'undefined') return 'srv_sandbox';
  try {
    const existing = window.localStorage.getItem(SANDBOX_UID_KEY);
    if (existing && existing.length >= 8) return existing;
    const next = `sb_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(SANDBOX_UID_KEY, next);
    return next;
  } catch {
    return 'sb_ephemeral';
  }
}

function getFirebaseAppInstance(): FirebaseApp {
  const existing = getApps();
  return existing.length > 0 ? existing[0] : initializeApp(FIREBASE_WEB_CONFIG);
}

export function isEffectivelyOffline(): boolean {
  if (currentSimulateOffline) return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  return false;
}

export function getAuthRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'X-TrackDyno-Sandbox-Uid': getOrCreateSandboxUid(),
  };
  if (currentIdToken) {
    headers['Authorization'] = `Bearer ${currentIdToken}`;
  }
  if (currentPreviewTier) {
    headers['X-TrackDyno-Preview-Tier'] = currentPreviewTier;
  }
  return headers;
}

function openOfflineLeaseDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(OFFLINE_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(OFFLINE_IDB_STORE)) {
        db.createObjectStore(OFFLINE_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function readStoredOfflineLease(): Promise<StoredOfflineLease | null> {
  try {
    const db = await openOfflineLeaseDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(OFFLINE_IDB_STORE, 'readonly');
      const req = tx.objectStore(OFFLINE_IDB_STORE).get(OFFLINE_LEASE_RECORD_ID);
      req.onsuccess = () => {
        const val = req.result as StoredOfflineLease | undefined;
        if (!val || typeof val.expires_at_ms !== 'number' || Date.now() >= val.expires_at_ms) {
          resolve(null);
          return;
        }
        resolve(val);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function writeStoredOfflineLease(lease: StoredOfflineLease): Promise<void> {
  const db = await openOfflineLeaseDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
    tx.objectStore(OFFLINE_IDB_STORE).put(lease, OFFLINE_LEASE_RECORD_ID);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteStoredOfflineLease(): Promise<void> {
  try {
    const db = await openOfflineLeaseDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(OFFLINE_IDB_STORE, 'readwrite');
      tx.objectStore(OFFLINE_IDB_STORE).delete(OFFLINE_LEASE_RECORD_ID);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  cachedOfflineModule = null;
}

export async function getAuthorizedBusinessOfflineEngine(): Promise<BusinessOfflineEngineModule | null> {
  const stored = await readStoredOfflineLease();
  if (!stored || !stored.solver_bundle_mjs) return null;
  if (cachedOfflineModule) return cachedOfflineModule;

  const blob = new Blob([stored.solver_bundle_mjs], { type: 'text/javascript' });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const mod = (await import(/* @vite-ignore */ blobUrl)) as BusinessOfflineEngineModule;
    cachedOfflineModule = mod;
    return mod;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export interface EntitlementContextValue {
  entitlement: EntitlementState;
  hasTier: (minTier: SubscriptionTier) => boolean;
  previewTierOverride: SubscriptionTier | null;
  setPreviewTierOverride: (tier: SubscriptionTier | null) => void;
  setSimulateOffline: (offline: boolean) => void;
  refreshEntitlement: () => Promise<void>;
  upgradeModalState: {
    open: boolean;
    targetTier: 'consumer' | 'business';
    trigger: UpgradeTrigger;
  };
  openUpgradeModal: (targetTier: 'consumer' | 'business', trigger: UpgradeTrigger) => void;
  closeUpgradeModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string, createNew: boolean) => Promise<void>;
  signOutUser: () => Promise<void>;
  startPlanCheckout: (targetTier: 'consumer' | 'business') => Promise<void>;
  redeemStewardCode: (code: string) => Promise<void>;
  openBillingPortalOrReset: () => Promise<void>;
  activateOfflineImpoundLease: () => Promise<void>;
  deactivateOfflineImpoundLease: () => Promise<void>;
}

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

export const EntitlementProvider: React.FC<{
  children: React.ReactNode;
  onTierChanged?: (newTier: SubscriptionTier) => void;
}> = ({ children, onTierChanged }) => {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [previewTier, setPreviewTierState] = useState<SubscriptionTier | null>(currentPreviewTier);
  const [simOffline, setSimOfflineState] = useState<boolean>(false);
  const [serverEnt, setServerEnt] = useState<{
    authenticated: boolean;
    uid: string | null;
    email: string | null;
    tier: SubscriptionTier;
    status: EntitlementState['status'];
    validUntilMs: number | null;
    orgId: string | null;
    billingMode: EntitlementState['billingMode'];
  }>({
    authenticated: false,
    uid: null,
    email: null,
    tier: 'free',
    status: 'free',
    validUntilMs: null,
    orgId: null,
    billingMode: 'sandbox_preview',
  });

  const [offlineLeaseExpiresAtMs, setOfflineLeaseExpiresAtMs] = useState<number | null>(null);
  const [upgradeModalState, setUpgradeModalState] = useState<{
    open: boolean;
    targetTier: 'consumer' | 'business';
    trigger: UpgradeTrigger;
  }>({
    open: false,
    targetTier: 'consumer',
    trigger: 'header_upgrade',
  });

  const refreshEntitlement = useCallback(async () => {
    const storedLease = await readStoredOfflineLease();
    setOfflineLeaseExpiresAtMs(storedLease ? storedLease.expires_at_ms : null);

    if (isEffectivelyOffline()) {
      if (storedLease) {
        setServerEnt((prev) => ({
          ...prev,
          authenticated: true,
          tier: 'business',
          status: 'active',
        }));
      }
      return;
    }

    try {
      const res = await fetch('/api/billing/me', {
        headers: getAuthRequestHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      const nextTier: SubscriptionTier =
        data.tier === 'consumer' || data.tier === 'business' ? data.tier : 'free';
      setServerEnt((prev) => {
        if (prev.tier !== nextTier && onTierChanged) {
          onTierChanged(nextTier);
        }
        return {
          authenticated: Boolean(data.authenticated),
          uid: data.uid || null,
          email: data.email || null,
          tier: nextTier,
          status: data.status || 'free',
          validUntilMs: data.valid_until_ms || null,
          orgId: data.org_id || null,
          billingMode: data.billing_mode === 'stripe_live' ? 'stripe_live' : 'sandbox_preview',
        };
      });
    } catch {
      // If offline with valid Business lease, preserve business tier
      if (storedLease) {
        setServerEnt((prev) => ({
          ...prev,
          authenticated: true,
          tier: 'business',
          status: 'active',
        }));
      }
    }
  }, [onTierChanged]);

  useEffect(() => {
    let unsub = () => {};
    try {
      const auth = getAuth(getFirebaseAppInstance());
      unsub = onAuthStateChanged(auth, async (u) => {
        setFbUser(u);
        currentIdToken = u ? await u.getIdToken() : null;
        void refreshEntitlement();
      });
    } catch {
      void refreshEntitlement();
    }
    return () => unsub();
  }, [refreshEntitlement]);

  const setPreviewTierOverride = useCallback(
    (next: SubscriptionTier | null) => {
      currentPreviewTier = next;
      setPreviewTierState(next);
      try {
        if (next) window.localStorage.setItem(PREVIEW_TIER_KEY, next);
        else window.localStorage.removeItem(PREVIEW_TIER_KEY);
      } catch {
        // ignore
      }
      void refreshEntitlement();
    },
    [refreshEntitlement]
  );

  const setSimulateOffline = useCallback(
    (offline: boolean) => {
      currentSimulateOffline = offline;
      setSimOfflineState(offline);
      if (!offline) {
        void refreshEntitlement();
      }
    },
    [refreshEntitlement]
  );

  const effectiveTier: SubscriptionTier = previewTier ?? serverEnt.tier;

  const entitlement: EntitlementState = useMemo(
    () => ({
      authenticated: Boolean(fbUser) || serverEnt.authenticated,
      uid: fbUser?.uid || serverEnt.uid,
      email: fbUser?.email || serverEnt.email,
      tier: effectiveTier,
      status: effectiveTier === 'free' ? 'free' : serverEnt.status === 'free' ? 'active' : serverEnt.status,
      validUntilMs: serverEnt.validUntilMs,
      orgId: serverEnt.orgId,
      billingMode: serverEnt.billingMode,
      offlineLeaseActive:
        effectiveTier === 'business' &&
        offlineLeaseExpiresAtMs !== null &&
        offlineLeaseExpiresAtMs > Date.now(),
      offlineLeaseExpiresAtMs,
      simulateOffline: simOffline,
    }),
    [fbUser, serverEnt, effectiveTier, offlineLeaseExpiresAtMs, simOffline]
  );

  const hasTier = useCallback(
    (minTier: SubscriptionTier) => TIER_RANK[entitlement.tier] >= TIER_RANK[minTier],
    [entitlement.tier]
  );

  const openUpgradeModal = useCallback(
    (targetTier: 'consumer' | 'business', trigger: UpgradeTrigger) => {
      usabilityLogger.trackFunnel('paywall_upgrade_modal_opened', `${trigger}->${targetTier}`);
      setUpgradeModalState({ open: true, targetTier, trigger });
    },
    []
  );

  const closeUpgradeModal = useCallback(() => {
    setUpgradeModalState((prev) => ({ ...prev, open: false }));
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const auth = getAuth(getFirebaseAppInstance());
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    currentIdToken = await cred.user.getIdToken();
    await refreshEntitlement();
  }, [refreshEntitlement]);

  const signInWithEmail = useCallback(
    async (email: string, password: string, createNew: boolean) => {
      const auth = getAuth(getFirebaseAppInstance());
      const cred = createNew
        ? await createUserWithEmailAndPassword(auth, email.trim(), password)
        : await signInWithEmailAndPassword(auth, email.trim(), password);
      currentIdToken = await cred.user.getIdToken();
      await refreshEntitlement();
    },
    [refreshEntitlement]
  );

  const signOutUser = useCallback(async () => {
    try {
      const auth = getAuth(getFirebaseAppInstance());
      await signOut(auth);
    } catch {
      // ignore
    }
    currentIdToken = null;
    setPreviewTierOverride(null);
    await deleteStoredOfflineLease();
    setOfflineLeaseExpiresAtMs(null);
    await refreshEntitlement();
  }, [refreshEntitlement, setPreviewTierOverride]);

  const startPlanCheckout = useCallback(
    async (targetTier: 'consumer' | 'business') => {
      usabilityLogger.trackFunnel('paywall_checkout_started', targetTier);
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthRequestHeaders(),
        },
        body: JSON.stringify({
          target_tier: targetTier,
          success_url: `${window.location.origin}/?checkout=success&tier=${targetTier}`,
          cancel_url: `${window.location.origin}/?checkout=canceled`,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.detail || 'Unable to start checkout.');
      }
      const data = await res.json();
      if (data.mode === 'stripe_redirect' && data.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }
      if (previewTier !== null) {
        setPreviewTierOverride(null);
      }
      await refreshEntitlement();
      usabilityLogger.trackFunnel('paywall_checkout_completed', targetTier);
      setUpgradeModalState((prev) => ({ ...prev, open: false }));
    },
    [previewTier, refreshEntitlement, setPreviewTierOverride]
  );

  const redeemStewardCode = useCallback(
    async (code: string) => {
      const res = await fetch('/api/billing/redeem-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthRequestHeaders(),
        },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.detail || 'Invalid license code.');
      }
      if (previewTier !== null) {
        setPreviewTierOverride(null);
      }
      await refreshEntitlement();
      usabilityLogger.trackFunnel('paywall_steward_code_redeemed', 'business');
      setUpgradeModalState((prev) => ({ ...prev, open: false }));
    },
    [previewTier, refreshEntitlement, setPreviewTierOverride]
  );

  const openBillingPortalOrReset = useCallback(async () => {
    const res = await fetch('/api/billing/portal', {
      method: 'POST',
      headers: getAuthRequestHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.portal_url) {
        window.location.href = data.portal_url;
        return;
      }
    }
    setPreviewTierOverride(null);
    await deleteStoredOfflineLease();
    setOfflineLeaseExpiresAtMs(null);
    await refreshEntitlement();
  }, [refreshEntitlement, setPreviewTierOverride]);

  const activateOfflineImpoundLease = useCallback(async () => {
    const res = await fetch('/api/business/offline-lease', {
      method: 'POST',
      headers: getAuthRequestHeaders(),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.detail || 'Paid Business plan required to provision Offline Impound Mode.');
    }
    const lease = (await res.json()) as StoredOfflineLease;
    await writeStoredOfflineLease(lease);
    cachedOfflineModule = null;
    setOfflineLeaseExpiresAtMs(lease.expires_at_ms);
    usabilityLogger.trackFunnel('business_offline_lease_provisioned', '72h');
  }, []);

  const deactivateOfflineImpoundLease = useCallback(async () => {
    await deleteStoredOfflineLease();
    setOfflineLeaseExpiresAtMs(null);
    setSimulateOffline(false);
  }, [setSimulateOffline]);

  const ctxValue: EntitlementContextValue = {
    entitlement,
    hasTier,
    previewTierOverride: previewTier,
    setPreviewTierOverride,
    setSimulateOffline,
    refreshEntitlement,
    upgradeModalState,
    openUpgradeModal,
    closeUpgradeModal,
    signInWithGoogle,
    signInWithEmail,
    signOutUser,
    startPlanCheckout,
    redeemStewardCode,
    openBillingPortalOrReset,
    activateOfflineImpoundLease,
    deactivateOfflineImpoundLease,
  };

  return <EntitlementContext.Provider value={ctxValue}>{children}</EntitlementContext.Provider>;
};

export function useEntitlement(): EntitlementContextValue {
  const ctx = useContext(EntitlementContext);
  if (!ctx) {
    throw new Error('useEntitlement must be used inside <EntitlementProvider>');
  }
  return ctx;
}
