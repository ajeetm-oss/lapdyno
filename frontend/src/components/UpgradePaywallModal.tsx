import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Crown,
  Download,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  useEntitlement,
  type SubscriptionTier,
  type UpgradeTrigger,
} from '../entitlements';

const TRIGGER_CONTEXT: Record<
  UpgradeTrigger,
  { headline: string; subtext: string }
> = {
  export_download: {
    headline: 'Unlock CSV Exports & Printable Dyno Sheets',
    subtext:
      'Free includes unlimited on-screen WHP pulls. Upgrade to Paid Consumer to download 50-RPM CSVs, Dynojet WinPEP8 exports, and printable Virtual Dyno Sheets—your current session stays loaded.',
  },
  torque_kpi: {
    headline: 'Unlock Wheel Torque (lb-ft) & Powerband Torque',
    subtext:
      'Upgrade to Paid Consumer to unlock Peak & Midrange Wheel Torque KPIs, 5,252-RPM dual WHP/Torque curves, and Torque Engineer ceiling tools.',
  },
  torque_curve: {
    headline: 'Unlock Dual WHP + Wheel Torque Curve & Schedule',
    subtext:
      'Paid Consumer adds the 50-RPM Wheel Torque curve, 95% confidence band, A/B torque deltas, and CSV export.',
  },
  team_torque_mode: {
    headline: 'Unlock Torque Engineer Mode & AI Target Curves',
    subtext:
      'Flat-cap torque ceiling envelopes and AI Target Torque Curves are included in Paid Consumer and Paid Business.',
  },
  ai_mode: {
    headline: 'Unlock Interactive AI Mode',
    subtext:
      'Paid Consumer adds plain-English run summaries, reading clarifications, and interactive telemetry Q&A.',
  },
  photo_aero: {
    headline: 'Unlock AI Car Photo Aero Inspection',
    subtext:
      'Upload up to 4 vehicle photos to automatically detect splitters, wings, and wide track tires with Paid Consumer.',
  },
  ai_column_map: {
    headline: 'Unlock AI Auto-Detect Column Mapping',
    subtext:
      'Manual column dropdowns are always free. Upgrade to Paid Consumer to auto-map custom ECU headers with AI.',
  },
  anticheat_gates: {
    headline: 'Unlock 6-Gate Anti-Cheat & Tamper Forensics',
    subtext:
      'Paid Business unlocks the 6-Gate Anti-Cheat Audit (TPS spoofing, corner-exit overboost, gear map skew, GPS loop check) for series officials and pro race shops.',
  },
  steward_dispute: {
    headline: 'Unlock Steward Dispute Review & Official Certificates',
    subtext:
      'Paid Business adds Steward sensitivity sweeps, protest ruling briefs, and signed NASA Class Wt/HP Compliance Certificates.',
  },
  offline_mode: {
    headline: 'Trackside Offline Mode Requires Paid Business',
    subtext:
      'Free and Consumer pulls run online via our cloud physics engine. Paid Business provisions a signed 72-hour Offline Impound Mode so tablets keep solving with zero cell signal at the scales.',
  },
  header_upgrade: {
    headline: 'Choose Your TrackDyno Plan',
    subtext:
      'Unlimited WHP physics pulls are free forever. Upgrade anytime for Torque, AI Mode, Exports, or Official Impound Compliance & Offline Mode.',
  },
};

