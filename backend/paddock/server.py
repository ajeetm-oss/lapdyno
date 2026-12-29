"""LapDyno Paddock Server — local, single-operator event storage for dyno-day shadow testing.

Deliberately tiny and independent of the Python physics engine:
  * All LapDyno solving happens in the browser (TypeScript engine) — one engine, one answer.
  * This server only stores files and JSON on disk, lists new logger files from watch folders
    and USB/SD drives, accepts phone uploads, writes an email outbox, and serves the UI.

Run:  python -m uvicorn paddock.server:app --host 0.0.0.0 --port 8765   (from backend/)
"""

from __future__ import annotations

import base64
import csv
import io
import json
import mimetypes
import os
import platform
import re
import shutil
import socket
import string
import threading
import time
import urllib.error
import urllib.request
import uuid
import zipfile
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

REPO_ROOT = Path(__file__).resolve().parents[2]
DATA_ROOT = Path(os.environ.get("PADDOCK_DATA_DIR", REPO_ROOT / "paddock_data")).resolve()
UI_DIST = Path(os.environ.get("PADDOCK_UI_DIR", REPO_ROOT / "frontend" / "dist-paddock")).resolve()

TELEMETRY_EXT = {
    ".xrk", ".xrz", ".zrk", ".drk", ".vbo", ".ld", ".ldx", ".ibt",
    ".csv", ".tsv", ".msl", ".txt", ".log", ".zip",
}
PHOTO_EXT = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".webp", ".pdf"}
CAR_PHOTO_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}
MAX_UPLOAD_BYTES = 300 * 1024 * 1024
STABLE_SECONDS = 3.0  # a file must stop changing this long before it is offered (half-written guard)

# Motorsport aero feature drag increments (mirrored 1-to-1 from frontend/src/frontierAi.ts)
AERO_FEATURE_CATALOG: List[Dict[str, Any]] = [
    {"id": "front_splitter", "label": "Extended Front Splitter (>2\" blade / tie-rods)", "delta_cda_m2": 0.065},
    {"id": "dive_planes", "label": "Front Bumper Dive Planes / Canards", "delta_cda_m2": 0.032},
    {"id": "gt_wing", "label": "High-Mount Rear GT Wing (swan-neck / endplates)", "delta_cda_m2": 0.185},
    {"id": "rear_diffuser", "label": "Aftermarket Underbody Rear Diffuser", "delta_cda_m2": 0.030},
    {"id": "open_top", "label": "Open Cockpit / Hardtop Removed", "delta_cda_m2": 0.075},
    {"id": "open_race_windows", "label": "Open Front Side Windows / Window Nets", "delta_cda_m2": 0.055},
    {"id": "r_compound_wide", "label": "Wide Racing Slicks / R-Compounds (>=275mm)", "delta_cda_m2": 0.055},
]
AERO_DELTA_BY_ID: Dict[str, float] = {f["id"]: f["delta_cda_m2"] for f in AERO_FEATURE_CATALOG}
GEMINI_AERO_MODELS = ["gemini-3.5-flash-lite", "gemini-3-flash-preview"]
DEFAULT_AERO_PHOTO_CAP = 100


def _read_dotenv_key(path: Path, names: tuple[str, ...]) -> str:
    if not path.is_file():
        return ""
    try:
        for raw_line in path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            if k in names:
                val = v.strip().strip('"').strip("'").strip()
                if val:
                    return val
    except OSError:
        return ""
    return ""


def _get_gemini_api_key() -> str:
    names = ("GEMINI_API_KEY", "GOOGLE_API_KEY")
    for k in names:
        v = os.environ.get(k, "").strip()
        if v:
            return v
    for candidate in (REPO_ROOT / ".env", REPO_ROOT / "backend" / ".env"):
        v = _read_dotenv_key(candidate, names)
        if v:
            return v
    return ""


def _call_gemini_aero_vision(photo_paths: List[Path], vehicle_hint: str, api_key: str) -> Dict[str, Any]:
    parts: List[Dict[str, Any]] = []
    for p in photo_paths[:4]:
        raw = p.read_bytes()
        if len(raw) > 12 * 1024 * 1024:
            continue
        mime = mimetypes.guess_type(p.name)[0] or "image/jpeg"
        if not mime.startswith("image/"):
            mime = "image/jpeg"
        parts.append({"inline_data": {"mime_type": mime, "data": base64.b64encode(raw).decode("ascii")}})
    if not parts:
        raise ValueError("No readable car photo images found")

    hint_line = f'Vehicle profile hint: "{vehicle_hint}".' if vehicle_hint else "Vehicle profile is unlisted — identify the car from the photo(s)."
    prompt = (
        f"You are a NASA / WTCC motorsport aerodynamic scrutineer inspecting {len(parts)} photo(s) of a track car.\n"
        f"{hint_line}\n"
        "STRICT RULES:\n"
        "1. Identify the exact Year/Generation, Make, and Model from the photo(s) (e.g. \"2003 BMW E46 M3\", \"2005 Lotus Elise\", \"2006 BMW 330Ci Spec E46\").\n"
        "2. If it clearly matches one of these built-in race profiles, set matched_chassis_id to that ID, else \"\": "
        "[\"bmw_e36_e46_m3\",\"bmw_spec_e46\",\"chevy_c5_z06\",\"porsche_981_cayman\",\"honda_s2000_cr\",\"mazda_nd_mx5_cup\",\"toyota_gr86\",\"mazda_nb_miata\"].\n"
        "3. Estimate curb_weight_lbs (US-spec factory curb weight in lbs WITHOUT driver, e.g. 3415 for E46 M3, 3285 for E46 330Ci, 1975 for Lotus Elise), drivetrain (\"RWD\"|\"FWD\"|\"AWD\"), and fuel_tank_lbs (gallons * 6.1).\n"
        "4. List camera_views_visible from [\"front\",\"front_3_4\",\"side\",\"rear_3_4\",\"rear\",\"top\"].\n"
        "5. Estimate base_shell_cda_m2 (clean stock-body shell Cd*A in m^2 BEFORE aftermarket wings/splitters, e.g. ~0.64 Lotus Elise, ~0.72-0.74 sports coupe/E46, ~0.76 sedan/hatch, ~0.82 open-wheel/prototype).\n"
        "6. Only put a feature in detected_feature_ids if DIRECTLY VISIBLE in the photo(s).\n"
        "7. If NO photo shows the front bumper (\"front\" or \"front_3_4\"), you MUST NOT include \"front_splitter\" or \"dive_planes\" in detected_feature_ids — put them in occluded_feature_ids instead.\n"
        "8. Valid feature IDs: [\"front_splitter\",\"dive_planes\",\"gt_wing\",\"rear_diffuser\",\"open_top\",\"open_race_windows\",\"r_compound_wide\"].\n"
        "Return ONLY valid JSON with keys:\n"
        "{\n"
        "  \"detected_vehicle\": \"2003 BMW E46 M3\",\n"
        "  \"matched_chassis_id\": \"bmw_e36_e46_m3\",\n"
        "  \"vehicle_category\": \"mid_engine_compact | sports_coupe | sedan_hatch | open_top_roadster | prototype_open_wheel\",\n"
        "  \"curb_weight_lbs\": 3415,\n"
        "  \"drivetrain\": \"RWD\",\n"
        "  \"fuel_tank_lbs\": 95,\n"
        "  \"base_shell_cda_m2\": 0.74,\n"
        "  \"camera_views_visible\": [\"front_3_4\"],\n"
        "  \"detected_feature_ids\": [\"gt_wing\"],\n"
        "  \"occluded_feature_ids\": [],\n"
        "  \"reasoning\": \"1-2 concise plain-English sentences describing the car and visible aero.\"\n"
        "}"
    )
    parts.append({"text": prompt})

    last_err = "No Gemini model responded"
    for model in GEMINI_AERO_MODELS:
        gen_cfg: Dict[str, Any] = {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "maxOutputTokens": 800,
        }
        if model == "gemini-3-flash-preview":
            gen_cfg["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
        elif model.startswith("gemini-3.5"):
            gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
        payload = json.dumps({
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": gen_cfg,
        }).encode("utf-8")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        req = urllib.request.Request(
            url,
            data=payload,
            method="POST",
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        )
        try:
            with urllib.request.urlopen(req, timeout=22) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            text = (
                body.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
                .strip()
            )
            if not text:
                last_err = f"{model}: empty response"
                continue
            cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.I | re.S).strip()
            parsed = json.loads(cleaned)
            parsed["_model_used"] = model
            return parsed
        except urllib.error.HTTPError as exc:
            last_err = f"{model}: HTTP {exc.code}"
            if exc.code in (401, 403):
                raise RuntimeError("GEMINI_API_KEY was rejected (401/403). Check your key in .env.") from exc
        except Exception as exc:
            last_err = f"{model}: {exc}"
    raise RuntimeError(last_err)


