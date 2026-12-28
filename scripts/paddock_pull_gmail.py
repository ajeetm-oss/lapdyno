#!/usr/bin/env python3
"""Pull logger files that participants emailed to AJ's Gmail into the LapDyno paddock Inbox.

Run by Antigravity (which has the `gmail` CLI and your sign-in):
    python scripts/paddock_pull_gmail.py                 # messages since the event date
    python scripts/paddock_pull_gmail.py --since 2027/01/05

Files are saved as  car<NUMBER>_<original name>  using the first number found in the subject
(e.g. "Car 46 - Tony Rodriguez"), so the console offers a one-click "Attach to #46".
Already-pulled messages are remembered in inbox/.gmail_seen.json.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

GMAIL = shutil.which("gmail") or "gmail"  # resolves gmail.cmd on Windows
SERVER = os.environ.get("PADDOCK_SERVER", "http://127.0.0.1:8765")
TELEMETRY_EXT = {".xrk", ".xrz", ".zrk", ".drk", ".vbo", ".ld", ".ldx", ".ibt", ".csv", ".tsv", ".msl", ".txt", ".log", ".zip"}


def api(path: str):
    with urllib.request.urlopen(f"{SERVER}/api/paddock{path}", timeout=20) as r:
        return json.loads(r.read().decode())


def gmail_json(*args: str):
    res = subprocess.run([GMAIL, *args, "--json"], capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip() or res.stdout.strip())
    return json.loads(res.stdout or "null")


def walk_parts(part: dict):
    yield part
    for p in part.get("parts", []) or []:
        yield from walk_parts(p)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", help="YYYY/MM/DD (default: event date)")
    ap.add_argument("--max", default="50")
    args = ap.parse_args()

    ev = api("/event")
    inbox = Path(ev["_event_dir"]) / "inbox"
    inbox.mkdir(parents=True, exist_ok=True)
    seen_path = inbox / ".gmail_seen.json"
    seen = set(json.loads(seen_path.read_text()) if seen_path.exists() else [])
    since = args.since or ev.get("date", "").replace("-", "/")

    query = f"has:attachment after:{since} -from:me"
    hits = gmail_json("readonly", "search", query, "--max", args.max) or []
    pulled = 0
    for h in hits:
        mid = h["id"]
        if mid in seen:
            continue
        msg = gmail_json("readonly", "get", mid)
        headers = {x["name"].lower(): x["value"] for x in msg.get("payload", {}).get("headers", [])}
        subject = headers.get("subject", "")
        m = re.search(r"#?\s*(\d{1,4})", subject)
        prefix = f"car{m.group(1)}_" if m else ""
        for part in walk_parts(msg.get("payload", {})):
            fname = part.get("filename") or ""
            att = (part.get("body") or {}).get("attachmentId")
            if not fname or not att or os.path.splitext(fname)[1].lower() not in TELEMETRY_EXT:
                continue
            safe = re.sub(r"[^A-Za-z0-9._\- ,()#+]", "_", os.path.basename(fname))
            dest = inbox / (prefix + safe)
            i = 2
            while dest.exists():
                dest = inbox / f"{prefix}{Path(safe).stem} ({i}){Path(safe).suffix}"
                i += 1
            res = subprocess.run([GMAIL, "readonly", "download-attachment", mid, att, str(dest)],
                                 capture_output=True, text=True)
            if res.returncode == 0:
                print(f"pulled {dest.name}  (from: {headers.get('from', '?')}, subject: {subject})")
                pulled += 1
            else:
                print(f"FAILED {fname}: {res.stderr.strip()}")
        seen.add(mid)
    seen_path.write_text(json.dumps(sorted(seen)))
    print(f"{pulled} file(s) pulled into {inbox}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
