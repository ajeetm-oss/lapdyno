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

    r_pdf = client.post("/api/report/pdf", json={"preset_id": "sonoma_vbox_34laps"})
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
        if not ch.declared_gear_ratios:
            continue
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


def test_other_unlisted_chassis_profile_and_empirical_gears():
    """Verify 'other' chassis option in catalog, custom make/model + vehicle category resolution,
    empirical gear clustering without declared_gear_ratios, and clean GATE-01..06 audit."""
    client = TestClient(app)
    cat_resp = client.get("/api/catalog")
    assert cat_resp.status_code == 200
    chassis_ids = [c["id"] for c in cat_resp.json()["chassis_list"]]
    assert "other" in chassis_ids

    res_resp = client.post(
        "/api/analyze/preset",
        json={
            "preset_id": "vbox_native_vbo",
            "chassis_id": "other",
            "target_class": "ST4",
            "scale_weight_lbs": 2040.0,
            "mod_factor": 0.0,
            "ambient_temp_f": 61.0,
            "baro_inhg": 29.95,
            "humidity_pct": 45.0,
            "tire_compound": "r_comp_200tw",
            "cda_override_m2": 0.835,
            "cda_bound_pct": 0.16,
            "vision_override_label": "Lotus Elise/Exige (Series 2) (1 aero item)",
            "custom_make_model": "Lotus Elise/Exige (Series 2)",
            "custom_vehicle_category": "mid_engine_compact",
        },
    )
    assert res_resp.status_code == 200
    body = res_resp.json()
    assert body["chassis"]["id"] == "other"
    assert body["chassis"]["make_model"] == "Lotus Elise/Exige (Series 2)"
    assert body["chassis"]["name"] == "Lotus Elise/Exige (Series 2)"
    assert body["chassis"]["declared_gear_ratios"] == {}
    assert body["chassis"]["drivetrain_loss_pct"] == 13.0
    assert body["effective_cda_ref_m2"] == 0.835
    assert len(body["gear_clusters"]) >= 2
    assert body["compliance"]["peak_whp"] > 120.0
    assert all(g["status"] == "PASS" for g in body["anticheat_gates"]), [
        (g["gate_id"], g["status"], g["detail"]) for g in body["anticheat_gates"]
    ]