def _normalize_aero_vision_result(raw: Dict[str, Any], fallback_base_cda: float = 0.74) -> Dict[str, Any]:
    views = [str(v).lower().strip() for v in (raw.get("camera_views_visible") or [])]
    front_visible = any(v in ("front", "front_3_4") for v in views) if views else True
    det = [fid for fid in (raw.get("detected_feature_ids") or []) if fid in AERO_DELTA_BY_ID]
    occ = [fid for fid in (raw.get("occluded_feature_ids") or []) if fid in AERO_DELTA_BY_ID]
    det_set = set(det)
    occ_set = set(occ)
    if not front_visible:
        for fid in ("front_splitter", "dive_planes"):
            if fid in det_set:
                det_set.remove(fid)
                occ_set.add(fid)
    try:
        base_cda = float(raw.get("base_shell_cda_m2", fallback_base_cda))
    except (TypeError, ValueError):
        base_cda = fallback_base_cda
    base_cda = round(max(0.48, min(1.05, base_cda)), 3)
    delta_sum = sum(AERO_DELTA_BY_ID[fid] for fid in det_set)
    suggested_cda = round(max(0.48, min(1.65, base_cda + delta_sum)), 3)
    valid_chassis = {
        "bmw_e36_e46_m3", "bmw_spec_e46", "chevy_c5_z06", "porsche_981_cayman",
        "honda_s2000_cr", "mazda_nd_mx5_cup", "toyota_gr86", "mazda_nb_miata",
    }
    matched_id = str(raw.get("matched_chassis_id") or "").strip()
    if matched_id not in valid_chassis:
        matched_id = ""
    valid_cats = {"mid_engine_compact", "sports_coupe", "sedan_hatch", "open_top_roadster", "prototype_open_wheel"}
    cat = str(raw.get("vehicle_category") or "sports_coupe").strip()
    if cat not in valid_cats:
        cat = "sports_coupe"
    dt = str(raw.get("drivetrain") or "RWD").strip().upper()
    if dt not in ("RWD", "FWD", "AWD"):
        dt = "RWD"
    dt_loss = 17.5 if dt == "AWD" else (12.5 if dt == "FWD" else 14.0)
    curb_lbs: Optional[int] = None
    try:
        cw = float(raw.get("curb_weight_lbs"))
        if 1100 <= cw <= 5200:
            curb_lbs = int(round(cw))
    except (TypeError, ValueError):
        pass
    fuel_lbs = 90
    try:
        fl = float(raw.get("fuel_tank_lbs"))
        if 35 <= fl <= 170:
            fuel_lbs = int(round(fl))
    except (TypeError, ValueError):
        pass
    return {
        "status": "ok",
        "detected_vehicle": str(raw.get("detected_vehicle") or "").strip(),
        "matched_chassis_id": matched_id,
        "vehicle_category": cat,
        "curb_weight_lbs": curb_lbs,
        "drivetrain": dt,
        "drivetrain_loss_pct": dt_loss,
        "fuel_tank_lbs": fuel_lbs,
        "base_shell_cda_m2": base_cda,
        "camera_views_visible": views,
        "detected_feature_ids": sorted(det_set),
        "occluded_feature_ids": sorted(occ_set),
        "suggested_cda_m2": suggested_cda,
        "reasoning": str(raw.get("reasoning") or "").strip(),
        "model_used": str(raw.get("_model_used") or ""),
        "features": AERO_FEATURE_CATALOG,
    }


def _call_gemini_dyno_sheet_vision(photo_paths: List[Path], api_key: str) -> Dict[str, Any]:
    parts: List[Dict[str, Any]] = []
    for p in photo_paths[:3]:
        raw = p.read_bytes()
        if len(raw) > 15 * 1024 * 1024:
            continue
        ext = p.suffix.lower()
        mime = "application/pdf" if ext == ".pdf" else (mimetypes.guess_type(p.name)[0] or "image/jpeg")
        parts.append({"inline_data": {"mime_type": mime, "data": base64.b64encode(raw).decode("ascii")}})
    if not parts:
        raise ValueError("No readable dyno sheet image or PDF found")

    prompt = (
        f"You are reading {len(parts)} chassis dynamometer printout/sheet image(s) (e.g., Dynojet, Mustang, Dynapack, Mainline).\n"
        "Extract ONLY values that are clearly printed on the sheet. Never invent numbers.\n"
        "STRICT RULES:\n"
        "1. correction: map printed correction standard to one of: \"sae_j1349\" (if SAE / CF: SAE), \"std\" (if STD / SAE J607), \"din_70020\" (if DIN), \"uncorrected\" (if Uncorrected / Actual / None), or \"\" if not printed.\n"
        "2. cf: numeric correction factor if printed (e.g. 1.00, 1.02), else null.\n"
        "3. sheet_date: date of the dyno run in YYYY-MM-DD format if printed, else \"\".\n"
        "4. pulls: list up to 4 printed pulls/runs with {\"whp\": number, \"wtq\": number_or_null, \"note\": short_run_label}. Order highest WHP first or in run order.\n"
        "5. six_pt_whp: NASA/WTCC 6-point average WHP ONLY if explicitly printed on the sheet, else null.\n"
        "6. gear: pull gear if printed (e.g. \"4th\"), else \"\".\n"
        "7. make: dyno brand/shop if printed (e.g. \"MCE Racing Dynojet\"), else \"\".\n"
        "Return ONLY valid JSON:\n"
        "{\n"
        "  \"make\": \"MCE Racing Dynojet\",\n"
        "  \"correction\": \"sae_j1349\",\n"
        "  \"cf\": 1.00,\n"
        "  \"sheet_date\": \"2026-05-23\",\n"
        "  \"gear\": \"\",\n"
        "  \"six_pt_whp\": null,\n"
        "  \"pulls\": [{\"whp\": 297.88, \"wtq\": 244.37, \"note\": \"RunFile_001\"}],\n"
        "  \"summary\": \"1 short plain-English line summarizing what was read.\"\n"
        "}"
    )
    parts.append({"text": prompt})

    last_err = "No Gemini model responded"
    for model in GEMINI_AERO_MODELS:
        gen_cfg: Dict[str, Any] = {
            "temperature": 0.0,
            "responseMimeType": "application/json",
            "maxOutputTokens": 900,
        }
        if model == "gemini-3-flash-preview":
            gen_cfg["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
        elif model.startswith("gemini-3.5"):
            gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
        payload = json.dumps({
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": gen_cfg,
        }).encode("utf-8")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        req = urllib.request.Request(
            url,
            data=payload,
            method="POST",
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        )
        try:
            with urllib.request.urlopen(req, timeout=25) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            text = (
                body.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
                .strip()
            )
            if not text:
                last_err = f"{model}: empty response"
                continue
            cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.I | re.S).strip()
            parsed = json.loads(cleaned)
            parsed["_model_used"] = model
            return parsed
        except urllib.error.HTTPError as exc:
            last_err = f"{model}: HTTP {exc.code}"
            if exc.code in (401, 403):
                raise RuntimeError("GEMINI_API_KEY was rejected (401/403). Check your key in .env.") from exc
        except Exception as exc:
            last_err = f"{model}: {exc}"
    raise RuntimeError(last_err)


