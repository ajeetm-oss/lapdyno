from collections import OrderedDict
import gzip
import json
import os
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

import numpy as np
import pandas as pd
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .ai_proxy import (
    AiProxyResponse,
    AiTextProxyRequest,
    AiVisionProxyRequest,
    call_server_gemini_text,
    call_server_gemini_vision,
)
from .entitlements import (
    CheckoutSessionRequest,
    CheckoutSessionResponse,
    DEFAULT_BUSINESS_CODES,
    EntitlementStatusResponse,
    OfflineLeaseResponse,
    RedeemCodeRequest,
    SANDBOX_BILLING_ENABLED,
    STRIPE_PRICE_BUSINESS,
    STRIPE_PRICE_CONSUMER,
    STRIPE_SECRET_KEY,
    create_stripe_checkout_url,
    create_stripe_portal_url,
    get_user_entitlement_record,
    issue_signed_offline_lease,
    redact_analysis_for_tier,
    require_min_tier,
    resolve_entitlement,
    set_user_entitlement,
    verify_and_parse_stripe_webhook,
)
from .models import AnalysisResponse, ChannelMappingInfo, ChassisProfile, NasaClassRule, TireCompound
from .parsers import ParsedSession, _estimate_sample_rate, load_directory_session, load_uploaded_bytes
from .pdf_report import generate_compliance_pdf
from .physics import solve_session_telemetry
from .reference_db import get_chassis_list, get_rules_list

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BASE_DATA_DIR = os.path.join(REPO_ROOT, "data")
SONOMA_VBOX_DIR = os.path.join(BASE_DATA_DIR, "Full Session Data")
SAMPLE_LOGS_DIR = os.path.join(BASE_DATA_DIR, "sample_logs")
FRONTEND_DIST_DIR = os.path.join(REPO_ROOT, "frontend", "dist")
PRIVATE_OFFLINE_BUNDLE_PATH = os.path.join(
    os.path.dirname(__file__), "static_private", "business_offline_bundle.mjs"
)

