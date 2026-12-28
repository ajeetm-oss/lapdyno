import { gunzipSync, inflateSync, unzipSync, unzlibSync } from 'fflate';

/**
 * Native client-side binary parser for AiM RaceStudio 2/3 .XRK and zlib-compressed .XRZ logs.
 * Mirrors backend/app/xrk_parser.py 1-to-1 so browser-only / Firebase Free Tier deployments
 * decode binary AiM telemetry with zero server dependency.
 */

const XRK_UNIT_MAP: Record<number, string> = {
  0: '',
  1: '%',
  2: '%/s',
  3: 'g',
  4: 'deg',
  5: 'deg/s',
  6: '#',
  7: 'Coord',
  8: 'm',
  9: 'Hz',
  10: 'kg/s',
  11: '#',
  12: 'mm',
  13: 'kW',
  14: 'bar',
  15: 'rpm',
  16: 'km/h',
  17: 'C',
  18: 'ms',
  19: 'Nm',
  20: 'km/h',
  21: 'mV',
  22: 'l',
  23: 'l*Lap',
  24: 'l/s',
  25: 'Date',
  26: 'ms',
  27: 'A',
  28: '%',
  29: 'rpm/s',
  30: 'lambda',
  31: 'gear',
  32: 'V',
  33: '%',
  34: 'l/hkm',
  35: 'km/l',
  36: 'ft/s2',
  37: 'mG',
  38: 'krpm',
  43: 'kg',
};

const XRK_DECODER_INFO: Record<number, readonly [number, boolean]> = {
  0: [4, false],
  1: [2, true],
  3: [4, false],
  4: [2, false],
  6: [4, true],
  8: [4, false],
  11: [2, false],
  12: [4, false],
  13: [1, false],
  15: [2, false],
  20: [2, true],
  22: [4, false],
  24: [4, false],
  26: [4, false],
  27: [4, false],
  31: [4, false],
  32: [4, false],
  33: [4, false],
  37: [4, false],
  38: [4, false],
  39: [4, false],
};

const INT32_DECODERS = new Set<number>([
  0, 3, 8, 12, 22, 24, 26, 27, 31, 32, 33, 37, 38, 39,
]);

const GPS_EPOCH_UNIX = 315964800.0; // 1980-01-06T00:00:00Z
const GPS_LEAP_SECONDS = 18.0;

const OVERFLOW_BUG_MS = 65533;
const OVERFLOW_GAP_MIN = 60000;
const OVERFLOW_GAP_MAX = 70000;

export interface XrkMetadata {
  vehicle: string;
  track: string;
  trackSf: [number, number] | null;
  racer: string;
  sessionType: string;
  championship: string;
  utcIso: string | null;
  coolantC: number | null;
  outsideTempC: number | null;
}

export interface XrkParseOutput {
  platform: string;
  headers: string[];
  units: string[];
  columns: Float64Array[];
  rowCount: number;
  beaconMarkers: number[];
  metadata: XrkMetadata;
}

function latin1Slice(buf: Uint8Array, start: number, end: number): string {
  let out = '';
  const hi = Math.min(end, buf.length);
  for (let i = start; i < hi; i++) {
    out += String.fromCharCode(buf[i]);
  }
  return out;
}

function nullTermStr(buf: Uint8Array, start: number, end: number): string {
  let stop = Math.min(end, buf.length);
  for (let i = start; i < stop; i++) {
    if (buf[i] === 0) {
      stop = i;
      break;
    }
  }
  return latin1Slice(buf, start, stop).trim();
}

export function hasXrkMagic(buf: Uint8Array): boolean {
  const limit = Math.min(buf.length, 512);
  for (let idx = 0; idx + 12 <= buf.length && idx < limit; idx++) {
    if (buf[idx] === 0x3c && buf[idx + 1] === 0x68 && buf[idx + 11] === 0x3e) {
      let validTok = true;
      for (let k = 2; k < 6; k++) {
        const b = buf[idx + k];
        if (!((b >= 32 && b <= 126) || b === 0)) {
          validTok = false;
          break;
        }
      }
      if (validTok) return true;
    }
  }
  return false;
}

export function looksLikeZlib(buf: Uint8Array): boolean {
  if (buf.length < 16) return false;
  const b0 = buf[0];
  const b1 = buf[1];
  if (b0 !== 0x78) return false;
  return (((b0 << 8) | b1) % 31) === 0;
}

export function looksLikeGzip(buf: Uint8Array): boolean {
  return buf.length >= 18 && buf[0] === 0x1f && buf[1] === 0x8b && buf[2] === 0x08;
}

export function looksLikePkZip(buf: Uint8Array): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)
  );
}

export function decompressXrzIfNeeded(
  rawBytes: Uint8Array,
  filename = '',
  depth = 0
): { data: Uint8Array; wasCompressed: boolean } {
  if (hasXrkMagic(rawBytes)) {
    return { data: rawBytes, wasCompressed: false };
  }

  const lowerName = filename.toLowerCase();
  const isAimCompressedExt = lowerName.endsWith('.xrz') || lowerName.endsWith('.zrk');

  if (depth < 2 && looksLikePkZip(rawBytes)) {
    try {
      const unzipped = unzipSync(rawBytes);
      const entries = Object.entries(unzipped).filter(([entryPath, eb]) => {
        const base = (entryPath.split('/').pop() || entryPath).trim();
        return (
          !entryPath.endsWith('/') &&
          !entryPath.includes('__MACOSX') &&
          Boolean(base) &&
          !base.startsWith('.') &&
          !base.startsWith('__') &&
          eb.length > 0
        );
      });
      for (const [entryPath, entryBytes] of entries) {
        try {
          const inner = decompressXrzIfNeeded(entryBytes, entryPath, depth + 1);
          if (hasXrkMagic(inner.data)) {
            return { data: inner.data, wasCompressed: true };
          }
        } catch {
          // Continue checking remaining entries
        }
      }
    } catch {
      // Fall through to stream decompressors
    }
  }

  if (looksLikeGzip(rawBytes)) {
    try {
      const decompGz = gunzipSync(rawBytes);
      if (hasXrkMagic(decompGz)) {
        return { data: decompGz, wasCompressed: true };
      }
    } catch {
      // Fall through
    }
  }

  if (looksLikeZlib(rawBytes) || isAimCompressedExt || lowerName.endsWith('.xrk')) {
    try {
      const decomp = unzlibSync(rawBytes);
      if (hasXrkMagic(decomp)) {
        return { data: decomp, wasCompressed: true };
      }
    } catch {
      // Fall through to raw deflate attempt
    }
    if (rawBytes.length > 2) {
      try {
        const decompRaw = inflateSync(rawBytes.subarray(2));
        if (hasXrkMagic(decompRaw)) {
          return { data: decompRaw, wasCompressed: true };
        }
      } catch {
        // Ignore
      }
    }
    try {
      const decompDirect = inflateSync(rawBytes);
      if (hasXrkMagic(decompDirect)) {
        return { data: decompDirect, wasCompressed: true };
      }
    } catch {
      // Ignore
    }
    if (isAimCompressedExt) {
      throw new Error(
        `File '${filename}' could not be decompressed as a valid AiM .XRZ/.ZRK telemetry archive.`
      );
    }
  }

  return { data: rawBytes, wasCompressed: false };
}

export function isXrkOrXrzBytes(rawBytes: Uint8Array, filename = ''): boolean {
  const lowerName = filename.toLowerCase();
  if (lowerName.endsWith('.xrk') || lowerName.endsWith('.xrz') || lowerName.endsWith('.zrk')) {
    return true;
  }
  if (hasXrkMagic(rawBytes)) {
    return true;
  }
  if (looksLikeGzip(rawBytes)) {
    try {
      return hasXrkMagic(gunzipSync(rawBytes));
    } catch {
      return false;
    }
  }
  if (looksLikeZlib(rawBytes)) {
    try {
      const decomp = unzlibSync(rawBytes);
      return hasXrkMagic(decomp);
    } catch {
      return false;
    }
  }
  return false;
}