def _normalize_dyno_sheet_vision_result(raw: Dict[str, Any]) -> Dict[str, Any]:
    corr_raw = str(raw.get("correction") or "").strip().lower()
    corr_map = {
        "sae_j1349": "sae_j1349",
        "sae": "sae_j1349",
        "std": "std",
        "sae_j607": "std",
        "din_70020": "din_70020",
        "din": "din_70020",
        "uncorrected": "uncorrected",
        "actual": "uncorrected",
        "none": "uncorrected",
    }
    correction = corr_map.get(corr_raw, "")

    def _opt_num(val: Any, lo: float, hi: float, ndigits: int = 2) -> Optional[float]:
        try:
            v = float(val)
            if lo <= v <= hi:
                return round(v, ndigits)
        except (TypeError, ValueError):
            pass
        return None

    cf = _opt_num(raw.get("cf"), 0.75, 1.35, 3)
    six_pt = _opt_num(raw.get("six_pt_whp"), 40.0, 2000.0, 1)
    sheet_date = str(raw.get("sheet_date") or "").strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", sheet_date):
        sheet_date = ""

    pulls_out: List[Dict[str, Any]] = []
    for p in (raw.get("pulls") or [])[:4]:
        if not isinstance(p, dict):
            continue
        whp = _opt_num(p.get("whp"), 40.0, 2500.0, 2)
        wtq = _opt_num(p.get("wtq"), 30.0, 2500.0, 2)
        if whp is None and wtq is None:
            continue
        pulls_out.append({
            "whp": whp,
            "wtq": wtq,
            "note": str(p.get("note") or "").strip()[:60],
        })

    return {
        "status": "ok",
        "make": str(raw.get("make") or "").strip()[:80],
        "correction": correction,
        "cf": cf,
        "sheet_date": sheet_date,
        "gear": str(raw.get("gear") or "").strip()[:20],
        "six_pt_whp": six_pt,
        "pulls": pulls_out,
        "summary": str(raw.get("summary") or "").strip(),
        "model_used": str(raw.get("_model_used") or ""),
    }


def _consume_vision_call() -> tuple[bool, int, int]:
    """Atomically check and increment the per-event Gemini call cap."""
    with _lock:
        ev = load_event()
        used = int(ev.get("aero_photo_calls", 0))
        cap = int(ev.get("aero_photo_cap", DEFAULT_AERO_PHOTO_CAP))
        if used >= cap:
            return False, used, cap
        used += 1
        ev["aero_photo_calls"] = used
        save_event(ev)
        return True, used, cap


def _heuristic_image_kind(filename: str) -> str:
    low = filename.lower()
    if any(tok in low for tok in ("dyno", "sheet", "winpep", "pull", "chart", "graph", "runfile", "mce")):
        return "dyno_sheet"
    return "car_photo"


def _classify_images_vision(image_items: List[tuple[str, bytes]], api_key: str) -> Dict[str, str]:
    """Classify uploaded images as 'car_photo' or 'dyno_sheet' in one Gemini Vision call."""
    parts: List[Dict[str, Any]] = []
    names: List[str] = []
    for name, raw in image_items[:6]:
        if len(raw) > 12 * 1024 * 1024:
            continue
        mime = mimetypes.guess_type(name)[0] or "image/jpeg"
        if not mime.startswith("image/"):
            mime = "image/jpeg"
        names.append(name)
        parts.append({"text": f"Image {len(names)}: {name}"})
        parts.append({"inline_data": {"mime_type": mime, "data": base64.b64encode(raw).decode("ascii")}})
    if not names:
        return {}
    prompt = (
        "Classify each image above as either \"dyno_sheet\" (a chassis dyno chart/printout/screen showing HP/torque curves or run numbers) "
        "or \"car_photo\" (a photo of a vehicle/car exterior, aero, wheels, or paddock car).\n"
        "Return ONLY valid JSON mapping each exact filename to \"dyno_sheet\" or \"car_photo\", e.g.:\n"
        "{\"classifications\": {\"IMG_1.jpg\": \"car_photo\", \"sheet.jpg\": \"dyno_sheet\"}}"
    )
    parts.append({"text": prompt})
    for model in GEMINI_AERO_MODELS:
        gen_cfg: Dict[str, Any] = {"temperature": 0.0, "responseMimeType": "application/json", "maxOutputTokens": 400}
        if model == "gemini-3-flash-preview":
            gen_cfg["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
        elif model.startswith("gemini-3.5"):
            gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
        payload = json.dumps({"contents": [{"role": "user", "parts": parts}], "generationConfig": gen_cfg}).encode("utf-8")
        req = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            data=payload,
            method="POST",
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            text = body.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "").strip()
            if not text:
                continue
            cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.I | re.S).strip()
            parsed = json.loads(cleaned)
            cls = parsed.get("classifications") if isinstance(parsed, dict) else {}
            if isinstance(cls, dict):
                return {
                    n: ("dyno_sheet" if str(cls.get(n, "")).strip().lower() == "dyno_sheet" else "car_photo")
                    for n in names
                }
        except Exception:
            continue
    return {n: _heuristic_image_kind(n) for n in names}

_lock = threading.RLock()


# --------------------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------------------

def _today_iso() -> str:
    return datetime.now().astimezone().strftime("%Y-%m-%d")


def _now_iso() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def safe_name(raw: str, fallback: str = "file") -> str:
    base = os.path.basename((raw or "").replace("\\", "/"))
    base = re.sub(r"[^A-Za-z0-9._\- ,()#+]", "_", base).strip().strip(".")
    return (base or fallback)[:160]


def slug(raw: str) -> str:
    s = re.sub(r"[^A-Za-z0-9]+", "-", (raw or "").strip()).strip("-").lower()
    return s[:40] or "car"


def _read_json(path: Path, default: Any) -> Any:
    try:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh)
    except FileNotFoundError:
        return default
    except json.JSONDecodeError:
        # Keep a copy of the corrupt file rather than silently losing it
        shutil.copy2(path, path.with_suffix(path.suffix + f".corrupt-{int(time.time())}"))
        return default


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2, ensure_ascii=False)
    os.replace(tmp, path)  # atomic on Windows + POSIX


def _unique_path(folder: Path, name: str) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    cand = folder / name
    if not cand.exists():
        return cand
    stem, ext = os.path.splitext(name)
    i = 2
    while (folder / f"{stem} ({i}){ext}").exists():
        i += 1
    return folder / f"{stem} ({i}){ext}"


def _inside(base: Path, target: Path) -> bool:
    try:
        target.resolve().relative_to(base.resolve())
        return True
    except ValueError:
        return False


def default_watch_folders() -> List[str]:
    home = Path.home()
    out: List[str] = []
    if platform.system() == "Windows":
        out += [r"C:\AIM_SPORT\RaceStudio3\user\data", str(home / "Documents" / "AIM_SPORT")]
    out.append(str(home / "Downloads"))
    return out


# --------------------------------------------------------------------------------------
# Event + car storage
# --------------------------------------------------------------------------------------

def event_dir() -> Path:
    active_path = DATA_ROOT / "active_event.json"
    active = _read_json(active_path, {}).get("event_id")
    if not active:
        active = f"{_today_iso()}-wtcc-thunderhill-east"
        _write_json(active_path, {"event_id": active})
    return DATA_ROOT / safe_name(active)


def event_path() -> Path:
    return event_dir() / "event.json"


