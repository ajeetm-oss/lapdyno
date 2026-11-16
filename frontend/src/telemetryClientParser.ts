import { gzipSync, unzipSync } from 'fflate';
import publicSeedRaw from './publicCatalogSeed.json';
import { isXrkOrXrzBytes, parseXrkBytes, type XrkParseOutput } from './xrkParser';
import type {
  ChannelMappingInfo,
  ChannelOverrideSpec,
  MetadataCatalogResponse,
  SolveParams,
  TireCompound,
} from './types';

interface PublicCatalogSeed {
  catalog: MetadataCatalogResponse;
  geo_seed: {
    latDeg: number;
    lonDeg: number;
    altitudeM: number;
    trackLengthM: number;
    sessionTimestampUtc: string;
  };
  preset_summaries: Record<
    string,
    {
      detectedPlatform: string;
      sampleRateHz: number;
      totalLaps: number;
      flyingLapsCount: number;
      wotSamplesCount: number;
      maxWotRpm: number;
      detectedGearSummary: string | null;
      hasFuelChannel: boolean;
      vehicleHeaderHint: string;
      autoDetectedChassisId: string;
      autoDetectedTireCompound: TireCompound;
    }
  >;
  demo_track: Array<{
    lat_deg: number;
    lon_deg: number;
    altitude_m: number;
    grade_pct: number;
    is_wot_zone: boolean;
  }>;
}

const PUBLIC_SEED = publicSeedRaw as unknown as PublicCatalogSeed;

const G_ACCEL = 9.80665;
const EARTH_R = 6371000.0;
const DEG2RAD = Math.PI / 180.0;

export const MIN_WOT_DURATION_S = 15.0;

export function computeMinWotSamples(sampleRateHz: number): number {
  return Math.max(75, Math.round(MIN_WOT_DURATION_S * Math.max(sampleRateHz, 1.0)));
}

export interface CompactLapChannels {
  lap_number: number;
  time_s: number[];
  lat_deg: number[];
  lon_deg: number[];
  alt_m: number[];
  velocity_kmh: number[];
  satellites: number[];
  rpm: number[];
  tps_pct: number[];
  brake_bar: number[];
  lat_g: number[];
  steer_deg: number[];
  dist_m: number[];
  fuel_pct?: (number | null)[];
}

export interface ThinClientParsedSession {
  session_id: string;
  session_label: string;
  detected_platform: string;
  file_count: number;
  channel_mappings: ChannelMappingInfo[];
  laps: CompactLapChannels[];
}

let cachedLastThinSession: ThinClientParsedSession | null = null;

export function getLastThinClientSession(): ThinClientParsedSession | null {
  return cachedLastThinSession;
}

export function clearLastUploadedSession(): void {
  cachedLastThinSession = null;
}

export function getThinClientCatalog(): MetadataCatalogResponse {
  return PUBLIC_SEED.catalog;
}

export function getPresetGeoSeed(_presetId: string): {
  latDeg: number;
  lonDeg: number;
  altitudeM: number;
  trackLengthM: number;
  sessionTimestampUtc: string;
} | null {
  return PUBLIC_SEED.geo_seed || null;
}

export const SUPPORTED_TEXT_EXT_RE = /\.(csv|vbo|tsv|msl|txt)$/i;
export const SUPPORTED_TELEMETRY_EXT_RE = /\.(csv|vbo|tsv|msl|txt|xrk|xrz)$/i;

export const BINARY_LOGGER_HINTS: Record<string, string> = {
  '.drk': 'AiM RaceStudio 2/3 (open the .DRK file and choose Export -> CSV)',
  '.ld': 'MoTeC i2 Pro (open the .LD log and choose File -> Export Data -> CSV)',
  '.ldx': 'MoTeC i2 Pro (export the corresponding .LD telemetry log to CSV; .LDX only stores metadata)',
  '.rcz': 'RaceChrono Pro (open the session and export as CSV v3 or VBO)',
  '.dbn': 'RaceBox app (export the session as CSV or VBO)',
  '.ibt': 'iRacing / MoTeC (export the session to CSV)',
  '.hmp': "SoloStorm / Harry's LapTimer (export the session as CSV)",
};

export function trimIncompleteUtf8Tail(bytes: Uint8Array): Uint8Array {
  const len = bytes.length;
  if (len === 0) return bytes;
  let j = len - 1;
  let contCount = 0;
  while (j >= 0 && contCount < 3 && (bytes[j] & 0xc0) === 0x80) {
    contCount++;
    j--;
  }
  if (j >= 0) {
    const lead = bytes[j];
    if (
      (lead >= 0xc2 && lead <= 0xdf && contCount < 1) ||
      (lead >= 0xe0 && lead <= 0xef && contCount < 2) ||
      (lead >= 0xf0 && lead <= 0xf4 && contCount < 3)
    ) {
      return bytes.subarray(0, j);
    }
  }
  return bytes;
}

export function decodeTelemetryBytes(
  bytes: Uint8Array,
  filename = '',
  isTruncatedSlice = false
): string {
  if (bytes.length === 0) {
    throw new Error(`Selected file "${filename}" is empty (0 bytes).`);
  }
  const dotIdx = filename.lastIndexOf('.');
  const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : '';
  if (ext && BINARY_LOGGER_HINTS[ext]) {
    throw new Error(
      `"${filename}" is a binary ${ext.toUpperCase()} telemetry file. Please export it to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`
    );
  }

  // 1. Explicit UTF-16 BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
    return new TextDecoder('utf-16le').decode(aligned).replace(/^\uFEFF/, '');
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
    return new TextDecoder('utf-16be').decode(aligned).replace(/^\uFEFF/, '');
  }

  // 2. BOM-less UTF-16LE / UTF-16BE detection vs binary check
  const headLen = Math.min(bytes.length, 512);
  let hasNul = false;
  let evenNuls = 0;
  let oddNuls = 0;
  for (let i = 0; i < headLen; i++) {
    if (bytes[i] === 0) {
      hasNul = true;
      if (i % 2 === 0) evenNuls++;
      else oddNuls++;
    }
  }
  if (headLen >= 16 && hasNul) {
    const half = Math.max(1, Math.floor(headLen / 2));
    if (oddNuls / half > 0.35 && evenNuls / half < 0.05) {
      const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
      return new TextDecoder('utf-16le').decode(aligned).replace(/^\uFEFF/, '');
    }
    if (evenNuls / half > 0.35 && oddNuls / half < 0.05) {
      const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
      return new TextDecoder('utf-16be').decode(aligned).replace(/^\uFEFF/, '');
    }
    if ((evenNuls + oddNuls) / headLen > 0.05) {
      throw new Error(
        `"${filename}" appears to be a binary file rather than a text CSV/VBO/TSV telemetry log. Please export your session as a .CSV or .VBO text file from your logger software.`
      );
    }
  }

  // 3. Strict UTF-8 (trimming incomplete multibyte tail if sliced), falling back to Latin-1 (ISO-8859-1)
  const utf8Target = isTruncatedSlice ? trimIncompleteUtf8Tail(bytes) : bytes;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(utf8Target).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('iso-8859-1').decode(bytes).replace(/^\uFEFF/, '');
  }
}

export const CHANNEL_ALIASES: Record<string, string[]> = {
  velocity_kmh: [
    'velocity',
    'gps_speed',
    'ground speed',
    'ground_speed',
    'corr speed',
    'speed',
    'speed (mph)',
    'speed (km/h)',
    'speed_kmh',
    'speed_kph',
    'speed_mph',
    'gps speed',
    'indicated_vehicle_speed',
    'vehspeed',
    'v_gps',
    'veh_gnd_vel',
    'veh_gnd_vel_imperial',
    'vehicle speed',
    'vehicle_speed',
    'ground_velocity',
    'gps vel',
    'gps_vel',
    'vspd',
    'wheel_speed',
    'can_speed',
    'obd_speed',
    'speed_mps',
    'speed_kts',
    'v_kmh',
    'v_mph',
    'vel_kmh',
    'vel_mph',
    'gps_speed_kmh',
    'gps_speed_mph',
    'gps_speed_mps',
    'ground_speed_kph',
    'ground_speed_mph',
    'vss',
    'vss1',
    'vss_mph',
    'vss_kph',
    'vss_kmh',
    'vehspd',
    'veh_spd',
    'kph',
    'kmh',
    'mph',
  ],
  lat_deg: [
    'latitude',
    'gps_lat',
    'gps latitude',
    'lat',
    'latitude (deg)',
    'lat (deg)',
    'poslat',
    'gps_latitude',
    'lat_wgs84',
    'latitude_wgs84',
    'pos_lat',
    'position_lat',
    'gnss_lat',
    'latitude_deg',
    'gps_lat_deg',
    'gps_y',
  ],
  lon_deg: [
    'longitude',
    'gps_lon',
    'gps_long',
    'gps longitude',
    'long',
    'lon',
    'longitude (deg)',
    'lon (deg)',
    'poslong',
    'gps_longitude',
    'lon_wgs84',
    'longitude_wgs84',
    'lng',
    'gps_lng',
    'pos_lon',
    'pos_long',
    'position_lon',
    'position_long',
    'gnss_lon',
    'longitude_deg',
    'gps_lon_deg',
    'gps_x',
  ],
  alt_m: [
    'height',
    'altitude',
    'gps_altitude',
    'gps altitude',
    'elevation',
    'elevation (m)',
    'elevation (ft)',
    'alt',
    'altitude (m)',
    'gps_alt',
    'gnss_alt',
    'gnss_alt_ft',
    'gnss_altitude',
    'gps height',
    'gps_height',
    'alt_ft',
    'alt_m',
    'altitude_ft',
    'altitude_m',
    'altitude_msl',
    'gps_alt_m',
    'gps_alt_ft',
    'height_m',
    'height_ft',
    'elev',
    'elev_ft',
    'elev_m',
    'pos_alt',
  ],
  satellites: [
    'satellites',
    'sats',
    'gps_satellites',
    'gps satellites',
    'gps_sats',
    'num_sats',
    'satellites_used',
    'sv_lock_cnt',
    'gnss_sv',
    'gps_sats_used',
    'sat_count',
    'sats_used',
    'num_satellites',
    'nsat',
    'gps_fix_sats',
  ],
  rpm: [
    'engine_speed',
    'engine speed',
    'engine speed (rpm)',
    'rpm',
    'engine rpm',
    'engine_rpm',
    'eng_rpm',
    'nmot',
    'revs',
    'rpm (obd)',
    'crankshaft_spd',
    'crank_rpm',
    'engspd',
    'eng_spd',
    'engine_spd',
    'enginespeed',
    'motec_rpm',
    'ecu_rpm',
    'can_rpm',
    'obd_rpm',
    'obd_engine_rpm',
    'can_engine_rpm',
    'rpm_ecu',
    'rpm_value',
    'engine_revs',
    'tach',
  ],
  // True throttle blade / plate aliases MUST precede accelerator pedal aliases
  tps_pct: [
    'dbw_throttle_blade',
    'throttle_blade',
    'throttle blade',
    'throttle_plate',
    'throttle plate',
    'throttle_position',
    'throttle position',
    'throttle position (%)',
    'tps',
    'tps (%)',
    'tps_pct',
    'tps_main',
    'tps1',
    'tps_sensor',
    'throttle_pos_pct',
    'throttle pos',
    'throttle_pos',
    'throttle',
    'throttle (%)',
    'throttle_angle',
    'tp',
    'ect_tps',
    'ethrottle',
    'e_throttle',
    'obd_throttle',
    'pedalpos',
    'pedal_pos',
    'pedal_position',
    'aps',
    'pps',
    'accel_pedal',
    'accel_pedal_pos',
    'accelerator_pedal',
    'pedal_demand',
    'pedal_demand_raw',
    'driver_demand',
    'throttle_pedal',
  ],
  brake_bar: [
    'brake_pressure',
    'brake pressure',
    'brake_press',
    'brake pres front',
    'brake_pres_front',
    'hyd_line_press',
    'brake_line_pressure',
    'brake_press_front',
    'brake_pressure_front',
    'brake (psi)',
    'brake_pressure_psi',
    'pbrake_f',
    'p_brake',
    'p_brake_f',
    'brake_press_(calc)',
    'brk_press',
    'brk_psi',
    'brk_bar',
    'brake_kpa',
    'brake_psi',
    'brake_bar',
    'brake',
    'brake (%)',
    'brake_position',
    'brake position',
    'brake_pedal',
    'brake_sw',
    'brake_switch',
    'braketrigger',
  ],
  lat_g: [
    'indicated_lateral_acceleration',
    'indicated lateral acceleration',
    'lateralacceleration',
    'lateral acceleration',
    'lateral_acceleration',
    'lateralacc',
    'lateral_acc',
    'gps_latacc',
    'gps_lateralacc',
    'g force lat',
    'g_force_lat',
    'lateral g',
    'lat_g',
    'ay',
    'gforcey',
    'acc_lat',
    'lat_g_sensor',
    'lat_accel',
    'accel_lat',
    'lateral_g',
    'latacc',
    'imu_lat_g',
    'ay_g',
    'g_lat',
    'lateral accel',
    'gps_lat_acc',
    'accely',
    'accel_y',
    'lateral',
  ],
  steer_deg: [
    'steering_angle',
    'steer_angle',
    'steer_deg',
    'steering angle',
    'steering angle (degrees)',
    'steer',
    'steering (deg)',
    'steering (degrees)',
    'steered angle',
    'swa',
    'steer_ang',
    'steering_wheel_angle',
    'handwheel_angle',
    'str_ang',
    'can_steer',
  ],
  time_s: [
    'elapsedtimeseconds',
    'elapsed_time',
    'elapsed time',
    'elapsed time (s)',
    'time',
    'time (s)',
    'session_time',
    'session time',
    'session_clock_sec',
    'timestamp',
    'utc time',
    'utc_time',
    'utc_timestamp',
    'log_time',
    'run_time',
    'time_sec',
    'timesec',
    'datetime',
    'date_time',
    'iso_time',
    'gps_time',
    'gpstime',
    'sample_time',
  ],
  dist_m: [
    'distance',
    'lap distance',
    'lap distance (m)',
    'lapdistance',
    'dist',
    'distance (m)',
    'odom',
    'distance_traveled',
    'cumulative_distance',
    'total_distance',
    'track_distance',
    'dist_km',
    'dist_ft',
    'dist_mi',
    'gps_distance',
    'run_distance',
  ],
  fuel_pct: [
    'fuel_level',
    'fuel level',
    'fuel',
    'fuel (%)',
    'fuel_pct',
    'fuellevel',
    'fuel_lvl',
    'fuel_remaining',
    'fuel_tank_pct',
    'can_fuel',
  ],
  lap_col: [
    'lap',
    'lap_number',
    'lapnum',
    'lap #',
    'lap number',
    'lap_count',
    'lap_idx',
    'lap_index',
    'current_lap',
    'lapno',
  ],
};

const NON_UNIT_TAGS = new Set([
  'null',
  'none',
  'obd',
  'can',
  'calc',
  'calculated',
  'raw',
  'wgs84',
  'sensor',
  'filtered',
  'gps',
  'ecu',
  'std',
  'true',
]);

interface RawSample {
  time_s: number;
  lat: number;
  lon: number;
  alt_m: number;
  velocity_kmh: number;
  sats: number;
  rpm: number;
  tps_pct: number;
  brake_bar: number;
  lat_g: number;
  steer_deg: number;
  dist_m: number;
  fuel_pct: number; // NaN if missing
  lap_col: number; // NaN if missing
}

