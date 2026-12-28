#!/usr/bin/env python3
"""
Weekly TrackDyno UI Usability, Click-Heatmap & User Feedback Summarizer.

Authenticates as the dedicated read-only Firebase Auth reporter user, fetches new
`/usability_batches` and `/user_feedback` documents created after the saved watermarks,
computes direct user feedback (candid notes, feature requests, bug reports), funnel
conversion, dwell, friction (rage/dead clicks, column/WOT errors), AI Mode adoption,
and 10x10 viewport click-heatmap grids, and outputs both structured JSON and an
inline-CSS HTML email body ready for `gmail mutate send --html --body-file ...`.
"""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import html
import json
from pathlib import Path
import sys
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo

DEFAULT_AUTH_FILE = Path("/Users/race/.gemini/config/trackdyno-reporter-auth.json")
DEFAULT_STATE_FILE = Path("/Users/race/.gemini/config/trackdyno-usability-state.json")
PACIFIC_TZ = ZoneInfo("America/Los_Angeles")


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
        values = val["arrayValue"].get("values", [])
        return [decode_firestore_value(v) for v in values]
    if "mapValue" in val:
        fields = val["mapValue"].get("fields", {})
        return {k: decode_firestore_value(v) for k, v in fields.items()}
    return None


def decode_firestore_doc(doc_obj: dict) -> dict:
    fields = doc_obj.get("fields", {})
    out = {k: decode_firestore_value(v) for k, v in fields.items()}
    out["_doc_name"] = doc_obj.get("name", "")
    return out