DEFAULT_EVENT: Dict[str, Any] = {
    "name": "WTCC Test Day — Thunderhill East",
    "date": "",
    "track": "Thunderhill East",
    "drop_pin": "",
    "flag_threshold_pct": 5.0,
    "default_correction": "sae_j1349",
    "dyno_make": "",
    "lookback_hours": 36,
    "aero_photo_calls": 0,
    "aero_photo_cap": DEFAULT_AERO_PHOTO_CAP,
    "watch_folders": [],
    "assigned_sources": {},
    "dismissed_sources": [],
}


def load_event() -> Dict[str, Any]:
    with _lock:
        ev = _read_json(event_path(), None)
        if ev is None:
            ev = dict(DEFAULT_EVENT)
            ev["date"] = _today_iso()
            ev["drop_pin"] = datetime.now().astimezone().strftime("%m%d")
            ev["watch_folders"] = default_watch_folders()
            ev["created_at"] = _now_iso()
            _write_json(event_path(), ev)
        for k, v in DEFAULT_EVENT.items():
            ev.setdefault(k, v if not isinstance(v, (dict, list)) else type(v)())
        if not ev.get("date"):
            ev["date"] = _today_iso()
        return ev


def save_event(ev: Dict[str, Any]) -> None:
    with _lock:
        _write_json(event_path(), ev)


def cars_dir() -> Path:
    return event_dir() / "cars"


def car_dir(car_id: str) -> Path:
    d = cars_dir() / safe_name(car_id)
    if not _inside(cars_dir(), d):
        raise HTTPException(400, "Bad car id")
    return d


def load_car(car_id: str) -> Dict[str, Any]:
    car = _read_json(car_dir(car_id) / "car.json", None)
    if car is None:
        raise HTTPException(404, f"Car {car_id} not found")
    return car


def save_car(car: Dict[str, Any]) -> Dict[str, Any]:
    with _lock:
        car["updated_at"] = _now_iso()
        _write_json(car_dir(car["id"]) / "car.json", car)
    return car


def list_cars() -> List[Dict[str, Any]]:
    out = []
    if cars_dir().exists():
        for d in cars_dir().iterdir():
            c = _read_json(d / "car.json", None)
            if c and not c.get("deleted"):
                out.append(c)

    def sort_key(c: Dict[str, Any]):
        num = re.sub(r"\D", "", str(c.get("car_number", "")))
        return (int(num) if num else 10**9, str(c.get("car_number", "")), c.get("created_at", ""))

    return sorted(out, key=sort_key)


def _file_entry(path: Path, source: str, origin: str = "") -> Dict[str, Any]:
    st = path.stat()
    return {
        "name": path.name,
        "size": st.st_size,
        "mtime": datetime.fromtimestamp(st.st_mtime).astimezone().isoformat(timespec="seconds"),
        "source": source,
        "origin": origin,
        "added_at": _now_iso(),
    }


def attach_file_to_car(car: Dict[str, Any], src_path: Path, source: str, move: bool = False) -> Dict[str, Any]:
    dest = _unique_path(car_dir(car["id"]) / "files", safe_name(src_path.name))
    if move:
        shutil.move(str(src_path), dest)
    else:
        shutil.copy2(src_path, dest)
    entry = _file_entry(dest, source, origin=str(src_path.resolve()))
    car.setdefault("files", []).append(entry)
    if not car.get("selected_files"):
        car["selected_files"] = [entry["name"]]
    return entry


# --------------------------------------------------------------------------------------
# Inbox scanning: inbox folder + watch folders + USB/SD drives
# --------------------------------------------------------------------------------------

def inbox_dir() -> Path:
    return event_dir() / "inbox"


def removable_drives() -> List[Dict[str, str]]:
    drives: List[Dict[str, str]] = []
    system = platform.system()
    if system == "Windows":
        try:
            import ctypes

            bitmask = ctypes.windll.kernel32.GetLogicalDrives()  # type: ignore[attr-defined]
            for i, letter in enumerate(string.ascii_uppercase):
                if bitmask & (1 << i):
                    root = f"{letter}:\\"
                    dtype = ctypes.windll.kernel32.GetDriveTypeW(root)  # type: ignore[attr-defined]
                    if dtype == 2:  # DRIVE_REMOVABLE (SD cards, most USB sticks)
                        drives.append({"path": root, "label": f"{letter}: (removable)"})
                    elif dtype == 3 and letter not in ("C",):
                        drives.append({"path": root, "label": f"{letter}: (USB/fixed)"})
        except Exception:
            pass
    elif system == "Darwin":
        vols = Path("/Volumes")
        if vols.exists():
            for v in vols.iterdir():
                try:
                    if v.name in {"Recovery", "Preboot", "VM", "Update", "Macintosh HD", "Data"} or v.name.startswith("com.apple"):
                        continue
                    if v.is_dir() and not v.is_symlink() and os.path.ismount(v):
                        drives.append({"path": str(v), "label": v.name})
                except OSError:
                    continue
    else:
        for base in (Path("/media") / os.environ.get("USER", ""), Path("/run/media") / os.environ.get("USER", "")):
            if base.exists():
                drives += [{"path": str(v), "label": v.name} for v in base.iterdir() if v.is_dir()]
    return drives


def _scan_folder(folder: Path, cutoff: float, max_depth: int, limit: int = 4000) -> List[Path]:
    found: List[Path] = []
    if not folder.exists() or not folder.is_dir():
        return found
    base_depth = len(folder.parts)
    for root, dirs, files in os.walk(folder):
        depth = len(Path(root).parts) - base_depth
        dirs[:] = [
            d for d in dirs
            if not d.startswith(".") and d.lower() not in {"$recycle.bin", "system volume information", "dcim", "node_modules"}
        ]
        if depth >= max_depth:
            dirs[:] = []
        for f in files:
            if f.startswith("."):
                continue
            ext = os.path.splitext(f)[1].lower()
            if ext not in TELEMETRY_EXT:
                continue
            p = Path(root) / f
            try:
                st = p.stat()
            except OSError:
                continue
            if max(st.st_mtime, st.st_ctime) < cutoff or st.st_size == 0:
                continue
            if ext in {".txt", ".log", ".csv"} and st.st_size < 2048:
                continue  # tiny notes / settings files, not telemetry
            found.append(p)
            if len(found) >= limit:
                return found
    return found


def _inbox_item(p: Path, kind: str, ev: Dict[str, Any]) -> Dict[str, Any]:
    st = p.stat()
    key = str(p.resolve())
    latest_ts = max(st.st_mtime, st.st_ctime)
    stable = (time.time() - st.st_mtime) >= STABLE_SECONDS
    return {
        "key": key,
        "name": p.name,
        "folder": str(p.parent),
        "kind": kind,
        "size": st.st_size,
        "mtime": datetime.fromtimestamp(latest_ts).astimezone().isoformat(timespec="seconds"),
        "stable": stable,
        "assigned_to": ev.get("assigned_sources", {}).get(key),
        "unsupported_hint": (
            "AiM RaceStudio 2 .drk — export CSV in RaceStudio 2" if p.suffix.lower() == ".drk"
            else "MoTeC .ldx is the lap marker sidecar — attach it together with the .ld" if p.suffix.lower() == ".ldx"
            else None
        ),
    }


# --------------------------------------------------------------------------------------
# API
# --------------------------------------------------------------------------------------

router = APIRouter(prefix="/api/paddock")


@router.get("/health")
def health():
    return {"ok": True, "event_dir": str(event_dir()), "time": _now_iso()}


@router.get("/event")
def get_event():
    ev = load_event()
    ev["_event_dir"] = str(event_dir())
    ev["_platform"] = platform.system()
    ev["_gemini_configured"] = bool(_get_gemini_api_key())
    return ev


