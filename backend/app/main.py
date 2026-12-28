import os
from typing import Dict, List, Literal, Optional
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .models import AnalysisResponse, ChassisProfile, NasaClassRule, TireCompound
from .parsers import ParsedSession, load_directory_session, load_uploaded_bytes
from .pdf_report import generate_compliance_pdf
from .physics import solve_session_telemetry
from .reference_db import get_chassis_list, get_rules_list

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BASE_DATA_DIR = os.path.join(REPO_ROOT, "data")
SONOMA_VBOX_DIR = os.path.join(BASE_DATA_DIR, "Full Session Data")
SAMPLE_LOGS_DIR = os.path.join(BASE_DATA_DIR, "sample_logs")
FRONTEND_DIST_DIR = os.path.join(REPO_ROOT, "frontend", "dist")

app = FastAPI(
    title="LapDyno — Virtual Dyno & Telemetry Audit API",
    version="2026.1.0",
    description="Offline-capable multi-lap telemetry chassis dynamometer and 6-gate log verification compute engine.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory cache of parsed sessions so re-solving with different weights/classes/priors takes <50ms
SESSION_CACHE: Dict[str, ParsedSession] = {}
LAST_UPLOADED_SESSION: Optional[ParsedSession] = None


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
    custom_make_model: Optional[str] = None
    custom_vehicle_category: Optional[str] = None
    custom_drivetrain_loss_pct: Optional[float] = None
    custom_fuel_tank_lbs: Optional[float] = None
    lap_window_mode: Literal["all", "first_5", "last_5_scale", "custom"] = "all"
    lap_range_start: Optional[int] = None
    lap_range_end: Optional[int] = None


class MetadataCatalogResponse(BaseModel):
    classes: List[NasaClassRule]
    chassis_list: List[ChassisProfile]
    presets: List[SamplePresetInfo]


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "LapDyno Compute Engine", "offline_ready": True}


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


