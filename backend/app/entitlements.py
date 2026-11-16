"""
Entitlement, Authentication, Stripe Billing, Offline Lease, and Tier Redaction Engine.

Implements the 3-tier access model for NASA TrackDyno:
  1. 'free'     — Unlimited WHP-only pulls (no torque fields, no exports, no AI, no 6-gate anti-cheat, online-only)
  2. 'consumer' — Adds Wheel Torque (lb-ft) + Team Torque Mode, Consumer AI Mode, and CSV / Personal Dyno Sheet exports
  3. 'business' — Adds 6-Gate Anti-Cheat Audit, Steward Dispute AI, Official Compliance Certificates, and 72h Offline Mode
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional, Tuple

from fastapi import Header, HTTPException, Request
from pydantic import BaseModel

from .models import AnalysisResponse

SubscriptionTier = Literal["free", "consumer", "business"]

TIER_RANK: Dict[SubscriptionTier, int] = {
    "free": 0,
    "consumer": 1,
    "business": 2,
}

FIREBASE_PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID", "trackdyno-cf096")
FIREBASE_WEB_API_KEY = os.environ.get(
    "FIREBASE_WEB_API_KEY", "AIzaSyCt9SJF5WOS3R5aiZmIjcd8dkTKJzG0Zh0"
)

IS_PRODUCTION = os.environ.get("TRACKDYNO_ENV", "development").lower() == "production"
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "").strip()
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "").strip()
STRIPE_PRICE_CONSUMER = os.environ.get("STRIPE_PRICE_CONSUMER", "").strip()
STRIPE_PRICE_BUSINESS = os.environ.get("STRIPE_PRICE_BUSINESS", "").strip()

# Sandbox billing is enabled automatically during local development when Stripe keys are not configured,
# and strictly disabled in production unless explicitly overridden.
SANDBOX_BILLING_ENABLED = (
    os.environ.get("TRACKDYNO_SANDBOX_BILLING", "0" if IS_PRODUCTION else "1") == "1"
    and not IS_PRODUCTION
)

LEASE_HMAC_SECRET = os.environ.get(
    "TRACKDYNO_LEASE_SECRET", "dev-only-trackdyno-offline-lease-secret-change-in-prod"
).encode("utf-8")

OFFLINE_LEASE_DURATION_MS = 72 * 3600 * 1000  # 72-hour race-weekend lease

DEFAULT_BUSINESS_CODES = (
    set(
        c.strip().upper()
        for c in os.environ.get("TRACKDYNO_BUSINESS_CODES", "").split(",")
        if c.strip()
    )
    if IS_PRODUCTION
    else {"NASA-OFFICIAL-2026", "STEWARD-PRO-2026"}
)

LOCAL_ENTITLEMENTS_PATH = Path(__file__).resolve().parent.parent / ".entitlements_local.json"

# Short-lived cache for verified Firebase ID tokens: token_hash -> (uid, email, expires_epoch_s)
_TOKEN_CACHE: Dict[str, Tuple[str, str, float]] = {}


class EntitlementStatusResponse(BaseModel):
    authenticated: bool
    uid: Optional[str] = None
    email: Optional[str] = None
    tier: SubscriptionTier = "free"
    status: Literal["free", "active", "trialing", "past_due", "canceled"] = "free"
    valid_until_ms: Optional[int] = None
    org_id: Optional[str] = None
    offline_lease_eligible: bool = False
    billing_mode: Literal["stripe_live", "sandbox_preview"] = "sandbox_preview"


class CheckoutSessionRequest(BaseModel):
    target_tier: Literal["consumer", "business"]
    success_url: Optional[str] = None
    cancel_url: Optional[str] = None


class CheckoutSessionResponse(BaseModel):
    mode: Literal["stripe_redirect", "sandbox_activated"]
    checkout_url: Optional[str] = None
    entitlement: Optional[EntitlementStatusResponse] = None


class RedeemCodeRequest(BaseModel):
    code: str


class OfflineLeaseResponse(BaseModel):
    lease_token: str
    tier: Literal["business"] = "business"
    issued_at_ms: int
    expires_at_ms: int
    solver_bundle_mjs: str


def _load_local_store() -> Dict[str, Dict[str, Any]]:
    if not LOCAL_ENTITLEMENTS_PATH.is_file():
        return {}
    try:
        return json.loads(LOCAL_ENTITLEMENTS_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save_local_store(store: Dict[str, Dict[str, Any]]) -> None:
    try:
        LOCAL_ENTITLEMENTS_PATH.write_text(
            json.dumps(store, indent=2, sort_keys=True), encoding="utf-8"
        )
    except Exception:
        pass


def set_user_entitlement(
    uid: str,
    tier: SubscriptionTier,
    status: str = "active",
    email: Optional[str] = None,
    valid_until_ms: Optional[int] = None,
    stripe_customer_id: Optional[str] = None,
    org_id: Optional[str] = None,
) -> Dict[str, Any]:
    store = _load_local_store()
    existing = store.get(uid, {})
    record = {
        **existing,
        "uid": uid,
        "email": email or existing.get("email"),
        "tier": tier,
        "status": status,
        "valid_until_ms": valid_until_ms,
        "stripe_customer_id": stripe_customer_id or existing.get("stripe_customer_id"),
        "org_id": org_id or existing.get("org_id"),
        "updated_at_ms": int(time.time() * 1000),
    }
    store[uid] = record
    _save_local_store(store)
    return record


def get_user_entitlement_record(uid: str) -> Optional[Dict[str, Any]]:
    store = _load_local_store()
    rec = store.get(uid)
    if not rec:
        return None
    valid_until = rec.get("valid_until_ms")
    now_ms = int(time.time() * 1000)
    if isinstance(valid_until, (int, float)) and valid_until > 0 and now_ms > valid_until:
        rec["tier"] = "free"
        rec["status"] = "canceled"
    return rec


def verify_firebase_id_token(id_token: str) -> Optional[Tuple[str, str]]:
    """Verify a Firebase Auth ID token via Identity Toolkit accounts:lookup."""
    tok = id_token.strip()
    if not tok:
        return None
    tok_hash = hashlib.sha256(tok.encode("utf-8")).hexdigest()
    now = time.time()
    cached = _TOKEN_CACHE.get(tok_hash)
    if cached and cached[2] > now:
        return cached[0], cached[1]

    url = f"https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={FIREBASE_WEB_API_KEY}"
    body = json.dumps({"idToken": tok}).encode("utf-8")
    req = urllib.request.Request(
        url, data=body, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        users = payload.get("users") or []
        if not users:
            return None
        u0 = users[0]
        uid = str(u0.get("localId") or "")
        email = str(u0.get("email") or "")
        if not uid:
            return None
        _TOKEN_CACHE[tok_hash] = (uid, email, now + 300.0)
        return uid, email
    except Exception:
        return None


def resolve_entitlement(
    authorization: Optional[str] = Header(default=None),
    x_trackdyno_preview_tier: Optional[str] = Header(default=None),
    x_trackdyno_sandbox_uid: Optional[str] = Header(default=None),
) -> EntitlementStatusResponse:
    """Resolve caller authentication & active subscription tier."""
    billing_mode: Literal["stripe_live", "sandbox_preview"] = (
        "stripe_live" if (STRIPE_SECRET_KEY and STRIPE_PRICE_CONSUMER) else "sandbox_preview"
    )

    uid: Optional[str] = None
    email: Optional[str] = None

    if authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization[7:].strip()
        verified = verify_firebase_id_token(raw_token)
        if verified:
            uid, email = verified

    # Local-only sandbox session fallback when testing without live Stripe keys
    if not uid and SANDBOX_BILLING_ENABLED and x_trackdyno_sandbox_uid:
        clean_sb = x_trackdyno_sandbox_uid.strip()[:64]
        if clean_sb:
            uid = f"sandbox_{clean_sb}"
            email = "sandbox-driver@trackdyno.local"

    # Explicit local preview tier override (strictly disabled in production)
    if SANDBOX_BILLING_ENABLED and x_trackdyno_preview_tier in ("free", "consumer", "business"):
        preview_tier = x_trackdyno_preview_tier  # type: ignore[assignment]
        return EntitlementStatusResponse(
            authenticated=bool(uid) or preview_tier != "free",
            uid=uid or "preview_local_user",
            email=email or "preview@trackdyno.local",
            tier=preview_tier,
            status="active" if preview_tier != "free" else "free",
            valid_until_ms=None,
            org_id="nasa_norcal_preview" if preview_tier == "business" else None,
            offline_lease_eligible=(preview_tier == "business"),
            billing_mode=billing_mode,
        )

    if not uid:
        return EntitlementStatusResponse(
            authenticated=False,
            tier="free",
            status="free",
            offline_lease_eligible=False,
            billing_mode=billing_mode,
        )

    rec = get_user_entitlement_record(uid)
    if not rec:
        return EntitlementStatusResponse(
            authenticated=True,
            uid=uid,
            email=email,
            tier="free",
            status="free",
            offline_lease_eligible=False,
            billing_mode=billing_mode,
        )

    tier_val = rec.get("tier", "free")
    tier: SubscriptionTier = tier_val if tier_val in ("free", "consumer", "business") else "free"
    status_val = rec.get("status", "active" if tier != "free" else "free")
    if status_val not in ("free", "active", "trialing", "past_due", "canceled"):
        status_val = "active" if tier != "free" else "free"

    return EntitlementStatusResponse(
        authenticated=True,
        uid=uid,
        email=email or rec.get("email"),
        tier=tier,
        status=status_val,  # type: ignore[arg-type]
        valid_until_ms=rec.get("valid_until_ms"),
        org_id=rec.get("org_id"),
        offline_lease_eligible=(tier == "business" and status_val in ("active", "trialing")),
        billing_mode=billing_mode,
    )


def require_min_tier(ent: EntitlementStatusResponse, min_tier: SubscriptionTier) -> None:
    if TIER_RANK[ent.tier] < TIER_RANK[min_tier]:
        label = "Paid Consumer" if min_tier == "consumer" else "Paid Business"
        raise HTTPException(
            status_code=403,
            detail=f"This feature requires the {label} plan (current tier: {ent.tier}).",
        )


def redact_analysis_for_tier(
    res: AnalysisResponse, tier: SubscriptionTier
) -> AnalysisResponse:
    """
    Strip higher-tier data from API responses so Free/Consumer network payloads
    never leak Business 6-Gate Anti-Cheat results or Consumer Torque data.
    """
    if tier == "business":
        return res

    # Deep copy via Pydantic model_copy
    out = res.model_copy(deep=True)

    # Both 'free' and 'consumer' must NOT receive 6-Gate Anti-Cheat forensics or tamper verdicts
    out.anticheat_gates = []
    out.compliance.tamper_flagged = False
    out.compliance.verdict = "PASS"
    out.compliance.verdict_title = "Virtual Dyno Solve Complete"
    out.compliance.verdict_subtitle = (
        f"Solved across {out.flying_laps_count} flying laps ({out.wot_samples} WOT samples)."
    )

    if tier == "free":
        # Strip all Wheel Torque & Crank Torque fields on Free ('WHP only')
        out.compliance.peak_wtq_lbft = None
        out.compliance.peak_wtq_rpm = None
        out.compliance.avg_wtq_lbft = None

        for b in out.dyno_bins:
            b.wtq_lbft = None
            b.wtq_ci_low = None
            b.wtq_ci_high = None
            b.ctq_lbft = None
            b.gear3_wtq = None
            b.gear4_wtq = None
            b.gear5_wtq = None

        for pt in out.dyno_smooth_50rpm:
            pt.wtq_lbft = None
            pt.wtq_ci_low = None
            pt.wtq_ci_high = None
            pt.ctq_lbft = None

        for s in out.wot_scatter_samples:
            s.wtq_lbft = 0.0

    return out


def create_stripe_checkout_url(
    uid: str,
    email: Optional[str],
    target_tier: Literal["consumer", "business"],
    success_url: str,
    cancel_url: str,
) -> str:
    price_id = STRIPE_PRICE_CONSUMER if target_tier == "consumer" else STRIPE_PRICE_BUSINESS
    if not STRIPE_SECRET_KEY or not price_id:
        raise HTTPException(
            status_code=503,
            detail="Stripe API keys/prices are not configured on this server yet.",
        )

    params: Dict[str, str] = {
        "mode": "subscription",
        "success_url": success_url,
        "cancel_url": cancel_url,
        "client_reference_id": uid,
        "line_items[0][price]": price_id,
        "line_items[0][quantity]": "1",
        "metadata[firebase_uid]": uid,
        "metadata[target_tier]": target_tier,
        "subscription_data[metadata][firebase_uid]": uid,
        "subscription_data[metadata][target_tier]": target_tier,
        "allow_promotion_codes": "true",
    }
    if email:
        params["customer_email"] = email

    encoded = urllib.parse.urlencode(params).encode("utf-8")
    req = urllib.request.Request(
        "https://api.stripe.com/v1/checkout/sessions",
        data=encoded,
        headers={
            "Authorization": f"Bearer {STRIPE_SECRET_KEY}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        url = data.get("url")
        if not url:
            raise HTTPException(status_code=502, detail="Stripe Checkout returned no redirect URL.")
        return str(url)
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        raise HTTPException(status_code=502, detail=f"Stripe error: {err_body[:240]}") from exc


def create_stripe_portal_url(stripe_customer_id: str, return_url: str) -> str:
    if not STRIPE_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Stripe is not configured.")
    encoded = urllib.parse.urlencode(
        {"customer": stripe_customer_id, "return_url": return_url}
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.stripe.com/v1/billing_portal/sessions",
        data=encoded,
        headers={
            "Authorization": f"Bearer {STRIPE_SECRET_KEY}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return str(data["url"])


def verify_and_parse_stripe_webhook(raw_body: bytes, sig_header: str) -> Dict[str, Any]:
    if not STRIPE_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="STRIPE_WEBHOOK_SECRET is not configured.")
    parts = dict(
        item.split("=", 1) for item in sig_header.split(",") if "=" in item
    )
    timestamp = parts.get("t", "")
    v1_sig = parts.get("v1", "")
    if not timestamp or not v1_sig:
        raise HTTPException(status_code=400, detail="Malformed Stripe-Signature header.")
    try:
        ts_int = int(timestamp)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid Stripe timestamp.") from exc
    if abs(int(time.time()) - ts_int) > 300:
        raise HTTPException(status_code=400, detail="Stripe webhook timestamp outside tolerance.")

    signed_payload = f"{timestamp}.".encode("utf-8") + raw_body
    expected = hmac.new(
        STRIPE_WEBHOOK_SECRET.encode("utf-8"), signed_payload, hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(expected, v1_sig):
        raise HTTPException(status_code=400, detail="Invalid Stripe webhook signature.")
    return json.loads(raw_body.decode("utf-8"))


def issue_signed_offline_lease(uid: str, email: Optional[str]) -> Tuple[str, int, int]:
    issued_ms = int(time.time() * 1000)
    expires_ms = issued_ms + OFFLINE_LEASE_DURATION_MS
    payload_obj = {
        "uid": uid,
        "email": email or "",
        "tier": "business",
        "iat": issued_ms,
        "exp": expires_ms,
    }
    payload_json = json.dumps(payload_obj, separators=(",", ":"), sort_keys=True)
    sig = hmac.new(
        LEASE_HMAC_SECRET, payload_json.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    token = f"{payload_json}|{sig}"
    return token, issued_ms, expires_ms