@router.put("/event")
async def put_event(req: Request):
    patch = await req.json()
    ev = load_event()
    for k in ("name", "date", "track", "drop_pin", "flag_threshold_pct", "default_correction",
              "dyno_make", "lookback_hours", "aero_photo_cap", "watch_folders"):
        if k in patch:
            ev[k] = patch[k]
    save_event(ev)
    return ev


@router.get("/cars")
def get_cars():
    return list_cars()


@router.post("/cars")
async def create_car(req: Request):
    body = await req.json()
    number = str(body.get("car_number", "")).strip()
    name = str(body.get("driver_name", "")).strip()
    if not number and not name:
        raise HTTPException(400, "Car number or driver name required")
    car_id = f"{slug(number or 'x')}-{slug(name)}-{uuid.uuid4().hex[:4]}"
    ev = load_event()
    default_dyno: Dict[str, Any] = {
        "pulls": [],
        "make": ev.get("dyno_make", ""),
        "correction": ev.get("default_correction", "sae_j1349"),
    }
    if isinstance(body.get("dyno"), dict):
        default_dyno.update(body["dyno"])
        default_dyno.setdefault("pulls", [])
    car = {
        "id": car_id,
        "car_number": number,
        "driver_name": name,
        "email": str(body.get("email", "")).strip(),
        "logger": body.get("logger", ""),
        "consent": bool(body.get("consent", False)),
        "created_at": _now_iso(),
        "files": [],
        "selected_files": [],
        "photos": [],
        "car_photos": [],
        "dyno": default_dyno,
        "vehicle": {},
        "aero": {},
        "weight_source": body.get("weight_source", "estimated"),
        "track_weather": {},
        "review": {"status": "pending", "notes": ""},
        "email_status": "none",
        "notes": "",
    }
    for k in ("vehicle", "weight_lbs", "weight_source", "tires", "notes"):
        if k in body:
            car[k] = body[k]
    return save_car(car)


@router.get("/cars/{car_id}")
def get_car(car_id: str):
    return load_car(car_id)


@router.put("/cars/{car_id}")
async def update_car(car_id: str, req: Request):
    patch = await req.json()
    with _lock:
        car = load_car(car_id)
        for k, v in patch.items():
            if k in ("id", "files", "photos", "car_photos", "created_at"):
                continue
            car[k] = v
        return save_car(car)


@router.delete("/cars/{car_id}")
def delete_car(car_id: str):
    with _lock:
        car = load_car(car_id)
        car["deleted"] = True
        save_car(car)
    return {"ok": True}


@router.post("/cars/{car_id}/files")
async def upload_car_files(car_id: str, files: List[UploadFile] = File(...), source: str = Form("drag-drop")):
    with _lock:
        car = load_car(car_id)
        added = []
        for uf in files:
            data = await uf.read()
            if len(data) > MAX_UPLOAD_BYTES:
                raise HTTPException(413, f"{uf.filename} is larger than 300 MB")
            dest = _unique_path(car_dir(car_id) / "files", safe_name(uf.filename or "upload.bin"))
            dest.write_bytes(data)
            entry = _file_entry(dest, source, origin=uf.filename or "")
            car.setdefault("files", []).append(entry)
            added.append(entry)
        if added and not car.get("selected_files"):
            car["selected_files"] = [added[0]["name"]]
        save_car(car)
    return {"added": added, "car": car}


@router.get("/cars/{car_id}/files/{name}")
def download_car_file(car_id: str, name: str):
    p = car_dir(car_id) / "files" / safe_name(name)
    if not p.exists() or not _inside(car_dir(car_id), p):
        raise HTTPException(404, "File not found")
    return FileResponse(p, filename=p.name)


@router.delete("/cars/{car_id}/files/{name}")
def delete_car_file(car_id: str, name: str):
    with _lock:
        car = load_car(car_id)
        ev = load_event()
        entry = next((f for f in car.get("files", []) if f["name"] == name), None)
        p = car_dir(car_id) / "files" / safe_name(name)
        if p.exists() and _inside(car_dir(car_id), p):
            if entry and entry.get("source") == "inbox":
                # Came from the Inbox folder (moved in) -> put it back so it can be re-attached
                restored = _unique_path(inbox_dir(), p.name)
                shutil.move(str(p), restored)
            else:
                trash = _unique_path(car_dir(car_id) / "removed", p.name)
                shutil.move(str(p), trash)  # never hard-delete participant data
        if entry and entry.get("origin"):
            try:
                origin_key = str(Path(entry["origin"]).resolve())
            except OSError:
                origin_key = entry["origin"]
            sources = ev.get("assigned_sources", {})
            for k in (origin_key, entry["origin"]):
                if sources.get(k) == car_id:
                    sources.pop(k, None)
            save_event(ev)
        car["files"] = [f for f in car.get("files", []) if f["name"] != name]
        car["selected_files"] = [n for n in car.get("selected_files", []) if n != name]
        save_car(car)
    return car


@router.post("/cars/{car_id}/photos")
async def upload_photos(car_id: str, files: List[UploadFile] = File(...)):
    with _lock:
        car = load_car(car_id)
        for uf in files:
            data = await uf.read()
            if len(data) > MAX_UPLOAD_BYTES:
                raise HTTPException(413, "Photo too large")
            dest = _unique_path(car_dir(car_id) / "dyno_sheets", safe_name(uf.filename or "dyno_sheet.jpg"))
            dest.write_bytes(data)
            car.setdefault("photos", []).append({"name": dest.name, "added_at": _now_iso()})
        save_car(car)
    return car


@router.get("/cars/{car_id}/photos/{name}")
def get_photo(car_id: str, name: str):
    p = car_dir(car_id) / "dyno_sheets" / safe_name(name)
    if not p.exists() or not _inside(car_dir(car_id), p):
        raise HTTPException(404, "Photo not found")
    return FileResponse(p)


@router.post("/cars/{car_id}/dyno-sheet-scan")
async def scan_dyno_sheet(car_id: str):
    """Scan the car's uploaded dyno sheet photo(s)/PDF with Gemini Vision to populate pulls & correction."""
    with _lock:
        car = load_car(car_id)
        photo_paths = [
            car_dir(car_id) / "dyno_sheets" / safe_name(p["name"])
            for p in (car.get("photos") or [])[-3:]
        ]
        photo_paths = [p for p in photo_paths if p.exists() and _inside(car_dir(car_id), p)]

    if not photo_paths:
        return {"status": "no_photos", "message": "Add a dyno sheet photo first.", "car": car}

    api_key = _get_gemini_api_key()
    if not api_key:
        return {
            "status": "no_key",
            "message": "No GEMINI_API_KEY set in .env — photo saved. Enter dyno numbers manually.",
            "car": car,
        }

    # Shares the same hard per-event Gemini call cap (100 calls/event in event.json)
    with _lock:
        ev = load_event()
        calls_used = int(ev.get("aero_photo_calls", 0))
        calls_cap = int(ev.get("aero_photo_cap", DEFAULT_AERO_PHOTO_CAP))
        if calls_used >= calls_cap:
            return {
                "status": "cap_reached",
                "message": f"Vision call cap reached ({calls_used}/{calls_cap} this event) — photo saved. Enter numbers manually.",
                "calls_used": calls_used,
                "calls_cap": calls_cap,
                "car": car,
            }
        calls_used += 1
        ev["aero_photo_calls"] = calls_used
        save_event(ev)

    try:
        raw = _call_gemini_dyno_sheet_vision(photo_paths, api_key)
        res = _normalize_dyno_sheet_vision_result(raw)
        res["calls_used"] = calls_used
        res["calls_cap"] = calls_cap
        res["car"] = car
        return res
    except Exception as exc:
        return {
            "status": "offline_or_error",
            "message": f"Dyno sheet auto-scan unavailable ({exc}) — photo saved. Enter numbers manually.",
            "calls_used": calls_used,
            "calls_cap": calls_cap,
            "car": car,
        }