@app.post("/api/analyze/preset", response_model=AnalysisResponse)
def analyze_preset(params: SolveParameters):
    global LAST_UPLOADED_SESSION
    if params.use_last_upload and LAST_UPLOADED_SESSION is not None:
        sess = LAST_UPLOADED_SESSION
    elif params.preset_id:
        sess = _get_or_load_preset(params.preset_id)
    else:
        raise HTTPException(status_code=400, detail="No telemetry file uploaded or preset selected.")

    try:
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
            custom_make_model=params.custom_make_model,
            custom_vehicle_category=params.custom_vehicle_category,
            custom_drivetrain_loss_pct=params.custom_drivetrain_loss_pct,
            custom_fuel_tank_lbs=params.custom_fuel_tank_lbs,
            lap_window_mode=params.lap_window_mode,
            lap_range_start=params.lap_range_start,
            lap_range_end=params.lap_range_end,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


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
    custom_make_model: Optional[str] = Form(None),
    custom_vehicle_category: Optional[str] = Form(None),
    custom_drivetrain_loss_pct: Optional[float] = Form(None),
    custom_fuel_tank_lbs: Optional[float] = Form(None),
    lap_window_mode: Literal["all", "first_5", "last_5_scale", "custom"] = Form("all"),
    lap_range_start: Optional[int] = Form(None),
    lap_range_end: Optional[int] = Form(None),
    channel_overrides_json: Optional[str] = Form(None),
):
    global LAST_UPLOADED_SESSION
    try:
        import json as _json

        channel_overrides = (
            _json.loads(channel_overrides_json)
            if channel_overrides_json and channel_overrides_json.strip()
            else None
        )
        raw_bytes = await file.read()
        sess = load_uploaded_bytes(
            raw_bytes,
            file.filename or "uploaded_session.csv",
            channel_overrides=channel_overrides,
        )
        LAST_UPLOADED_SESSION = sess
        return solve_session_telemetry(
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
            custom_make_model=custom_make_model,
            custom_vehicle_category=custom_vehicle_category,
            custom_drivetrain_loss_pct=custom_drivetrain_loss_pct,
            custom_fuel_tank_lbs=custom_fuel_tank_lbs,
            lap_window_mode=lap_window_mode,
            lap_range_start=lap_range_start,
            lap_range_end=lap_range_end,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/report/pdf")
def export_pdf_report(params: SolveParameters):
    result = analyze_preset(params)
    pdf_bytes = generate_compliance_pdf(result)
    safe_car = result.chassis.car_number
    fname = f"LapDyno_Audit_Car{safe_car}_{result.compliance.selected_class}_{result.compliance.verdict}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


class EmailReportRequest(BaseModel):
    recipient_email: str
    recipient_name: Optional[str] = None
    subject: str
    text_body: str
    html_body: Optional[str] = None
    pdf_filename: str = "LapDyno_DynoSheet.pdf"
    pdf_base64: str
    provider: Literal["brevo_api", "smtp_backend", "resend_backend"] = "smtp_backend"
    sender_email: Optional[str] = None
    sender_name: str = "LapDyno Virtual Dyno"
    api_key: Optional[str] = None
    smtp_host: Optional[str] = None
    smtp_port: int = 465
    smtp_user: Optional[str] = None
    smtp_pass: Optional[str] = None
    smtp_password: Optional[str] = None


@app.post("/api/report/email")
def email_pdf_report(req: EmailReportRequest):
    import base64
    import json as _json
    import re
    import smtplib
    import ssl
    import urllib.error
    import urllib.request
    from email.message import EmailMessage
    from email.utils import formataddr

    email_re = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
    to_addr = req.recipient_email.strip()
    if not email_re.match(to_addr):
        raise HTTPException(status_code=400, detail="Invalid recipient email address.")

    try:
        pdf_bytes = base64.b64decode(req.pdf_base64, validate=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 PDF payload.") from exc

    if len(pdf_bytes) < 32 or not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Attachment payload is not a valid PDF document.")
    if len(pdf_bytes) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="PDF attachment exceeds 5 MB limit.")

    safe_fname = re.sub(r"[^A-Za-z0-9._-]+", "_", req.pdf_filename.strip()) or "LapDyno_DynoSheet.pdf"
    if not safe_fname.lower().endswith(".pdf"):
        safe_fname += ".pdf"

    from_email = (
        req.sender_email
        or req.smtp_user
        or os.environ.get("LAPDYNO_SENDER_EMAIL", "")
        or os.environ.get("TRACKDYNO_SENDER_EMAIL", "")
        or os.environ.get("LAPDYNO_SMTP_USER", "")
        or os.environ.get("TRACKDYNO_SMTP_USER", "")
    ).strip()
    from_name = (req.sender_name or "LapDyno Virtual Dyno").strip()

    # 1. Resend API
    resend_key = (
        (req.api_key if req.provider == "resend_backend" else None)
        or os.environ.get("LAPDYNO_RESEND_API_KEY", "")
        or os.environ.get("TRACKDYNO_RESEND_API_KEY", "")
    )
    if req.provider == "resend_backend" or (resend_key and not req.smtp_pass):
        if not resend_key or not from_email:
            raise HTTPException(status_code=400, detail="Resend API key and From Email are required.")
        body_bytes = _json.dumps({
            "from": f"{from_name} <{from_email}>",
            "to": [to_addr],
            "subject": req.subject.strip() or "LapDyno Dyno Sheet",
            "text": req.text_body,
            **({"html": req.html_body} if req.html_body else {}),
            "attachments": [{"filename": safe_fname, "content": req.pdf_base64}],
        }).encode("utf-8")
        http_req = urllib.request.Request(
            "https://api.resend.com/emails",
            data=body_bytes,
            headers={
                "Authorization": f"Bearer {resend_key.strip()}",
                "Content-Type": "application/json",
                "User-Agent": "LapDyno/1.0",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(http_req, timeout=12) as resp:
                if 200 <= resp.status < 300:
                    return {"status": "sent", "delivered_via": "Resend API"}
        except urllib.error.HTTPError as he:
            err_txt = he.read().decode("utf-8", errors="replace")[:240]
            raise HTTPException(status_code=400, detail=f"Resend API error: {err_txt}") from he
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Resend connection failed: {exc}") from exc

    # 2. Standard SMTP / Gmail App Password
    smtp_host = (
        req.smtp_host
        or os.environ.get("LAPDYNO_SMTP_HOST", "")
        or os.environ.get("TRACKDYNO_SMTP_HOST", "")
    ).strip()
    smtp_port = int(
        req.smtp_port
        or os.environ.get("LAPDYNO_SMTP_PORT", "")
        or os.environ.get("TRACKDYNO_SMTP_PORT", "465")
    )
    smtp_user = (
        req.smtp_user
        or os.environ.get("LAPDYNO_SMTP_USER", "")
        or os.environ.get("TRACKDYNO_SMTP_USER", "")
    ).strip()
    smtp_pass = (
        req.smtp_pass
        or req.smtp_password
        or os.environ.get("LAPDYNO_SMTP_PASS", "")
        or os.environ.get("TRACKDYNO_SMTP_PASS", "")
    )

    if not smtp_host or not smtp_user or not smtp_pass or not from_email:
        raise HTTPException(
            status_code=400,
            detail="Direct email credentials are not configured. Expand '1-Click Direct Email Delivery Settings' or use 'Save PDF & Open Mail Draft'.",
        )

    msg = EmailMessage()
    msg["Subject"] = req.subject.strip() or "LapDyno Dyno Sheet"
    msg["From"] = formataddr((from_name, from_email))
    msg["To"] = formataddr((req.recipient_name.strip(), to_addr)) if req.recipient_name and req.recipient_name.strip() else to_addr
    msg.set_content(req.text_body)
    if req.html_body:
        msg.add_alternative(req.html_body, subtype="html")
    msg.add_attachment(pdf_bytes, maintype="application", subtype="pdf", filename=safe_fname)

    ctx = ssl.create_default_context()
    try:
        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=12, context=ctx) as server:
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=12) as server:
                server.ehlo()
                server.starttls(context=ctx)
                server.ehlo()
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"SMTP delivery failed: {exc}") from exc

    return {"status": "sent", "delivered_via": f"SMTP ({smtp_host})"}


# Serve built frontend bundle for 100% self-contained single-origin offline impound tablet operation
if os.path.isdir(FRONTEND_DIST_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST_DIR, html=True), name="frontend")
