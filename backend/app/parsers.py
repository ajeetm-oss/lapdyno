import csv
import io
import os
import re
import zipfile
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import pandas as pd

from .models import ChannelMappingInfo
from .xrk_parser import is_xrk_or_xrz_bytes, parse_xrk_bytes


@dataclass
class ParsedSession:
    session_label: str
    detected_platform: str
    file_count: int
    sample_rate_hz: float
    laps: Dict[int, pd.DataFrame]
    channel_mappings: List[ChannelMappingInfo]


SUPPORTED_TEXT_EXTS = (".csv", ".vbo", ".tsv", ".msl", ".txt")
SUPPORTED_BINARY_EXTS = (".xrk", ".xrz")
SUPPORTED_UPLOAD_EXTS = SUPPORTED_TEXT_EXTS + SUPPORTED_BINARY_EXTS

BINARY_LOGGER_HINTS: Dict[str, str] = {
    ".drk": "AiM RaceStudio 2/3 (open the .DRK file and choose Export -> CSV)",
    ".ld": "MoTeC i2 Pro (open the .LD log and choose File -> Export Data -> CSV)",
    ".ldx": "MoTeC i2 Pro (export the corresponding .LD telemetry log to CSV; .LDX only stores metadata)",
    ".rcz": "RaceChrono Pro (open the session and export as CSV v3 or VBO)",
    ".dbn": "RaceBox app (export the session as CSV or VBO)",
    ".ibt": "iRacing / MoTeC (export the session to CSV)",
    ".hmp": "SoloStorm / Harry's LapTimer (export the session as CSV)",
}

# Canonical channel alias dictionary across VBOX, MoTeC, AiM, Garmin Catalyst, RaceBox,
# RaceChrono Pro, TrackAddict, Harry's LapTimer, Apex Pro, SoloStorm, MegaSquirt, Haltech/Link/M1
CHANNEL_ALIASES: Dict[str, List[str]] = {
    "velocity_kmh": [
        "velocity", "gps_speed", "ground speed", "ground_speed", "corr speed",
        "speed", "speed (mph)", "speed (km/h)", "speed_kmh", "speed_kph", "speed_mph",
        "gps speed", "indicated_vehicle_speed", "vehspeed", "v_gps",
        "veh_gnd_vel", "veh_gnd_vel_imperial", "vehicle speed", "vehicle_speed",
        "ground_velocity", "gps vel", "gps_vel", "vspd", "wheel_speed",
        "can_speed", "obd_speed", "speed_mps", "speed_kts", "v_kmh", "v_mph",
        "vel_kmh", "vel_mph", "gps_speed_kmh", "gps_speed_mph", "gps_speed_mps",
        "ground_speed_kph", "ground_speed_mph", "vss", "vss1",
        "vss_mph", "vss_kph", "vss_kmh", "vehspd", "veh_spd",
        "kph", "kmh", "mph",
    ],
    "lat_deg": [
        "latitude", "gps_lat", "gps latitude", "lat", "latitude (deg)", "lat (deg)",
        "poslat", "gps_latitude", "lat_wgs84", "latitude_wgs84", "pos_lat", "position_lat",
        "gnss_lat", "latitude_deg", "gps_lat_deg", "gps_y",
    ],
    "lon_deg": [
        "longitude", "gps_lon", "gps_long", "gps longitude", "long", "lon",
        "longitude (deg)", "lon (deg)", "poslong", "gps_longitude", "lon_wgs84",
        "longitude_wgs84", "lng", "gps_lng", "pos_lon", "pos_long", "position_lon",
        "position_long", "gnss_lon", "longitude_deg", "gps_lon_deg", "gps_x",
    ],
    "alt_m": [
        "height", "altitude", "gps_altitude", "gps altitude", "elevation",
        "elevation (m)", "elevation (ft)", "alt", "altitude (m)", "gps_alt",
        "gnss_alt", "gnss_alt_ft", "gnss_altitude", "gps height", "gps_height",
        "alt_ft", "alt_m", "altitude_ft", "altitude_m", "altitude_msl",
        "gps_alt_m", "gps_alt_ft", "height_m", "height_ft", "elev", "elev_ft",
        "elev_m", "pos_alt",
    ],
    "satellites": [
        "satellites", "sats", "gps_satellites", "gps satellites", "gps_sats",
        "num_sats", "satellites_used", "sv_lock_cnt", "gnss_sv", "gps_sats_used",
        "sat_count", "sats_used", "num_satellites", "nsat", "gps_fix_sats",
    ],
    "rpm": [
        "engine_speed", "engine speed", "engine speed (rpm)", "rpm",
        "engine rpm", "engine_rpm", "eng_rpm", "nmot", "revs", "rpm (obd)",
        "crankshaft_spd", "crank_rpm", "engspd", "eng_spd", "engine_spd", "enginespeed",
        "motec_rpm", "ecu_rpm", "can_rpm", "obd_rpm", "obd_engine_rpm",
        "can_engine_rpm", "rpm_ecu", "rpm_value", "engine_revs", "tach",
    ],
    # True throttle blade / plate aliases MUST precede accelerator pedal aliases
    "tps_pct": [
        "dbw_throttle_blade", "throttle_blade", "throttle blade", "throttle_plate",
        "throttle plate", "throttle_position", "throttle position",
        "throttle position (%)", "tps", "tps (%)", "tps_pct", "tps_main",
        "tps1", "tps_sensor", "throttle_pos_pct", "throttle pos",
        "throttle_pos", "throttle", "throttle (%)", "throttle_angle", "tp",
        "ect_tps", "ethrottle", "e_throttle", "obd_throttle",
        "pedalpos", "pedal_pos", "pedal_position", "aps", "pps",
        "accel_pedal", "accel_pedal_pos", "accelerator_pedal", "pedal_demand",
        "pedal_demand_raw", "driver_demand", "throttle_pedal",
    ],
    "brake_bar": [
        "brake_pressure", "brake pressure", "brake_press",
        "brake pres front", "brake_pres_front", "hyd_line_press",
        "brake_line_pressure", "brake_press_front", "brake_pressure_front",
        "brake (psi)", "brake_pressure_psi", "pbrake_f", "p_brake", "p_brake_f",
        "brake_press_(calc)", "brk_press", "brk_psi", "brk_bar", "brake_kpa",
        "brake_psi", "brake_bar", "brake", "brake (%)", "brake_position",
        "brake position", "brake_pedal", "brake_sw", "brake_switch", "braketrigger",
    ],
    "lat_g": [
        "indicated_lateral_acceleration", "indicated lateral acceleration",
        "lateralacceleration", "lateral acceleration", "lateral_acceleration",
        "lateralacc", "lateral_acc", "gps_latacc", "gps_lateralacc",
        "g force lat", "g_force_lat", "lateral g", "lat_g", "ay", "gforcey",
        "acc_lat", "lat_g_sensor", "lat_accel", "accel_lat",
        "lateral_g", "latacc", "imu_lat_g", "ay_g", "g_lat", "lateral accel",
        "gps_lat_acc", "accely", "accel_y", "lateral",
    ],
    "steer_deg": [
        "steering_angle", "steer_angle", "steer_deg", "steering angle", "steering angle (degrees)",
        "steer", "steering (deg)", "steering (degrees)", "steered angle", "swa",
        "steer_ang", "steering_wheel_angle", "handwheel_angle", "str_ang", "can_steer",
    ],
    "time_s": [
        "elapsedtimeseconds", "elapsed_time", "elapsed time", "elapsed time (s)",
        "time", "time (s)", "session_time", "session time", "session_clock_sec",
        "timestamp", "utc time", "utc_time", "utc_timestamp", "log_time",
        "run_time", "time_sec", "timesec", "datetime", "date_time", "iso_time",
        "gps_time", "gpstime", "sample_time",
    ],
    "dist_m": [
        "distance", "lap distance", "lap distance (m)", "lapdistance",
        "dist", "distance (m)", "odom", "distance_traveled", "cumulative_distance",
        "total_distance", "track_distance", "dist_km", "dist_ft", "dist_mi",
        "gps_distance", "run_distance",
    ],
    "fuel_pct": [
        "fuel_level", "fuel level", "fuel", "fuel (%)", "fuel_pct", "fuellevel",
        "fuel_lvl", "fuel_remaining", "fuel_tank_pct", "can_fuel",
    ],
    "gear_raw": [
        "gear", "gear_pos", "engaged_gear", "trans_gear",
    ],
    "lap_col": [
        "lap", "lap_number", "lapnum", "lap #", "lap number", "lap_count",
        "lap_idx", "lap_index", "current_lap", "lapno",
    ],
}

NON_UNIT_TAGS = {
    "null", "none", "obd", "can", "calc", "calculated", "raw", "wgs84",
    "sensor", "filtered", "gps", "ecu", "std", "true",
}


