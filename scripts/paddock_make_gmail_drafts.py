#!/usr/bin/env python3
"""Turn LapDyno paddock outbox emails into Gmail DRAFTS (never sends).

Run by Antigravity (which has the `gmail` CLI and your sign-in):
    python scripts/paddock_make_gmail_drafts.py            # drafts every 'ready' email
    python scripts/paddock_make_gmail_drafts.py --dry-run  # show what would be drafted

You then open Gmail, review each draft, and press Send. Afterwards mark the car 'Sent' in the
paddock console (or run with --mark-sent-from-gmail to detect sent drafts).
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


def api(path: str, method: str = "GET", body: dict | None = None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{SERVER}/api/paddock{path}", data=data, method=method,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--car", help="Only this car id")
    args = ap.parse_args()

    cars = {c["id"]: c for c in api("/cars")}
    outbox = api("/outbox")
    made = 0
    for item in outbox:
        car = cars.get(item["car_id"])
        if not car or (args.car and car["id"] != args.car):
            continue
        if car.get("email_status") != "ready":
            print(f"skip #{car.get('car_number')} {car.get('driver_name')}: status {car.get('email_status')}")
            continue
        if car.get("review", {}).get("status") not in ("ok", "ok_with_note"):
            print(f"skip #{car.get('car_number')}: not reviewed")
            continue
        cmd = [GMAIL, "mutate", "create-draft", "--to", item["to"], "--subject", item["subject"],
               "--md", "--body-file", item["body_file"]]
        if item.get("attachment") and Path(item["attachment"]).exists():
            cmd += ["--file", item["attachment"]]
        print(("DRY RUN: " if args.dry_run else "") + f"#{car.get('car_number')} {car.get('driver_name')} -> {item['to']}")
        if args.dry_run:
            continue
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            print(f"  FAILED: {res.stderr.strip() or res.stdout.strip()}")
            continue
        m = re.search(r"ID=(\S+)", res.stdout)
        draft_id = m.group(1) if m else ""
        meta_path = Path(item["body_file"]).with_name("email.json")
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        meta["draft_id"] = draft_id
        meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
        api(f"/cars/{car['id']}", "PUT", {"email_status": "drafted"})
        print(f"  draft created {draft_id}")
        made += 1
    print(f"{made} draft(s) created.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