@router.post("/cars/{car_id}/smart-ingest")
async def smart_ingest(car_id: str, files: List[UploadFile] = File(...)):
    """Unified single-upload endpoint: accepts any mix of telemetry files, car photos, and dyno sheet photos/PDFs.
    Automatically classifies each file, saves to the right folder, runs Vision on new car photos & dyno sheets,
    and returns everything ready for instant solve & alignment verification.
    """
    raw_items: List[tuple[str, bytes, str]] = []
    for uf in files:
        data = await uf.read()
        if not data:
            continue
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, f"{uf.filename} is larger than 300 MB")
        name = safe_name(uf.filename or "upload.bin")
        ext = os.path.splitext(name)[1].lower()
        raw_items.append((name, data, ext))

    if not raw_items:
        raise HTTPException(400, "No readable files uploaded")

    api_key = _get_gemini_api_key()
    image_items = [(n, d) for (n, d, ext) in raw_items if ext in CAR_PHOTO_EXT]
    img_kinds: Dict[str, str] = {}
    if image_items:
        if api_key:
            ok_cap, _, _ = _consume_vision_call()
            if ok_cap:
                img_kinds = _classify_images_vision(image_items, api_key)
            else:
                img_kinds = {n: _heuristic_image_kind(n) for (n, _) in image_items}
        else:
            img_kinds = {n: _heuristic_image_kind(n) for (n, _) in image_items}

    classified: List[Dict[str, str]] = []
    notices: List[str] = []
    added_telemetry: List[Dict[str, Any]] = []
    new_car_photo_paths: List[Path] = []
    new_dyno_sheet_paths: List[Path] = []

    with _lock:
        car = load_car(car_id)
        for name, data, ext in raw_items:
            if ext in TELEMETRY_EXT:
                dest = _unique_path(car_dir(car_id) / "files", name)
                dest.write_bytes(data)
                entry = _file_entry(dest, "smart-upload", origin=name)
                car.setdefault("files", []).append(entry)
                added_telemetry.append(entry)
                classified.append({"name": dest.name, "kind": "telemetry"})
            elif ext == ".pdf":
                dest = _unique_path(car_dir(car_id) / "dyno_sheets", name)
                dest.write_bytes(data)
                car.setdefault("photos", []).append({"name": dest.name, "added_at": _now_iso()})
                new_dyno_sheet_paths.append(dest)
                classified.append({"name": dest.name, "kind": "dyno_sheet"})
            elif ext in CAR_PHOTO_EXT:
                kind = img_kinds.get(name, _heuristic_image_kind(name))
                if kind == "dyno_sheet":
                    dest = _unique_path(car_dir(car_id) / "dyno_sheets", name)
                    dest.write_bytes(data)
                    car.setdefault("photos", []).append({"name": dest.name, "added_at": _now_iso()})
                    new_dyno_sheet_paths.append(dest)
                    classified.append({"name": dest.name, "kind": "dyno_sheet"})
                else:
                    dest = _unique_path(car_dir(car_id) / "car_photos", name)
                    dest.write_bytes(data)
                    car.setdefault("car_photos", []).append({"name": dest.name, "added_at": _now_iso()})
                    new_car_photo_paths.append(dest)
                    classified.append({"name": dest.name, "kind": "car_photo"})
            else:
                classified.append({"name": name, "kind": "ignored"})
                notices.append(f"Skipped unsupported file: {name}")

        # Smart telemetry selection when 1+ telemetry files arrive
        if added_telemetry:
            exts = {os.path.splitext(e["name"])[1].lower() for e in added_telemetry}
            is_lap_group = len(added_telemetry) > 1 and (
                exts == {".csv"} and all("lap" in e["name"].lower() for e in added_telemetry)
                or exts == {".ld", ".ldx"}
            )
            if is_lap_group or len(added_telemetry) == 1:
                car["selected_files"] = [e["name"] for e in added_telemetry]
            else:
                # Multiple separate sessions uploaded together -> keep all, auto-select the largest session
                best_t = max(added_telemetry, key=lambda e: int(e.get("size") or 0))
                car["selected_files"] = [best_t["name"]]
                notices.append(
                    f"Saved {len(added_telemetry)} telemetry files — auto-selected {best_t['name']} for testing (tick another below to switch)."
                )
        vehicle_hint = (car.get("vehicle") or {}).get("label", "")
        save_car(car)

    aero_result: Optional[Dict[str, Any]] = None
    dyno_result: Optional[Dict[str, Any]] = None

    if new_car_photo_paths:
        if not api_key:
            aero_result = {"status": "no_key", "message": "Car photo saved (no GEMINI_API_KEY in .env — pick car & aero manually)."}
        else:
            ok_cap, used, cap = _consume_vision_call()
            if not ok_cap:
                aero_result = {"status": "cap_reached", "message": f"Photo cap reached ({used}/{cap}) — pick car & aero manually."}
            else:
                try:
                    raw = _call_gemini_aero_vision(new_car_photo_paths, vehicle_hint, api_key)
                    aero_result = _normalize_aero_vision_result(raw)
                    aero_result["calls_used"] = used
                    aero_result["calls_cap"] = cap
                except Exception as exc:
                    aero_result = {"status": "offline_or_error", "message": f"Car photo scan unavailable ({exc})."}

    if new_dyno_sheet_paths:
        if not api_key:
            dyno_result = {"status": "no_key", "message": "Dyno sheet saved (no GEMINI_API_KEY in .env — enter numbers manually)."}
        else:
            ok_cap, used, cap = _consume_vision_call()
            if not ok_cap:
                dyno_result = {"status": "cap_reached", "message": f"Vision cap reached ({used}/{cap}) — enter dyno numbers manually."}
            else:
                try:
                    raw = _call_gemini_dyno_sheet_vision(new_dyno_sheet_paths, api_key)
                    dyno_result = _normalize_dyno_sheet_vision_result(raw)
                    dyno_result["calls_used"] = used
                    dyno_result["calls_cap"] = cap
                except Exception as exc:
                    dyno_result = {"status": "offline_or_error", "message": f"Dyno sheet scan unavailable ({exc})."}

    return {
        "car": load_car(car_id),
        "classified": classified,
        "aero_result": aero_result,
        "dyno_result": dyno_result,
        "notices": notices,
    }


@router.post("/cars/{car_id}/car-photos")
async def upload_car_photos(car_id: str, files: List[UploadFile] = File(...)):
    with _lock:
        car = load_car(car_id)
        for uf in files:
            data = await uf.read()
            if len(data) > MAX_UPLOAD_BYTES:
                raise HTTPException(413, "Car photo too large")
            ext = os.path.splitext(uf.filename or "")[1].lower()
            if ext not in CAR_PHOTO_EXT:
                raise HTTPException(400, f"{uf.filename} is not a supported image (.jpg, .png, .webp, .heic)")
            dest = _unique_path(car_dir(car_id) / "car_photos", safe_name(uf.filename or "car.jpg"))
            dest.write_bytes(data)
            car.setdefault("car_photos", []).append({"name": dest.name, "added_at": _now_iso()})
        save_car(car)
    return car


@router.get("/cars/{car_id}/car-photos/{name}")
def get_car_photo(car_id: str, name: str):
    p = car_dir(car_id) / "car_photos" / safe_name(name)
    if not p.exists() or not _inside(car_dir(car_id), p):
        raise HTTPException(404, "Car photo not found")
    return FileResponse(p)


@router.delete("/cars/{car_id}/car-photos/{name}")
def delete_car_photo(car_id: str, name: str):
    with _lock:
        car = load_car(car_id)
        p = car_dir(car_id) / "car_photos" / safe_name(name)
        if p.exists() and _inside(car_dir(car_id), p):
            trash = _unique_path(car_dir(car_id) / "removed", p.name)
            shutil.move(str(p), trash)
        car["car_photos"] = [x for x in car.get("car_photos", []) if x["name"] != name]
        save_car(car)
    return car