def decode_telemetry_bytes(content: bytes, filename: str = "") -> str:
    """Decode telemetry text bytes supporting UTF-16LE/BE BOM, UTF-8 BOM, and Latin-1 fallback."""
    if not content:
        raise ValueError(f'Selected file "{filename}" is empty (0 bytes).')

    ext = os.path.splitext(filename.lower())[1]
    if ext in BINARY_LOGGER_HINTS:
        raise ValueError(
            f'"{filename}" is a binary {ext.upper()} telemetry file. '
            f'Please export it to CSV or VBO in {BINARY_LOGGER_HINTS[ext]} and upload again.'
        )

    # 1. Explicit UTF-16 BOM
    if content.startswith(b"\xff\xfe") or content.startswith(b"\xfe\xff"):
        return content.decode("utf-16", errors="replace").lstrip("\ufeff")

    # 2. BOM-less UTF-16LE / UTF-16BE detection (interleaved NUL bytes on ASCII headers)
    head = content[:512]
    if len(head) >= 16 and b"\x00" in head:
        even_nuls = sum(1 for b in head[0::2] if b == 0)
        odd_nuls = sum(1 for b in head[1::2] if b == 0)
        half = max(len(head) // 2, 1)
        if odd_nuls / half > 0.35 and even_nuls / half < 0.05:
            return content.decode("utf-16-le", errors="replace").lstrip("\ufeff")
        if even_nuls / half > 0.35 and odd_nuls / half < 0.05:
            return content.decode("utf-16-be", errors="replace").lstrip("\ufeff")
        nul_ratio = head.count(0) / len(head)
        if nul_ratio > 0.05:
            raise ValueError(
                f'"{filename}" appears to be a binary file rather than a text CSV/VBO/TSV telemetry log. '
                f"Please export your session as a .CSV or .VBO text file from your logger software."
            )

    # 3. Strict UTF-8 (with optional BOM), falling back to Latin-1 (ISO-8859-1 / Windows-1252 compatible)
    try:
        return content.decode("utf-8-sig")
    except UnicodeDecodeError:
        return content.decode("latin-1")


def _norm_col(col: str) -> str:
    return col.lstrip("\ufeff").strip().strip('"').strip("'").lower()


def _strip_trailing_units(nc: str) -> str:
    """Strip TrackAddict/RaceRender *OBD/*GPS tags and trailing (unit)/[unit] suffixes."""
    cleaned = re.sub(r"\s*\*[a-z0-9_-]+\s*$", "", nc, flags=re.IGNORECASE)
    return re.sub(
        r"(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$",
        "",
        cleaned,
    ).strip()


def _slug_col(nc: str) -> str:
    return re.sub(r"[\s_-]+", "_", _strip_trailing_units(nc)).strip("_")


def _extract_unit_from_name(col: str) -> str:
    s = re.sub(r"\s*\*[a-z0-9_-]+\s*$", "", col.strip(), flags=re.IGNORECASE).strip()
    for pat in (r"\(([^()]*)\)\s*$", r"\[([^\][]*)\]\s*$", r"\(([^)]+)\)", r"\[([^\]]+)\]"):
        m = re.search(pat, s)
        if m:
            cand = m.group(1).strip()
            if cand and cand.lower() not in NON_UNIT_TAGS:
                return cand
    return ""


def _infer_unit_from_col_token(col_name: str, canon: str) -> str:
    """Infer explicit physical unit suffixes embedded in column tokens (e.g. speed_mph, gnss_alt_ft, brk_psi)."""
    slug = re.sub(r"[^a-z0-9]+", "_", col_name.lower()).strip("_")
    tokens = set(slug.split("_"))
    if canon == "velocity_kmh":
        if "mph" in tokens or "imperial" in tokens:
            return "mph"
        if "mps" in tokens or "ms" in tokens or slug.endswith("_m_s"):
            return "m/s"
        if "kts" in tokens or "knots" in tokens or "kn" in tokens:
            return "knots"
        if "kmh" in tokens or "kph" in tokens:
            return "km/h"
    elif canon == "alt_m":
        if "ft" in tokens or "feet" in tokens:
            return "ft"
        if "m" in tokens or "meters" in tokens or "metres" in tokens:
            return "m"
    elif canon == "brake_bar":
        if "psi" in tokens:
            return "psi"
        if "kpa" in tokens:
            return "kpa"
        if "mpa" in tokens:
            return "mpa"
        if "bar" in tokens:
            return "bar"
    elif canon == "dist_m":
        if "mi" in tokens or "miles" in tokens:
            return "mi"
        if "km" in tokens:
            return "km"
        if "ft" in tokens or "feet" in tokens:
            return "ft"
    elif canon == "time_s":
        if "ms" in tokens or "msec" in tokens or "millis" in tokens:
            return "ms"
    return ""


def _to_numeric_array(s: pd.Series, decimal_comma: bool = False) -> np.ndarray:
    """Convert Series to float64 numpy array, handling European decimal commas when applicable."""
    if pd.api.types.is_numeric_dtype(s):
        return s.to_numpy(dtype=float)
    str_s = s.astype(str).str.strip().str.strip('"').str.strip("'")
    if decimal_comma:
        str_s = str_s.str.replace(",", ".", regex=False)
    else:
        # Also handle occasional standalone European decimal-comma numbers if no thousands commas
        sample_vals = str_s[str_s.str.len() > 0].head(8).tolist()
        if sample_vals and all(re.match(r"^[+-]?\d+,\d+$", x) for x in sample_vals):
            str_s = str_s.str.replace(",", ".", regex=False)
    return pd.to_numeric(str_s, errors="coerce").to_numpy(dtype=float)


def _parse_single_coord_str(val: str) -> float:
    s = val.strip()
    if len(s) >= 2 and ((s[0] == '"' and s[-1] == '"') or (s[0] == "'" and s[-1] == "'")):
        s = s[1:-1].strip()
    if not s:
        return np.nan
    # Replace comma decimal if formatted like "38,1615 N" or "-122,4547"
    if re.match(r"^[NSEWnsew]?\s*[+-]?\d+,\d+\s*[°]?\s*[NSEWnsew]?$", s):
        s = s.replace(",", ".")

    # 1. Degrees, Minutes, Seconds: 38°09'41.22"N, 33°52'10.2S, or 38d 09m 41.22s W
    m_dms = re.match(
        r"^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD:\s]\s*(\d+)\s*['′mM:\s]\s*(\d+(?:[.,]\d+)?)\s*(?:[\"″]|[sS](?=\s*[NSEWnsew]))?\s*([NSEWnsew])?$",
        s,
    )
    if m_dms:
        hemi = (m_dms.group(1) or m_dms.group(5) or "").upper()
        deg = float(m_dms.group(2))
        mins = float(m_dms.group(3))
        secs = float(m_dms.group(4).replace(",", "."))
        out = abs(deg) + mins / 60.0 + secs / 3600.0
        if deg < 0 or hemi in ("S", "W"):
            out = -out
        return out

    # 2. Degrees & Decimal Minutes: 38°0009.69459000 N or 38 09.6945 N or N38°09.6945'
    m_dmm = re.match(
        r"^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD\s]+\s*(\d+(?:[.,]\d+)?)\s*['′mM]?\s*([NSEWnsew])?$",
        s,
    )
    if m_dmm:
        hemi = (m_dmm.group(1) or m_dmm.group(4) or "").upper()
        deg = float(m_dmm.group(2))
        mins = float(m_dmm.group(3).replace(",", "."))
        out = abs(deg) + mins / 60.0
        if deg < 0 or hemi in ("S", "W"):
            out = -out
        return out

    # 3. Decimal degrees with optional hemisphere prefix/suffix: 33.8721 S, S33.8721, 151.2093° E
    m_dec = re.match(
        r"^([NSEWnsew])?\s*([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*[°]?\s*([NSEWnsew])?$",
        s,
    )
    if m_dec:
        hemi = (m_dec.group(1) or m_dec.group(3) or "").upper()
        num = float(m_dec.group(2))
        out = abs(num) if hemi else num
        if num < 0 or hemi in ("S", "W"):
            out = -abs(num)
        return out

    try:
        return float(s)
    except ValueError:
        return np.nan


def parse_coord_series(
    s: pd.Series,
    is_vbo_minutes: bool = False,
    decimal_comma: bool = False,
) -> np.ndarray:
    """Fast parser for DMS, DMM ('38°0009.69459000 N'), VBO arc-minutes, N/S/E/W, or decimal degrees."""
    if pd.api.types.is_numeric_dtype(s):
        vals = s.to_numpy(dtype=float)
        if is_vbo_minutes or (np.any(~np.isnan(vals)) and np.nanmedian(np.abs(vals)) > 360.0):
            return vals / 60.0
        return vals

    str_s = s.astype(str).str.strip().str.strip('"').str.strip("'")
    if decimal_comma:
        # Only replace comma in pure decimal tokens
        numeric_try = pd.to_numeric(str_s.str.replace(",", ".", regex=False), errors="coerce").to_numpy(dtype=float)
    else:
        numeric_try = pd.to_numeric(str_s, errors="coerce").to_numpy(dtype=float)

    valid_num_ratio = float(np.mean(~np.isnan(numeric_try))) if len(numeric_try) > 0 else 0.0
    if valid_num_ratio > 0.85:
        if is_vbo_minutes or (np.any(~np.isnan(numeric_try)) and np.nanmedian(np.abs(numeric_try)) > 360.0):
            return numeric_try / 60.0
        return numeric_try

    # Fast vectorized path for standard VBOX DMM ("38°0009.69459000 N")
    sample_valid = [x for x in str_s.head(20).tolist() if x and x.lower() != "nan"]
    if sample_valid and all(re.match(r"^[+-]?\d+°\d+(?:\.\d+)?\s*[NSEWnsew]?$", x) for x in sample_valid[:5]):
        extracted = str_s.str.extract(r"^([+-]?\d+)°(\d+(?:\.\d+)?)\s*([NSEWnsew])?")
        deg = pd.to_numeric(extracted[0], errors="coerce").to_numpy(dtype=float)
        mins = pd.to_numeric(extracted[1], errors="coerce").to_numpy(dtype=float)
        hemi = extracted[2].fillna("").str.upper().to_numpy()
        res = np.abs(deg) + mins / 60.0
        neg_mask = (deg < 0) | np.isin(hemi, ["S", "W"])
        res[neg_mask] = -res[neg_mask]
        return res

    vals = np.array([_parse_single_coord_str(v) for v in str_s.tolist()], dtype=float)
    if is_vbo_minutes or (np.any(~np.isnan(vals)) and np.nanmedian(np.abs(vals)) > 360.0):
        return vals / 60.0
    return vals


def _unwrap_midnight_rollover(secs: np.ndarray) -> np.ndarray:
    """Ensure UTC time-of-day seconds remain monotonically non-decreasing across 23:59:59 -> 00:00:00."""
    out = secs.copy()
    offset = 0.0
    prev = np.nan
    for i in range(len(out)):
        v = out[i]
        if np.isnan(v):
            continue
        if not np.isnan(prev) and (v + offset) < prev - 43200.0:
            offset += 86400.0
        out[i] = v + offset
        prev = out[i]
    return out


def _convert_packed_hhmmss(raw: np.ndarray) -> np.ndarray:
    hh = np.floor(raw / 10000.0)
    rem = raw - hh * 10000.0
    mm = np.floor(rem / 100.0)
    ss = rem - mm * 100.0
    secs = _unwrap_midnight_rollover(hh * 3600.0 + mm * 60.0 + ss)
    first_valid = secs[~np.isnan(secs)]
    return secs - (first_valid[0] if len(first_valid) else 0.0)


def _is_packed_hhmmss_array(vals: np.ndarray, is_vbo: bool = False, col_name: str = "") -> bool:
    clean = vals[~np.isnan(vals)]
    if len(clean) < 2:
        return False
    diffs = np.diff(clean)
    if len(diffs) >= 5 and np.any((diffs > 39.5) & (diffs < 40.5)):
        return True
    # Short VBO / UTC HHMMSS.SS log that did not cross a minute boundary yet
    if (is_vbo or "utc" in col_name.lower()) and np.nanmin(clean) >= 100.0 and np.nanmax(clean) <= 240000.0:
        med_dt = float(np.median(diffs)) if len(diffs) else 0.0
        ss_part = clean % 100.0
        mm_part = np.floor((clean % 10000.0) / 100.0)
        if 0.004 <= med_dt <= 1.0 and np.all(ss_part < 60.0) and np.all(mm_part < 60.0) and np.nanmax(clean) >= 1000.0:
            return True
    return False


def parse_hhmmss_series(
    s: pd.Series,
    decimal_comma: bool = False,
    unit_str: str = "",
    is_vbo: bool = False,
    col_name: str = "",
) -> np.ndarray:
    """Parse ISO-8601, YYYY/MM/DD HH:MM:SS, HH:MM:SS.SS, MM:SS.SS, HHMMSS.SS, ms, or elapsed seconds."""
    u = unit_str.strip().lower()
    scale = 0.001 if u in ("ms", "msec", "milliseconds") else (60.0 if u in ("min", "mins", "minutes") else 1.0)

    if pd.api.types.is_numeric_dtype(s):
        raw = s.to_numpy(dtype=float)
        if scale == 1.0 and _is_packed_hhmmss_array(raw, is_vbo=is_vbo, col_name=col_name):
            return _convert_packed_hhmmss(raw)
        out = raw * scale
        valid = out[~np.isnan(out)]
        if len(valid) > 0 and valid[0] > 1e8:
            out = out - valid[0]
        return out

    str_s = s.astype(str).str.strip().str.strip('"').str.strip("'")
    if decimal_comma:
        str_s_num = str_s.str.replace(",", ".", regex=False)
    else:
        str_s_num = str_s

    valid_samples = [x for x in str_s_num.head(20).tolist() if x and x.lower() not in ("nan", "none")]
    sample = valid_samples[0] if valid_samples else ""

    # 1. ISO-8601 or Date+Time string: 2026-11-06T21:10:00.100Z or 2026/11/06 21:10:00.10
    if re.match(r"^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}", sample):
        dt_parsed = pd.to_datetime(str_s_num, utc=True, errors="coerce")
        valid_dt = dt_parsed.dropna()
        if len(valid_dt) > 0:
            return (dt_parsed - valid_dt.iloc[0]).dt.total_seconds().to_numpy(dtype=float)

    # 2. Colon-delimited clock time: HH:MM:SS.ss or MM:SS.ss
    if ":" in sample:
        parts = str_s_num.str.split(":", expand=True)
        if parts.shape[1] == 3:
            secs = (
                pd.to_numeric(parts[0], errors="coerce").to_numpy(dtype=float) * 3600.0
                + pd.to_numeric(parts[1], errors="coerce").to_numpy(dtype=float) * 60.0
                + pd.to_numeric(parts[2], errors="coerce").to_numpy(dtype=float)
            )
            return _unwrap_midnight_rollover(secs)
        if parts.shape[1] == 2:
            secs = (
                pd.to_numeric(parts[0], errors="coerce").to_numpy(dtype=float) * 60.0
                + pd.to_numeric(parts[1], errors="coerce").to_numpy(dtype=float)
            )
            return secs

    # 3. Numeric string series
    vals = pd.to_numeric(str_s_num, errors="coerce").to_numpy(dtype=float)
    if scale == 1.0 and _is_packed_hhmmss_array(vals, is_vbo=is_vbo, col_name=col_name):
        return _convert_packed_hhmmss(vals)
    out = vals * scale
    valid = out[~np.isnan(out)]
    if len(valid) > 0 and valid[0] > 1e8:
        out = out - valid[0]
    return out


def _infer_velocity_unit_from_gps(
    raw_v: np.ndarray,
    lat_deg: np.ndarray,
    lon_deg: np.ndarray,
    time_s: np.ndarray,
) -> Optional[str]:
    """Infer undeclared speed unit ('m/s', 'knots', 'mph', or None for 'km/h') from 2D GPS path distance."""
    valid = (~np.isnan(raw_v)) & (~np.isnan(lat_deg)) & (~np.isnan(lon_deg)) & (~np.isnan(time_s))
    if int(np.sum(valid)) < 25:
        return None
    v = raw_v[valid]
    lat = lat_deg[valid]
    lon = lon_deg[valid]
    t = time_s[valid]

    lat0 = np.deg2rad(float(np.nanmedian(lat)))
    dx = np.diff(np.deg2rad(lon)) * 6371000.0 * np.cos(lat0)
    dy = np.diff(np.deg2rad(lat)) * 6371000.0
    step = np.hypot(dx, dy)
    dt = np.diff(t)
    good = (dt > 0.002) & (dt < 2.0) & (step < 60.0)
    if int(np.sum(good)) < 20:
        return None

    gps_dist = float(np.sum(step[good]))
    if gps_dist < 80.0:
        return None
    v_mid = 0.5 * (v[1:][good] + v[:-1][good])
    raw_int = float(np.sum(v_mid * dt[good]))
    if raw_int <= 5.0:
        return None

    # Expected ratio raw_int / gps_dist: 1.00 (m/s), 1.944 (knots), 2.237 (mph), 3.600 (km/h)
    ratio = raw_int / gps_dist
    if 0.80 <= ratio <= 1.22:
        return "m/s"
    if 1.72 <= ratio <= 2.04:
        return "knots"
    if 2.05 <= ratio <= 2.48:
        return "mph"
    return None


def _map_and_normalize_dataframe(
    raw_df: pd.DataFrame,
    units_map: Dict[str, str],
    is_vbo: bool = False,
    decimal_comma: bool = False,
    channel_overrides: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Tuple[pd.DataFrame, List[ChannelMappingInfo]]:
    col_lookup: Dict[str, str] = {}
    col_base_lookup: Dict[str, str] = {}
    col_slug_lookup: Dict[str, str] = {}
    for orig_col in raw_df.columns:
        nc = _norm_col(orig_col)
        col_lookup[nc] = orig_col
        base_nc = _strip_trailing_units(nc)
        if base_nc not in col_base_lookup:
            col_base_lookup[base_nc] = orig_col
        slug_nc = _slug_col(nc)
        if slug_nc and slug_nc not in col_slug_lookup:
            col_slug_lookup[slug_nc] = orig_col

    selected: Dict[str, str] = {}
    overridden_keys = set()
    if channel_overrides:
        for canon, spec in channel_overrides.items():
            ov_col = (spec or {}).get("column")
            if ov_col:
                target = _norm_col(str(ov_col))
                if target in col_lookup:
                    selected[canon] = col_lookup[target]
                    overridden_keys.add(canon)
                elif _strip_trailing_units(target) in col_base_lookup:
                    selected[canon] = col_base_lookup[_strip_trailing_units(target)]
                    overridden_keys.add(canon)
                elif _slug_col(target) in col_slug_lookup:
                    selected[canon] = col_slug_lookup[_slug_col(target)]
                    overridden_keys.add(canon)

    for canon, aliases in CHANNEL_ALIASES.items():
        if canon in selected:
            continue
        for alias in aliases:
            if alias in col_lookup:
                selected[canon] = col_lookup[alias]
                break
            if alias in col_base_lookup:
                selected[canon] = col_base_lookup[alias]
                break
            alias_slug = _slug_col(alias)
            if alias_slug in col_slug_lookup:
                selected[canon] = col_slug_lookup[alias_slug]
                break

    out = pd.DataFrame(index=raw_df.index)
    mappings: List[ChannelMappingInfo] = []

    def get_unit(col_name: str, canon: str = "") -> str:
        if canon and channel_overrides and (channel_overrides.get(canon) or {}).get("unit"):
            return str(channel_overrides[canon]["unit"]).strip()
        u = units_map.get(col_name, "").strip().strip("[]()")
        if not u or u.lower() in NON_UNIT_TAGS:
            u = _extract_unit_from_name(col_name)
        if not u and canon:
            u = _infer_unit_from_col_token(col_name, canon)
        return u

    def status_for(canon: str) -> str:
        return "derived" if canon in overridden_keys else "mapped"

    # Parse Latitude, Longitude & Time early so we can also auto-verify undeclared velocity units
    if "velocity_kmh" not in selected:
        raise ValueError(
            'Telemetry file is missing a recognizable Ground/GPS Speed column. '
            'Click "Car Photo & Columns" -> "Custom Column Mapper" to map custom ECU column names.'
        )
    if "lat_deg" not in selected or "lon_deg" not in selected:
        raise ValueError(
            "Telemetry file is missing GPS Latitude / Longitude columns. "
            "TrackDyno requires 2D GPS coordinates to map track grade and verify speed. "
            'If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
        )
    if "rpm" not in selected:
        raise ValueError(
            "Telemetry file is missing an Engine Speed (RPM) column. "
            "Per 2026 NASA ST/TT rules, OBD-II/CAN RPM logging is required, or click "
            '"Car Photo & Columns" -> "Custom Column Mapper" for custom RPM headers.'
        )

    # Check if VBO coordinates are in arc-minutes vs decimal degrees using Latitude (> 90 deg implies arc-minutes)
    c_lat, c_lon = selected["lat_deg"], selected["lon_deg"]
    u_lat = get_unit(c_lat, "lat_deg")
    lat_raw_probe = parse_coord_series(raw_df[c_lat], is_vbo_minutes=False, decimal_comma=decimal_comma)
    vbo_arcmin = bool(is_vbo and np.any(~np.isnan(lat_raw_probe)) and np.nanmedian(np.abs(lat_raw_probe)) > 90.0)
    lat_arr = lat_raw_probe / 60.0 if vbo_arcmin else lat_raw_probe
    lon_arr = parse_coord_series(raw_df[c_lon], is_vbo_minutes=vbo_arcmin, decimal_comma=decimal_comma)

    if "time_s" in selected:
        c_time = selected["time_s"]
        u_time = get_unit(c_time, "time_s")
        time_arr = parse_hhmmss_series(
            raw_df[c_time],
            decimal_comma=decimal_comma,
            unit_str=u_time,
            is_vbo=is_vbo,
            col_name=c_time,
        )
        time_mapping = ChannelMappingInfo(
            canonical_name="Elapsed Time",
            source_column=c_time,
            source_unit=u_time or "s",
            target_unit="s",
            status=status_for("time_s"),
        )
    else:
        time_arr = np.arange(len(raw_df), dtype=float) * 0.1
        time_mapping = ChannelMappingInfo(
            canonical_name="Elapsed Time",
            source_column="10Hz Synthetic Clock",
            source_unit="s",
            target_unit="s",
            status="derived",
        )

    # 1. Velocity -> km/h
    col_vel = selected["velocity_kmh"]
    u_vel = get_unit(col_vel, "velocity_kmh").lower()
    v_raw = _to_numeric_array(raw_df[col_vel], decimal_comma=decimal_comma)
    if not u_vel and not is_vbo:
        inferred_v_unit = _infer_velocity_unit_from_gps(v_raw, lat_arr, lon_arr, time_arr)
        if inferred_v_unit:
            u_vel = inferred_v_unit

    if u_vel in ("mph", "mi/h", "miles/h"):
        v_kmh = v_raw * 1.609344
    elif u_vel in ("m/s", "ms", "mps", "m/sec"):
        v_kmh = v_raw * 3.6
    elif u_vel in ("knots", "kts", "kn", "kt"):
        v_kmh = v_raw * 1.852
    else:
        v_kmh = v_raw
    out["velocity_kmh"] = v_kmh
    mappings.append(ChannelMappingInfo(
        canonical_name="Velocity",
        source_column=col_vel,
        source_unit=u_vel or "km/h",
        target_unit="km/h",
        status=status_for("velocity_kmh"),
    ))

    # 2. Latitude & Longitude -> decimal degrees
    out["lat_deg"] = lat_arr
    out["lon_deg"] = lon_arr
    mappings.append(ChannelMappingInfo(
        canonical_name="GPS 2D Position",
        source_column=f"{c_lat}, {c_lon}",
        source_unit=u_lat or "deg",
        target_unit="deg",
        status="derived" if ("lat_deg" in overridden_keys or "lon_deg" in overridden_keys) else "mapped",
    ))

    # 3. Height / Altitude -> m
    if "alt_m" in selected:
        col = selected["alt_m"]
        u = get_unit(col, "alt_m").lower()
        h = _to_numeric_array(raw_df[col], decimal_comma=decimal_comma)
        if u in ("ft", "feet", "foot"):
            h = h * 0.3048
        out["alt_m"] = np.where(np.isnan(h), 0.0, h)
        mappings.append(ChannelMappingInfo(
            canonical_name="Altitude H(s)", source_column=col, source_unit=u or "m", target_unit="m", status=status_for("alt_m")
        ))
    else:
        out["alt_m"] = np.zeros(len(raw_df), dtype=float)
        mappings.append(ChannelMappingInfo(
            canonical_name="Altitude H(s)", source_column="Flat Track Fallback", source_unit="m", target_unit="m", status="fallback"
        ))

    # 4. Satellites
    if "satellites" in selected:
        col = selected["satellites"]
        sats = _to_numeric_array(raw_df[col], decimal_comma=decimal_comma)
        out["satellites"] = np.where(np.isnan(sats), 12.0, sats)
        mappings.append(ChannelMappingInfo(
            canonical_name="GPS Satellites", source_column=col, source_unit="num", target_unit="num", status=status_for("satellites")
        ))
    else:
        out["satellites"] = np.full(len(raw_df), 12.0, dtype=float)
        mappings.append(ChannelMappingInfo(
            canonical_name="GPS Satellites", source_column="Assumed Lock (>=10)", source_unit="num", target_unit="num", status="fallback"
        ))

    # 5. Engine_Speed -> RPM
    col_rpm = selected["rpm"]
    u_rpm = get_unit(col_rpm, "rpm").lower()
    rpm_arr = _to_numeric_array(raw_df[col_rpm], decimal_comma=decimal_comma)
    if u_rpm == "krpm":
        rpm_arr = rpm_arr * 1000.0
    out["rpm"] = rpm_arr
    mappings.append(ChannelMappingInfo(
        canonical_name="Engine Speed", source_column=col_rpm, source_unit=u_rpm or "rpm", target_unit="rpm", status=status_for("rpm")
    ))

    # 6. Throttle_Position -> %
    if "tps_pct" in selected:
        col = selected["tps_pct"]
        u_tps = get_unit(col, "tps_pct").lower()
        tps = _to_numeric_array(raw_df[col], decimal_comma=decimal_comma)
        valid_tps = tps[~np.isnan(tps)]
        if u_tps in ("ratio", "frac", "fraction") or (
            len(valid_tps) > 0 and np.max(valid_tps) <= 1.05 and np.max(valid_tps) > 0.5
        ):
            tps = tps * 100.0
        out["tps_pct"] = np.where(np.isnan(tps), 0.0, tps)
        mappings.append(ChannelMappingInfo(
            canonical_name="Throttle Position", source_column=col, source_unit=u_tps or "%", target_unit="%", status=status_for("tps_pct")
        ))
    else:
        out["tps_pct"] = np.full(len(raw_df), 100.0, dtype=float)
        mappings.append(ChannelMappingInfo(
            canonical_name="Throttle Position", source_column="Derived Kinematic WOT", source_unit="%", target_unit="%", status="fallback"
        ))

    # 7. Brake_Pressure -> bar (guard against signed longitudinal G accelerometers mislabeled as brake)
    if "brake_bar" in selected:
        col = selected["brake_bar"]
        u = get_unit(col, "brake_bar").lower()
        brk = _to_numeric_array(raw_df[col], decimal_comma=decimal_comma)
        brk = np.where(np.isnan(brk), 0.0, brk)
        max_brk = float(np.max(brk)) if len(brk) > 0 else 0.0
        p05_brk = float(np.percentile(brk, 5)) if len(brk) > 5 else 0.0
        if "brake_bar" not in overridden_keys and p05_brk < -0.25 and max_brk <= 3.0:
            out["brake_bar"] = np.zeros(len(raw_df), dtype=float)
            mappings.append(ChannelMappingInfo(
                canonical_name="Brake Pressure", source_column="Zero-Decel Gate", source_unit="bar", target_unit="bar", status="fallback"
            ))
        else:
            if not u and max_brk > 220.0:
                u = "kpa" if max_brk > 2200.0 else "psi"
            if u in ("psi", "lb/in2", "psig"):
                brk = brk / 14.50377
            elif u in ("kpa",):
                brk = brk / 100.0
            elif u in ("mpa",):
                brk = brk * 10.0
            elif u == "%" and "pressure" not in col.lower() and "press" not in col.lower():
                brk = brk * 0.4
            out["brake_bar"] = brk
            mappings.append(ChannelMappingInfo(
                canonical_name="Brake Pressure", source_column=col, source_unit=u or "bar", target_unit="bar", status=status_for("brake_bar")
            ))
    else:
        out["brake_bar"] = np.zeros(len(raw_df), dtype=float)
        mappings.append(ChannelMappingInfo(
            canonical_name="Brake Pressure", source_column="Zero-Decel Gate", source_unit="bar", target_unit="bar", status="fallback"
        ))

    # 8. Time -> ElapsedTimeSeconds (s)
    out["time_s"] = time_arr
    mappings.append(time_mapping)

    # Drop any non-numeric sub-header / MARK / dropped-frame rows before computing spatial derivatives
    if "lap_col" in selected:
        out["lap_col"] = _to_numeric_array(raw_df[selected["lap_col"]], decimal_comma=decimal_comma)
    if "dist_m" in selected:
        out["_raw_dist"] = _to_numeric_array(raw_df[selected["dist_m"]], decimal_comma=decimal_comma)
    if "fuel_pct" in selected:
        out["_raw_fuel"] = _to_numeric_array(raw_df[selected["fuel_pct"]], decimal_comma=decimal_comma)
    if "lat_g" in selected:
        out["_raw_lat_g"] = _to_numeric_array(raw_df[selected["lat_g"]], decimal_comma=decimal_comma)
    if "steer_deg" in selected:
        out["_raw_steer"] = _to_numeric_array(raw_df[selected["steer_deg"]], decimal_comma=decimal_comma)

    valid_mask = (
        np.isfinite(out["velocity_kmh"].to_numpy())
        & np.isfinite(out["lat_deg"].to_numpy())
        & np.isfinite(out["lon_deg"].to_numpy())
        & np.isfinite(out["rpm"].to_numpy())
        & np.isfinite(out["time_s"].to_numpy())
        & (np.abs(out["lat_deg"].to_numpy()) > 0.001)
    )
    out = out.loc[valid_mask].reset_index(drop=True)
    if len(out) == 0:
        raise ValueError("No valid numeric GPS + Engine RPM rows found in telemetry file.")

    # 9. Lateral Acceleration -> g
    if "lat_g" in selected:
        col = selected["lat_g"]
        u = get_unit(col, "lat_g").lower()
        ay = out.pop("_raw_lat_g").fillna(0.0).to_numpy(dtype=float)
        p95_ay = float(np.percentile(np.abs(ay), 95)) if len(ay) > 5 else 0.0
        if not u and 3.8 < p95_ay <= 35.0:
            u = "m/s²"
        if u in ("m/s2", "m/s^2", "m/s²", "mps2"):
            ay = ay / 9.80665
        out["lat_g"] = ay
        mappings.append(ChannelMappingInfo(
            canonical_name="Lateral Accel", source_column=col, source_unit=u or "g", target_unit="g", status=status_for("lat_g")
        ))
    else:
        v_ms = out["velocity_kmh"].to_numpy() / 3.6
        t_arr = out["time_s"].to_numpy()
        dt = float(np.median(np.diff(t_arr))) if len(t_arr) > 2 else 0.1
        lat_rad = np.deg2rad(out["lat_deg"].to_numpy())
        lon_rad = np.deg2rad(out["lon_deg"].to_numpy())
        dx = np.gradient(lon_rad) * 6371000.0 * np.cos(np.nanmean(lat_rad))
        dy = np.gradient(lat_rad) * 6371000.0
        hdg = np.unwrap(np.arctan2(dy, dx))
        omega = np.gradient(hdg, max(dt, 0.02))
        out["lat_g"] = np.clip((v_ms * omega) / 9.80665, -2.5, 2.5)
        mappings.append(ChannelMappingInfo(
            canonical_name="Lateral Accel", source_column="GPS Curvature v*omega", source_unit="g", target_unit="g", status="derived"
        ))

    # 10. Steering Angle -> deg
    if "steer_deg" in selected:
        col = selected["steer_deg"]
        out["steer_deg"] = out.pop("_raw_steer").fillna(0.0).to_numpy(dtype=float)
        mappings.append(ChannelMappingInfo(
            canonical_name="Steering Angle", source_column=col, source_unit="deg", target_unit="deg", status=status_for("steer_deg")
        ))
    else:
        out["steer_deg"] = out["lat_g"] * 18.0
        mappings.append(ChannelMappingInfo(
            canonical_name="Steering Angle", source_column="Ackermann Proxy (lat_g)", source_unit="deg", target_unit="deg", status="derived"
        ))

    # 11. Distance -> m
    if "dist_m" in selected:
        col = selected["dist_m"]
        u = get_unit(col, "dist_m").lower()
        dist = out.pop("_raw_dist").to_numpy(dtype=float)
        if u in ("km",):
            dist = dist * 1000.0
        elif u in ("mi", "miles"):
            dist = dist * 1609.344
        elif u in ("ft", "feet"):
            dist = dist * 0.3048
        if np.all(np.isnan(dist)):
            t_arr = out["time_s"].to_numpy()
            dt_arr = np.diff(t_arr, prepend=t_arr[0])
            dt_arr = np.where((dt_arr > 0) & (dt_arr < 2.0), dt_arr, 0.1)
            dt_arr[0] = 0.0
            dist = np.cumsum((out["velocity_kmh"].to_numpy() / 3.6) * dt_arr)
        else:
            dist = pd.Series(dist).ffill().fillna(0.0).to_numpy(dtype=float)
        out["dist_m"] = dist
        mappings.append(ChannelMappingInfo(
            canonical_name="Track Distance", source_column=col, source_unit=u or "m", target_unit="m", status=status_for("dist_m")
        ))
    else:
        t_arr = out["time_s"].to_numpy()
        dt_arr = np.diff(t_arr, prepend=t_arr[0])
        dt_arr = np.where((dt_arr > 0) & (dt_arr < 2.0), dt_arr, 0.1)
        dt_arr[0] = 0.0
        out["dist_m"] = np.cumsum((out["velocity_kmh"].to_numpy() / 3.6) * dt_arr)
        mappings.append(ChannelMappingInfo(
            canonical_name="Track Distance", source_column="Integrated v*dt", source_unit="m", target_unit="m", status="derived"
        ))

    # 12. Fuel Level -> %
    if "fuel_pct" in selected:
        col = selected["fuel_pct"]
        u = get_unit(col, "fuel_pct").lower()
        fuel_arr = out.pop("_raw_fuel").to_numpy(dtype=float)
        finite_fuel = fuel_arr[np.isfinite(fuel_arr)]
        max_fuel = float(np.max(finite_fuel)) if len(finite_fuel) > 0 else 0.0
        if u in ("l", "liter", "liters", "litre", "litres") and max_fuel <= 100.0:
            tank_cap_l = max(63.0, max_fuel)
            fuel_arr = np.clip(fuel_arr * (100.0 / tank_cap_l), 0.0, 100.0)
        elif u in ("gal", "gallon", "gallons") and max_fuel <= 28.0:
            tank_cap_gal = max(16.6, max_fuel)
            fuel_arr = np.clip(fuel_arr * (100.0 / tank_cap_gal), 0.0, 100.0)
        out["fuel_pct"] = fuel_arr
        mappings.append(ChannelMappingInfo(
            canonical_name="Fuel Level", source_column=col, source_unit=u or "%", target_unit="%", status=status_for("fuel_pct")
        ))
    else:
        out["fuel_pct"] = np.nan
        mappings.append(ChannelMappingInfo(
            canonical_name="Fuel Level", source_column="Linear Burn Model", source_unit="%", target_unit="%", status="fallback"
        ))

    return out, mappings


def _detect_delimiter(lines: List[str], filename: str = "") -> str:
    """Detect whether tabular telemetry uses tab ('\\t'), semicolon (';'), or comma (',') separation."""
    lower_name = filename.lower()
    if lower_name.endswith((".tsv", ".msl")):
        # Verify tabs exist in non-empty lines
        tab_lines = [ln for ln in lines[:40] if ln.count("\t") >= 4]
        if tab_lines:
            return "\t"

    sample_lines = [
        ln for ln in lines[:85]
        if ln.strip() and not ln.lstrip().startswith(("#", "//", "["))
    ]
    if not sample_lines:
        return ","

    def count_unquoted(line: str, ch: str) -> int:
        cnt = 0
        in_q = False
        for c in line:
            if c == '"':
                in_q = not in_q
            elif c == ch and not in_q:
                cnt += 1
        return cnt

    # Evaluate across candidate tabular lines (middle/end of sample where data rows live)
    probe = sample_lines[-min(12, len(sample_lines)):]
    med_tabs = float(np.median([count_unquoted(ln, "\t") for ln in probe]))
    med_semis = float(np.median([count_unquoted(ln, ";") for ln in probe]))
    med_commas = float(np.median([count_unquoted(ln, ",") for ln in probe]))

    if med_tabs >= 4 and med_tabs >= med_commas and med_tabs >= med_semis:
        return "\t"
    if med_semis >= 4 and (
        med_semis >= med_commas
        or any(count_unquoted(ln, ";") >= 4 and count_unquoted(ln, ",") == 0 for ln in sample_lines[:15])
    ):
        return ";"
    return ","


def _split_delimited_line(line: str, delimiter: str) -> List[str]:
    return next(csv.reader([line], delimiter=delimiter))


def _parse_vbox_csv_text(text: str) -> Tuple[pd.DataFrame, Dict[str, str], bool]:
    lines = text.splitlines()
    col_idx = None
    unit_idx = None
    for i, line in enumerate(lines[:80]):
        s = line.strip()
        if s.lower() in ("[column name]", "[column names]"):
            col_idx = i + 1
        elif s.lower() in ("[unit]", "[units]", "[channel units]"):
            unit_idx = i + 1
    if col_idx is None:
        raise ValueError("Missing [Column name] section in VBOX CSV.")

    delim = _detect_delimiter(lines[col_idx:col_idx + 25])
    decimal_comma = delim == ";"
    cols = [c.strip() for c in _split_delimited_line(lines[col_idx].strip().rstrip(delim), delim)]
    units = []
    if unit_idx is not None and unit_idx < len(lines):
        units = [u.strip() for u in _split_delimited_line(lines[unit_idx].strip().rstrip(delim), delim)]
    units_map = {cols[i]: (units[i] if i < len(units) else "") for i in range(len(cols))}

    body_lines = [
        ln.rstrip().rstrip(delim)
        for ln in lines[col_idx + 1:]
        if ln.strip() and not ln.lstrip().startswith(("[", "#"))
    ]
    buf = io.StringIO("\n".join(body_lines))
    df = pd.read_csv(buf, sep=delim, names=cols, header=None, engine="c", low_memory=False, dtype=str if decimal_comma else None)
    return df, units_map, decimal_comma


def _parse_vbo_text(text: str) -> Tuple[pd.DataFrame, Dict[str, str]]:
    lines = text.splitlines()
    section = None
    cols: List[str] = []
    units: List[str] = []
    data_lines: List[str] = []

    for line in lines:
        s = line.strip()
        if not s:
            continue
        if s.startswith("[") and s.endswith("]"):
            section = s.lower()
            continue
        if section == "[column names]":
            cols.extend(s.split())
        elif section in ("[channel units]", "[units]"):
            units.extend(s.split())
        elif section == "[data]":
            data_lines.append(s)

    if not cols or not data_lines:
        raise ValueError("Invalid VBO file: missing [column names] or [data].")

    seen: Dict[str, int] = {}
    clean_cols: List[str] = []
    for i, c in enumerate(cols):
        name = c if c else f"col_{i}"
        if name in seen:
            seen[name] += 1
            name = f"{name}_{seen[name]}"
        else:
            seen[name] = 0
        clean_cols.append(name)

    units_map = {clean_cols[i]: (units[i] if i < len(units) else "") for i in range(len(clean_cols))}
    buf = io.StringIO("\n".join(data_lines))
    df = pd.read_csv(buf, sep=r"\s+", names=clean_cols, header=None, engine="c")
    return df, units_map


def _is_numeric_cell(val: str, decimal_comma: bool) -> bool:
    s = val.strip().strip('"').strip("'")
    if not s:
        return False
    if decimal_comma:
        s = s.replace(",", ".")
    try:
        float(s)
        return True
    except ValueError:
        # Check ISO / clock timestamp or DMS coordinate
        if re.match(r"^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}", s):
            return True
        if re.match(r"^\d{1,2}:\d{2}(:\d{2})?", s):
            return True
        if re.match(r"^[NSEWnsew]?\s*[+-]?\d+\s*[°dD]", s):
            return True
        return False


def _parse_motec_or_aim_or_generic_csv(
    text: str,
    filename: str,
) -> Tuple[str, pd.DataFrame, Dict[str, str], List[float], bool]:
    """Parse MoTeC i2 Pro, AiM RS2/RS3, Garmin Catalyst, RaceBox, RaceChrono, TrackAddict, Harry's, SoloStorm, Apex Pro, MegaSquirt .msl, or TSV/semicolon CSV."""
    lines = text.splitlines()
    head_text = "\n".join(lines[:45])
    head_lower = head_text.lower()
    lower_name = filename.lower()

    delimiter = _detect_delimiter(lines, filename)
    decimal_comma = delimiter == ";"

    platform = "Generic Motorsport CSV"
    if "motec" in head_lower or "i2 pro" in head_lower:
        platform = "MoTeC i2 Pro (CSV)"
    elif "aim csv" in head_lower or "racestudio" in head_lower or "beacon markers" in head_lower:
        platform = "AiM RaceStudio 3 (CSV)"
    elif "garmin" in head_lower or "catalyst" in head_lower or "garmin" in lower_name:
        platform = "Garmin Catalyst (OBD/CSV)"
    elif "racebox" in head_lower or "racebox" in lower_name:
        platform = "RaceBox Pro (CSV)"
    elif "racechrono" in head_lower or "racechrono" in lower_name:
        platform = "RaceChrono Pro (CSV)"
    elif "racerender" in head_lower or "trackaddict" in head_lower or "trackaddict" in lower_name:
        platform = "TrackAddict (CSV)"
    elif "harry" in head_lower or "laptimer" in head_lower:
        platform = "Harry's LapTimer (CSV)"
    elif "solostorm" in head_lower or "solostorm" in lower_name:
        platform = "SoloStorm (CSV)"
    elif "apex pro" in head_lower or "apexpro" in lower_name:
        platform = "Apex Pro (CSV)"
    elif "megasquirt" in head_lower or "tunerstudio" in head_lower or lower_name.endswith(".msl"):
        platform = "MegaSquirt / TunerStudio (MSL)"
    elif "haltech" in head_lower:
        platform = "Haltech NSP (CSV)"
    elif "link ecu" in head_lower or "g4x" in head_lower:
        platform = "Link ECU (CSV)"

    beacon_markers: List[float] = []
    header_row_idx: Optional[int] = None
    unit_row_idx: Optional[int] = None

    # Build set of all known normalized aliases for fast header recognition
    all_known_aliases = set()
    for aliases in CHANNEL_ALIASES.values():
        for a in aliases:
            all_known_aliases.add(a)
            all_known_aliases.add(_slug_col(a))

    parsed_top: List[Tuple[int, List[str]]] = []
    for idx, line in enumerate(lines[:85]):
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith(("#", "//")) or (delimiter != ";" and stripped.startswith(";")):
            low_c = stripped.lower()
            if "garmin" in low_c or "catalyst" in low_c:
                platform = "Garmin Catalyst (OBD/CSV)"
            elif "trackaddict" in low_c or "racerender" in low_c:
                platform = "TrackAddict (CSV)"
            continue

        row = _split_delimited_line(line, delimiter)
        row_clean = [c.strip().strip('"').strip("'") for c in row]
        if len(row_clean) >= 2 and row_clean[0].lower() == "beacon markers":
            is_euro_beacon = decimal_comma or (
                delimiter == ";" and any(re.match(r"^\d+,\d+$", c) for c in row_clean[1:] if c)
            )
            for cell in row_clean[1:]:
                if not cell:
                    continue
                tokens = re.split(r"[;\t\s]+", cell) if is_euro_beacon else re.split(r"[,;\t\s]+", cell)
                for tok in tokens:
                    tok_norm = tok.replace(",", ".").strip() if is_euro_beacon else tok.strip()
                    if not tok_norm:
                        continue
                    try:
                        val = float(tok_norm)
                        if val > 0:
                            beacon_markers.append(val)
                    except ValueError:
                        pass
        parsed_top.append((idx, row_clean))

    # Pass 1: Look for first row with >= 4 columns matching >= 2 known telemetry channel names
    for pos, (line_idx, row_clean) in enumerate(parsed_top):
        non_empty = [c for c in row_clean if c != ""]
        if len(non_empty) >= 4 and len(row_clean) >= 4:
            num_cells = sum(1 for c in non_empty[:8] if _is_numeric_cell(c, decimal_comma))
            if num_cells >= len(non_empty[:8]) * 0.5:
                continue
            matches = sum(
                1
                for c in non_empty
                if _norm_col(c) in all_known_aliases
                or _strip_trailing_units(_norm_col(c)) in all_known_aliases
                or _slug_col(_norm_col(c)) in all_known_aliases
            )
            if matches >= 2:
                header_row_idx = line_idx
                if pos + 1 < len(parsed_top):
                    next_line_idx, next_row = parsed_top[pos + 1]
                    next_non_empty = [x for x in next_row if x != ""]
                    next_nums = sum(1 for x in next_non_empty[:8] if _is_numeric_cell(x, decimal_comma))
                    if len(next_non_empty) > 0 and next_nums == 0:
                        unit_row_idx = next_line_idx
                break

    # Pass 2: Fallback for custom/obfuscated ECU column headers (>= 4 non-numeric headers followed by numeric data)
    if header_row_idx is None:
        for pos, (line_idx, row_clean) in enumerate(parsed_top):
            non_empty = [c for c in row_clean if c != ""]
            if len(non_empty) >= 4 and all(not _is_numeric_cell(c, decimal_comma) for c in non_empty[:6]):
                if pos + 1 < len(parsed_top):
                    n1_idx, n1_row = parsed_top[pos + 1]
                    n1_ne = [x for x in n1_row if x != ""]
                    n1_nums = sum(1 for x in n1_ne[:6] if _is_numeric_cell(x, decimal_comma))
                    if len(n1_ne) >= 4 and n1_nums >= min(3, len(n1_ne)):
                        header_row_idx = line_idx
                        break
                    if pos + 2 < len(parsed_top) and len(n1_ne) >= 3 and n1_nums == 0:
                        _, n2_row = parsed_top[pos + 2]
                        n2_ne = [x for x in n2_row if x != ""]
                        n2_nums = sum(1 for x in n2_ne[:6] if _is_numeric_cell(x, decimal_comma))
                        if len(n2_ne) >= 4 and n2_nums >= 3:
                            header_row_idx = line_idx
                            unit_row_idx = n1_idx
                            break

    if header_row_idx is None:
        header_row_idx = parsed_top[0][0] if parsed_top else 0

    cols_raw = _split_delimited_line(lines[header_row_idx].rstrip().rstrip(delimiter), delimiter)
    cols = [c.strip().strip('"').strip("'") for c in cols_raw]
    seen: Dict[str, int] = {}
    clean_cols: List[str] = []
    for i, c in enumerate(cols):
        name = c if c else f"col_{i}"
        if name in seen:
            seen[name] += 1
            name = f"{name}_{seen[name]}"
        else:
            seen[name] = 0
        clean_cols.append(name)

    units_map: Dict[str, str] = {}
    data_start = header_row_idx + 1
    if unit_row_idx is not None:
        u_raw = _split_delimited_line(lines[unit_row_idx], delimiter)
        for i, c in enumerate(clean_cols):
            units_map[c] = u_raw[i].strip().strip('"').strip("'") if i < len(u_raw) else ""
        data_start = unit_row_idx + 1

    # Skip any extra non-numeric sub-header rows (e.g., RaceChrono v3 source bus row: "gps,gps,obd,...")
    while data_start < min(len(lines), header_row_idx + 6):
        probe_ln = lines[data_start].strip()
        if not probe_ln or probe_ln.startswith(("#", "//")):
            data_start += 1
            continue
        probe_cells = [x.strip().strip('"') for x in _split_delimited_line(probe_ln, delimiter) if x.strip()]
        if probe_cells and sum(1 for x in probe_cells[:8] if _is_numeric_cell(x, decimal_comma)) == 0:
            data_start += 1
            continue
        break

    body_lines = []
    for ln in lines[data_start:]:
        s = ln.strip()
        if not s or s.startswith(("#", "//", "MARK ")) or (delimiter != ";" and s.startswith(";")):
            continue
        body_lines.append(ln.rstrip().rstrip(delimiter) if len(clean_cols) >= 5 else ln)

    body = "\n".join(body_lines)
    df = pd.read_csv(
        io.StringIO(body),
        sep=delimiter,
        names=clean_cols,
        header=None,
        engine="c",
        low_memory=False,
        on_bad_lines="skip",
        dtype=str if decimal_comma else None,
    )

    if platform == "Generic Motorsport CSV":
        colset = {c.lower() for c in clean_cols}
        if "gps_speed" in colset and "gps_latacc" in colset:
            platform = "AiM RaceStudio 3 (CSV)"
        elif "ground speed" in colset and "g force lat" in colset:
            platform = "MoTeC i2 Pro (CSV)"
        elif "speed (mph)" in colset and "elevation (ft)" in colset:
            platform = "Garmin Catalyst (OBD/CSV)"
        elif "gforcex" in colset and "lapdistance" in colset:
            platform = "RaceBox Pro (CSV)"
        elif "fragment_id" in colset or ("combined_acc" in colset and "device_update_rate" in colset):
            platform = "RaceChrono Pro (CSV)"
        elif "predicted lap time" in colset:
            platform = "TrackAddict (CSV)"
        elif "braketrigger" in colset or "avi sync time (s)" in colset or "dual antenna status" in colset:
            platform = "Racelogic VBOX (Circuit Tools CSV)"
        elif delimiter == "\t":
            platform = "Tab-Delimited Telemetry (TSV)"
        elif delimiter == ";":
            platform = "European Semicolon Telemetry (CSV)"

    return platform, df, units_map, beacon_markers, decimal_comma


def segment_continuous_session_into_laps(
    df: pd.DataFrame,
    beacon_markers: Optional[List[float]] = None,
) -> Dict[int, pd.DataFrame]:
    """Split a continuous multi-lap DataFrame into per-lap DataFrames using lap_col, AiM beacons, or GPS Start/Finish gate."""
    # 1. Explicit lap column (only when >= 2 distinct laps or single short lap, otherwise fall through if constant 0/1 over multi-lap stint)
    if "lap_col" in df.columns and df["lap_col"].notna().sum() > len(df) * 0.8:
        t_span = float(df["time_s"].iloc[-1] - df["time_s"].iloc[0]) if len(df) > 1 else 0.0
        rounded_laps = df["lap_col"].ffill().bfill().round().astype(int)
        if rounded_laps.nunique() >= 2 or t_span < 160.0:
            laps: Dict[int, pd.DataFrame] = {}
            for lap_val, grp in df.groupby(rounded_laps):
                if len(grp) >= 50:
                    g = grp.copy().reset_index(drop=True)
                    g["lap_dist_m"] = g["dist_m"] - g["dist_m"].iloc[0]
                    g["lap_time_s"] = g["time_s"] - g["time_s"].iloc[0]
                    laps[int(lap_val)] = g
            if len(laps) >= 1:
                return laps

    # 2. AiM Beacon Markers (timestamps in seconds)
    t = df["time_s"].to_numpy()
    t_rel = t - t[0]
    if beacon_markers and len(beacon_markers) >= 2:
        splits = [0.0] + sorted([b for b in beacon_markers if 5.0 < b < t_rel[-1] - 5.0]) + [t_rel[-1] + 1.0]
        laps = {}
        lap_num = 1
        for i in range(len(splits) - 1):
            mask = (t_rel >= splits[i]) & (t_rel < splits[i + 1])
            if np.sum(mask) >= 50:
                g = df.loc[mask].copy().reset_index(drop=True)
                g["lap_dist_m"] = g["dist_m"] - g["dist_m"].iloc[0]
                g["lap_time_s"] = g["time_s"] - g["time_s"].iloc[0]
                laps[lap_num] = g
                lap_num += 1
        if len(laps) >= 1:
            return laps

    # 3. GPS Start/Finish Gate Auto-Detection
    total_dur = t_rel[-1] if len(t_rel) > 1 else 0.0
    if total_dur < 160.0:
        g = df.copy().reset_index(drop=True)
        g["lap_dist_m"] = g["dist_m"] - g["dist_m"].iloc[0]
        g["lap_time_s"] = g["time_s"] - g["time_s"].iloc[0]
        return {1: g}

    lat = df["lat_deg"].to_numpy()
    lon = df["lon_deg"].to_numpy()
    lat0 = np.deg2rad(np.nanmean(lat))
    x = np.deg2rad(lon - np.nanmean(lon)) * 6371000.0 * np.cos(lat0)
    y = np.deg2rad(lat - np.nanmean(lat)) * 6371000.0

    # Pick anchor point at high speed (> 80 km/h) near 25% into the session to ensure on-track main straight
    anchor_idx = min(len(df) // 4, len(df) - 20)
    while anchor_idx < len(df) - 20 and df["velocity_kmh"].iloc[anchor_idx] < 80.0:
        anchor_idx += 1
    x0, y0 = x[anchor_idx], y[anchor_idx]
    vx = x[min(anchor_idx + 5, len(x) - 1)] - x[max(anchor_idx - 5, 0)]
    vy = y[min(anchor_idx + 5, len(y) - 1)] - y[max(anchor_idx - 5, 0)]
    v_norm = max(np.hypot(vx, vy), 1e-6)
    ux, uy = vx / v_norm, vy / v_norm

    dx = x - x0
    dy = y - y0
    dist_gate = np.hypot(dx, dy)
    along = dx * ux + dy * uy

    crossings = [0]
    last_t = -999.0
    for i in range(1, len(df)):
        if dist_gate[i] < 35.0 and along[i - 1] <= 0.0 and along[i] > 0.0:
            if t_rel[i] - last_t >= 55.0:
                if i > 30:
                    crossings.append(i)
                last_t = t_rel[i]
    crossings.append(len(df))

    laps = {}
    lap_num = 1
    for i in range(len(crossings) - 1):
        sub = df.iloc[crossings[i]:crossings[i + 1]].copy().reset_index(drop=True)
        if len(sub) >= 60:
            sub["lap_dist_m"] = sub["dist_m"] - sub["dist_m"].iloc[0]
            sub["lap_time_s"] = sub["time_s"] - sub["time_s"].iloc[0]
            laps[lap_num] = sub
            lap_num += 1
    return laps if laps else {1: df.assign(lap_dist_m=df["dist_m"] - df["dist_m"].iloc[0], lap_time_s=t_rel)}


def _parse_single_file_bytes(
    content: bytes,
    filename: str,
    channel_overrides: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Tuple[str, pd.DataFrame, List[ChannelMappingInfo], List[float]]:
    if not content:
        raise ValueError(f'Selected file "{filename}" is empty (0 bytes).')

    if is_xrk_or_xrz_bytes(content, filename):
        xrk_out = parse_xrk_bytes(content, filename)
        norm_df, mappings = _map_and_normalize_dataframe(
            xrk_out.df,
            xrk_out.units_map,
            is_vbo=False,
            decimal_comma=False,
            channel_overrides=channel_overrides,
        )
        plat = f"{xrk_out.platform} (Custom Mapped)" if channel_overrides else xrk_out.platform
        return plat, norm_df, mappings, xrk_out.beacon_markers

    text = decode_telemetry_bytes(content, filename)
    lower_name = filename.lower()
    first_chunk = text[:1600].lower()

    if lower_name.endswith(".vbo") or ("[column names]" in first_chunk and "[data]" in text[:8000].lower()):
        raw_df, units_map = _parse_vbo_text(text)
        norm_df, mappings = _map_and_normalize_dataframe(
            raw_df, units_map, is_vbo=True, decimal_comma=False, channel_overrides=channel_overrides
        )
        return "Racelogic VBOX (.VBO)", norm_df, mappings, []

    if "[column name]" in first_chunk:
        raw_df, units_map, dec_comma = _parse_vbox_csv_text(text)
        norm_df, mappings = _map_and_normalize_dataframe(
            raw_df, units_map, is_vbo=False, decimal_comma=dec_comma, channel_overrides=channel_overrides
        )
        return "Racelogic VBOX (CSV)", norm_df, mappings, []

    platform, raw_df, units_map, beacons, dec_comma = _parse_motec_or_aim_or_generic_csv(text, filename)
    norm_df, mappings = _map_and_normalize_dataframe(
        raw_df, units_map, is_vbo=False, decimal_comma=dec_comma, channel_overrides=channel_overrides
    )
    if channel_overrides:
        platform = f"{platform} (Custom Mapped)"
    return platform, norm_df, mappings, beacons


def _estimate_sample_rate(laps: Dict[int, pd.DataFrame]) -> float:
    dts = []
    for d in list(laps.values())[:5]:
        diffs = np.diff(d["time_s"].to_numpy())
        valid = diffs[(diffs > 0.004) & (diffs < 1.0)]
        if len(valid) > 10:
            dts.append(float(np.median(valid)))
    if not dts:
        return 10.0
    med_dt = float(np.median(dts))
    return round(1.0 / med_dt, 1)


def load_directory_session(dir_path: str, session_label: str = "VBOX0036-Race (Sonoma 34-Lap Session)") -> ParsedSession:
    files = sorted(
        [
            os.path.join(dir_path, f)
            for f in os.listdir(dir_path)
            if f.lower().endswith(SUPPORTED_UPLOAD_EXTS) and not f.startswith(".")
        ],
        key=lambda p: int(re.search(r"Lap\s*(\d+)", os.path.basename(p), re.I).group(1))
        if re.search(r"Lap\s*(\d+)", os.path.basename(p), re.I)
        else p,
    )
    if not files:
        raise ValueError(f"No telemetry files found in {dir_path}")

    laps: Dict[int, pd.DataFrame] = {}
    mappings: List[ChannelMappingInfo] = []
    platform = "Racelogic VBOX (CSV Session)"

    for idx, fp in enumerate(files):
        with open(fp, "rb") as f:
            plat, norm_df, maps, beacons = _parse_single_file_bytes(f.read(), os.path.basename(fp))
        if idx == 0:
            platform = plat
            mappings = maps
        m_lap = re.search(r"Lap\s*(\d+)", os.path.basename(fp), re.I)
        lap_num = int(m_lap.group(1)) if m_lap else (idx + 1)
        norm_df["lap_dist_m"] = norm_df["dist_m"] - norm_df["dist_m"].iloc[0]
        norm_df["lap_time_s"] = norm_df["time_s"] - norm_df["time_s"].iloc[0]
        laps[lap_num] = norm_df

    hz = _estimate_sample_rate(laps)
    return ParsedSession(
        session_label=session_label,
        detected_platform=platform,
        file_count=len(files),
        sample_rate_hz=hz,
        laps=laps,
        channel_mappings=mappings,
    )


def load_uploaded_bytes(
    content: bytes,
    filename: str,
    channel_overrides: Optional[Dict[str, Dict[str, Any]]] = None,
) -> ParsedSession:
    if filename.lower().endswith(".zip"):
        try:
            zf = zipfile.ZipFile(io.BytesIO(content))
        except zipfile.BadZipFile as exc:
            raise ValueError(f'File "{filename}" is not a valid ZIP archive.') from exc

        all_files = [
            n for n in zf.namelist()
            if not n.endswith("/")
            and "__MACOSX" not in n
            and not os.path.basename(n).startswith((".", "__"))
        ]
        member_names = [
            n for n in all_files
            if n.lower().endswith(SUPPORTED_UPLOAD_EXTS)
        ]
        if not member_names:
            bin_members = [n for n in all_files if os.path.splitext(n.lower())[1] in BINARY_LOGGER_HINTS]
            if bin_members:
                ext = os.path.splitext(bin_members[0].lower())[1]
                raise ValueError(
                    f'ZIP archive contains binary {ext.upper()} files ({os.path.basename(bin_members[0])}). '
                    f"Please export to CSV or VBO in {BINARY_LOGGER_HINTS[ext]} and upload again."
                )
            raise ValueError(
                "ZIP archive contains no supported telemetry logs (.csv, .vbo, .xrk, .xrz, .tsv, .msl, .txt)."
            )

        member_names.sort(
            key=lambda n: (0, int(re.search(r"Lap\s*(\d+)", os.path.basename(n), re.I).group(1)), n)
            if re.search(r"Lap\s*(\d+)", os.path.basename(n), re.I)
            else (1, 0, n)
        )

        if len(member_names) == 1:
            inner = member_names[0]
            sess = load_uploaded_bytes(
                zf.read(inner), os.path.basename(inner), channel_overrides=channel_overrides
            )
            sess.session_label = os.path.splitext(os.path.basename(filename))[0]
            return sess

        laps: Dict[int, pd.DataFrame] = {}
        mappings: List[ChannelMappingInfo] = []
        platform = "Racelogic VBOX (ZIP Archive)"
        auto_lap = 1
        for idx, member in enumerate(member_names):
            plat, norm_df, maps, beacons = _parse_single_file_bytes(
                zf.read(member), os.path.basename(member), channel_overrides=channel_overrides
            )
            if idx == 0:
                platform = f"{plat} Archive"
                mappings = maps
            m_lap = re.search(r"Lap\s*(\d+)", os.path.basename(member), re.I)
            dur_s = float(norm_df["time_s"].iloc[-1] - norm_df["time_s"].iloc[0]) if len(norm_df) > 1 else 0.0
            if not m_lap and dur_s >= 160.0:
                segs = segment_continuous_session_into_laps(norm_df, beacon_markers=beacons)
                for seg_df in segs.values():
                    if len(seg_df) >= 40:
                        laps[auto_lap] = seg_df
                        auto_lap += 1
            else:
                lap_num = int(m_lap.group(1)) if m_lap else auto_lap
                auto_lap = max(auto_lap, lap_num + 1)
                if len(norm_df) >= 40:
                    norm_df["lap_dist_m"] = norm_df["dist_m"] - norm_df["dist_m"].iloc[0]
                    norm_df["lap_time_s"] = norm_df["time_s"] - norm_df["time_s"].iloc[0]
                    laps[lap_num] = norm_df

        if not laps:
            raise ValueError("No valid telemetry laps (>= 40 samples) found inside ZIP archive.")

        hz = _estimate_sample_rate(laps)
        return ParsedSession(
            session_label=os.path.splitext(os.path.basename(filename))[0],
            detected_platform=platform,
            file_count=len(member_names),
            sample_rate_hz=hz,
            laps=laps,
            channel_mappings=mappings,
        )

    # Single file (.csv, .vbo, .tsv, .msl, .txt)
    platform, norm_df, mappings, beacons = _parse_single_file_bytes(
        content, filename, channel_overrides=channel_overrides
    )
    laps = segment_continuous_session_into_laps(norm_df, beacon_markers=beacons)
    hz = _estimate_sample_rate(laps)
    return ParsedSession(
        session_label=os.path.splitext(os.path.basename(filename))[0],
        detected_platform=platform,
        file_count=1,
        sample_rate_hz=hz,
        laps=laps,
        channel_mappings=mappings,
    )
