"""Paddock server tests: storage, inbox assignment, drop upload, outbox gate, CSV export."""

import importlib
import os
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("PADDOCK_DATA_DIR", str(tmp_path / "data"))
    import paddock.server as srv

    srv = importlib.reload(srv)
    watch = tmp_path / "watch"
    watch.mkdir()
    c = TestClient(srv.app)
    c.put("/api/paddock/event", json={"watch_folders": [str(watch)], "drop_pin": "0105"})
    c.watch = watch  # type: ignore[attr-defined]
    return c


def test_checkin_and_update(client):
    from datetime import datetime
    ev = client.get("/api/paddock/event").json()
    assert ev["date"] == datetime.now().astimezone().strftime("%Y-%m-%d")
    assert ev["default_correction"] == "sae_j1349"
    r = client.post("/api/paddock/cars", json={"car_number": "46", "driver_name": "Tony Rodriguez", "email": "t@x.com", "consent": True})
    assert r.status_code == 200
    car = r.json()
    assert car["car_number"] == "46"
    assert car["dyno"]["correction"] == "sae_j1349"
    assert car["weight_source"] == "estimated"
    r = client.put(f"/api/paddock/cars/{car['id']}", json={"weight_lbs": 3150, "weight_source": "scaled", "id": "hack"})
    assert r.json()["weight_lbs"] == 3150 and r.json()["weight_source"] == "scaled" and r.json()["id"] == car["id"]
    assert len(client.get("/api/paddock/cars").json()) == 1


def test_watch_folder_assign_and_half_written_guard(client):
    car = client.post("/api/paddock/cars", json={"car_number": "7", "driver_name": "A"}).json()
    f = client.watch / "Spec E46_Thunderhill East_Race.xrk"
    f.write_bytes(b"\x00" * 5000)
    items = client.get("/api/paddock/inbox").json()["items"]
    assert len(items) == 1 and items[0]["stable"] is False  # just written
    old = time.time() - 60
    os.utime(f, (old, old))
    items = client.get("/api/paddock/inbox").json()["items"]
    assert items[0]["stable"] is True
    r = client.post("/api/paddock/inbox/assign", json={"key": items[0]["key"], "car_id": car["id"]})
    assert r.status_code == 200
    car2 = r.json()["car"]
    assert car2["selected_files"] == [f.name]
    assert f.exists()  # watch-folder files are copied, never moved
    assert client.get("/api/paddock/inbox").json()["items"][0]["assigned_to"] == car["id"]
    dl = client.get(f"/api/paddock/cars/{car['id']}/files/{f.name}")
    assert dl.status_code == 200 and len(dl.content) == 5000


def test_drop_upload_pin_and_filter(client):
    files = {"files": ("session.csv", b"a,b\n" * 1000, "text/csv")}
    assert client.post("/api/paddock/inbox/upload", data={"car_number": "12", "pin": "bad"}, files=files).status_code == 403
    files = {"files": ("session.csv", b"a,b\n" * 1000, "text/csv")}
    r = client.post("/api/paddock/inbox/upload", data={"car_number": "12", "pin": "0105"}, files=files)
    assert r.status_code == 200 and r.json()["saved"] == ["car12_session.csv"]
    files = {"files": ("movie.mp4", b"x" * 10, "video/mp4")}
    assert client.post("/api/paddock/inbox/upload", data={"car_number": "12", "pin": "0105"}, files=files).status_code == 400
    names = [i["name"] for i in client.get("/api/paddock/inbox").json()["items"]]
    assert "car12_session.csv" in names


def test_path_traversal_names_are_sanitized(client):
    car = client.post("/api/paddock/cars", json={"car_number": "1", "driver_name": "B"}).json()
    files = {"files": ("../../evil.csv", b"x" * 3000, "text/csv")}
    r = client.post(f"/api/paddock/cars/{car['id']}/files", files=files)
    assert r.json()["added"][0]["name"] == "evil.csv"


def test_outbox_requires_review_and_email(client):
    car = client.post("/api/paddock/cars", json={"car_number": "9", "driver_name": "C", "email": "c@x.com", "consent": True}).json()
    r = client.post(f"/api/paddock/cars/{car['id']}/outbox", json={"subject": "s", "body_md": "b"})
    assert r.status_code == 400
    client.put(f"/api/paddock/cars/{car['id']}", json={"review": {"status": "ok", "notes": ""}})
    r = client.post(f"/api/paddock/cars/{car['id']}/outbox", json={"subject": "s", "body_md": "b"})
    assert r.status_code == 200 and r.json()["to"] == "c@x.com"
    assert client.get(f"/api/paddock/cars/{car['id']}").json()["email_status"] == "ready"
    assert len(client.get("/api/paddock/outbox").json()) == 1


