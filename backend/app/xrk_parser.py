"""Native binary parser for AiM RaceStudio 2/3 .XRK and zlib-compressed .XRZ telemetry logs.

Implements 1:1 wire-format parity with frontend/src/xrkParser.ts:
- Header framing (<hTOK + len + ver + '>' + payload + '<' + TOK + u16_sum + '>')
- Recursive <hCNF> and <hENF> configuration containers
- <hCHS> (112-byte channel definitions) & <hGRP> (grouped sample frames)
- Data frames: (G (group), (S (single), (M (burst), and (c (V1/V2/V3 expansion channels)
- <hGPS> / <hGPS1> 56-byte u-blox NAV-SOL ECEF position & velocity records + <hGNFI> clock reference
- 16-bit timecode rollover unwrap + 65,533 ms GPS firmware overflow gap correction
- Vermeille (2003) closed-form ECEF -> WGS-84 (lat, lon, alt) & ENU heading/lateral-G derivation
- <hLAP> lap boundary extraction (with dedup and single-lap gap inference)
- Automatic calibration of uncalibrated CAN kickdown-stop pedal channels (e.g. BMW MS45 PEDAL_POSITION)
"""

from __future__ import annotations

import io
import math
import os
import struct
import zipfile
import zlib
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set, Tuple

import numpy as np
import pandas as pd

# Unit lookup: (unit_byte & 0x7F) -> unit string
XRK_UNIT_MAP: Dict[int, str] = {
    0: "",
    1: "%",
    2: "%/s",
    3: "g",
    4: "deg",
    5: "deg/s",
    6: "#",
    7: "Coord",
    8: "m",
    9: "Hz",
    10: "kg/s",
    11: "#",
    12: "mm",
    13: "kW",
    14: "bar",
    15: "rpm",
    16: "km/h",
    17: "C",
    18: "ms",
    19: "Nm",
    20: "km/h",
    21: "mV",
    22: "l",
    23: "l*Lap",
    24: "l/s",
    25: "Date",
    26: "ms",
    27: "A",
    28: "%",
    29: "rpm/s",
    30: "lambda",
    31: "gear",
    32: "V",
    33: "%",
    34: "l/hkm",
    35: "km/l",
    36: "ft/s2",
    37: "mG",
    38: "krpm",
    43: "kg",
}

# Decoder lookup: decoder_type -> (byte_size, interpolate)
XRK_DECODER_INFO: Dict[int, Tuple[int, bool]] = {
    0: (4, False),
    1: (2, True),
    3: (4, False),
    4: (2, False),
    6: (4, True),
    8: (4, False),
    11: (2, False),
    12: (4, False),
    13: (1, False),
    15: (2, False),
    20: (2, True),
    22: (4, False),
    24: (4, False),
    26: (4, False),
    27: (4, False),
    31: (4, False),
    32: (4, False),
    33: (4, False),
    37: (4, False),
    38: (4, False),
    39: (4, False),
}

INT32_DECODERS: Set[int] = {0, 3, 8, 12, 22, 24, 26, 27, 31, 32, 33, 37, 38, 39}

GPS_EPOCH_UNIX = 315964800.0  # 1980-01-06T00:00:00Z
GPS_LEAP_SECONDS = 18.0

OVERFLOW_BUG_MS = 65533
OVERFLOW_GAP_MIN = 60000
OVERFLOW_GAP_MAX = 70000


@dataclass
class XrkParseOutput:
    platform: str
    df: pd.DataFrame
    units_map: Dict[str, str]
    beacon_markers: List[float]
    metadata: Dict[str, Any]


def _nullterm_str(raw: bytes) -> str:
    zero_idx = raw.find(0)
    if zero_idx >= 0:
        raw = raw[:zero_idx]
    return raw.decode("latin-1", errors="replace").strip()


def _has_xrk_magic(buf: bytes) -> bool:
    limit = min(len(buf), 512)
    idx = buf.find(b"<h", 0, limit)
    while idx >= 0 and idx + 12 <= len(buf):
        if buf[idx + 11] == 0x3E:
            tok = buf[idx + 2 : idx + 6]
            if all(32 <= b <= 126 or b == 0 for b in tok):
                return True
        idx = buf.find(b"<h", idx + 2, limit)
    return False


def _looks_like_zlib(buf: bytes) -> bool:
    if len(buf) < 16:
        return False
    b0, b1 = buf[0], buf[1]
    if b0 != 0x78:
        return False
    return ((b0 << 8) | b1) % 31 == 0


def _looks_like_gzip(buf: bytes) -> bool:
    return len(buf) >= 18 and buf[0] == 0x1F and buf[1] == 0x8B and buf[2] == 0x08


def _looks_like_pkzip(buf: bytes) -> bool:
    return len(buf) >= 4 and buf[0] == 0x50 and buf[1] == 0x4B and buf[2] in (0x03, 0x05, 0x07)


def decompress_xrz_if_needed(
    raw_bytes: bytes, filename: str = "", depth: int = 0
) -> Tuple[bytes, bool]:
    """Return (uncompressed_xrk_bytes, was_compressed). Raises ValueError on corrupt .xrz/.zrk."""
    if _has_xrk_magic(raw_bytes):
        return raw_bytes, False

    lower_name = filename.lower()
    is_aim_compressed = lower_name.endswith((".xrz", ".zrk"))

    if depth < 2 and _looks_like_pkzip(raw_bytes):
        try:
            with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
                for member in zf.namelist():
                    base = os.path.basename(member).strip()
                    if member.endswith("/") or "__MACOSX" in member or not base or base.startswith((".", "__")):
                        continue
                    eb = zf.read(member)
                    if not eb:
                        continue
                    try:
                        inner_data, _ = decompress_xrz_if_needed(eb, base, depth + 1)
                        if _has_xrk_magic(inner_data):
                            return inner_data, True
                    except ValueError:
                        continue
        except zipfile.BadZipFile:
            pass

    if _looks_like_gzip(raw_bytes):
        try:
            decomp_gz = zlib.decompress(raw_bytes, zlib.MAX_WBITS | 32)
            if _has_xrk_magic(decomp_gz):
                return decomp_gz, True
        except zlib.error:
            pass

    if _looks_like_zlib(raw_bytes) or is_aim_compressed or lower_name.endswith(".xrk"):
        for wbits in (zlib.MAX_WBITS, -zlib.MAX_WBITS, zlib.MAX_WBITS | 32):
            try:
                decomp = zlib.decompress(raw_bytes, wbits)
                if _has_xrk_magic(decomp):
                    return decomp, True
            except zlib.error:
                continue
        if len(raw_bytes) > 2:
            try:
                decomp_raw = zlib.decompress(raw_bytes[2:], -zlib.MAX_WBITS)
                if _has_xrk_magic(decomp_raw):
                    return decomp_raw, True
            except zlib.error:
                pass
        if is_aim_compressed:
            raise ValueError(
                f"File '{filename}' could not be decompressed as a valid AiM .XRZ/.ZRK telemetry archive."
            )

    return raw_bytes, False