@router.post("/cars/{car_id}/aero-photo")
async def analyze_car_aero_photo(car_id: str, files: Optional[List[UploadFile]] = File(None)):
    """Analyze uploaded (or previously saved) car photos with Gemini Flash using local GEMINI_API_KEY."""
    with _lock:
        car = load_car(car_id)
        if files:
            for uf in files:
                data = await uf.read()
                if not data:
                    continue
                if len(data) > MAX_UPLOAD_BYTES:
                    raise HTTPException(413, "Car photo too large")
                ext = os.path.splitext(uf.filename or "")[1].lower()
                if ext not in CAR_PHOTO_EXT:
                    raise HTTPException(400, f"{uf.filename} is not a supported image")
                dest = _unique_path(car_dir(car_id) / "car_photos", safe_name(uf.filename or "car.jpg"))
                dest.write_bytes(data)
                car.setdefault("car_photos", []).append({"name": dest.name, "added_at": _now_iso()})
            save_car(car)
        photo_paths = [
            car_dir(car_id) / "car_photos" / safe_name(p["name"])
            for p in (car.get("car_photos") or [])[-4:]
        ]
        photo_paths = [p for p in photo_paths if p.exists() and _inside(car_dir(car_id), p)]
        vehicle_hint = (car.get("vehicle") or {}).get("label", "")

    if not photo_paths:
        return {"status": "no_photos", "message": "Add at least one car photo first.", "car": car, "features": AERO_FEATURE_CATALOG}

    api_key = _get_gemini_api_key()
    if not api_key:
        return {
            "status": "no_key",
            "message": "No GEMINI_API_KEY set in .env — photo saved. Use the Aero trim dropdown below.",
            "car": car,
            "features": AERO_FEATURE_CATALOG,
        }

    # Hard per-event call cap (tracked in event.json, incremented BEFORE calling Gemini so retries can't exceed cap)
    with _lock:
        ev = load_event()
        calls_used = int(ev.get("aero_photo_calls", 0))
        calls_cap = int(ev.get("aero_photo_cap", DEFAULT_AERO_PHOTO_CAP))
        if calls_used >= calls_cap:
            return {
                "status": "cap_reached",
                "message": f"Photo aero cap reached ({calls_used}/{calls_cap} calls this event) — photo saved. Use the Aero trim dropdown below.",
                "calls_used": calls_used,
                "calls_cap": calls_cap,
                "car": car,
                "features": AERO_FEATURE_CATALOG,
            }
        calls_used += 1
        ev["aero_photo_calls"] = calls_used
        save_event(ev)

    try:
        raw = _call_gemini_aero_vision(photo_paths, vehicle_hint, api_key)
        result = _normalize_aero_vision_result(raw)
        result["calls_used"] = calls_used
        result["calls_cap"] = calls_cap
        result["car"] = car
        return result
    except Exception as exc:
        return {
            "status": "offline_or_error",
            "message": f"Auto aero unavailable ({exc}) — photo saved. Use the Aero trim dropdown below.",
            "calls_used": calls_used,
            "calls_cap": calls_cap,
            "car": car,
            "features": AERO_FEATURE_CATALOG,
        }


@router.post("/cars/{car_id}/sheet")
async def save_sheet_pdf(car_id: str, file: UploadFile = File(...)):
    """Browser-generated LapDyno PDF sheet for this car (kept in results/ and used for the email)."""
    with _lock:
        car = load_car(car_id)
        data = await file.read()
        dest = car_dir(car_id) / "results" / safe_name(file.filename or "lapdyno_sheet.pdf")
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        car["sheet_pdf"] = dest.name
        save_car(car)
    return car


@router.get("/cars/{car_id}/sheet")
def get_sheet_pdf(car_id: str):
    car = load_car(car_id)
    if not car.get("sheet_pdf"):
        raise HTTPException(404, "No sheet yet")
    p = car_dir(car_id) / "results" / safe_name(car["sheet_pdf"])
    return FileResponse(p, media_type="application/pdf", filename=p.name)


@router.post("/cars/{car_id}/outbox")
async def write_outbox(car_id: str, req: Request):
    """Writes the reviewed results email to outbox/ for Antigravity to turn into a Gmail draft."""
    body = await req.json()
    with _lock:
        car = load_car(car_id)
        if not car.get("email"):
            raise HTTPException(400, "Car has no email address")
        if not car.get("consent"):
            raise HTTPException(400, "Driver consent is not ticked for this car")
        if car.get("review", {}).get("status") not in ("ok", "ok_with_note"):
            raise HTTPException(400, "Car must be reviewed before an email is prepared")
        out = event_dir() / "outbox" / car["id"]
        out.mkdir(parents=True, exist_ok=True)
        (out / "body.md").write_text(body.get("body_md", ""), encoding="utf-8")
        attachment = None
        if car.get("sheet_pdf"):
            src = car_dir(car_id) / "results" / safe_name(car["sheet_pdf"])
            if src.exists():
                shutil.copy2(src, out / src.name)
                attachment = str((out / src.name).resolve())
        meta = {
            "car_id": car["id"],
            "to": car["email"],
            "subject": body.get("subject", ""),
            "body_file": str((out / "body.md").resolve()),
            "attachment": attachment,
            "prepared_at": _now_iso(),
            "draft_id": None,
        }
        _write_json(out / "email.json", meta)
        car["email_status"] = "ready"
        save_car(car)
    return meta


@router.get("/outbox")
def list_outbox():
    root = event_dir() / "outbox"
    items = []
    if root.exists():
        for d in sorted(root.iterdir()):
            meta = _read_json(d / "email.json", None)
            if meta:
                items.append(meta)
    return items


@router.get("/inbox")
def get_inbox(include_usb: bool = False):
    ev = load_event()
    cutoff = time.time() - float(ev.get("lookback_hours", 36)) * 3600.0
    dismissed = set(ev.get("dismissed_sources", []))
    items: List[Dict[str, Any]] = []
    seen = set()

    def add(paths: List[Path], kind: str):
        for p in paths:
            try:
                item = _inbox_item(p, kind, ev)
            except OSError:
                continue
            if item["key"] in seen or item["key"] in dismissed:
                continue
            seen.add(item["key"])
            items.append(item)

    inbox_dir().mkdir(parents=True, exist_ok=True)
    add(_scan_folder(inbox_dir(), 0, 2), "inbox")
    for folder in ev.get("watch_folders", []):
        add(_scan_folder(Path(os.path.expandvars(os.path.expanduser(folder))), cutoff, 5), "watch")
    drives = removable_drives()
    if include_usb:
        for d in drives:
            add(_scan_folder(Path(d["path"]), cutoff if ev.get("lookback_hours") else 0, 6), "usb")
    items.sort(key=lambda i: i["mtime"], reverse=True)
    return {"items": items, "drives": drives, "watch_folders": ev.get("watch_folders", []),
            "watch_folders_found": [os.path.isdir(os.path.expandvars(os.path.expanduser(f))) for f in ev.get("watch_folders", [])]}


@router.post("/inbox/assign")
async def assign_inbox(req: Request):
    body = await req.json()
    keys: List[str] = body.get("keys") or ([body["key"]] if body.get("key") else [])
    car_id = body.get("car_id")
    if not keys or not car_id:
        raise HTTPException(400, "keys and car_id required")
    with _lock:
        ev = load_event()
        car = load_car(car_id)
        added = []
        for key in keys:
            src = Path(key)
            if not src.exists() or not src.is_file():
                raise HTTPException(404, f"Source not found: {key}")
            if src.suffix.lower() not in TELEMETRY_EXT:
                raise HTTPException(400, f"Not a telemetry file: {src.name}")
            from_inbox = _inside(inbox_dir(), src)
            kind = "inbox" if from_inbox else ("usb" if any(key.startswith(d["path"]) for d in removable_drives()) else "watch")
            added.append(attach_file_to_car(car, src, kind, move=from_inbox))
            ev.setdefault("assigned_sources", {})[str(src.resolve())] = car_id
        save_car(car)
        save_event(ev)
    return {"added": added, "car": car}