function parseLocaleFloat(val: string, decimalComma = false): number {
  let s = (val || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return NaN;
  if (decimalComma || /^[+-]?\d+,\d+$/.test(s)) {
    s = s.replace(',', '.');
  }
  return Number(s);
}

function parseCoord(val: string, isVboMinutes = false, decimalComma = false): number {
  let s = (val || '').trim();
  if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
    s = s.slice(1, -1).trim();
  }
  if (!s) return NaN;
  if (decimalComma && /^[NSEWnsew]?\s*[+-]?\d+,\d+\s*°?\s*[NSEWnsew]?$/.test(s)) {
    s = s.replace(',', '.');
  }
  if (isVboMinutes) {
    const n = parseLocaleFloat(s, decimalComma);
    return Number.isFinite(n) ? n / 60.0 : NaN;
  }
  // 1. DMS: 38°09'41.22"N, 33°52'10.2S, or 38d 09m 41.22s W
  const dms = s.match(
    /^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD:\s]\s*(\d+)\s*['′mM:\s]\s*(\d+(?:[.,]\d+)?)\s*(?:["″]|[sS](?=\s*[NSEWnsew]))?\s*([NSEWnsew])?$/
  );
  if (dms) {
    const hemi = (dms[1] || dms[5] || '').toUpperCase();
    const deg = Number(dms[2]);
    const mins = Number(dms[3]);
    const secs = Number(dms[4].replace(',', '.'));
    let out = Math.abs(deg) + mins / 60.0 + secs / 3600.0;
    if (deg < 0 || hemi === 'S' || hemi === 'W') out = -out;
    return out;
  }
  // 2. DMM: 38°0009.69459000 N or 38 09.6945 N or N38°09.6945'
  const dmm = s.match(
    /^([NSEWnsew])?\s*([+-]?\d+)\s*[°dD\s]+\s*(\d+(?:[.,]\d+)?)\s*['′mM]?\s*([NSEWnsew])?$/
  );
  if (dmm) {
    const hemi = (dmm[1] || dmm[4] || '').toUpperCase();
    const deg = Number(dmm[2]);
    const mins = Number(dmm[3].replace(',', '.'));
    let out = Math.abs(deg) + mins / 60.0;
    if (deg < 0 || hemi === 'S' || hemi === 'W') out = -out;
    return out;
  }
  // 3. Decimal degrees with optional hemisphere prefix/suffix: 33.8721 S, S33.8721, 151.2093 E
  const dec = s.match(
    /^([NSEWnsew])?\s*([+-]?\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?)\s*°?\s*([NSEWnsew])?$/
  );
  if (dec) {
    const hemi = (dec[1] || dec[3] || '').toUpperCase();
    const num = Number(dec[2].replace(',', '.'));
    if (!Number.isFinite(num)) return NaN;
    const base = Math.abs(num) > 360.0 ? num / 60.0 : num;
    if (num < 0 || hemi === 'S' || hemi === 'W') return -Math.abs(base);
    return hemi ? Math.abs(base) : base;
  }
  const num = Number(s.replace(/[^\d.+-eE]/g, ''));
  if (!Number.isFinite(num)) return NaN;
  return Math.abs(num) > 360.0 ? num / 60.0 : num;
}

export function detectTelemetryDelimiter(lines: string[], filename = ''): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.tsv') || lower.endsWith('.msl')) {
    if (lines.slice(0, 40).some((ln) => (ln.match(/\t/g) || []).length >= 4)) {
      return '\t';
    }
  }
  const sample = lines
    .slice(0, 85)
    .filter((ln) => {
      const s = ln.trim();
      return s.length > 0 && !s.startsWith('#') && !s.startsWith('//') && !s.startsWith('[');
    });
  if (sample.length === 0) return ',';

  const countUnquoted = (line: string, ch: string): number => {
    let cnt = 0;
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') inQ = !inQ;
      else if (line[i] === ch && !inQ) cnt++;
    }
    return cnt;
  };

  const probe = sample.slice(-Math.min(12, sample.length));
  const medTabs = median(probe.map((ln) => countUnquoted(ln, '\t')));
  const medSemis = median(probe.map((ln) => countUnquoted(ln, ';')));
  const medCommas = median(probe.map((ln) => countUnquoted(ln, ',')));

  if (medTabs >= 4 && medTabs >= medCommas && medTabs >= medSemis) return '\t';
  if (
    medSemis >= 4 &&
    (medSemis >= medCommas ||
      sample.slice(0, 15).some((ln) => countUnquoted(ln, ';') >= 4 && countUnquoted(ln, ',') === 0))
  ) {
    return ';';
  }
  return ',';
}

export function splitDelimitedLine(line: string, delimiter = ','): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function unwrapMidnightRollover(secs: number[]): number[] {
  const out = [...secs];
  let offset = 0;
  let prev = NaN;
  for (let i = 0; i < out.length; i++) {
    const v = out[i];
    if (!Number.isFinite(v)) continue;
    if (Number.isFinite(prev) && v + offset < prev - 43200.0) {
      offset += 86400.0;
    }
    out[i] = v + offset;
    prev = out[i];
  }
  return out;
}

function parseTimeSeriesStrings(
  rawStrings: string[],
  decimalComma = false,
  unitStr = '',
  isVbo = false,
  colName = ''
): number[] {
  if (rawStrings.length === 0) return [];
  const u = unitStr.trim().toLowerCase();
  const scale =
    u === 'ms' || u === 'msec' || u === 'milliseconds'
      ? 0.001
      : u === 'min' || u === 'mins' || u === 'minutes'
      ? 60.0
      : 1.0;

  const normStrs = rawStrings.map((x) => {
    const s = (x || '').trim().replace(/^["']|["']$/g, '');
    return decimalComma ? s.replace(',', '.') : s;
  });
  const sample = normStrs.find((x) => x.length > 0 && x.toLowerCase() !== 'nan') || '';

  // 1. ISO-8601 or Date+Time string: 2026-11-06T21:10:00.100Z or 2026/11/06 21:10:00.10
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(sample)) {
    const secs = normStrs.map((s) => {
      if (!s) return NaN;
      const isoNorm = s.replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+/, '$1-$2-$3T').replace(' ', 'T');
      const withTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoNorm) ? isoNorm : `${isoNorm}Z`;
      const ms = Date.parse(withTz);
      return Number.isFinite(ms) ? ms / 1000.0 : NaN;
    });
    const firstValid = secs.find((v) => Number.isFinite(v)) ?? 0;
    return secs.map((v) => (Number.isFinite(v) ? v - firstValid : NaN));
  }

  // 2. Colon clock string: HH:MM:SS.ss or MM:SS.ss
  if (sample.includes(':')) {
    const secs = normStrs.map((s) => {
      const parts = s.split(':').map(Number);
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      return NaN;
    });
    return unwrapMidnightRollover(secs);
  }

  // 3. Numeric series (elapsed seconds, ms, epoch, or packed HHMMSS.SS)
  const nums = normStrs.map((s) => (s ? Number(s) : NaN));
  const clean = nums.filter((v) => Number.isFinite(v));
  let isPackedHhmmss = false;
  if (scale === 1.0 && clean.length >= 2) {
    for (let i = 1; i < clean.length; i++) {
      const d = clean[i] - clean[i - 1];
      if (d > 39.5 && d < 40.5) {
        isPackedHhmmss = true;
        break;
      }
    }
    if (!isPackedHhmmss && (isVbo || colName.toLowerCase().includes('utc'))) {
      const minV = Math.min(...clean);
      const maxV = Math.max(...clean);
      const diffs = clean.slice(1).map((v, idx) => v - clean[idx]);
      const medDt = diffs.length > 0 ? median(diffs) : 0;
      const validClockParts = clean.every(
        (v) => v % 100.0 < 60.0 && Math.floor((v % 10000.0) / 100.0) < 60.0
      );
      if (minV >= 100.0 && maxV >= 1000.0 && maxV <= 240000.0 && medDt >= 0.004 && medDt <= 1.0 && validClockParts) {
        isPackedHhmmss = true;
      }
    }
  }
  if (isPackedHhmmss) {
    const rawSecs = nums.map((raw) => {
      if (!Number.isFinite(raw)) return NaN;
      const hh = Math.floor(raw / 10000.0);
      const rem = raw - hh * 10000.0;
      const mm = Math.floor(rem / 100.0);
      const ss = rem - mm * 100.0;
      return hh * 3600.0 + mm * 60.0 + ss;
    });
    const unwrapped = unwrapMidnightRollover(rawSecs);
    const t0 = unwrapped.find((v) => Number.isFinite(v)) ?? 0;
    return unwrapped.map((v) => (Number.isFinite(v) ? v - t0 : NaN));
  }

  const scaled = nums.map((v) => v * scale);
  const firstVal = scaled.find((v) => Number.isFinite(v)) ?? 0;
  if (firstVal > 1e8) {
    return scaled.map((v) => (Number.isFinite(v) ? v - firstVal : NaN));
  }
  return scaled;
}

function median(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : 0.5 * (s[mid - 1] + s[mid]);
}

function gradient(arr: number[], dx = 1.0): number[] {
  const n = arr.length;
  if (n === 0) return [];
  if (n === 1) return [0];
  const out = new Array<number>(n);
  out[0] = (arr[1] - arr[0]) / dx;
  for (let i = 1; i < n - 1; i++) {
    out[i] = (arr[i + 1] - arr[i - 1]) / (2.0 * dx);
  }
  out[n - 1] = (arr[n - 1] - arr[n - 2]) / dx;
  return out;
}

function inferUnitFromColToken(colName: string, canon: string): string {
  const slug = colName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const tokens = new Set(slug.split('_'));
  if (canon === 'velocity_kmh') {
    if (tokens.has('mph') || tokens.has('imperial')) return 'mph';
    if (tokens.has('mps') || tokens.has('ms') || slug.endsWith('_m_s')) return 'm/s';
    if (tokens.has('kts') || tokens.has('knots') || tokens.has('kn')) return 'knots';
    if (tokens.has('kmh') || tokens.has('kph')) return 'km/h';
  } else if (canon === 'alt_m') {
    if (tokens.has('ft') || tokens.has('feet')) return 'ft';
    if (tokens.has('m') || tokens.has('meters') || tokens.has('metres')) return 'm';
  } else if (canon === 'brake_bar') {
    if (tokens.has('psi')) return 'psi';
    if (tokens.has('kpa')) return 'kpa';
    if (tokens.has('mpa')) return 'mpa';
    if (tokens.has('bar')) return 'bar';
  } else if (canon === 'dist_m') {
    if (tokens.has('mi') || tokens.has('miles')) return 'mi';
    if (tokens.has('km')) return 'km';
    if (tokens.has('ft') || tokens.has('feet')) return 'ft';
  } else if (canon === 'time_s') {
    if (tokens.has('ms') || tokens.has('msec') || tokens.has('millis')) return 'ms';
  }
  return '';
}

function isNumericTelemetryCell(val: string, decimalComma: boolean): boolean {
  let s = (val || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return false;
  if (decimalComma) s = s.replace(',', '.');
  if (Number.isFinite(Number(s))) return true;
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(s)) return true;
  if (/^\d{1,2}:\d{2}(:\d{2})?/.test(s)) return true;
  if (/^[NSEWnsew]?\s*[+-]?\d+\s*[°dD]/.test(s)) return true;
  return false;
}

function inferVelocityUnitFromGps(
  rawV: number[],
  lats: number[],
  lons: number[],
  times: number[]
): string | null {
  const validIdxs: number[] = [];
  for (let i = 0; i < rawV.length; i++) {
    if (
      Number.isFinite(rawV[i]) &&
      Number.isFinite(lats[i]) &&
      Number.isFinite(lons[i]) &&
      Number.isFinite(times[i])
    ) {
      validIdxs.push(i);
    }
  }
  if (validIdxs.length < 25) return null;
  const lat0 = median(validIdxs.map((i) => lats[i])) * DEG2RAD;
  const cosLat0 = Math.cos(lat0);

  let gpsDist = 0;
  let rawInt = 0;
  let goodSteps = 0;
  for (let k = 1; k < validIdxs.length; k++) {
    const i1 = validIdxs[k];
    const i0 = validIdxs[k - 1];
    const dt = times[i1] - times[i0];
    if (dt <= 0.002 || dt >= 2.0) continue;
    const dx = (lons[i1] - lons[i0]) * DEG2RAD * EARTH_R * cosLat0;
    const dy = (lats[i1] - lats[i0]) * DEG2RAD * EARTH_R;
    const step = Math.hypot(dx, dy);
    if (step >= 60.0) continue;
    gpsDist += step;
    rawInt += 0.5 * (rawV[i1] + rawV[i0]) * dt;
    goodSteps++;
  }
  if (goodSteps < 20 || gpsDist < 80.0 || rawInt <= 5.0) return null;

  const ratio = rawInt / gpsDist;
  if (ratio >= 0.8 && ratio <= 1.22) return 'm/s';
  if (ratio >= 1.72 && ratio <= 2.04) return 'knots';
  if (ratio >= 2.05 && ratio <= 2.48) return 'mph';
  return null;
}