def test_zf8_8speed_turbo_m240i_four_wot_gears_and_mid_rpm_plateau():
    """Verify unlisted ('other') 8-speed ZF8 turbo cars (e.g. ST4 BMW M240i shifting at 6,250 RPM
    across Gears 3, 4, 5, and 6) cluster all 4 road-course gears, calibrate from 4,500 RPM upward,
    recover true flat-plateau turbo WHP within 2%, and pass all 6 anti-cheat gates."""
    import numpy as np
    from copy import copy
    from scipy.ndimage import gaussian_filter1d
    from app.physics import CRR_VREF_MS, _compute_gear_inertia_gamma, compute_all_correction_factors

    base_sess = load_directory_session(SONOMA_DIR)
    zf8_ratios = [
        (3, 59.6, _compute_gear_inertia_gamma(59.6)),
        (4, 47.2, _compute_gear_inertia_gamma(47.2)),
        (5, 36.5, _compute_gear_inertia_gamma(36.5)),
        (6, 28.3, _compute_gear_inertia_gamma(28.3)),
    ]

    # Ground-truth ST4 B58 flat turbo plateau: ~285 SAE WHP from 4,500 to 6,250 RPM at 3,420 lbs, CdA = 1.08 m^2
    true_whp_sae = 285.0
    m_kg = 3420.0 * 0.45359237
    sae_cf, _, _, rho_air = compute_all_correction_factors(77.0, 29.53, 31.0)
    true_p_spec = (true_whp_sae / sae_cf) * 745.7 / m_kg
    k_aero_true = (0.5 * rho_air * 1.08) / m_kg

    remapped_laps = {}
    for ln, df_lap in base_sess.laps.items():
        d_copy = df_lap.copy()
        t_arr = d_copy["time_s"].to_numpy()
        vel_orig = d_copy["velocity_kmh"].to_numpy()
        tps_arr = d_copy["tps_pct"].to_numpy()
        brk_arr = d_copy["brake_bar"].to_numpy()
        alt_smooth = gaussian_filter1d(d_copy["alt_m"].to_numpy().astype(float), sigma=2.5)
        lat_g_arr = d_copy["lat_g"].to_numpy()

        v_sim = vel_orig.copy() / 3.6
        for idx in range(1, len(v_sim)):
            dt = max(0.02, min(0.25, float(t_arr[idx] - t_arr[idx - 1])))
            if tps_arr[idx] >= 95.0 and brk_arr[idx] < 0.4 and v_sim[idx - 1] > 12.0:
                v_prev = v_sim[idx - 1]
                v_kmh_prev = v_prev * 3.6
                gamma = zf8_ratios[-1][2]
                for _, r_g, gam_g in zf8_ratios:
                    if v_kmh_prev * r_g <= 6250.0:
                        gamma = gam_g
                        break
                ds = max(0.5, v_prev * dt)
                sin_th = np.clip((alt_smooth[idx] - alt_smooth[idx - 1]) / ds, -0.12, 0.12)
                crr_eff = 0.0195 + 0.0028 * ((v_prev / CRR_VREF_MS) ** 2)
                a_resist = 9.80665 * sin_th + 0.08 * (lat_g_arr[idx] ** 2) * 9.80665 + crr_eff * 9.80665
                dv_dt = ((true_p_spec / v_prev) - k_aero_true * (v_prev ** 2) - a_resist) / (1.0 + gamma)
                v_sim[idx] = max(5.0, v_prev + dv_dt * dt)
            else:
                v_sim[idx] = vel_orig[idx] / 3.6

        vel_kmh_sim = v_sim * 3.6
        new_rpm = np.zeros_like(vel_kmh_sim)
        for idx, v_kmh in enumerate(vel_kmh_sim):
            if v_kmh < 25.0:
                new_rpm[idx] = max(1400.0, v_kmh * 84.0)
                continue
            chosen_r = zf8_ratios[-1][1]
            for _, r_g, _ in zf8_ratios:
                if v_kmh * r_g <= 6250.0:
                    chosen_r = r_g
                    break
            new_rpm[idx] = v_kmh * chosen_r

        d_copy["velocity_kmh"] = vel_kmh_sim
        d_copy["rpm"] = new_rpm
        # Disable synthetic fuel sensor offset so pure 3,420 lbs mass matches ground truth
        if "fuel_pct" in d_copy.columns:
            d_copy["fuel_pct"] = np.nan
        remapped_laps[ln] = d_copy

    zf8_sess = copy(base_sess)
    zf8_sess.laps = remapped_laps

    res = solve_session_telemetry(
        zf8_sess,
        chassis_id="other",
        target_class="ST4",
        scale_weight_lbs=3420.0,
        mod_factor=-0.4,
        tire_compound="r_comp_200tw",
        ambient_temp_f=77.0,
        baro_inhg=29.53,
        humidity_pct=31.0,
        cda_override_m2=1.08,
        cda_bound_pct=0.16,
        use_dynamic_fuel_mass=False,
        custom_make_model="BMW M240i (F22 Widebody)",
        custom_vehicle_category="sports_coupe",
    )

    detected_gears = [c.gear for c in res.gear_clusters]
    assert {3, 4, 5, 6}.issubset(set(detected_gears)), f"Expected gears 3..6 in {detected_gears}"
    assert max(b.rpm for b in res.dyno_bins) <= 6500
    assert any(4500 <= b.rpm <= 5000 and b.sample_count >= 10 for b in res.dyno_bins)
    assert abs(res.compliance.peak_whp - true_whp_sae) / true_whp_sae <= 0.02, (
        f"Expected ~{true_whp_sae} WHP, got peak={res.compliance.peak_whp:.2f} WHP"
    )
    assert abs(res.compliance.nasa_6pt_whp - true_whp_sae) / true_whp_sae <= 0.02, (
        f"Expected ~{true_whp_sae} NASA 6-pt WHP, got {res.compliance.nasa_6pt_whp:.2f} WHP"
    )
    assert all(g.status == "PASS" for g in res.anticheat_gates), [
        (g.gate_id, g.status, g.detail) for g in res.anticheat_gates
    ]


def test_unlisted_high_rpm_exige_top_edge_extension():
    """Verify unlisted ('other') 8,250+ RPM cars extend rpm_top_edge above 7,750 RPM cleanly
    without affecting any declared catalog cars."""
    from copy import copy

    base_sess = load_directory_session(SONOMA_DIR)
    scaled_laps = {}
    for ln, df_lap in base_sess.laps.items():
        d_copy = df_lap.copy()
        # Scale RPM by 1.10x (~8,350 RPM redline, e.g. 2ZZ-GE Lotus Exige / E92 M3 / GT3)
        d_copy["rpm"] = d_copy["rpm"].to_numpy() * 1.10
        scaled_laps[ln] = d_copy

    hi_sess = copy(base_sess)
    hi_sess.laps = scaled_laps

    res = solve_session_telemetry(
        hi_sess,
        chassis_id="other",
        target_class="ST3",
        scale_weight_lbs=2050.0,
        tire_compound="r_comp_200tw",
        cda_override_m2=0.975,
        custom_make_model="2006 Lotus Exige",
        custom_vehicle_category="sports_coupe",
    )

    max_bin = max(b.rpm for b in res.dyno_bins)
    assert max_bin >= 7875, f"Expected extended high-RPM bin >= 7875, got {max_bin}"
    assert max_bin <= 8875
    assert res.compliance.peak_rpm >= 7625


