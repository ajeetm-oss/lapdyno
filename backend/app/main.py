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
    title="NASA TrackDyno — Virtual Dyno & Telemetry Compliance API",
    version="2026.1.0",
    description="Offline-capable impound technical inspection compute engine for NASA Super Touring (ST1–ST6) & Time Trial (TT1–TT6).",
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
    lap_window_mode: Literal["all", "first_5", "last_5_scale", "custom"] = "all"
    lap_range_start: Optional[int] = None
    lap_range_end: Optional[int] = None


class MetadataCatalogResponse(BaseModel):
    classes: List[NasaClassRule]
    chassis_list: List[ChassisProfile]
    presets: List[SamplePresetInfo]


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "NASA TrackDyno Compute Engine", "offline_ready": True}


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
    fname = f"NASA_TrackDyno_Audit_Car{safe_car}_{result.compliance.selected_class}_{result.compliance.verdict}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


# Serve built frontend bundle for 100% self-contained single-origin offline impound tablet operation
if os.path.isdir(FRONTEND_DIST_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST_DIR, html=True), name="frontend")