function decodeFloat16(bits: number): number {
  const sign = (bits & 0x8000) !== 0 ? -1 : 1;
  const exp = (bits >>> 10) & 0x1f;
  const frac = bits & 0x03ff;
  if (exp === 0) {
    return frac === 0 ? (sign < 0 ? -0 : 0) : sign * Math.pow(2, -14) * (frac / 1024);
  }
  if (exp === 0x1f) {
    return frac === 0 ? sign * Infinity : NaN;
  }
  return sign * Math.pow(2, exp - 15) * (1 + frac / 1024);
}

function decodeGearLookup(val: number): number {
  if (val === 0x4e) return 0.0;
  if (val >= 0x31 && val <= 0x36) return val - 0x30;
  return val;
}

function decodeManualGear(dv: DataView, byteOffset: number, availBytes: number): number {
  if (availBytes < 8) return 0.0;
  const lo32 = dv.getUint32(byteOffset, true);
  if ((lo32 & 0x80000) !== 0) return 0.0;
  return (lo32 >>> 16) & 7;
}

function decodeSample(
  dv: DataView,
  byteOffset: number,
  availBytes: number,
  decType: number,
  isManualGear: boolean
): number {
  if (isManualGear) {
    return decodeManualGear(dv, byteOffset, availBytes);
  }
  if (INT32_DECODERS.has(decType)) {
    return availBytes >= 4 ? dv.getInt32(byteOffset, true) : NaN;
  }
  if (decType === 1) {
    return availBytes >= 2 ? dv.getUint16(byteOffset, true) : NaN;
  }
  if (decType === 4 || decType === 11) {
    return availBytes >= 2 ? dv.getInt16(byteOffset, true) : NaN;
  }
  if (decType === 6) {
    return availBytes >= 4 ? dv.getFloat32(byteOffset, true) : NaN;
  }
  if (decType === 13) {
    return availBytes >= 1 ? dv.getUint8(byteOffset) : NaN;
  }
  if (decType === 15) {
    return availBytes >= 2 ? decodeGearLookup(dv.getUint16(byteOffset, true)) : NaN;
  }
  if (decType === 20) {
    return availBytes >= 2 ? decodeFloat16(dv.getUint16(byteOffset, true)) : NaN;
  }
  return NaN;
}

function medianSorted(sorted: Float64Array): number {
  const n = sorted.length;
  if (n === 0) return 0;
  const mid = n >>> 1;
  return (n & 1) === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
}

function percentileSorted(sorted: Float64Array, pct: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0];
  const pos = (pct / 100.0) * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(n - 1, lo + 1);
  const frac = pos - lo;
  return sorted[lo] + frac * (sorted[hi] - sorted[lo]);
}

function fixGpsTimecodesInplace(tc: Float64Array): void {
  if (tc.length < 2) return;
  let hasBackward = false;
  for (let i = 1; i < tc.length; i++) {
    if (tc[i] < tc[i - 1]) {
      hasBackward = true;
      break;
    }
  }
  if (!hasBackward) return;
  for (let i = 1; i < tc.length; i++) {
    const diff16 = (Math.trunc(tc[i]) - Math.trunc(tc[i - 1])) & 0xffff;
    const delta = (diff16 ^ 0x8000) - 0x8000;
    tc[i] = tc[i - 1] + delta;
  }
}

function detectAndApplyGpsGapCorrections(
  gpsTc: Float64Array,
  gnfiTcs: number[],
  nonGpsMaxEnd: number | null,
  expectedDtMs: number
): Float64Array {
  if (gpsTc.length < 2) return gpsTc;
  const out = new Float64Array(gpsTc);
  const gapThresh = expectedDtMs * 10.0;
  const gapIndices: number[] = [];
  for (let i = 0; i < out.length - 1; i++) {
    if (out[i + 1] - out[i] > gapThresh) {
      gapIndices.push(i);
    }
  }
  if (gapIndices.length === 0) return out;

  const corrections: Array<[number, number]> = [];

  // Method 1: GNFI internal clock reference
  if (gnfiTcs.length >= 2) {
    const offset = out[out.length - 1] - gnfiTcs[gnfiTcs.length - 1];
    if (offset >= OVERFLOW_BUG_MS - 5000 && offset <= OVERFLOW_BUG_MS + 5000) {
      let largestPos = gapIndices[0];
      let largestGap = out[largestPos + 1] - out[largestPos];
      for (const gIdx of gapIndices) {
        const g = out[gIdx + 1] - out[gIdx];
        if (g > largestGap) {
          largestGap = g;
          largestPos = gIdx;
        }
      }
      const corr =
        largestGap >= OVERFLOW_BUG_MS - 5000 && largestGap <= OVERFLOW_BUG_MS + 5000
          ? largestGap - Math.trunc(expectedDtMs)
          : OVERFLOW_BUG_MS;
      corrections.push([out[largestPos], corr]);
    }
  }

  // Method 2: Direct ~65,533 ms gap
  if (corrections.length === 0) {
    for (const gIdx of gapIndices) {
      const gapSize = out[gIdx + 1] - out[gIdx];
      if (gapSize >= OVERFLOW_GAP_MIN && gapSize <= OVERFLOW_GAP_MAX) {
        corrections.push([out[gIdx], gapSize - Math.trunc(expectedDtMs)]);
      }
    }
  }

  // Method 3: Indirect comparison against non-GPS max channel end time
  if (corrections.length === 0 && nonGpsMaxEnd !== null) {
    const endOffset = out[out.length - 1] - nonGpsMaxEnd;
    if (endOffset >= OVERFLOW_GAP_MIN && endOffset <= OVERFLOW_GAP_MAX) {
      let largestPos = gapIndices[0];
      let largestGap = out[largestPos + 1] - out[largestPos];
      for (const gIdx of gapIndices) {
        const g = out[gIdx + 1] - out[gIdx];
        if (g > largestGap) {
          largestGap = g;
          largestPos = gIdx;
        }
      }
      corrections.push([out[largestPos], OVERFLOW_BUG_MS]);
    }
  }

  if (corrections.length > 0) {
    const orig = new Float64Array(out);
    for (const [gapTime, corr] of corrections) {
      for (let i = 0; i < out.length; i++) {
        if (orig[i] > gapTime) out[i] -= corr;
      }
    }
  }

  return out;
}

function ecefToLlaVermeille2003(
  xCm: Int32Array,
  yCm: Int32Array,
  zCm: Int32Array
): { lat: Float64Array; lon: Float64Array; alt: Float64Array } {
  const n = xCm.length;
  const lat = new Float64Array(n);
  const lon = new Float64Array(n);
  const alt = new Float64Array(n);

  const a = 6378137.0;
  const a2 = a * a;
  const e2 = 6.6943799901413165e-3;
  const e4 = e2 * e2;
  const rad2deg = 180.0 / Math.PI;

  for (let i = 0; i < n; i++) {
    const xi = xCm[i];
    const yi = yCm[i];
    const zi = zCm[i];
    if (xi === 0 && yi === 0 && zi === 0) {
      lat[i] = NaN;
      lon[i] = NaN;
      alt[i] = NaN;
      continue;
    }
    const x = xi * 0.01;
    const y = yi * 0.01;
    const z = zi * 0.01;
    const xy2 = x * x + y * y;
    const p = xy2 / a2;
    const q = ((1.0 - e2) / a2) * (z * z);
    const r = (p + q - e4) / 6.0;
    const rSafe = r === 0.0 ? 1e-30 : r;
    const s = (e4 * p * q) / (4.0 * rSafe * rSafe * rSafe);
    const t = Math.cbrt(1.0 + s + Math.sqrt(Math.max(0.0, s * (2.0 + s))));
    const tSafe = t === 0.0 ? 1.0 : t;
    const u = r * (1.0 + tSafe + 1.0 / tSafe);
    const v = Math.sqrt(u * u + e4 * q);
    const vSafe = v === 0.0 ? 1e-30 : v;
    const w = (e2 * (u + v - q)) / (2.0 * vSafe);
    const k = Math.max(1e-12, Math.sqrt(Math.max(0.0, u + v + w * w)) - w);
    const d = (k * Math.sqrt(xy2)) / (k + e2);
    const hypDZ = Math.sqrt(d * d + z * z);

    lon[i] = Math.atan2(y, x) * rad2deg;
    lat[i] = 2.0 * Math.atan2(z, d + hypDZ) * rad2deg;
    alt[i] = ((k + e2 - 1.0) / k) * hypDZ;
  }

  return { lat, lon, alt };
}