def is_xrk_or_xrz_bytes(raw_bytes: bytes, filename: str = "") -> bool:
    lower_name = filename.lower()
    if lower_name.endswith((".xrk", ".xrz", ".zrk")):
        return True
    if _has_xrk_magic(raw_bytes):
        return True
    if _looks_like_gzip(raw_bytes):
        try:
            d = zlib.decompressobj(zlib.MAX_WBITS | 32)
            head = d.decompress(raw_bytes[:4096], 512)
            return _has_xrk_magic(head)
        except zlib.error:
            return False
    if _looks_like_zlib(raw_bytes):
        try:
            d = zlib.decompressobj()
            head = d.decompress(raw_bytes[:4096], 512)
            return _has_xrk_magic(head)
        except zlib.error:
            return False
    return False


def _decode_gear_lookup(val: int) -> float:
    if val == 0x4E:
        return 0.0
    if 0x31 <= val <= 0x36:
        return float(val - 0x30)
    return float(val)


def _decode_manual_gear(raw: bytes) -> float:
    if len(raw) < 8:
        return 0.0
    v = struct.unpack_from("<Q", raw, 0)[0]
    if (v & 0x80000) != 0:
        return 0.0
    return float((v >> 16) & 7)


def _decode_sample(dec_type: int, raw: bytes, is_manual_gear: bool = False) -> float:
    if is_manual_gear:
        return _decode_manual_gear(raw)
    if dec_type in INT32_DECODERS:
        return float(struct.unpack_from("<i", raw, 0)[0]) if len(raw) >= 4 else math.nan
    if dec_type == 1:
        return float(struct.unpack_from("<H", raw, 0)[0]) if len(raw) >= 2 else math.nan
    if dec_type in (4, 11):
        return float(struct.unpack_from("<h", raw, 0)[0]) if len(raw) >= 2 else math.nan
    if dec_type == 6:
        return float(struct.unpack_from("<f", raw, 0)[0]) if len(raw) >= 4 else math.nan
    if dec_type == 13:
        return float(raw[0]) if len(raw) >= 1 else math.nan
    if dec_type == 15:
        return _decode_gear_lookup(struct.unpack_from("<H", raw, 0)[0]) if len(raw) >= 2 else math.nan
    if dec_type == 20:
        return float(struct.unpack_from("<e", raw, 0)[0]) if len(raw) >= 2 else math.nan
    return math.nan


def _fix_gps_timecodes_inplace(tc: np.ndarray) -> None:
    """Unwrap 16-bit logger timecode rollovers if any GPS timestamp steps backwards."""
    if len(tc) < 2:
        return
    if not np.any(np.diff(tc) < 0):
        return
    for i in range(1, len(tc)):
        diff16 = (int(tc[i]) - int(tc[i - 1])) & 0xFFFF
        delta = (diff16 ^ 0x8000) - 0x8000
        tc[i] = int(tc[i - 1]) + delta


def _detect_and_apply_gps_gap_corrections(
    gps_tc: np.ndarray,
    gnfi_tc: np.ndarray,
    non_gps_max_end: Optional[int],
    expected_dt_ms: float,
) -> np.ndarray:
    """Correct 65,533 ms logger firmware 16-bit overflow jumps in GPS timestamps."""
    if len(gps_tc) < 2:
        return gps_tc
    out = gps_tc.astype(np.int64, copy=True)
    gap_thresh = expected_dt_ms * 10.0
    dts = np.diff(out)
    gap_indices = np.where(dts > gap_thresh)[0]
    if len(gap_indices) == 0:
        return out

    corrections: List[Tuple[int, int]] = []

    # Method 1: GNFI internal clock reference
    if len(gnfi_tc) >= 2:
        offset = int(out[-1]) - int(gnfi_tc[-1])
        if OVERFLOW_BUG_MS - 5000 <= offset <= OVERFLOW_BUG_MS + 5000:
            largest_pos = int(gap_indices[np.argmax(dts[gap_indices])])
            gap_size = int(dts[largest_pos])
            corr = (
                gap_size - int(expected_dt_ms)
                if (OVERFLOW_BUG_MS - 5000 <= gap_size <= OVERFLOW_BUG_MS + 5000)
                else OVERFLOW_BUG_MS
            )
            corrections.append((int(out[largest_pos]), corr))

    # Method 2: Direct ~65,533 ms gap
    if not corrections:
        for g_idx in gap_indices:
            gap_size = int(dts[g_idx])
            if OVERFLOW_GAP_MIN <= gap_size <= OVERFLOW_GAP_MAX:
                corrections.append((int(out[g_idx]), gap_size - int(expected_dt_ms)))

    # Method 3: Indirect comparison against non-GPS max channel end time
    if not corrections and non_gps_max_end is not None:
        end_offset = int(out[-1]) - int(non_gps_max_end)
        if OVERFLOW_GAP_MIN <= end_offset <= OVERFLOW_GAP_MAX:
            largest_pos = int(gap_indices[np.argmax(dts[gap_indices])])
            corrections.append((int(out[largest_pos]), OVERFLOW_BUG_MS))

    if corrections:
        orig = out.copy()
        for gap_time, corr in corrections:
            out[orig > gap_time] -= corr

    return out


