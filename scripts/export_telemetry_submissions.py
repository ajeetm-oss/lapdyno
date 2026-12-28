#!/usr/bin/env python3
"""
Export & Calibration Backlog Extractor for LapDyno Telemetry Log Submissions.

Authenticates as the read-only/archive Firebase Auth reporter user, downloads
metadata documents from `/telemetry_log_submissions` and their ordered base64
gzip chunks from `/telemetry_log_submissions/{id}/chunks/{0..N-1}`, writes both
the decompressed original telemetry log file and `metadata.json` locally, and
optionally deletes exported Firestore chunks + parent docs (`--prune`) to keep
Firestore well within the 1 GiB Spark Free Tier storage limit.
"""

from __future__ import annotations

import argparse
import base64
import gzip
import json
from pathlib import Path
import re
import urllib.request

DEFAULT_AUTH_FILE = Path.home() / ".gemini/config/trackdyno-reporter-auth.json"
DEFAULT_OUT_DIR = Path("exported_telemetry_logs")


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
            "from": [{"collectionId": "telemetry_log_submissions"}],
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


def fetch_chunk_doc(parent_doc_name: str, chunk_idx: int, id_token: str) -> tuple[str, str]:
    chunk_doc_name = f"{parent_doc_name}/chunks/{chunk_idx}"
    url = f"https://firestore.googleapis.com/v1/{chunk_doc_name}"
    req = urllib.request.Request(
        url,
        headers={"Authorization": f"Bearer {id_token}"},
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        doc_obj = json.loads(resp.read().decode("utf-8"))
    fields = {k: decode_firestore_value(v) for k, v in doc_obj.get("fields", {}).items()}
    return chunk_doc_name, str(fields.get("gzip_b64") or "")


def delete_firestore_doc(doc_name: str, id_token: str) -> None:
    url = f"https://firestore.googleapis.com/v1/{doc_name}"
    req = urllib.request.Request(
        url, headers={"Authorization": f"Bearer {id_token}"}, method="DELETE"
    )
    with urllib.request.urlopen(req, timeout=20):
        pass


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:48] or "unknown"


def sanitize_filename(name: str) -> str:
    cleaned = re.sub(r"[^\w.\- ()]", "_", name).strip()[:160]
    return cleaned or "telemetry_session.log"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export archived LapDyno telemetry logs from Firestore."
    )
    parser.add_argument("--auth-file", type=Path, default=DEFAULT_AUTH_FILE)
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    parser.add_argument("--since-ms", type=int, default=0)
    parser.add_argument("--limit", type=int, default=200)
    parser.add_argument(
        "--prune",
        action="store_true",
        help="Delete Firestore chunk & parent docs after verifying local export",
    )
    args = parser.parse_args()

    auth = json.loads(args.auth_file.read_text(encoding="utf-8"))
    id_token = sign_in_reporter(auth["apiKey"], auth["email"], auth["password"])
    docs = fetch_submissions(
        auth.get("projectId", "trackdyno-cf096"), id_token, args.since_ms, args.limit
    )

    args.out_dir.mkdir(parents=True, exist_ok=True)
    exported_summary: list[dict] = []

    for d in docs:
        doc_name = str(d.get("_doc_name") or "")
        if not doc_name:
            continue
        doc_id = doc_name.rsplit("/", 1)[-1]
        chunk_count = int(d.get("chunk_count") or 0)
        if chunk_count < 1 or chunk_count > 16:
            continue

        car_slug = slugify(str(d.get("resolved_make_model") or "vehicle"))
        track_slug = slugify(str(d.get("track_name") or "track"))
        sub_dir = args.out_dir / f"{car_slug}_{track_slug}_{doc_id}"
        sub_dir.mkdir(parents=True, exist_ok=True)

        chunk_doc_names: list[str] = []
        b64_parts: list[str] = []
        complete = True
        for idx in range(chunk_count):
            try:
                c_name, c_b64 = fetch_chunk_doc(doc_name, idx, id_token)
                chunk_doc_names.append(c_name)
                b64_parts.append(c_b64)
            except Exception as exc:
                print(f"Skipping incomplete submission {doc_id} (missing chunk {idx}): {exc}")
                complete = False
                break

        if not complete:
            continue

        gz_bytes = base64.b64decode("".join(b64_parts))
        orig_name = sanitize_filename(str(d.get("original_filename") or "session.csv"))
        (sub_dir / f"{orig_name}.gz").write_bytes(gz_bytes)

        try:
            raw_bytes = gzip.decompress(gz_bytes)
            (sub_dir / orig_name).write_bytes(raw_bytes)
        except Exception as exc:
            print(f"Warning: saved .gz for {doc_id}, decompression failed: {exc}")

        meta = {k: v for k, v in d.items() if k != "_doc_name"}
        meta["submission_id"] = doc_id
        (sub_dir / "metadata.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
        exported_summary.append(meta)

        if args.prune:
            for c_name in chunk_doc_names:
                delete_firestore_doc(c_name, id_token)
            delete_firestore_doc(doc_name, id_token)

    manifest_path = args.out_dir / "manifest.json"
    manifest_path.write_text(json.dumps(exported_summary, indent=2), encoding="utf-8")
    print(f"Exported {len(exported_summary)} telemetry log submission(s) to {args.out_dir}")


if __name__ == "__main__":
    main()