def test_export_csv_and_backup(client, tmp_path):
    car = client.post("/api/paddock/cars", json={"car_number": "3", "driver_name": "D"}).json()
    client.put(f"/api/paddock/cars/{car['id']}", json={
        "weight_lbs": 3100,
        "weight_source": "scaled",
        "dyno": {"correction": "std", "sheet_date": "2026-10-15", "pulls": [{"whp": 250}, {"whp": 252.5}]},
        "result": {"peak_whp": 255.0},
        "comparison": {"delta_whp": 2.5, "delta_pct": 0.99, "flagged": False},
    })
    csv_text = client.get("/api/paddock/export.csv").text
    assert "252.5" in csv_text and "255.0" in csv_text and "2026-10-15" in csv_text and "scaled" in csv_text
    dest = tmp_path / "usb"
    dest.mkdir()
    r = client.post("/api/paddock/backup", json={"dest": str(dest)})
    assert r.status_code == 200 and Path(r.json()["path"]).exists()


def test_undo_attach_restores_inbox_file_and_unassigns(client):
    car = client.post("/api/paddock/cars", json={"car_number": "5", "driver_name": "E"}).json()
    files = {"files": ("session.csv", b"a,b\n" * 1000, "text/csv")}
    client.post("/api/paddock/inbox/upload", data={"car_number": "5", "pin": "0105"}, files=files)
    item = [i for i in client.get("/api/paddock/inbox").json()["items"] if i["name"] == "car5_session.csv"][0]
    r = client.post("/api/paddock/inbox/assign", json={"keys": [item["key"]], "car_id": car["id"]}).json()
    assert r["added"][0]["name"] == "car5_session.csv"
    assert not [i for i in client.get("/api/paddock/inbox").json()["items"] if not i["assigned_to"]]
    client.delete(f"/api/paddock/cars/{car['id']}/files/car5_session.csv")
    back = [i for i in client.get("/api/paddock/inbox").json()["items"] if i["name"] == "car5_session.csv"]
    assert back and back[0]["assigned_to"] is None


def test_undo_watch_folder_attach_unassigns(client):
    car = client.post("/api/paddock/cars", json={"car_number": "6", "driver_name": "F"}).json()
    f = client.watch / "s.xrk"
    f.write_bytes(b"\x00" * 5000)
    old = time.time() - 60
    os.utime(f, (old, old))
    key = client.get("/api/paddock/inbox").json()["items"][0]["key"]
    client.post("/api/paddock/inbox/assign", json={"key": key, "car_id": car["id"]})
    assert client.get("/api/paddock/inbox").json()["items"][0]["assigned_to"] == car["id"]
    client.delete(f"/api/paddock/cars/{car['id']}/files/s.xrk")
    assert client.get("/api/paddock/inbox").json()["items"][0]["assigned_to"] is None


def test_backup_blank_destination(client):
    r = client.post("/api/paddock/backup", json={})
    assert r.status_code == 200 and Path(r.json()["path"]).exists()


def test_car_photos_and_aero_photo_fallback_and_occlusion(client, monkeypatch):
    import paddock.server as srv

    car = client.post("/api/paddock/cars", json={"car_number": "88", "driver_name": "G"}).json()
    # Upload car photo
    r = client.post(
        f"/api/paddock/cars/{car['id']}/car-photos",
        files={"files": ("rear_view.jpg", b"\xff\xd8\xff\xe0" + b"0" * 100, "image/jpeg")},
    )
    assert r.status_code == 200 and len(r.json()["car_photos"]) == 1
    assert client.get(f"/api/paddock/cars/{car['id']}/car-photos/rear_view.jpg").status_code == 200

    # Without GEMINI_API_KEY -> graceful 200 no_key (no 401/500)
    monkeypatch.setattr(srv, "_get_gemini_api_key", lambda: "")
    r = client.post(f"/api/paddock/cars/{car['id']}/aero-photo")
    assert r.status_code == 200 and r.json()["status"] == "no_key"

    # With mocked Gemini key + rear-only photo -> occlusion guard strips front_splitter & sums wing only
    monkeypatch.setattr(srv, "_get_gemini_api_key", lambda: "test-key")
    monkeypatch.setattr(
        srv,
        "_call_gemini_aero_vision",
        lambda paths, hint, key: {
            "detected_vehicle": "2006 Honda S2000",
            "vehicle_category": "open_top_roadster",
            "base_shell_cda_m2": 0.68,
            "camera_views_visible": ["rear_3_4"],
            "detected_feature_ids": ["gt_wing", "front_splitter"],
            "occluded_feature_ids": [],
            "reasoning": "Large rear GT wing visible.",
            "_model_used": "gemini-2.5-flash",
        },
    )
    r = client.post(f"/api/paddock/cars/{car['id']}/aero-photo")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["calls_used"] == 1 and body["calls_cap"] == 100
    assert client.get("/api/paddock/event").json()["aero_photo_calls"] == 1
    assert body["detected_feature_ids"] == ["gt_wing"]
    assert "front_splitter" in body["occluded_feature_ids"]
    assert body["suggested_cda_m2"] == 0.865  # 0.68 + 0.185

    # Hard cap enforcement: once aero_photo_calls reaches cap, Gemini is never called again
    client.put("/api/paddock/event", json={"aero_photo_cap": 1})
    called_after_cap = False

    def _should_not_run(*args, **kwargs):
        nonlocal called_after_cap
        called_after_cap = True
        raise AssertionError("Gemini should not be called once cap is reached")

    monkeypatch.setattr(srv, "_call_gemini_aero_vision", _should_not_run)
    r = client.post(f"/api/paddock/cars/{car['id']}/aero-photo")
    assert r.status_code == 200 and r.json()["status"] == "cap_reached"
    assert not called_after_cap

    # Export CSV includes aero trim + CdA
    client.put(f"/api/paddock/cars/{car['id']}", json={"aero": {"trim": "photo", "cda_m2": 0.865}})
    csv_text = client.get("/api/paddock/export.csv").text
    assert "Aero trim,Aero CdA" in csv_text and "photo,0.865" in csv_text

    # Delete car photo moves to removed/
    r = client.delete(f"/api/paddock/cars/{car['id']}/car-photos/rear_view.jpg")
    assert r.status_code == 200 and r.json()["car_photos"] == []


