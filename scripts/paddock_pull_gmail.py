#!/usr/bin/env python3
"""Pull logger files AND dyno sheet photos/PDFs emailed to AJ's Gmail into LapDyno Paddock.

Run by Antigravity (which has the `gmail` CLI and your sign-in):
    python scripts/paddock_pull_gmail.py                 # messages since the event date
    python scripts/paddock_pull_gmail.py --since 2027/01/06

- Telemetry files (.xrk, .vbo, .ld, .csv, .zip, ...) are saved to inbox/ as
  `car<NUMBER>_<original name>` using the first number found in the subject
  (e.g. "Car 46 - Tony Rodriguez"), so the console offers a one-click "Attach to #46".
- Dyno sheet photos/PDFs (.jpg, .png, .heic, .webp, .pdf) are uploaded directly to
  that car's Dyno sheet section if car #<NUMBER> is already checked in; otherwise
  saved to inbox/dyno_sheets/ so you can drag them in after check-in.

Already-pulled messages are remembered in inbox/.gmail_seen.json.
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import uuid
from pathlib import Path

GMAIL = shutil.which("gmail") or "gmail"  # resolves gmail.cmd on Windows
SERVER = os.environ.get("PADDOCK_SERVER", "http://127.0.0.1:8765")
TELEMETRY_EXT = {".xrk", ".xrz", ".zrk", ".drk", ".vbo", ".ld", ".ldx", ".ibt", ".csv", ".tsv", ".msl", ".txt", ".log", ".zip"}
PHOTO_EXT = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".webp", ".pdf"}
MIN_INLINE_IMAGE_BYTES = 15_000  # skip tiny email-signature logos


def api(path: str):
    with urllib.request.urlopen(f"{SERVER}/api/paddock{path}", timeout=20) as r:
        return json.loads(r.read().decode())


def upload_photo_to_car(car_id: str, path: Path) -> None:
    boundary = f"----LapDynoBoundary{uuid.uuid4().hex}"
    ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    file_bytes = path.read_bytes()
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="files"; filename="{path.name}"\r\n'
        f"Content-Type: {ctype}\r\n\r\n"
    ).encode("utf-8") + file_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")
    req = urllib.request.Request(
        f"{SERVER}/api/paddock/cars/{car_id}/photos",
        data=body,
        method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        r.read()


def gmail_json(*args: str):
    res = subprocess.run([GMAIL, *args, "--json"], capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip() or res.stdout.strip())
    return json.loads(res.stdout or "null")


def walk_parts(part: dict):
    yield part
    for p in part.get("parts", []) or []:
        yield from walk_parts(p)


def unique_dest(folder: Path, filename: str) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    dest = folder / filename
    i = 2
    while dest.exists():
        dest = folder / f"{Path(filename).stem} ({i}){Path(filename).suffix}"
        i += 1
    return dest


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", help="YYYY/MM/DD (default: event date)")
    ap.add_argument("--max", default="50")
    args = ap.parse_args()

    ev = api("/event")
    cars_by_num = {
        str(int(re.sub(r"\D", "", str(c.get("car_number", ""))))): c
        for c in api("/cars")
        if re.sub(r"\D", "", str(c.get("car_number", "")))
    }
    inbox = Path(ev["_event_dir"]) / "inbox"
    sheets_inbox = inbox / "dyno_sheets"
    inbox.mkdir(parents=True, exist_ok=True)
    seen_path = inbox / ".gmail_seen.json"
    seen = set(json.loads(seen_path.read_text()) if seen_path.exists() else [])
    since = args.since or ev.get("date", "").replace("-", "/")

    query = f"has:attachment after:{since} -from:me"
    hits = gmail_json("readonly", "search", query, "--max", args.max) or []
    pulled_logs = 0
    pulled_sheets = 0

    for h in hits:
        mid = h["id"]
        if mid in seen:
            continue
        msg = gmail_json("readonly", "get", mid)
        headers = {x["name"].lower(): x["value"] for x in msg.get("payload", {}).get("headers", [])}
        subject = headers.get("subject", "")
        sender = headers.get("from", "?")
        # Only an explicit "car 36" / "car36" / "#36" / "#036" counts as a car number (no bare-number guessing)
        m = re.search(r"(?:\bcar|#)\s*#?\s*0*(\d{1,3})\b", subject, re.I)
        car_num = str(int(m.group(1))) if m else ""
        prefix = f"car{car_num}_" if car_num else ""
        matched_car = cars_by_num.get(car_num) if car_num else None
        failed = False

        for part in walk_parts(msg.get("payload", {})):
            fname = part.get("filename") or ""
            body_meta = part.get("body") or {}
            att = body_meta.get("attachmentId")
            if not fname or not att:
                continue
            ext = os.path.splitext(fname)[1].lower()
            if ext not in TELEMETRY_EXT and ext not in PHOTO_EXT:
                continue
            part_headers = {x["name"].lower(): x["value"] for x in part.get("headers", [])}
            is_inline = "inline" in part_headers.get("content-disposition", "").lower()
            if ext in PHOTO_EXT and is_inline and int(body_meta.get("size") or 0) < MIN_INLINE_IMAGE_BYTES:
                continue

            safe = re.sub(r"[^A-Za-z0-9._\- ,()#+]", "_", os.path.basename(fname))
            if ext in TELEMETRY_EXT:
                dest = unique_dest(inbox, prefix + safe)
                res = subprocess.run([GMAIL, "readonly", "download-attachment", mid, att, str(dest)],
                                     capture_output=True, text=True)
                if res.returncode == 0:
                    print(f"pulled telemetry {dest.name}  (from: {sender}, subject: {subject})")
                    pulled_logs += 1
                else:
                    failed = True
                    print(f"FAILED {fname}: {res.stderr.strip()}")
            else:
                with tempfile.TemporaryDirectory() as td:
                    tmp = Path(td) / safe
                    res = subprocess.run([GMAIL, "readonly", "download-attachment", mid, att, str(tmp)],
                                         capture_output=True, text=True)
                    if res.returncode != 0:
                        failed = True
                        print(f"FAILED {fname}: {res.stderr.strip()}")
                        continue
                    if matched_car:
                        upload_photo_to_car(matched_car["id"], tmp)
                        print(f"attached dyno sheet {safe} -> #{matched_car['car_number']} {matched_car['driver_name']}  (from: {sender})")
                    else:
                        dest = unique_dest(sheets_inbox, prefix + safe)
                        shutil.copy2(tmp, dest)
                        print(f"saved dyno sheet {dest.name} to inbox/dyno_sheets/  (from: {sender}, subject: {subject})")
                    pulled_sheets += 1
        if failed:
            print(f"  (will retry message {mid} next run)")
        else:
            seen.add(mid)

    seen_path.write_text(json.dumps(sorted(seen)))
    print(f"{pulled_logs} telemetry file(s) and {pulled_sheets} dyno sheet(s) pulled.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