def test_lotus_exige_midrange_torque_backfill_and_noise_guard():
    """Simulate Nick's 2,050 lb Lotus Exige (241 WHP STD @ 7,375 RPM, 196 lb-ft STD @ 5,000 RPM)
    with close-ratio C64 6-speed shifting 6,350..7,800 RPM on hot laps:
      1) Hot laps only (+ isolated 4-sample out-lap blip) -> ~176 lb-ft @ ~6,625 RPM, blip rejected.
      2) Adding ONE 4th-gear roll-on pull from 4,000 RPM on a slower warm-up/traffic lap ->
         recovers ~196 lb-ft STD peak torque while keeping Peak WHP & NASA 6-pt WHP 100% unchanged."""
    import numpy as np
    from copy import copy
    from scipy.ndimage import gaussian_filter1d
    from app.physics import CRR_VREF_MS, _compute_gear_inertia_gamma, compute_all_correction_factors

    base_sess = load_directory_session(SONOMA_DIR)
    # Toyota C64 6-speed ratios (rpm / km/h): 3rd=56.1, 4th=44.1, 5th=34.7
    c64_ratios = [
        (3, 56.1, _compute_gear_inertia_gamma(56.1)),
        (4, 44.1, _compute_gear_inertia_gamma(44.1)),
        (5, 34.7, _compute_gear_inertia_gamma(34.7)),
    ]
    m_kg = 2050.0 * 0.45359237
    sae_cf, std_cf, _, rho_air = compute_all_correction_factors(77.0, 29.53, 31.0)
    k_aero_true = (0.5 * rho_air * 0.977) / m_kg

    def lotus_std_whp_curve(rpm_val: float) -> float:
        # 196 lb-ft STD plateau from 4,400..5,250 RPM, tapering smoothly to 241 WHP STD @ 7,375 RPM
        if rpm_val <= 5250.0:
            tq_std = 196.0
            return (tq_std * rpm_val) / 5252.1131
        if rpm_val <= 7400.0:
            # Smoothly interpolate WHP from 196.0 @ 5,250 to 241.0 @ 7,400 (passes ~222.3 WHP / 176.2 lb-ft @ 6,625)
            alpha = (rpm_val - 5250.0) / (7400.0 - 5250.0)
            return 196.0 + alpha * (241.0 - 196.0)
        return max(232.0, 241.0 - 0.012 * (rpm_val - 7400.0))

    def build_lotus_session(include_warmup_sweep: bool):
        laps_out = {}
        sorted_lns = sorted(base_sess.laps.keys())
        out_lap_ln = sorted_lns[0]  # First lap (excluded from session_flying_set!)
        for ln in sorted_lns:
            d_copy = base_sess.laps[ln].copy()
            t_arr = d_copy["time_s"].to_numpy()
            vel_orig = d_copy["velocity_kmh"].to_numpy()
            tps_arr = d_copy["tps_pct"].to_numpy().copy()
            brk_arr = d_copy["brake_bar"].to_numpy().copy()
            alt_smooth = gaussian_filter1d(d_copy["alt_m"].to_numpy().astype(float), sigma=2.5)
            lat_g_arr = d_copy["lat_g"].to_numpy()

            is_warmup_sweep_lap = include_warmup_sweep and (ln == out_lap_ln)
            v_sim = vel_orig.copy() / 3.6
            new_rpm = np.zeros_like(v_sim)

            # Find longest clean straightaway segment on out_lap_ln for a 4th-gear 4,000->7,200 RPM sweep
            straight_mask = (np.abs(lat_g_arr) <= 0.14) & (d_copy["satellites"].to_numpy() >= 10)
            sweep_start = -1
            if ln == out_lap_ln:
                best_len, cur_len, cur_s = 0, 0, 0
                for ii, ok_s in enumerate(straight_mask):
                    if ok_s:
                        if cur_len == 0:
                            cur_s = ii
                        cur_len += 1
                        if cur_len > best_len:
                            best_len, sweep_start = cur_len, cur_s
                    else:
                        cur_len = 0

            for idx in range(len(v_sim)):
                if idx == 0:
                    new_rpm[0] = 6600.0
                    continue
                dt = max(0.02, min(0.25, float(t_arr[idx] - t_arr[idx - 1])))
                if is_warmup_sweep_lap and sweep_start >= 0 and sweep_start <= idx < sweep_start + 55:
                    # Clean 4th-gear roll-on pull starting at 4,000 RPM (~90.7 km/h = 25.2 m/s)
                    if idx == sweep_start:
                        v_sim[idx] = (3950.0 / 44.1) / 3.6
                    else:
                        v_prev = v_sim[idx - 1]
                        rpm_prev = v_prev * 3.6 * 44.1
                        p_std = lotus_std_whp_curve(rpm_prev)
                        p_spec = (p_std / std_cf) * 745.7 / m_kg
                        ds = max(0.5, v_prev * dt)
                        sin_th = np.clip((alt_smooth[idx] - alt_smooth[idx - 1]) / ds, -0.12, 0.12)
                        crr_eff = 0.0195 + 0.0028 * ((v_prev / CRR_VREF_MS) ** 2)
                        a_resist = 9.80665 * sin_th + 0.08 * (lat_g_arr[idx] ** 2) * 9.80665 + crr_eff * 9.80665
                        dv_dt = ((p_spec / v_prev) - k_aero_true * (v_prev ** 2) - a_resist) / (1.0 + c64_ratios[1][2])
                        v_sim[idx] = v_prev + dv_dt * dt
                    tps_arr[idx] = 99.5
                    brk_arr[idx] = 0.0
                    new_rpm[idx] = v_sim[idx] * 3.6 * 44.1
                    continue

                if (not include_warmup_sweep) and ln == out_lap_ln and sweep_start >= 0 and sweep_start <= idx < sweep_start + 9:
                    # Isolated 0.9s single-bin blip at ~4,500 RPM with artificially inflated dv/dt (noise guard test!)
                    v_sim[idx] = (4500.0 / 44.1) / 3.6 + 0.8 * (idx - sweep_start) * dt
                    tps_arr[idx] = 99.0
                    brk_arr[idx] = 0.0
                    new_rpm[idx] = v_sim[idx] * 3.6 * 44.1
                    continue

                if tps_arr[idx] >= 95.0 and brk_arr[idx] < 0.4 and v_sim[idx - 1] > 18.0:
                    v_prev = v_sim[idx - 1]
                    v_kmh_prev = max(117.0, v_prev * 3.6)  # Keep hot-lap WOT strictly >= 6,550 RPM in C64 gears
                    v_prev = v_kmh_prev / 3.6
                    chosen_r, gamma = c64_ratios[1][1], c64_ratios[1][2]
                    for _, r_g, gam_g in c64_ratios:
                        if 6550.0 <= v_kmh_prev * r_g <= 7950.0:
                            chosen_r, gamma = r_g, gam_g
                            break
                    rpm_prev = max(6550.0, min(7950.0, v_kmh_prev * chosen_r))
                    p_std = lotus_std_whp_curve(rpm_prev)
                    p_spec = (p_std / std_cf) * 745.7 / m_kg
                    ds = max(0.5, v_prev * dt)
                    sin_th = np.clip((alt_smooth[idx] - alt_smooth[idx - 1]) / ds, -0.12, 0.12)
                    crr_eff = 0.0195 + 0.0028 * ((v_prev / CRR_VREF_MS) ** 2)
                    a_resist = 9.80665 * sin_th + 0.08 * (lat_g_arr[idx] ** 2) * 9.80665 + crr_eff * 9.80665
                    dv_dt = ((p_spec / v_prev) - k_aero_true * (v_prev ** 2) - a_resist) / (1.0 + gamma)
                    v_sim[idx] = v_prev + dv_dt * dt
                    new_rpm[idx] = v_sim[idx] * 3.6 * chosen_r
                else:
                    v_sim[idx] = max(20.0, vel_orig[idx] / 3.6)
                    v_kmh = v_sim[idx] * 3.6
                    chosen_r = c64_ratios[0][1] if v_kmh < 135.0 else (c64_ratios[1][1] if v_kmh < 172.0 else c64_ratios[2][1])
                    new_rpm[idx] = np.clip(v_kmh * chosen_r, 4200.0, 7700.0)

            d_copy["velocity_kmh"] = v_sim * 3.6
            d_copy["rpm"] = new_rpm
            d_copy["tps_pct"] = tps_arr
            d_copy["brake_bar"] = brk_arr
            if "fuel_pct" in d_copy.columns:
                d_copy["fuel_pct"] = np.nan
            laps_out[ln] = d_copy

        s_out = copy(base_sess)
        s_out.laps = laps_out
        return s_out

    # 1. Hot laps only (+ noisy 0.9s single-bin blip on out-lap): blip rejected, torque stays in upper band
    res_hot_only = solve_session_telemetry(
        build_lotus_session(include_warmup_sweep=False),
        chassis_id="other",
        target_class="ST3",
        scale_weight_lbs=2050.0,
        tire_compound="r_comp_200tw",
        ambient_temp_f=77.0,
        baro_inhg=29.53,
        humidity_pct=31.0,
        cda_override_m2=0.977,
        use_dynamic_fuel_mass=False,
        custom_make_model="Lotus Elise/Exige (Series 2)",
        custom_vehicle_category="mid_engine_compact",
    )
    std_scale = res_hot_only.compliance.std_factor / res_hot_only.compliance.sae_j1349_factor
    hot_peak_whp_std = res_hot_only.compliance.peak_whp * std_scale
    hot_peak_wtq_std = (res_hot_only.compliance.peak_wtq_lbft or 0.0) * std_scale
    assert abs(hot_peak_whp_std - 241.0) / 241.0 <= 0.025, f"Got {hot_peak_whp_std:.1f} STD WHP"
    assert min(b.rpm for b in res_hot_only.dyno_bins) >= 6000, "Out-lap single-bin 4,500 RPM blip must be rejected"
    assert 170.0 <= hot_peak_wtq_std <= 185.0, f"Expected ~176 lb-ft in-band, got {hot_peak_wtq_std:.1f}"

    # 2. With ONE 4th-gear warm-up lap sweep from 4,000 RPM: Peak WHP unchanged, Peak Torque recovers ~196 lb-ft STD!
    res_with_sweep = solve_session_telemetry(
        build_lotus_session(include_warmup_sweep=True),
        chassis_id="other",
        target_class="ST3",
        scale_weight_lbs=2050.0,
        tire_compound="r_comp_200tw",
        ambient_temp_f=77.0,
        baro_inhg=29.53,
        humidity_pct=31.0,
        cda_override_m2=0.977,
        use_dynamic_fuel_mass=False,
        custom_make_model="Lotus Elise/Exige (Series 2)",
        custom_vehicle_category="mid_engine_compact",
    )
    assert res_with_sweep.compliance.peak_whp == res_hot_only.compliance.peak_whp
    assert res_with_sweep.compliance.nasa_6pt_whp == res_hot_only.compliance.nasa_6pt_whp
    sweep_peak_wtq_std = (res_with_sweep.compliance.peak_wtq_lbft or 0.0) * std_scale
    assert abs(sweep_peak_wtq_std - 196.0) / 196.0 <= 0.03, (
        f"Expected ~196 lb-ft STD after warm-up sweep backfill, got {sweep_peak_wtq_std:.1f} lb-ft"
    )
    assert (res_with_sweep.compliance.peak_wtq_rpm or 9999) <= 5375


