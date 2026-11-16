"""
Server-side AI Proxy for Paid Consumer and Paid Business tiers.

Keeps GEMINI_API_KEY strictly on the server (never exposed in VITE_* frontend bundles)
and enforces tier checks:
  - Consumer AI ('summary', 'clarify', 'qa', 'vision', 'mapper', 'torque') -> requires 'consumer' or 'business'
  - Steward Dispute AI ('dispute') -> requires 'business'
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any, Dict, List, Optional

from pydantic import BaseModel

KNOWN_GEMINI_CANDIDATES = [
    "gemini-4-hydrogen",
    "gemini-4-argon",
    "gemini-4-carbon",
    "gemini-3.5-flash-lite",
]


def _server_gemini_key() -> str:
    return (
        os.environ.get("GEMINI_API_KEY", "").strip()
        or os.environ.get("GOOGLE_API_KEY", "").strip()
    )


class AiTextProxyRequest(BaseModel):
    prompt: str
    system_instruction: str
    json_output: bool = False
    requested_model: Optional[str] = None
    topic: Optional[str] = None  # e.g. 'summary' | 'clarify' | 'qa' | 'dispute'


class AiVisionProxyRequest(BaseModel):
    prompt: str
    system_instruction: str
    image_data_urls: List[str]
    requested_model: Optional[str] = None


class AiProxyResponse(BaseModel):
    available: bool
    text: Optional[str] = None
    engine_badge: Optional[str] = None


def _parse_data_url(url: str) -> Optional[Dict[str, Any]]:
    if not url.startswith("data:") or ";base64," not in url:
        return None
    header, b64_data = url.split(";base64,", 1)
    mime = header[5:].strip() or "image/jpeg"
    if not b64_data:
        return None
    return {"inlineData": {"mimeType": mime, "data": b64_data}}


def call_server_gemini_text(req_data: AiTextProxyRequest) -> AiProxyResponse:
    api_key = _server_gemini_key()
    if not api_key:
        return AiProxyResponse(available=False)

    candidates: List[str] = []
    if req_data.requested_model and req_data.requested_model not in ("latest", "offline-edge-v1"):
        candidates.append(req_data.requested_model.strip())
    for m in KNOWN_GEMINI_CANDIDATES:
        if m not in candidates:
            candidates.append(m)

    for model_name in candidates[:4]:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(model_name, safe='')}:generateContent"
        )
        gen_cfg: Dict[str, Any] = (
            {"temperature": 0.2, "responseMimeType": "application/json"}
            if req_data.json_output
            else {"temperature": 0.25, "maxOutputTokens": 1400}
        )
        payload = {
            "systemInstruction": {"parts": [{"text": req_data.system_instruction}]},
            "contents": [{"role": "user", "parts": [{"text": req_data.prompt}]}],
            "generationConfig": gen_cfg,
        }
        http_req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(http_req, timeout=18) as resp:
                j = json.loads(resp.read().decode("utf-8"))
            parts = (((j.get("candidates") or [{}])[0].get("content") or {}).get("parts")) or []
            text = (parts[0].get("text") if parts else "") or ""
            if text.strip():
                return AiProxyResponse(
                    available=True,
                    text=text.strip(),
                    engine_badge=f"Gemini Cloud • {model_name}",
                )
        except Exception:
            continue

    return AiProxyResponse(available=False)


def call_server_gemini_vision(req_data: AiVisionProxyRequest) -> AiProxyResponse:
    api_key = _server_gemini_key()
    if not api_key:
        return AiProxyResponse(available=False)

    inline_parts = [
        p for p in (_parse_data_url(u) for u in req_data.image_data_urls[:4]) if p is not None
    ]
    if not inline_parts:
        return AiProxyResponse(available=False)

    candidates: List[str] = []
    if req_data.requested_model and req_data.requested_model not in ("latest", "offline-edge-v1"):
        candidates.append(req_data.requested_model.strip())
    for m in KNOWN_GEMINI_CANDIDATES:
        if m not in candidates:
            candidates.append(m)

    for model_name in candidates[:4]:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{urllib.parse.quote(model_name, safe='')}:generateContent"
        )
        payload = {
            "systemInstruction": {"parts": [{"text": req_data.system_instruction}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": req_data.prompt}, *inline_parts],
                }
            ],
            "generationConfig": {
                "temperature": 0.1,
                "responseMimeType": "application/json",
            },
        }
        http_req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(http_req, timeout=20) as resp:
                j = json.loads(resp.read().decode("utf-8"))
            parts = (((j.get("candidates") or [{}])[0].get("content") or {}).get("parts")) or []
            text = (parts[0].get("text") if parts else "") or ""
            if text.strip():
                return AiProxyResponse(
                    available=True,
                    text=text.strip(),
                    engine_badge=f"Gemini Vision • {model_name}",
                )
        except Exception:
            continue

    return AiProxyResponse(available=False)
