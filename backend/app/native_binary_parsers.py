"""Native binary telemetry parsers for MoTeC .LD (+.LDX) and iRacing .IBT logs.

Mirrors frontend/src/nativeBinaryParsers.ts 1-to-1 alongside xrk_parser.py (.XRK/.XRZ/.ZRK).
"""

from __future__ import annotations

import math
import re
import struct
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from .xrk_parser import XrkParseOutput, is_xrk_or_xrz_bytes, parse_xrk_bytes


def _null_term_str(buf: bytes, start: int, end: int) -> str:
    chunk = buf[max(0, start) : min(end, len(buf))]
    nul = chunk.find(b"\x00")
    if nul >= 0:
        chunk = chunk[:nul]
    return chunk.decode("latin-1", errors="ignore").strip()


# ============================================================================
# 1. MoTeC .LD (+ .LDX XML Sidecar) Native Binary Parser
# ============================================================================


def has_motec_ld_magic(buf: bytes) -> bool:
    if len(buf) < 128:
        return False
    marker = struct.unpack_from("<I", buf, 0)[0]
    if marker != 0x40:
        return False
    meta_ptr, data_ptr = struct.unpack_from("<II", buf, 8)
    return 64 <= meta_ptr and meta_ptr + 84 <= len(buf) and meta_ptr <= data_ptr <= len(buf)


def is_motec_ld_bytes(buf: bytes, filename: str = "") -> bool:
    if has_motec_ld_magic(buf):
        return True
    return filename.lower().endswith(".ld") and len(buf) >= 128 and buf[0] == 0x40


def parse_motec_ldx_beacons(ldx_bytes: bytes, max_duration_sec: Optional[float] = None) -> List[float]:
    try:
        xml = ldx_bytes.decode("utf-8", errors="ignore")
        raw_times: List[float] = []
        for m in re.finditer(r"<Marker\b[^>]*>", xml, flags=re.IGNORECASE):
            tag = m.group(0)
            tm_type = re.search(r'(?:Type|ClassName)\s*=\s*["\']([^"\']+)["\']', tag, flags=re.IGNORECASE)
            if tm_type and not re.search(r"bcn|beacon|lap", tm_type.group(1), flags=re.IGNORECASE):
                continue
            tm_time = re.search(
                r'\bTime\s*=\s*["\']([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)["\']',
                tag,
                flags=re.IGNORECASE,
            )
            if tm_time:
                v = float(tm_time.group(1))
                if math.isfinite(v) and v >= 0.0:
                    raw_times.append(v)
        if not raw_times:
            return []
        raw_times.sort()
        max_t = raw_times[-1]
        scale = (
            1e-6
            if (max_duration_sec and max_duration_sec > 0 and max_t > max_duration_sec * 50.0)
            or max_t > 100000.0
            else 1.0
        )
        beacons: List[float] = []
        for rt in raw_times:
            ts = rt * scale
            if not beacons or ts - beacons[-1] >= 15.0:
                beacons.append(ts)
        return beacons
    except Exception:
        return []


def _parse_motec_date_utc_iso(date_str: str, time_str: str) -> Optional[str]:
    d_clean = date_str.strip()
    t_clean = time_str.strip()
    if not d_clean:
        return None

    m_ymd = re.match(r"^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$", d_clean)
    m_dmy = re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$", d_clean)
    if m_ymd:
        yyyy, mm, dd = int(m_ymd.group(1)), int(m_ymd.group(2)), int(m_ymd.group(3))
    elif m_dmy:
        dd, mm, yyyy = int(m_dmy.group(1)), int(m_dmy.group(2)), int(m_dmy.group(3))
        if yyyy < 100:
            yyyy += 2000
    else:
        return None

    if not (1990 <= yyyy <= 2100 and 1 <= mm <= 12 and 1 <= dd <= 31):
        return None

    hh, mi, ss = 12, 0, 0
    m_tm = re.match(r"^(\d{1,2}):(\d{2})(?::(\d{2}))?", t_clean)
    if m_tm:
        hh = min(23, max(0, int(m_tm.group(1))))
        mi = min(59, max(0, int(m_tm.group(2))))
        ss = min(59, max(0, int(m_tm.group(3)))) if m_tm.group(3) else 0

    return f"{yyyy:04d}-{mm:02d}-{dd:02d}T{hh:02d}:{mi:02d}:{ss:02d}Z"