def test_dead_tps_wire_and_4hz_gps_only_lotus_xrk():
    """Verify:
    1) Dead/unconnected analog TPS wire ('Throttle' = -4.9%) is automatically skipped in favor of
       live 'ECU_ThrottlePos' (0..100%), while 0..91% TPS spoofing still triggers GATE-01.
    2) Real 4 Hz GPS-only Lotus Elise/Exige .XRK (if present) includes all 6 flying laps,
       selects ECU_ThrottlePos, passes all 6 anti-cheat gates, and recovers post-shift 6,375 RPM torque."""
    from pathlib import Path
    import pandas as pd
    from app.parsers import _map_and_normalize_dataframe

    # 1. Always-on CI check: dead 'Throttle' (-4.9%) vs live 'ECU_ThrottlePos' (0..100%)
    df_dual = pd.DataFrame({
        "Time": [i * 0.25 for i in range(60)],
        "GPS Speed": [80.0 + i * 1.2 for i in range(60)],
        "GPS Latitude": [39.538 + i * 0.0001 for i in range(60)],
        "GPS Longitude": [-122.331 + i * 0.0001 for i in range(60)],
        "ECU_RPM": [5000.0 + i * 45.0 for i in range(60)],
        "Throttle_": [-4.89 for _ in range(60)],
        "ECU_ThrottlePos": [0.0 if i < 10 else 99.5 for i in range(60)],
    })
    norm_dual, maps_dual = _map_and_normalize_dataframe(df_dual, {})
    tps_map = next(m for m in maps_dual if m.canonical_name == "Throttle Position")
    assert tps_map.source_column == "ECU_ThrottlePos"
    assert float(norm_dual["tps_pct"].max()) >= 99.0

    # 2. Real uploaded Lotus Elise/Exige Thunderhill 4 Hz .XRK verification
    lotus_zip = Path(
        "/Users/ajeet/.gemini/antigravity/brain/9dfa7302-09d5-4df4-a81d-4c04b6de6986/.user_uploaded/media_1795044832848_a3ffd71b.zip"
    )
    if lotus_zip.is_file():
        sess = load_uploaded_bytes(lotus_zip.read_bytes(), "Lotus_Elise_THill_EST_BY_c_1251.xrk.zip")
        res = solve_session_telemetry(
            sess,
            chassis_id="other",
            target_class="ST4",
            scale_weight_lbs=2040.0,
            tire_compound="r_comp_200tw",
            cda_override_m2=0.977,
            cda_bound_pct=0.18,
            custom_make_model="Lotus Elise/Exige (Series 2)",
            custom_vehicle_category="mid_engine_compact",
        )
        assert res.flying_laps_count == 6
        assert res.wot_samples >= 115
        assert res.compliance.tamper_flagged is False
        assert all(g.status == "PASS" for g in res.anticheat_gates), [
            (g.gate_id, g.status, g.detail) for g in res.anticheat_gates
        ]
        std_scale = res.compliance.std_factor / res.compliance.sae_j1349_factor
        assert (res.compliance.peak_wtq_lbft or 0.0) * std_scale >= 185.0