function deriveGpsLateralAcc(
  latDeg: Float64Array,
  lonDeg: Float64Array,
  vxCms: Int32Array,
  vyCms: Int32Array,
  vzCms: Int32Array,
  speedMs: Float64Array,
  tcMs: Float64Array
): Float64Array {
  const n = speedMs.length;
  const out = new Float64Array(n);
  if (n < 2) return out;

  const deg2rad = Math.PI / 180.0;
  const rad2deg = 180.0 / Math.PI;
  const headingDeg = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const latRad = latDeg[i] * deg2rad;
    const lonRad = lonDeg[i] * deg2rad;
    const sinLat = Math.sin(latRad);
    const cosLat = Math.cos(latRad);
    const sinLon = Math.sin(lonRad);
    const cosLon = Math.cos(lonRad);
    const vx = vxCms[i];
    const vy = vyCms[i];
    const vz = vzCms[i];
    const vEast = -sinLon * vx + cosLon * vy;
    const vNorth = -sinLat * cosLon * vx - sinLat * sinLon * vy + cosLat * vz;
    headingDeg[i] = Math.atan2(vEast, vNorth) * rad2deg;
  }

  out[0] = 0.0;
  for (let i = 1; i < n; i++) {
    const dtS = (tcMs[i] - tcMs[i - 1]) / 1000.0;
    if (!(dtS > 0.0)) {
      out[i] = 0.0;
      continue;
    }
    let dh = headingDeg[i] - headingDeg[i - 1];
    if (dh > 180.0) dh -= 360.0;
    else if (dh < -180.0) dh += 360.0;
    const yawRate = dh / dtS;
    const latAccG = (speedMs[i] * yawRate * deg2rad) / 9.81;
    out[i] = Number.isFinite(latAccG) ? latAccG : 0.0;
  }

  return out;
}

interface RawLapEntry {
  seg: number;
  lapNum: number;
  durMs: number;
  endMs: number;
}

function normalizeLapMessages(rawLaps: RawLapEntry[]): Array<[number, number, number]> {
  const lapNums: number[] = [];
  const durations: number[] = [];
  const endTimes: number[] = [];

  for (const { seg, lapNum, durMs, endMs } of rawLaps) {
    if (seg !== 0) continue;
    if (lapNums.length > 0) {
      const lastNum = lapNums[lapNums.length - 1];
      if (lastNum === lapNum) continue;
      if (lastNum + 2 === lapNum) {
        const inferredStart = endTimes[endTimes.length - 1];
        const inferredEnd = endMs - durMs;
        if (inferredEnd > inferredStart) {
          lapNums.push(lapNum - 1);
          durations.push(inferredEnd - inferredStart);
          endTimes.push(inferredEnd);
        }
      } else if (lastNum + 1 !== lapNum) {
        return [];
      }
    }
    lapNums.push(lapNum);
    durations.push(durMs);
    endTimes.push(endMs);
  }

  return lapNums.map((ln, idx) => [ln, durations[idx], endTimes[idx]]);
}

interface ChsChannelDef {
  idx: number;
  name: string;
  shortName: string;
  hwId: number;
  srcChId: number;
  hwRef: number;
  srcType: number;
  unit: string;
  isVolts: boolean;
  calibrated: boolean;
  decoder: number;
  dataSize: number;
  mms: number;
  groupIdx: number | null;
  groupOffset: number;
  lastSTc: number;
  lastCTc: number;
  lastMTc: number;
  sTcs: number[];
  sOffsets: number[];
  cTcs: number[];
  cOffsets: number[];
  cSizes: number[];
  mTcs: number[];
  mOffsets: number[];
}

interface GrpFrameDef {
  idx: number;
  channels: number[];
  stride: number;
  frameLen: number;
  lastTc: number;
  tcs: number[];
  offsets: number[];
}