def _ecef_to_lla_vermeille2003(
    x_cm: np.ndarray, y_cm: np.ndarray, z_cm: np.ndarray
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Closed-form Vermeille (2003) ECEF [cm] -> WGS-84 (lat_deg, lon_deg, alt_m)."""
    no_fix = (x_cm == 0) & (y_cm == 0) & (z_cm == 0)
    x = x_cm.astype(np.float64) * 0.01
    y = y_cm.astype(np.float64) * 0.01
    z = z_cm.astype(np.float64) * 0.01

    a = 6378137.0
    e2 = 6.6943799901413165e-3
    p = (x * x + y * y) / (a * a)
    q = ((1.0 - e2) / (a * a)) * (z * z)
    r = (p + q - e2 * e2) / 6.0
    r_safe = np.where(r == 0.0, 1e-30, r)
    s = (e2 * e2 * p * q) / (4.0 * r_safe * r_safe * r_safe)
    t = np.cbrt(1.0 + s + np.sqrt(np.maximum(0.0, s * (2.0 + s))))
    t_safe = np.where(t == 0.0, 1.0, t)
    u = r * (1.0 + t_safe + 1.0 / t_safe)
    v = np.sqrt(u * u + e2 * e2 * q)
    v_safe = np.where(v == 0.0, 1e-30, v)
    w = e2 * (u + v - q) / (2.0 * v_safe)
    k = np.maximum(1e-12, np.sqrt(np.maximum(0.0, u + v + w * w)) - w)
    d = k * np.sqrt(x * x + y * y) / (k + e2)

    lon = np.degrees(np.arctan2(y, x))
    lat = np.degrees(2.0 * np.arctan2(z, d + np.sqrt(d * d + z * z)))
    alt = ((k + e2 - 1.0) / k) * np.sqrt(d * d + z * z)

    if np.any(no_fix):
        lat = np.where(no_fix, np.nan, lat)
        lon = np.where(no_fix, np.nan, lon)
        alt = np.where(no_fix, np.nan, alt)

    return lat, lon, alt


def _derive_gps_lateral_acc(
    lat_deg: np.ndarray,
    lon_deg: np.ndarray,
    vx_cms: np.ndarray,
    vy_cms: np.ndarray,
    vz_cms: np.ndarray,
    speed_ms: np.ndarray,
    tc_ms: np.ndarray,
) -> np.ndarray:
    """Compute GPS_LateralAcc (g) from ENU velocity heading rate, matching libxrk-gps."""
    n = len(speed_ms)
    if n < 2:
        return np.zeros(n, dtype=np.float64)

    lat_rad = np.deg2rad(lat_deg)
    lon_rad = np.deg2rad(lon_deg)
    sin_lat = np.sin(lat_rad)
    cos_lat = np.cos(lat_rad)
    sin_lon = np.sin(lon_rad)
    cos_lon = np.cos(lon_rad)

    vx = vx_cms.astype(np.float64)
    vy = vy_cms.astype(np.float64)
    vz = vz_cms.astype(np.float64)

    v_east = -sin_lon * vx + cos_lon * vy
    v_north = -sin_lat * cos_lon * vx - sin_lat * sin_lon * vy + cos_lat * vz
    heading_deg = np.degrees(np.arctan2(v_east, v_north))

    dt_s = np.diff(tc_ms.astype(np.float64)) / 1000.0
    dt_s = np.where(dt_s > 0.0, dt_s, np.inf)

    dh = np.diff(heading_deg)
    dh = np.where(dh > 180.0, dh - 360.0, dh)
    dh = np.where(dh < -180.0, dh + 360.0, dh)

    yaw_rate = np.empty(n, dtype=np.float64)
    yaw_rate[0] = 0.0
    yaw_rate[1:] = dh / dt_s
    lat_acc_g = (speed_ms * yaw_rate * (math.pi / 180.0)) / 9.81
    return np.where(np.isfinite(lat_acc_g), lat_acc_g, 0.0)


def _normalize_lap_messages(raw_laps: List[Tuple[int, int, int, int]]) -> List[Tuple[int, int, int]]:
    """Filter segment==0 <hLAP> messages, deduplicate, and infer single-lap gaps."""
    lap_nums: List[int] = []
    durations: List[int] = []
    end_times: List[int] = []

    for seg, lap_n, dur, end_t in raw_laps:
        if seg != 0:
            continue
        if lap_nums:
            last_num = lap_nums[-1]
            if last_num == lap_n:
                continue
            if last_num + 2 == lap_n:
                inferred_start = end_times[-1]
                inferred_end = end_t - dur
                if inferred_end > inferred_start:
                    lap_nums.append(lap_n - 1)
                    durations.append(inferred_end - inferred_start)
                    end_times.append(inferred_end)
            elif last_num + 1 != lap_n:
                # Non-monotonic or unexpected lap number reset: fall back cleanly
                return []
        lap_nums.append(lap_n)
        durations.append(dur)
        end_times.append(end_t)

    return list(zip(lap_nums, durations, end_times))


def parse_xrk_bytes(raw_bytes: bytes, filename: str = "") -> XrkParseOutput:
    """Decode an AiM .XRK, .XRZ, or .ZRK byte buffer into a normalized session table."""
    data, was_compressed = decompress_xrz_if_needed(raw_bytes, filename)
    if not _has_xrk_magic(data):
        raise ValueError(
            f"File '{filename or 'telemetry.xrk'}' is not a valid AiM .XRK/.XRZ/.ZRK binary telemetry log."
        )

    lower_fname = filename.lower()
    if lower_fname.endswith(".zrk"):
        platform = "AiM RaceStudio 3 (.ZRK)"
    elif was_compressed or lower_fname.endswith(".xrz"):
        platform = "AiM RaceStudio 3 (.XRZ)"
    else:
        platform = "AiM RaceStudio 3 (.XRK)"

    channels: Dict[int, Dict[str, Any]] = {}
    groups: Dict[int, Dict[str, Any]] = {}
    gps_chunks: List[bytes] = []
    gnfi_tcs: List[int] = []
    laps_raw: List[Tuple[int, int, int, int]] = []
    meta: Dict[str, Any] = {}

    # V2/V3 expansion (c) message buffers
    v2v3_by_cf: Dict[int, List[Tuple[int, bytes, int, int]]] = {}
    last_v2_base_tc: Dict[int, Tuple[int, int]] = {}
    last_v2_plus4_tc: Dict[int, Tuple[int, int]] = {}
    c_var_pos = 0

    def scan_stream(start: int, end: int, nested: bool = False) -> None:
        nonlocal c_var_pos
        pos = start
        while pos + 3 <= end:
            b0 = data[pos]
            b1 = data[pos + 1]
            if b0 == 0x28 and not nested:  # '('
                if b1 == 0x47 and pos + 9 <= end:  # 'G'
                    tc, gidx = struct.unpack_from("<iH", data, pos + 2)
                    grp = groups.get(gidx)
                    if grp is not None:
                        flen = grp["frame_len"]
                        if pos + flen <= end and data[pos + flen - 1] == 0x29:
                            if tc > grp["last_tc"]:
                                grp["last_tc"] = tc
                                grp["tcs"].append(tc)
                                grp["raw"].extend(data[pos + 8 : pos + flen - 1])
                            pos += flen
                            continue
                elif b1 == 0x53 and pos + 9 <= end:  # 'S'
                    tc, ch_idx = struct.unpack_from("<iH", data, pos + 2)
                    ch = channels.get(ch_idx)
                    if ch is not None:
                        flen = 9 + ch["data_size"]
                        if pos + flen <= end and data[pos + flen - 1] == 0x29:
                            if tc > ch["last_s_tc"]:
                                ch["last_s_tc"] = tc
                                ch["s_tcs"].append(tc)
                                ch["s_raw"].extend(data[pos + 8 : pos + flen - 1])
                            pos += flen
                            continue
                elif b1 == 0x4D and pos + 11 <= end:  # 'M'
                    tc, ch_idx, cnt = struct.unpack_from("<iHH", data, pos + 2)
                    ch = channels.get(ch_idx)
                    if ch is not None and ch["mms"] > 0:
                        ds = ch["data_size"]
                        flen = 11 + cnt * ds
                        if pos + flen <= end and data[pos + flen - 1] == 0x29:
                            mms = ch["mms"]
                            m_skip = ((ch["last_m_tc"] - tc) // mms + 1) if tc <= ch["last_m_tc"] else 0
                            if m_skip < cnt:
                                ch["last_m_tc"] = tc + (cnt - 1) * mms
                                for k in range(m_skip, cnt):
                                    ch["m_tcs"].append(tc + k * mms)
                                ch["m_raw"].extend(data[pos + 10 + m_skip * ds : pos + 10 + cnt * ds])
                            pos += flen
                            continue
                elif b1 == 0x63 and pos + 7 <= end:  # 'c'
                    unk1 = data[pos + 2]
                    ch_field = struct.unpack_from("<H", data, pos + 3)[0]
                    unk3 = data[pos + 5]
                    unk4 = data[pos + 6]
                    if unk3 == 0x84:
                        if unk1 == 0 and unk4 == 6 and pos + 12 <= end and (ch_field & 7) == 4:
                            tc = struct.unpack_from("<i", data, pos + 7)[0]
                            ch_idx = ch_field >> 3
                            ch = channels.get(ch_idx)
                            if ch is not None:
                                flen = 12 + ch["data_size"]
                                if pos + flen <= end and data[pos + flen - 1] == 0x29:
                                    if tc > ch["last_c_tc"]:
                                        ch["last_c_tc"] = tc
                                        ch["c_tcs"].append(tc)
                                        ch["c_raw"].extend(data[pos + 11 : pos + flen - 1])
                                    pos += flen
                                    continue
                        elif unk1 == 0 and unk4 == 8 and pos + 16 <= end and data[pos + 15] == 0x29:
                            tc = struct.unpack_from("<i", data, pos + 7)[0]
                            b_s0 = bytes(data[pos + 11 : pos + 13])
                            b_s1 = bytes(data[pos + 13 : pos + 15])
                            low = ch_field & 0xF
                            bucket = v2v3_by_cf.setdefault(ch_field, [])
                            p_ctr = c_var_pos
                            c_var_pos += 1
                            if low in (0, 8):
                                bucket.append((tc, b_s0, 3, p_ctr))
                                bucket.append((tc - 4, b_s1, 3, p_ctr))
                                last_v2_base_tc[ch_field] = (tc, p_ctr)
                            else:
                                bucket.append((tc - 2, b_s0, 1, p_ctr))
                                bucket.append((tc - 4, b_s1, 1, p_ctr))
                                last_v2_plus4_tc[ch_field] = (tc, p_ctr)
                            pos += 16
                            continue
                        elif unk1 == 1 and unk4 == 2 and pos + 10 <= end and data[pos + 9] == 0x29:
                            b_s = bytes(data[pos + 7 : pos + 9])
                            base_cf = ch_field ^ 0x4
                            be = last_v2_base_tc.get(base_cf)
                            pe = last_v2_plus4_tc.get(ch_field)
                            synth_tc: Optional[int] = None
                            if be is not None and pe is not None:
                                synth_tc = be[0] - 2 if be[1] >= pe[1] else pe[0] + 2
                            elif be is not None:
                                synth_tc = be[0] - 2
                            elif pe is not None:
                                synth_tc = pe[0] + 2
                            if synth_tc is not None:
                                v2v3_by_cf.setdefault(ch_field, []).append((synth_tc, b_s, 2, c_var_pos))
                            c_var_pos += 1
                            pos += 10
                            continue
            elif b0 == 0x3C and b1 == 0x68 and pos + 20 <= end:  # '<h'
                if data[pos + 11] == 0x3E:
                    wire_tok, plen, _ver = struct.unpack_from("<IiB", data, pos + 2)
                    if 0 <= plen <= end - pos - 20:
                        pstart = pos + 12
                        pend = pstart + plen
                        if data[pend] == 0x3C and data[pend + 7] == 0x3E:
                            ftr_tok, ftr_sum = struct.unpack_from("<IH", data, pend + 1)
                            if ftr_tok == wire_tok and (sum(data[pstart:pend]) & 0xFFFF) == ftr_sum:
                                tok = data[pos + 2 : pos + 6].decode("latin-1", errors="replace").strip(" \x00")
                                payload = data[pstart:pend]
                                if tok == "CNF":
                                    if not nested:
                                        for g in groups.values():
                                            g["last_tc"] = -1
                                        for c in channels.values():
                                            c["last_s_tc"] = -1
                                            c["last_c_tc"] = -1
                                            c["last_m_tc"] = -1
                                    scan_stream(pstart, pend, nested=True)
                                elif tok == "ENF":
                                    scan_stream(pstart, pend, nested=True)
                                elif tok == "CHS" and plen >= 112:
                                    cidx = struct.unpack_from("<H", payload, 0)[0]
                                    hw_id, src_ch_id, hw_ref = struct.unpack_from("<HHI", payload, 4)
                                    unit_byte = payload[12]
                                    src_type = payload[16]
                                    dec_type = payload[20]
                                    short_name = _nullterm_str(payload[24:32])
                                    long_name = _nullterm_str(payload[32:56])
                                    period_us = struct.unpack_from("<I", payload, 64)[0]
                                    data_size = payload[72]
                                    is_volts = unit_byte == (0x80 | 21)
                                    calibrated = (unit_byte & 0x80) != 0
                                    unit_str = "V" if is_volts else XRK_UNIT_MAP.get(unit_byte & 0x7F, "")
                                    if cidx not in channels:
                                        channels[cidx] = {
                                            "idx": cidx,
                                            "name": long_name or short_name or f"CH_{cidx}",
                                            "short_name": short_name,
                                            "hw_id": hw_id,
                                            "src_ch_id": src_ch_id,
                                            "hw_ref": hw_ref,
                                            "src_type": src_type,
                                            "unit": unit_str,
                                            "is_volts": is_volts,
                                            "calibrated": calibrated,
                                            "decoder": dec_type,
                                            "data_size": int(data_size),
                                            "mms": int(period_us // 1000),
                                            "group_idx": None,
                                            "group_offset": 0,
                                            "last_s_tc": -1,
                                            "last_c_tc": -1,
                                            "last_m_tc": -1,
                                            "s_tcs": [],
                                            "s_raw": bytearray(),
                                            "c_tcs": [],
                                            "c_raw": bytearray(),
                                            "m_tcs": [],
                                            "m_raw": bytearray(),
                                        }
                                    else:
                                        if long_name or short_name:
                                            channels[cidx]["name"] = long_name or short_name
                                            channels[cidx]["short_name"] = short_name
                                elif tok == "GRP" and plen >= 4:
                                    gidx, cnt = struct.unpack_from("<HH", payload, 0)
                                    if plen >= 4 + cnt * 2 and gidx not in groups:
                                        ch_list = list(struct.unpack_from(f"<{cnt}H", payload, 4))
                                        curr_off = 0
                                        for ch_i in ch_list:
                                            if ch_i in channels:
                                                channels[ch_i]["group_idx"] = gidx
                                                channels[ch_i]["group_offset"] = curr_off
                                                curr_off += channels[ch_i]["data_size"]
                                        groups[gidx] = {
                                            "idx": gidx,
                                            "channels": ch_list,
                                            "stride": curr_off,
                                            "frame_len": 9 + curr_off,
                                            "last_tc": -1,
                                            "tcs": [],
                                            "raw": bytearray(),
                                        }
                                elif not nested:
                                    if tok in ("GPS", "GPS1") and plen == 56:
                                        gps_chunks.append(payload)
                                    elif tok == "GNFI" and plen == 32:
                                        gnfi_tcs.append(struct.unpack_from("<i", payload, 0)[0])
                                    elif tok == "LAP" and plen >= 20:
                                        seg, lap_n, dur, end_t = struct.unpack_from("<xBHI8xI", payload, 0)
                                        if plen >= 32:
                                            end_t = struct.unpack_from("<I", payload, 28)[0]
                                        laps_raw.append((int(seg), int(lap_n), int(dur), int(end_t)))
                                    elif tok in ("VEH", "RCR", "VTY", "TMD", "TMT", "CMP", "NDV"):
                                        meta[tok] = _nullterm_str(payload)
                                    elif tok == "TRK" and plen >= 44:
                                        meta["TRK"] = _nullterm_str(payload[:32])
                                        sf_lat, sf_lon = struct.unpack_from("<ii", payload, 36)
                                        if sf_lat != 0 or sf_lon != 0:
                                            meta["TRK_SF"] = (sf_lat / 1e7, sf_lon / 1e7)
                                pos = pend + 8
                                continue
            pos += 1

    scan_stream(0, len(data), nested=False)

    # Resolve V2/V3 expansion (c) channels if present
    if v2v3_by_cf:
        cf_sorted = sorted(v2v3_by_cf.keys())
        cf_set = set(cf_sorted)
        pairs: List[Tuple[int, int]] = []
        orphans: List[int] = []
        processed: Set[int] = set()
        for cf in cf_sorted:
            if cf in processed:
                continue
            low = cf & 0xF
            if low in (0x0, 0x8) and (cf | 0x4) in cf_set:
                partner = cf | 0x4
                pairs.append((cf, partner))
                processed.add(cf)
                processed.add(partner)
            elif low in (0x4, 0xC) and (cf & ~0x4) in cf_set:
                continue
            else:
                orphans.append(cf)
                processed.add(cf)

        paired_cands: List[Tuple[Tuple[int, int], int]] = []
        orphan_cands: List[Tuple[Tuple[int, int], int]] = []
        for ch_idx, ch in channels.items():
            if ch["decoder"] != 20 or ch["src_type"] != 1 or ch["hw_id"] == 0:
                continue
            key = (ch["hw_ref"], ch["src_ch_id"])
            if ch["mms"] <= 5:
                paired_cands.append((key, ch_idx))
            elif 5 < ch["mms"] <= 15:
                orphan_cands.append((key, ch_idx))
        paired_cands.sort()
        orphan_cands.sort()

        exp_map: Dict[int, int] = {}
        for (base_cf, plus4_cf), (_, ch_idx) in zip(pairs, paired_cands):
            exp_map[base_cf] = ch_idx
            exp_map[plus4_cf] = ch_idx
        for cf, (_, ch_idx) in zip(orphans, orphan_cands):
            exp_map[cf] = ch_idx

        per_ch: Dict[int, Dict[int, Tuple[bytes, int]]] = {}
        for cf, entries in v2v3_by_cf.items():
            target_ch = exp_map.get(cf)
            if target_ch is None:
                continue
            bucket = per_ch.setdefault(target_ch, {})
            for tc, raw_b, prio, _ in entries:
                prev = bucket.get(tc)
                if prev is None or prio > prev[1]:
                    bucket[tc] = (raw_b, prio)

        for ch_idx, sample_map in per_ch.items():
            ch = channels[ch_idx]
            for tc in sorted(sample_map.keys()):
                if tc > ch["last_c_tc"]:
                    ch["last_c_tc"] = tc
                    ch["c_tcs"].append(tc)
                    ch["c_raw"].extend(sample_map[tc][0])

    if not channels and not gps_chunks:
        raise ValueError(
            f"File '{filename or 'telemetry.xrk'}' contains no decodable AiM channels or GPS records."
        )

    # Decode populated <hCHS> channels into (tc_array_int64, val_array_float64)
    decoded_channels: Dict[int, Tuple[np.ndarray, np.ndarray]] = {}
    non_gps_max_end: Optional[int] = None

    for ch_idx in sorted(channels.keys()):
        ch = channels[ch_idx]
        ch_name = ch["name"]
        if ch_name in ("StrtRec", "StartRec", "Master Clk"):
            continue
        is_manual = ch_name in ("Calculated_Gear", "PreCalcGear")
        dec_info = XRK_DECODER_INFO.get(ch["decoder"])
        if not is_manual and dec_info is None:
            continue
        sample_size = 8 if is_manual else dec_info[0]  # type: ignore[index]

        gidx = ch["group_idx"]
        grp = groups.get(gidx) if gidx is not None else None
        if grp is not None and len(grp["tcs"]) > 0 and grp["stride"] > 0:
            n_rows = len(grp["tcs"])
            tcs_arr = np.array(grp["tcs"], dtype=np.int64)
            raw_buf = memoryview(grp["raw"])
            stride = grp["stride"]
            off0 = ch["group_offset"]
            vals = np.empty(n_rows, dtype=np.float64)
            if not is_manual and ch["decoder"] == 6 and sample_size == 4:
                # Vectorized float32 group slice
                arr_u8 = np.frombuffer(raw_buf, dtype=np.uint8).reshape(n_rows, stride)
                vals = arr_u8[:, off0 : off0 + 4].copy().view("<f4").ravel().astype(np.float64)
            elif not is_manual and ch["decoder"] == 20 and sample_size == 2:
                arr_u8 = np.frombuffer(raw_buf, dtype=np.uint8).reshape(n_rows, stride)
                vals = arr_u8[:, off0 : off0 + 2].copy().view("<f2").ravel().astype(np.float64)
            else:
                for r in range(n_rows):
                    s_pos = r * stride + off0
                    vals[r] = _decode_sample(ch["decoder"], raw_buf[s_pos : s_pos + sample_size], is_manual)
        else:
            if len(ch["s_tcs"]) > 0:
                tcs_list = ch["s_tcs"]
                raw_buf = memoryview(ch["s_raw"])
                stride = ch["data_size"]
            elif len(ch["c_tcs"]) > 0:
                tcs_list = ch["c_tcs"]
                raw_buf = memoryview(ch["c_raw"])
                stride = len(raw_buf) // len(ch["c_tcs"])
            elif len(ch["m_tcs"]) > 0:
                tcs_list = ch["m_tcs"]
                raw_buf = memoryview(ch["m_raw"])
                stride = ch["data_size"]
            else:
                continue

            n_rows = len(tcs_list)
            if n_rows == 0 or stride < sample_size:
                continue
            tcs_arr = np.array(tcs_list, dtype=np.int64)
            if not is_manual and ch["decoder"] == 6 and sample_size == 4:
                arr_u8 = np.frombuffer(raw_buf, dtype=np.uint8).reshape(n_rows, stride)
                vals = arr_u8[:, :4].copy().view("<f4").ravel().astype(np.float64)
            elif not is_manual and ch["decoder"] == 20 and sample_size == 2:
                arr_u8 = np.frombuffer(raw_buf, dtype=np.uint8).reshape(n_rows, stride)
                vals = arr_u8[:, :2].copy().view("<f2").ravel().astype(np.float64)
            elif not is_manual and ch["decoder"] == 1 and sample_size == 2:
                arr_u8 = np.frombuffer(raw_buf, dtype=np.uint8).reshape(n_rows, stride)
                vals = arr_u8[:, :2].copy().view("<u2").ravel().astype(np.float64)
            elif not is_manual and ch["decoder"] in (4, 11) and sample_size == 2:
                arr_u8 = np.frombuffer(raw_buf, dtype=np.uint8).reshape(n_rows, stride)
                vals = arr_u8[:, :2].copy().view("<i2").ravel().astype(np.float64)
            elif not is_manual and ch["decoder"] in INT32_DECODERS and sample_size == 4:
                arr_u8 = np.frombuffer(raw_buf, dtype=np.uint8).reshape(n_rows, stride)
                vals = arr_u8[:, :4].copy().view("<i4").ravel().astype(np.float64)
            else:
                vals = np.empty(n_rows, dtype=np.float64)
                for r in range(n_rows):
                    s_pos = r * stride
                    vals[r] = _decode_sample(ch["decoder"], raw_buf[s_pos : s_pos + sample_size], is_manual)

        if ch["is_volts"]:
            vals = vals / 1000.0
        vals = np.where(np.isfinite(vals), vals, np.nan)
        decoded_channels[ch_idx] = (tcs_arr, vals)
        max_tc = int(tcs_arr[-1])
        if non_gps_max_end is None or max_tc > non_gps_max_end:
            non_gps_max_end = max_tc

    # Reserve canonical GPS column names and deduplicate CHS display names
    reserved_names = [
        "Time",
        "GPS Speed",
        "GPS Latitude",
        "GPS Longitude",
        "GPS Altitude",
        "GPS Satellites",
        "GPS_LateralAcc",
    ]
    seen_names: Dict[str, int] = {nm: 1 for nm in reserved_names if gps_chunks}
    display_names: Dict[int, str] = {}
    for ch_idx in sorted(channels.keys()):
        base = channels[ch_idx]["name"]
        cnt = seen_names.get(base, 0) + 1
        seen_names[base] = cnt
        display_names[ch_idx] = f"{base} dup {cnt}" if cnt > 1 else base

    # Build master timebase from <hGPS> (preferred) or longest populated <hCHS> channel
    cols: Dict[str, np.ndarray] = {}
    units_map: Dict[str, str] = {}
    utc_iso: Optional[str] = None

    if gps_chunks:
        gps_bytes = b"".join(gps_chunks)
        gps_dt = np.dtype(
            [
                ("tc", "<i4"),
                ("itow", "<u4"),
                ("ftow", "<i4"),
                ("week", "<u2"),
                ("fix", "u1"),
                ("flags", "u1"),
                ("x", "<i4"),
                ("y", "<i4"),
                ("z", "<i4"),
                ("pacc", "<u4"),
                ("vx", "<i4"),
                ("vy", "<i4"),
                ("vz", "<i4"),
                ("sacc", "<u4"),
                ("pdop", "<u2"),
                ("res1", "u1"),
                ("nsv", "u1"),
                ("res2", "<u4"),
            ]
        )
        gps_rec = np.frombuffer(gps_bytes, dtype=gps_dt)
        gps_tc = gps_rec["tc"].astype(np.int64).copy()
        _fix_gps_timecodes_inplace(gps_tc)

        gnfi_arr = np.array(gnfi_tcs, dtype=np.int64) if gnfi_tcs else np.empty(0, dtype=np.int64)
        raw_dts = np.diff(gps_tc)
        pos_dts = raw_dts[(raw_dts > 0) & (raw_dts < 1000)]
        expected_dt_ms = float(np.median(pos_dts)) if len(pos_dts) > 0 else 40.0
        gps_tc = _detect_and_apply_gps_gap_corrections(gps_tc, gnfi_arr, non_gps_max_end, expected_dt_ms)

        # Keep strictly increasing GPS timestamps
        keep_mask = np.ones(len(gps_tc), dtype=bool)
        if len(gps_tc) > 1:
            max_so_far = np.maximum.accumulate(gps_tc)
            keep_mask[1:] = gps_tc[1:] > max_so_far[:-1]
        gps_rec = gps_rec[keep_mask]
        gps_tc = gps_tc[keep_mask]

        lat, lon, alt = _ecef_to_lla_vermeille2003(gps_rec["x"], gps_rec["y"], gps_rec["z"])
        vx = gps_rec["vx"].astype(np.float64)
        vy = gps_rec["vy"].astype(np.float64)
        vz = gps_rec["vz"].astype(np.float64)
        speed_ms = np.sqrt(vx * vx + vy * vy + vz * vz) / 100.0
        speed_kmh = speed_ms * 3.6
        sats = gps_rec["nsv"].astype(np.float64)
        gps_lat_acc = _derive_gps_lateral_acc(lat, lon, gps_rec["vx"], gps_rec["vy"], gps_rec["vz"], speed_ms, gps_tc)

        # Extract exact mid-session UTC timestamp from median valid GPS fix with week > 1000
        valid_fix_idxs = np.where((gps_rec["fix"] >= 2) & (gps_rec["week"] > 1000))[0]
        if len(valid_fix_idxs) > 0:
            fi = int(valid_fix_idxs[len(valid_fix_idxs) // 2])
            unix_s = (
                GPS_EPOCH_UNIX
                + float(gps_rec["week"][fi]) * 604800.0
                + float(gps_rec["itow"][fi]) / 1000.0
                - GPS_LEAP_SECONDS
            )
            utc_iso = datetime.fromtimestamp(unix_s, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        valid_pos_idxs = np.where(np.isfinite(lat) & (np.abs(lat) > 0.001))[0]
        anchor_tc = int(gps_tc[valid_pos_idxs[0]]) if len(valid_pos_idxs) > 0 else int(gps_tc[0])

        base_tc = gps_tc
        cols["Time"] = (base_tc - anchor_tc).astype(np.float64) / 1000.0
        cols["GPS Speed"] = speed_kmh
        cols["GPS Latitude"] = lat
        cols["GPS Longitude"] = lon
        cols["GPS Altitude"] = alt
        cols["GPS Satellites"] = sats
        cols["GPS_LateralAcc"] = gps_lat_acc

        units_map["Time"] = "s"
        units_map["GPS Speed"] = "km/h"
        units_map["GPS Latitude"] = "deg"
        units_map["GPS Longitude"] = "deg"
        units_map["GPS Altitude"] = "m"
        units_map["GPS Satellites"] = ""
        units_map["GPS_LateralAcc"] = "g"
    else:
        if not decoded_channels:
            raise ValueError(
                f"File '{filename or 'telemetry.xrk'}' contains no recorded telemetry samples."
            )
        longest_idx = max(decoded_channels.keys(), key=lambda k: len(decoded_channels[k][0]))
        base_tc = decoded_channels[longest_idx][0]
        anchor_tc = int(base_tc[0])
        cols["Time"] = (base_tc - anchor_tc).astype(np.float64) / 1000.0
        units_map["Time"] = "s"

    # Fallback UTC date/time from <hTMD> + <hTMT> if GPS week was unavailable
    if utc_iso is None and meta.get("TMD"):
        tmd = meta["TMD"]
        tmt = meta.get("TMT", "12:00:00")
        for fmt in ("%m/%d/%Y %H:%M:%S", "%d/%m/%Y %H:%M:%S", "%Y-%m-%d %H:%M:%S"):
            try:
                dt_parsed = datetime.strptime(f"{tmd} {tmt}", fmt).replace(tzinfo=timezone.utc)
                utc_iso = dt_parsed.strftime("%Y-%m-%dT%H:%M:%SZ")
                break
            except ValueError:
                continue

    # Resample all populated <hCHS> channels onto base_tc
    base_tc_f = base_tc.astype(np.float64)
    has_explicit_throttle_blade = False
    pedal_candidates: List[Tuple[str, int]] = []

    for ch_idx in sorted(decoded_channels.keys()):
        ch = channels[ch_idx]
        col_name = display_names[ch_idx]
        ch_tc, ch_val = decoded_channels[ch_idx]
        dec_info = XRK_DECODER_INFO.get(ch["decoder"])
        interp = dec_info[1] if dec_info is not None else False
        if ch["name"] in ("Calculated_Gear", "PreCalcGear"):
            interp = False

        if len(ch_tc) == 1:
            resampled = np.full(len(base_tc), ch_val[0], dtype=np.float64)
        elif interp:
            resampled = np.interp(base_tc_f, ch_tc.astype(np.float64), ch_val)
        else:
            inds = np.searchsorted(ch_tc, base_tc, side="right") - 1
            inds = np.clip(inds, 0, len(ch_val) - 1)
            resampled = ch_val[inds]

        cols[col_name] = resampled
        units_map[col_name] = ch["unit"]

        low_nm = col_name.lower().replace(" ", "_")
        if any(tok in low_nm for tok in ("tps", "throttle_blade", "throttle_plate", "throttle_pos", "dbw_throttle")) or low_nm == "throttle":
            has_explicit_throttle_blade = True
        elif any(tok in low_nm for tok in ("pedal_pos", "pedalpos", "pps", "aps", "accel_pedal")):
            pedal_candidates.append((col_name, ch_idx))

    # Align <hGPS> filter delay (typically ~160 ms on 25 Hz AiM Solo2 DL / MXS) against zero-lag CAN speed when present
    if gps_chunks and len(base_tc) >= 200 and "GPS Speed" in cols:
        can_spd_col: Optional[str] = None
        for c_nm in cols.keys():
            lnm = c_nm.lower().strip()
            if not lnm.startswith("gps") and lnm in (
                "speed", "vehicle speed", "vehicle_speed", "veh_speed", "wheel speed", "wheel_speed", "can speed", "can_speed"
            ):
                can_spd_col = c_nm
                break
        if can_spd_col is not None:
            u_spd = units_map.get(can_spd_col, "").lower().strip()
            spd_mult = 1.609344 if u_spd == "mph" else (3.6 if u_spd in ("m/s", "mps") else 1.0)
            vg = cols["GPS Speed"]
            vc = cols[can_spd_col] * spd_mult
            hi_mask = np.isfinite(vg) & np.isfinite(vc) & (vg > 50.0) & (vc > 50.0)
            if int(np.sum(hi_mask)) >= 200:
                scale_c = float(np.median(vg[hi_mask] / vc[hi_mask]))
                if 0.95 <= scale_c <= 1.05:
                    vc_scaled = vc * scale_c
                    t_diffs = np.diff(cols["Time"])
                    pos_dt = t_diffs[t_diffs > 0.004]
                    dt_gps = float(np.median(pos_dt)) if len(pos_dt) > 0 else 0.04
                    max_lag = min(12, max(1, int(round(0.32 / dt_gps))))
                    mse_by_k: Dict[int, float] = {}
                    for k in range(0, max_lag + 1):
                        a = vg[k:] if k > 0 else vg
                        b = vc_scaled[:-k] if k > 0 else vc_scaled
                        m_k = np.isfinite(a) & np.isfinite(b) & (a > 50.0) & (b > 50.0) & (np.abs(a - b) < 12.0)
                        if int(np.sum(m_k)) >= 150:
                            diff_ab = a[m_k] - b[m_k]
                            mse_by_k[k] = float(np.mean(diff_ab * diff_ab))
                    if 0 in mse_by_k and len(mse_by_k) >= 2:
                        best_k = min(mse_by_k.keys(), key=lambda kk: mse_by_k[kk])
                        if best_k > 0 and mse_by_k[best_k] <= 0.92 * mse_by_k[0]:
                            for gc_nm in ("GPS Speed", "GPS Latitude", "GPS Longitude", "GPS Altitude", "GPS Satellites", "GPS_LateralAcc"):
                                if gc_nm in cols:
                                    g_arr = cols[gc_nm]
                                    cols[gc_nm] = np.concatenate([g_arr[best_k:], np.repeat(g_arr[-1], best_k)])

    # Calibrate uncalibrated CAN kickdown-stop pedal channels (e.g. BMW MS45/MSS54 PEDAL_POSITION
    # where the physical floor stop before the kickdown switch sits flat at ~87.1%-88.3% on CAN)
    if not has_explicit_throttle_blade and pedal_candidates:
        for col_name, ch_idx in pedal_candidates:
            ch = channels[ch_idx]
            if ch["calibrated"] or ch["unit"] != "%":
                continue
            _, raw_vals = decoded_channels[ch_idx]
            finite_v = raw_vals[np.isfinite(raw_vals)]
            if len(finite_v) < 50:
                continue
            p_min = float(np.min(finite_v))
            p995 = float(np.percentile(finite_v, 99.5))
            hi_v = finite_v[finite_v > 70.0]
            if p_min <= 5.0 and 84.0 <= p995 <= 90.0 and len(hi_v) >= 25:
                med_hi = float(np.median(hi_v))
                # Mechanical floor-stop signature: >=50% of all >70% samples sit clamped within 1.5% of p99.5
                if p995 - med_hi <= 1.5:
                    cols[col_name] = np.clip(cols[col_name] * (100.0 / p995), 0.0, 100.0)

    # Extract lap boundary beacon markers (seconds relative to anchor_tc)
    norm_laps = _normalize_lap_messages(laps_raw)
    beacon_markers: List[float] = []
    if norm_laps:
        beacon_markers = [(end_t - anchor_tc) / 1000.0 for (_, _, end_t) in norm_laps]
        if len(norm_laps) == 1:
            # Single <hLAP> boundary: populate explicit Lap column (1 before boundary, 2 after)
            cut_s = beacon_markers[0]
            t_arr = cols["Time"]
            if 5.0 < cut_s < float(t_arr[-1]) - 5.0:
                cols["Lap"] = np.where(t_arr < cut_s, 1.0, 2.0)
                units_map["Lap"] = "#"

    # Extract median coolant temperature (°C) and exterior ambient air temperature (°C) if logged
    coolant_c: Optional[float] = None
    outside_temp_c: Optional[float] = None
    for nm, arr in cols.items():
        lnm = nm.lower()
        if coolant_c is None and any(k in lnm for k in ("water_temp", "coolant", "ect", "engine_temp", "water temp")):
            fv = arr[np.isfinite(arr) & (arr > 20.0) & (arr < 150.0)]
            if len(fv) >= 10:
                u_c = units_map.get(nm, "").lower()
                med_c = float(np.median(fv))
                coolant_c = (med_c - 32.0) * (5.0 / 9.0) if u_c == "f" else med_c
        if outside_temp_c is None and any(k in lnm for k in ("temp_outside", "outside_temp", "ambient_temp", "ext_temp", "air_temp_ext")):
            fv = arr[np.isfinite(arr) & (arr > -15.0) & (arr < 130.0)]
            if len(fv) >= 10:
                u_c = units_map.get(nm, "").lower()
                med_t = float(np.median(fv))
                cand_c = (med_t - 32.0) * (5.0 / 9.0) if (u_c == "f" or (u_c != "c" and med_t > 55.0)) else med_t
                if -15.0 <= cand_c <= 55.0:
                    outside_temp_c = cand_c

    df = pd.DataFrame(cols)
    metadata: Dict[str, Any] = {
        "vehicle": meta.get("VEH", ""),
        "track": meta.get("TRK", ""),
        "track_sf": meta.get("TRK_SF"),
        "racer": meta.get("RCR", ""),
        "session_type": meta.get("VTY", ""),
        "championship": meta.get("CMP", ""),
        "utc_iso": utc_iso,
        "coolant_c": coolant_c,
        "outside_temp_c": outside_temp_c,
    }

    return XrkParseOutput(
        platform=platform,
        df=df,
        units_map=units_map,
        beacon_markers=beacon_markers,
        metadata=metadata,
    )
