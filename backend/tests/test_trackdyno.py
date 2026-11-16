import os
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.parsers import load_directory_session, load_uploaded_bytes
from app.physics import solve_session_telemetry

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SONOMA_DIR = os.path.join(REPO_ROOT, "data", "Full Session Data")
SAMPLE_DIR = os.path.join(REPO_ROOT, "data", "sample_logs")


def test_sonoma_golden_benchmark():
    """Validate against #036 BMW E46 M3 ground-truth 3,095 lbs scale baseline & 200TW R-Comp Crr."""
    sess = load_directory_session(SONOMA_DIR)
    assert sess.file_count == 34
    assert sess.sample_rate_hz == 10.0

    res = solve_session_telemetry(
        session=sess,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST3",
        scale_weight_lbs=3095.0,
        mod_factor=-0.4,
        tire_compound="r_comp_200tw",
        filing_mode="nasa_6pt",
        bound_cda_prior=True,
        use_dynamic_fuel_mass=False,
    )

    # 1. Track Length & Golden Lap 25
    assert res.flying_laps_count == 31
    assert res.golden_lap_number == 25
    assert abs(res.golden_lap_time_s - 106.30) <= 0.15
    assert abs(res.track_length_m - 3963.2) <= 2.0
    assert abs(res.elevation_delta_m - 49.3) <= 0.6

    # 2. Detected Gear Ratios (RPM / km/h)
    g_map = {g.gear: g.rpm_per_kmh for g in res.gear_clusters}
    assert abs(g_map[3] - 58.41) <= 0.5
    assert abs(g_map[4] - 43.05) <= 0.4
    assert abs(g_map[5] - 34.57) <= 0.4

    # 3. Fitted Specific Aerodynamic Drag k_aero normalized by actual m_kg (1403.9 kg)
    assert abs(res.k_aero_m_inv - 0.000487) <= 0.000020
    assert abs(res.fitted_cda_m2 - 1.174) <= 0.030

    # 4. Peak & NASA 6-Point Specific Wheel Power (within <2% of 297.37 WHP MCE Racing Dynojet baseline)
    assert res.compliance.peak_rpm == 7125
    assert abs(res.compliance.peak_spec_w_kg - 156.3) <= 2.0
    assert abs(res.compliance.nasa_6pt_spec_w_kg - 147.9) <= 2.0

    # 5. Compliance Output at 3,095 lbs in ST3 (PASS) and within 2% of 297.37 WHP Dynojet
    dyno_ref_whp = 297.37
    assert abs(res.compliance.peak_whp - dyno_ref_whp) / dyno_ref_whp <= 0.02
    assert abs(res.compliance.nasa_6pt_whp_rounded - 278) <= 3
    assert res.compliance.verdict == "PASS"
    assert res.compliance.tamper_flagged is False
    assert all(g.status == "PASS" for g in res.anticheat_gates)

    # 6. Against ST4 (12.00:1), 278 WHP @ 3,095 lbs w/ -0.4 mod is flagged as over-power
    res_st4 = solve_session_telemetry(
        session=sess,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST4",
        scale_weight_lbs=3095.0,
        mod_factor=-0.4,
        filing_mode="nasa_6pt",
    )
    assert res_st4.compliance.verdict == "FLAGGED"
    assert res_st4.compliance.tamper_flagged is False


def test_three_bug_fixes_aero_wind_crr_at_3095lbs():
    """Verify (1) m_kg aero normalization & photo Cd*A override, (2) Prandtl surface wind, (3) SAE J2452 Crr compound."""
    sess = load_directory_session(SONOMA_DIR)

    # Bug #3: Rolling resistance scales monotonically street < r_comp_200tw < slick
    res_street = solve_session_telemetry(sess, scale_weight_lbs=3095.0, tire_compound="street")
    res_rcomp = solve_session_telemetry(sess, scale_weight_lbs=3095.0, tire_compound="r_comp_200tw")
    res_slick = solve_session_telemetry(sess, scale_weight_lbs=3095.0, tire_compound="slick")
    assert res_street.crr_used == 0.0150
    assert res_rcomp.crr_used == 0.0195
    assert res_slick.crr_used == 0.0220
    assert res_street.compliance.peak_whp < res_rcomp.compliance.peak_whp < res_slick.compliance.peak_whp

    # Bug #1: Heavy Canards + Extended Splitter Photo Aero override (1.280 m^2 > 1.180 m^2) shifts fitted CdA & WHP
    res_aero = solve_session_telemetry(
        sess,
        scale_weight_lbs=3095.0,
        tire_compound="r_comp_200tw",
        cda_override_m2=1.280,
        cda_bound_pct=0.06,
        bound_cda_prior=True,
    )
    assert res_aero.fitted_cda_m2 > res_rcomp.fitted_cda_m2 + 0.05
    assert res_aero.compliance.peak_whp > res_rcomp.compliance.peak_whp + 2.0

    # Bug #2: Directional WNW bay headwind (10.5 mph @ 300 deg w/ Prandtl surface boundary layer) increases straightaway WHP
    res_wind = solve_session_telemetry(
        sess,
        scale_weight_lbs=3095.0,
        tire_compound="r_comp_200tw",
        cda_override_m2=1.280,
        cda_bound_pct=0.06,
        wind_speed_mph=10.5,
        wind_dir_deg=300.0,
    )
    assert res_wind.compliance.peak_whp > res_aero.compliance.peak_whp + 3.0
    # Verify per-bin & per-gear heading vectors are populated
    b_7125 = next(b for b in res_wind.dyno_bins if b.rpm == 7125)
    assert b_7125.hdg_sin is not None and b_7125.hdg_cos is not None
    assert b_7125.gear4_hdg_sin is not None and b_7125.gear4_hdg_cos is not None


@pytest.mark.parametrize(
    "filename,expected_platform_substr",
    [
        ("Sonoma_VBOX0036_Native.vbo", "VBOX"),
        ("AiM_RS3_Sonoma_ST4_M3.csv", "AiM"),
        ("MoTeC_i2Pro_Sonoma_ST4_M3.csv", "MoTeC"),
        ("Garmin_Catalyst_OBD_Sonoma.csv", "Garmin"),
        ("RaceBox_Pro_Sonoma.csv", "RaceBox"),
    ],
)
def test_multi_platform_parsers(filename, expected_platform_substr):
    fp = os.path.join(SAMPLE_DIR, filename)
    with open(fp, "rb") as f:
        sess = load_uploaded_bytes(f.read(), filename)
    assert expected_platform_substr in sess.detected_platform
    assert len(sess.laps) >= 5
    res = solve_session_telemetry(sess, target_class="ST3")
    assert res.wot_samples > 100
    assert abs(res.compliance.peak_whp - 297.37) / 297.37 <= 0.02
    assert res.compliance.tamper_flagged is False


@pytest.mark.parametrize(
    "tamper_file,expected_failed_gate",
    [
        ("Tamper_GATE01_TPS_Spoof_91pct.csv", "GATE-01"),
        ("Tamper_GATE02_Exit_Overboost.csv", "GATE-02"),
        ("Tamper_GATE03_Gear4_MapSkew.csv", "GATE-03"),
        ("Tamper_GATE05_CSV_SpeedScaled.csv", "GATE-05"),
    ],
)
def test_anticheat_gates_catch_tampering(tamper_file, expected_failed_gate):
    fp = os.path.join(SAMPLE_DIR, tamper_file)
    with open(fp, "rb") as f:
        sess = load_uploaded_bytes(f.read(), tamper_file)
    res = solve_session_telemetry(sess)
    assert res.compliance.tamper_flagged is True
    assert res.compliance.verdict == "FLAGGED"
    failed_ids = {g.gate_id for g in res.anticheat_gates if g.status == "FAIL"}
    assert expected_failed_gate in failed_ids


def test_api_endpoints_and_pdf():
    client = TestClient(app)
    r_cat = client.get("/api/catalog")
    assert r_cat.status_code == 200
    assert len(r_cat.json()["presets"]) >= 8

    r_solve = client.post(
        "/api/analyze/preset",
        json={"preset_id": "sonoma_vbox_34laps", "target_class": "ST3"},
    )
    assert r_solve.status_code == 200
    assert r_solve.json()["compliance"]["verdict"] == "PASS"
    assert r_solve.json()["compliance"]["tamper_flagged"] is False

    # Free tier cannot download PDF reports (403); Paid Consumer & Business succeed (200)
    r_pdf_free = client.post("/api/report/pdf", json={"preset_id": "sonoma_vbox_34laps"})
    assert r_pdf_free.status_code == 403

    r_pdf = client.post(
        "/api/report/pdf",
        json={"preset_id": "sonoma_vbox_34laps"},
        headers={"X-TrackDyno-Preview-Tier": "business"},
    )
    assert r_pdf.status_code == 200
    assert r_pdf.headers["content-type"] == "application/pdf"
    assert r_pdf.content.startswith(b"%PDF")

    r_reset = client.post("/api/reset")
    assert r_reset.status_code == 200
    assert r_reset.json()["status"] == "reset"