export function parseXrkBytes(rawBytes: Uint8Array, filename = ''): XrkParseOutput {
  const { data, wasCompressed } = decompressXrzIfNeeded(rawBytes, filename);
  if (!hasXrkMagic(data)) {
    throw new Error(
      `File '${filename || 'telemetry.xrk'}' is not a valid AiM .XRK/.XRZ/.ZRK binary telemetry log.`
    );
  }

  const lowerFname = filename.toLowerCase();
  const platform = lowerFname.endsWith('.zrk')
    ? 'AiM RaceStudio 3 (.ZRK)'
    : wasCompressed || lowerFname.endsWith('.xrz')
      ? 'AiM RaceStudio 3 (.XRZ)'
      : 'AiM RaceStudio 3 (.XRK)';

  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const channels = new Map<number, ChsChannelDef>();
  const groups = new Map<number, GrpFrameDef>();
  const gpsOffsets: number[] = [];
  const gnfiTcs: number[] = [];
  const lapsRaw: RawLapEntry[] = [];
  const meta: Record<string, string> = {};
  let trackSf: [number, number] | null = null;

  // V2/V3 expansion (c) message buffers: (tc, dataOffset, prio, posCtr)
  const v2v3ByCf = new Map<number, Array<[number, number, number, number]>>();
  const lastV2BaseTc = new Map<number, [number, number]>();
  const lastV2Plus4Tc = new Map<number, [number, number]>();
  let cVarPos = 0;

  const scanStream = (start: number, end: number, nested: boolean): void => {
    let pos = start;
    while (pos + 3 <= end) {
      const b0 = data[pos];
      const b1 = data[pos + 1];
      if (b0 === 0x28 && !nested) {
        // '('
        if (b1 === 0x47 && pos + 9 <= end) {
          // '(G'
          const tc = dv.getInt32(pos + 2, true);
          const gidx = dv.getUint16(pos + 6, true);
          const grp = groups.get(gidx);
          if (grp !== undefined) {
            const flen = grp.frameLen;
            if (pos + flen <= end && data[pos + flen - 1] === 0x29) {
              if (tc > grp.lastTc) {
                grp.lastTc = tc;
                grp.tcs.push(tc);
                grp.offsets.push(pos + 8);
              }
              pos += flen;
              continue;
            }
          }
        } else if (b1 === 0x53 && pos + 9 <= end) {
          // '(S'
          const tc = dv.getInt32(pos + 2, true);
          const chIdx = dv.getUint16(pos + 6, true);
          const ch = channels.get(chIdx);
          if (ch !== undefined) {
            const flen = 9 + ch.dataSize;
            if (pos + flen <= end && data[pos + flen - 1] === 0x29) {
              if (tc > ch.lastSTc) {
                ch.lastSTc = tc;
                ch.sTcs.push(tc);
                ch.sOffsets.push(pos + 8);
              }
              pos += flen;
              continue;
            }
          }
        } else if (b1 === 0x4d && pos + 11 <= end) {
          // '(M'
          const tc = dv.getInt32(pos + 2, true);
          const chIdx = dv.getUint16(pos + 6, true);
          const cnt = dv.getUint16(pos + 8, true);
          const ch = channels.get(chIdx);
          if (ch !== undefined && ch.mms > 0) {
            const ds = ch.dataSize;
            const flen = 11 + cnt * ds;
            if (pos + flen <= end && data[pos + flen - 1] === 0x29) {
              const mms = ch.mms;
              const mSkip =
                tc <= ch.lastMTc ? Math.floor((ch.lastMTc - tc) / mms) + 1 : 0;
              if (mSkip < cnt) {
                ch.lastMTc = tc + (cnt - 1) * mms;
                for (let k = mSkip; k < cnt; k++) {
                  ch.mTcs.push(tc + k * mms);
                  ch.mOffsets.push(pos + 10 + k * ds);
                }
              }
              pos += flen;
              continue;
            }
          }
        } else if (b1 === 0x63 && pos + 7 <= end) {
          // '(c'
          const unk1 = data[pos + 2];
          const chField = dv.getUint16(pos + 3, true);
          const unk3 = data[pos + 5];
          const unk4 = data[pos + 6];
          if (unk3 === 0x84) {
            if (unk1 === 0 && unk4 === 6 && pos + 12 <= end && (chField & 7) === 4) {
              const tc = dv.getInt32(pos + 7, true);
              const chIdx = chField >>> 3;
              const ch = channels.get(chIdx);
              if (ch !== undefined) {
                const flen = 12 + ch.dataSize;
                if (pos + flen <= end && data[pos + flen - 1] === 0x29) {
                  if (tc > ch.lastCTc) {
                    ch.lastCTc = tc;
                    ch.cTcs.push(tc);
                    ch.cOffsets.push(pos + 11);
                    ch.cSizes.push(ch.dataSize);
                  }
                  pos += flen;
                  continue;
                }
              }
            } else if (unk1 === 0 && unk4 === 8 && pos + 16 <= end && data[pos + 15] === 0x29) {
              const tc = dv.getInt32(pos + 7, true);
              const low = chField & 0xf;
              let bucket = v2v3ByCf.get(chField);
              if (!bucket) {
                bucket = [];
                v2v3ByCf.set(chField, bucket);
              }
              const pCtr = cVarPos++;
              if (low === 0 || low === 8) {
                bucket.push([tc, pos + 11, 3, pCtr]);
                bucket.push([tc - 4, pos + 13, 3, pCtr]);
                lastV2BaseTc.set(chField, [tc, pCtr]);
              } else {
                bucket.push([tc - 2, pos + 11, 1, pCtr]);
                bucket.push([tc - 4, pos + 13, 1, pCtr]);
                lastV2Plus4Tc.set(chField, [tc, pCtr]);
              }
              pos += 16;
              continue;
            } else if (unk1 === 1 && unk4 === 2 && pos + 10 <= end && data[pos + 9] === 0x29) {
              const baseCf = chField ^ 0x4;
              const be = lastV2BaseTc.get(baseCf);
              const pe = lastV2Plus4Tc.get(chField);
              let synthTc: number | null = null;
              if (be !== undefined && pe !== undefined) {
                synthTc = be[1] >= pe[1] ? be[0] - 2 : pe[0] + 2;
              } else if (be !== undefined) {
                synthTc = be[0] - 2;
              } else if (pe !== undefined) {
                synthTc = pe[0] + 2;
              }
              if (synthTc !== null) {
                let bucket = v2v3ByCf.get(chField);
                if (!bucket) {
                  bucket = [];
                  v2v3ByCf.set(chField, bucket);
                }
                bucket.push([synthTc, pos + 7, 2, cVarPos]);
              }
              cVarPos++;
              pos += 10;
              continue;
            }
          }
        }
      } else if (b0 === 0x3c && b1 === 0x68 && pos + 20 <= end) {
        // '<h'
        if (data[pos + 11] === 0x3e) {
          const wireTok = dv.getUint32(pos + 2, true);
          const plen = dv.getInt32(pos + 6, true);
          if (plen >= 0 && plen <= end - pos - 20) {
            const pstart = pos + 12;
            const pend = pstart + plen;
            if (data[pend] === 0x3c && data[pend + 7] === 0x3e) {
              const ftrTok = dv.getUint32(pend + 1, true);
              const ftrSum = dv.getUint16(pend + 5, true);
              if (ftrTok === wireTok) {
                let sum = 0;
                for (let k = pstart; k < pend; k++) sum += data[k];
                if ((sum & 0xffff) === ftrSum) {
                  const tok = latin1Slice(data, pos + 2, pos + 6).replace(/[\0 ]+$/g, '');
                  if (tok === 'CNF') {
                    if (!nested) {
                      for (const g of groups.values()) g.lastTc = -1;
                      for (const c of channels.values()) {
                        c.lastSTc = -1;
                        c.lastCTc = -1;
                        c.lastMTc = -1;
                      }
                    }
                    scanStream(pstart, pend, true);
                  } else if (tok === 'ENF') {
                    scanStream(pstart, pend, true);
                  } else if (tok === 'CHS' && plen >= 112) {
                    const cidx = dv.getUint16(pstart, true);
                    const hwId = dv.getUint16(pstart + 4, true);
                    const srcChId = dv.getUint16(pstart + 6, true);
                    const hwRef = dv.getUint32(pstart + 8, true);
                    const unitByte = data[pstart + 12];
                    const srcType = data[pstart + 16];
                    const decType = data[pstart + 20];
                    const shortName = nullTermStr(data, pstart + 24, pstart + 32);
                    const longName = nullTermStr(data, pstart + 32, pstart + 56);
                    const periodUs = dv.getUint32(pstart + 64, true);
                    const dataSize = data[pstart + 72];
                    const isVolts = unitByte === (0x80 | 21);
                    const calibrated = (unitByte & 0x80) !== 0;
                    const unitStr = isVolts ? 'V' : (XRK_UNIT_MAP[unitByte & 0x7f] ?? '');
                    const existing = channels.get(cidx);
                    if (!existing) {
                      channels.set(cidx, {
                        idx: cidx,
                        name: longName || shortName || `CH_${cidx}`,
                        shortName,
                        hwId,
                        srcChId,
                        hwRef,
                        srcType,
                        unit: unitStr,
                        isVolts,
                        calibrated,
                        decoder: decType,
                        dataSize,
                        mms: Math.floor(periodUs / 1000),
                        groupIdx: null,
                        groupOffset: 0,
                        lastSTc: -1,
                        lastCTc: -1,
                        lastMTc: -1,
                        sTcs: [],
                        sOffsets: [],
                        cTcs: [],
                        cOffsets: [],
                        cSizes: [],
                        mTcs: [],
                        mOffsets: [],
                      });
                    } else if (longName || shortName) {
                      existing.name = longName || shortName;
                      existing.shortName = shortName;
                    }
                  } else if (tok === 'GRP' && plen >= 4) {
                    const gidx = dv.getUint16(pstart, true);
                    const cnt = dv.getUint16(pstart + 2, true);
                    if (plen >= 4 + cnt * 2 && !groups.has(gidx)) {
                      const chList: number[] = [];
                      let currOff = 0;
                      for (let j = 0; j < cnt; j++) {
                        const chI = dv.getUint16(pstart + 4 + j * 2, true);
                        chList.push(chI);
                        const chDef = channels.get(chI);
                        if (chDef) {
                          chDef.groupIdx = gidx;
                          chDef.groupOffset = currOff;
                          currOff += chDef.dataSize;
                        }
                      }
                      groups.set(gidx, {
                        idx: gidx,
                        channels: chList,
                        stride: currOff,
                        frameLen: 9 + currOff,
                        lastTc: -1,
                        tcs: [],
                        offsets: [],
                      });
                    }
                  } else if (!nested) {
                    if ((tok === 'GPS' || tok === 'GPS1') && plen === 56) {
                      gpsOffsets.push(pstart);
                    } else if (tok === 'GNFI' && plen === 32) {
                      gnfiTcs.push(dv.getInt32(pstart, true));
                    } else if (tok === 'LAP' && plen >= 20) {
                      const seg = data[pstart + 1];
                      const lapNum = dv.getUint16(pstart + 2, true);
                      const durMs = dv.getUint32(pstart + 4, true);
                      const endMs =
                        plen >= 32
                          ? dv.getUint32(pstart + 28, true)
                          : dv.getUint32(pstart + 16, true);
                      lapsRaw.push({ seg, lapNum, durMs, endMs });
                    } else if (
                      tok === 'VEH' ||
                      tok === 'RCR' ||
                      tok === 'VTY' ||
                      tok === 'TMD' ||
                      tok === 'TMT' ||
                      tok === 'CMP' ||
                      tok === 'NDV'
                    ) {
                      meta[tok] = nullTermStr(data, pstart, pend);
                    } else if (tok === 'TRK' && plen >= 44) {
                      meta['TRK'] = nullTermStr(data, pstart, pstart + 32);
                      const sfLat = dv.getInt32(pstart + 36, true);
                      const sfLon = dv.getInt32(pstart + 40, true);
                      if (sfLat !== 0 || sfLon !== 0) {
                        trackSf = [sfLat / 1e7, sfLon / 1e7];
                      }
                    }
                  }
                  pos = pend + 8;
                  continue;
                }
              }
            }
          }
        }
      }
      pos += 1;
    }
  };

  scanStream(0, data.length, false);

  // Resolve V2/V3 expansion (c) channels if present
  if (v2v3ByCf.size > 0) {
    const cfSorted = [...v2v3ByCf.keys()].sort((a, b) => a - b);
    const cfSet = new Set(cfSorted);
    const pairs: Array<[number, number]> = [];
    const orphans: number[] = [];
    const processed = new Set<number>();

    for (const cf of cfSorted) {
      if (processed.has(cf)) continue;
      const low = cf & 0xf;
      if ((low === 0x0 || low === 0x8) && cfSet.has(cf | 0x4)) {
        const partner = cf | 0x4;
        pairs.push([cf, partner]);
        processed.add(cf);
        processed.add(partner);
      } else if ((low === 0x4 || low === 0xc) && cfSet.has(cf & ~0x4)) {
        continue;
      } else {
        orphans.push(cf);
        processed.add(cf);
      }
    }

    const pairedCands: Array<{ hwRef: number; srcChId: number; chIdx: number }> = [];
    const orphanCands: Array<{ hwRef: number; srcChId: number; chIdx: number }> = [];
    for (const [chIdx, ch] of channels.entries()) {
      if (ch.decoder !== 20 || ch.srcType !== 1 || ch.hwId === 0) continue;
      if (ch.mms <= 5) {
        pairedCands.push({ hwRef: ch.hwRef, srcChId: ch.srcChId, chIdx });
      } else if (ch.mms > 5 && ch.mms <= 15) {
        orphanCands.push({ hwRef: ch.hwRef, srcChId: ch.srcChId, chIdx });
      }
    }
    const cmpCand = (
      a: { hwRef: number; srcChId: number; chIdx: number },
      b: { hwRef: number; srcChId: number; chIdx: number }
    ) => a.hwRef - b.hwRef || a.srcChId - b.srcChId || a.chIdx - b.chIdx;
    pairedCands.sort(cmpCand);
    orphanCands.sort(cmpCand);

    const expMap = new Map<number, number>();
    const nPairs = Math.min(pairs.length, pairedCands.length);
    for (let i = 0; i < nPairs; i++) {
      expMap.set(pairs[i][0], pairedCands[i].chIdx);
      expMap.set(pairs[i][1], pairedCands[i].chIdx);
    }
    const nOrphans = Math.min(orphans.length, orphanCands.length);
    for (let i = 0; i < nOrphans; i++) {
      expMap.set(orphans[i], orphanCands[i].chIdx);
    }

    const perCh = new Map<number, Map<number, [number, number]>>();
    for (const [cf, entries] of v2v3ByCf.entries()) {
      const targetCh = expMap.get(cf);
      if (targetCh === undefined) continue;
      let bucket = perCh.get(targetCh);
      if (!bucket) {
        bucket = new Map<number, [number, number]>();
        perCh.set(targetCh, bucket);
      }
      for (const [tc, off, prio] of entries) {
        const prev = bucket.get(tc);
        if (prev === undefined || prio > prev[1]) {
          bucket.set(tc, [off, prio]);
        }
      }
    }

    for (const [chIdx, sampleMap] of perCh.entries()) {
      const ch = channels.get(chIdx);
      if (!ch) continue;
      const sortedTcs = [...sampleMap.keys()].sort((a, b) => a - b);
      for (const tc of sortedTcs) {
        if (tc > ch.lastCTc) {
          ch.lastCTc = tc;
          ch.cTcs.push(tc);
          ch.cOffsets.push(sampleMap.get(tc)![0]);
          ch.cSizes.push(2);
        }
      }
    }
  }

  if (channels.size === 0 && gpsOffsets.length === 0) {
    throw new Error(
      `File '${filename || 'telemetry.xrk'}' contains no decodable AiM channels or GPS records.`
    );
  }

  // Decode populated <hCHS> channels into (tcArray, valArray)
  const sortedChIdxs = [...channels.keys()].sort((a, b) => a - b);
  const decodedChannels = new Map<number, { tcs: Float64Array; vals: Float64Array }>();
  let nonGpsMaxEnd: number | null = null;

  for (const chIdx of sortedChIdxs) {
    const ch = channels.get(chIdx)!;
    if (ch.name === 'StrtRec' || ch.name === 'StartRec' || ch.name === 'Master Clk') {
      continue;
    }
    const isManual = ch.name === 'Calculated_Gear' || ch.name === 'PreCalcGear';
    const decInfo = XRK_DECODER_INFO[ch.decoder];
    if (!isManual && !decInfo) continue;
    const sampleSize = isManual ? 8 : decInfo[0];

    const grp = ch.groupIdx !== null ? groups.get(ch.groupIdx) : undefined;
    let tcsArr: Float64Array;
    let valsArr: Float64Array;

    if (grp !== undefined && grp.tcs.length > 0 && grp.stride > 0) {
      const nRows = grp.tcs.length;
      tcsArr = new Float64Array(nRows);
      valsArr = new Float64Array(nRows);
      const off0 = ch.groupOffset;
      const avail = grp.stride - off0;
      if (avail < sampleSize) continue;
      for (let r = 0; r < nRows; r++) {
        tcsArr[r] = grp.tcs[r];
        const v = decodeSample(dv, grp.offsets[r] + off0, avail, ch.decoder, isManual);
        valsArr[r] = Number.isFinite(v) ? (ch.isVolts ? v / 1000.0 : v) : NaN;
      }
    } else {
      let tcsList: number[];
      let offsetsList: number[];
      let sizesList: number[] | null = null;
      let fixedAvail = ch.dataSize;

      if (ch.sTcs.length > 0) {
        tcsList = ch.sTcs;
        offsetsList = ch.sOffsets;
      } else if (ch.cTcs.length > 0) {
        tcsList = ch.cTcs;
        offsetsList = ch.cOffsets;
        sizesList = ch.cSizes;
      } else if (ch.mTcs.length > 0) {
        tcsList = ch.mTcs;
        offsetsList = ch.mOffsets;
      } else {
        continue;
      }

      const nRows = tcsList.length;
      if (nRows === 0) continue;
      if (!sizesList && fixedAvail < sampleSize) continue;

      tcsArr = new Float64Array(nRows);
      valsArr = new Float64Array(nRows);
      for (let r = 0; r < nRows; r++) {
        tcsArr[r] = tcsList[r];
        const avail = sizesList ? sizesList[r] : fixedAvail;
        const v = decodeSample(dv, offsetsList[r], avail, ch.decoder, isManual);
        valsArr[r] = Number.isFinite(v) ? (ch.isVolts ? v / 1000.0 : v) : NaN;
      }
    }

    decodedChannels.set(chIdx, { tcs: tcsArr, vals: valsArr });
    const maxTc = tcsArr[tcsArr.length - 1];
    if (nonGpsMaxEnd === null || maxTc > nonGpsMaxEnd) {
      nonGpsMaxEnd = maxTc;
    }
  }

  // Reserve canonical GPS column names and deduplicate CHS display names
  const reservedNames = [
    'Time',
    'GPS Speed',
    'GPS Latitude',
    'GPS Longitude',
    'GPS Altitude',
    'GPS Satellites',
    'GPS_LateralAcc',
  ];
  const seenNames = new Map<string, number>();
  if (gpsOffsets.length > 0) {
    for (const nm of reservedNames) seenNames.set(nm, 1);
  }
  const displayNames = new Map<number, string>();
  for (const chIdx of sortedChIdxs) {
    const base = channels.get(chIdx)!.name;
    const cnt = (seenNames.get(base) ?? 0) + 1;
    seenNames.set(base, cnt);
    displayNames.set(chIdx, cnt > 1 ? `${base} dup ${cnt}` : base);
  }

  const colNames: string[] = [];
  const colUnits: string[] = [];
  const colArrays: Float64Array[] = [];
  const colIndexByName = new Map<string, number>();

  const pushColumn = (name: string, unit: string, arr: Float64Array): void => {
    colIndexByName.set(name, colNames.length);
    colNames.push(name);
    colUnits.push(unit);
    colArrays.push(arr);
  };

  let baseTc: Float64Array;
  let anchorTc: number;
  let utcIso: string | null = null;

  if (gpsOffsets.length > 0) {
    const nGpsRaw = gpsOffsets.length;
    const rawTc = new Float64Array(nGpsRaw);
    for (let i = 0; i < nGpsRaw; i++) {
      rawTc[i] = dv.getInt32(gpsOffsets[i], true);
    }
    fixGpsTimecodesInplace(rawTc);

    const posDts: number[] = [];
    for (let i = 1; i < nGpsRaw; i++) {
      const dt = rawTc[i] - rawTc[i - 1];
      if (dt > 0 && dt < 1000) posDts.push(dt);
    }
    posDts.sort((a, b) => a - b);
    const expectedDtMs = posDts.length > 0 ? medianSorted(Float64Array.from(posDts)) : 40.0;
    const correctedTc = detectAndApplyGpsGapCorrections(rawTc, gnfiTcs, nonGpsMaxEnd, expectedDtMs);

    // Filter strictly increasing GPS timestamps
    const keptIdxs: number[] = [0];
    let maxSoFar = correctedTc[0];
    for (let i = 1; i < nGpsRaw; i++) {
      if (correctedTc[i] > maxSoFar) {
        maxSoFar = correctedTc[i];
        keptIdxs.push(i);
      }
    }

    const nGps = keptIdxs.length;
    baseTc = new Float64Array(nGps);
    const xCm = new Int32Array(nGps);
    const yCm = new Int32Array(nGps);
    const zCm = new Int32Array(nGps);
    const vxCms = new Int32Array(nGps);
    const vyCms = new Int32Array(nGps);
    const vzCms = new Int32Array(nGps);
    const sats = new Float64Array(nGps);
    const speedMs = new Float64Array(nGps);
    const speedKmh = new Float64Array(nGps);
    const validFixUnixS: number[] = [];

    for (let k = 0; k < nGps; k++) {
      const rawIdx = keptIdxs[k];
      const off = gpsOffsets[rawIdx];
      baseTc[k] = correctedTc[rawIdx];

      const itow = dv.getUint32(off + 4, true);
      const week = dv.getUint16(off + 12, true);
      const fix = data[off + 14];

      xCm[k] = dv.getInt32(off + 16, true);
      yCm[k] = dv.getInt32(off + 20, true);
      zCm[k] = dv.getInt32(off + 24, true);
      vxCms[k] = dv.getInt32(off + 32, true);
      vyCms[k] = dv.getInt32(off + 36, true);
      vzCms[k] = dv.getInt32(off + 40, true);
      sats[k] = data[off + 51];

      const vx = vxCms[k];
      const vy = vyCms[k];
      const vz = vzCms[k];
      const vMs = Math.sqrt(vx * vx + vy * vy + vz * vz) / 100.0;
      speedMs[k] = vMs;
      speedKmh[k] = vMs * 3.6;

      if (fix >= 2 && week > 1000) {
        validFixUnixS.push(GPS_EPOCH_UNIX + week * 604800.0 + itow / 1000.0 - GPS_LEAP_SECONDS);
      }
    }

    if (validFixUnixS.length > 0) {
      const midUnixS = validFixUnixS[Math.floor(validFixUnixS.length / 2)];
      const d = new Date(Math.round(midUnixS * 1000));
      if (!Number.isNaN(d.getTime())) {
        utcIso = d.toISOString().replace(/\.\d{3}Z$/, 'Z');
      }
    }

    const { lat, lon, alt } = ecefToLlaVermeille2003(xCm, yCm, zCm);
    const gpsLatAcc = deriveGpsLateralAcc(lat, lon, vxCms, vyCms, vzCms, speedMs, baseTc);

    anchorTc = baseTc[0];
    for (let k = 0; k < nGps; k++) {
      if (Number.isFinite(lat[k]) && Math.abs(lat[k]) > 0.001) {
        anchorTc = baseTc[k];
        break;
      }
    }

    const timeS = new Float64Array(nGps);
    for (let k = 0; k < nGps; k++) {
      timeS[k] = (baseTc[k] - anchorTc) / 1000.0;
    }

    pushColumn('Time', 's', timeS);
    pushColumn('GPS Speed', 'km/h', speedKmh);
    pushColumn('GPS Latitude', 'deg', lat);
    pushColumn('GPS Longitude', 'deg', lon);
    pushColumn('GPS Altitude', 'm', alt);
    pushColumn('GPS Satellites', '', sats);
    pushColumn('GPS_LateralAcc', 'g', gpsLatAcc);
  } else {
    if (decodedChannels.size === 0) {
      throw new Error(
        `File '${filename || 'telemetry.xrk'}' contains no recorded telemetry samples.`
      );
    }
    let longestIdx = -1;
    let longestLen = -1;
    for (const [chIdx, dec] of decodedChannels.entries()) {
      if (dec.tcs.length > longestLen) {
        longestLen = dec.tcs.length;
        longestIdx = chIdx;
      }
    }
    baseTc = decodedChannels.get(longestIdx)!.tcs;
    anchorTc = baseTc[0];
    const timeS = new Float64Array(baseTc.length);
    for (let k = 0; k < baseTc.length; k++) {
      timeS[k] = (baseTc[k] - anchorTc) / 1000.0;
    }
    pushColumn('Time', 's', timeS);
  }

  // Fallback UTC date/time from <hTMD> + <hTMT> if GPS week was unavailable
  if (utcIso === null && meta['TMD']) {
    const tmd = meta['TMD'].trim();
    const tmt = (meta['TMT'] || '12:00:00').trim();
    const tParts = tmt.split(':').map(Number);
    const hh = Number.isFinite(tParts[0]) ? tParts[0] : 12;
    const mm = Number.isFinite(tParts[1]) ? tParts[1] : 0;
    const ss = Number.isFinite(tParts[2]) ? Math.floor(tParts[2]) : 0;

    let year = NaN;
    let month = NaN;
    let day = NaN;
    const isoMatch = tmd.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const slashMatch = tmd.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (isoMatch) {
      year = Number(isoMatch[1]);
      month = Number(isoMatch[2]);
      day = Number(isoMatch[3]);
    } else if (slashMatch) {
      const a = Number(slashMatch[1]);
      const b = Number(slashMatch[2]);
      year = Number(slashMatch[3]);
      if (a > 12) {
        day = a;
        month = b;
      } else {
        month = a;
        day = b;
      }
    }
    if (Number.isFinite(year) && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const dtUtc = new Date(Date.UTC(year, month - 1, day, hh, mm, ss));
      if (!Number.isNaN(dtUtc.getTime())) {
        utcIso = dtUtc.toISOString().replace(/\.\d{3}Z$/, 'Z');
      }
    }
  }

  // Resample all populated <hCHS> channels onto baseTc (1:1 with numpy.interp & searchsorted)
  const nBase = baseTc.length;
  let hasExplicitThrottleBlade = false;
  const pedalCandidates: Array<{ colName: string; chIdx: number }> = [];

  for (const chIdx of sortedChIdxs) {
    const dec = decodedChannels.get(chIdx);
    if (!dec) continue;
    const ch = channels.get(chIdx)!;
    const colName = displayNames.get(chIdx)!;
    const { tcs: chTc, vals: chVal } = dec;
    const chLen = chTc.length;

    const decInfo = XRK_DECODER_INFO[ch.decoder];
    let interp = decInfo ? decInfo[1] : false;
    if (ch.name === 'Calculated_Gear' || ch.name === 'PreCalcGear') {
      interp = false;
    }

    const resampled = new Float64Array(nBase);
    if (chLen === 1) {
      resampled.fill(chVal[0]);
    } else if (interp) {
      let ptr = 0;
      const firstT = chTc[0];
      const lastT = chTc[chLen - 1];
      const firstV = chVal[0];
      const lastV = chVal[chLen - 1];
      for (let i = 0; i < nBase; i++) {
        const t = baseTc[i];
        if (t <= firstT) {
          resampled[i] = firstV;
        } else if (t >= lastT) {
          resampled[i] = lastV;
        } else {
          while (ptr + 1 < chLen - 1 && chTc[ptr + 1] < t) {
            ptr++;
          }
          const t0 = chTc[ptr];
          const t1 = chTc[ptr + 1];
          const span = t1 - t0;
          resampled[i] =
            span > 0 ? chVal[ptr] + ((t - t0) / span) * (chVal[ptr + 1] - chVal[ptr]) : chVal[ptr];
        }
      }
    } else {
      let ptr = 0;
      for (let i = 0; i < nBase; i++) {
        const t = baseTc[i];
        while (ptr + 1 < chLen && chTc[ptr + 1] <= t) {
          ptr++;
        }
        resampled[i] = chVal[ptr];
      }
    }

    pushColumn(colName, ch.unit, resampled);

    const lowNm = colName.toLowerCase().replace(/ /g, '_');
    if (
      lowNm === 'throttle' ||
      lowNm.includes('tps') ||
      lowNm.includes('throttle_blade') ||
      lowNm.includes('throttle_plate') ||
      lowNm.includes('throttle_pos') ||
      lowNm.includes('dbw_throttle')
    ) {
      hasExplicitThrottleBlade = true;
    } else if (
      lowNm.includes('pedal_pos') ||
      lowNm.includes('pedalpos') ||
      lowNm.includes('pps') ||
      lowNm.includes('aps') ||
      lowNm.includes('accel_pedal')
    ) {
      pedalCandidates.push({ colName, chIdx });
    }
  }

  // Align <hGPS> filter delay (typically ~160 ms on 25 Hz AiM Solo2 DL / MXS) against zero-lag CAN speed when present
  const gpsSpdColIdx = colIndexByName.get('GPS Speed');
  const timeColIdx = colIndexByName.get('Time');
  if (gpsSpdColIdx !== undefined && timeColIdx !== undefined && nBase >= 200) {
    let canSpdColIdx: number | undefined;
    for (let c = 0; c < colNames.length; c++) {
      const lnm = colNames[c].toLowerCase().trim();
      if (
        !lnm.startsWith('gps') &&
        (lnm === 'speed' ||
          lnm === 'vehicle speed' ||
          lnm === 'vehicle_speed' ||
          lnm === 'veh_speed' ||
          lnm === 'wheel speed' ||
          lnm === 'wheel_speed' ||
          lnm === 'can speed' ||
          lnm === 'can_speed')
      ) {
        canSpdColIdx = c;
        break;
      }
    }
    if (canSpdColIdx !== undefined) {
      const uSpd = colUnits[canSpdColIdx].toLowerCase().trim();
      const spdMult = uSpd === 'mph' ? 1.609344 : uSpd === 'm/s' || uSpd === 'mps' ? 3.6 : 1.0;
      const vg = colArrays[gpsSpdColIdx];
      const vcRaw = colArrays[canSpdColIdx];
      const ratios: number[] = [];
      for (let i = 0; i < nBase; i++) {
        const gVal = vg[i];
        const cVal = vcRaw[i] * spdMult;
        if (Number.isFinite(gVal) && Number.isFinite(cVal) && gVal > 50.0 && cVal > 50.0) {
          ratios.push(gVal / cVal);
        }
      }
      if (ratios.length >= 200) {
        ratios.sort((a, b) => a - b);
        const scaleC = medianSorted(Float64Array.from(ratios));
        if (scaleC >= 0.95 && scaleC <= 1.05) {
          const vcScaled = new Float64Array(nBase);
          for (let i = 0; i < nBase; i++) vcScaled[i] = vcRaw[i] * spdMult * scaleC;

          const tArr = colArrays[timeColIdx];
          const posDts: number[] = [];
          for (let i = 1; i < nBase; i++) {
            const dti = tArr[i] - tArr[i - 1];
            if (dti > 0.004) posDts.push(dti);
          }
          posDts.sort((a, b) => a - b);
          const dtGps = posDts.length > 0 ? medianSorted(Float64Array.from(posDts)) : 0.04;
          const maxLag = Math.min(12, Math.max(1, Math.round(0.32 / dtGps)));

          const mseByK = new Map<number, number>();
          for (let k = 0; k <= maxLag; k++) {
            const lenK = nBase - k;
            let sumSq = 0.0;
            let cntK = 0;
            for (let i = 0; i < lenK; i++) {
              const a = vg[i + k];
              const b = vcScaled[i];
              if (
                Number.isFinite(a) &&
                Number.isFinite(b) &&
                a > 50.0 &&
                b > 50.0 &&
                Math.abs(a - b) < 12.0
              ) {
                const diff = a - b;
                sumSq += diff * diff;
                cntK++;
              }
            }
            if (cntK >= 150) {
              mseByK.set(k, sumSq / cntK);
            }
          }

          if (mseByK.has(0) && mseByK.size >= 2) {
            let bestK = 0;
            let bestMse = mseByK.get(0)!;
            for (const [k, mseVal] of mseByK.entries()) {
              if (mseVal < bestMse) {
                bestMse = mseVal;
                bestK = k;
              }
            }
            if (bestK > 0 && bestMse <= 0.92 * mseByK.get(0)!) {
              const gpsShiftNames = [
                'GPS Speed',
                'GPS Latitude',
                'GPS Longitude',
                'GPS Altitude',
                'GPS Satellites',
                'GPS_LateralAcc',
              ];
              for (const gNm of gpsShiftNames) {
                const gIdx = colIndexByName.get(gNm);
                if (gIdx !== undefined) {
                  const src = colArrays[gIdx];
                  const shifted = new Float64Array(nBase);
                  shifted.set(src.subarray(bestK), 0);
                  const tailVal = src[nBase - 1];
                  for (let j = nBase - bestK; j < nBase; j++) shifted[j] = tailVal;
                  colArrays[gIdx] = shifted;
                }
              }
            }
          }
        }
      }
    }
  }

  // Calibrate uncalibrated CAN kickdown-stop pedal channels (e.g. BMW MS45/MSS54 PEDAL_POSITION)
  if (!hasExplicitThrottleBlade && pedalCandidates.length > 0) {
    for (const { colName, chIdx } of pedalCandidates) {
      const ch = channels.get(chIdx)!;
      if (ch.calibrated || ch.unit !== '%') continue;
      const rawVals = decodedChannels.get(chIdx)!.vals;
      const finiteList: number[] = [];
      for (let i = 0; i < rawVals.length; i++) {
        if (Number.isFinite(rawVals[i])) finiteList.push(rawVals[i]);
      }
      if (finiteList.length < 50) continue;
      finiteList.sort((a, b) => a - b);
      const sortedFinite = Float64Array.from(finiteList);
      const pMin = sortedFinite[0];
      const p995 = percentileSorted(sortedFinite, 99.5);

      const hiList: number[] = [];
      for (let i = 0; i < sortedFinite.length; i++) {
        if (sortedFinite[i] > 70.0) hiList.push(sortedFinite[i]);
      }
      if (pMin <= 5.0 && p995 >= 84.0 && p995 <= 90.0 && hiList.length >= 25) {
        const medHi = medianSorted(Float64Array.from(hiList));
        if (p995 - medHi <= 1.5) {
          const colIdx = colIndexByName.get(colName);
          if (colIdx !== undefined) {
            const arr = colArrays[colIdx];
            const scale = 100.0 / p995;
            for (let i = 0; i < arr.length; i++) {
              arr[i] = Math.min(100.0, Math.max(0.0, arr[i] * scale));
            }
          }
        }
      }
    }
  }

  // Extract lap boundary beacon markers (seconds relative to anchorTc)
  const normLaps = normalizeLapMessages(lapsRaw);
  const beaconMarkers: number[] = [];
  if (normLaps.length > 0) {
    for (const [, , endMs] of normLaps) {
      beaconMarkers.push((endMs - anchorTc) / 1000.0);
    }
    if (normLaps.length === 1 && nBase > 1) {
      const cutS = beaconMarkers[0];
      const timeArr = colArrays[colIndexByName.get('Time')!];
      if (cutS > 5.0 && cutS < timeArr[nBase - 1] - 5.0) {
        const lapArr = new Float64Array(nBase);
        for (let i = 0; i < nBase; i++) {
          lapArr[i] = timeArr[i] < cutS ? 1.0 : 2.0;
        }
        pushColumn('Lap', '#', lapArr);
      }
    }
  }

  // Extract median coolant temperature (°C) and exterior ambient air temperature (°C) if logged
  let coolantC: number | null = null;
  let outsideTempC: number | null = null;
  for (let c = 0; c < colNames.length; c++) {
    const lnm = colNames[c].toLowerCase();
    if (
      coolantC === null &&
      (lnm.includes('water_temp') ||
        lnm.includes('coolant') ||
        lnm.includes('ect') ||
        lnm.includes('engine_temp') ||
        lnm.includes('water temp'))
    ) {
      const arr = colArrays[c];
      const fv: number[] = [];
      for (let i = 0; i < arr.length; i++) {
        if (Number.isFinite(arr[i]) && arr[i] > 20.0 && arr[i] < 150.0) {
          fv.push(arr[i]);
        }
      }
      if (fv.length >= 10) {
        fv.sort((a, b) => a - b);
        const medVal = medianSorted(Float64Array.from(fv));
        coolantC = colUnits[c].toLowerCase() === 'f' ? (medVal - 32.0) * (5.0 / 9.0) : medVal;
      }
    }
    if (
      outsideTempC === null &&
      (lnm.includes('temp_outside') ||
        lnm.includes('outside_temp') ||
        lnm.includes('ambient_temp') ||
        lnm.includes('ext_temp') ||
        lnm.includes('air_temp_ext'))
    ) {
      const arr = colArrays[c];
      const fv: number[] = [];
      for (let i = 0; i < arr.length; i++) {
        if (Number.isFinite(arr[i]) && arr[i] > -15.0 && arr[i] < 130.0) {
          fv.push(arr[i]);
        }
      }
      if (fv.length >= 10) {
        fv.sort((a, b) => a - b);
        const medVal = medianSorted(Float64Array.from(fv));
        const uLow = colUnits[c].toLowerCase();
        const candC =
          uLow === 'f' || (uLow !== 'c' && medVal > 55.0) ? (medVal - 32.0) * (5.0 / 9.0) : medVal;
        if (candC >= -15.0 && candC <= 55.0) {
          outsideTempC = candC;
        }
      }
    }
  }

  return {
    platform,
    headers: colNames,
    units: colUnits,
    columns: colArrays,
    rowCount: nBase,
    beaconMarkers,
    metadata: {
      vehicle: meta['VEH'] || '',
      track: meta['TRK'] || '',
      trackSf,
      racer: meta['RCR'] || '',
      sessionType: meta['VTY'] || '',
      championship: meta['CMP'] || '',
      utcIso,
      coolantC,
      outsideTempC,
    },
  };
}