function parseSingleTelemetryText(
  text: string,
  filename: string,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): {
  platform: string;
  samples: RawSample[];
  beacons: number[];
  mappings: ChannelMappingInfo[];
} {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const lowerName = filename.toLowerCase();

  let platform = 'Generic CSV Telemetry';
  let headers: string[] = [];
  let units: string[] = [];
  let dataStartIdx = 0;
  let isSpaceDelimitedVbo = false;
  let delimiter = ',';
  let decimalComma = false;
  const beacons: number[] = [];

  const stripTrailingUnits = (nc: string): string =>
    nc
      .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
      .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
      .trim();
  const slugCol = (nc: string): string =>
    stripTrailingUnits(nc)
      .replace(/[\s_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
  const normCol = (c: string): string => {
    let s = c.replace(/^\uFEFF/, '').trim();
    if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
      s = s.slice(1, -1).trim();
    }
    return s.toLowerCase();
  };

  if (
    lowerName.endsWith('.vbo') ||
    lines.slice(0, 80).some((l) => l.trim().toLowerCase() === '[column names]')
  ) {
    platform = 'Racelogic VBOX (.VBO)';
    isSpaceDelimitedVbo = true;
    let section = '';
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) continue;
      if (s.startsWith('[') && s.endsWith(']')) {
        section = s.toLowerCase();
        if (section === '[data]') {
          dataStartIdx = i + 1;
          break;
        }
        continue;
      }
      if (section === '[column names]') {
        headers.push(...s.split(/\s+/));
      } else if (section === '[channel units]' || section === '[units]') {
        units.push(...s.split(/\s+/));
      }
    }
  } else if (
    lines
      .slice(0, 80)
      .some((l) => l.trim().toLowerCase() === '[column name]' || l.trim().toLowerCase() === '[column names]')
  ) {
    platform = 'Racelogic VBOX (CSV)';
    let colRow = -1;
    let unitRow = -1;
    for (let i = 0; i < Math.min(lines.length, 80); i++) {
      const t = lines[i].trim().toLowerCase();
      if (t === '[unit]' || t === '[units]' || t === '[channel units]') {
        unitRow = i + 1;
      } else if (t === '[column name]' || t === '[column names]') {
        colRow = i + 1;
        break;
      }
    }
    if (colRow >= 0) {
      delimiter = detectTelemetryDelimiter(lines.slice(colRow, colRow + 25), filename);
      decimalComma = delimiter === ';';
      headers = splitDelimitedLine(lines[colRow].trim().replace(new RegExp(`${delimiter}+$`), ''), delimiter);
      if (unitRow >= 0 && unitRow < lines.length) {
        units = splitDelimitedLine(lines[unitRow].trim().replace(new RegExp(`${delimiter}+$`), ''), delimiter);
      }
      dataStartIdx = colRow + 1;
    }
  } else {
    delimiter = detectTelemetryDelimiter(lines, filename);
    decimalComma = delimiter === ';';
    const headLower = lines.slice(0, 45).join('\n').toLowerCase();
    if (headLower.includes('motec') || headLower.includes('i2 pro')) {
      platform = 'MoTeC i2 Pro (CSV)';
    } else if (headLower.includes('aim csv') || headLower.includes('racestudio') || headLower.includes('beacon markers')) {
      platform = 'AiM RaceStudio 3 (CSV)';
    } else if (headLower.includes('garmin') || headLower.includes('catalyst') || lowerName.includes('garmin')) {
      platform = 'Garmin Catalyst (OBD/CSV)';
    } else if (headLower.includes('racebox') || lowerName.includes('racebox')) {
      platform = 'RaceBox Pro (CSV)';
    } else if (headLower.includes('racechrono') || lowerName.includes('racechrono')) {
      platform = 'RaceChrono Pro (CSV)';
    } else if (headLower.includes('racerender') || headLower.includes('trackaddict') || lowerName.includes('trackaddict')) {
      platform = 'TrackAddict (CSV)';
    } else if (headLower.includes('harry') || headLower.includes('laptimer')) {
      platform = "Harry's LapTimer (CSV)";
    } else if (headLower.includes('solostorm') || lowerName.includes('solostorm')) {
      platform = 'SoloStorm (CSV)';
    } else if (headLower.includes('apex pro') || lowerName.includes('apexpro')) {
      platform = 'Apex Pro (CSV)';
    } else if (headLower.includes('megasquirt') || headLower.includes('tunerstudio') || lowerName.endsWith('.msl')) {
      platform = 'MegaSquirt / TunerStudio (MSL)';
    } else if (headLower.includes('haltech')) {
      platform = 'Haltech NSP (CSV)';
    } else if (headLower.includes('link ecu') || headLower.includes('g4x')) {
      platform = 'Link ECU (CSV)';
    }

    const allKnownAliases = new Set<string>();
    for (const list of Object.values(CHANNEL_ALIASES)) {
      for (const a of list) {
        allKnownAliases.add(a);
        allKnownAliases.add(slugCol(a));
      }
    }

    const parsedTop: { lineIdx: number; cols: string[] }[] = [];
    for (let i = 0; i < Math.min(lines.length, 85); i++) {
      const stripped = lines[i].trim();
      if (!stripped) continue;
      if (
        stripped.startsWith('#') ||
        stripped.startsWith('//') ||
        (delimiter !== ';' && stripped.startsWith(';'))
      ) {
        const lowC = stripped.toLowerCase();
        if (lowC.includes('garmin') || lowC.includes('catalyst')) platform = 'Garmin Catalyst (OBD/CSV)';
        else if (lowC.includes('trackaddict') || lowC.includes('racerender')) platform = 'TrackAddict (CSV)';
        continue;
      }
      const cols = splitDelimitedLine(lines[i], delimiter).map((c) => {
        const s = c.trim();
        return s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
          ? s.slice(1, -1).trim()
          : s;
      });
      if (cols.length >= 2 && cols[0].toLowerCase() === 'beacon markers') {
        const isEuroBeacon =
          decimalComma || (delimiter === ';' && cols.slice(1).some((c) => /^\d+,\d+$/.test(c)));
        for (const cell of cols.slice(1)) {
          if (!cell) continue;
          const toks = isEuroBeacon ? cell.split(/[;\t\s]+/) : cell.split(/[,;\t\s]+/);
          for (const tok of toks) {
            const b = parseLocaleFloat(tok, isEuroBeacon || decimalComma);
            if (Number.isFinite(b) && b > 0) beacons.push(b);
          }
        }
      }
      parsedTop.push({ lineIdx: i, cols });
    }

    // Pass 1: Match >= 2 known telemetry aliases
    for (let pos = 0; pos < parsedTop.length; pos++) {
      const { lineIdx, cols } = parsedTop[pos];
      const nonEmpty = cols.filter((c) => c !== '');
      if (nonEmpty.length >= 4 && cols.length >= 4) {
        const numCells = nonEmpty.slice(0, 8).filter((c) => isNumericTelemetryCell(c, decimalComma)).length;
        if (numCells >= nonEmpty.slice(0, 8).length * 0.5) continue;
        const matches = nonEmpty.filter((c) => {
          const nc = normCol(c);
          return (
            allKnownAliases.has(nc) ||
            allKnownAliases.has(stripTrailingUnits(nc)) ||
            allKnownAliases.has(slugCol(nc))
          );
        }).length;
        if (matches >= 2) {
          headers = cols;
          dataStartIdx = lineIdx + 1;
          if (pos + 1 < parsedTop.length) {
            const nextEntry = parsedTop[pos + 1];
            const nextNe = nextEntry.cols.filter((x) => x !== '');
            const nextNums = nextNe.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (nextNe.length > 0 && nextNums === 0) {
              units = nextEntry.cols;
              dataStartIdx = nextEntry.lineIdx + 1;
            }
          }
          break;
        }
      }
    }

    // Pass 2: Fallback for custom/obfuscated ECU schemas
    if (headers.length === 0) {
      for (let pos = 0; pos < parsedTop.length; pos++) {
        const { lineIdx, cols } = parsedTop[pos];
        const nonEmpty = cols.filter((c) => c !== '');
        if (
          nonEmpty.length >= 4 &&
          nonEmpty.slice(0, 6).every((c) => !isNumericTelemetryCell(c, decimalComma))
        ) {
          if (pos + 1 < parsedTop.length) {
            const n1 = parsedTop[pos + 1];
            const n1Ne = n1.cols.filter((x) => x !== '');
            const n1Nums = n1Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (n1Ne.length >= 4 && n1Nums >= Math.min(3, n1Ne.length)) {
              headers = cols;
              dataStartIdx = lineIdx + 1;
              break;
            }
            if (pos + 2 < parsedTop.length && n1Ne.length >= 3 && n1Nums === 0) {
              const n2 = parsedTop[pos + 2];
              const n2Ne = n2.cols.filter((x) => x !== '');
              const n2Nums = n2Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
              if (n2Ne.length >= 4 && n2Nums >= 3) {
                headers = cols;
                units = n1.cols;
                dataStartIdx = n1.lineIdx + 1;
                break;
              }
            }
          }
        }
      }
    }

    // Skip any additional non-numeric sub-header rows (e.g., RaceChrono v3 source bus row: "gps,gps,obd")
    while (dataStartIdx < Math.min(lines.length, dataStartIdx + 6)) {
      const probeLn = lines[dataStartIdx]?.trim() || '';
      if (!probeLn || probeLn.startsWith('#') || probeLn.startsWith('//')) {
        dataStartIdx++;
        continue;
      }
      const probeCells = splitDelimitedLine(probeLn, delimiter)
        .map((x) => x.replace(/^["']|["']$/g, '').trim())
        .filter((x) => x !== '');
      if (
        probeCells.length > 0 &&
        probeCells.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length === 0
      ) {
        dataStartIdx++;
        continue;
      }
      break;
    }

    const hJoin = headers.join(' ').toLowerCase();
    if (hJoin.includes('braketrigger') || hJoin.includes('avi sync time') || hJoin.includes('dual antenna status')) {
      platform = 'Racelogic VBOX (Circuit Tools CSV)';
    } else if (platform === 'Generic CSV Telemetry') {
      if (hJoin.includes('fragment_id') || (hJoin.includes('combined_acc') && hJoin.includes('device_update_rate'))) {
        platform = 'RaceChrono Pro (CSV)';
      } else if (hJoin.includes('predicted lap time')) {
        platform = 'TrackAddict (CSV)';
      } else if (hJoin.includes('garmin') || lowerName.includes('garmin')) {
        platform = 'Garmin Catalyst (OBD/CSV)';
      } else if (hJoin.includes('gforcey') || lowerName.includes('racebox')) {
        platform = 'RaceBox Pro (CSV)';
      } else if (delimiter === '\t') {
        platform = 'Tab-Delimited Telemetry (TSV)';
      } else if (delimiter === ';') {
        platform = 'European Semicolon Telemetry (CSV)';
      }
    }
    if (channelOverrides && Object.keys(channelOverrides).length > 0) {
      platform = `${platform} (Custom Mapped)`;
    }
  }

  // Exact column lookup matching Python parsers.py + Custom Channel Overrides
  const colLookup = new Map<string, number>();
  const colBaseLookup = new Map<string, number>();
  const colSlugLookup = new Map<string, number>();
  headers.forEach((orig, idx) => {
    if (!orig) return;
    const nc = normCol(orig);
    // First occurrence wins for duplicate header names (Python renames later duplicates to name_1…).
    if (!colLookup.has(nc)) colLookup.set(nc, idx);
    const baseNc = stripTrailingUnits(nc);
    if (!colBaseLookup.has(baseNc)) colBaseLookup.set(baseNc, idx);
    const sNc = slugCol(nc);
    if (sNc && !colSlugLookup.has(sNc)) colSlugLookup.set(sNc, idx);
  });

  const selectIdx = (canon: string): number => {
    const ov = channelOverrides?.[canon];
    if (ov?.column) {
      const target = normCol(ov.column);
      if (colLookup.has(target)) return colLookup.get(target)!;
      const tBase = stripTrailingUnits(target);
      if (colBaseLookup.has(tBase)) return colBaseLookup.get(tBase)!;
      const tSlug = slugCol(target);
      if (tSlug && colSlugLookup.has(tSlug)) return colSlugLookup.get(tSlug)!;
    }
    for (const alias of CHANNEL_ALIASES[canon] || []) {
      if (colLookup.has(alias)) return colLookup.get(alias)!;
      if (colBaseLookup.has(alias)) return colBaseLookup.get(alias)!;
      const aSlug = slugCol(alias);
      if (aSlug && colSlugLookup.has(aSlug)) return colSlugLookup.get(aSlug)!;
    }
    return -1;
  };

  const idxVel = selectIdx('velocity_kmh');
  const idxLat = selectIdx('lat_deg');
  const idxLon = selectIdx('lon_deg');
  const idxAlt = selectIdx('alt_m');
  const idxSats = selectIdx('satellites');
  const idxRpm = selectIdx('rpm');
  const idxTps = selectIdx('tps_pct');
  let idxBrake = selectIdx('brake_bar');
  const idxLatG = selectIdx('lat_g');
  const idxSteer = selectIdx('steer_deg');
  const idxTime = selectIdx('time_s');
  const idxDist = selectIdx('dist_m');
  const idxFuel = selectIdx('fuel_pct');
  const idxLap = selectIdx('lap_col');

  if (idxVel < 0) {
    throw new Error(
      'Telemetry file is missing a recognizable Ground/GPS Speed column. Click "Car Photo & Columns" -> "Custom Column Mapper" to map custom ECU column names.'
    );
  }
  if (idxLat < 0 || idxLon < 0) {
    throw new Error(
      'Telemetry file is missing GPS Latitude / Longitude columns. TrackDyno requires 2D GPS coordinates to map track grade and verify speed. If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
    );
  }
  if (idxRpm < 0) {
    throw new Error(
      'Telemetry file is missing an Engine Speed (RPM) column. Per 2026 NASA ST/TT rules, OBD-II/CAN RPM logging is required, or click "Car Photo & Columns" -> "Custom Column Mapper" for custom RPM headers.'
    );
  }

  const extractUnitFromHeader = (hdrRaw: string): string => {
    const hdr = hdrRaw.trim().replace(/\s*\*[a-z0-9_-]+\s*$/i, '').trim();
    const patterns = [/\(([^()]*)\)\s*$/, /\[([^\][]*)\]\s*$/, /\(([^)]+)\)/, /\[([^\]]+)\]/];
    for (const pat of patterns) {
      const m = hdr.match(pat);
      if (m) {
        const cand = m[1].trim();
        if (cand && !NON_UNIT_TAGS.has(cand.toLowerCase())) return cand;
      }
    }
    return '';
  };

  const getUnit = (idx: number, canon?: string): string => {
    if (canon && channelOverrides?.[canon]?.unit) {
      return channelOverrides[canon].unit!.trim().toLowerCase();
    }
    if (idx < 0) return '';
    let u = (units[idx] || '').trim().replace(/^[[(]|[\])]$/g, '');
    if (!u || NON_UNIT_TAGS.has(u.toLowerCase())) {
      u = extractUnitFromHeader(headers[idx] || '');
    }
    if (!u && canon) {
      u = inferUnitFromColToken(headers[idx] || '', canon);
    }
    return u.toLowerCase();
  };

  let uVel = getUnit(idxVel, 'velocity_kmh');
  const uAlt = getUnit(idxAlt, 'alt_m');
  const uRpm = getUnit(idxRpm, 'rpm');
  let uBrk = getUnit(idxBrake, 'brake_bar');
  let uLatG = getUnit(idxLatG, 'lat_g');
  const uDist = getUnit(idxDist, 'dist_m');
  const uTime = getUnit(idxTime, 'time_s');
  const uFuel = getUnit(idxFuel, 'fuel_pct');

  const isOv = (canon: string) => Boolean(channelOverrides?.[canon]?.column);

  const rows: string[][] = [];
  for (let i = dataStartIdx; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;
    if (
      rawLine.startsWith('#') ||
      rawLine.startsWith('//') ||
      rawLine.startsWith('MARK ') ||
      (!isSpaceDelimitedVbo && rawLine.startsWith('[')) ||
      (delimiter !== ';' && rawLine.startsWith(';'))
    ) {
      continue;
    }
    const cols = isSpaceDelimitedVbo ? rawLine.split(/\s+/) : splitDelimitedLine(rawLine, delimiter);
    if (cols.length >= 4) rows.push(cols);
  }

  const parsedTimes =
    idxTime >= 0
      ? parseTimeSeriesStrings(
          rows.map((r) => r[idxTime] || ''),
          decimalComma,
          uTime,
          isSpaceDelimitedVbo,
          headers[idxTime] || ''
        )
      : rows.map((_, i) => i * 0.1);

  // Probe whether VBO coordinates are in arc-minutes (> 90 deg lat) vs decimal degrees
  const latProbe = rows.slice(0, 40).map((r) => parseCoord(r[idxLat] || '', false, decimalComma)).filter(Number.isFinite);
  const vboArcMin = isSpaceDelimitedVbo && latProbe.length > 0 && median(latProbe.map(Math.abs)) > 90.0;

  const rawVArr = rows.map((r) => parseLocaleFloat(r[idxVel] || '', decimalComma));
  const rawLatArr = rows.map((r) => parseCoord(r[idxLat] || '', vboArcMin, decimalComma));
  const rawLonArr = rows.map((r) => parseCoord(r[idxLon] || '', vboArcMin, decimalComma));

  if (!uVel && !isSpaceDelimitedVbo) {
    const inferredV = inferVelocityUnitFromGps(rawVArr, rawLatArr, rawLonArr, parsedTimes);
    if (inferredV) uVel = inferredV;
  }

  // Check unambiguous brake unit (psi / kPa) & guard against signed longitudinal G accelerometers mislabeled as brake
  if (idxBrake >= 0) {
    const parsedBrks: number[] = [];
    let maxRawBrk = 0;
    for (let i = 0; i < rows.length; i++) {
      const b = parseLocaleFloat(rows[i][idxBrake] || '', decimalComma);
      const cleanB = Number.isFinite(b) ? b : 0;
      parsedBrks.push(cleanB);
      if (cleanB > maxRawBrk) maxRawBrk = cleanB;
    }
    if (!isOv('brake_bar') && parsedBrks.length > 5) {
      const sortedBrk = [...parsedBrks].sort((a, b) => a - b);
      const p05Brk = sortedBrk[Math.floor(sortedBrk.length * 0.05)];
      if (p05Brk < -0.25 && maxRawBrk <= 3.0) {
        idxBrake = -1;
        uBrk = '';
      }
    }
    if (idxBrake >= 0 && !uBrk && maxRawBrk > 220.0) {
      uBrk = maxRawBrk > 2200.0 ? 'kpa' : 'psi';
    }
  }

  // Check unambiguous lateral accel unit (m/s^2) when no unit string is declared
  if (idxLatG >= 0 && !uLatG) {
    const absAy = rows
      .map((r) => Math.abs(parseLocaleFloat(r[idxLatG] || '', decimalComma)))
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    if (absAy.length > 5) {
      const p95 = absAy[Math.min(absAy.length - 1, Math.floor(absAy.length * 0.95))];
      if (p95 > 3.8 && p95 <= 35.0) uLatG = 'm/s²';
    }
  }

  const rawSamples: RawSample[] = [];
  let maxTpsSeen = 0;
  let maxFuelSeen = 0;
  const isVboxPlatform = platform.toLowerCase().includes('vbox');

  for (let i = 0; i < rows.length; i++) {
    const cols = rows[i];
    const tVal = parsedTimes[i];
    if (!Number.isFinite(tVal)) continue;

    let vKmh = rawVArr[i];
    if (!Number.isFinite(vKmh)) continue;
    if (uVel === 'mph' || uVel === 'mi/h' || uVel === 'miles/h') vKmh *= 1.609344;
    else if (uVel === 'm/s' || uVel === 'ms' || uVel === 'mps' || uVel === 'm/sec') vKmh *= 3.6;
    else if (uVel === 'knots' || uVel === 'kts' || uVel === 'kn' || uVel === 'kt') vKmh *= 1.852;

    const lat = rawLatArr[i];
    let lon = rawLonArr[i];
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) < 0.001) continue;
    if (isVboxPlatform && lat >= 24.0 && lat <= 52.0 && lon >= 65.0 && lon <= 125.5) lon = -lon;

    let altM = idxAlt >= 0 ? parseLocaleFloat(cols[idxAlt] || '', decimalComma) : 0;
    if (!Number.isFinite(altM)) altM = 0;
    if (uAlt === 'ft' || uAlt === 'feet' || uAlt === 'foot') altM *= 0.3048;

    const satsRaw = idxSats >= 0 ? parseLocaleFloat(cols[idxSats] || '', decimalComma) : 12;
    const sats = Number.isFinite(satsRaw) ? satsRaw : 12;
    let rpm = parseLocaleFloat(cols[idxRpm] || '', decimalComma);
    if (!Number.isFinite(rpm)) continue;
    if (uRpm === 'krpm') rpm *= 1000.0;

    const tpsRaw = idxTps >= 0 ? parseLocaleFloat(cols[idxTps] || '', decimalComma) : 100.0;
    const tps = Number.isFinite(tpsRaw) ? tpsRaw : idxTps >= 0 ? 0.0 : 100.0;
    if (tps > maxTpsSeen) maxTpsSeen = tps;

    const brkRaw = idxBrake >= 0 ? parseLocaleFloat(cols[idxBrake] || '', decimalComma) : 0.0;
    let brk = Number.isFinite(brkRaw) ? brkRaw : 0.0;
    if (uBrk === 'psi' || uBrk === 'lb/in2' || uBrk === 'psig') brk /= 14.50377;
    else if (uBrk === 'kpa') brk /= 100.0;
    else if (uBrk === 'mpa') brk *= 10.0;
    else if (uBrk === '%' && idxBrake >= 0 && !headers[idxBrake].toLowerCase().includes('press')) {
      brk *= 0.4;
    }

    const ayRaw = idxLatG >= 0 ? parseLocaleFloat(cols[idxLatG] || '', decimalComma) : 0.0;
    let ay = Number.isFinite(ayRaw) ? ayRaw : 0.0;
    if (uLatG === 'm/s2' || uLatG === 'm/s^2' || uLatG === 'm/s²' || uLatG === 'mps2') ay /= G_ACCEL;

    const steerRaw = idxSteer >= 0 ? parseLocaleFloat(cols[idxSteer] || '', decimalComma) : NaN;
    const steer = Number.isFinite(steerRaw) ? steerRaw : ay * 18.0;

    const distRaw = idxDist >= 0 ? parseLocaleFloat(cols[idxDist] || '', decimalComma) : NaN;
    let distM = Number.isFinite(distRaw) ? distRaw : NaN;
    if (Number.isFinite(distM)) {
      if (uDist === 'km') distM *= 1000.0;
      else if (uDist === 'mi' || uDist === 'miles') distM *= 1609.344;
      else if (uDist === 'ft' || uDist === 'feet') distM *= 0.3048;
    }

    const fuelPct = idxFuel >= 0 ? parseLocaleFloat(cols[idxFuel] || '', decimalComma) : NaN;
    if (Number.isFinite(fuelPct) && fuelPct > maxFuelSeen) maxFuelSeen = fuelPct;
    const lapVal = idxLap >= 0 ? parseLocaleFloat(cols[idxLap] || '', decimalComma) : NaN;

    rawSamples.push({
      time_s: tVal,
      lat,
      lon,
      alt_m: altM,
      velocity_kmh: vKmh,
      sats,
      rpm,
      tps_pct: tps,
      brake_bar: brk,
      lat_g: ay,
      steer_deg: steer,
      dist_m: distM,
      fuel_pct: fuelPct,
      lap_col: lapVal,
    });
  }

  // Normalize volume fuel channels (liters / gallons) to 0..100% tank fraction (1:1 with parsers.py)
  if (
    idxFuel >= 0 &&
    (uFuel === 'l' || uFuel === 'liter' || uFuel === 'liters' || uFuel === 'litre' || uFuel === 'litres') &&
    maxFuelSeen <= 100.0
  ) {
    const tankCapL = Math.max(63.0, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapL)));
      }
    }
  } else if (
    idxFuel >= 0 &&
    (uFuel === 'gal' || uFuel === 'gallon' || uFuel === 'gallons') &&
    maxFuelSeen <= 28.0
  ) {
    const tankCapGal = Math.max(16.6, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapGal)));
      }
    }
  }

  // Auto-detect m/s² lateral acceleration if unit was omitted, or derive from GPS curvature v * omega when absent (1:1 with parsers.py)
  let uLatGEff = uLatG;
  if (idxLatG >= 0 && !uLatGEff && rawSamples.length > 5) {
    const absAy = rawSamples.map((s) => Math.abs(s.lat_g)).sort((a, b) => a - b);
    const p95Ay = absAy[Math.min(absAy.length - 1, Math.floor(absAy.length * 0.95))];
    if (p95Ay > 3.8 && p95Ay <= 35.0) {
      uLatGEff = 'm/s²';
      for (const s of rawSamples) {
        s.lat_g /= G_ACCEL;
        if (idxSteer < 0) s.steer_deg = s.lat_g * 18.0;
      }
    }
  } else if (idxLatG < 0 && rawSamples.length > 3) {
    const nS = rawSamples.length;
    const meanLatRad = (rawSamples.reduce((a, s) => a + s.lat, 0) / nS) * DEG2RAD;
    const cosM = Math.cos(meanLatRad);
    const dts: number[] = [];
    for (let i = 1; i < nS; i++) {
      dts.push(rawSamples[i].time_s - rawSamples[i - 1].time_s);
    }
    const dtMed = Math.max(0.02, nS > 2 && dts.length > 0 ? median(dts) : 0.1);
    const lonRad = rawSamples.map((s) => s.lon * DEG2RAD);
    const latRad = rawSamples.map((s) => s.lat * DEG2RAD);
    const dxArr = gradient(lonRad, 1.0).map((v) => v * EARTH_R * cosM);
    const dyArr = gradient(latRad, 1.0).map((v) => v * EARTH_R);
    const hdg = new Array<number>(nS);
    for (let i = 0; i < nS; i++) {
      let ang = Math.atan2(dyArr[i], dxArr[i]);
      if (i > 0) {
        while (ang - hdg[i - 1] > Math.PI) ang -= 2 * Math.PI;
        while (ang - hdg[i - 1] < -Math.PI) ang += 2 * Math.PI;
      }
      hdg[i] = ang;
    }
    const omega = gradient(hdg, dtMed);
    for (let i = 0; i < nS; i++) {
      const vMs = rawSamples[i].velocity_kmh / 3.6;
      const ayCalc = Math.max(-2.5, Math.min(2.5, (vMs * omega[i]) / G_ACCEL));
      rawSamples[i].lat_g = ayCalc;
      if (idxSteer < 0) rawSamples[i].steer_deg = ayCalc * 18.0;
    }
  }

  // Normalize 0..1 fractional TPS if detected or declared as ratio
  const uTps = getUnit(idxTps, 'tps_pct');
  if (
    uTps === 'ratio' ||
    uTps === 'frac' ||
    uTps === 'fraction' ||
    (maxTpsSeen <= 1.05 && maxTpsSeen > 0.5)
  ) {
    for (const s of rawSamples) s.tps_pct *= 100.0;
  }

  // Normalize synthetic integrated distance if dist_m was missing
  if (rawSamples.length > 0 && !Number.isFinite(rawSamples[0].dist_m)) {
    let cum = 0;
    rawSamples[0].dist_m = 0;
    for (let i = 1; i < rawSamples.length; i++) {
      const dt = rawSamples[i].time_s - rawSamples[i - 1].time_s;
      const validDt = dt > 0 && dt < 2.0 ? dt : 0.1;
      cum += (rawSamples[i].velocity_kmh / 3.6) * validDt;
      rawSamples[i].dist_m = cum;
    }
  }

  const mappings: ChannelMappingInfo[] = [
    { canonical_name: 'Velocity', source_column: headers[idxVel], source_unit: uVel || 'km/h', target_unit: 'km/h', status: isOv('velocity_kmh') ? 'derived' : 'mapped' },
    { canonical_name: 'GPS 2D Position', source_column: `${headers[idxLat]}, ${headers[idxLon]}`, source_unit: 'deg', target_unit: 'deg', status: isOv('lat_deg') ? 'derived' : 'mapped' },
    { canonical_name: 'Altitude H(s)', source_column: idxAlt >= 0 ? headers[idxAlt] : 'Flat Track Fallback', source_unit: uAlt || 'm', target_unit: 'm', status: idxAlt >= 0 ? (isOv('alt_m') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Engine Speed', source_column: headers[idxRpm], source_unit: uRpm || 'rpm', target_unit: 'rpm', status: isOv('rpm') ? 'derived' : 'mapped' },
    { canonical_name: 'Throttle Position', source_column: idxTps >= 0 ? headers[idxTps] : 'Derived Kinematic WOT', source_unit: '%', target_unit: '%', status: idxTps >= 0 ? (isOv('tps_pct') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Brake Pressure', source_column: idxBrake >= 0 ? headers[idxBrake] : 'Zero-Decel Gate', source_unit: uBrk || 'bar', target_unit: 'bar', status: idxBrake >= 0 ? (isOv('brake_bar') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Lateral Accel', source_column: idxLatG >= 0 ? headers[idxLatG] : 'GPS Curvature v*omega', source_unit: uLatGEff || 'g', target_unit: 'g', status: idxLatG >= 0 ? (isOv('lat_g') ? 'derived' : 'mapped') : 'derived' },
    { canonical_name: 'Steering Angle', source_column: idxSteer >= 0 ? headers[idxSteer] : 'Ackermann Proxy (lat_g)', source_unit: 'deg', target_unit: 'deg', status: idxSteer >= 0 ? (isOv('steer_deg') ? 'derived' : 'mapped') : 'derived' },
  ];

  return { platform, samples: rawSamples, beacons, mappings };
}

function parseXrkTelemetryColumns(
  xrk: XrkParseOutput,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): {
  platform: string;
  samples: RawSample[];
  beacons: number[];
  mappings: ChannelMappingInfo[];
} {
  let platform = xrk.platform;
  if (channelOverrides && Object.keys(channelOverrides).length > 0) {
    platform = `${platform} (Custom Mapped)`;
  }

  const { headers, units, columns, rowCount } = xrk;

  const stripTrailingUnits = (nc: string): string =>
    nc
      .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
      .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
      .trim();
  const slugCol = (nc: string): string =>
    stripTrailingUnits(nc)
      .replace(/[\s_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
  const normCol = (c: string): string => {
    let s = c.replace(/^\uFEFF/, '').trim();
    if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
      s = s.slice(1, -1).trim();
    }
    return s.toLowerCase();
  };

  const colLookup = new Map<string, number>();
  const colBaseLookup = new Map<string, number>();
  const colSlugLookup = new Map<string, number>();
  headers.forEach((orig, idx) => {
    if (!orig) return;
    const nc = normCol(orig);
    if (!colLookup.has(nc)) colLookup.set(nc, idx);
    const baseNc = stripTrailingUnits(nc);
    if (!colBaseLookup.has(baseNc)) colBaseLookup.set(baseNc, idx);
    const sNc = slugCol(nc);
    if (sNc && !colSlugLookup.has(sNc)) colSlugLookup.set(sNc, idx);
  });

  const selectIdx = (canon: string): number => {
    const ov = channelOverrides?.[canon];
    if (ov?.column) {
      const target = normCol(ov.column);
      if (colLookup.has(target)) return colLookup.get(target)!;
      const tBase = stripTrailingUnits(target);
      if (colBaseLookup.has(tBase)) return colBaseLookup.get(tBase)!;
      const tSlug = slugCol(target);
      if (tSlug && colSlugLookup.has(tSlug)) return colSlugLookup.get(tSlug)!;
    }
    for (const alias of CHANNEL_ALIASES[canon] || []) {
      if (colLookup.has(alias)) return colLookup.get(alias)!;
      if (colBaseLookup.has(alias)) return colBaseLookup.get(alias)!;
      const aSlug = slugCol(alias);
      if (aSlug && colSlugLookup.has(aSlug)) return colSlugLookup.get(aSlug)!;
    }
    return -1;
  };

  const idxVel = selectIdx('velocity_kmh');
  const idxLat = selectIdx('lat_deg');
  const idxLon = selectIdx('lon_deg');
  const idxAlt = selectIdx('alt_m');
  const idxSats = selectIdx('satellites');
  const idxRpm = selectIdx('rpm');
  const idxTps = selectIdx('tps_pct');
  let idxBrake = selectIdx('brake_bar');
  const idxLatG = selectIdx('lat_g');
  const idxSteer = selectIdx('steer_deg');
  const idxTime = selectIdx('time_s');
  const idxDist = selectIdx('dist_m');
  const idxFuel = selectIdx('fuel_pct');
  const idxLap = selectIdx('lap_col');

  if (idxVel < 0) {
    throw new Error(
      'Telemetry file is missing a recognizable Ground/GPS Speed column. Click "Car Photo & Columns" -> "Custom Column Mapper" to map custom ECU column names.'
    );
  }
  if (idxLat < 0 || idxLon < 0) {
    throw new Error(
      'Telemetry file is missing GPS Latitude / Longitude columns. TrackDyno requires 2D GPS coordinates to map track grade and verify speed. If your log uses custom headers, click "Car Photo & Columns" -> "Custom Column Mapper".'
    );
  }
  if (idxRpm < 0) {
    throw new Error(
      'Telemetry file is missing an Engine Speed (RPM) column. Per 2026 NASA ST/TT rules, OBD-II/CAN RPM logging is required, or click "Car Photo & Columns" -> "Custom Column Mapper" for custom RPM headers.'
    );
  }

  const extractUnitFromHeader = (hdrRaw: string): string => {
    const hdr = hdrRaw.trim().replace(/\s*\*[a-z0-9_-]+\s*$/i, '').trim();
    const patterns = [/\(([^()]*)\)\s*$/, /\[([^\][]*)\]\s*$/, /\(([^)]+)\)/, /\[([^\]]+)\]/];
    for (const pat of patterns) {
      const m = hdr.match(pat);
      if (m) {
        const cand = m[1].trim();
        if (cand && !NON_UNIT_TAGS.has(cand.toLowerCase())) return cand;
      }
    }
    return '';
  };

  const getUnit = (idx: number, canon?: string): string => {
    if (canon && channelOverrides?.[canon]?.unit) {
      return channelOverrides[canon].unit!.trim().toLowerCase();
    }
    if (idx < 0) return '';
    let u = (units[idx] || '').trim().replace(/^[[(]|[\])]$/g, '');
    if (!u || NON_UNIT_TAGS.has(u.toLowerCase())) {
      u = extractUnitFromHeader(headers[idx] || '');
    }
    if (!u && canon) {
      u = inferUnitFromColToken(headers[idx] || '', canon);
    }
    return u.toLowerCase();
  };

  let uVel = getUnit(idxVel, 'velocity_kmh');
  const uAlt = getUnit(idxAlt, 'alt_m');
  const uRpm = getUnit(idxRpm, 'rpm');
  let uBrk = getUnit(idxBrake, 'brake_bar');
  let uLatG = getUnit(idxLatG, 'lat_g');
  const uDist = getUnit(idxDist, 'dist_m');
  const uTime = getUnit(idxTime, 'time_s');
  const uFuel = getUnit(idxFuel, 'fuel_pct');
  const isOv = (canon: string) => Boolean(channelOverrides?.[canon]?.column);

  const parsedTimes = new Array<number>(rowCount);
  if (idxTime >= 0) {
    const tScale =
      uTime === 'ms' || uTime === 'msec' || uTime === 'milliseconds'
        ? 0.001
        : uTime === 'min' || uTime === 'mins' || uTime === 'minutes'
        ? 60.0
        : 1.0;
    const tCol = columns[idxTime];
    let firstValid: number | null = null;
    for (let i = 0; i < rowCount; i++) {
      const v = tCol[i] * tScale;
      parsedTimes[i] = v;
      if (firstValid === null && Number.isFinite(v)) firstValid = v;
    }
    if (firstValid !== null && firstValid > 1e8) {
      for (let i = 0; i < rowCount; i++) parsedTimes[i] -= firstValid;
    }
  } else {
    for (let i = 0; i < rowCount; i++) parsedTimes[i] = i * 0.1;
  }

  const colVel = columns[idxVel];
  const colLat = columns[idxLat];
  const colLon = columns[idxLon];

  if (!uVel) {
    const inferredV = inferVelocityUnitFromGps(
      Array.from(colVel),
      Array.from(colLat),
      Array.from(colLon),
      parsedTimes
    );
    if (inferredV) uVel = inferredV;
  }

  if (idxBrake >= 0) {
    const colBrk = columns[idxBrake];
    const parsedBrks: number[] = [];
    let maxRawBrk = 0;
    for (let i = 0; i < rowCount; i++) {
      const b = colBrk[i];
      const cleanB = Number.isFinite(b) ? b : 0;
      parsedBrks.push(cleanB);
      if (cleanB > maxRawBrk) maxRawBrk = cleanB;
    }
    if (!isOv('brake_bar') && parsedBrks.length > 5) {
      const sortedBrk = [...parsedBrks].sort((a, b) => a - b);
      const p05Brk = sortedBrk[Math.floor(sortedBrk.length * 0.05)];
      if (p05Brk < -0.25 && maxRawBrk <= 3.0) {
        idxBrake = -1;
        uBrk = '';
      }
    }
    if (idxBrake >= 0 && !uBrk && maxRawBrk > 220.0) {
      uBrk = maxRawBrk > 2200.0 ? 'kpa' : 'psi';
    }
  }

  const rawSamples: RawSample[] = [];
  let maxTpsSeen = 0;
  let maxFuelSeen = 0;

  const colAlt = idxAlt >= 0 ? columns[idxAlt] : null;
  const colSats = idxSats >= 0 ? columns[idxSats] : null;
  const colRpm = columns[idxRpm];
  const colTps = idxTps >= 0 ? columns[idxTps] : null;
  const colBrk = idxBrake >= 0 ? columns[idxBrake] : null;
  const colLatG = idxLatG >= 0 ? columns[idxLatG] : null;
  const colSteer = idxSteer >= 0 ? columns[idxSteer] : null;
  const colDist = idxDist >= 0 ? columns[idxDist] : null;
  const colFuel = idxFuel >= 0 ? columns[idxFuel] : null;
  const colLap = idxLap >= 0 ? columns[idxLap] : null;

  for (let i = 0; i < rowCount; i++) {
    const tVal = parsedTimes[i];
    if (!Number.isFinite(tVal)) continue;

    let vKmh = colVel[i];
    if (!Number.isFinite(vKmh)) continue;
    if (uVel === 'mph' || uVel === 'mi/h' || uVel === 'miles/h') vKmh *= 1.609344;
    else if (uVel === 'm/s' || uVel === 'ms' || uVel === 'mps' || uVel === 'm/sec') vKmh *= 3.6;
    else if (uVel === 'knots' || uVel === 'kts' || uVel === 'kn' || uVel === 'kt') vKmh *= 1.852;

    const lat = colLat[i];
    const lon = colLon[i];
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) < 0.001) continue;

    let altM = colAlt ? colAlt[i] : 0;
    if (!Number.isFinite(altM)) altM = 0;
    if (uAlt === 'ft' || uAlt === 'feet' || uAlt === 'foot') altM *= 0.3048;

    const satsRaw = colSats ? colSats[i] : 12;
    const sats = Number.isFinite(satsRaw) ? satsRaw : 12;

    let rpm = colRpm[i];
    if (!Number.isFinite(rpm)) continue;
    if (uRpm === 'krpm') rpm *= 1000.0;

    const tpsRaw = colTps ? colTps[i] : 100.0;
    const tps = Number.isFinite(tpsRaw) ? tpsRaw : colTps ? 0.0 : 100.0;
    if (tps > maxTpsSeen) maxTpsSeen = tps;

    const brkRaw = colBrk ? colBrk[i] : 0.0;
    let brk = Number.isFinite(brkRaw) ? brkRaw : 0.0;
    if (uBrk === 'psi' || uBrk === 'lb/in2' || uBrk === 'psig') brk /= 14.50377;
    else if (uBrk === 'kpa') brk /= 100.0;
    else if (uBrk === 'mpa') brk *= 10.0;
    else if (uBrk === '%' && idxBrake >= 0 && !headers[idxBrake].toLowerCase().includes('press')) {
      brk *= 0.4;
    }

    const ayRaw = colLatG ? colLatG[i] : 0.0;
    let ay = Number.isFinite(ayRaw) ? ayRaw : 0.0;
    if (uLatG === 'm/s2' || uLatG === 'm/s^2' || uLatG === 'm/s²' || uLatG === 'mps2') ay /= G_ACCEL;

    const steerRaw = colSteer ? colSteer[i] : NaN;
    const steer = colSteer ? (Number.isFinite(steerRaw) ? steerRaw : 0.0) : ay * 18.0;

    const distRaw = colDist ? colDist[i] : NaN;
    let distM = Number.isFinite(distRaw) ? distRaw : NaN;
    if (Number.isFinite(distM)) {
      if (uDist === 'km') distM *= 1000.0;
      else if (uDist === 'mi' || uDist === 'miles') distM *= 1609.344;
      else if (uDist === 'ft' || uDist === 'feet') distM *= 0.3048;
    }

    const fuelPct = colFuel ? colFuel[i] : NaN;
    if (Number.isFinite(fuelPct) && fuelPct > maxFuelSeen) maxFuelSeen = fuelPct;
    const lapVal = colLap ? colLap[i] : NaN;

    rawSamples.push({
      time_s: tVal,
      lat,
      lon,
      alt_m: altM,
      velocity_kmh: vKmh,
      sats,
      rpm,
      tps_pct: tps,
      brake_bar: brk,
      lat_g: ay,
      steer_deg: steer,
      dist_m: distM,
      fuel_pct: fuelPct,
      lap_col: lapVal,
    });
  }

  // Normalize volume fuel channels (liters / gallons) to 0..100% tank fraction (1:1 with parsers.py)
  if (
    idxFuel >= 0 &&
    (uFuel === 'l' || uFuel === 'liter' || uFuel === 'liters' || uFuel === 'litre' || uFuel === 'litres') &&
    maxFuelSeen <= 100.0
  ) {
    const tankCapL = Math.max(63.0, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapL)));
      }
    }
  } else if (
    idxFuel >= 0 &&
    (uFuel === 'gal' || uFuel === 'gallon' || uFuel === 'gallons') &&
    maxFuelSeen <= 28.0
  ) {
    const tankCapGal = Math.max(16.6, maxFuelSeen);
    for (const s of rawSamples) {
      if (Number.isFinite(s.fuel_pct)) {
        s.fuel_pct = Math.max(0.0, Math.min(100.0, s.fuel_pct * (100.0 / tankCapGal)));
      }
    }
  }

  let uLatGEff = uLatG;
  if (idxLatG >= 0 && !uLatGEff && rawSamples.length > 5) {
    const absAy = rawSamples.map((s) => Math.abs(s.lat_g)).sort((a, b) => a - b);
    const p95Ay = absAy[Math.min(absAy.length - 1, Math.floor(absAy.length * 0.95))];
    if (p95Ay > 3.8 && p95Ay <= 35.0) {
      uLatGEff = 'm/s²';
      for (const s of rawSamples) {
        s.lat_g /= G_ACCEL;
        if (idxSteer < 0) s.steer_deg = s.lat_g * 18.0;
      }
    }
  } else if (idxLatG < 0 && rawSamples.length > 3) {
    const nS = rawSamples.length;
    const meanLatRad = (rawSamples.reduce((a, s) => a + s.lat, 0) / nS) * DEG2RAD;
    const cosM = Math.cos(meanLatRad);
    const dts: number[] = [];
    for (let i = 1; i < nS; i++) {
      dts.push(rawSamples[i].time_s - rawSamples[i - 1].time_s);
    }
    const dtMed = Math.max(0.02, nS > 2 && dts.length > 0 ? median(dts) : 0.1);
    const lonRad = rawSamples.map((s) => s.lon * DEG2RAD);
    const latRad = rawSamples.map((s) => s.lat * DEG2RAD);
    const dxArr = gradient(lonRad, 1.0).map((v) => v * EARTH_R * cosM);
    const dyArr = gradient(latRad, 1.0).map((v) => v * EARTH_R);
    const hdg = new Array<number>(nS);
    for (let i = 0; i < nS; i++) {
      let ang = Math.atan2(dyArr[i], dxArr[i]);
      if (i > 0) {
        while (ang - hdg[i - 1] > Math.PI) ang -= 2 * Math.PI;
        while (ang - hdg[i - 1] < -Math.PI) ang += 2 * Math.PI;
      }
      hdg[i] = ang;
    }
    const omega = gradient(hdg, dtMed);
    for (let i = 0; i < nS; i++) {
      const vMs = rawSamples[i].velocity_kmh / 3.6;
      const ayCalc = Math.max(-2.5, Math.min(2.5, (vMs * omega[i]) / G_ACCEL));
      rawSamples[i].lat_g = ayCalc;
      if (idxSteer < 0) rawSamples[i].steer_deg = ayCalc * 18.0;
    }
  }

  const uTps = getUnit(idxTps, 'tps_pct');
  if (
    uTps === 'ratio' ||
    uTps === 'frac' ||
    uTps === 'fraction' ||
    (maxTpsSeen <= 1.05 && maxTpsSeen > 0.5)
  ) {
    for (const s of rawSamples) s.tps_pct *= 100.0;
  }

  if (rawSamples.length > 0) {
    const anyFiniteDist = rawSamples.some((s) => Number.isFinite(s.dist_m));
    if (!anyFiniteDist) {
      let cum = 0;
      rawSamples[0].dist_m = 0;
      for (let i = 1; i < rawSamples.length; i++) {
        const dt = rawSamples[i].time_s - rawSamples[i - 1].time_s;
        const validDt = dt > 0 && dt < 2.0 ? dt : 0.1;
        cum += (rawSamples[i].velocity_kmh / 3.6) * validDt;
        rawSamples[i].dist_m = cum;
      }
    } else {
      let lastDist = 0;
      for (let i = 0; i < rawSamples.length; i++) {
        if (Number.isFinite(rawSamples[i].dist_m)) lastDist = rawSamples[i].dist_m;
        else rawSamples[i].dist_m = lastDist;
      }
    }
  }

  const mappings: ChannelMappingInfo[] = [
    { canonical_name: 'Velocity', source_column: headers[idxVel], source_unit: uVel || 'km/h', target_unit: 'km/h', status: isOv('velocity_kmh') ? 'derived' : 'mapped' },
    { canonical_name: 'GPS 2D Position', source_column: `${headers[idxLat]}, ${headers[idxLon]}`, source_unit: 'deg', target_unit: 'deg', status: isOv('lat_deg') ? 'derived' : 'mapped' },
    { canonical_name: 'Altitude H(s)', source_column: idxAlt >= 0 ? headers[idxAlt] : 'Flat Track Fallback', source_unit: uAlt || 'm', target_unit: 'm', status: idxAlt >= 0 ? (isOv('alt_m') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Engine Speed', source_column: headers[idxRpm], source_unit: uRpm || 'rpm', target_unit: 'rpm', status: isOv('rpm') ? 'derived' : 'mapped' },
    { canonical_name: 'Throttle Position', source_column: idxTps >= 0 ? headers[idxTps] : 'Derived Kinematic WOT', source_unit: '%', target_unit: '%', status: idxTps >= 0 ? (isOv('tps_pct') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Brake Pressure', source_column: idxBrake >= 0 ? headers[idxBrake] : 'Zero-Decel Gate', source_unit: uBrk || 'bar', target_unit: 'bar', status: idxBrake >= 0 ? (isOv('brake_bar') ? 'derived' : 'mapped') : 'fallback' },
    { canonical_name: 'Lateral Accel', source_column: idxLatG >= 0 ? headers[idxLatG] : 'GPS Curvature v*omega', source_unit: uLatGEff || 'g', target_unit: 'g', status: idxLatG >= 0 ? (isOv('lat_g') ? 'derived' : 'mapped') : 'derived' },
    { canonical_name: 'Steering Angle', source_column: idxSteer >= 0 ? headers[idxSteer] : 'Ackermann Proxy (lat_g)', source_unit: 'deg', target_unit: 'deg', status: idxSteer >= 0 ? (isOv('steer_deg') ? 'derived' : 'mapped') : 'derived' },
  ];

  return { platform, samples: rawSamples, beacons: xrk.beaconMarkers, mappings };
}

function parseSingleTelemetryBytes(
  bytes: Uint8Array,
  filename: string,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): {
  platform: string;
  samples: RawSample[];
  beacons: number[];
  mappings: ChannelMappingInfo[];
} {
  const lower = filename.toLowerCase();
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot) : '';
  if (ext && BINARY_LOGGER_HINTS[ext]) {
    throw new Error(
      `File "${filename}" is a binary ${ext.toUpperCase()} telemetry log. Please export it to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`
    );
  }
  if (isXrkOrXrzBytes(bytes, filename)) {
    const xrk = parseXrkBytes(bytes, filename);
    return parseXrkTelemetryColumns(xrk, channelOverrides);
  }
  if (ext === '.xrk' || ext === '.xrz') {
    throw new Error(
      `File "${filename}" does not have a valid AiM RaceStudio .XRK or zlib-compressed .XRZ binary header.`
    );
  }
  const text = decodeTelemetryBytes(bytes, filename);
  return parseSingleTelemetryText(text, filename, channelOverrides);
}

function segmentSamplesIntoLaps(samples: RawSample[], beacons: number[]): Map<number, RawSample[]> {
  const laps = new Map<number, RawSample[]>();
  if (samples.length === 0) return laps;

  const t0 = samples[0].time_s;
  const totalDur = samples.length > 1 ? samples[samples.length - 1].time_s - t0 : 0;

  // 1. Explicit lap column (forward-fill & back-fill NaNs to match Python ffill().bfill())
  const validLapCols = samples.reduce((acc, s) => acc + (Number.isFinite(s.lap_col) ? 1 : 0), 0);
  if (validLapCols > samples.length * 0.8) {
    let lastValidLap = NaN;
    const filledLaps = samples.map((s) => {
      if (Number.isFinite(s.lap_col)) {
        lastValidLap = s.lap_col;
        return s.lap_col;
      }
      return lastValidLap;
    });
    const firstValidLap = filledLaps.find((v) => Number.isFinite(v)) ?? 1;
    for (let i = 0; i < filledLaps.length; i++) {
      if (!Number.isFinite(filledLaps[i])) filledLaps[i] = firstValidLap;
    }

    const byLap = new Map<number, RawSample[]>();
    for (let i = 0; i < samples.length; i++) {
      const lv = Math.round(filledLaps[i]);
      let arr = byLap.get(lv);
      if (!arr) {
        arr = [];
        byLap.set(lv, arr);
      }
      arr.push(samples[i]);
    }
    if (byLap.size >= 2 || totalDur < 160.0) {
      for (const lv of [...byLap.keys()].sort((a, b) => a - b)) {
        const grp = byLap.get(lv)!;
        if (grp.length >= 50) laps.set(lv, grp);
      }
      if (laps.size >= 1) return laps;
    }
  }

  // 2. AiM Beacon Markers (timestamps in seconds)
  if (beacons.length >= 2) {
    const validBeacons = beacons
      .filter((b) => b > 5.0 && b < totalDur - 5.0)
      .sort((a, b) => a - b);
    const cuts = [0, ...validBeacons, totalDur + 1.0];
    let lapIdx = 1;
    for (let b = 0; b < cuts.length - 1; b++) {
      const seg = samples.filter((s) => s.time_s - t0 >= cuts[b] && s.time_s - t0 < cuts[b + 1]);
      if (seg.length >= 50) laps.set(lapIdx++, seg);
    }
    if (laps.size >= 1) return laps;
  }

  // 3. GPS Start/Finish Gate Auto-Detection (matching backend/app/parsers.py 1-to-1)
  if (totalDur < 160.0) {
    laps.set(1, samples);
    return laps;
  }

  let meanLat = 0;
  let meanLon = 0;
  for (let i = 0; i < samples.length; i++) {
    meanLat += samples[i].lat;
    meanLon += samples[i].lon;
  }
  meanLat /= samples.length;
  meanLon /= samples.length;
  const cosLat0 = Math.cos(meanLat * DEG2RAD);

  const n = samples.length;
  const x = new Array<number>(n);
  const y = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    x[i] = (samples[i].lon - meanLon) * DEG2RAD * EARTH_R * cosLat0;
    y[i] = (samples[i].lat - meanLat) * DEG2RAD * EARTH_R;
  }

  // Pick anchor point at high speed (>= 80 km/h) near 25% into the session to guarantee an on-track straight
  let anchorIdx = Math.min(Math.floor(n / 4), Math.max(0, n - 20));
  while (anchorIdx < n - 20 && samples[anchorIdx].velocity_kmh < 80.0) {
    anchorIdx++;
  }
  const x0 = x[anchorIdx];
  const y0 = y[anchorIdx];
  const iAhead = Math.min(anchorIdx + 5, n - 1);
  const iBehind = Math.max(anchorIdx - 5, 0);
  const vx = x[iAhead] - x[iBehind];
  const vy = y[iAhead] - y[iBehind];
  const vNorm = Math.max(Math.hypot(vx, vy), 1e-6);
  const ux = vx / vNorm;
  const uy = vy / vNorm;

  const crossings: number[] = [0];
  let lastT = -999.0;
  let alongPrev = (x[0] - x0) * ux + (y[0] - y0) * uy;

  for (let i = 1; i < n; i++) {
    const dx = x[i] - x0;
    const dy = y[i] - y0;
    const distGate = Math.hypot(dx, dy);
    const alongCur = dx * ux + dy * uy;
    const tRel = samples[i].time_s - t0;

    if (distGate < 35.0 && alongPrev <= 0.0 && alongCur > 0.0) {
      if (tRel - lastT >= 55.0) {
        if (i > 30) crossings.push(i);
        lastT = tRel;
      }
    }
    alongPrev = alongCur;
  }
  crossings.push(n);

  let lapNum = 1;
  for (let k = 0; k < crossings.length - 1; k++) {
    const seg = samples.slice(crossings[k], crossings[k + 1]);
    if (seg.length >= 60) laps.set(lapNum++, seg);
  }
  if (laps.size === 0) laps.set(1, samples);
  return laps;
}


function roundCol(val: number, decimals: number): number {
  if (!Number.isFinite(val)) return 0;
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

function makeSessionId(filename: string, rowTotal: number): string {
  const clean = filename.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 10);
  return `ts_${clean}_${rowTotal}_${rand}`;
}

export async function parseUploadedFileToThinPayload(
  file: File,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): Promise<ThinClientParsedSession> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const lapsMap = new Map<number, RawSample[]>();
  let detectedPlatform = 'Racelogic VBOX (CSV)';
  let fileCount = 1;
  let mappings: ChannelMappingInfo[] = [];

  if (file.name.toLowerCase().endsWith('.zip')) {
    let unzipped: Record<string, Uint8Array>;
    try {
      unzipped = unzipSync(buf);
    } catch {
      throw new Error(`File "${file.name}" is not a valid ZIP archive.`);
    }
    const allEntries = Object.entries(unzipped).filter(([name]) => {
      const base = name.split('/').pop() || name;
      return (
        !name.endsWith('/') &&
        !name.includes('__MACOSX') &&
        !base.startsWith('.') &&
        !base.startsWith('__')
      );
    });
    const entries = allEntries
      .filter(([name]) => {
        const base = name.split('/').pop() || name;
        return SUPPORTED_TELEMETRY_EXT_RE.test(base);
      })
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));

    if (entries.length === 0) {
      const binEntry = allEntries.find(([name]) => {
        const dot = name.lastIndexOf('.');
        const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
        return Boolean(ext && BINARY_LOGGER_HINTS[ext]);
      });
      if (binEntry) {
        const dot = binEntry[0].lastIndexOf('.');
        const ext = binEntry[0].slice(dot).toLowerCase();
        throw new Error(
          `ZIP archive contains binary ${ext.toUpperCase()} files (${binEntry[0].split('/').pop()}). Please export to CSV or VBO in ${BINARY_LOGGER_HINTS[ext]} and upload again.`
        );
      }
      throw new Error(
        'ZIP archive contains no supported telemetry logs (.xrk, .xrz, .csv, .vbo, .tsv, .msl, .txt).'
      );
    }
    fileCount = entries.length;
    if (entries.length === 1) {
      const [entryName, entryBytes] = entries[0];
      const parsed = parseSingleTelemetryBytes(entryBytes, entryName, channelOverrides);
      detectedPlatform = parsed.platform;
      mappings = parsed.mappings;
      const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
      for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
    } else {
      let autoLap = 1;
      for (const [entryName, entryBytes] of entries) {
        const parsed = parseSingleTelemetryBytes(entryBytes, entryName, channelOverrides);
        if (mappings.length === 0) {
          detectedPlatform = `${parsed.platform} Archive`;
          mappings = parsed.mappings;
        }
        const lapMatch = entryName.match(/lap\s*(\d+)/i);
        const durS =
          parsed.samples.length > 1
            ? parsed.samples[parsed.samples.length - 1].time_s - parsed.samples[0].time_s
            : 0;
        if (!lapMatch && durS >= 160.0) {
          const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
          for (const [, s] of segs.entries()) {
            if (s.length >= 40) lapsMap.set(autoLap++, s);
          }
        } else {
          const lapNum = lapMatch ? Number(lapMatch[1]) : autoLap++;
          autoLap = Math.max(autoLap, lapNum + 1);
          if (parsed.samples.length >= 40) {
            lapsMap.set(lapNum, parsed.samples);
          }
        }
      }
    }
  } else {
    const parsed = parseSingleTelemetryBytes(buf, file.name, channelOverrides);
    detectedPlatform = parsed.platform;
    mappings = parsed.mappings;
    const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
    for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
  }

  if (lapsMap.size === 0) {
    throw new Error('Could not parse valid GPS + Engine RPM telemetry rows from uploaded file.');
  }

  const lapNums = [...lapsMap.keys()].sort((a, b) => a - b);
  let totalRows = 0;
  const compactLaps: CompactLapChannels[] = [];

  for (const ln of lapNums) {
    const samples = lapsMap.get(ln)!;
    if (samples.length < 20) continue;
    totalRows += samples.length;
    const hasAnyFuel = samples.some((s) => Number.isFinite(s.fuel_pct));
    compactLaps.push({
      lap_number: ln,
      time_s: samples.map((s) => roundCol(s.time_s, 4)),
      lat_deg: samples.map((s) => roundCol(s.lat, 8)),
      lon_deg: samples.map((s) => roundCol(s.lon, 8)),
      alt_m: samples.map((s) => roundCol(s.alt_m, 3)),
      velocity_kmh: samples.map((s) => roundCol(s.velocity_kmh, 4)),
      satellites: samples.map((s) => roundCol(s.sats, 1)),
      rpm: samples.map((s) => roundCol(s.rpm, 1)),
      tps_pct: samples.map((s) => roundCol(s.tps_pct, 2)),
      brake_bar: samples.map((s) => roundCol(s.brake_bar, 3)),
      lat_g: samples.map((s) => roundCol(s.lat_g, 4)),
      steer_deg: samples.map((s) => roundCol(s.steer_deg, 2)),
      dist_m: samples.map((s) => roundCol(s.dist_m, 2)),
      fuel_pct: hasAnyFuel
        ? samples.map((s) => (Number.isFinite(s.fuel_pct) ? roundCol(s.fuel_pct, 2) : null))
        : undefined,
    });
  }

  const sessionLabel = file.name.replace(/\.[^.]+$/, '');
  const session: ThinClientParsedSession = {
    session_id: makeSessionId(sessionLabel, totalRows),
    session_label: sessionLabel,
    detected_platform: detectedPlatform,
    file_count: fileCount,
    channel_mappings: mappings,
    laps: compactLaps,
  };
  cachedLastThinSession = session;
  return session;
}