@router.post("/inbox/dismiss")
async def dismiss_inbox(req: Request):
    body = await req.json()
    with _lock:
        ev = load_event()
        ds = set(ev.get("dismissed_sources", []))
        ds.update(body.get("keys", []))
        ev["dismissed_sources"] = sorted(ds)
        save_event(ev)
    return {"ok": True}


@router.post("/inbox/upload")
async def upload_inbox(files: List[UploadFile] = File(...), car_number: str = Form(""), pin: str = Form("")):
    """Phone / laptop drop: files land in inbox/ named with the car number for quick matching."""
    ev = load_event()
    if str(ev.get("drop_pin", "")) and pin.strip() != str(ev.get("drop_pin")):
        raise HTTPException(403, "Wrong event PIN")
    saved = []
    prefix = f"car{slug(car_number)}_" if car_number.strip() else ""
    for uf in files:
        data = await uf.read()
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, f"{uf.filename} is larger than 300 MB")
        if os.path.splitext(uf.filename or "")[1].lower() not in TELEMETRY_EXT:
            raise HTTPException(400, f"{uf.filename} is not a telemetry file")
        dest = _unique_path(inbox_dir(), prefix + safe_name(uf.filename or "upload.bin"))
        dest.write_bytes(data)
        saved.append(dest.name)
    return {"saved": saved}


@router.get("/export.csv")
def export_csv():
    ev = load_event()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow([
        "Car #", "Driver", "Email", "Consent", "Logger", "Vehicle", "Aero trim", "Aero CdA", "Tires",
        "Weight w/ driver (lbs)", "Weight source",
        "Telemetry file(s)", "Session time", "Track temp F", "Track baro inHg", "Track humidity %",
        "Dyno", "Dyno sheet date", "Dyno correction", "Dyno CF", "Dyno gear", "Dyno pulls",
        "Dyno best WHP", "Dyno best WTQ", "Dyno 6-pt WHP",
        "LapDyno peak WHP", "LapDyno peak WTQ", "LapDyno 6-pt WHP", "Correction used",
        "Delta WHP", "Delta %", "Flagged", "Car changed", "Review", "Review notes", "Email status", "Notes",
    ])
    for c in list_cars():
        d = c.get("dyno", {}) or {}
        pulls = [p for p in d.get("pulls", []) if p.get("whp")]
        best = max(pulls, key=lambda p: float(p.get("whp") or 0), default={})
        r = c.get("result", {}) or {}
        tw = c.get("track_weather", {}) or {}
        cmpd = c.get("comparison", {}) or {}
        aero = c.get("aero", {}) or {}
        w.writerow([
            c.get("car_number"), c.get("driver_name"), c.get("email"), "Y" if c.get("consent") else "N",
            c.get("logger"), r.get("vehicle_label") or (c.get("vehicle") or {}).get("label", ""),
            aero.get("trim", ""), aero.get("cda_m2", ""), c.get("tires", ""),
            c.get("weight_lbs", ""), c.get("weight_source", ""),
            "; ".join(c.get("selected_files", [])), r.get("session_time", ""),
            tw.get("ambient_temp_f", ""), tw.get("baro_inhg", ""), tw.get("humidity_pct", ""),
            d.get("make", "") or ev.get("dyno_make", ""), d.get("sheet_date", ""),
            d.get("correction", ""), d.get("cf", ""), d.get("gear", ""),
            len(pulls), best.get("whp", ""), best.get("wtq", ""), d.get("six_pt_whp", ""),
            r.get("peak_whp", ""), r.get("peak_wtq", ""), r.get("six_pt_whp", ""), r.get("correction", ""),
            cmpd.get("delta_whp", ""), cmpd.get("delta_pct", ""), "Y" if cmpd.get("flagged") else "",
            "Y" if c.get("car_changed") else "", (c.get("review") or {}).get("status", ""),
            (c.get("review") or {}).get("notes", ""), c.get("email_status", ""), c.get("notes", ""),
        ])
    fname = f"lapdyno_{safe_name(ev.get('date', 'event'))}_results.csv"
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{fname}"'})


@router.post("/backup")
async def backup(req: Request):
    body = await req.json()
    dest_dir = Path(body.get("dest") or (DATA_ROOT / "backups"))
    if not body.get("dest"):
        dest_dir.mkdir(parents=True, exist_ok=True)
    if not dest_dir.exists():
        raise HTTPException(400, f"Backup destination not found: {dest_dir}")
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    target = dest_dir / f"lapdyno_paddock_{event_dir().name}_{stamp}.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, _dirs, files in os.walk(event_dir()):
            for f in files:
                p = Path(root) / f
                zf.write(p, p.relative_to(event_dir().parent))
    return {"path": str(target), "bytes": target.stat().st_size}


@router.get("/netinfo")
def netinfo(request: Request):
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    port = request.url.port or 8765
    lan = sorted(ip for ip in ips if not ip.startswith("127."))
    return {"ips": lan, "port": port, "drop_urls": [f"http://{ip}:{port}/drop" for ip in lan]}


DROP_PAGE = """<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LapDyno file drop</title><style>
body{font:17px -apple-system,Segoe UI,Roboto,sans-serif;background:#0b1018;color:#e2e8f0;margin:0;padding:22px}
.card{max-width:460px;margin:auto;background:#121a27;border:1px solid #243246;border-radius:14px;padding:22px}
h1{font-size:22px;margin:0 0 6px}p{color:#94a3b8;margin:0 0 18px}label{display:block;margin:14px 0 6px;font-weight:600}
input{width:100%;box-sizing:border-box;font-size:17px;padding:12px;border-radius:10px;border:1px solid #2b3b52;background:#0b1018;color:#fff}
button{margin-top:20px;width:100%;font-size:18px;font-weight:700;padding:14px;border-radius:10px;border:0;background:#f59e0b;color:#111}
#msg{margin-top:16px;font-weight:600}</style></head><body><div class="card">
<h1>LapDyno file drop</h1><p>Send your logger file for the virtual dyno test. Results are emailed after we compare with your dyno sheet.</p>
<form id="f"><label>Car number</label><input name="car_number" required inputmode="numeric">
<label>Event PIN (on the sign)</label><input name="pin" inputmode="numeric">
<label>Logger file(s)</label><input type="file" name="files" multiple required>
<button>Upload</button></form><div id="msg"></div></div>
<script>document.getElementById('f').onsubmit=async e=>{e.preventDefault();const m=document.getElementById('msg');
m.textContent='Uploading…';try{const r=await fetch('/api/paddock/inbox/upload',{method:'POST',body:new FormData(e.target)});
const j=await r.json();m.textContent=r.ok?'✓ Got it: '+j.saved.join(', '):'✗ '+(j.detail||'Upload failed');}catch(x){m.textContent='✗ '+x}};</script>
</body></html>"""


def create_app() -> FastAPI:
    application = FastAPI(title="LapDyno Paddock Server", version="2027.1.0")
    application.include_router(router)

    @application.get("/drop", response_class=HTMLResponse)
    def drop_page():
        return DROP_PAGE

    @application.get("/")
    def root():
        if (UI_DIST / "paddock.html").exists():
            return FileResponse(UI_DIST / "paddock.html")
        return JSONResponse({"error": f"Paddock UI not built. Run: cd frontend && npm run build:paddock ({UI_DIST})"}, 503)

    if UI_DIST.exists():
        application.mount("/", StaticFiles(directory=UI_DIST, html=False), name="ui")
    return application


DATA_ROOT.mkdir(parents=True, exist_ok=True)
app = create_app()