export interface XrkExtractedSessionGeo {
  latDeg: number;
  lonDeg: number;
  altM: number;
  utcTimestampIso: string | null;
  gpsClockHourUtc: number | null;
  gpsClockHhMm: string | null;
  medianCoolantF: number | null;
  venueHint: string | null;
}

export function extractXrkGeoAndTimestamp(
  rawBytes: Uint8Array,
  filename = ''
): XrkExtractedSessionGeo | null {
  try {
    const parsed = parseXrkBytes(rawBytes, filename);
    const idxLat = parsed.headers.indexOf('GPS Latitude');
    const idxLon = parsed.headers.indexOf('GPS Longitude');
    const idxAlt = parsed.headers.indexOf('GPS Altitude');
    if (idxLat < 0 || idxLon < 0) return null;

    const latCol = parsed.columns[idxLat];
    const lonCol = parsed.columns[idxLon];
    const altCol = idxAlt >= 0 ? parsed.columns[idxAlt] : null;

    const validLats: number[] = [];
    const validLons: number[] = [];
    const validAlts: number[] = [];
    const step = Math.max(1, Math.floor(parsed.rowCount / 400));

    for (let i = 0; i < parsed.rowCount; i += step) {
      const la = latCol[i];
      const lo = lonCol[i];
      if (Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) > 0.05 && Math.abs(la) <= 90) {
        validLats.push(la);
        validLons.push(lo);
        if (altCol && Number.isFinite(altCol[i])) validAlts.push(altCol[i]);
      }
    }
    if (validLats.length === 0) return null;

    validLats.sort((a, b) => a - b);
    validLons.sort((a, b) => a - b);
    validAlts.sort((a, b) => a - b);

    const latDeg = medianSorted(Float64Array.from(validLats));
    const lonDeg = medianSorted(Float64Array.from(validLons));
    const altM = validAlts.length > 0 ? medianSorted(Float64Array.from(validAlts)) : 30.0;

    const utcIso = parsed.metadata.utcIso;
    let gpsClockHourUtc: number | null = null;
    let gpsClockHhMm: string | null = null;
    if (utcIso && /^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2})/.test(utcIso)) {
      const hh = Number(utcIso.slice(11, 13));
      const mm = Number(utcIso.slice(14, 16));
      gpsClockHourUtc = hh + mm / 60.0;
      gpsClockHhMm = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }

    const medianCoolantF =
      parsed.metadata.coolantC !== null ? parsed.metadata.coolantC * (9.0 / 5.0) + 32.0 : null;

    return {
      latDeg,
      lonDeg,
      altM,
      utcTimestampIso: utcIso,
      gpsClockHourUtc,
      gpsClockHhMm,
      medianCoolantF,
      venueHint: parsed.metadata.track || null,
    };
  } catch {
    return null;
  }
}