export const UpgradePaywallModal: React.FC = () => {
  const {
    entitlement,
    upgradeModalState,
    closeUpgradeModal,
    startPlanCheckout,
    redeemStewardCode,
    signInWithGoogle,
    signInWithEmail,
  } = useEntitlement();

  const [busyTier, setBusyTier] = useState<'consumer' | 'business' | 'code' | 'auth' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showStewardCodeBox, setShowStewardCodeBox] = useState(false);
  const [stewardCode, setStewardCode] = useState('');
  const [showEmailAuth, setShowEmailAuth] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [createAccountMode, setCreateAccountMode] = useState(false);

  useEffect(() => {
    if (!upgradeModalState.open) return;
    setErrorMsg(null);
    setShowStewardCodeBox(upgradeModalState.targetTier === 'business');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeUpgradeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [upgradeModalState.open, upgradeModalState.targetTier, closeUpgradeModal]);

  if (!upgradeModalState.open) return null;

  const ctxCopy = TRIGGER_CONTEXT[upgradeModalState.trigger] || TRIGGER_CONTEXT.header_upgrade;
  const highlightBusiness = upgradeModalState.targetTier === 'business';

  const handleCheckout = async (tier: 'consumer' | 'business') => {
    setErrorMsg(null);
    setBusyTier(tier);
    try {
      await startPlanCheckout(tier);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete upgrade.');
    } finally {
      setBusyTier(null);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stewardCode.trim()) return;
    setErrorMsg(null);
    setBusyTier('code');
    try {
      await redeemStewardCode(stewardCode);
      setStewardCode('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid license code.');
    } finally {
      setBusyTier(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusyTier('auth');
    try {
      await signInWithEmail(emailInput, passwordInput, createAccountMode);
      setShowEmailAuth(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setBusyTier(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeUpgradeModal();
      }}
    >
      <div className="w-full max-w-5xl rounded-2xl border border-[#263449] bg-[#0C111B] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 sm:px-7 py-5 border-b border-[#1E293B] bg-gradient-to-r from-[#111927] to-[#0B1019] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
              <Crown className="w-3.5 h-3.5" />
              TrackDyno Plans &amp; Access
            </div>
            <h2 id="paywall-modal-title" className="text-xl sm:text-2xl font-bold text-white">
              {ctxCopy.headline}
            </h2>
            <p className="text-sm text-slate-300 max-w-3xl">{ctxCopy.subtext}</p>
          </div>
          <button
            type="button"
            onClick={closeUpgradeModal}
            aria-label="Close upgrade dialog"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mx-5 sm:mx-7 mt-4 rounded-lg border border-red-500/45 bg-red-950/50 px-4 py-2.5 text-sm text-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* 3-Tier Cards */}
        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Tier 1: Free */}
          <div className="rounded-xl border border-[#223044] bg-[#0F1623] p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-100">1. Free</h3>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  WHP Only
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-mono font-bold text-white">$0</span>
                <span className="text-xs text-slate-400">/ forever</span>
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Full server-calibrated WHP physics &amp; unlimited telemetry pulls online.
              </p>
              <ul className="mt-4 space-y-2 text-xs sm:text-sm text-slate-300">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Unlimited pulls (.XRK, .XRZ, .VBO, .CSV, .ZIP)</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>50-RPM Wheel HP curve &amp; SAE / STD / DIN weather</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Track GPS grade map &amp; manual column mapper</span>
                </li>
                <li className="flex items-start gap-2 text-slate-500">
                  <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>No CSV / PDF downloads, Torque, or AI Mode</span>
                </li>
              </ul>
            </div>

            <div className="mt-6">
              <button
                type="button"
                disabled
                className="w-full py-2.5 px-4 rounded-lg border border-slate-700 bg-slate-800/50 text-xs font-semibold text-slate-400"
              >
                {entitlement.tier === 'free' ? 'Current Plan' : 'Included'}
              </button>
            </div>
          </div>

          {/* Tier 2: Paid Consumer */}
          <div
            className={`rounded-xl p-5 flex flex-col justify-between border ${
              !highlightBusiness
                ? 'border-sky-400/70 bg-gradient-to-b from-[#132036] to-[#0E1625] ring-1 ring-sky-400/30'
                : 'border-[#26364D] bg-[#101827]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-sky-200">2. Paid Consumer</h3>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200">
                  Drivers &amp; Tuners
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-mono font-bold text-white">$19</span>
                <span className="text-xs text-slate-400">/ month</span>
              </div>
              <p className="mt-2 text-xs text-slate-300">
                Everything in Free, plus full Wheel Torque, AI Mode, and CSV / Dyno Sheet exports.
              </p>
              <ul className="mt-4 space-y-2 text-xs sm:text-sm text-slate-200">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Wheel Torque (lb-ft)</strong> KPIs, 5,252-RPM dual chart &amp;{' '}
                    <strong>Torque Engineer Mode</strong>
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>AI Mode</strong> (Run Summaries, Clarifications, Q&amp;A &amp; Photo Aero)
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Download className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Export &amp; Download</strong> (50-RPM CSV, WinPEP8 CSV &amp; Printable Dyno Sheet)
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-6">
              {entitlement.tier === 'consumer' || entitlement.tier === 'business' ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-2.5 px-4 rounded-lg border border-sky-500/40 bg-sky-500/15 text-xs font-semibold text-sky-200"
                >
                  {entitlement.tier === 'consumer' ? 'Active Plan' : 'Included in Business'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyTier !== null}
                  onClick={() => void handleCheckout('consumer')}
                  className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer transition-colors flex items-center justify-center gap-2"
                >
                  {busyTier === 'consumer' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {entitlement.billingMode === 'stripe_live'
                    ? 'Upgrade to Consumer ($19/mo)'
                    : 'Unlock Consumer Pro (Sandbox)'}
                </button>
              )}
            </div>
          </div>

          {/* Tier 3: Paid Business */}
          <div
            className={`rounded-xl p-5 flex flex-col justify-between border ${
              highlightBusiness
                ? 'border-amber-400/75 bg-gradient-to-b from-[#231B10] to-[#111622] ring-1 ring-amber-400/35'
                : 'border-[#2D3B4E] bg-[#101827]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-amber-200">3. Paid Business</h3>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200">
                  Series &amp; Pro Shops
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-mono font-bold text-white">$79</span>
                <span className="text-xs text-slate-400">/ month</span>
              </div>
              <p className="mt-2 text-xs text-slate-300">
                Tailored compliance auditing, official reporting, and zero-signal paddock offline mode.
              </p>
              <ul className="mt-4 space-y-2 text-xs sm:text-sm text-slate-200">
                <li className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>6-Gate Anti-Cheat Audit</strong> (TPS spoof, exit overboost, gear map skew, GPS loop)
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Steward Dispute AI</strong> &amp; Official Signed Class Compliance PDFs
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>72-Hour Offline Impound Mode</strong> for zero-connectivity track scales
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-6 space-y-2">
              {entitlement.tier === 'business' ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-2.5 px-4 rounded-lg border border-amber-500/40 bg-amber-500/15 text-xs font-semibold text-amber-200"
                >
                  Active Business Plan
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busyTier !== null}
                    onClick={() => void handleCheckout('business')}
                    className="w-full py-2.5 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer transition-colors flex items-center justify-center gap-2"
                  >
                    {busyTier === 'business' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    {entitlement.billingMode === 'stripe_live'
                      ? 'Upgrade to Business ($79/mo)'
                      : 'Unlock Business (Sandbox)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStewardCodeBox((v) => !v)}
                    className="w-full text-xs text-amber-300/90 hover:text-amber-200 underline cursor-pointer py-1"
                  >
                    Have a NASA Region / Steward License Code?
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Steward Code & Optional Account Sign-In Footer */}
        <div className="px-5 sm:px-7 py-4 border-t border-[#1E293B] bg-[#090D14] flex flex-col gap-3">
          {showStewardCodeBox && entitlement.tier !== 'business' && (
            <form onSubmit={handleRedeem} className="flex flex-wrap items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-400 shrink-0" />
              <input
                type="text"
                value={stewardCode}
                onChange={(e) => setStewardCode(e.target.value)}
                placeholder={
                  entitlement.billingMode === 'sandbox_preview'
                    ? 'Enter license code (try NASA-OFFICIAL-2026)'
                    : 'Enter Organization / Steward license code'
                }
                className="flex-1 min-w-[220px] rounded-lg border border-[#2C3A4E] bg-[#0F1623] px-3 py-1.5 text-sm text-white font-mono"
              />
              <button
                type="submit"
                disabled={busyTier !== null || !stewardCode.trim()}
                className="px-4 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-semibold hover:bg-amber-500/30 cursor-pointer"
              >
                {busyTier === 'code' ? 'Verifying...' : 'Redeem Code'}
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <div>
              {entitlement.authenticated && entitlement.email ? (
                <span>
                  Signed in as <strong className="text-slate-200">{entitlement.email}</strong>
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span>Already subscribed?</span>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle().catch((e) => setErrorMsg(String(e.message || e)))}
                    className="text-sky-300 hover:text-sky-200 underline cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                  <span>&bull;</span>
                  <button
                    type="button"
                    onClick={() => setShowEmailAuth((v) => !v)}
                    className="text-sky-300 hover:text-sky-200 underline cursor-pointer"
                  >
                    Email / Password
                  </button>
                </div>
              )}
            </div>
            <span>
              {entitlement.billingMode === 'sandbox_preview'
                ? 'Sandbox Mode Active — instant local plan testing enabled'
                : 'Secured by Firebase Auth & Stripe Billing'}
            </span>
          </div>

          {showEmailAuth && (
            <form onSubmit={handleEmailSubmit} className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="Email address"
                className="rounded-lg border border-[#2C3A4E] bg-[#0F1623] px-3 py-1.5 text-xs text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Password (6+ chars)"
                className="rounded-lg border border-[#2C3A4E] bg-[#0F1623] px-3 py-1.5 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busyTier === 'auth'}
                className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {createAccountMode ? 'Create Account' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => setCreateAccountMode((v) => !v)}
                className="text-xs text-slate-400 underline cursor-pointer"
              >
                {createAccountMode ? 'Have an account? Sign in' : 'Need an account? Register'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const PlanStatusHeaderBar: React.FC = () => {
  const {
    entitlement,
    previewTierOverride,
    setPreviewTierOverride,
    setSimulateOffline,
    openUpgradeModal,
    openBillingPortalOrReset,
    activateOfflineImpoundLease,
    deactivateOfflineImpoundLease,
    signOutUser,
  } = useEntitlement();

  const [leaseBusy, setLeaseBusy] = useState(false);
  const [leaseErr, setLeaseErr] = useState<string | null>(null);

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  const handleToggleOfflineLease = async () => {
    setLeaseErr(null);
    if (entitlement.tier !== 'business') {
      openUpgradeModal('business', 'offline_mode');
      return;
    }
    setLeaseBusy(true);
    try {
      if (entitlement.offlineLeaseActive) {
        await deactivateOfflineImpoundLease();
      } else {
        await activateOfflineImpoundLease();
      }
    } catch (err) {
      setLeaseErr(err instanceof Error ? err.message : 'Offline lease failed');
    } finally {
      setLeaseBusy(false);
    }
  };

  const tierBadge =
    entitlement.tier === 'business'
      ? {
          label: 'BUSINESS • OFFICIAL',
          cls: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
        }
      : entitlement.tier === 'consumer'
      ? {
          label: 'CONSUMER PRO',
          cls: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
        }
      : {
          label: 'FREE • WHP ONLY',
          cls: 'bg-slate-800 border-slate-600 text-slate-200',
        };

  return (
    <div className="w-full border-b border-[#1A2332] bg-[#070A10] px-3 sm:px-6 py-2">
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Left: Active Plan Status + Upgrade / Offline Lease Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 font-mono font-bold px-2.5 py-0.5 rounded-full border ${tierBadge.cls}`}
          >
            <Crown className="w-3 h-3" />
            {tierBadge.label}
          </span>

          {entitlement.tier === 'free' && (
            <button
              type="button"
              onClick={() => openUpgradeModal('consumer', 'header_upgrade')}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 font-semibold cursor-pointer transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              Upgrade (Torque, AI &amp; Exports)
            </button>
          )}

          {entitlement.tier === 'consumer' && (
            <button
              type="button"
              onClick={() => openUpgradeModal('business', 'header_upgrade')}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 font-semibold cursor-pointer transition-colors"
            >
              <ShieldCheck className="w-3 h-3" />
              Upgrade to Business (6-Gate &amp; Offline)
            </button>
          )}

          {/* Offline Impound Lease Button (Active on Business, Upgrade Trigger on Free/Consumer) */}
          <button
            type="button"
            disabled={leaseBusy}
            onClick={() => void handleToggleOfflineLease()}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-medium cursor-pointer transition-colors ${
              entitlement.offlineLeaseActive
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-[#101724] border-[#263448] text-slate-300 hover:border-amber-400/50'
            }`}
            title="Paid Business: Caches a signed 72-hour offline solver lease for zero-signal trackside impound scales"
          >
            {leaseBusy ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : entitlement.offlineLeaseActive ? (
              <WifiOff className="w-3 h-3 text-emerald-300" />
            ) : (
              <Lock className="w-3 h-3 text-amber-300" />
            )}
            <span>
              {entitlement.offlineLeaseActive ? '72h Offline Ready' : 'Offline Mode'}
            </span>
          </button>

          {leaseErr && <span className="text-red-300 font-mono">{leaseErr}</span>}
        </div>

        {/* Right: Local Dev Tier Switcher + Manage/Sign Out */}
        <div className="flex flex-wrap items-center gap-2">
          {isLocalHost && (
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-[#243246] bg-[#0D131F] px-2 py-0.5"
              title="Local Sandbox Preview: Flip tiers instantly to test paywall locks, server redaction, and offline mode"
            >
              <span className="text-[11px] font-mono text-slate-400 mr-1">Preview:</span>
              {(['free', 'consumer', 'business'] as SubscriptionTier[]).map((t) => {
                const active = entitlement.tier === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setPreviewTierOverride(t)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono uppercase cursor-pointer ${
                      active
                        ? 'bg-sky-500/25 text-sky-200 font-bold border border-sky-400/40'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
              <span className="text-slate-700">|</span>
              <button
                type="button"
                onClick={() => setSimulateOffline(!entitlement.simulateOffline)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono cursor-pointer ${
                  entitlement.simulateOffline
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-400/40 font-bold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {entitlement.simulateOffline ? (
                  <>
                    <WifiOff className="w-3 h-3" /> Sim Offline
                  </>
                ) : (
                  <>
                    <Wifi className="w-3 h-3" /> Online
                  </>
                )}
              </button>
              {previewTierOverride && (
                <button
                  type="button"
                  onClick={() => setPreviewTierOverride(null)}
                  className="text-[10px] text-slate-500 hover:text-slate-300 ml-1 cursor-pointer"
                  title="Clear preview override"
                >
                  reset
                </button>
              )}
            </div>
          )}

          {entitlement.tier !== 'free' && !previewTierOverride && (
            <button
              type="button"
              onClick={() => void openBillingPortalOrReset()}
              className="text-slate-400 hover:text-slate-200 underline cursor-pointer"
            >
              {entitlement.billingMode === 'stripe_live' ? 'Manage Billing' : 'Reset Sandbox Plan'}
            </button>
          )}

          {entitlement.authenticated && !previewTierOverride && (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              Sign Out
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