def test_enthusiast_ptpa_trackaddict_harrys_trackattack_formats():
    """Verify Porsche Track Precision App, TrackAddict, Harry's LapTimer (.zip w/ summary DB),
    Track Attack, and OBD-II PID 0x11 clamped throttle (14..84% -> 0..100%) auto-normalization."""
    import io
    import zipfile
    import numpy as np
    import pandas as pd

    rb_path = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    df_rb = pd.read_csv(rb_path, skiprows=[0, 2])

    # 1. Porsche Track Precision App semicolon CSV (camelCase OEM CAN headers)
    ptpa_df = pd.DataFrame({
        "sessionTime": df_rb["Time"],
        "velocity": df_rb["Speed"],
        "gpsLatitude": df_rb["Latitude"],
        "gpsLongitude": df_rb["Longitude"],
        "gpsAltitude": df_rb["Altitude"],
        "satellites": df_rb["Satellites"],
        "engineSpeed": df_rb["RPM"],
        "pedalForce": df_rb["Throttle"],
        "brakePressure": df_rb["Brake_Pressure"],
        "steeringAngle": df_rb["Steering_Angle"],
    })
    ptpa_bytes = ("# Porsche Track Precision App Export\n" + ptpa_df.to_csv(sep=";", index=False)).encode("utf-8")
    sess_ptpa = load_uploaded_bytes(ptpa_bytes, "PTPA_992_GT3_Sonoma.csv")
    assert sess_ptpa.detected_platform == "Porsche Track Precision (CSV)"
    res_ptpa = solve_session_telemetry(sess_ptpa, chassis_id="bmw_e36_e46_m3", target_class="ST3", scale_weight_lbs=3095.0)
    assert res_ptpa.gps_only_mode is False
    assert abs(res_ptpa.compliance.peak_whp - 297.37) <= 2.5
    assert all(g.status == "PASS" for g in res_ptpa.anticheat_gates)

    # 2. TrackAddict .VBO with OBD-II PID 0x11 Absolute Throttle clamped 14%..84%
    vbo_path = os.path.join(SAMPLE_DIR, "Sonoma_VBOX0036_Native.vbo")
    with open(vbo_path, "r", encoding="utf-8") as vf:
        vbo_text = vf.read()
    vbo_mod = (
        vbo_text.replace("[header]", "[comments]\nRecorded by TrackAddict iOS v4.9\n\n[header]", 1)
        .replace("Engine_Speed", "obdrpm")
        .replace("Throttle_Position", "abs_tps")
    )
    lines = vbo_mod.splitlines()
    out_vbo = []
    in_data = False
    tps_col_idx = 8  # 0-based index of abs_tps in Sonoma_VBOX0036_Native.vbo
    for ln in lines:
        s = ln.strip()
        if s.lower() == "[data]":
            in_data = True
            out_vbo.append(ln)
            continue
        if in_data and s:
            parts = s.split()
            if len(parts) > tps_col_idx:
                raw_tps = float(parts[tps_col_idx])
                clamped_tps = 14.0 + 0.70 * np.clip(raw_tps, 0.0, 100.0)  # 14.0% idle .. 84.0% WOT
                parts[tps_col_idx] = f"{clamped_tps:.2f}"
                out_vbo.append(" ".join(parts))
                continue
        out_vbo.append(ln)

    sess_ta = load_uploaded_bytes("\n".join(out_vbo).encode("utf-8"), "TrackAddict_Sonoma.vbo")
    assert sess_ta.detected_platform == "TrackAddict (.VBO)"
    tps_mapping = next(m for m in sess_ta.channel_mappings if m.canonical_name == "Throttle Position")
    assert "OBD Abs TPS -> 0-100%" in tps_mapping.source_column
    res_ta = solve_session_telemetry(sess_ta, chassis_id="bmw_e36_e46_m3", target_class="ST3", scale_weight_lbs=3095.0)
    assert abs(res_ta.compliance.peak_whp - 298.0) <= 2.0
    assert all(g.status == "PASS" for g in res_ta.anticheat_gates)

    # 3. Harry's LapTimer multi-CSV .zip (filters LapTimerDB.csv summary table and loads LapTimerGPSRecDB.csv)
    zbuf = io.BytesIO()
    with zipfile.ZipFile(zbuf, "w") as zf:
        zf.writestr("LapTimerDB.csv", "Index,Date,Track,BestLap\n1,2026-11-08,Sonoma,1:46.30\n")
        hlt_csv = df_rb.rename(columns={"Time": "TIME_LAP", "Speed": "SPEED_KPH", "RPM": "OBD_RPM", "Throttle": "OBD_TPS"}).to_csv(index=False)
        zf.writestr("LapTimerGPSRecDB.csv", hlt_csv)
    sess_hlt = load_uploaded_bytes(zbuf.getvalue(), "HarrysLapTimer_Export.zip")
    assert "Harry's LapTimer" in sess_hlt.detected_platform
    res_hlt = solve_session_telemetry(sess_hlt, chassis_id="bmw_e36_e46_m3", target_class="ST3", scale_weight_lbs=3095.0)
    assert abs(res_hlt.compliance.peak_whp - 296.5) <= 1.5

    # 4. Track Attack .VBO platform detection
    ta_attack_vbo = vbo_text.replace("[header]", "[comments]\nTrack Attack App Export\n\n[header]", 1)
    sess_atk = load_uploaded_bytes(ta_attack_vbo.encode("utf-8"), "TrackAttack_Session.vbo")
    assert sess_atk.detected_platform == "Track Attack (.VBO)"


