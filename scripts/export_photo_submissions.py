#!/usr/bin/env python3
"""
Export & Catalog Backlog Extractor for TrackDyno Vehicle Photo Submissions.

Authenticates as the read-only/archive Firebase Auth reporter user, downloads
documents from `/vehicle_photo_submissions`, writes extracted `.webp`/`.jpg`
reference images + `manifest.json` locally (grouped into `unlisted_cars/` for
future catalog inclusion and `catalog_cars/` for reference), and optionally
deletes exported Firestore docs (`--prune`) to keep Firestore well within the
1 GiB Spark Free Tier storage limit.
"""

from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path
import re
import urllib.request

DEFAULT_AUTH_FILE = Path.home() / ".gemini/config/trackdyno-reporter-auth.json"
DEFAULT_OUT_DIR = Path("exported_vehicle_photos")


def decode_firestore_value(val: dict) -> object:
    if "stringValue" in val:
        return val["stringValue"]
    if "integerValue" in val:
        return int(val["integerValue"])
    if "doubleValue" in val:
        return float(val["doubleValue"])
    if "booleanValue" in val:
        return bool(val["booleanValue"])
    if "nullValue" in val:
        return None
    if "timestampValue" in val:
        return val["timestampValue"]
    if "arrayValue" in val:
        return [decode_firestore_value(v) for v in val["arrayValue"].get("values", [])]
    if "mapValue" in val:
        return {k: decode_firestore_value(v) for k, v in val["mapValue"].get("fields", {}).items()}
    return None


def sign_in_reporter(api_key: str, email: str, password: str) -> str:
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={api_key}"
    payload = json.dumps(
        {"email": email, "password": password, "returnSecureToken": True}
    ).encode("utf-8")
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))["idToken"]


def fetch_submissions(project_id: str, id_token: str, since_ms: int, limit: int) -> list[dict]:
    url = f"https://firestore.googleapis.com/v1/projects/{project_id}/databases/(default)/documents:runQuery"
    body = {
        "structuredQuery": {
            "from": [{"collectionId": "vehicle_photo_submissions"}],
            "where": {
                "fieldFilter": {
                    "field": {"fieldPath": "created_at_ms"},
                    "op": "GREATER_THAN",
                    "value": {"integerValue": str(since_ms)},
                }
            },
            "orderBy": [{"field": {"fieldPath": "created_at_ms"}, "direction": "ASCENDING"}],
            "limit": limit,
        }
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {id_token}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        rows = json.loads(resp.read().decode("utf-8"))

    docs: list[dict] = []
    for row in rows:
        doc_obj = row.get("document")
        if not doc_obj:
            continue
        parsed = {k: decode_firestore_value(v) for k, v in doc_obj.get("fields", {}).items()}
        parsed["_doc_name"] = doc_obj.get("name", "")
        docs.append(parsed)
    return docs


def delete_firestore_doc(doc_name: str, id_token: str) -> None:
    url = f"https://firestore.googleapis.com/v1/{doc_name}"
    req = urllib.request.Request(
        url, headers={"Authorization": f"Bearer {id_token}"}, method="DELETE"
    )
    with urllib.request.urlopen(req, timeout=20):
        pass


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:48] or "unknown"


def main() -> None:
    parser = argparse.ArgumentParser(description="Export archived TrackDyno car photos from Firestore.")
    parser.add_argument("--auth-file", type=Path, default=DEFAULT_AUTH_FILE)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--since-ms", type=int, default=0)
    parser.add_argument("--limit", type=int, default=500)
    parser.add_argument("--unlisted-only", action="store_true", help="Only export unlisted ('Other') cars")
    parser.add_argument("--prune", action="store_true", help="Delete Firestore docs after saving locally")
    args = parser.parse_args()

    auth = json.loads(args.auth_file.read_text(encoding="utf-8"))
    id_token = sign_in_reporter(auth["apiKey"], auth["email"], auth["password"])
    docs = fetch_submissions(auth.get("projectId", "trackdyno-cf096"), id_token, args.since_ms, args.limit)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    exported_summary: list[dict] = []

    for d in docs:
        if args.unlisted_only and not d.get("is_unlisted_car"):
            continue
        bucket = "unlisted_cars" if d.get("is_unlisted_car") else "catalog_cars"
        cat_slug = slugify(str(d.get("vehicle_category") or "unknown"))
        car_slug = slugify(str(d.get("resolved_make_model") or "vehicle"))
        doc_id = str(d.get("_doc_name", "")).rsplit("/", 1)[-1]
        sub_dir = args.out_dir / bucket / cat_slug / f"{car_slug}_{doc_id}"
        sub_dir.mkdir(parents=True, exist_ok=True)

        saved_files: list[str] = []
        for p in d.get("photos") or []:
            if not isinstance(p, dict):
                continue
            data_url = str(p.get("data_url") or "")
            if ";base64," not in data_url:
                continue
            header, b64 = data_url.split(";base64,", 1)
            ext = ".webp" if "webp" in header else ".jpg"
            idx = int(p.get("idx") or (len(saved_files) + 1))
            vp = slugify(str(p.get("viewpoint") or "view"))
            fname = f"photo_{idx}_{vp}{ext}"
            (sub_dir / fname).write_bytes(base64.b64decode(b64))
            saved_files.append(fname)

        meta = {k: v for k, v in d.items() if k != "photos"}
        meta["saved_files"] = saved_files
        (sub_dir / "metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
        exported_summary.append(meta)

        if args.prune and d.get("_doc_name"):
            delete_firestore_doc(str(d["_doc_name"]), id_token)

    manifest_path = args.out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(exported_summary, indent=2), encoding="utf-8")
    print(f"Exported {len(exported_summary)} vehicle photo submission(s) to {args.out_dir}")


if __name__ == "__main__":
    main()