def parse_motec_ld_bytes(
    raw_bytes: bytes,
    filename: str = "",
    companion_ldx_bytes: Optional[bytes] = None,
) -> XrkParseOutput:
    if not has_motec_ld_magic(raw_bytes):
        raise ValueError(
            f'File "{filename or "session.ld"}" is not an unencrypted standard MoTeC .LD binary log '
            f"(or uses encrypted MoTeC Pro M1/T2 security). Please export the session to .CSV in MoTeC i2 Pro and upload again."
        )

    meta_ptr = struct.unpack_from("<I", raw_bytes, 8)[0]
    event_ptr = struct.unpack_from("<I", raw_bytes, 36)[0]

    date_str = _null_term_str(raw_bytes, 94, 110) if len(raw_bytes) >= 414 else ""
    time_str = _null_term_str(raw_bytes, 126, 142) if len(raw_bytes) >= 414 else ""
    driver = _null_term_str(raw_bytes, 158, 222) if len(raw_bytes) >= 414 else ""
    vehicle = _null_term_str(raw_bytes, 222, 286) if len(raw_bytes) >= 414 else ""
    venue = _null_term_str(raw_bytes, 350, 414) if len(raw_bytes) >= 414 else ""

    if event_ptr > 0 and event_ptr + 1154 <= len(raw_bytes):
        venue_ptr = struct.unpack_from("<H", raw_bytes, event_ptr + 1152)[0]
        if venue_ptr > 0 and venue_ptr + 64 <= len(raw_bytes):
            ev_venue = _null_term_str(raw_bytes, venue_ptr, venue_ptr + 64)
            if not venue and ev_venue:
                venue = ev_venue
            if venue_ptr + 1100 <= len(raw_bytes):
                veh_ptr = struct.unpack_from("<H", raw_bytes, venue_ptr + 1098)[0]
                if veh_ptr > 0 and veh_ptr + 260 <= len(raw_bytes):
                    v_id = _null_term_str(raw_bytes, veh_ptr, veh_ptr + 64)
                    v_type = _null_term_str(raw_bytes, veh_ptr + 196, veh_ptr + 228)
                    if not vehicle:
                        vehicle = v_type or v_id

    decoded_chans: List[Tuple[str, str, int, bool, np.ndarray]] = []
    visited = set()
    cur = meta_ptr

    while cur > 0 and cur + 84 <= len(raw_bytes) and len(visited) < 2048:
        if cur in visited:
            break
        visited.add(cur)

        (
            _prev_ptr,
            next_ptr,
            ch_data_ptr,
            n_data,
            _cnt,
            dtype_a,
            dtype_sz,
            freq_raw,
            shift,
            mul,
            scale,
            dec,
        ) = struct.unpack_from("<IIIIHHHHhhhh", raw_bytes, cur)

        long_name = _null_term_str(raw_bytes, cur + 32, cur + 64)
        if next_ptr > cur and next_ptr - cur == 116:
            short_name = ""
            unit = _null_term_str(raw_bytes, cur + 64, cur + 76)
        else:
            short_name = _null_term_str(raw_bytes, cur + 64, cur + 72)
            unit = _null_term_str(raw_bytes, cur + 72, cur + 84)
        name = long_name or short_name
        freq_hz = freq_raw if freq_raw > 0 else 10

        np_dtype = None
        elem_bytes = 0
        if dtype_a == 0x07:
            if dtype_sz == 2:
                np_dtype, elem_bytes = np.dtype("<e"), 2
            elif dtype_sz == 4:
                np_dtype, elem_bytes = np.dtype("<f4"), 4
        elif dtype_a == 0x08 and dtype_sz == 8:
            np_dtype, elem_bytes = np.dtype("<f8"), 8
        elif dtype_a in (0, 1, 2, 3, 5):
            if dtype_sz == 1:
                np_dtype, elem_bytes = np.dtype("<i1"), 1
            elif dtype_sz == 2:
                np_dtype, elem_bytes = np.dtype("<i2"), 2
            elif dtype_sz == 4:
                np_dtype, elem_bytes = np.dtype("<i4"), 4

        if name and np_dtype is not None and elem_bytes > 0 and n_data > 0 and ch_data_ptr + elem_bytes <= len(raw_bytes):
            avail_count = min(n_data, (len(raw_bytes) - ch_data_ptr) // elem_bytes)
            if avail_count > 0:
                raw_arr = np.frombuffer(
                    raw_bytes, dtype=np_dtype, count=avail_count, offset=ch_data_ptr
                ).astype(np.float64)
                eff_scale = 1.0 if scale == 0 else float(scale)
                eff_mul = 1.0 if mul == 0 else float(mul)
                dec_factor = 1.0 if dec == 0 else math.pow(10.0, -dec)
                vals = ((raw_arr / eff_scale) * dec_factor + float(shift)) * eff_mul

                low_name = name.lower()
                if ("lat" in low_name or "lon" in low_name) and "acc" not in low_name and "g " not in low_name:
                    finite_abs = np.abs(vals[np.isfinite(vals)])
                    if len(finite_abs) > 0:
                        max_abs = float(np.max(finite_abs))
                        if 360.0 < max_abs <= 1.8e9:
                            vals = vals * 1e-7

                is_discrete = bool(
                    re.search(r"\b(gear|lap|beacon|sats|satellites)\b", low_name)
                    or unit.lower() == "gear"
                )
                decoded_chans.append((name, unit, freq_hz, is_discrete, vals))

        cur = next_ptr

    if not decoded_chans:
        raise ValueError(
            f'File "{filename or "session.ld"}" contains no readable MoTeC .LD channels '
            f"(encrypted MoTeC M1/Pro logs must be exported to .CSV in MoTeC i2 Pro)."
        )

    max_dur_s = 0.0
    speed_or_gps_hz = 0
    for name, _unit, freq_hz, _disc, vals in decoded_chans:
        dur = len(vals) / max(1, freq_hz)
        if dur > max_dur_s:
            max_dur_s = dur
        if re.search(r"speed|vel|lat|lon", name, flags=re.IGNORECASE) and 5 <= freq_hz <= 50:
            if freq_hz > speed_or_gps_hz:
                speed_or_gps_hz = freq_hz

    base_hz = min(25, max(10, speed_or_gps_hz)) if speed_or_gps_hz > 0 else 20
    row_count = min(250000, max(2, int(round(max_dur_s * base_hz))))
    time_col = np.arange(row_count, dtype=np.float64) / float(base_hz)

    col_dict: Dict[str, np.ndarray] = {"Time": time_col}
    units_map: Dict[str, str] = {"Time": "s"}
    seen_lower = {"time"}
    beacon_chan: Optional[Tuple[int, np.ndarray]] = None

    for name, unit, freq_hz, is_discrete, vals in decoded_chans:
        low = name.lower()
        if beacon_chan is None and low in ("beacon", "lap beacon", "beacon_marker"):
            beacon_chan = (freq_hz, vals)

        col_name = name
        dedup = 2
        while col_name.lower() in seen_lower:
            col_name = f"{name}_{dedup}"
            dedup += 1
        seen_lower.add(col_name.lower())

        n_src = len(vals)
        if n_src == 1:
            resampled = np.full(row_count, vals[0], dtype=np.float64)
        else:
            pos = time_col * float(freq_hz)
            if is_discrete:
                idx = np.clip(np.rint(pos).astype(np.int64), 0, n_src - 1)
                resampled = vals[idx]
            else:
                src_x = np.arange(n_src, dtype=np.float64)
                resampled = np.interp(pos, src_x, vals)

        col_dict[col_name] = resampled
        units_map[col_name] = unit

    beacon_markers: List[float] = []
    if companion_ldx_bytes:
        beacon_markers = parse_motec_ldx_beacons(companion_ldx_bytes, max_dur_s)
    if not beacon_markers and beacon_chan is not None:
        b_freq, b_vals = beacon_chan
        for i in range(1, len(b_vals)):
            if b_vals[i] > 0.5 >= b_vals[i - 1]:
                ts = i / float(max(1, b_freq))
                if not beacon_markers or ts - beacon_markers[-1] >= 15.0:
                    beacon_markers.append(ts)

    df = pd.DataFrame(col_dict)
    return XrkParseOutput(
        platform="MoTeC i2 Pro (.LD)",
        df=df,
        units_map=units_map,
        beacon_markers=beacon_markers,
        metadata={
            "vehicle": vehicle,
            "track": venue,
            "racer": driver,
            "utc_iso": _parse_motec_date_utc_iso(date_str, time_str),
        },
    )


# ============================================================================
# 2. iRacing (.IBT) Native Binary Telemetry Parser
# ============================================================================


def has_iracing_ibt_magic(buf: bytes) -> bool:
    if len(buf) < 144:
        return False
    ver, _status, tick_rate, _upd, info_len, info_off, num_vars, var_off, _nbuf, buf_len = (
        struct.unpack_from("<iiiiiiiiii", buf, 0)
    )
    if ver not in (1, 2) or not (1 <= tick_rate <= 1000):
        return False
    buf_off = struct.unpack_from("<i", buf, 52)[0]
    return (
        info_len >= 0
        and info_off >= 112
        and info_off + info_len <= len(buf)
        and 1 <= num_vars <= 4096
        and var_off >= 112
        and var_off + num_vars * 144 <= len(buf)
        and 4 <= buf_len <= 65536
        and 112 <= buf_off < len(buf)
    )


def is_iracing_ibt_bytes(buf: bytes, filename: str = "") -> bool:
    return has_iracing_ibt_magic(buf)


def parse_iracing_ibt_bytes(raw_bytes: bytes, filename: str = "") -> XrkParseOutput:
    if not has_iracing_ibt_magic(raw_bytes):
        raise ValueError(
            f'File "{filename or "telemetry.ibt"}" does not have a valid iRacing .IBT binary header.'
        )

    _ver, _status, tick_rate, _upd, info_len, info_off, num_vars, var_off, _nbuf, buf_len = (
        struct.unpack_from("<iiiiiiiiii", raw_bytes, 0)
    )
    buf_off = struct.unpack_from("<i", raw_bytes, 52)[0]
    start_epoch = struct.unpack_from("<q", raw_bytes, 112)[0]
    disk_recs = struct.unpack_from("<i", raw_bytes, 140)[0]

    utc_iso: Optional[str] = None
    if 946684800 < start_epoch < 4102444800:
        utc_iso = datetime.fromtimestamp(start_epoch, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    avail_recs = (len(raw_bytes) - buf_off) // buf_len
    total_recs = min(disk_recs, avail_recs) if disk_recs > 0 else avail_recs
    if total_recs < 5:
        raise ValueError(
            f'File "{filename or "telemetry.ibt"}" contains fewer than 5 recorded telemetry ticks.'
        )

    vehicle = ""
    venue = ""
    if info_len > 0:
        yaml_txt = raw_bytes[info_off : info_off + info_len].decode("latin-1", errors="ignore")
        m_trk = re.search(r"^\s*TrackDisplayName:\s*(.+)$", yaml_txt, flags=re.MULTILINE)
        if m_trk:
            venue = m_trk.group(1).strip().strip("\"'")
        m_drv = re.search(r"^\s*DriverCarIdx:\s*(\d+)", yaml_txt, flags=re.MULTILINE)
        if m_drv:
            car_idx = m_drv.group(1)
            m_car = re.search(
                rf"-\s*CarIdx:\s*{car_idx}\b[\s\S]*?CarScreenName:\s*([^\r\n]+)",
                yaml_txt,
                flags=re.MULTILINE,
            )
            if m_car:
                vehicle = m_car.group(1).strip().strip("\"'")

    stride = max(1, int(round(tick_rate / 20.0))) if tick_rate > 25 else 1
    rec_indices = np.arange(0, total_recs, stride, dtype=np.int64)

    col_dict: Dict[str, np.ndarray] = {}
    units_map: Dict[str, str] = {}

    type_map = {
        1: (np.dtype("?"), 1),
        2: (np.dtype("<i4"), 4),
        3: (np.dtype("<u4"), 4),
        4: (np.dtype("<f4"), 4),
        5: (np.dtype("<f8"), 8),
    }

    row_buf = np.frombuffer(
        raw_bytes, dtype=np.uint8, count=total_recs * buf_len, offset=buf_off
    ).reshape(total_recs, buf_len)[rec_indices]

    for i in range(num_vars):
        base = var_off + i * 144
        v_type, v_offset, v_count = struct.unpack_from("<iii", raw_bytes, base)
        if v_count != 1 or v_type not in type_map:
            continue
        np_dt, elem_sz = type_map[v_type]
        if v_offset < 0 or v_offset + elem_sz > buf_len:
            continue
        name = _null_term_str(raw_bytes, base + 16, base + 48)
        unit = _null_term_str(raw_bytes, base + 112, base + 144)
        if not name:
            continue

        sub_bytes = np.ascontiguousarray(row_buf[:, v_offset : v_offset + elem_sz])
        vals = sub_bytes.view(np_dt).reshape(-1).astype(np.float64)

        low_name = name.lower()
        out_unit = unit
        if unit == "rad" and "steer" in low_name:
            vals = vals * (180.0 / math.pi)
            out_unit = "deg"
        elif unit in ("m/s^2", "m/s2") and "accel" in low_name:
            vals = vals / 9.80665
            out_unit = "g"
        elif unit == "revs/min":
            out_unit = "rpm"
        elif low_name in ("throttle", "brake", "clutch", "fuellevelpct") and unit in ("%", ""):
            vals = vals * 100.0
            out_unit = "%"

        col_dict[name] = vals
        units_map[name] = out_unit

    df = pd.DataFrame(col_dict)
    return XrkParseOutput(
        platform="iRacing Telemetry (.IBT)",
        df=df,
        units_map=units_map,
        beacon_markers=[],
        metadata={"vehicle": vehicle, "track": venue, "utc_iso": utc_iso},
    )


# ============================================================================
# 3. Unified Native Binary Telemetry Dispatch
# ============================================================================


def is_supported_binary_telemetry_bytes(raw_bytes: bytes, filename: str = "") -> bool:
    return (
        is_xrk_or_xrz_bytes(raw_bytes, filename)
        or is_motec_ld_bytes(raw_bytes, filename)
        or is_iracing_ibt_bytes(raw_bytes, filename)
    )


def parse_supported_binary_telemetry_bytes(
    raw_bytes: bytes,
    filename: str = "",
    companion_ldx_bytes: Optional[bytes] = None,
) -> XrkParseOutput:
    lower = filename.lower()
    if has_iracing_ibt_magic(raw_bytes) or lower.endswith(".ibt"):
        return parse_iracing_ibt_bytes(raw_bytes, filename)
    if has_motec_ld_magic(raw_bytes) or lower.endswith(".ld"):
        return parse_motec_ld_bytes(raw_bytes, filename, companion_ldx_bytes)
    return parse_xrk_bytes(raw_bytes, filename)