app = FastAPI(
    title="NASA TrackDyno — Thin-Client Virtual Dyno & Telemetry Compliance API",
    version="2026.2.0",
    description="Server-side physics, calibration & 6-gate anti-cheat engine with 3-tier paywall entitlements.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory cache of parsed sessions so re-solving with different weights/classes/priors takes <25ms
SESSION_CACHE: Dict[str, ParsedSession] = {}
UPLOAD_SESSION_CACHE: "OrderedDict[str, ParsedSession]" = OrderedDict()
MAX_CACHED_UPLOAD_SESSIONS = 48
LAST_UPLOADED_SESSION: Optional[ParsedSession] = None


def _cache_uploaded_session(session_id: str, sess: ParsedSession) -> None:
    global LAST_UPLOADED_SESSION
    LAST_UPLOADED_SESSION = sess
    if session_id in UPLOAD_SESSION_CACHE:
        UPLOAD_SESSION_CACHE.move_to_end(session_id)
    UPLOAD_SESSION_CACHE[session_id] = sess
    while len(UPLOAD_SESSION_CACHE) > MAX_CACHED_UPLOAD_SESSIONS:
        UPLOAD_SESSION_CACHE.popitem(last=False)


class SamplePresetInfo(BaseModel):
    id: str
    label: str
    platform: str
    category: Literal["baseline", "logger_platform", "anticheat_demo"]
    description: str
    filename: str


PRESET_CATALOG: List[SamplePresetInfo] = [
    SamplePresetInfo(
        id="sonoma_vbox_34laps",
        label="Sonoma VBOX0036-Race (Full 34-Lap Baseline)",
        platform="Racelogic VBOX (CSV Archive)",
        category="baseline",
        description="Official 34-lap Sonoma Raceway ST4/TT4 race dataset (Laps 3–33 flying, Lap 25 Golden Lap 1:46.30).",
        filename="Full Session Data (34 CSV Laps)",
    ),
    SamplePresetInfo(
        id="vbox_native_vbo",
        label="Racelogic VBOX Native (.VBO)",
        platform="Racelogic VBOX (.VBO)",
        category="logger_platform",
        description="Native space-delimited Racelogic .VBO log with arc-minute GPS coordinates and HHMMSS.SS UTC clock.",
        filename="Sonoma_VBOX0036_Native.vbo",
    ),
    SamplePresetInfo(
        id="aim_rs3_csv",
        label="AiM RaceStudio 3 (MXS / Solo2 DL)",
        platform="AiM RaceStudio 3 (CSV/XRK)",
        category="logger_platform",
        description="AiM RS3 export using Beacon Markers for lap splits, Imperial speed (mph), and hydraulic brake (psi).",
        filename="AiM_RS3_Sonoma_ST4_M3.csv",
    ),
    SamplePresetInfo(
        id="motec_i2pro_csv",
        label="MoTeC i2 Pro (C125 / M150 20Hz)",
        platform="MoTeC i2 Pro (CSV)",
        category="logger_platform",
        description="20 Hz MoTeC i2 Pro telemetry export with quoted metadata headers, Ground Speed (km/h), and bar brake pressure.",
        filename="MoTeC_i2Pro_Sonoma_ST4_M3.csv",
    ),
    SamplePresetInfo(
        id="garmin_catalyst_csv",
        label="Garmin Catalyst + OBDII/CAN Bridge",
        platform="Garmin Catalyst (OBD/CSV)",
        category="logger_platform",
        description="Garmin Catalyst track export paired with NASA Deutsch DTM06-4S CAN bridge (mph speed, feet elevation, psi brake).",
        filename="Garmin_Catalyst_OBD_Sonoma.csv",
    ),
    SamplePresetInfo(
        id="racebox_pro_csv",
        label="RaceBox Pro + CAN Telemetry",
        platform="RaceBox Pro (CSV)",
        category="logger_platform",
        description="RaceBox flat CSV telemetry export with GForceY lateral acceleration and LapDistance.",
        filename="RaceBox_Pro_Sonoma.csv",
    ),
    SamplePresetInfo(
        id="tamper_gate01",
        label="[Tamper Test] GATE-01: TPS Spoofed to 91.5%",
        platform="Tamper Audit Simulation",
        category="anticheat_demo",
        description="Competitor rescaled CAN TPS to cap at 91.5% so standard >=95% WOT filter drops all straightaway pulls.",
        filename="Tamper_GATE01_TPS_Spoof_91pct.csv",
    ),
    SamplePresetInfo(
        id="tamper_gate02",
        label="[Tamper Test] GATE-02: Corner-Exit Overboost",
        platform="Tamper Audit Simulation",
        category="anticheat_demo",
        description="Hidden ECU map deploys +28 WHP only between 0.30g and 0.75g lateral acceleration on corner exits.",
        filename="Tamper_GATE02_Exit_Overboost.csv",
    ),
    SamplePresetInfo(
        id="tamper_gate03",
        label="[Tamper Test] GATE-03: Gear 4/5 Map Skew",
        platform="Tamper Audit Simulation",
        category="anticheat_demo",
        description="Tuner detunes 3rd gear (-12%) while running illegal overboost in 4th/5th gear (+12%) to corrupt drag regression.",
        filename="Tamper_GATE03_Gear4_MapSkew.csv",
    ),
    SamplePresetInfo(
        id="tamper_gate05",
        label="[Tamper Test] GATE-05: CSV Velocity Scaled -2.4%",
        platform="Tamper Audit Simulation",
        category="anticheat_demo",
        description="Competitor edited CSV on laptop before impound to scale Velocity & Distance down by -2.4%.",
        filename="Tamper_GATE05_CSV_SpeedScaled.csv",
    ),
]


def _get_or_load_preset(preset_id: str) -> ParsedSession:
    if preset_id in SESSION_CACHE:
        return SESSION_CACHE[preset_id]

    if preset_id == "sonoma_vbox_34laps":
        if not os.path.isdir(SONOMA_VBOX_DIR):
            raise HTTPException(status_code=404, detail="Baseline Sonoma VBOX dataset directory not found.")
        sess = load_directory_session(SONOMA_VBOX_DIR, session_label="VBOX0036-Race (Sonoma 34-Lap Session)")
        SESSION_CACHE[preset_id] = sess
        return sess

    preset = next((p for p in PRESET_CATALOG if p.id == preset_id), None)
    if not preset:
        raise HTTPException(status_code=404, detail=f"Unknown preset '{preset_id}'.")

    fp = os.path.join(SAMPLE_LOGS_DIR, preset.filename)
    if not os.path.isfile(fp):
        raise HTTPException(status_code=404, detail=f"Sample log file '{preset.filename}' not found.")

    with open(fp, "rb") as f:
        sess = load_uploaded_bytes(f.read(), preset.filename)
    sess.session_label = preset.label
    SESSION_CACHE[preset_id] = sess
    return sess


class SolveParameters(BaseModel):
    preset_id: Optional[str] = None
    session_id: Optional[str] = None
    use_last_upload: bool = False
    chassis_id: str = "bmw_e36_e46_m3"
    target_class: str = "ST4"
    scale_weight_lbs: float = 3095.0
    mod_factor: float = -0.4
    ambient_temp_f: float = 77.0
    baro_inhg: float = 29.53
    humidity_pct: float = 31.0
    wind_speed_mph: float = 0.0
    wind_dir_deg: Optional[float] = None
    tire_compound: Optional[TireCompound] = None
    filing_mode: Literal["nasa_6pt", "peak"] = "nasa_6pt"
    bound_cda_prior: bool = True
    use_dynamic_fuel_mass: bool = True
    cda_override_m2: Optional[float] = None
    cda_bound_pct: Optional[float] = None
    vision_override_label: Optional[str] = None
    lap_window_mode: Literal["all", "first_5", "last_5_scale", "custom"] = "all"
    lap_range_start: Optional[int] = None
    lap_range_end: Optional[int] = None


class CompactLapChannels(BaseModel):
    lap_number: int
    time_s: List[float]
    lat_deg: List[float]
    lon_deg: List[float]
    alt_m: List[float]
    velocity_kmh: List[float]
    satellites: List[float]
    rpm: List[float]
    tps_pct: List[float]
    brake_bar: List[float]
    lat_g: List[float]
    steer_deg: List[float]
    dist_m: List[float]
    fuel_pct: Optional[List[Optional[float]]] = None


class ThinClientChannelRequest(BaseModel):
    session_id: str
    session_label: str
    detected_platform: str
    file_count: int = 1
    channel_mappings: List[ChannelMappingInfo] = []
    laps: List[CompactLapChannels]
    params: SolveParameters


class SweepCaseSpec(BaseModel):
    id: str
    label: str
    params: SolveParameters


class SweepRequest(BaseModel):
    cases: List[SweepCaseSpec]


class SweepRowResult(BaseModel):
    id: str
    label: str
    peak_whp: float
    nasa_6pt_whp: float
    adjusted_wt_hp: float
    min_class_ratio: float
    verdict: Literal["PASS", "BORDERLINE", "FLAGGED"]
    fitted_cda_m2: float
    crr_used: float


class SweepResponse(BaseModel):
    rows: List[SweepRowResult]


class MetadataCatalogResponse(BaseModel):
    classes: List[NasaClassRule]
    chassis_list: List[ChassisProfile]
    presets: List[SamplePresetInfo]


def _reconstruct_parsed_session(payload: ThinClientChannelRequest) -> ParsedSession:
    if not payload.laps:
        raise ValueError("Thin-client channel payload contained zero laps.")

    laps_dict: Dict[int, pd.DataFrame] = {}
    for lap_item in payload.laps:
        n = len(lap_item.time_s)
        if n < 20:
            continue
        if not (
            len(lap_item.lat_deg) == n
            and len(lap_item.lon_deg) == n
            and len(lap_item.velocity_kmh) == n
            and len(lap_item.rpm) == n
        ):
            raise ValueError(f"Mismatched channel lengths in lap {lap_item.lap_number}.")

        fuel_arr = (
            np.array(
                [np.nan if v is None else float(v) for v in lap_item.fuel_pct],
                dtype=float,
            )
            if lap_item.fuel_pct is not None and len(lap_item.fuel_pct) == n
            else np.full(n, np.nan, dtype=float)
        )
        time_arr = np.asarray(lap_item.time_s, dtype=float)
        dist_arr = np.asarray(lap_item.dist_m, dtype=float)

        df = pd.DataFrame(
            {
                "velocity_kmh": np.asarray(lap_item.velocity_kmh, dtype=float),
                "lat_deg": np.asarray(lap_item.lat_deg, dtype=float),
                "lon_deg": np.asarray(lap_item.lon_deg, dtype=float),
                "alt_m": np.asarray(lap_item.alt_m, dtype=float),
                "satellites": np.asarray(lap_item.satellites, dtype=float),
                "rpm": np.asarray(lap_item.rpm, dtype=float),
                "tps_pct": np.asarray(lap_item.tps_pct, dtype=float),
                "brake_bar": np.asarray(lap_item.brake_bar, dtype=float),
                "time_s": time_arr,
                "lat_g": np.asarray(lap_item.lat_g, dtype=float),
                "steer_deg": np.asarray(lap_item.steer_deg, dtype=float),
                "dist_m": dist_arr,
                "fuel_pct": fuel_arr,
                "lap_dist_m": dist_arr - dist_arr[0],
                "lap_time_s": time_arr - time_arr[0],
            }
        )
        laps_dict[int(lap_item.lap_number)] = df

    if not laps_dict:
        raise ValueError("No valid telemetry laps (>= 20 samples) found in uploaded session.")

    hz = _estimate_sample_rate(laps_dict)
    return ParsedSession(
        session_label=payload.session_label,
        detected_platform=payload.detected_platform,
        file_count=max(1, payload.file_count),
        sample_rate_hz=hz,
        laps=laps_dict,
        channel_mappings=payload.channel_mappings,
    )


def _resolve_session_for_params(
    params: SolveParameters, ent: EntitlementStatusResponse
) -> ParsedSession:
    if params.session_id and params.session_id in UPLOAD_SESSION_CACHE:
        UPLOAD_SESSION_CACHE.move_to_end(params.session_id)
        return UPLOAD_SESSION_CACHE[params.session_id]
    if params.use_last_upload and LAST_UPLOADED_SESSION is not None:
        return LAST_UPLOADED_SESSION
    if params.use_last_upload or params.session_id:
        raise HTTPException(
            status_code=410,
            detail="SESSION_EXPIRED: Cached telemetry session expired on server; re-sending compact channels.",
        )
    if params.preset_id:
        preset_meta = next((p for p in PRESET_CATALOG if p.id == params.preset_id), None)
        if preset_meta and preset_meta.category == "anticheat_demo":
            require_min_tier(ent, "business")
        return _get_or_load_preset(params.preset_id)
    raise HTTPException(status_code=400, detail="No telemetry file uploaded or preset selected.")


def _run_physics_for_params(sess: ParsedSession, params: SolveParameters) -> AnalysisResponse:
    return solve_session_telemetry(
        session=sess,
        chassis_id=params.chassis_id,
        target_class=params.target_class,
        scale_weight_lbs=params.scale_weight_lbs,
        mod_factor=params.mod_factor,
        ambient_temp_f=params.ambient_temp_f,
        baro_inhg=params.baro_inhg,
        humidity_pct=params.humidity_pct,
        wind_speed_mph=params.wind_speed_mph,
        wind_dir_deg=params.wind_dir_deg,
        tire_compound=params.tire_compound,
        filing_mode=params.filing_mode,
        bound_cda_prior=params.bound_cda_prior,
        use_dynamic_fuel_mass=params.use_dynamic_fuel_mass,
        cda_override_m2=params.cda_override_m2,
        cda_bound_pct=params.cda_bound_pct,
        vision_override_label=params.vision_override_label,
        lap_window_mode=params.lap_window_mode,
        lap_range_start=params.lap_range_start,
        lap_range_end=params.lap_range_end,
    )


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "NASA TrackDyno Thin-Client Compute Engine",
        "thin_client_ready": True,
    }


