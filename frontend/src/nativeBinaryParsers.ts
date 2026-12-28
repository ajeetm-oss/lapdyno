import {
  extractXrkGeoAndTimestamp,
  isXrkOrXrzBytes,
  parseXrkBytes,
  type XrkExtractedSessionGeo,
  type XrkParseOutput,
} from './xrkParser';

/**
 * Native client-side binary telemetry parsers for:
 *  - AiM RaceStudio 2/3 (.XRK, .XRZ, .ZRK — raw, zlib, deflate, gzip, or PKZIP-wrapped)
 *  - MoTeC i2 / C125 / C127 / M1 / ADL (.LD + optional .LDX beacon XML sidecar)
 *  - iRacing / MoTeC (.IBT binary SDK telemetry)
 *
 * Mirrors backend/app/native_binary_parsers.py 1-to-1.
 */

function latin1Slice(buf: Uint8Array, start: number, end: number): string {
  let out = '';
  const hi = Math.min(end, buf.length);
  for (let i = Math.max(0, start); i < hi; i++) {
    out += String.fromCharCode(buf[i]);
  }
  return out;
}

function nullTermStr(buf: Uint8Array, start: number, end: number): string {
  let stop = Math.min(end, buf.length);
  for (let i = Math.max(0, start); i < stop; i++) {
    if (buf[i] === 0) {
      stop = i;
      break;
    }
  }
  return latin1Slice(buf, start, stop).trim();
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

function medianOfSorted(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  const mid = n >> 1;
  return (n & 1) === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
}

// ============================================================================
// 1. MoTeC .LD (+ .LDX XML Sidecar) Native Binary Parser
// ============================================================================

export function hasMotecLdMagic(buf: Uint8Array): boolean {
  if (buf.length < 128) return false;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const marker = dv.getUint32(0, true);
  if (marker !== 0x40) return false;
  const metaPtr = dv.getUint32(8, true);
  const dataPtr = dv.getUint32(12, true);
  return metaPtr >= 64 && metaPtr + 84 <= buf.length && dataPtr >= metaPtr && dataPtr <= buf.length;
}

export function isMotecLdBytes(buf: Uint8Array, filename = ''): boolean {
  if (hasMotecLdMagic(buf)) return true;
  return filename.toLowerCase().endsWith('.ld') && buf.length >= 128 && buf[0] === 0x40;
}

export function parseMotecLdxBeacons(ldxBytes: Uint8Array, maxDurationSec?: number): number[] {
  try {
    const xml = new TextDecoder('utf-8', { fatal: false }).decode(ldxBytes);
    const rawTimes: number[] = [];
    const markerRe = /<Marker\b[^>]*>/gi;
    let m: RegExpExecArray | null;
    while ((m = markerRe.exec(xml)) !== null) {
      const tag = m[0];
      if (/(?:Type|ClassName)\s*=\s*["']([^"']+)["']/i.test(tag)) {
        const tm = tag.match(/(?:Type|ClassName)\s*=\s*["']([^"']+)["']/i);
        if (tm && !/bcn|beacon|lap/i.test(tm[1])) continue;
      }
      const timeMatch = tag.match(/\bTime\s*=\s*["']([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)["']/i);
      if (timeMatch) {
        const v = Number(timeMatch[1]);
        if (Number.isFinite(v) && v >= 0) rawTimes.push(v);
      }
    }
    if (rawTimes.length === 0) return [];
    rawTimes.sort((a, b) => a - b);
    const maxT = rawTimes[rawTimes.length - 1];
    // ACC/acti .ldx files store Time in microseconds (1e-6 s); i2 stores floating-point seconds
    const scale =
      (maxDurationSec && maxDurationSec > 0 && maxT > maxDurationSec * 50.0) || maxT > 100000.0
        ? 1e-6
        : 1.0;
    const beacons: number[] = [];
    for (const rt of rawTimes) {
      const ts = rt * scale;
      if (beacons.length === 0 || ts - beacons[beacons.length - 1] >= 15.0) {
        beacons.push(ts);
      }
    }
    return beacons;
  } catch {
    return [];
  }
}

function parseMotecDateUtcIso(dateStr: string, timeStr: string): string | null {
  const dClean = dateStr.trim();
  const tClean = timeStr.trim();
  if (!dClean) return null;

  let yyyy = 0;
  let mm = 0;
  let dd = 0;
  const dmy = dClean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  const ymd = dClean.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (ymd) {
    yyyy = Number(ymd[1]);
    mm = Number(ymd[2]);
    dd = Number(ymd[3]);
  } else if (dmy) {
    dd = Number(dmy[1]);
    mm = Number(dmy[2]);
    yyyy = Number(dmy[3]);
    if (yyyy < 100) yyyy += 2000;
  } else {
    return null;
  }

  if (yyyy < 1990 || yyyy > 2100 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;

  let hh = 12;
  let mi = 0;
  let ss = 0;
  const tm = tClean.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (tm) {
    hh = Math.min(23, Math.max(0, Number(tm[1])));
    mi = Math.min(59, Math.max(0, Number(tm[2])));
    ss = tm[3] ? Math.min(59, Math.max(0, Number(tm[3]))) : 0;
  }

  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `${yyyy}-${pad2(mm)}-${pad2(dd)}T${pad2(hh)}:${pad2(mi)}:${pad2(ss)}Z`;
}

interface DecodedLdChannel {
  name: string;
  unit: string;
  freqHz: number;
  isDiscrete: boolean;
  values: Float64Array;
}

export function parseMotecLdBytes(
  rawBytes: Uint8Array,
  filename = '',
  companionLdxBytes?: Uint8Array | null
): XrkParseOutput {
  if (!hasMotecLdMagic(rawBytes)) {
    throw new Error(
      `File "${filename || 'session.ld'}" is not an unencrypted standard MoTeC .LD binary log (or uses encrypted MoTeC Pro M1/T2 security). Please export the session to .CSV in MoTeC i2 Pro and upload again.`
    );
  }

  const dv = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
  const metaPtr = dv.getUint32(8, true);
  const eventPtr = dv.getUint32(36, true);

  let dateStr = '';
  let timeStr = '';
  let driver = '';
  let vehicle = '';
  let venue = '';

  if (rawBytes.length >= 414) {
    dateStr = nullTermStr(rawBytes, 94, 110);
    timeStr = nullTermStr(rawBytes, 126, 142);
    driver = nullTermStr(rawBytes, 158, 222);
    vehicle = nullTermStr(rawBytes, 222, 286);
    venue = nullTermStr(rawBytes, 350, 414);
  }

  if (eventPtr > 0 && eventPtr + 1154 <= rawBytes.length) {
    const venuePtr = dv.getUint16(eventPtr + 1152, true);
    if (venuePtr > 0 && venuePtr + 64 <= rawBytes.length) {
      const evVenue = nullTermStr(rawBytes, venuePtr, venuePtr + 64);
      if (!venue && evVenue) venue = evVenue;
      if (venuePtr + 1100 <= rawBytes.length) {
        const vehPtr = dv.getUint16(venuePtr + 1098, true);
        if (vehPtr > 0 && vehPtr + 260 <= rawBytes.length) {
          const vId = nullTermStr(rawBytes, vehPtr, vehPtr + 64);
          const vType = nullTermStr(rawBytes, vehPtr + 196, vehPtr + 228);
          if (!vehicle) vehicle = vType || vId;
        }
      }
    }
  }

  const decodedChans: DecodedLdChannel[] = [];
  const visited = new Set<number>();
  let cur = metaPtr;

  while (cur > 0 && cur + 84 <= rawBytes.length && visited.size < 2048) {
    if (visited.has(cur)) break;
    visited.add(cur);

    const nextPtr = dv.getUint32(cur + 4, true);
    const chDataPtr = dv.getUint32(cur + 8, true);
    const nData = dv.getUint32(cur + 12, true);
    const dtypeA = dv.getUint16(cur + 18, true);
    const dtypeSz = dv.getUint16(cur + 20, true);
    const freqHzRaw = dv.getUint16(cur + 22, true);
    const shift = dv.getInt16(cur + 24, true);
    const mul = dv.getInt16(cur + 26, true);
    const scale = dv.getInt16(cur + 28, true);
    const dec = dv.getInt16(cur + 30, true);

    const longName = nullTermStr(rawBytes, cur + 32, cur + 64);
    let shortName = '';
    let unit = '';
    if (nextPtr > cur && nextPtr - cur === 116) {
      unit = nullTermStr(rawBytes, cur + 64, cur + 76);
    } else {
      shortName = nullTermStr(rawBytes, cur + 64, cur + 72);
      unit = nullTermStr(rawBytes, cur + 72, cur + 84);
    }
    const name = longName || shortName;
    const freqHz = freqHzRaw > 0 ? freqHzRaw : 10;

    let elemBytes = 0;
    let readerKind: 'f16' | 'f32' | 'f64' | 'i8' | 'i16' | 'i32' | null = null;
    if (dtypeA === 0x07) {
      if (dtypeSz === 2) {
        elemBytes = 2;
        readerKind = 'f16';
      } else if (dtypeSz === 4) {
        elemBytes = 4;
        readerKind = 'f32';
      }
    } else if (dtypeA === 0x08 && dtypeSz === 8) {
      elemBytes = 8;
      readerKind = 'f64';
    } else if (dtypeA === 0 || dtypeA === 1 || dtypeA === 2 || dtypeA === 3 || dtypeA === 5) {
      if (dtypeSz === 1) {
        elemBytes = 1;
        readerKind = 'i8';
      } else if (dtypeSz === 2) {
        elemBytes = 2;
        readerKind = 'i16';
      } else if (dtypeSz === 4) {
        elemBytes = 4;
        readerKind = 'i32';
      }
    }

    if (name && readerKind && elemBytes > 0 && nData > 0 && chDataPtr + elemBytes <= rawBytes.length) {
      const availCount = Math.min(nData, Math.floor((rawBytes.length - chDataPtr) / elemBytes));
      if (availCount > 0) {
        const vals = new Float64Array(availCount);
        const effScale = scale === 0 ? 1.0 : scale;
        const effMul = mul === 0 ? 1.0 : mul;
        const decFactor = dec === 0 ? 1.0 : Math.pow(10.0, -dec);

        let maxAbs = 0;
        for (let i = 0; i < availCount; i++) {
          const off = chDataPtr + i * elemBytes;
          let rawVal = 0;
          if (readerKind === 'f32') rawVal = dv.getFloat32(off, true);
          else if (readerKind === 'f64') rawVal = dv.getFloat64(off, true);
          else if (readerKind === 'f16') rawVal = decodeFloat16(dv.getUint16(off, true));
          else if (readerKind === 'i16') rawVal = dv.getInt16(off, true);
          else if (readerKind === 'i32') rawVal = dv.getInt32(off, true);
          else rawVal = dv.getInt8(off);

          const phys = ((rawVal / effScale) * decFactor + shift) * effMul;
          vals[i] = phys;
          const a = Math.abs(phys);
          if (Number.isFinite(a) && a > maxAbs) maxAbs = a;
        }

        const lowName = name.toLowerCase();
        // Auto-convert integer 1e-7 deg GNSS coordinates if unscaled in header
        if ((lowName.includes('lat') || lowName.includes('lon')) && !lowName.includes('acc') && !lowName.includes('g ')) {
          if (maxAbs > 360.0 && maxAbs <= 1.8e9) {
            for (let i = 0; i < availCount; i++) vals[i] *= 1e-7;
          }
        }

        const isDiscrete =
          /\b(gear|lap|beacon|sats|satellites)\b/i.test(lowName) || unit.toLowerCase() === 'gear';
        decodedChans.push({ name, unit, freqHz, isDiscrete, values: vals });
      }
    }

    cur = nextPtr;
  }

  if (decodedChans.length === 0) {
    throw new Error(
      `File "${filename || 'session.ld'}" contains no readable MoTeC .LD channels (encrypted MoTeC M1/Pro logs must be exported to .CSV in MoTeC i2 Pro).`
    );
  }

  let maxDurS = 0;
  let speedOrGpsHz = 0;
  for (const ch of decodedChans) {
    const dur = ch.values.length / Math.max(1, ch.freqHz);
    if (dur > maxDurS) maxDurS = dur;
    if (/speed|vel|lat|lon/i.test(ch.name) && ch.freqHz >= 5 && ch.freqHz <= 50) {
      if (ch.freqHz > speedOrGpsHz) speedOrGpsHz = ch.freqHz;
    }
  }

  const baseHz = speedOrGpsHz > 0 ? Math.min(25, Math.max(10, speedOrGpsHz)) : 20;
  const rowCount = Math.min(250000, Math.max(2, Math.round(maxDurS * baseHz)));
  const dt = 1.0 / baseHz;

  const timeCol = new Float64Array(rowCount);
  for (let i = 0; i < rowCount; i++) timeCol[i] = i * dt;

  const headers: string[] = ['Time'];
  const units: string[] = ['s'];
  const columns: Float64Array[] = [timeCol];
  const seenNames = new Set<string>(['time']);

  let beaconChan: DecodedLdChannel | null = null;
  for (const ch of decodedChans) {
    const low = ch.name.toLowerCase();
    if (!beaconChan && (low === 'beacon' || low === 'lap beacon' || low === 'beacon_marker')) {
      beaconChan = ch;
    }
    let colName = ch.name;
    let dedup = 2;
    while (seenNames.has(colName.toLowerCase())) {
      colName = `${ch.name}_${dedup++}`;
    }
    seenNames.add(colName.toLowerCase());

    const resampled = new Float64Array(rowCount);
    const src = ch.values;
    const nSrc = src.length;
    if (nSrc === 1) {
      resampled.fill(src[0]);
    } else {
      for (let i = 0; i < rowCount; i++) {
        const pos = timeCol[i] * ch.freqHz;
        if (ch.isDiscrete) {
          const idx = Math.min(nSrc - 1, Math.max(0, Math.round(pos)));
          resampled[i] = src[idx];
        } else {
          const idx0 = Math.min(nSrc - 1, Math.max(0, Math.floor(pos)));
          const idx1 = Math.min(nSrc - 1, idx0 + 1);
          const frac = Math.max(0, Math.min(1, pos - idx0));
          resampled[i] = src[idx0] + frac * (src[idx1] - src[idx0]);
        }
      }
    }

    headers.push(colName);
    units.push(ch.unit);
    columns.push(resampled);
  }

  let beaconMarkers: number[] = [];
  if (companionLdxBytes && companionLdxBytes.length > 0) {
    beaconMarkers = parseMotecLdxBeacons(companionLdxBytes, maxDurS);
  }
  if (beaconMarkers.length === 0 && beaconChan && beaconChan.values.length > 2) {
    const bv = beaconChan.values;
    for (let i = 1; i < bv.length; i++) {
      if (bv[i] > 0.5 && bv[i - 1] <= 0.5) {
        const ts = i / Math.max(1, beaconChan.freqHz);
        if (beaconMarkers.length === 0 || ts - beaconMarkers[beaconMarkers.length - 1] >= 15.0) {
          beaconMarkers.push(ts);
        }
      }
    }
  }

  let coolantC: number | null = null;
  let outsideTempC: number | null = null;
  for (let c = 1; c < headers.length; c++) {
    const lnm = headers[c].toLowerCase();
    if (
      coolantC === null &&
      (lnm.includes('water temp') || lnm.includes('coolant') || lnm.includes('engine temp') || lnm === 'ect')
    ) {
      const fv: number[] = [];
      for (let i = 0; i < rowCount; i += 5) {
        const v = columns[c][i];
        if (Number.isFinite(v) && v > 20 && v < 150) fv.push(v);
      }
      if (fv.length >= 5) {
        fv.sort((a, b) => a - b);
        const med = medianOfSorted(fv);
        coolantC = units[c].toLowerCase() === 'f' ? (med - 32.0) * (5.0 / 9.0) : med;
      }
    }
    if (
      outsideTempC === null &&
      (lnm.includes('ambient') || lnm.includes('outside temp') || lnm.includes('air temp ext'))
    ) {
      const fv: number[] = [];
      for (let i = 0; i < rowCount; i += 5) {
        const v = columns[c][i];
        if (Number.isFinite(v) && v > -15 && v < 130) fv.push(v);
      }
      if (fv.length >= 5) {
        fv.sort((a, b) => a - b);
        const med = medianOfSorted(fv);
        const uLow = units[c].toLowerCase();
        const candC = uLow === 'f' || (uLow !== 'c' && med > 55.0) ? (med - 32.0) * (5.0 / 9.0) : med;
        if (candC >= -15 && candC <= 55) outsideTempC = candC;
      }
    }
  }

  return {
    platform: 'MoTeC i2 Pro (.LD)',
    headers,
    units,
    columns,
    rowCount,
    beaconMarkers,
    metadata: {
      vehicle,
      track: venue,
      trackSf: null,
      racer: driver,
      sessionType: '',
      championship: '',
      utcIso: parseMotecDateUtcIso(dateStr, timeStr),
      coolantC,
      outsideTempC,
    },
  };
}

// ============================================================================
// 2. iRacing (.IBT) Native Binary Telemetry Parser
// ============================================================================

export function hasIracingIbtMagic(buf: Uint8Array): boolean {
  if (buf.length < 144) return false;
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const ver = dv.getInt32(0, true);
  if (ver !== 1 && ver !== 2) return false;
  const tickRate = dv.getInt32(8, true);
  if (tickRate < 1 || tickRate > 1000) return false;
  const sessionInfoLen = dv.getInt32(16, true);
  const sessionInfoOffset = dv.getInt32(20, true);
  const numVars = dv.getInt32(24, true);
  const varHeaderOffset = dv.getInt32(28, true);
  const bufLen = dv.getInt32(36, true);
  const bufOffset = dv.getInt32(52, true);
  return (
    sessionInfoLen >= 0 &&
    sessionInfoOffset >= 112 &&
    sessionInfoOffset + sessionInfoLen <= buf.length &&
    numVars >= 1 &&
    numVars <= 4096 &&
    varHeaderOffset >= 112 &&
    varHeaderOffset + numVars * 144 <= buf.length &&
    bufLen >= 4 &&
    bufLen <= 65536 &&
    bufOffset >= 112 &&
    bufOffset < buf.length
  );
}

export function isIracingIbtBytes(buf: Uint8Array, filename = ''): boolean {
  if (hasIracingIbtMagic(buf)) return true;
  return filename.toLowerCase().endsWith('.ibt') && hasIracingIbtMagic(buf);
}

export function parseIracingIbtBytes(rawBytes: Uint8Array, filename = ''): XrkParseOutput {
  if (!hasIracingIbtMagic(rawBytes)) {
    throw new Error(`File "${filename || 'telemetry.ibt'}" does not have a valid iRacing .IBT binary header.`);
  }

  const dv = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
  const tickRate = dv.getInt32(8, true);
  const sessionInfoLen = dv.getInt32(16, true);
  const sessionInfoOffset = dv.getInt32(20, true);
  const numVars = dv.getInt32(24, true);
  const varHeaderOffset = dv.getInt32(28, true);
  const bufLen = dv.getInt32(36, true);
  const bufOffset = dv.getInt32(52, true);

  const startEpochLo = dv.getUint32(112, true);
  const startEpochHi = dv.getInt32(116, true);
  const startEpochSec = startEpochHi * 4294967296 + startEpochLo;
  let utcIso: string | null = null;
  if (startEpochSec > 946684800 && startEpochSec < 4102444800) {
    utcIso = new Date(startEpochSec * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  }

  const diskRecordCount = dv.getInt32(140, true);
  const availRecords = Math.floor((rawBytes.length - bufOffset) / bufLen);
  const totalRecords =
    diskRecordCount > 0 ? Math.min(diskRecordCount, availRecords) : availRecords;
  if (totalRecords < 5) {
    throw new Error(`File "${filename || 'telemetry.ibt'}" contains fewer than 5 recorded telemetry ticks.`);
  }

  let vehicle = '';
  let venue = '';
  let outsideTempC: number | null = null;
  if (sessionInfoLen > 0) {
    const yaml = latin1Slice(rawBytes, sessionInfoOffset, sessionInfoOffset + sessionInfoLen);
    const trkMatch = yaml.match(/^\s*TrackDisplayName:\s*(.+)$/m);
    if (trkMatch) venue = trkMatch[1].replace(/^["']|["']$/g, '').trim();
    const airMatch = yaml.match(/^\s*TrackAirTemp:\s*([+-]?\d+(?:\.\d+)?)\s*C/im);
    if (airMatch) outsideTempC = Number(airMatch[1]);
    const drvIdxMatch = yaml.match(/^\s*DriverCarIdx:\s*(\d+)/m);
    if (drvIdxMatch) {
      const carIdx = drvIdxMatch[1];
      const driverBlockRe = new RegExp(
        `-\\s*CarIdx:\\s*${carIdx}\\b[\\s\\S]*?CarScreenName:\\s*([^\\r\\n]+)`,
        'm'
      );
      const cm = yaml.match(driverBlockRe);
      if (cm) vehicle = cm[1].replace(/^["']|["']$/g, '').trim();
    }
  }

  interface IbtVarDef {
    vType: number;
    vOffset: number;
    name: string;
    unit: string;
  }

  const vars: IbtVarDef[] = [];
  for (let i = 0; i < numVars; i++) {
    const base = varHeaderOffset + i * 144;
    const vType = dv.getInt32(base, true);
    const vOffset = dv.getInt32(base + 4, true);
    const vCount = dv.getInt32(base + 8, true);
    if (vCount !== 1 || vType < 1 || vType > 5) continue;
    const elemSz = vType === 1 ? 1 : vType === 5 ? 8 : 4;
    if (vOffset < 0 || vOffset + elemSz > bufLen) continue;
    const name = nullTermStr(rawBytes, base + 16, base + 48);
    const unit = nullTermStr(rawBytes, base + 112, base + 144);
    if (name) vars.push({ vType, vOffset, name, unit });
  }

  const stride = tickRate > 25 ? Math.max(1, Math.round(tickRate / 20)) : 1;
  const rowCount = Math.floor((totalRecords - 1) / stride) + 1;

  const headers: string[] = [];
  const units: string[] = [];
  const columns: Float64Array[] = [];

  for (const vd of vars) {
    const arr = new Float64Array(rowCount);
    const lowName = vd.name.toLowerCase();
    let outUnit = vd.unit;
    let scale = 1.0;

    if (vd.unit === 'rad' && lowName.includes('steer')) {
      scale = 180.0 / Math.PI;
      outUnit = 'deg';
    } else if ((vd.unit === 'm/s^2' || vd.unit === 'm/s2') && lowName.includes('accel')) {
      scale = 1.0 / 9.80665;
      outUnit = 'g';
    } else if (vd.unit === 'revs/min') {
      outUnit = 'rpm';
    } else if (
      (lowName === 'throttle' || lowName === 'brake' || lowName === 'clutch' || lowName === 'fuellevelpct') &&
      (vd.unit === '%' || vd.unit === '')
    ) {
      scale = 100.0;
      outUnit = '%';
    }

    let outIdx = 0;
    for (let rec = 0; rec < totalRecords; rec += stride) {
      const off = bufOffset + rec * bufLen + vd.vOffset;
      let val = 0;
      if (vd.vType === 1) val = rawBytes[off] !== 0 ? 1.0 : 0.0;
      else if (vd.vType === 2) val = dv.getInt32(off, true);
      else if (vd.vType === 3) val = dv.getUint32(off, true);
      else if (vd.vType === 4) val = dv.getFloat32(off, true);
      else val = dv.getFloat64(off, true);
      arr[outIdx++] = val * scale;
    }

    headers.push(vd.name);
    units.push(outUnit);
    columns.push(arr);
  }

  let coolantC: number | null = null;
  const waterIdx = headers.findIndex((h) => h.toLowerCase() === 'watertemp');
  if (waterIdx >= 0) {
    const fv: number[] = [];
    for (let i = 0; i < rowCount; i += 5) {
      const v = columns[waterIdx][i];
      if (Number.isFinite(v) && v > 20 && v < 150) fv.push(v);
    }
    if (fv.length >= 5) {
      fv.sort((a, b) => a - b);
      coolantC = medianOfSorted(fv);
    }
  }

  return {
    platform: 'iRacing Telemetry (.IBT)',
    headers,
    units,
    columns,
    rowCount,
    beaconMarkers: [],
    metadata: {
      vehicle,
      track: venue,
      trackSf: null,
      racer: '',
      sessionType: '',
      championship: '',
      utcIso,
      coolantC,
      outsideTempC,
    },
  };
}

// ============================================================================
// 3. Unified Native Binary Telemetry Dispatch & Geo/Timestamp Extractor
// ============================================================================

export function isSupportedBinaryTelemetryBytes(rawBytes: Uint8Array, filename = ''): boolean {
  if (isXrkOrXrzBytes(rawBytes, filename)) return true;
  if (isMotecLdBytes(rawBytes, filename)) return true;
  if (isIracingIbtBytes(rawBytes, filename)) return true;
  return false;
}

export function parseSupportedBinaryTelemetryBytes(
  rawBytes: Uint8Array,
  filename = '',
  companionLdxBytes?: Uint8Array | null
): XrkParseOutput {
  const lower = filename.toLowerCase();
  if (hasIracingIbtMagic(rawBytes) || lower.endsWith('.ibt')) {
    return parseIracingIbtBytes(rawBytes, filename);
  }
  if (hasMotecLdMagic(rawBytes) || lower.endsWith('.ld')) {
    return parseMotecLdBytes(rawBytes, filename, companionLdxBytes);
  }
  return parseXrkBytes(rawBytes, filename);
}

export function extractBinaryGeoAndTimestamp(
  rawBytes: Uint8Array,
  filename = ''
): XrkExtractedSessionGeo | null {
  if (isXrkOrXrzBytes(rawBytes, filename)) {
    return extractXrkGeoAndTimestamp(rawBytes, filename);
  }
  try {
    const parsed = parseSupportedBinaryTelemetryBytes(rawBytes, filename);
    const findIdx = (patterns: RegExp[]): number => {
      for (const re of patterns) {
        const idx = parsed.headers.findIndex((h) => re.test(h.trim()));
        if (idx >= 0) return idx;
      }
      return -1;
    };

    const idxLat = findIdx([/^gps[_\s-]*lat/i, /^pos[_\s-]*lat/i, /^latitude$/i, /^lat$/i]);
    const idxLon = findIdx([/^gps[_\s-]*lon/i, /^pos[_\s-]*lon/i, /^longitude$/i, /^lon$/i, /^lng$/i]);
    const idxAlt = findIdx([/^gps[_\s-]*alt/i, /^altitude$/i, /^alt$/i, /^height$/i]);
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

    const latDeg = medianOfSorted(validLats);
    const lonDeg = medianOfSorted(validLons);
    const altM = validAlts.length > 0 ? medianOfSorted(validAlts) : 30.0;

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