def sign_in_reporter(api_key: str, email: str, password: str) -> str:
    url = f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={api_key}"
    payload = json.dumps(
        {"email": email, "password": password, "returnSecureToken": True}
    ).encode("utf-8")
    req = urllib.request.Request(
        url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    return data["idToken"]


def fetch_collection_since(
    project_id: str, id_token: str, collection_id: str, since_ms: int, limit: int = 1000
) -> list[dict]:
    url = (
        f"https://firestore.googleapis.com/v1/projects/{project_id}"
        "/databases/(default)/documents:runQuery"
    )
    query_body = {
        "structuredQuery": {
            "from": [{"collectionId": collection_id}],
            "where": {
                "fieldFilter": {
                    "field": {"fieldPath": "created_at_ms"},
                    "op": "GREATER_THAN",
                    "value": {"integerValue": str(since_ms)},
                }
            },
            "orderBy": [
                {
                    "field": {"fieldPath": "created_at_ms"},
                    "direction": "ASCENDING",
                }
            ],
            "limit": limit,
        }
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(query_body).encode("utf-8"),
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
        doc = row.get("document")
        if doc:
            docs.append(decode_firestore_doc(doc))
    return docs


def heat_cell_style(count: int, max_count: int) -> tuple[str, str]:
    if count <= 0 or max_count <= 0:
        return ("#0f172a", "#334155")
    ratio = count / max_count
    if ratio >= 0.75:
        return ("#dc2626", "#ffffff")
    if ratio >= 0.45:
        return ("#d97706", "#ffffff")
    if ratio >= 0.20:
        return ("#059669", "#ecfdf5")
    return ("#1e3a8a", "#dbeafe")


def render_heatmap_grid_html(screen_title: str, grid: list[list[int]], total_clicks: int) -> str:
    max_cell = max((max(row) for row in grid), default=0)
    rows_html: list[str] = []
    for r_idx, row in enumerate(grid):
        y_band = f"{r_idx * 10}–{(r_idx + 1) * 10}%"
        cells_html = [
            f'<td style="padding:4px 6px;font-size:11px;font-family:monospace;color:#94a3b8;'
            f'border:1px solid #1e293b;background:#090d16;white-space:nowrap;">{y_band}</td>'
        ]
        for count in row:
            bg, fg = heat_cell_style(count, max_cell)
            label = str(count) if count > 0 else "·"
            cells_html.append(
                f'<td align="center" style="width:28px;height:24px;padding:2px;font-size:11px;'
                f'font-family:monospace;font-weight:bold;background:{bg};color:{fg};'
                f'border:1px solid #1e293b;">{label}</td>'
            )
        rows_html.append(f"<tr>{''.join(cells_html)}</tr>")

    x_headers = "".join(
        f'<th style="padding:4px 2px;font-size:10px;font-family:monospace;color:#94a3b8;'
        f'background:#090d16;border:1px solid #1e293b;">{c * 10}%</th>'
        for c in range(10)
    )

    return f"""
    <div style="margin-top:16px;margin-bottom:20px;">
      <div style="font-size:14px;font-weight:700;color:#f8fafc;margin-bottom:6px;">
        {html.escape(screen_title)} &mdash; <span style="color:#fbbf24;">{total_clicks} clicks</span>
      </div>
      <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#0b1120;border:1px solid #1e293b;">
        <thead>
          <tr>
            <th style="padding:4px 6px;font-size:10px;font-family:monospace;color:#64748b;background:#090d16;border:1px solid #1e293b;">Y \\ X</th>
            {x_headers}
          </tr>
        </thead>
        <tbody>
          {''.join(rows_html)}
        </tbody>
      </table>
    </div>
    """


def render_feedback_section_html(feedback_submissions: list[dict], by_type: dict) -> str:
    if not feedback_submissions:
        return """
        <h3 style="margin:18px 0 6px;font-size:16px;color:#f8fafc;">Direct Tester Feedback, Feature Requests &amp; Bug Reports</h3>
        <div style="background:#0b1120;border:1px solid #1e293b;border-radius:8px;padding:12px;margin-bottom:18px;font-size:13px;color:#64748b;">
          No written feedback, feature requests, or bug reports submitted via the Feedback link in this window.
        </div>
        """

    badge_styles = {
        "bug_report": ("BUG REPORT", "#450a0a", "#fca5a5", "#ef4444"),
        "feature_request": ("FEATURE REQUEST", "#082f49", "#7dd3fc", "#38bdf8"),
        "candid_feedback": ("CANDID FEEDBACK", "#022c22", "#6ee7b7", "#10b981"),
    }

    cards_html: list[str] = []
    for item in feedback_submissions:
        ftype = str(item.get("feedback_type") or "candid_feedback")
        label, bg, fg, border = badge_styles.get(ftype, badge_styles["candid_feedback"])
        rating = int(item.get("rating") or 0)
        rating_html = (
            f'<span style="margin-left:8px;font-family:monospace;font-size:12px;color:#fbbf24;">'
            f'{"★" * rating}{"☆" * (5 - rating)} ({rating}/5)</span>'
            if 1 <= rating <= 5
            else ""
        )
        msg_escaped = html.escape(str(item.get("message") or "")).replace("\n", "<br>")
        contact_raw = str(item.get("contact") or "").strip()
        contact_label = html.escape(contact_raw) if contact_raw else "Anonymous tester"
        ctx_raw = str(item.get("context_summary") or "").strip()
        ctx_html = (
            f'<div style="margin-top:6px;font-family:monospace;font-size:11px;color:#38bdf8;">'
            f'{html.escape(ctx_raw)}</div>'
            if ctx_raw
            else ""
        )

        cards_html.append(
            f"""
            <div style="background:#0b1120;border:1px solid #1e293b;border-left:3px solid {border};border-radius:8px;padding:12px 14px;margin-bottom:10px;">
              <div style="margin-bottom:6px;">
                <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:{bg};color:{fg};border:1px solid {border};font-size:10px;font-weight:700;letter-spacing:0.06em;">{label}</span>
                {rating_html}
                <span style="float:right;font-size:11px;color:#64748b;font-family:monospace;">{html.escape(str(item.get('submitted_at_pt') or ''))}</span>
              </div>
              <div style="font-size:14px;line-height:1.55;color:#f1f5f9;margin-top:6px;">{msg_escaped}</div>
              {ctx_html}
              <div style="margin-top:6px;font-size:11px;color:#94a3b8;">
                From: <strong style="color:#cbd5e1;">{contact_label}</strong> &bull;
                Screen: <code>{html.escape(str(item.get('active_screen') or 'upload'))}</code> &bull;
                Device: <code>{html.escape(str(item.get('device_type') or 'desktop'))}</code>
              </div>
            </div>
            """
        )

    counts_line = (
        f"Candid Notes: <strong style='color:#6ee7b7;'>{by_type.get('candid_feedback', 0)}</strong> &bull; "
        f"Feature Requests: <strong style='color:#7dd3fc;'>{by_type.get('feature_request', 0)}</strong> &bull; "
        f"Bug Reports: <strong style='color:#fca5a5;'>{by_type.get('bug_report', 0)}</strong>"
    )

    return f"""
    <h3 style="margin:18px 0 4px;font-size:16px;color:#f8fafc;">
      Direct Tester Feedback, Feature Requests &amp; Bug Reports ({len(feedback_submissions)})
    </h3>
    <div style="font-size:12px;color:#94a3b8;margin-bottom:10px;">{counts_line}</div>
    <div style="margin-bottom:18px;">{''.join(cards_html)}</div>
    """


def summarize_batches(
    batches: list[dict],
    feedback_docs: list[dict],
    prev_watermark_ms: int,
    prev_feedback_watermark_ms: int,
) -> tuple[dict, str]:
    now_pt = datetime.now(PACIFIC_TZ)
    visitors: set[str] = set()
    sessions: set[str] = set()
    devices: Counter[str] = Counter()
    session_devices: dict[str, str] = {}
    screens_sessions: defaultdict[str, set[str]] = defaultdict(set)
    dwell_by_screen: defaultdict[str, list[int]] = defaultdict(list)
    scroll_max_by_screen_session: dict[tuple[str, str], int] = {}

    clicks_by_screen: Counter[str] = Counter()
    rage_clicks: list[tuple[str, str, float, float]] = []
    dead_clicks: Counter[tuple[str, str]] = Counter()
    top_elements: Counter[tuple[str, str]] = Counter()
    funnel_counts: Counter[str] = Counter()
    ai_actions: Counter[str] = Counter()
    usability_errors: Counter[tuple[str, str]] = Counter()

    grids: dict[str, list[list[int]]] = {
        "upload": [[0 for _ in range(10)] for _ in range(10)],
        "setup": [[0 for _ in range(10)] for _ in range(10)],
        "results": [[0 for _ in range(10)] for _ in range(10)],
    }

    min_ms: int | None = None
    max_ms: int = prev_watermark_ms
    max_feedback_ms: int = prev_feedback_watermark_ms
    total_events = 0

    for b in batches:
        vis = str(b.get("visitor_id") or "unknown")
        ses = str(b.get("session_id") or "unknown")
        dev = str(b.get("device_type") or "desktop")
        c_ms = int(b.get("created_at_ms") or 0)

        visitors.add(vis)
        sessions.add(ses)
        session_devices[ses] = dev
        if c_ms > 0:
            min_ms = c_ms if min_ms is None else min(min_ms, c_ms)
            max_ms = max(max_ms, c_ms)

        for scr_seen in b.get("screens_seen") or []:
            screens_sessions[str(scr_seen)].add(ses)

        for ev in b.get("events") or []:
            if not isinstance(ev, dict):
                continue
            total_events += 1
            t = str(ev.get("t") or "")
            scr = str(ev.get("scr") or "upload")
            el = str(ev.get("el") or "")
            meta = str(ev.get("meta") or "")
            x = float(ev.get("x") or 0.0)
            y = float(ev.get("y") or 0.0)
            ms_val = int(ev.get("ms") or 0)

            screens_sessions[scr].add(ses)

            if t in ("click", "rage_click", "dead_click"):
                clicks_by_screen[scr] += 1
                if scr in grids:
                    gx = max(0, min(9, int(x // 10)))
                    gy = max(0, min(9, int(y // 10)))
                    grids[scr][gy][gx] += 1
                if t == "click" and el:
                    top_elements[(scr, el)] += 1
                elif t == "rage_click":
                    rage_clicks.append((scr, el or "unlabeled", round(x, 1), round(y, 1)))
                elif t == "dead_click":
                    dead_clicks[(scr, el or "background")] += 1

            elif t == "screen_dwell" and ms_val > 0:
                dwell_by_screen[scr].append(ms_val)

            elif t == "scroll_depth":
                sy = int(float(ev.get("sy") or 0))
                key = (scr, ses)
                scroll_max_by_screen_session[key] = max(
                    scroll_max_by_screen_session.get(key, 0), sy
                )

            elif t == "funnel" and el:
                funnel_counts[el] += 1

            elif t == "ai_mode" and el:
                label = f"{el} ({meta})" if meta and len(meta) <= 40 else el
                ai_actions[label] += 1

            elif t == "error":
                usability_errors[(scr, f"{el}: {meta[:80]}" if meta else el)] += 1

    feedback_by_type: Counter[str] = Counter()
    feedback_ratings: list[int] = []
    feedback_submissions: list[dict] = []

    for fdoc in feedback_docs:
        f_ms = int(fdoc.get("created_at_ms") or 0)
        if f_ms > 0:
            min_ms = f_ms if min_ms is None else min(min_ms, f_ms)
            max_feedback_ms = max(max_feedback_ms, f_ms)
        vis_f = str(fdoc.get("visitor_id") or "")
        ses_f = str(fdoc.get("session_id") or "")
        if vis_f:
            visitors.add(vis_f)
        if ses_f:
            sessions.add(ses_f)

        ftype = str(fdoc.get("feedback_type") or "candid_feedback")
        feedback_by_type[ftype] += 1
        r_val = int(fdoc.get("rating") or 0)
        if 1 <= r_val <= 5:
            feedback_ratings.append(r_val)

        ts_pt = (
            datetime.fromtimestamp(f_ms / 1000.0, tz=timezone.utc)
            .astimezone(PACIFIC_TZ)
            .strftime("%b %d, %I:%M %p PT")
            if f_ms > 0
            else "Unknown time"
        )
        feedback_submissions.append(
            {
                "submitted_at_pt": ts_pt,
                "created_at_ms": f_ms,
                "feedback_type": ftype,
                "rating": r_val,
                "message": str(fdoc.get("message") or "").strip(),
                "contact": str(fdoc.get("contact") or "").strip(),
                "context_summary": str(fdoc.get("context_summary") or "").strip(),
                "active_screen": str(fdoc.get("active_screen") or "upload"),
                "device_type": str(fdoc.get("device_type") or "desktop"),
                "visitor_id": vis_f,
                "session_id": ses_f,
            }
        )

    # Newest feedback first for quick executive reading
    feedback_submissions.sort(key=lambda x: x["created_at_ms"], reverse=True)

    for dev in session_devices.values():
        devices[dev] += 1

    screen_order = [
        ("upload", "1. Upload Screen"),
        ("setup", "2. Setup & Checklist"),
        ("solving", "3. Physics Solver"),
        ("results", "4. WHP Results & AI Mode"),
    ]
    total_sessions = len(sessions)
    screen_stats = []
    for scr_id, scr_label in screen_order:
        reached = len(screens_sessions[scr_id])
        pct = round((reached / total_sessions) * 100, 1) if total_sessions else 0.0
        dwells = dwell_by_screen[scr_id]
        avg_dwell_s = round((sum(dwells) / len(dwells)) / 1000.0, 1) if dwells else 0.0
        scrolls = [
            v for (s_id, _), v in scroll_max_by_screen_session.items() if s_id == scr_id
        ]
        avg_scroll = round(sum(scrolls) / len(scrolls)) if scrolls else 0
        screen_stats.append(
            {
                "screen_id": scr_id,
                "label": scr_label,
                "sessions_reached": reached,
                "reach_pct": pct,
                "clicks": clicks_by_screen[scr_id],
                "avg_dwell_s": avg_dwell_s,
                "avg_scroll_pct": avg_scroll,
            }
        )

    period_start_str = (
        datetime.fromtimestamp(min_ms / 1000.0, tz=timezone.utc)
        .astimezone(PACIFIC_TZ)
        .strftime("%b %d, %Y %I:%M %p PT")
        if min_ms
        else "No new events"
    )
    period_end_str = now_pt.strftime("%b %d, %Y %I:%M %p PT")

    avg_rating = (
        round(sum(feedback_ratings) / len(feedback_ratings), 2) if feedback_ratings else None
    )

    summary = {
        "generated_at_pt": period_end_str,
        "first_event_pt": period_start_str,
        "previous_watermark_ms": prev_watermark_ms,
        "new_watermark_ms": max_ms,
        "previous_feedback_watermark_ms": prev_feedback_watermark_ms,
        "new_feedback_watermark_ms": max_feedback_ms,
        "has_new_activity": bool(len(batches) > 0 or len(feedback_submissions) > 0),
        "batch_count": len(batches),
        "feedback_count": len(feedback_submissions),
        "feedback_by_type": {
            "candid_feedback": feedback_by_type["candid_feedback"],
            "feature_request": feedback_by_type["feature_request"],
            "bug_report": feedback_by_type["bug_report"],
        },
        "avg_feedback_rating": avg_rating,
        "feedback_submissions": feedback_submissions,
        "unique_visitors": len(visitors),
        "unique_sessions": total_sessions,
        "total_events": total_events,
        "total_clicks": sum(clicks_by_screen.values()),
        "rage_click_count": len(rage_clicks),
        "dead_click_count": sum(dead_clicks.values()),
        "devices": dict(devices),
        "screens": screen_stats,
        "funnel_counts": dict(funnel_counts),
        "top_clicked_elements": [
            {"screen": scr, "element": el, "clicks": cnt}
            for (scr, el), cnt in top_elements.most_common(10)
        ],
        "top_dead_clicks": [
            {"screen": scr, "element": el, "clicks": cnt}
            for (scr, el), cnt in dead_clicks.most_common(6)
        ],
        "rage_clicks": [
            {"screen": scr, "element": el, "x": x, "y": y}
            for scr, el, x, y in rage_clicks[:8]
        ],
        "usability_errors": [
            {"screen": scr, "issue": issue, "count": cnt}
            for (scr, issue), cnt in usability_errors.most_common(8)
        ],
        "ai_mode_actions": dict(ai_actions.most_common(10)),
    }

    html_body = build_email_html(summary, grids)
    return summary, html_body


def build_email_html(summary: dict, grids: dict[str, list[list[int]]]) -> str:
    if not summary.get("has_new_activity"):
        return f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#0a0d12;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:680px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:12px;padding:24px;">
    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#f59e0b;">NASA TrackDyno &bull; Weekly Usability &amp; Feedback Report</div>
    <h2 style="margin:8px 0 12px;color:#f8fafc;font-size:22px;">No New Tester Activity or Feedback Recorded This Week</h2>
    <p style="margin:0;color:#94a3b8;font-size:15px;line-height:1.6;">
      Checked Cloud Firestore (<code style="color:#38bdf8;">trackdyno-cf096 / usability_batches + user_feedback</code>) up to
      <strong>{html.escape(summary['generated_at_pt'])}</strong>. No new usability sessions or feedback notes arrived since the last report.
    </p>
  </div>
</body>
</html>"""

    screen_rows = "".join(
        f"""<tr>
          <td style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#f1f5f9;font-weight:600;">{html.escape(s['label'])}</td>
          <td align="right" style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#38bdf8;font-family:monospace;">{s['sessions_reached']} ({s['reach_pct']}%)</td>
          <td align="right" style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#fbbf24;font-family:monospace;">{s['clicks']}</td>
          <td align="right" style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#cbd5e1;font-family:monospace;">{s['avg_dwell_s']}s</td>
        </tr>"""
        for s in summary["screens"]
    )

    top_el_rows = "".join(
        f"""<tr>
          <td style="padding:6px 10px;border-bottom:1px solid #1e293b;color:#94a3b8;font-family:monospace;font-size:12px;">{html.escape(item['screen'])}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #1e293b;color:#e2e8f0;font-size:13px;">{html.escape(item['element'])}</td>
          <td align="right" style="padding:6px 10px;border-bottom:1px solid #1e293b;color:#34d399;font-family:monospace;font-weight:700;">{item['clicks']}</td>
        </tr>"""
        for item in summary["top_clicked_elements"]
    ) or '<tr><td colspan="3" style="padding:8px 10px;color:#64748b;">No interactive clicks logged yet.</td></tr>'

    friction_items: list[str] = []
    for r in summary["rage_clicks"]:
        friction_items.append(
            f"<li style='margin-bottom:4px;color:#fca5a5;'><strong>Rage-click</strong> on <code>{html.escape(r['screen'])}</code> &rarr; {html.escape(r['element'])} at ({r['x']}%, {r['y']}%)</li>"
        )
    for d in summary["top_dead_clicks"]:
        friction_items.append(
            f"<li style='margin-bottom:4px;color:#d8b4fe;'><strong>Dead-clicks ({d['clicks']}x)</strong> on <code>{html.escape(d['screen'])}</code> &rarr; {html.escape(d['element'])}</li>"
        )
    for err in summary["usability_errors"]:
        friction_items.append(
            f"<li style='margin-bottom:4px;color:#fcd34d;'><strong>User blocker ({err['count']}x)</strong> on <code>{html.escape(err['screen'])}</code> &rarr; {html.escape(err['issue'])}</li>"
        )
    friction_html = (
        f"<ul style='margin:8px 0 0;padding-left:20px;font-size:13px;line-height:1.5;'>{''.join(friction_items)}</ul>"
        if friction_items
        else "<p style='margin:6px 0 0;color:#34d399;font-size:13px;'>Zero rage-clicks or blocker errors recorded in this window.</p>"
    )

    funnel = summary["funnel_counts"]
    ai_items = "".join(
        f"<li style='margin-bottom:4px;color:#cbd5e1;'><code>{html.escape(k)}</code>: <strong style='color:#38bdf8;'>{v}</strong></li>"
        for k, v in summary["ai_mode_actions"].items()
    ) or "<li style='color:#64748b;'>No AI Mode actions recorded in this window.</li>"

    feedback_html = render_feedback_section_html(
        summary.get("feedback_submissions", []),
        summary.get("feedback_by_type", {}),
    )

    heatmaps_html = (
        render_heatmap_grid_html("Screen 1: Upload Telemetry", grids["upload"], sum(sum(r) for r in grids["upload"]))
        + render_heatmap_grid_html("Screen 2: Vehicle Checklist & Photo Aero", grids["setup"], sum(sum(r) for r in grids["setup"]))
        + render_heatmap_grid_html("Screen 4: WHP Results & AI Mode", grids["results"], sum(sum(r) for r in grids["results"]))
    )

    avg_rating = summary.get("avg_feedback_rating")
    fb_kpi_sub = f" ({avg_rating}/5 ★)" if avg_rating is not None else ""

    return f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:20px;background:#0a0d12;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:720px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:12px;padding:24px;">
    <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#f59e0b;">
      NASA TrackDyno &bull; Weekly UI Usability, Feedback &amp; Heatmap Digest
    </div>
    <h1 style="margin:6px 0 4px;font-size:22px;color:#f8fafc;">
      {summary['unique_visitors']} Tester(s) &bull; {summary['unique_sessions']} Session(s) &bull; {funnel.get('dyno_solve_success', 0)} Dyno Run(s) &bull; {summary['feedback_count']} Feedback Note(s)
    </h1>
    <div style="font-size:12px;color:#94a3b8;margin-bottom:20px;">
      Window: {html.escape(summary['first_event_pt'])} &rarr; {html.escape(summary['generated_at_pt'])} &bull; Live URL:
      <a href="https://trackdyno-cf096.web.app" style="color:#38bdf8;">trackdyno-cf096.web.app</a>
    </div>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;">
      <tr>
        <td style="padding:12px;background:#0b1120;border:1px solid #1e293b;border-radius:8px;width:25%;">
          <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Feedback Notes</div>
          <div style="font-size:20px;font-weight:700;color:#38bdf8;margin-top:2px;">{summary['feedback_count']}<span style="font-size:12px;color:#fbbf24;">{html.escape(fb_kpi_sub)}</span></div>
        </td>
        <td style="width:8px;"></td>
        <td style="padding:12px;background:#0b1120;border:1px solid #1e293b;border-radius:8px;width:25%;">
          <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Total Clicks</div>
          <div style="font-size:20px;font-weight:700;color:#fbbf24;margin-top:2px;">{summary['total_clicks']}</div>
        </td>
        <td style="width:8px;"></td>
        <td style="padding:12px;background:#0b1120;border:1px solid #1e293b;border-radius:8px;width:25%;">
          <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Checklist Ready</div>
          <div style="font-size:20px;font-weight:700;color:#34d399;margin-top:2px;">{funnel.get('checklist_all_confirmed', 0)}</div>
        </td>
        <td style="width:8px;"></td>
        <td style="padding:12px;background:#0b1120;border:1px solid #1e293b;border-radius:8px;width:25%;">
          <div style="font-size:11px;color:#94a3b8;text-transform:uppercase;">Rage / Dead Clicks</div>
          <div style="font-size:20px;font-weight:700;color:#f87171;margin-top:2px;">{summary['rage_click_count']} / {summary['dead_click_count']}</div>
        </td>
      </tr>
    </table>

    {feedback_html}

    <h3 style="margin:18px 0 8px;font-size:16px;color:#f8fafc;">Screen-by-Screen Funnel &amp; Dwell Time</h3>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#0b1120;border:1px solid #1e293b;font-size:13px;">
      <thead>
        <tr style="background:#090d16;color:#94a3b8;text-align:left;">
          <th style="padding:8px 10px;border-bottom:1px solid #1e293b;">Screen</th>
          <th align="right" style="padding:8px 10px;border-bottom:1px solid #1e293b;">Sessions Reached</th>
          <th align="right" style="padding:8px 10px;border-bottom:1px solid #1e293b;">Clicks</th>
          <th align="right" style="padding:8px 10px;border-bottom:1px solid #1e293b;">Avg Dwell</th>
        </tr>
      </thead>
      <tbody>{screen_rows}</tbody>
    </table>

    <h3 style="margin:22px 0 6px;font-size:16px;color:#f8fafc;">Viewport Click Heatmaps (10&times;10 Normalized X/Y Grid)</h3>
    <p style="margin:0 0 8px;font-size:12px;color:#94a3b8;">
      Each cell shows click count by horizontal (<code>0&ndash;100% X</code>) and vertical (<code>0&ndash;100% Y</code>) viewport position. Tip: press <code>Shift+T</code> on the live app anytime to toggle the live visual heatmap overlay.
    </p>
    {heatmaps_html}

    <h3 style="margin:20px 0 8px;font-size:16px;color:#f8fafc;">Top Clicked UI Controls</h3>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#0b1120;border:1px solid #1e293b;">
      <thead>
        <tr style="background:#090d16;color:#94a3b8;font-size:12px;text-align:left;">
          <th style="padding:6px 10px;border-bottom:1px solid #1e293b;">Screen</th>
          <th style="padding:6px 10px;border-bottom:1px solid #1e293b;">Control / Element</th>
          <th align="right" style="padding:6px 10px;border-bottom:1px solid #1e293b;">Clicks</th>
        </tr>
      </thead>
      <tbody>{top_el_rows}</tbody>
    </table>

    <h3 style="margin:20px 0 6px;font-size:16px;color:#f8fafc;">Usability Friction &amp; Error Signals</h3>
    <div style="background:#0b1120;border:1px solid #1e293b;border-radius:8px;padding:12px;">
      {friction_html}
    </div>

    <h3 style="margin:20px 0 6px;font-size:16px;color:#f8fafc;">AI Mode, Feedback Modal &amp; Sub-Menu Engagement</h3>
    <div style="background:#0b1120;border:1px solid #1e293b;border-radius:8px;padding:12px;font-size:13px;">
      <div style="margin-bottom:6px;color:#94a3b8;">
        Feedback Link Opened: <strong style="color:#38bdf8;">{funnel.get('feedback_modal_opened', 0)}</strong> &bull;
        Feedback Submitted: <strong style="color:#34d399;">{funnel.get('feedback_submitted', 0)}</strong> &bull;
        Detailed Data Toggles: <strong style="color:#f8fafc;">{funnel.get('diagnostics_submenu_toggled', 0)}</strong> &bull;
        Column Mapper: <strong style="color:#f8fafc;">{funnel.get('column_mapper_opened', 0)}</strong> &bull;
        Photo Aero Checks: <strong style="color:#f8fafc;">{funnel.get('photo_aero_applied', 0)}</strong>
      </div>
      <ul style="margin:6px 0 0;padding-left:20px;line-height:1.5;">{ai_items}</ul>
    </div>
  </div>
</body>
</html>"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Summarize TrackDyno usability telemetry & user feedback.")
    parser.add_argument("--auth-file", type=Path, default=DEFAULT_AUTH_FILE)
    parser.add_argument("--state-file", type=Path, default=DEFAULT_STATE_FILE)
    parser.add_argument("--output-html", type=Path, required=True)
    parser.add_argument("--output-json", type=Path, required=True)
    parser.add_argument(
        "--commit-watermark",
        action="store_true",
        help="Persist updated watermarks to state-file so next run only summarizes newer events and feedback.",
    )
    parser.add_argument(
        "--ignore-watermark",
        action="store_true",
        help="Summarize all recorded batches and feedback regardless of saved watermarks (useful for previews).",
    )
    args = parser.parse_args()

    if not args.auth_file.exists():
        print(f"ERROR: Missing reporter auth config at {args.auth_file}", file=sys.stderr)
        return 2

    auth_cfg = json.loads(args.auth_file.read_text(encoding="utf-8"))
    prev_watermark_ms = 0
    prev_feedback_watermark_ms = 0
    if not args.ignore_watermark and args.state_file.exists():
        try:
            st = json.loads(args.state_file.read_text(encoding="utf-8"))
            prev_watermark_ms = int(st.get("last_reported_created_at_ms") or 0)
            prev_feedback_watermark_ms = int(
                st.get("last_reported_feedback_ms")
                if st.get("last_reported_feedback_ms") is not None
                else prev_watermark_ms
            )
        except Exception:
            prev_watermark_ms = 0
            prev_feedback_watermark_ms = 0

    try:
        id_token = sign_in_reporter(
            api_key=auth_cfg["api_key"],
            email=auth_cfg["email"],
            password=auth_cfg["password"],
        )
        batches = fetch_collection_since(
            project_id=auth_cfg["project_id"],
            id_token=id_token,
            collection_id="usability_batches",
            since_ms=prev_watermark_ms,
        )
        feedback_docs = fetch_collection_since(
            project_id=auth_cfg["project_id"],
            id_token=id_token,
            collection_id="user_feedback",
            since_ms=prev_feedback_watermark_ms,
        )
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        print(f"HTTP ERROR {exc.code}: {err_body}", file=sys.stderr)
        return 3

    summary, html_body = summarize_batches(
        batches, feedback_docs, prev_watermark_ms, prev_feedback_watermark_ms
    )

    args.output_html.parent.mkdir(parents=True, exist_ok=True)
    args.output_json.parent.mkdir(parents=True, exist_ok=True)
    args.output_html.write_text(html_body, encoding="utf-8")
    args.output_json.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    if args.commit_watermark and (
        summary["new_watermark_ms"] > prev_watermark_ms
        or summary["new_feedback_watermark_ms"] > prev_feedback_watermark_ms
    ):
        args.state_file.parent.mkdir(parents=True, exist_ok=True)
        args.state_file.write_text(
            json.dumps(
                {
                    "last_reported_created_at_ms": summary["new_watermark_ms"],
                    "last_reported_feedback_ms": summary["new_feedback_watermark_ms"],
                    "updated_at_pt": summary["generated_at_pt"],
                },
                indent=2,
            ),
            encoding="utf-8",
        )

    print(
        json.dumps(
            {
                "status": "ok",
                "has_new_activity": summary["has_new_activity"],
                "batch_count": summary["batch_count"],
                "feedback_count": summary["feedback_count"],
                "unique_visitors": summary["unique_visitors"],
                "unique_sessions": summary["unique_sessions"],
                "total_clicks": summary["total_clicks"],
                "output_html": str(args.output_html),
                "output_json": str(args.output_json),
            }
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