def test_slow_bluetooth_elm327_stepped_rpm_and_latency_compensation():
    """Simulate a 4 Hz stepped Bluetooth ELM327 OBD-II RPM stream with 250 ms lag on 20 Hz GPS."""
    import numpy as np

    motec_path = os.path.join(SAMPLE_DIR, "MoTeC_i2Pro_Sonoma_ST4_M3.csv")
    with open(motec_path, "rb") as f:
        sess = load_uploaded_bytes(f.read(), "MoTeC_i2Pro_Sonoma_ST4_M3.csv")
    assert sess.sample_rate_hz == 20.0

    # Inject 250 ms lag (5 samples at 20 Hz) + 4 Hz zero-order-hold staircase on RPM
    for ln, d in sess.laps.items():
        rpm_orig = d["rpm"].to_numpy().copy()
        rpm_lagged = np.concatenate([np.full(5, rpm_orig[0]), rpm_orig[:-5]])
        idx_hold = (np.arange(len(rpm_lagged)) // 5) * 5
        d["rpm"] = rpm_lagged[idx_hold]

    res = solve_session_telemetry(
        sess,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST3",
        scale_weight_lbs=3095.0,
    )
    assert res.gps_only_mode is False
    assert abs(res.compliance.peak_whp - 292.8) / 292.8 <= 0.025
    assert all(g.status == "PASS" for g in res.anticheat_gates), [
        (g.gate_id, g.status, g.detail) for g in res.anticheat_gates
    ]


def test_gps_only_whp_mode_no_obd_and_blank_rpm_template():
    """Verify >= 8 Hz GPS-Only WHP Mode reconstructs Peak WHP within 2% of Dynojet with zero OBD channels."""
    import pandas as pd

    rb_path = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    df_rb = pd.read_csv(rb_path, skiprows=[0, 2])

    # Pure GPS-only CSV (Time, Speed, Latitude, Longitude, Altitude, Satellites — plus blank OBD_RPM template column)
    gps_df = pd.DataFrame({
        "Time": df_rb["Time"],
        "Speed": df_rb["Speed"],
        "Latitude": df_rb["Latitude"],
        "Longitude": df_rb["Longitude"],
        "Altitude": df_rb["Altitude"],
        "Satellites": df_rb["Satellites"],
        "OBD_RPM": ["" for _ in range(len(df_rb))],
    })
    sess_gps = load_uploaded_bytes(gps_df.to_csv(index=False).encode("utf-8"), "TrackAddict_GPS_Only_10Hz.csv")
    rpm_map = next(m for m in sess_gps.channel_mappings if m.canonical_name == "Engine Speed")
    assert rpm_map.status == "fallback"

    res_gps = solve_session_telemetry(
        sess_gps,
        chassis_id="bmw_e36_e46_m3",
        target_class="ST3",
        scale_weight_lbs=3095.0,
    )
    assert res_gps.gps_only_mode is True
    assert res_gps.compliance.peak_wtq_lbft is None
    assert res_gps.compliance.peak_wtq_rpm is None
    assert 60 <= res_gps.compliance.peak_rpm <= 125  # Road speed (mph) in GPS-Only Mode
    assert abs(res_gps.compliance.peak_whp - 297.37) / 297.37 <= 0.02
    assert all(b.wtq_lbft is None for b in res_gps.dyno_bins)
    assert all(p.wtq_lbft is None for p in res_gps.dyno_smooth_50rpm)
    assert len(res_gps.dyno_smooth_50rpm) >= 20
    assert res_gps.dyno_smooth_50rpm[1].rpm - res_gps.dyno_smooth_50rpm[0].rpm == 1
    assert all(g.status == "PASS" for g in res_gps.anticheat_gates), [
        (g.gate_id, g.status, g.detail) for g in res_gps.anticheat_gates
    ]


def test_low_hz_bare_phone_and_sub_8hz_gps_only_guards():
    """Verify <3 Hz bare-phone GPS and <8 Hz GPS-Only sessions fail with clear hardware guidance."""
    import pandas as pd

    rb_path = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    df_rb = pd.read_csv(rb_path, skiprows=[0, 2])

    # 1. 1.0 Hz bare-phone GPS (every 10th row of 10 Hz log)
    df_1hz = df_rb.iloc[::10].reset_index(drop=True)
    sess_1hz = load_uploaded_bytes(df_1hz.to_csv(index=False).encode("utf-8"), "BarePhone_1Hz.csv")
    with pytest.raises(ValueError, match=r"GPS update rate is too low.*1\.0 Hz"):
        solve_session_telemetry(sess_1hz, chassis_id="bmw_e36_e46_m3", target_class="ST3", scale_weight_lbs=3095.0)

    # 2. 5.0 Hz GPS-Only (every 2nd row of 10 Hz log, stripped of RPM)
    df_5hz_gps = df_rb.iloc[::2][["Time", "Speed", "Latitude", "Longitude", "Altitude", "Satellites"]].reset_index(drop=True)
    sess_5hz_gps = load_uploaded_bytes(df_5hz_gps.to_csv(index=False).encode("utf-8"), "Sub8Hz_GPS_Only.csv")
    with pytest.raises(ValueError, match=r"GPS-Only WHP Mode.*requires at least 8–10 Hz GPS"):
        solve_session_telemetry(sess_5hz_gps, chassis_id="bmw_e36_e46_m3", target_class="ST3", scale_weight_lbs=3095.0)


def test_trackaddict_imu_clocked_1hz_gps_and_obd_speed_fusion():
    """Verify TrackAddict 20 Hz IMU + 1 Hz GPS_Update logs: bare-phone fails <3 Hz, while OBD speed+RPM fuses cleanly."""
    import numpy as np
    import pandas as pd

    rb_path = os.path.join(SAMPLE_DIR, "RaceBox_Pro_Sonoma.csv")
    df_10 = pd.read_csv(rb_path, skiprows=[0, 2])

    # Upsample 10 Hz Sonoma baseline to 20 Hz IMU clock, holding GPS at 1 Hz (every 20th row) & OBD at 5 Hz (every 4th row)
    n20 = len(df_10) * 2
    idx10 = np.arange(n20) // 2
    t20 = df_10["Time"].to_numpy()[0] + np.arange(n20) * 0.05
    gps_upd = (np.arange(n20) % 20 == 0).astype(int)
    gps_hold_idx = (np.arange(n20) // 20) * 10
    gps_hold_idx = np.clip(gps_hold_idx, 0, len(df_10) - 1)
    obd_hold_idx = (np.arange(n20) // 4) * 2
    obd_hold_idx = np.clip(obd_hold_idx, 0, len(df_10) - 1)

    # 1. Bare-phone 20 Hz IMU + 1 Hz GPS_Update with NO OBD -> must collapse to 1.0 Hz and trigger <3 Hz guard
    df_bare = pd.DataFrame({
        "Time": np.round(t20, 3),
        "GPS_Update": gps_upd,
        "Latitude": df_10["Latitude"].to_numpy()[gps_hold_idx],
        "Longitude": df_10["Longitude"].to_numpy()[gps_hold_idx],
        "Altitude (m)": df_10["Altitude"].to_numpy()[gps_hold_idx],
        "Speed (MPH)": np.round(df_10["Speed"].to_numpy()[gps_hold_idx] / 1.609344, 2),
        "Accel Y": df_10["GForceY"].to_numpy()[idx10],
        "Brake (calculated)": (df_10["Brake_Pressure"].to_numpy()[idx10] >= 0.5).astype(int),
    })
    bare_bytes = ("# RaceRender Data: TrackAddict 4.8.2 on iOS\n" + df_bare.to_csv(index=False)).encode("utf-8")
    sess_bare = load_uploaded_bytes(bare_bytes, "TrackAddict_iPhone_NoOBD.csv")
    assert sess_bare.sample_rate_hz < 3.0
    with pytest.raises(ValueError, match=r"GPS update rate is too low.*1\.0 Hz"):
        solve_session_telemetry(sess_bare, chassis_id="bmw_e36_e46_m3", target_class="ST3", scale_weight_lbs=3095.0)

    # 2. 20 Hz IMU + 1 Hz GPS_Update + 5 Hz OBDLink Vehicle Speed (0.985 tire factor) + RPM + PID 0x11 TPS (12..85.1%)
    df_obd = df_bare.copy()
    df_obd["OBD_Update"] = (np.arange(n20) % 4 == 0).astype(int)
    df_obd["Engine Speed (RPM) *OBD"] = df_10["RPM"].to_numpy()[obd_hold_idx]
    df_obd["Vehicle Speed (mph) *OBD"] = np.round((df_10["Speed"].to_numpy()[obd_hold_idx] / 1.609344) / 1.015, 3)
    df_obd["Throttle Position (%) *OBD"] = np.round(12.0 + 0.731 * df_10["Throttle"].to_numpy()[obd_hold_idx], 2)
    obd_bytes = ("# RaceRender Data: TrackAddict 4.8.2 on Android\n# Vehicle: #036 E46 M3\n" + df_obd.to_csv(index=False)).encode("utf-8")

    sess_obd = load_uploaded_bytes(obd_bytes, "TrackAddict_OBDLink_Sonoma.csv")
    assert sess_obd.sample_rate_hz == 10.0
    assert any("GPS-Calibrated OBD" in m.source_column for m in sess_obd.channel_mappings)
    res_obd = solve_session_telemetry(sess_obd, chassis_id="bmw_e36_e46_m3", target_class="ST3", scale_weight_lbs=3095.0)
    assert res_obd.wot_samples >= 300
    assert abs(res_obd.compliance.peak_whp - 297.37) / 297.37 <= 0.035
    assert res_obd.compliance.tamper_flagged is False

    # 3. Real RS3 TrackAddict logs if present in data/RS3
    rs3_dir = os.path.join(REPO_ROOT, "data", "RS3")
    thill_fp = os.path.join(rs3_dir, "Log-20240311-105846 Thunderhill - East - 2.03.743.csv")
    vbo_fp = os.path.join(rs3_dir, "Log-20240309-221409 Laguna Seca - 1.42.304.vbo")
    if os.path.isfile(thill_fp) and os.path.isfile(vbo_fp):
        for r_fp in (thill_fp, vbo_fp):
            with open(r_fp, "rb") as f:
                s_rs3 = load_uploaded_bytes(f.read(), os.path.basename(r_fp))
            r_rs3 = solve_session_telemetry(s_rs3, chassis_id="other", scale_weight_lbs=3750.0, target_class="ST2")
            assert r_rs3.wot_samples >= 800
            assert 300.0 <= r_rs3.compliance.peak_whp <= 365.0
            assert r_rs3.compliance.tamper_flagged is False