@app.post("/api/reset")
def reset_session():
    global LAST_UPLOADED_SESSION
    LAST_UPLOADED_SESSION = None
    return {"status": "reset"}


@app.get("/api/catalog", response_model=MetadataCatalogResponse)
def get_catalog():
    return MetadataCatalogResponse(
        classes=get_rules_list(),
        chassis_list=get_chassis_list(),
        presets=PRESET_CATALOG,
    )


# =============================================================================
# Thin-Client Physics & Tier-Redacted Compute Endpoints
# =============================================================================


@app.post("/api/analyze/channels", response_model=AnalysisResponse)
async def analyze_thin_client_channels(
    request: Request,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    try:
        raw_body = await request.body()
        encoding = (request.headers.get("content-encoding") or "").lower()
        if "gzip" in encoding or (len(raw_body) >= 2 and raw_body[0] == 0x1F and raw_body[1] == 0x8B):
            raw_body = gzip.decompress(raw_body)
        data_dict = json.loads(raw_body.decode("utf-8"))
        payload = ThinClientChannelRequest.model_validate(data_dict)
        sess = _reconstruct_parsed_session(payload)
        _cache_uploaded_session(payload.session_id, sess)
        full_res = _run_physics_for_params(sess, payload.params)
        return redact_analysis_for_tier(full_res, ent.tier)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/analyze/preset", response_model=AnalysisResponse)
def analyze_preset(
    params: SolveParameters,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    sess = _resolve_session_for_params(params, ent)
    try:
        full_res = _run_physics_for_params(sess, params)
        return redact_analysis_for_tier(full_res, ent.tier)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/analyze/sweep", response_model=SweepResponse)
def analyze_parameter_sweep(
    req: SweepRequest,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    require_min_tier(ent, "consumer")
    if len(req.cases) > 12:
        raise HTTPException(status_code=400, detail="Maximum 12 sweep cases per request.")

    rows: List[SweepRowResult] = []
    for case in req.cases:
        sess = _resolve_session_for_params(case.params, ent)
        try:
            r = _run_physics_for_params(sess, case.params)
            rows.append(
                SweepRowResult(
                    id=case.id,
                    label=case.label,
                    peak_whp=r.compliance.peak_whp,
                    nasa_6pt_whp=r.compliance.nasa_6pt_whp,
                    adjusted_wt_hp=r.compliance.adjusted_wt_hp,
                    min_class_ratio=r.compliance.min_class_ratio,
                    verdict=r.compliance.verdict if ent.tier == "business" else "PASS",
                    fitted_cda_m2=r.fitted_cda_m2,
                    crr_used=r.crr_used,
                )
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    return SweepResponse(rows=rows)


@app.post("/api/analyze/upload", response_model=AnalysisResponse)
async def analyze_upload(
    file: UploadFile = File(...),
    chassis_id: str = Form("bmw_e36_e46_m3"),
    target_class: str = Form("ST4"),
    scale_weight_lbs: float = Form(3095.0),
    mod_factor: float = Form(-0.4),
    ambient_temp_f: float = Form(77.0),
    baro_inhg: float = Form(29.53),
    humidity_pct: float = Form(31.0),
    wind_speed_mph: float = Form(0.0),
    wind_dir_deg: Optional[float] = Form(None),
    tire_compound: Optional[TireCompound] = Form(None),
    filing_mode: Literal["nasa_6pt", "peak"] = Form("nasa_6pt"),
    bound_cda_prior: bool = Form(True),
    use_dynamic_fuel_mass: bool = Form(True),
    cda_override_m2: Optional[float] = Form(None),
    cda_bound_pct: Optional[float] = Form(None),
    vision_override_label: Optional[str] = Form(None),
    lap_window_mode: Literal["all", "first_5", "last_5_scale", "custom"] = Form("all"),
    lap_range_start: Optional[int] = Form(None),
    lap_range_end: Optional[int] = Form(None),
    channel_overrides_json: Optional[str] = Form(None),
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    try:
        channel_overrides = (
            json.loads(channel_overrides_json)
            if channel_overrides_json and channel_overrides_json.strip()
            else None
        )
        raw_bytes = await file.read()
        sess = load_uploaded_bytes(
            raw_bytes,
            file.filename or "uploaded_session.csv",
            channel_overrides=channel_overrides,
        )
        _cache_uploaded_session("legacy_upload", sess)
        full_res = solve_session_telemetry(
            session=sess,
            chassis_id=chassis_id,
            target_class=target_class,
            scale_weight_lbs=scale_weight_lbs,
            mod_factor=mod_factor,
            ambient_temp_f=ambient_temp_f,
            baro_inhg=baro_inhg,
            humidity_pct=humidity_pct,
            wind_speed_mph=wind_speed_mph,
            wind_dir_deg=wind_dir_deg,
            tire_compound=tire_compound,
            filing_mode=filing_mode,
            bound_cda_prior=bound_cda_prior,
            use_dynamic_fuel_mass=use_dynamic_fuel_mass,
            cda_override_m2=cda_override_m2,
            cda_bound_pct=cda_bound_pct,
            vision_override_label=vision_override_label,
            lap_window_mode=lap_window_mode,
            lap_range_start=lap_range_start,
            lap_range_end=lap_range_end,
        )
        return redact_analysis_for_tier(full_res, ent.tier)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/report/pdf")
def export_pdf_report(
    params: SolveParameters,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    # Free tier cannot download/export PDF reports
    require_min_tier(ent, "consumer")
    sess = _resolve_session_for_params(params, ent)
    full_res = _run_physics_for_params(sess, params)
    scoped_res = redact_analysis_for_tier(full_res, ent.tier)
    pdf_bytes = generate_compliance_pdf(scoped_res)
    safe_car = scoped_res.chassis.car_number
    prefix = "NASA_TrackDyno_Audit" if ent.tier == "business" else "TrackDyno_Virtual_Dyno_Sheet"
    fname = f"{prefix}_Car{safe_car}_{scoped_res.compliance.selected_class}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


# =============================================================================
# Entitlement, Stripe Billing, Steward Code & Business Offline Lease Endpoints
# =============================================================================


@app.get("/api/billing/me", response_model=EntitlementStatusResponse)
def get_my_entitlement(ent: EntitlementStatusResponse = Depends(resolve_entitlement)):
    return ent


@app.post("/api/billing/checkout", response_model=CheckoutSessionResponse)
def start_checkout(
    req_body: CheckoutSessionRequest,
    request: Request,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    origin = request.headers.get("origin") or "http://localhost:5173"
    success_url = req_body.success_url or f"{origin}/?checkout=success&tier={req_body.target_tier}"
    cancel_url = req_body.cancel_url or f"{origin}/?checkout=canceled"

    # Live Stripe mode when STRIPE_SECRET_KEY + Price IDs are configured
    target_price = (
        STRIPE_PRICE_CONSUMER if req_body.target_tier == "consumer" else STRIPE_PRICE_BUSINESS
    )
    if STRIPE_SECRET_KEY and target_price:
        if not ent.authenticated or not ent.uid:
            raise HTTPException(
                status_code=401,
                detail="Please sign in before starting Stripe Checkout.",
            )
        url = create_stripe_checkout_url(
            uid=ent.uid,
            email=ent.email,
            target_tier=req_body.target_tier,
            success_url=success_url,
            cancel_url=cancel_url,
        )
        return CheckoutSessionResponse(mode="stripe_redirect", checkout_url=url)

    # Local sandbox activation when running in dev before Stripe keys are added
    if SANDBOX_BILLING_ENABLED:
        eff_uid = ent.uid or "sandbox_local_driver"
        set_user_entitlement(
            uid=eff_uid,
            tier=req_body.target_tier,
            status="active",
            email=ent.email or "driver@trackdyno.local",
        )
        updated = EntitlementStatusResponse(
            authenticated=True,
            uid=eff_uid,
            email=ent.email or "driver@trackdyno.local",
            tier=req_body.target_tier,
            status="active",
            offline_lease_eligible=(req_body.target_tier == "business"),
            billing_mode="sandbox_preview",
        )
        return CheckoutSessionResponse(mode="sandbox_activated", entitlement=updated)

    raise HTTPException(
        status_code=503,
        detail="Stripe billing is not configured on this server.",
    )


@app.post("/api/billing/portal")
def open_billing_portal(
    request: Request,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    if not ent.uid:
        raise HTTPException(status_code=401, detail="Authentication required.")
    rec = get_user_entitlement_record(ent.uid) or {}
    cust_id = rec.get("stripe_customer_id")
    if STRIPE_SECRET_KEY and cust_id:
        origin = request.headers.get("origin") or "http://localhost:5173"
        return {"portal_url": create_stripe_portal_url(cust_id, origin)}
    if SANDBOX_BILLING_ENABLED:
        # In sandbox mode, allow resetting back to free for testing
        set_user_entitlement(uid=ent.uid, tier="free", status="free", email=ent.email)
        return {"portal_url": None, "sandbox_reset_to_free": True}
    raise HTTPException(status_code=404, detail="No active Stripe billing profile found.")


@app.post("/api/billing/redeem-code", response_model=EntitlementStatusResponse)
def redeem_business_code(
    req_body: RedeemCodeRequest,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    normalized = req_body.code.strip().upper()
    if not normalized or normalized not in DEFAULT_BUSINESS_CODES:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired Organization / NASA Steward license code.",
        )
    eff_uid = ent.uid or "steward_licensed_user"
    set_user_entitlement(
        uid=eff_uid,
        tier="business",
        status="active",
        email=ent.email,
        org_id=f"org_{normalized.lower()}",
    )
    return EntitlementStatusResponse(
        authenticated=True,
        uid=eff_uid,
        email=ent.email,
        tier="business",
        status="active",
        org_id=f"org_{normalized.lower()}",
        offline_lease_eligible=True,
        billing_mode=ent.billing_mode,
    )


@app.post("/api/billing/webhook")
async def stripe_webhook(
    request: Request,
    stripe_signature: str = Header(default="", alias="Stripe-Signature"),
):
    raw_body = await request.body()
    event = verify_and_parse_stripe_webhook(raw_body, stripe_signature)
    etype = event.get("type", "")
    obj = (event.get("data") or {}).get("object") or {}

    if etype == "checkout.session.completed":
        meta = obj.get("metadata") or {}
        uid = meta.get("firebase_uid") or obj.get("client_reference_id")
        target_tier = meta.get("target_tier", "consumer")
        cust_id = obj.get("customer")
        if uid and target_tier in ("consumer", "business"):
            set_user_entitlement(
                uid=uid,
                tier=target_tier,
                status="active",
                stripe_customer_id=cust_id,
            )
    elif etype in ("customer.subscription.updated", "customer.subscription.created"):
        meta = obj.get("metadata") or {}
        uid = meta.get("firebase_uid")
        target_tier = meta.get("target_tier", "consumer")
        sub_status = obj.get("status", "active")
        period_end = obj.get("current_period_end")
        valid_ms = int(period_end * 1000) if isinstance(period_end, (int, float)) else None
        if uid:
            eff_tier = (
                target_tier
                if sub_status in ("active", "trialing") and target_tier in ("consumer", "business")
                else "free"
            )
            set_user_entitlement(
                uid=uid,
                tier=eff_tier,  # type: ignore[arg-type]
                status=sub_status,
                valid_until_ms=valid_ms,
                stripe_customer_id=obj.get("customer"),
            )
    elif etype == "customer.subscription.deleted":
        meta = obj.get("metadata") or {}
        uid = meta.get("firebase_uid")
        if uid:
            set_user_entitlement(uid=uid, tier="free", status="canceled")

    return {"received": True}


@app.post("/api/business/offline-lease", response_model=OfflineLeaseResponse)
def provision_business_offline_lease(
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    require_min_tier(ent, "business")
    if not os.path.isfile(PRIVATE_OFFLINE_BUNDLE_PATH):
        raise HTTPException(
            status_code=503,
            detail="Private Business offline solver bundle has not been built yet.",
        )
    bundle_mjs = Path(PRIVATE_OFFLINE_BUNDLE_PATH).read_text(encoding="utf-8")
    token, issued_ms, expires_ms = issue_signed_offline_lease(
        uid=ent.uid or "business_official", email=ent.email
    )
    return OfflineLeaseResponse(
        lease_token=token,
        tier="business",
        issued_at_ms=issued_ms,
        expires_at_ms=expires_ms,
        solver_bundle_mjs=bundle_mjs,
    )


# =============================================================================
# Tier-Protected Server-Side Gemini AI Proxy Endpoints
# =============================================================================


@app.post("/api/ai/text", response_model=AiProxyResponse)
def proxy_ai_text(
    req_body: AiTextProxyRequest,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    if req_body.topic == "dispute":
        require_min_tier(ent, "business")
    else:
        require_min_tier(ent, "consumer")
    return call_server_gemini_text(req_body)


@app.post("/api/ai/vision", response_model=AiProxyResponse)
def proxy_ai_vision(
    req_body: AiVisionProxyRequest,
    ent: EntitlementStatusResponse = Depends(resolve_entitlement),
):
    require_min_tier(ent, "consumer")
    return call_server_gemini_vision(req_body)


# Serve built frontend bundle when present
if os.path.isdir(FRONTEND_DIST_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST_DIR, html=True), name="frontend")