def test_trod_zip_archive_passes_all_gates():
    trod_zip = "/home/antigravity/upload/Trod-20261107T014756Z-1-001.zip"
    if not os.path.isfile(trod_zip):
        pytest.skip("Trod zip dataset not present in upload folder")
    with open(trod_zip, "rb") as f:
        sess = load_uploaded_bytes(f.read(), os.path.basename(trod_zip))
    res = solve_session_telemetry(sess, target_class="ST3")
    assert res.compliance.verdict == "PASS"
    assert res.compliance.tamper_flagged is False
    assert all(g.status == "PASS" for g in res.anticheat_gates)


def test_photo_vision_cda_prior_override_shifts_aero_and_whp():
    sess = load_directory_session(SONOMA_DIR)
    static_res = solve_session_telemetry(sess, bound_cda_prior=True)

    # 1. Heavy GT Wing + Extended Splitter + Canards photo override (1.275 m² > static 1.180 m²)
    heavy_aero_res = solve_session_telemetry(
        sess,
        bound_cda_prior=True,
        cda_override_m2=1.275,
        cda_bound_pct=0.06,
        vision_override_label="Photo Prior (1.275 m²)",
        mod_factor=-1.0,
    )
    # 2. Clean OEM Stock Bodywork photo override (0.760 m² < static 1.180 m²)
    stock_body_res = solve_session_telemetry(
        sess,
        bound_cda_prior=True,
        cda_override_m2=0.760,
        cda_bound_pct=0.06,
        vision_override_label="Photo Prior (0.760 m²)",
        mod_factor=-0.1,
    )

    assert static_res.vision_override_active is False
    assert heavy_aero_res.vision_override_active is True
    assert abs(heavy_aero_res.effective_cda_ref_m2 - 1.275) < 1e-4
    assert heavy_aero_res.fitted_cda_m2 > static_res.fitted_cda_m2
    assert heavy_aero_res.compliance.nasa_6pt_whp > static_res.compliance.nasa_6pt_whp

    assert stock_body_res.vision_override_active is True
    assert stock_body_res.fitted_cda_m2 < static_res.fitted_cda_m2
    assert stock_body_res.compliance.nasa_6pt_whp < static_res.compliance.nasa_6pt_whp

    client = TestClient(app)
    r = client.post(
        "/api/analyze/preset",
        json={
            "preset_id": "sonoma_vbox_34laps",
            "chassis_id": "bmw_e36_e46_m3",
            "target_class": "ST3",
            "scale_weight_lbs": 3095.0,
            "mod_factor": -1.0,
            "bound_cda_prior": True,
            "cda_override_m2": 1.275,
            "cda_bound_pct": 0.06,
            "vision_override_label": "Photo Prior (1.275 m²)",
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert body["vision_override_active"] is True
    assert abs(body["effective_cda_ref_m2"] - 1.275) < 1e-4


def test_wheel_torque_physics_identity():
    """Verify exact rotational identity T(lb-ft) = WHP * 5252.1131 / RPM across bins & smooth curve."""
    sess = load_directory_session(SONOMA_DIR)
    res = solve_session_telemetry(sess)

    assert res.compliance.peak_wtq_lbft is not None and res.compliance.peak_wtq_lbft > 180.0
    assert res.compliance.peak_wtq_rpm is not None and 4800 <= res.compliance.peak_wtq_rpm <= 7750
    assert res.compliance.avg_wtq_lbft is not None and res.compliance.avg_wtq_lbft > 170.0

    for b in res.dyno_bins:
        assert b.wtq_lbft is not None
        expected_tq = (b.whp * 5252.1131) / b.rpm
        assert abs(b.wtq_lbft - expected_tq) <= 0.25

    for pt in res.dyno_smooth_50rpm:
        assert pt.wtq_lbft is not None
        expected_tq = (pt.whp * 5252.1131) / pt.rpm
        assert abs(pt.wtq_lbft - expected_tq) <= 0.25


def test_circuit_tools_flat_vbox_csv_zip_within_2pct_dynojet():
    """Verify VBOX Circuit Tools flat CSV export inside ZIP & <2% agreement vs 297.37 WHP MCE Racing Dynojet."""
    zip_path = "/home/antigravity/aj_nov_sample_2026.csv.zip"
    if not os.path.exists(zip_path):
        pytest.skip("aj_nov_sample_2026.csv.zip not present in workspace")

    with open(zip_path, "rb") as f:
        raw_bytes = f.read()

    sess = load_uploaded_bytes(raw_bytes, "aj_nov_sample_2026.csv.zip")
    assert "Circuit Tools" in sess.detected_platform
    assert sess.sample_rate_hz == 10.0
    assert len(sess.laps) == 10

    mapped_cols = {m.canonical_name: m.source_column for m in sess.channel_mappings}
    assert mapped_cols["Engine Speed"] == "Engine Speed (rpm)"
    assert mapped_cols["Throttle Position"] == "Throttle Position (%)"
    assert mapped_cols["Elapsed Time"] == "Elapsed time (s)"
    assert mapped_cols["Brake Pressure"] == "Brake Pressure (bar)"

    res = solve_session_telemetry(
        session=sess,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST3",
        scale_weight_lbs=3095.0,
        mod_factor=-0.4,
        tire_compound="r_comp_200tw",
        ambient_temp_f=68.4,
        baro_inhg=30.16,
        humidity_pct=52.0,
        wind_speed_mph=2.8,
        wind_dir_deg=179.0,
    )
    assert res.flying_laps_count == 7
    assert abs(res.golden_lap_time_s - 106.5) <= 0.3
    assert abs(res.track_length_m - 3965.0) <= 10.0
    dyno_ref_whp = 297.37
    dyno_ref_wtq = 244.06
    assert abs(res.compliance.peak_whp - dyno_ref_whp) / dyno_ref_whp <= 0.02
    assert res.compliance.peak_wtq_lbft is not None
    assert abs(res.compliance.peak_wtq_lbft - dyno_ref_wtq) / dyno_ref_wtq <= 0.02
    assert all(g.status == "PASS" for g in res.anticheat_gates)


def test_binary_logger_extensions_return_clear_export_guidance():
    for ext, expected_tool in [(".drk", "RaceStudio"), (".ld", "MoTeC i2 Pro"), (".rcz", "RaceChrono")]:
        with pytest.raises(ValueError) as exc:
            load_uploaded_bytes(b"\x00\x01\x02\x03binarypayload", f"session{ext}")
        assert expected_tool in str(exc.value)

    for bad_aim_name in ("corrupt.xrk", "corrupt.xrz"):
        with pytest.raises(ValueError) as exc_aim:
            load_uploaded_bytes(b"\x00\x01\x02\x03not_an_aim_header", bad_aim_name)
        assert "XRK" in str(exc_aim.value) or "XRZ" in str(exc_aim.value)


def test_encodings_delimiters_and_logger_formats():
    """Verify UTF-16LE/BE BOM, Latin-1, European semicolon + decimal-comma, .msl, .tsv, and TrackAddict .txt."""
    base_fp = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    with open(base_fp, "r", encoding="utf-8") as f:
        csv_text = f.read()

    # 1. UTF-16LE BOM
    utf16_bytes = b"\xff\xfe" + csv_text.encode("utf-16-le")
    sess_u16 = load_uploaded_bytes(utf16_bytes, "RaceBox_UTF16LE.csv")
    res_u16 = solve_session_telemetry(sess_u16, target_class="ST3")
    assert abs(res_u16.compliance.peak_whp - 297.37) / 297.37 <= 0.02

    # 2. European semicolon CSV with decimal commas & Latin-1 header unit (°)
    lines = csv_text.splitlines()
    euro_lines = []
    for idx, ln in enumerate(lines):
        if idx == 0:
            euro_lines.append(ln.replace(",", ";") + ";Temp (°C)")
        else:
            # Replace decimal dot with decimal comma in numeric cells & comma delimiter with semicolon
            cells = ln.split(",")
            euro_cells = [c.replace(".", ",") if not c.startswith("202") else c for c in cells]
            euro_lines.append(";".join(euro_cells) + ";24,5")
    euro_bytes = "\n".join(euro_lines).encode("iso-8859-1")
    sess_euro = load_uploaded_bytes(euro_bytes, "RaceChrono_Euro_Semicolon.csv")
    res_euro = solve_session_telemetry(sess_euro, target_class="ST3")
    assert abs(res_euro.compliance.peak_whp - 297.37) / 297.37 <= 0.02

    # 3. MegaSquirt / TunerStudio .msl tab-delimited with MARK lines and 0..1 TPS fraction
    msl_lines = ['# "TunerStudio MS Ultra"', "MARK 001 - Start"]
    header_cols = lines[1].split(",")
    unit_cols = lines[2].split(",")
    tps_col_idx = next(i for i, h in enumerate(header_cols) if "tps" in h.lower() or "throttle" in h.lower())
    msl_lines.append("\t".join(header_cols))
    msl_lines.append("\t".join(["" if i == tps_col_idx else unit_cols[i] for i in range(len(unit_cols))]))
    for ln in lines[3:]:
        cells = ln.split(",")
        cells[tps_col_idx] = f"{float(cells[tps_col_idx]) / 100.0:.4f}"
        msl_lines.append("\t".join(cells))
    sess_msl = load_uploaded_bytes("\n".join(msl_lines).encode("utf-8-sig"), "Session_MegaSquirt.msl")
    assert "MegaSquirt" in sess_msl.detected_platform
    res_msl = solve_session_telemetry(sess_msl, target_class="ST3")
    assert abs(res_msl.compliance.peak_whp - 297.37) / 297.37 <= 0.02


def test_non_vbox_eastern_hemisphere_and_dms_coords():
    """Ensure non-VBOX logs in East Asia (+35N, +138E) or Australia (DMS S/E) keep true hemisphere signs."""
    rows_jp = [
        "# TrackAddict 4.8.0",
        "Time,GPS Speed [km/h],Latitude,Longitude,Altitude [m],Engine Speed [rpm],Throttle [%],Lap",
    ]
    for i in range(60):
        t = i * 0.1
        rows_jp.append(f"{t:.1f},140.0,35.371{i:02d},138.927{i:02d},580.0,6200,99.0,1")
    sess_jp = load_uploaded_bytes("\n".join(rows_jp).encode("utf-8"), "Fuji_TrackAddict.txt")
    assert sess_jp.laps[1]["lat_deg"].median() > 35.0
    assert sess_jp.laps[1]["lon_deg"].median() > 138.0  # Must NOT be negated to -138W!

    rows_au = [
        "Time,Speed (m/s),Latitude,Longitude,Height (ft),RPM,TPS (%),Lap",
    ]
    for i in range(60):
        t = i * 0.1
        rows_au.append(f'2026/11/06 14:05:{t:04.1f},38.89,"33°52\'10.{i:02d}""S","151°12\'30.{i:02d}""E",150.0,6100,99.5,1')
    sess_au = load_uploaded_bytes("\n".join(rows_au).encode("utf-8"), "Sydney_Log.csv")
    assert sess_au.laps[1]["lat_deg"].median() < -33.8
    assert sess_au.laps[1]["lon_deg"].median() > 151.1


def test_signed_g_brake_guard_and_low_rpm_engine_support():
    """Verify signed longitudinal G mislabeled as Brake does not starve WOT, and <6000 RPM redline engines solve cleanly."""
    base_fp = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    with open(base_fp, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    headers = lines[1].split(",")
    rpm_idx = next(i for i, h in enumerate(headers) if "rpm" in h.lower() or "engine" in h.lower())
    brk_idx = next(i for i, h in enumerate(headers) if "brake" in h.lower())

    # Replace Brake_Pressure with a signed longitudinal G sensor (-0.85g braking, +0.55g WOT accel) AND scale RPM by 0.72 (~5,400 redline)
    mod_lines = [lines[0], lines[1], lines[2]]
    for ln in lines[3:]:
        cells = ln.split(",")
        orig_rpm = float(cells[rpm_idx])
        cells[rpm_idx] = f"{orig_rpm * 0.72:.1f}"
        cells[brk_idx] = "0.55" if orig_rpm > 5000 else "-0.85"
        mod_lines.append(",".join(cells))

    sess_low = load_uploaded_bytes("\n".join(mod_lines).encode("utf-8"), "LowRPM_V8_SignedGBrake.csv")
    res_low = solve_session_telemetry(sess_low, chassis_id="chevy_c5_z06", target_class="ST2")
    assert res_low.wot_samples > 100
    assert 3500 <= res_low.compliance.peak_rpm <= 5750
    assert res_low.compliance.peak_whp > 150.0
    assert len(res_low.dyno_smooth_50rpm) >= 10


def test_upload_endpoint_channel_overrides_and_missing_column_guidance():
    """Verify /api/analyze/upload honors channel_overrides_json and returns UI-aligned Custom Column Mapper guidance."""
    client = TestClient(app)

    # 1. Missing RPM column -> HTTP 400 mentioning "Car Photo & Columns" -> "Custom Column Mapper"
    bad_csv = "Time,Speed,Latitude,Longitude\n0.0,100,38.16,-122.45\n0.1,101,38.1601,-122.4501\n" * 15
    r_bad = client.post(
        "/api/analyze/upload",
        files={"file": ("missing_rpm.csv", bad_csv.encode("utf-8"), "text/csv")},
    )
    assert r_bad.status_code == 400
    assert "Car Photo & Columns" in r_bad.json()["detail"]
    assert "Custom Column Mapper" in r_bad.json()["detail"]


def test_round2_iso8601_timestamps_and_euro_beacon_markers():
    """P0-1 & P0-2: Verify Pandas 3 ISO-8601 timestamp scaling and European semicolon decimal-comma Beacon Markers."""
    base_fp = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    with open(base_fp, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    # P0-1: ISO-8601 timestamps (2026-11-06T21:10:00.000Z + elapsed seconds)
    from datetime import datetime, timedelta, timezone

    t0_dt = datetime(2026, 11, 6, 21, 10, 0, tzinfo=timezone.utc)
    iso_lines = [lines[0], lines[1], lines[2]]
    for ln in lines[3:]:
        cells = ln.split(",")
        sec = float(cells[0])
        ts_iso = (t0_dt + timedelta(seconds=sec)).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
        cells[0] = ts_iso
        iso_lines.append(",".join(cells))

    sess_iso = load_uploaded_bytes("\n".join(iso_lines).encode("utf-8"), "10_racebox_iso_timestamps.csv")
    res_iso = solve_session_telemetry(sess_iso, target_class="ST3")
    assert res_iso.transponder_audit.fastest_flying_lap_s > 90.0
    assert all(g.status == "PASS" for g in res_iso.anticheat_gates)
    assert abs(res_iso.compliance.peak_whp - 297.37) / 297.37 <= 0.02

    # P0-2: European semicolon CSV without Lap column, using "Beacon Markers";"110,80";"221,10";...
    hdr_cells = lines[1].split(",")
    unit_cells = lines[2].split(",")
    lap_idx = hdr_cells.index("Lap")

    # Find actual lap transition timestamps in RaceBox_Pro_Sonoma.csv
    lap_beacons = []
    prev_lap = None
    for ln in lines[3:]:
        cells = ln.split(",")
        cur_lap = int(float(cells[lap_idx]))
        if prev_lap is not None and cur_lap != prev_lap:
            lap_beacons.append(f"{float(cells[0]):.2f}".replace(".", ","))
        prev_lap = cur_lap

    beacon_row = '"Beacon Markers";' + ";".join(f'"{b}"' for b in lap_beacons)
    euro_hdr = ";".join(c for i, c in enumerate(hdr_cells) if i != lap_idx)
    euro_unit = ";".join(c for i, c in enumerate(unit_cells) if i != lap_idx)
    euro_beacon_lines = ['"Format";"AiM CSV File"', beacon_row, euro_hdr, euro_unit]
    for ln in lines[3:]:
        cells = [c.replace(".", ",") for i, c in enumerate(ln.split(",")) if i != lap_idx]
        euro_beacon_lines.append(";".join(cells))

    sess_eb = load_uploaded_bytes("\n".join(euro_beacon_lines).encode("utf-8"), "Euro_AiM_Beacons.csv")
    assert len(sess_eb.laps) >= 5
    res_eb = solve_session_telemetry(sess_eb, target_class="ST3")
    assert all(g.status == "PASS" for g in res_eb.anticheat_gates)
    assert abs(res_eb.compliance.peak_whp - 297.37) / 297.37 <= 0.02


def test_round2_all_chassis_gate05_gear_normalization():
    """P0-3: Verify all CHASSIS_DB profiles (including #046 BMW Spec E46) pass GATE-05 when RPM matches their relative gear steps."""
    from app.reference_db import CHASSIS_DB

    base_fp = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    with open(base_fp, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    hdrs = lines[1].split(",")
    rpm_idx = hdrs.index("RPM")
    vel_idx = hdrs.index("Speed")
    e46 = CHASSIS_DB["bmw_e36_e46_m3"]
    e46_rel3 = e46.declared_gear_ratios["3"] / e46.declared_gear_ratios["5"]
    e46_rel4 = e46.declared_gear_ratios["4"] / e46.declared_gear_ratios["5"]

    for cid, ch in CHASSIS_DB.items():
        r5 = ch.declared_gear_ratios["5"]
        rel3 = ch.declared_gear_ratios["3"] / r5
        rel4 = ch.declared_gear_ratios["4"] / r5

        car_lines = [lines[0], lines[1], lines[2]]
        for ln in lines[3:]:
            cells = ln.split(",")
            rpm = float(cells[rpm_idx])
            vel = max(float(cells[vel_idx]), 1.0)
            rv = rpm / vel
            # Remap E46 gear ratio clusters (3rd ~58.4, 4th ~43.1, 5th ~34.6) to target car's relative step vs 5th
            if rv > 50.0:
                cells[rpm_idx] = f"{rpm * (rel3 / e46_rel3):.1f}"
            elif rv > 38.5:
                cells[rpm_idx] = f"{rpm * (rel4 / e46_rel4):.1f}"
            car_lines.append(",".join(cells))

        sess_c = load_uploaded_bytes("\n".join(car_lines).encode("utf-8"), f"{cid}_clean.csv")
        res_c = solve_session_telemetry(sess_c, chassis_id=cid, scale_weight_lbs=ch.default_weight_lbs)
        g5 = next(g for g in res_c.anticheat_gates if g.gate_id == "GATE-05")
        assert g5.status == "PASS", f"{cid} failed GATE-05: {g5.detail}"


def test_round2_obd_tags_derived_steering_and_unquoted_dms_south():
    """P1-2, P1-3, P1-4: Verify *OBD/*GPS tag stripping, steer_deg alias, derived-steering GATE-03 parity, and unquoted 33°52'10.2S."""
    base_fp = os.path.join(SAMPLE_DIR, "Garmin_Catalyst_OBD_Sonoma.csv")
    with open(base_fp, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    # 1. TrackAddict *OBD / *GPS tags + steer_deg alias
    hdrs = lines[2].split(",")
    steer_idx = next(i for i, h in enumerate(hdrs) if "steer" in h.lower())
    tagged_hdrs = []
    for h in hdrs:
        hl = h.lower()
        if "rpm" in hl:
            tagged_hdrs.append("Engine Speed (RPM) *OBD")
        elif "throttle" in hl:
            tagged_hdrs.append("Throttle Position (%) *OBD")
        elif "speed" in hl:
            tagged_hdrs.append("Speed (MPH) *GPS")
        elif "steer" in hl:
            tagged_hdrs.append("steer_deg")
        else:
            tagged_hdrs.append(h)

    with_steer_lines = [lines[0], lines[1], ",".join(tagged_hdrs), *lines[3:]]
    sess_ws = load_uploaded_bytes("\n".join(with_steer_lines).encode("utf-8"), "13a_harrys_with_steer.csv")
    res_ws = solve_session_telemetry(sess_ws, target_class="ST3")
    assert all(g.status == "PASS" for g in res_ws.anticheat_gates)
    assert abs(res_ws.compliance.peak_whp - 296.2) / 296.2 <= 0.015

    # 2. Drop steering column completely (Steering Angle -> derived Ackermann Proxy) -> GATE-03 must STILL PASS!
    no_steer_hdr = ",".join(h for i, h in enumerate(tagged_hdrs) if i != steer_idx)
    no_steer_lines = [lines[0], lines[1], no_steer_hdr]
    for ln in lines[3:]:
        cells = [c for i, c in enumerate(ln.split(",")) if i != steer_idx]
        no_steer_lines.append(",".join(cells))

    sess_ns = load_uploaded_bytes("\n".join(no_steer_lines).encode("utf-8"), "13a_harrys_no_steer.csv")
    res_ns = solve_session_telemetry(sess_ns, target_class="ST3")
    g3 = next(g for g in res_ns.anticheat_gates if g.gate_id == "GATE-03")
    assert g3.status == "PASS", f"Derived steering false-failed GATE-03: {g3.detail}"
    assert all(g.status == "PASS" for g in res_ns.anticheat_gates)
    assert abs(res_ns.compliance.peak_whp - 296.2) / 296.2 <= 0.015

    # 2b. Drop BOTH steering AND Lateral G (Harry's LapTimer / TrackAddict phone GPS + OBD) -> all 6 gates PASS!
    latg_idx = next(i for i, h in enumerate(hdrs) if "lateral" in h.lower())
    no_steer_latg_hdr = ",".join(h for i, h in enumerate(tagged_hdrs) if i not in (steer_idx, latg_idx))
    no_steer_latg_lines = [lines[0], lines[1], no_steer_latg_hdr]
    for ln in lines[3:]:
        cells = [c for i, c in enumerate(ln.split(",")) if i not in (steer_idx, latg_idx)]
        no_steer_latg_lines.append(",".join(cells))

    sess_nsl = load_uploaded_bytes("\n".join(no_steer_latg_lines).encode("utf-8"), "13b_harrys_no_steer_no_latg.csv")
    res_nsl = solve_session_telemetry(sess_nsl, target_class="ST3")
    assert all(g.status == "PASS" for g in res_nsl.anticheat_gates), (
        f"Phone GPS + OBD no-steer/no-latg failed gates: {[(g.gate_id, g.status, g.detail) for g in res_nsl.anticheat_gates]}"
    )
    assert abs(res_nsl.compliance.peak_whp - 296.2) / 296.2 <= 0.015

    # 3. Unquoted DMS with trailing 'S' (must NOT swallow 'S' as seconds!)
    dms_rows = ["Time,Speed (km/h),Latitude,Longitude,Altitude (m),Engine Speed (RPM) *OBD,Throttle Position (%) *OBD,Lap"]
    for i in range(60):
        dms_rows.append(f"{i * 0.1:.1f},140.0,33°52'10.{i:02d}S,151°12'30.{i:02d}E,50.0,6200,99.0,1")
    sess_dms = load_uploaded_bytes("\n".join(dms_rows).encode("utf-8"), "Unquoted_DMS_South.csv")
    assert sess_dms.laps[1]["lat_deg"].median() < -33.86
    assert sess_dms.laps[1]["lon_deg"].median() > 151.2


def _build_synthetic_xrk_from_sonoma_csv(
    spec_e46_mode: bool = False,
) -> bytes:
    """Encode RaceBox_Pro_Sonoma.csv into an authentic wire-format AiM RaceStudio 3 .XRK byte stream."""
    import numpy as np
    import struct

    def _h_chunk(tok4: bytes, payload: bytes, ver: int = 1) -> bytes:
        assert len(tok4) == 4
        wire_tok = struct.unpack("<I", tok4)[0]
        hdr = b"<h" + struct.pack("<IiB", wire_tok, len(payload), ver) + b">"
        chk = sum(payload) & 0xFFFF
        ftr = b"<" + struct.pack("<IH", wire_tok, chk) + b">"
        return hdr + payload + ftr

    def _chs_payload(
        ch_idx: int,
        short_name: str,
        long_name: str,
        unit_byte: int,
        dec_type: int,
        data_size: int,
        period_us: int = 100000,
    ) -> bytes:
        buf = bytearray(112)
        struct.pack_into("<H", buf, 0, ch_idx)
        struct.pack_into("<HHI", buf, 4, 1, ch_idx + 1, 0x100)
        buf[12] = unit_byte
        buf[16] = 1
        buf[20] = dec_type
        sn = short_name.encode("latin-1")[:7]
        ln = long_name.encode("latin-1")[:23]
        buf[24 : 24 + len(sn)] = sn
        buf[32 : 32 + len(ln)] = ln
        struct.pack_into("<I", buf, 64, period_us)
        buf[72] = data_size
        return bytes(buf)

    base_fp = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    with open(base_fp, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    hdrs = lines[1].split(",")
    i_t = hdrs.index("Time")
    i_lat = hdrs.index("Latitude")
    i_lon = hdrs.index("Longitude")
    i_alt = hdrs.index("Altitude")
    i_v = hdrs.index("Speed")
    i_sats = hdrs.index("Satellites")
    i_rpm = hdrs.index("RPM")
    i_tps = next(i for i, h in enumerate(hdrs) if "tps" in h.lower() or "throttle" in h.lower())
    i_brk = next(i for i, h in enumerate(hdrs) if "brake" in h.lower())
    i_ay = next(i for i, h in enumerate(hdrs) if "gforcey" in h.lower() or "lat" in h.lower() and i not in (i_lat,))
    i_lap = hdrs.index("Lap")

    rows = [ln.split(",") for ln in lines[3:] if ln.strip()]
    n = len(rows)
    t_s = np.array([float(r[i_t]) for r in rows], dtype=np.float64)
    tc_ms = np.round((t_s - t_s[0]) * 1000.0).astype(np.int32)
    lat_deg = np.array([float(r[i_lat]) for r in rows], dtype=np.float64)
    lon_deg = np.array([float(r[i_lon]) for r in rows], dtype=np.float64)
    alt_m = np.array([float(r[i_alt]) for r in rows], dtype=np.float64)
    v_kmh = np.array([float(r[i_v]) for r in rows], dtype=np.float64)
    sats = np.array([int(float(r[i_sats])) for r in rows], dtype=np.uint8)
    rpm = np.array([float(r[i_rpm]) for r in rows], dtype=np.float64)
    tps = np.array([float(r[i_tps]) for r in rows], dtype=np.float64)
    brk = np.array([float(r[i_brk]) for r in rows], dtype=np.float64)
    ay = np.array([float(r[i_ay]) for r in rows], dtype=np.float64)
    laps = [int(float(r[i_lap])) for r in rows]

    if spec_e46_mode:
        # Remap active gears 3-4-5 into BMW Spec E46 active gears 2-3-4 (ratios 2.49, 1.66, 1.24)
        # and simulate uncalibrated MS45 CAN PEDAL_POSITION mechanical stop plateau at 87.1% + FUEL in liters
        rv = rpm / np.maximum(v_kmh, 1.0)
        e46_rel3 = 1.69 / 1.00
        e46_rel4 = 1.25 / 1.00
        spec_rel2 = 2.49 / 1.24
        spec_rel3 = 1.66 / 1.24
        rpm = np.where(
            rv > 50.0,
            rpm * (spec_rel2 / e46_rel3) * 0.86,
            np.where(rv > 38.5, rpm * (spec_rel3 / e46_rel4) * 0.86, rpm * 0.86),
        )
        tps = tps * 0.871  # MS45 floor stop before kickdown switch (223/256 = 87.1%)

    # Convert WGS-84 LLA -> ECEF [cm] and tangent velocity [cm/s] matching v_kmh
    lat_r = np.deg2rad(lat_deg)
    lon_r = np.deg2rad(lon_deg)
    a = 6378137.0
    e2 = 6.6943799901413165e-3
    n_curv = a / np.sqrt(1.0 - e2 * (np.sin(lat_r) ** 2))
    x_m = (n_curv + alt_m) * np.cos(lat_r) * np.cos(lon_r)
    y_m = (n_curv + alt_m) * np.cos(lat_r) * np.sin(lon_r)
    z_m = (n_curv * (1.0 - e2) + alt_m) * np.sin(lat_r)

    dx = np.gradient(x_m, t_s)
    dy = np.gradient(y_m, t_s)
    dz = np.gradient(z_m, t_s)
    norm_d = np.maximum(np.sqrt(dx * dx + dy * dy + dz * dz), 1e-6)
    v_cms = (v_kmh / 3.6) * 100.0
    vx_cms = np.round((dx / norm_d) * v_cms).astype(np.int32)
    vy_cms = np.round((dy / norm_d) * v_cms).astype(np.int32)
    vz_cms = np.round((dz / norm_d) * v_cms).astype(np.int32)
    x_cm = np.round(x_m * 100.0).astype(np.int32)
    y_cm = np.round(y_m * 100.0).astype(np.int32)
    z_cm = np.round(z_m * 100.0).astype(np.int32)

    # Channel definitions:
    # 0: RPM (float32, unit 15='rpm')
    # 1: Throttle / PEDAL_POSITION (float32, unit 1='%' uncalibrated when spec_e46_mode else 0x81)
    # 2: Brake / BRAKE_SWITCH (float32, unit 14='bar')
    # 3: LateralAcc (float32, unit 3='g')
    # 4: FUEL (float32, unit 22='l')
    tps_name = "PEDAL_POSITION" if spec_e46_mode else "Throttle"
    tps_unit = 1 if spec_e46_mode else (0x80 | 1)
    cnf_inner = bytearray()
    cnf_inner += _h_chunk(b"CHS\x00", _chs_payload(0, "RPM", "RPM", 15, 6, 4))
    cnf_inner += _h_chunk(b"CHS\x00", _chs_payload(1, "TPS", tps_name, tps_unit, 6, 4))
    cnf_inner += _h_chunk(b"CHS\x00", _chs_payload(2, "BRK", "BrakePress", 14, 6, 4))
    cnf_inner += _h_chunk(b"CHS\x00", _chs_payload(3, "AY", "LateralAcc", 3, 6, 4))
    cnf_inner += _h_chunk(b"CHS\x00", _chs_payload(4, "FUEL", "FUEL", 22, 6, 4))
    # Also include an empty configured BRAKE_PRESSURE channel (no samples) in spec_e46_mode to test empty-channel skipping
    if spec_e46_mode:
        cnf_inner += _h_chunk(b"CHS\x00", _chs_payload(5, "BPR", "BRAKE_PRESSURE", 14, 6, 4))
    grp_payload = struct.pack("<7H", 0, 5, 0, 1, 2, 3, 4)
    cnf_inner += _h_chunk(b"GRP\x00", grp_payload)

    out = bytearray()
    out += _h_chunk(b"CNF\x00", bytes(cnf_inner))
    trk_payload = bytearray(44)
    trk_payload[:11] = b"Sonoma Race"
    struct.pack_into("<ii", trk_payload, 36, int(38.1615 * 1e7), int(-122.4547 * 1e7))
    out += _h_chunk(b"TRK ", bytes(trk_payload))
    out += _h_chunk(b"VEH\x00", b"BMW Spec E46\x00" if spec_e46_mode else b"BMW E46 M3\x00")

    fuel_l = np.linspace(57.0, 49.0, n)
    gps_week = 2444  # Nov 2026
    base_itow_ms = 78800000

    # Emit <hGPS> + (G group frames
    for i in range(n):
        tc_i = int(tc_ms[i])
        gps_payload = struct.pack(
            "<iIIHBBiiiIiiiIHBBI",
            tc_i,
            base_itow_ms + tc_i,
            0,
            gps_week,
            3,
            7,
            int(x_cm[i]),
            int(y_cm[i]),
            int(z_cm[i]),
            50,
            int(vx_cms[i]),
            int(vy_cms[i]),
            int(vz_cms[i]),
            15,
            120,
            0,
            int(sats[i]),
            0,
        )
        out += _h_chunk(b"GPS\x00", gps_payload)
        grp_vals = struct.pack(
            "<5f",
            float(rpm[i]),
            float(tps[i]),
            float(brk[i]),
            float(ay[i]),
            float(fuel_l[i]),
        )
        out += b"(G" + struct.pack("<iH", tc_i, 0) + grp_vals + b")"

    # Emit <hLAP> chunks for each lap segment
    lap_start_tc = int(tc_ms[0])
    cur_lap = laps[0]
    lap_idx = 0
    for i in range(1, n):
        if laps[i] != cur_lap or i == n - 1:
            end_tc = int(tc_ms[i])
            dur = max(1, end_tc - lap_start_tc)
            lap_payload = struct.pack("<BBHI8xI", 0, 0, lap_idx, dur, end_tc)
            out += _h_chunk(b"LAP\x00", lap_payload)
            lap_start_tc = end_tc
            cur_lap = laps[i]
            lap_idx += 1

    return bytes(out)


def test_aim_xrk_and_xrz_binary_telemetry_and_zip():
    """Verify native AiM RaceStudio .xrk, zlib .xrz, .zip(.xrk), and BMW Spec E46 MS45 floor-stop calibration."""
    import io
    import zipfile
    import zlib

    # 1. Standard Sonoma M3 telemetry encoded as binary .xrk, zlib .xrz, and .zip(.xrk)
    xrk_bytes = _build_synthetic_xrk_from_sonoma_csv(spec_e46_mode=False)
    sess_xrk = load_uploaded_bytes(xrk_bytes, "Sonoma_AiM_Native.xrk")
    assert sess_xrk.detected_platform == "AiM RaceStudio 3 (.XRK)"
    assert len(sess_xrk.laps) >= 5
    res_xrk = solve_session_telemetry(sess_xrk, target_class="ST3")
    assert res_xrk.compliance.verdict == "PASS"
    assert res_xrk.compliance.tamper_flagged is False
    assert all(g.status == "PASS" for g in res_xrk.anticheat_gates)
    assert abs(res_xrk.compliance.peak_whp - 297.37) / 297.37 <= 0.025

    # Zlib-compressed .xrz must match .xrk identically
    xrz_bytes = zlib.compress(xrk_bytes, level=6)
    sess_xrz = load_uploaded_bytes(xrz_bytes, "Sonoma_AiM_Native.xrz")
    assert sess_xrz.detected_platform == "AiM RaceStudio 3 (.XRZ)"
    res_xrz = solve_session_telemetry(sess_xrz, target_class="ST3")
    assert res_xrz.compliance.peak_whp == res_xrk.compliance.peak_whp
    assert res_xrz.compliance.nasa_6pt_whp == res_xrk.compliance.nasa_6pt_whp

    # ZIP archive containing .xrk
    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("Sonoma_Session.xrk", xrk_bytes)
    sess_zip = load_uploaded_bytes(zip_buf.getvalue(), "Sonoma_Session_XRK.zip")
    assert "AiM RaceStudio 3 (.XRK)" in sess_zip.detected_platform
    res_zip = solve_session_telemetry(sess_zip, target_class="ST3")
    assert res_zip.compliance.peak_whp == res_xrk.compliance.peak_whp

    # 2. Spec E46 mode: active gears 2-3-4, uncalibrated MS45 PEDAL_POSITION 87.1% plateau, FUEL in liters, empty BRAKE_PRESSURE
    spec_xrk = _build_synthetic_xrk_from_sonoma_csv(spec_e46_mode=True)
    client = TestClient(app)
    r_up = client.post(
        "/api/analyze/upload",
        files={"file": ("Spec_E46_Sonoma.xrk", spec_xrk, "application/octet-stream")},
        data={
            "chassis_id": "bmw_spec_e46",
            "target_class": "ST5",
            "scale_weight_lbs": "3150.0",
            "mod_factor": "0.2",
        },
    )
    assert r_up.status_code == 200, r_up.text
    payload = r_up.json()
    assert payload["detected_platform"] == "AiM RaceStudio 3 (.XRK)"
    assert payload["compliance"]["tamper_flagged"] is False
    assert payload["tire_compound"] == "hoosier_rces"
    assert payload["crr_used"] == 0.0185
    assert payload["cda_bound_pct"] == 0.08
    assert 0.662 <= payload["fitted_cda_m2"] <= 0.778
    assert all(g["status"] == "PASS" for g in payload["anticheat_gates"]), payload["anticheat_gates"]


def test_spec_e46_aero_hoosier_rces_and_mid_session_weather_utc():
    """Verify NASA Spec E46 zero-aero CdA (0.720 m² ±8%), Hoosier RCES Crr (0.0185), and mid-session XRK UTC."""
    from pathlib import Path
    from app.reference_db import CHASSIS_DB
    from app.xrk_parser import parse_xrk_bytes

    spec_e46 = CHASSIS_DB["bmw_spec_e46"]
    assert spec_e46.cda_ref_m2 == 0.720
    assert spec_e46.default_cda_bound_pct == 0.08
    assert spec_e46.default_tire_compound == "hoosier_rces"
    assert spec_e46.default_weight_lbs == 2850.0
    assert spec_e46.ref_mass_kg == 1292.7
    assert spec_e46.default_mod_factor == 0.4
    assert spec_e46.default_class == "ST5"

    # Default solve on bmw_spec_e46 automatically picks Hoosier RCES & ±8% CdA bound
    spec_xrk = _build_synthetic_xrk_from_sonoma_csv(spec_e46_mode=True)
    sess = load_uploaded_bytes(spec_xrk, "Spec_E46_Sonoma.xrk")
    res = solve_session_telemetry(
        sess,
        chassis_id="bmw_spec_e46",
        target_class="ST5",
        scale_weight_lbs=2850.0,
        mod_factor=0.4,
    )
    assert res.tire_compound == "hoosier_rces"
    assert res.crr_used == 0.0185
    assert res.cda_bound_pct == 0.08
    assert 0.720 * 0.92 - 1e-3 <= res.fitted_cda_m2 <= 0.720 * 1.08 + 1e-3

    # Verify uploaded real Spec E46 Sonoma Race XRK mid-session UTC & CAN exterior temp if available locally
    real_xrk = Path(
        "/Users/race/.gemini/antigravity/brain/43942624-e45b-4fbb-83b5-8a5d551c43bf/.user_uploaded/media_1794684499088_86119275.xrk"
    )
    if real_xrk.exists():
        parsed = parse_xrk_bytes(real_xrk.read_bytes())
        assert parsed.metadata["utc_iso"] == "2026-11-08T22:07:51Z"
        assert parsed.metadata["outside_temp_c"] == 24.0


def test_spec_e46_three_drivers_nick_trod_val():
    """Verify Nick, TRod, and Val Spec E46 Sonoma .XRK logs align gears 2-3-4-5, pass all 6 gates, and match Dynojet."""
    from pathlib import Path

    nick_dir = Path(REPO_ROOT) / "data" / "nick"
    if not nick_dir.is_dir():
        pytest.skip("data/nick local Spec E46 multi-driver dataset not present")

    runs = [
        (
            "Spec E46_Sonoma Race_11_7_26_Nick.xrk",
            2908.0,
            dict(ambient_temp_f=62.9, baro_inhg=30.05, humidity_pct=54.0, wind_speed_mph=2.7, wind_dir_deg=206.0),
            (191.0, 206.0),
            (190.0, 200.0),
        ),
        (
            "Spec E46_Sonoma Race_11_8_26_TRod.xrk",
            2908.0,
            dict(ambient_temp_f=64.9, baro_inhg=30.09, humidity_pct=81.0, wind_speed_mph=1.7, wind_dir_deg=171.0),
            (201.0, 209.0),
            (191.0, 200.0),
        ),
        (
            "Spec E46_Sonoma Race_11_8_26_Val.xrk",
            2934.0,  # 2908 - 30 lb lighter driver + 56 lb extra end-of-race fuel (49 L vs 15 L)
            dict(ambient_temp_f=67.4, baro_inhg=30.05, humidity_pct=67.0, wind_speed_mph=2.2, wind_dir_deg=162.0),
            (198.0, 207.0),
            (190.0, 199.0),
        ),
    ]

    for fname, w_lbs, weather_kw, (whp_lo, whp_hi), (wtq_lo, wtq_hi) in runs:
        fp = nick_dir / fname
        if not fp.is_file():
            pytest.skip(f"Missing {fname}")
        sess = load_uploaded_bytes(fp.read_bytes(), fname)
        res = solve_session_telemetry(
            sess,
            chassis_id="bmw_spec_e46",
            target_class="ST5",
            scale_weight_lbs=w_lbs,
            mod_factor=0.4,
            tire_compound="hoosier_rces",
            use_dynamic_fuel_mass=True,
            **weather_kw,
        )
        # Item 1: Gears 2, 3, 4, 5 consistently mapped (~75.4, ~50.5, ~37.7, ~30.4 RPM/km/h)
        g_map = {g.gear: g.rpm_per_kmh for g in res.gear_clusters}
        assert {2, 3, 4, 5}.issubset(g_map.keys()), f"{fname} missing gears: {g_map}"
        assert 49.5 <= g_map[3] <= 51.5, f"{fname} G3={g_map[3]}"
        assert 36.8 <= g_map[4] <= 38.6, f"{fname} G4={g_map[4]}"
        assert 29.6 <= g_map[5] <= 31.2, f"{fname} G5={g_map[5]}"

        # Item 2 & 3: All 6 anti-cheat gates PASS & reconstructed WHP/WTQ tracks 204.8 WHP / 194.5 lb-ft Dynojet
        non_pass = [(g.gate_id, g.status, g.detail) for g in res.anticheat_gates if g.status != "PASS"]
        assert not non_pass, f"{fname} had non-PASS gates: {non_pass}"
        assert whp_lo <= res.compliance.peak_whp <= whp_hi, f"{fname} peak_whp={res.compliance.peak_whp}"
        assert res.compliance.peak_wtq_lbft is not None
        assert wtq_lo <= res.compliance.peak_wtq_lbft <= wtq_hi, f"{fname} peak_wtq={res.compliance.peak_wtq_lbft}"
        assert 4750 <= (res.compliance.peak_wtq_rpm or 0) <= 5250


def test_minimum_wot_samples_statistical_relevance():
    """Verify minimum clean straightaway WOT sample threshold (15.0s / 150 samples @ 10 Hz) blocks under-sampled logs."""
    from app.physics import compute_min_wot_samples

    assert compute_min_wot_samples(10.0) == 150
    assert compute_min_wot_samples(20.0) == 300
    assert compute_min_wot_samples(2.0) == 75

    base_fp = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    with open(base_fp, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    hdrs = lines[1].split(",")
    lap_idx = hdrs.index("Lap")
    # Keep only Lap 2 (~78 clean WOT samples at 10 Hz, below 150 minimum)
    single_lap_lines = [lines[0], lines[1], lines[2]]
    for ln in lines[3:]:
        cells = ln.split(",")
        if int(float(cells[lap_idx])) == 2:
            single_lap_lines.append(ln)

    short_bytes = "\n".join(single_lap_lines).encode("utf-8")
    sess_short = load_uploaded_bytes(short_bytes, "Single_Flying_Lap_Sonoma.csv")
    with pytest.raises(ValueError, match=r"statistical relevance.*minimum 150 required"):
        solve_session_telemetry(sess_short, target_class="ST3")

    client = TestClient(app)
    r_short = client.post(
        "/api/analyze/upload",
        files={"file": ("Single_Flying_Lap_Sonoma.csv", short_bytes, "text/csv")},
        data={"chassis_id": "bmw_e36_e46_m3", "scale_weight_lbs": "3095.0"},
    )
    assert r_short.status_code == 400
    assert "statistical relevance" in r_short.json()["detail"]
    assert "minimum 150 required" in r_short.json()["detail"]


def test_gate03_sample_weighted_overlap_and_vbox0080():
    """Verify GATE-03 harmonic sample-weighted overlap (n>=5) and clean PASS on VBOX0080.csv.zip."""
    from pathlib import Path
    import pandas as pd
    from app.anticheat import run_six_gate_anticheat_audit
    from app.models import DetectedGearCluster
    from app.reference_db import CHASSIS_DB

    # 1. Synthetic multi-bin overlap: 1 sparse bin with +5.8% G4>G3 noise (n3=11, n4=10) offset by
    #    3 well-populated shared bins where n3 in [7..9] (<10 old cutoff, >=5 new cutoff) have ~0% delta
    rows = []
    for rpm_center, g3_pw, g4_pw, n3, n4 in [
        (5875.0, 150.0, 158.7, 11, 10),  # Single bin that had +5.8% G4>G3 noise under n>=10 cutoff
        (6125.0, 162.0, 161.5, 9, 28),
        (6375.0, 170.0, 169.8, 8, 32),
        (6625.0, 176.0, 175.5, 8, 30),
    ]:
        rows.extend(
            {"rpm": rpm_center, "gear": 3, "p_wheel_prior": g3_pw, "p_net_roll": g3_pw, "aero_q": 0.0, "lap": 2}
            for _ in range(n3)
        )
        rows.extend(
            {"rpm": rpm_center, "gear": 4, "p_wheel_prior": g4_pw, "p_net_roll": g4_pw, "aero_q": 0.0, "lap": 2}
            for _ in range(n4)
        )
    wot_df = pd.DataFrame(rows)
    m3 = CHASSIS_DB["bmw_e36_e46_m3"]
    gears = [
        DetectedGearCluster(gear=3, rpm_per_kmh=58.4, relative_ratio=1.69, sample_count=400, inertia_gamma=1.075),
        DetectedGearCluster(gear=4, rpm_per_kmh=43.1, relative_ratio=1.25, sample_count=400, inertia_gamma=1.055),
        DetectedGearCluster(gear=5, rpm_per_kmh=34.5, relative_ratio=1.00, sample_count=120, inertia_gamma=1.045),
    ]
    gates = run_six_gate_anticheat_audit(
        flying_laps_data=[],
        wot_samples=wot_df,
        all_lap_summaries=[],
        gear_clusters=gears,
        chassis=m3,
        k_aero_fitted=0.00051,
        k_aero_unconstrained=0.00051,
        k_aero_prior=0.00051,
        peak_spec_w_kg=160.0,
        nasa_6pt_spec_w_kg=150.0,
        class_max_whp=310.0,
        scale_weight_kg=1403.9,
        sae_cf=1.0,
    )
    g3_gate = next(g for g in gates if g.gate_id == "GATE-03")
    assert g3_gate.status == "PASS", g3_gate.detail

    # 2. Real uploaded VBOX0080.csv.zip regression check (same car/track as aj_nov_sample_2026.csv)
    vbox80_zip = Path(
        "/Users/race/.gemini/antigravity/brain/43942624-e45b-4fbb-83b5-8a5d551c43bf/.user_uploaded/media_1794700077437_d83d8495.zip"
    )
    if vbox80_zip.is_file():
        sess80 = load_uploaded_bytes(vbox80_zip.read_bytes(), "VBOX0080.csv.zip")
        res80 = solve_session_telemetry(
            sess80,
            chassis_id="bmw_e36_e46_m3",
            target_class="ST4",
            scale_weight_lbs=3095.0,
            tire_compound="r_comp_200tw",
            ambient_temp_f=57.2,
            baro_inhg=30.00,
            humidity_pct=62.0,
            wind_speed_mph=0.0,
            wind_dir_deg=None,
        )
        assert res80.wot_samples >= 150
        assert all(g.status == "PASS" for g in res80.anticheat_gates), [
            (g.gate_id, g.status, g.detail) for g in res80.anticheat_gates
        ]
        assert abs(res80.compliance.peak_whp - 297.37) / 297.37 <= 0.02


def test_vbox_sentinel_steer_bridge_multipath_and_three_vbox_convergence():
    """Verify -1024 deg steering sentinel recovery, 10 Hz bridge GNSS multipath rejection,
    automatic dynamic fuel mass when fuel sensor is present, and <2% convergence across all 3 #036 VBOX files.
    """
    from pathlib import Path

    # 1. Always-on CI check using #036 BMW E46 M3 session with injected -1024 deg left-steer sentinels
    #    and a 10 Hz Esses-bridge GNSS multipath velocity dip/rebound while RPM climbs smoothly.
    base_sess = load_directory_session(SONOMA_DIR)
    baseline_res = solve_session_telemetry(
        base_sess,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST4",
        scale_weight_lbs=3095.0,
        tire_compound="r_comp_200tw",
        ambient_temp_f=77.0,
        baro_inhg=29.53,
        humidity_pct=31.0,
    )
    # Dynamic fuel mass is enabled by default and adds measured fuel burn on early laps when fuel_pct is present
    flying_laps = [lp for lp in baseline_res.laps if lp.is_flying]
    if any(lp.fuel_level_pct is not None for lp in flying_laps):
        assert max(lp.estimated_mass_lbs for lp in flying_laps) >= 3095.0

    corrupted_laps = {}
    injected_glitch = False
    for ln, df_lap in base_sess.laps.items():
        d_copy = df_lap.copy()
        # Corrupt negative/small steering angles on straightaways with -1024.0 deg CAN error sentinel
        neg_mask = d_copy["steer_deg"] <= 0.5
        d_copy.loc[neg_mask, "steer_deg"] = -1024.0
        # Inject a 2-sample overhead-bridge GNSS multipath velocity dip (-1.8 m/s = -6.5 km/h) on one WOT pull
        wot_idx = d_copy.index[(d_copy["tps_pct"] >= 98.0) & (d_copy["velocity_kmh"] >= 145.0)].tolist()
        if not injected_glitch and len(wot_idx) >= 12:
            mid = wot_idx[len(wot_idx) // 2]
            pos = d_copy.index.get_loc(mid)
            if 4 <= pos < len(d_copy) - 4:
                d_copy.iloc[pos, d_copy.columns.get_loc("velocity_kmh")] -= 6.5
                d_copy.iloc[pos + 1, d_copy.columns.get_loc("velocity_kmh")] -= 5.0
                injected_glitch = True
        corrupted_laps[ln] = d_copy

    from copy import copy
    corrupted_sess = copy(base_sess)
    corrupted_sess.laps = corrupted_laps
    corrupted_res = solve_session_telemetry(
        corrupted_sess,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST4",
        scale_weight_lbs=3095.0,
        tire_compound="r_comp_200tw",
        ambient_temp_f=77.0,
        baro_inhg=29.53,
        humidity_pct=31.0,
    )
    assert abs(corrupted_res.compliance.peak_whp - baseline_res.compliance.peak_whp) <= 2.5
    assert all(g.status == "PASS" for g in corrupted_res.anticheat_gates)

    # 2. Real uploaded 3-file #036 BMW E46 M3 convergence vs 297.37 WHP MCE Racing Dynojet benchmark
    uploads = [
        (
            "VBOX0080.csv.zip",
            Path("/Users/race/.gemini/antigravity/brain/43942624-e45b-4fbb-83b5-8a5d551c43bf/.user_uploaded/media_1794715476293_469cdb8a.zip"),
            dict(ambient_temp_f=59.8, baro_inhg=30.13, humidity_pct=75.0, wind_speed_mph=2.3, wind_dir_deg=163.0),
        ),
        (
            "VBOX0240.csv.zip",
            Path("/Users/race/.gemini/antigravity/brain/43942624-e45b-4fbb-83b5-8a5d551c43bf/.user_uploaded/media_1794715485447_c3c2480d.zip"),
            dict(ambient_temp_f=66.5, baro_inhg=30.07, humidity_pct=68.0, wind_speed_mph=2.1, wind_dir_deg=165.0),
        ),
        (
            "aj_nov_sample_2026.csv.zip",
            Path("/Users/race/.gemini/antigravity/brain/43942624-e45b-4fbb-83b5-8a5d551c43bf/.user_uploaded/media_1794715497272_12808354.zip"),
            dict(ambient_temp_f=77.2, baro_inhg=29.96, humidity_pct=33.0, wind_speed_mph=8.0, wind_dir_deg=255.0),
        ),
    ]
    solved_peaks = []
    for label, zpath, weather_kw in uploads:
        if zpath.is_file():
            sess = load_uploaded_bytes(zpath.read_bytes(), label)
            res = solve_session_telemetry(
                sess,
                chassis_id="bmw_e36_e46_m3",
                target_class="ST3",
                scale_weight_lbs=3095.0,
                mod_factor=-0.4,
                tire_compound="r_comp_200tw",
                **weather_kw,
            )
            assert abs(res.compliance.peak_whp - 297.37) / 297.37 <= 0.016, (
                f"{label} Peak WHP {res.compliance.peak_whp} exceeded 1.6% tolerance from 297.37 WHP"
            )
            assert all(g.status == "PASS" for g in res.anticheat_gates), (
                f"{label} gates: {[(g.gate_id, g.status, g.detail) for g in res.anticheat_gates]}"
            )
            solved_peaks.append(res.compliance.peak_whp)
    if len(solved_peaks) == 3:
        assert max(solved_peaks) - min(solved_peaks) <= 5.0


def test_thin_client_gzip_channels_zero_whp_parity():
    """Verify gzipped thin-client channel arrays produce 0.00 WHP delta vs direct server solve."""
    import gzip
    import json

    sess = load_directory_session(SONOMA_DIR)
    direct = solve_session_telemetry(
        sess,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST3",
        scale_weight_lbs=3095.0,
        mod_factor=-0.4,
        tire_compound="r_comp_200tw",
    )

    laps_payload = []
    for ln in sorted(sess.laps.keys()):
        df = sess.laps[ln]
        has_fuel = bool(df["fuel_pct"].notna().any())
        laps_payload.append(
            {
                "lap_number": int(ln),
                "time_s": df["time_s"].round(4).tolist(),
                "lat_deg": df["lat_deg"].round(8).tolist(),
                "lon_deg": df["lon_deg"].round(8).tolist(),
                "alt_m": df["alt_m"].round(3).tolist(),
                "velocity_kmh": df["velocity_kmh"].round(4).tolist(),
                "satellites": df["satellites"].round(1).tolist(),
                "rpm": df["rpm"].round(1).tolist(),
                "tps_pct": df["tps_pct"].round(2).tolist(),
                "brake_bar": df["brake_bar"].round(3).tolist(),
                "lat_g": df["lat_g"].round(4).tolist(),
                "steer_deg": df["steer_deg"].round(2).tolist(),
                "dist_m": df["dist_m"].round(2).tolist(),
                "fuel_pct": (
                    [None if v != v else round(float(v), 2) for v in df["fuel_pct"].tolist()]
                    if has_fuel
                    else None
                ),
            }
        )

    req_obj = {
        "session_id": "ts_sonoma_parity_test",
        "session_label": sess.session_label,
        "detected_platform": sess.detected_platform,
        "file_count": sess.file_count,
        "channel_mappings": [m.model_dump() for m in sess.channel_mappings],
        "laps": laps_payload,
        "params": {
            "session_id": "ts_sonoma_parity_test",
            "use_last_upload": True,
            "chassis_id": "bmw_e36_e46_m3",
            "target_class": "ST3",
            "scale_weight_lbs": 3095.0,
            "mod_factor": -0.4,
            "tire_compound": "r_comp_200tw",
        },
    }
    gz_bytes = gzip.compress(json.dumps(req_obj, separators=(",", ":")).encode("utf-8"))
    assert len(gz_bytes) < 1_200_000  # Compact gzipped wire payload (<1.2 MB vs 18.5 MB raw 34-lap race)

    client = TestClient(app)
    r_free = client.post(
        "/api/analyze/channels",
        content=gz_bytes,
        headers={"Content-Type": "application/json", "Content-Encoding": "gzip"},
    )
    assert r_free.status_code == 200, r_free.text
    free_json = r_free.json()

    # Exact WHP parity within rounding (<= 0.05 WHP)
    assert abs(free_json["compliance"]["peak_whp"] - direct.compliance.peak_whp) <= 0.05
    assert abs(free_json["compliance"]["nasa_6pt_whp"] - direct.compliance.nasa_6pt_whp) <= 0.05

    # Free tier strips Torque & 6-Gate Anti-Cheat
    assert free_json["compliance"]["peak_wtq_lbft"] is None
    assert free_json["dyno_bins"][0]["wtq_lbft"] is None
    assert free_json["anticheat_gates"] == []

    # Re-solving cached session_id as Paid Consumer unlocks Torque while keeping 6-Gate stripped
    r_cons = client.post(
        "/api/analyze/preset",
        json={
            "session_id": "ts_sonoma_parity_test",
            "use_last_upload": True,
            "chassis_id": "bmw_e36_e46_m3",
            "target_class": "ST3",
            "scale_weight_lbs": 3095.0,
            "mod_factor": -0.4,
            "tire_compound": "r_comp_200tw",
        },
        headers={"X-TrackDyno-Preview-Tier": "consumer"},
    )
    assert r_cons.status_code == 200
    cons_json = r_cons.json()
    assert cons_json["compliance"]["peak_wtq_lbft"] is not None
    assert cons_json["compliance"]["peak_wtq_lbft"] > 200.0
    assert cons_json["anticheat_gates"] == []


def test_three_tier_paywall_redaction_and_offline_lease():
    """Verify Free vs Consumer vs Business boundaries across tamper presets, AI proxy, PDF, and Offline Lease."""
    client = TestClient(app)

    # 1. Free & Consumer blocked from tamper_gate01 preset and Business Offline Lease
    for tier_hdr in ({}, {"X-TrackDyno-Preview-Tier": "consumer"}):
        r_tamp = client.post(
            "/api/analyze/preset",
            json={"preset_id": "tamper_gate01"},
            headers=tier_hdr,
        )
        assert r_tamp.status_code == 403

        r_lease = client.post("/api/business/offline-lease", headers=tier_hdr)
        assert r_lease.status_code == 403

    # 2. Free blocked from AI proxy; Consumer allowed on 'summary' but blocked on 'dispute'
    r_ai_free = client.post(
        "/api/ai/text",
        json={"prompt": "hi", "system_instruction": "sys", "topic": "summary"},
    )
    assert r_ai_free.status_code == 403

    r_ai_cons_ok = client.post(
        "/api/ai/text",
        json={"prompt": "hi", "system_instruction": "sys", "topic": "summary"},
        headers={"X-TrackDyno-Preview-Tier": "consumer"},
    )
    assert r_ai_cons_ok.status_code == 200

    r_ai_cons_dispute = client.post(
        "/api/ai/text",
        json={"prompt": "hi", "system_instruction": "sys", "topic": "dispute"},
        headers={"X-TrackDyno-Preview-Tier": "consumer"},
    )
    assert r_ai_cons_dispute.status_code == 403

    # 3. Business unlocks 6-Gate Anti-Cheat, Tamper Presets, Steward Code Redemption, and 72h Offline Lease
    r_redeem = client.post(
        "/api/billing/redeem-code",
        json={"code": "NASA-OFFICIAL-2026"},
        headers={"X-TrackDyno-Sandbox-Uid": "pytest_steward_01"},
    )
    assert r_redeem.status_code == 200
    assert r_redeem.json()["tier"] == "business"

    r_tamp_biz = client.post(
        "/api/analyze/preset",
        json={"preset_id": "tamper_gate01"},
        headers={"X-TrackDyno-Sandbox-Uid": "pytest_steward_01"},
    )
    assert r_tamp_biz.status_code == 200
    assert len(r_tamp_biz.json()["anticheat_gates"]) == 6
    assert r_tamp_biz.json()["compliance"]["tamper_flagged"] is True

    r_lease_biz = client.post(
        "/api/business/offline-lease",
        headers={"X-TrackDyno-Sandbox-Uid": "pytest_steward_01"},
    )
    assert r_lease_biz.status_code == 200
    lease_json = r_lease_biz.json()
    assert lease_json["tier"] == "business"
    assert len(lease_json["solver_bundle_mjs"]) > 50_000
    assert "|" in lease_json["lease_token"]




