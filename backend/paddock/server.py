"""LapDyno Paddock Server — local, single-operator event storage for dyno-day shadow testing.

Deliberately tiny and independent of the Python physics engine:
  * All LapDyno solving happens in the browser (TypeScript engine) — one engine, one answer.
  * This server only stores files and JSON on disk, lists new logger files from watch folders
    and USB/SD drives, accepts phone uploads, writes an email outbox, and serves the UI.

Run:  python -m uvicorn paddock.server:app --host 0.0.0.0 --port 8765   (from backend/)
"""

from __future__ import annotations

import csv
import io
import json
import os
import platform
import re
import shutil
import socket
import string
import threading
import time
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
MAX_UPLOAD_BYTES = 300 * 1024 * 1024
STABLE_SECONDS = 3.0  # a file must stop changing this long before it is offered (half-written guard)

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
            if st.st_mtime < cutoff or st.st_size == 0:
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
    stable = (time.time() - st.st_mtime) >= STABLE_SECONDS
    return {
        "key": key,
        "name": p.name,
        "folder": str(p.parent),
        "kind": kind,
        "size": st.st_size,
        "mtime": datetime.fromtimestamp(st.st_mtime).astimezone().isoformat(timespec="seconds"),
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
    return ev


@router.put("/event")
async def put_event(req: Request):
    patch = await req.json()
    ev = load_event()
    for k in ("name", "date", "track", "drop_pin", "flag_threshold_pct", "default_correction",
              "dyno_make", "lookback_hours", "watch_folders"):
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
        "dyno": default_dyno,
        "vehicle": {},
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
            if k in ("id", "files", "photos", "created_at"):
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
        "Car #", "Driver", "Email", "Consent", "Logger", "Vehicle", "Tires",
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
        w.writerow([
            c.get("car_number"), c.get("driver_name"), c.get("email"), "Y" if c.get("consent") else "N",
            c.get("logger"), r.get("vehicle_label") or (c.get("vehicle") or {}).get("label", ""), c.get("tires", ""),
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