export function encodeGzippedChannelRequest(
  session: ThinClientParsedSession,
  params: SolveParams
): Uint8Array {
  const payload = {
    ...session,
    params: {
      ...params,
      session_id: session.session_id,
      use_last_upload: true,
    },
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  return gzipSync(jsonBytes, { level: 6 });
}

export interface RawHeaderPreview {
  filename: string;
  headers: string[];
  units: string[];
  sampleRows: number[][];
  /** Leading sampleRows that are consecutive data rows of the file (the rest are stride samples). */
  contiguousRows?: number;
}

export async function extractTelemetryHeaderPreview(file: File): Promise<RawHeaderPreview> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let text = '';
  let label = file.name;
  let targetBytes = buf;
  let targetName = file.name;

  if (file.name.toLowerCase().endsWith('.zip')) {
    const unzipped = unzipSync(buf);
    const entries = Object.entries(unzipped)
      .filter(([name]) => {
        const base = name.split('/').pop() || name;
        return (
          !name.endsWith('/') &&
          !name.includes('__MACOSX') &&
          !base.startsWith('.') &&
          !base.startsWith('__') &&
          SUPPORTED_TELEMETRY_EXT_RE.test(base)
        );
      })
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
    if (entries.length === 0) {
      throw new Error('ZIP archive contains no supported telemetry files (.xrk, .xrz, .csv, .vbo, .tsv, .msl, .txt).');
    }
    const pick = entries[Math.min(2, entries.length - 1)];
    label = `${file.name} -> ${pick[0]}`;
    targetName = pick[0];
    targetBytes = pick[1];
  }

  if (isXrkOrXrzBytes(targetBytes, targetName)) {
    const xrk = parseXrkBytes(targetBytes, targetName);
    const chosenIdxs: number[] = [];
    const contigCap = Math.min(80, xrk.rowCount);
    for (let k = 0; k < contigCap; k++) {
      chosenIdxs.push(k);
    }
    const remCount = xrk.rowCount - contigCap;
    if (remCount > 0) {
      const strideSlots = Math.min(240, remCount);
      for (let s = 0; s < strideSlots; s++) {
        const idxInRem =
          strideSlots === 1
            ? remCount - 1
            : Math.round((s * (remCount - 1)) / (strideSlots - 1));
        chosenIdxs.push(contigCap + idxInRem);
      }
    }
    const sampleRows = chosenIdxs.map((rowIdx) => xrk.columns.map((col) => col[rowIdx]));
    return {
      filename: label,
      headers: xrk.headers,
      units: xrk.units,
      sampleRows,
      contiguousRows: contigCap,
    };
  }

  const lowerTarget = targetName.toLowerCase();
  if (lowerTarget.endsWith('.xrk') || lowerTarget.endsWith('.xrz')) {
    throw new Error(
      `File "${targetName}" does not have a valid AiM RaceStudio .XRK or zlib-compressed .XRZ binary header.`
    );
  }

  if (file.name.toLowerCase().endsWith('.zip')) {
    text = decodeTelemetryBytes(targetBytes, targetName, false);
  } else {
    const isTrunc = targetBytes.length > 1048576;
    text = decodeTelemetryBytes(
      targetBytes.subarray(0, Math.min(targetBytes.length, 1048576)),
      targetName,
      isTrunc
    );
  }

  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let headers: string[] = [];
  let units: string[] = [];
  let dataStart = 0;
  let spaceVbo = false;
  let delimiter = ',';
  let decimalComma = false;

  if (label.toLowerCase().endsWith('.vbo') || lines.slice(0, 80).some((l) => l.trim().toLowerCase() === '[column names]')) {
    spaceVbo = true;
    let sec = '';
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) continue;
      if (s.startsWith('[') && s.endsWith(']')) {
        sec = s.toLowerCase();
        if (sec === '[data]') {
          dataStart = i + 1;
          break;
        }
        continue;
      }
      if (sec === '[column names]') headers.push(...s.split(/\s+/));
      else if (sec === '[channel units]' || sec === '[units]') units.push(...s.split(/\s+/));
    }
  } else if (
    lines
      .slice(0, 80)
      .some((l) => l.trim().toLowerCase() === '[column name]' || l.trim().toLowerCase() === '[column names]')
  ) {
    for (let i = 0; i < Math.min(lines.length, 80); i++) {
      const t = lines[i].trim().toLowerCase();
      if (t === '[unit]' || t === '[units]' || t === '[channel units]') {
        delimiter = detectTelemetryDelimiter(lines.slice(i + 1, i + 25), label);
        units = splitDelimitedLine(lines[i + 1] || '', delimiter);
      } else if (t === '[column name]' || t === '[column names]') {
        delimiter = detectTelemetryDelimiter(lines.slice(i + 1, i + 25), label);
        decimalComma = delimiter === ';';
        headers = splitDelimitedLine(lines[i + 1] || '', delimiter);
        dataStart = i + 2;
        break;
      }
    }
  } else {
    delimiter = detectTelemetryDelimiter(lines, label);
    decimalComma = delimiter === ';';

    const stripUnitsHeader = (nc: string): string =>
      nc
        .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
        .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
        .trim();
    const slugHeader = (nc: string): string =>
      stripUnitsHeader(nc)
        .replace(/[\s_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
    const normHeader = (c: string): string => {
      let s = c.replace(/^\uFEFF/, '').trim();
      if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
        s = s.slice(1, -1).trim();
      }
      return s.toLowerCase();
    };

    const allKnownAliases = new Set<string>();
    for (const list of Object.values(CHANNEL_ALIASES)) {
      for (const a of list) {
        allKnownAliases.add(a);
        allKnownAliases.add(slugHeader(a));
      }
    }

    const parsedTop: { lineIdx: number; cols: string[] }[] = [];
    for (let i = 0; i < Math.min(lines.length, 85); i++) {
      const stripped = lines[i].trim();
      if (
        !stripped ||
        stripped.startsWith('#') ||
        stripped.startsWith('//') ||
        (delimiter !== ';' && stripped.startsWith(';'))
      ) {
        continue;
      }
      const cols = splitDelimitedLine(lines[i], delimiter).map((c) => c.replace(/^["']|["']$/g, '').trim());
      if (cols.length >= 2 && (cols[0].toLowerCase() === 'beacon markers' || cols[0].toLowerCase() === 'segment times')) {
        continue;
      }
      parsedTop.push({ lineIdx: i, cols });
    }

    // Pass 1 (mirrors parseSingleTelemetryText): >= 4 columns with >= 2 known telemetry channel
    // aliases is the header. The next row is a units row only when it has no numeric cells.
    for (let pos = 0; pos < parsedTop.length; pos++) {
      const { lineIdx, cols } = parsedTop[pos];
      const nonEmpty = cols.filter((c) => c !== '');
      if (nonEmpty.length >= 4 && cols.length >= 4) {
        const numCells = nonEmpty.slice(0, 8).filter((c) => isNumericTelemetryCell(c, decimalComma)).length;
        if (numCells >= nonEmpty.slice(0, 8).length * 0.5) continue;
        const matches = nonEmpty.filter((c) => {
          const nc = normHeader(c);
          return (
            allKnownAliases.has(nc) ||
            allKnownAliases.has(stripUnitsHeader(nc)) ||
            allKnownAliases.has(slugHeader(nc))
          );
        }).length;
        if (matches >= 2) {
          headers = cols;
          dataStart = lineIdx + 1;
          if (pos + 1 < parsedTop.length) {
            const nextEntry = parsedTop[pos + 1];
            const nextNe = nextEntry.cols.filter((x) => x !== '');
            const nextNums = nextNe.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (nextNe.length > 0 && nextNums === 0) {
              units = nextEntry.cols;
              dataStart = nextEntry.lineIdx + 1;
            }
          }
          break;
        }
      }
    }

    // Pass 2 (same thresholds as the parser): custom/obfuscated ECU schemas & 2-row CSVs
    // (>= 4 non-numeric headers followed by a numeric row, optionally with a units row between).
    if (headers.length === 0) {
      for (let pos = 0; pos < parsedTop.length; pos++) {
        const { lineIdx, cols } = parsedTop[pos];
        const nonEmpty = cols.filter((c) => c !== '');
        if (
          nonEmpty.length >= 4 &&
          nonEmpty.slice(0, 6).every((c) => !isNumericTelemetryCell(c, decimalComma))
        ) {
          if (pos + 1 < parsedTop.length) {
            const n1 = parsedTop[pos + 1];
            const n1Ne = n1.cols.filter((x) => x !== '');
            const n1Nums = n1Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
            if (n1Ne.length >= 4 && n1Nums >= Math.min(3, n1Ne.length)) {
              headers = cols;
              dataStart = lineIdx + 1;
              break;
            }
            if (pos + 2 < parsedTop.length && n1Ne.length >= 3 && n1Nums === 0) {
              const n2 = parsedTop[pos + 2];
              const n2Ne = n2.cols.filter((x) => x !== '');
              const n2Nums = n2Ne.slice(0, 6).filter((x) => isNumericTelemetryCell(x, decimalComma)).length;
              if (n2Ne.length >= 4 && n2Nums >= 3) {
                headers = cols;
                units = n1.cols;
                dataStart = n1.lineIdx + 1;
                break;
              }
            }
          } else {
            // Header-only file: report its columns (Run then explains that there is no data).
            headers = cols;
            dataStart = lineIdx + 1;
            break;
          }
        }
      }
    }

    // Skip extra non-numeric sub-header rows (e.g. RaceChrono v3 "gps,gps,obd"), as the parser does.
    if (headers.length > 0) {
      while (dataStart < lines.length) {
        const probeLn = lines[dataStart].trim();
        if (!probeLn || probeLn.startsWith('#') || probeLn.startsWith('//')) {
          dataStart++;
          continue;
        }
        const probeCells = splitDelimitedLine(probeLn, delimiter)
          .map((x) => x.replace(/^["']|["']$/g, '').trim())
          .filter((x) => x !== '');
        if (
          probeCells.length > 0 &&
          probeCells.slice(0, 8).filter((x) => isNumericTelemetryCell(x, decimalComma)).length === 0
        ) {
          dataStart++;
          continue;
        }
        break;
      }
    }
  }

  const validDataIdxs: number[] = [];
  for (let i = dataStart; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (
      !raw ||
      raw.startsWith('#') ||
      raw.startsWith('//') ||
      raw.startsWith('MARK ') ||
      (delimiter !== ';' && raw.startsWith(';'))
    ) {
      continue;
    }
    validDataIdxs.push(i);
  }

  // Hybrid sample selection: first 80 contiguous rows (for dt=0.1s GPS path integration)
  // + up to 240 evenly stride-sampled rows across the rest of the session (for full-session dynamic range)
  const chosenIdxs: number[] = [];
  const contigCap = Math.min(80, validDataIdxs.length);
  for (let k = 0; k < contigCap; k++) {
    chosenIdxs.push(validDataIdxs[k]);
  }
  const remCount = validDataIdxs.length - contigCap;
  if (remCount > 0) {
    const strideSlots = Math.min(240, remCount);
    for (let s = 0; s < strideSlots; s++) {
      const idxInRem =
        strideSlots === 1
          ? remCount - 1
          : Math.round((s * (remCount - 1)) / (strideSlots - 1));
      chosenIdxs.push(validDataIdxs[contigCap + idxInRem]);
    }
  }

  const sampleRows: number[][] = [];
  let contiguousRows = 0;
  let headIntact = true;
  for (let k = 0; k < chosenIdxs.length; k++) {
    const lineIdx = chosenIdxs[k];
    const raw = lines[lineIdx].trim();
    const parts = spaceVbo ? raw.split(/\s+/) : splitDelimitedLine(raw, delimiter);
    const accepted = parts.length >= Math.max(4, Math.min(4, headers.length)) && headers.length > 0;
    if (k < contigCap) {
      if (accepted && headIntact) contiguousRows++;
      else headIntact = false;
    }
    if (accepted) {
      sampleRows.push(
        Array.from({ length: headers.length }, (_, colIdx) => {
          let v = (parts[colIdx] || '').trim();
          if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
            v = v.slice(1, -1).trim();
          }
          const direct = parseLocaleFloat(v, decimalComma);
          if (Number.isFinite(direct)) return direct;
          if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(v)) {
            const isoNorm = v.replace(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+/, '$1-$2-$3T').replace(' ', 'T');
            const withTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoNorm) ? isoNorm : `${isoNorm}Z`;
            const ms = Date.parse(withTz);
            if (Number.isFinite(ms)) return ms / 1000.0;
          }
          if (v.includes(':')) {
            const cp = (decimalComma ? v.replace(',', '.') : v).split(':').map(Number);
            if (cp.length === 3 && cp.every(Number.isFinite)) return cp[0] * 3600 + cp[1] * 60 + cp[2];
            if (cp.length === 2 && cp.every(Number.isFinite)) return cp[0] * 60 + cp[1];
          }
          return parseCoord(v, false, decimalComma);
        })
      );
    }
  }

  return { filename: label, headers, units, sampleRows, contiguousRows };
}

export interface StagedTelemetryReadiness {
  ready: boolean;
  missingChannels: string[];
  extractedHeaders: string[];
  detectedPlatform?: string | null;
  sampleRateHz?: number | null;
  totalLaps?: number | null;
  flyingLapsCount?: number | null;
  wotSamplesCount?: number | null;
  minWotSamplesRequired?: number | null;
  wotSufficient?: boolean;
  weakGpsNoWot?: boolean;
  maxWotRpm?: number | null;
  detectedGearSummary?: string | null;
  hasFuelChannel?: boolean;
  vehicleHeaderHint?: string | null;
  outsideTempF?: number | null;
  autoDetectedChassisId?: string | null;
  autoDetectedTireCompound?: TireCompound | null;
  autoDetectReason?: string | null;
}

function extractCsvVehicleHeaderHint(bytes: Uint8Array): string | null {
  try {
    const head = decodeTelemetryBytes(bytes.subarray(0, Math.min(bytes.length, 8192)));
    const lines = head.replace(/^\uFEFF/, '').split(/\r?\n/).slice(0, 35);
    for (const raw of lines) {
      const l = raw.trim();
      if (!l) continue;
      const delim = l.includes('\t') ? '\t' : l.includes(';') && !l.includes(',') ? ';' : ',';
      const parts = splitDelimitedLine(l.replace(/^[#/;]+\s*/, ''), delim).map((s) =>
        s.replace(/^["']|["']$/g, '').trim()
      );
      if (parts.length >= 2) {
        const k = parts[0].toLowerCase();
        const v = parts[1];
        if (
          v &&
          v.length >= 2 &&
          v.length <= 64 &&
          (k === 'vehicle' || k === 'car' || k === 'chassis' || k === 'vehicle model')
        ) {
          return v;
        }
      }
    }
  } catch {
    // Ignore metadata scan errors
  }
  return null;
}

function inferAutoDetectedVehicle(
  outerFilename: string,
  innerFilename: string,
  vehicleHeaderHint: string | null,
  rawGearMedians: number[],
  p99Rpm: number
): { chassisId: string | null; tireCompound: TireCompound | null; reason: string | null } {
  const combined = `${vehicleHeaderHint || ''} ${outerFilename} ${innerFilename}`.toLowerCase();
  const srcLabel = vehicleHeaderHint ? `telemetry header "${vehicleHeaderHint}"` : 'telemetry filename';

  if (/spec[\s_-]*e46|\bse46\b|\b330ci\b|\b330i\b|\bm54b30\b/.test(combined)) {
    return {
      chassisId: 'bmw_spec_e46',
      tireCompound: 'hoosier_rces',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\be36\b|\be46[\s_-]*m3\b|\bst[34][\s_-]*m3\b|\bm3\b|\bs54\b|\bs52\b|\bvbox0036\b/.test(combined)) {
    return {
      chassisId: 'bmw_e36_e46_m3',
      tireCompound: 'r_comp_200tw',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bc5\b|\bz06\b|\bcorvette\b|\bls6\b/.test(combined)) {
    return {
      chassisId: 'chevy_c5_z06',
      tireCompound: 'r_comp_200tw',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\b981\b|\b987\b|\bcayman\b/.test(combined)) {
    return {
      chassisId: 'porsche_981_cayman',
      tireCompound: 'r_comp_200tw',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bs2000\b|\bf22c\b|\bap2\b/.test(combined)) {
    return {
      chassisId: 'honda_s2000_cr',
      tireCompound: 'r_comp_200tw',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bmx-?5[\s_-]*cup\b|\bglobal[\s_-]*cup\b|\bnd2\b/.test(combined)) {
    return {
      chassisId: 'mazda_nd_mx5_cup',
      tireCompound: 'slick',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bgr86\b|\bbrz\b|\bfa24\b/.test(combined)) {
    return {
      chassisId: 'toyota_gr86',
      tireCompound: 'r_comp_200tw',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }
  if (/\bnb2?\b|\bmiata\b/.test(combined)) {
    return {
      chassisId: 'mazda_nb_miata',
      tireCompound: 'r_comp_200tw',
      reason: `Auto-detected from ${srcLabel}`,
    };
  }

  // Kinematic transmission gear-ratio (RPM / km/h) + redline fingerprint when filename/header is generic (e.g. VBOX0080.csv)
  const g3M3 = rawGearMedians.find((r) => r >= 56.0 && r <= 60.5);
  const g4M3 = rawGearMedians.find((r) => r >= 41.4 && r <= 44.6);
  if (g3M3 !== undefined && g4M3 !== undefined) {
    const step = g3M3 / g4M3;
    if (step >= 1.31 && step <= 1.39 && p99Rpm >= 7100) {
      return {
        chassisId: 'bmw_e36_e46_m3',
        tireCompound: 'r_comp_200tw',
        reason: `Auto-detected from ${g3M3.toFixed(1)}/${g4M3.toFixed(1)} RPM/(km/h) gears & ${Math.round(p99Rpm).toLocaleString()} RPM`,
      };
    }
  }

  const g3Se46 = rawGearMedians.find((r) => r >= 48.8 && r <= 52.2);
  const g4Se46 = rawGearMedians.find((r) => r >= 36.3 && r <= 39.0);
  if (g3Se46 !== undefined && g4Se46 !== undefined) {
    const step = g3Se46 / g4Se46;
    if (step >= 1.3 && step <= 1.38 && p99Rpm >= 6100 && p99Rpm <= 6980) {
      return {
        chassisId: 'bmw_spec_e46',
        tireCompound: 'hoosier_rces',
        reason: `Auto-detected from ${g3Se46.toFixed(1)}/${g4Se46.toFixed(1)} RPM/(km/h) gears & ${Math.round(p99Rpm).toLocaleString()} RPM`,
      };
    }
  }

  return { chassisId: null, tireCompound: null, reason: null };
}

export async function checkStagedTelemetryReadiness(
  file: File,
  channelOverrides?: Record<string, ChannelOverrideSpec>
): Promise<StagedTelemetryReadiness> {
  try {
    const preview = await extractTelemetryHeaderPreview(file);
    const headers = preview.headers;
    if (headers.length === 0) {
      return {
        ready: false,
        missingChannels: ['Ground Speed', 'Engine Speed (RPM)', 'GPS Latitude', 'GPS Longitude'],
        extractedHeaders: [],
      };
    }

    const stripTrailingUnits = (nc: string): string =>
      nc
        .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
        .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
        .trim();
    const slugCol = (nc: string): string =>
      stripTrailingUnits(nc)
        .replace(/[\s_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
    const normCol = (c: string): string => {
      let s = c.replace(/^\uFEFF/, '').trim();
      if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
        s = s.slice(1, -1).trim();
      }
      return s.toLowerCase();
    };

    const colLookup = new Map<string, number>();
    const colBaseLookup = new Map<string, number>();
    const colSlugLookup = new Map<string, number>();
    headers.forEach((orig, idx) => {
      if (!orig) return;
      const nc = normCol(orig);
      if (!colLookup.has(nc)) colLookup.set(nc, idx);
      const baseNc = stripTrailingUnits(nc);
      if (!colBaseLookup.has(baseNc)) colBaseLookup.set(baseNc, idx);
      const sNc = slugCol(nc);
      if (sNc && !colSlugLookup.has(sNc)) colSlugLookup.set(sNc, idx);
    });

    const hasChannel = (canon: string): boolean => {
      const ov = channelOverrides?.[canon];
      if (ov?.column) {
        const target = normCol(ov.column);
        if (colLookup.has(target)) return true;
        const tBase = stripTrailingUnits(target);
        if (colBaseLookup.has(tBase)) return true;
        const tSlug = slugCol(target);
        if (tSlug && colSlugLookup.has(tSlug)) return true;
      }
      for (const alias of CHANNEL_ALIASES[canon] || []) {
        if (colLookup.has(alias)) return true;
        if (colBaseLookup.has(alias)) return true;
        const aSlug = slugCol(alias);
        if (aSlug && colSlugLookup.has(aSlug)) return true;
      }
      return false;
    };

    const requiredChecks: [string, string][] = [
      ['velocity_kmh', 'Ground Speed'],
      ['rpm', 'Engine Speed (RPM)'],
      ['lat_deg', 'GPS Latitude'],
      ['lon_deg', 'GPS Longitude'],
    ];

    const missingChannels: string[] = [];
    for (const [key, label] of requiredChecks) {
      if (!hasChannel(key)) {
        missingChannels.push(label);
      }
    }

    if (missingChannels.length > 0) {
      return {
        ready: false,
        missingChannels,
        extractedHeaders: headers,
      };
    }

    // Full pre-run telemetry inspection: sample rate, laps, clean WOT sample count, and vehicle auto-detection
    const buf = new Uint8Array(await file.arrayBuffer());
    const lapsMap = new Map<number, RawSample[]>();
    let detectedPlatform = 'Racelogic VBOX (CSV)';
    let mappings: ChannelMappingInfo[] = [];
    let innerEntryName = file.name;
    let vehicleHeaderHint: string | null = null;
    let outsideTempF: number | null = null;

    const inspectMetadataOnSingleBytes = (entryBytes: Uint8Array, entryName: string) => {
      if (isXrkOrXrzBytes(entryBytes, entryName)) {
        try {
          const xrk = parseXrkBytes(entryBytes, entryName);
          if (xrk.metadata.vehicle && xrk.metadata.vehicle.trim()) {
            vehicleHeaderHint = xrk.metadata.vehicle.trim();
          }
          if (xrk.metadata.outsideTempC !== null && Number.isFinite(xrk.metadata.outsideTempC)) {
            outsideTempF = Number(((xrk.metadata.outsideTempC * 9.0) / 5.0 + 32.0).toFixed(1));
          }
        } catch {
          // Ignore XRK metadata fallback errors
        }
      } else {
        vehicleHeaderHint = extractCsvVehicleHeaderHint(entryBytes);
      }
    };

    if (file.name.toLowerCase().endsWith('.zip')) {
      const unzipped = unzipSync(buf);
      const entries = Object.entries(unzipped)
        .filter(([name]) => {
          const base = name.split('/').pop() || name;
          return (
            !name.endsWith('/') &&
            !name.includes('__MACOSX') &&
            !base.startsWith('.') &&
            !base.startsWith('__') &&
            SUPPORTED_TELEMETRY_EXT_RE.test(base)
          );
        })
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));

      if (entries.length === 1) {
        const [entryName, entryBytes] = entries[0];
        innerEntryName = entryName;
        inspectMetadataOnSingleBytes(entryBytes, entryName);
        const parsed = parseSingleTelemetryBytes(entryBytes, entryName, channelOverrides);
        detectedPlatform = parsed.platform;
        mappings = parsed.mappings;
        const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
        for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
      } else if (entries.length > 1) {
        innerEntryName = entries[0][0];
        inspectMetadataOnSingleBytes(entries[0][1], entries[0][0]);
        let autoLap = 1;
        for (const [entryName, entryBytes] of entries) {
          const parsed = parseSingleTelemetryBytes(entryBytes, entryName, channelOverrides);
          if (mappings.length === 0) {
            detectedPlatform = `${parsed.platform} Archive`;
            mappings = parsed.mappings;
          }
          const lapMatch = entryName.match(/lap\s*(\d+)/i);
          const durS =
            parsed.samples.length > 1
              ? parsed.samples[parsed.samples.length - 1].time_s - parsed.samples[0].time_s
              : 0;
          if (!lapMatch && durS >= 160.0) {
            const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
            for (const [, s] of segs.entries()) {
              if (s.length >= 40) lapsMap.set(autoLap++, s);
            }
          } else {
            const lapNum = lapMatch ? Number(lapMatch[1]) : autoLap++;
            autoLap = Math.max(autoLap, lapNum + 1);
            if (parsed.samples.length >= 40) lapsMap.set(lapNum, parsed.samples);
          }
        }
      }
    } else {
      inspectMetadataOnSingleBytes(buf, file.name);
      const parsed = parseSingleTelemetryBytes(buf, file.name, channelOverrides);
      detectedPlatform = parsed.platform;
      mappings = parsed.mappings;
      const segs = segmentSamplesIntoLaps(parsed.samples, parsed.beacons);
      for (const [ln, s] of segs.entries()) lapsMap.set(ln, s);
    }

    if (lapsMap.size === 0) {
      return {
        ready: true,
        missingChannels: [],
        extractedHeaders: headers,
        detectedPlatform,
        totalLaps: 0,
        flyingLapsCount: 0,
        wotSamplesCount: 0,
        minWotSamplesRequired: 150,
        wotSufficient: false,
      };
    }

    const lapNumbers = [...lapsMap.keys()].sort((a, b) => a - b);
    const firstLap = lapsMap.get(lapNumbers[0])!;
    const dts: number[] = [];
    for (let i = 1; i < Math.min(firstLap.length, 200); i++) {
      const dt = firstLap[i].time_s - firstLap[i - 1].time_s;
      if (dt > 0.004 && dt < 1.0) dts.push(dt);
    }
    const dtNom = dts.length > 0 ? median(dts) : 0.1;
    const sampleRateHz = Number((1.0 / dtNom).toFixed(1));
    const minWotSamplesRequired = computeMinWotSamples(sampleRateHz);

    const rawLapMetrics = lapNumbers.map((ln) => {
      const d = lapsMap.get(ln)!;
      const dur = d.length > 1 ? d[d.length - 1].time_s - d[0].time_s + dtNom : 0.0;
      const meanLat = d.reduce((a, p) => a + p.lat, 0) / d.length;
      const cosLat0 = Math.cos(meanLat * DEG2RAD);
      let gpsLoopM = 0;
      let satsGoodCnt = 0;
      for (let i = 0; i < d.length; i++) {
        if (d[i].sats >= 10) satsGoodCnt++;
        if (i > 0) {
          const dx = (d[i].lon - d[i - 1].lon) * DEG2RAD * EARTH_R * cosLat0;
          const dy = (d[i].lat - d[i - 1].lat) * DEG2RAD * EARTH_R;
          const step = Math.hypot(dx, dy);
          if (step < 50.0) gpsLoopM += step;
        }
      }
      return { lap: ln, dur, gpsM: gpsLoopM, satsOk: satsGoodCnt / d.length };
    });

    const sessionFlyingSet = new Set<number>();
    if (rawLapMetrics.length >= 5) {
      const medDur = median(rawLapMetrics.map((m) => m.dur));
      const medDist = median(rawLapMetrics.map((m) => m.gpsM));
      const lapShapeOk = (m: (typeof rawLapMetrics)[number]) =>
        m.dur >= 0.88 * medDur &&
        m.dur <= 1.045 * medDur &&
        m.gpsM >= 0.94 * medDist &&
        m.gpsM <= 1.06 * medDist;
      rawLapMetrics.forEach((m, idx) => {
        const isFirstOrLast = idx === 0 || idx === rawLapMetrics.length - 1;
        if (!isFirstOrLast && m.satsOk >= 0.85 && lapShapeOk(m)) sessionFlyingSet.add(m.lap);
      });
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.filter((m) => m.satsOk >= 0.8).forEach((m) => sessionFlyingSet.add(m.lap));
      }
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.forEach((m, idx) => {
          const isFirstOrLast = idx === 0 || idx === rawLapMetrics.length - 1;
          if (!isFirstOrLast && lapShapeOk(m)) sessionFlyingSet.add(m.lap);
        });
      }
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.forEach((m) => sessionFlyingSet.add(m.lap));
      }
    } else {
      rawLapMetrics
        .filter((m) => m.satsOk >= 0.8 && m.dur > 30.0)
        .forEach((m) => sessionFlyingSet.add(m.lap));
      if (sessionFlyingSet.size === 0) {
        rawLapMetrics.forEach((m) => sessionFlyingSet.add(m.lap));
      }
    }

    const allConcat: RawSample[] = [];
    for (const ln of lapNumbers) allConcat.push(...lapsMap.get(ln)!);
    const hasFuelChannel = allConcat.some((s) => Number.isFinite(s.fuel_pct));

    const activeRpms = allConcat
      .filter((s) => s.velocity_kmh >= 55 && s.tps_pct >= 75 && Number.isFinite(s.rpm))
      .map((s) => s.rpm)
      .sort((a, b) => a - b);
    const fallbackRpms =
      activeRpms.length >= 20
        ? activeRpms
        : allConcat
            .filter((s) => s.velocity_kmh >= 40 && Number.isFinite(s.rpm))
            .map((s) => s.rpm)
            .sort((a, b) => a - b);
    const p99Rpm =
      fallbackRpms.length > 0
        ? fallbackRpms[Math.min(fallbackRpms.length - 1, Math.floor(fallbackRpms.length * 0.99))]
        : 0;

    // Lightweight filename/header vehicle hint check (full gear-cluster & WOT solver runs on server)
    const autoVeh = inferAutoDetectedVehicle(
      file.name,
      innerEntryName,
      vehicleHeaderHint,
      [],
      p99Rpm
    );

    let approxWotSamples = 0;
    let rejectedSatsOnly = 0;
    for (const ln of sessionFlyingSet) {
      const d = lapsMap.get(ln)!;
      for (let i = 0; i < d.length; i++) {
        const straightAndFull =
          d[i].tps_pct >= 94.5 &&
          d[i].brake_bar < 0.4 &&
          Math.abs(d[i].lat_g) <= 0.24 &&
          d[i].velocity_kmh >= 55.0;
        if (straightAndFull && d[i].sats >= 10) approxWotSamples++;
        else if (straightAndFull && d[i].sats < 10) rejectedSatsOnly++;
      }
    }

    return {
      ready: true,
      missingChannels: [],
      extractedHeaders: headers,
      detectedPlatform,
      sampleRateHz,
      totalLaps: lapNumbers.length,
      flyingLapsCount: sessionFlyingSet.size,
      wotSamplesCount: approxWotSamples,
      minWotSamplesRequired,
      wotSufficient: approxWotSamples >= Math.floor(minWotSamplesRequired * 0.75),
      weakGpsNoWot: approxWotSamples === 0 && rejectedSatsOnly > 0,
      maxWotRpm: p99Rpm > 0 ? Math.round(p99Rpm) : null,
      detectedGearSummary: null,
      hasFuelChannel,
      vehicleHeaderHint,
      outsideTempF,
      autoDetectedChassisId: autoVeh.chassisId,
      autoDetectedTireCompound: autoVeh.tireCompound,
      autoDetectReason: autoVeh.reason,
    };
  } catch {
    return {
      ready: false,
      missingChannels: ['Ground Speed', 'Engine Speed (RPM)', 'GPS Latitude', 'GPS Longitude'],
      extractedHeaders: [],
    };
  }
}

export function getPresetInspectionSummary(presetId: string): StagedTelemetryReadiness | null {
  const s = PUBLIC_SEED.preset_summaries[presetId];
  if (!s) return null;
  const minWot = computeMinWotSamples(s.sampleRateHz);
  return {
    ready: true,
    missingChannels: [],
    extractedHeaders: [],
    detectedPlatform: s.detectedPlatform,
    sampleRateHz: s.sampleRateHz,
    totalLaps: s.totalLaps,
    flyingLapsCount: s.flyingLapsCount,
    wotSamplesCount: s.wotSamplesCount,
    minWotSamplesRequired: minWot,
    wotSufficient: s.wotSamplesCount >= minWot,
    weakGpsNoWot: false,
    maxWotRpm: s.maxWotRpm,
    detectedGearSummary: s.detectedGearSummary,
    hasFuelChannel: s.hasFuelChannel,
    vehicleHeaderHint: s.vehicleHeaderHint,
    outsideTempF: null,
    autoDetectedChassisId: s.autoDetectedChassisId,
    autoDetectedTireCompound: s.autoDetectedTireCompound,
    autoDetectReason: `Auto-detected from sample session (${s.vehicleHeaderHint})`,
  };
}

export function createObfuscatedCustomEcuDemoFile(): File {
  const track = PUBLIC_SEED.demo_track;
  const rows: string[] = [
    '"Custom ECU Export","M150 Clubsport Package"',
    '"Track","Sonoma Raceway Full"',
    'Session_Clock_Sec,Lat_WGS84,Lon_WGS84,GNSS_Alt_Ft,Veh_Gnd_Vel_Imperial,Crankshaft_Spd,Pedal_Demand_Raw,DBW_Throttle_Blade,Hyd_Line_Press,Lat_G_Sensor,SV_Lock_Cnt',
  ];

  const dt = 0.1;
  let t = 0.0;
  const nSt = track.length;
  const trackLen = 3963.2;

  for (let lap = 1; lap <= 6; lap++) {
    let sPos = 0.0;
    let vMs = lap === 1 ? 26.0 : 40.0;
    while (sPos < trackLen) {
      const stIdx = Math.min(nSt - 1, Math.max(0, Math.floor((sPos / trackLen) * nSt)));
      const nextIdx = (stIdx + 1) % nSt;
      const st = track[stIdx];
      const stNext = track[nextIdx];
      const frac = (sPos / trackLen) * nSt - stIdx;

      const lat = st.lat_deg + frac * (stNext.lat_deg - st.lat_deg);
      const lon = st.lon_deg + frac * (stNext.lon_deg - st.lon_deg);
      const altM = st.altitude_m + frac * (stNext.altitude_m - st.altitude_m);
      const isWotStraight = st.is_wot_zone && lap >= 2 && lap <= 5;
      const latG = isWotStraight ? 0.04 * Math.sin(sPos * 0.02) : 0.82 * Math.sin(sPos * 0.015);
      const vKmh = vMs * 3.6;
      const ratio = vKmh < 126 ? 58.41 : vKmh > 168 ? 34.57 : 43.05;
      const rpm = Math.min(7620, Math.max(3600, vKmh * ratio));

      let tpsBlade = 38.0;
      let pedalRaw = 42.0;
      let brkPsi = 0.0;

      if (isWotStraight) {
        tpsBlade = 99.2;
        pedalRaw = 88.5;
        vMs = Math.min(50.8, vMs + (125.0 / Math.max(vMs, 10.0) - 9.81 * (st.grade_pct / 100.0) - 0.55) * dt);
      } else {
        const targetV = st.is_wot_zone ? 37.0 : 28.5 + 6.0 * Math.cos(sPos * 0.008);
        if (vMs > targetV + 1.2) {
          tpsBlade = 2.0;
          pedalRaw = 0.0;
          brkPsi = 420.0;
          vMs = Math.max(20.0, vMs - 6.8 * dt);
        } else {
          tpsBlade = 62.0;
          pedalRaw = 68.0;
          vMs = vMs + (targetV - vMs) * 0.25;
        }
      }

      rows.push(
        [
          t.toFixed(2),
          lat.toFixed(6),
          lon.toFixed(6),
          (altM / 0.3048).toFixed(1),
          ((vMs * 3.6) / 1.609344).toFixed(2),
          rpm.toFixed(0),
          pedalRaw.toFixed(1),
          tpsBlade.toFixed(1),
          brkPsi.toFixed(1),
          latG.toFixed(3),
          '14',
        ].join(',')
      );
      sPos += vMs * dt;
      t += dt;
    }
  }

  return new File([rows.join('\n')], 'Custom_M150_Obfuscated_Sonoma.csv', {
    type: 'text/csv',
  });
}