def test_dyno_sheet_scan_and_shared_cap(client, monkeypatch):
    import paddock.server as srv

    car = client.post("/api/paddock/cars", json={"car_number": "36", "driver_name": "AJ"}).json()
    r = client.post(
        f"/api/paddock/cars/{car['id']}/photos",
        files={"files": ("mce_sheet.jpg", b"\xff\xd8\xff\xe0" + b"0" * 100, "image/jpeg")},
    )
    assert r.status_code == 200

    monkeypatch.setattr(srv, "_get_gemini_api_key", lambda: "test-key")
    monkeypatch.setattr(
        srv,
        "_call_gemini_dyno_sheet_vision",
        lambda paths, key: {
            "make": "MCE Racing Dynojet",
            "correction": "SAE",
            "cf": 1.0,
            "sheet_date": "2026-05-23",
            "gear": "4th",
            "six_pt_whp": None,
            "pulls": [
                {"whp": 297.88, "wtq": 244.37, "note": "RunFile_001"},
                {"whp": 297.63, "wtq": 243.78, "note": "RunFile_003"},
            ],
            "summary": "MCE Dynojet SAE 297.88 WHP",
            "_model_used": "gemini-3.5-flash-lite",
        },
    )
    r = client.post(f"/api/paddock/cars/{car['id']}/dyno-sheet-scan")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["correction"] == "sae_j1349"
    assert body["sheet_date"] == "2026-05-23"
    assert len(body["pulls"]) == 2 and body["pulls"][0]["whp"] == 297.88
    assert body["calls_used"] == 1

    # Shared cap reached blocks dyno-sheet-scan too
    client.put("/api/paddock/event", json={"aero_photo_cap": 1})
    r = client.post(f"/api/paddock/cars/{car['id']}/dyno-sheet-scan")
    assert r.status_code == 200 and r.json()["status"] == "cap_reached"


def test_smart_ingest_sorts_mixed_files_and_selects_largest_session(client, monkeypatch):
    import paddock.server as srv

    car = client.post("/api/paddock/cars", json={"car_number": "14", "driver_name": "Mixed"}).json()
    monkeypatch.setattr(srv, "_get_gemini_api_key", lambda: "")  # offline heuristic fallback

    files = [
        ("files", ("session_short.xrk", b"\x00" * 3000, "application/octet-stream")),
        ("files", ("session_full.xrk", b"\x00" * 9000, "application/octet-stream")),
        ("files", ("car_front.jpg", b"\xff\xd8\xff\xe0" + b"0" * 100, "image/jpeg")),
        ("files", ("Dyno_sheet.jpg", b"\xff\xd8\xff\xe0" + b"1" * 100, "image/jpeg")),
    ]
    r = client.post(f"/api/paddock/cars/{car['id']}/smart-ingest", files=files)
    assert r.status_code == 200
    body = r.json()
    kinds = {c["name"]: c["kind"] for c in body["classified"]}
    assert kinds["session_short.xrk"] == "telemetry"
    assert kinds["session_full.xrk"] == "telemetry"
    assert kinds["car_front.jpg"] == "car_photo"
    assert kinds["Dyno_sheet.jpg"] == "dyno_sheet"
    # Auto-selected the largest telemetry session
    assert body["car"]["selected_files"] == ["session_full.xrk"]
    assert len(body["car"]["car_photos"]) == 1
    assert len(body["car"]["photos"]) == 1
