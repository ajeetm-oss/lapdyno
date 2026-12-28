import { unzipSync } from 'fflate';
import { computeAllCorrectionFactors } from './exportDynoCsv';
import { generateRuntimeJson } from './firebaseRuntimeAi';
import {
  extractBinaryGeoAndTimestamp,
  isSupportedBinaryTelemetryBytes,
} from './nativeBinaryParsers';
import type {
  ChannelOverrideSpec,
  CircuitWeatherRecognition,
  FrontierProviderConfig,
  TrackMapStation,
} from './types';

export interface MotorsportCircuitSpec {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
  radiusKm: number;
  icao: string;
  stationName: string;
  elevationM: number;
  defaultConfig: string;
  configs?: { minM: number; maxM: number; label: string }[];
  typicalTempF: number;
  typicalHumidityPct: number;
  typicalWindMph?: number;
  typicalWindDirDeg?: number;
}

export const MOTORSPORT_CIRCUITS: MotorsportCircuitSpec[] = [
  {
    id: 'sonoma',
    name: 'Sonoma Raceway',
    region: 'Sonoma, CA',
    lat: 38.1615,
    lon: -122.4547,
    radiusKm: 4.5,
    icao: 'KDVO / KAPC',
    stationName: 'Gnoss Field / Napa County ASOS',
    elevationM: 14,
    defaultConfig: 'Full Course (2.52 mi / 4.05 km)',
    configs: [
      { minM: 3800, maxM: 4300, label: 'Full Course (2.52 mi / 3.96 km)' },
      { minM: 2900, maxM: 3799, label: 'NASCAR Chute (1.99 mi / 3.20 km)' },
    ],
    typicalTempF: 78,
    typicalHumidityPct: 36,
    typicalWindMph: 10,
    typicalWindDirDeg: 290,
  },
  {
    id: 'thunderhill',
    name: 'Thunderhill Raceway Park',
    region: 'Willows, CA',
    lat: 39.5385,
    lon: -122.3312,
    radiusKm: 5.0,
    icao: 'KWLW',
    stationName: 'Willows-Glenn County AWOS',
    elevationM: 76,
    defaultConfig: 'East 3-Mile (3.00 mi)',
    configs: [
      { minM: 6800, maxM: 9000, label: '5-Mile Combined (5.00 mi)' },
      { minM: 4200, maxM: 5400, label: 'East Bypass / Cyclone (3.00 mi)' },
      { minM: 2350, maxM: 3600, label: 'West Track (2.00 mi)' },
    ],
    typicalTempF: 76,
    typicalHumidityPct: 32,
    typicalWindMph: 7,
    typicalWindDirDeg: 330,
  },
  {
    id: 'laguna_seca',
    name: 'WeatherTech Raceway Laguna Seca',
    region: 'Monterey, CA',
    lat: 36.5844,
    lon: -121.7535,
    radiusKm: 4.0,
    icao: 'KMRY',
    stationName: 'Monterey Regional ASOS',
    elevationM: 250,
    defaultConfig: 'Grand Prix Course (2.238 mi)',
    typicalTempF: 64,
    typicalHumidityPct: 62,
    typicalWindMph: 9,
    typicalWindDirDeg: 295,
  },
  {
    id: 'buttonwillow',
    name: 'Buttonwillow Raceway Park',
    region: 'Buttonwillow, CA',
    lat: 35.4906,
    lon: -119.5453,
    radiusKm: 5.0,
    icao: 'KBFL',
    stationName: 'Bakersfield Meadows Field ASOS',
    elevationM: 82,
    defaultConfig: 'Config #13CW (2.68 mi)',
    configs: [
      { minM: 4000, maxM: 4700, label: 'Config #13CW (2.68 mi)' },
      { minM: 3500, maxM: 3999, label: 'The Circuit (2.56 mi)' },
    ],
    typicalTempF: 79,
    typicalHumidityPct: 28,
    typicalWindMph: 7,
    typicalWindDirDeg: 315,
  },
  {
    id: 'willow_springs',
    name: 'Willow Springs International Raceway',
    region: 'Rosamond, CA',
    lat: 34.8722,
    lon: -118.2641,
    radiusKm: 4.5,
    icao: 'KWJF',
    stationName: 'General Wm. J. Fox Airfield ASOS',
    elevationM: 755,
    defaultConfig: 'Big Willow (2.50 mi)',
    configs: [
      { minM: 3700, maxM: 4400, label: 'Big Willow (2.50 mi)' },
      { minM: 2200, maxM: 3100, label: 'Streets of Willow (1.60 mi)' },
    ],
    typicalTempF: 78,
    typicalHumidityPct: 22,
    typicalWindMph: 12,
    typicalWindDirDeg: 250,
  },
  {
    id: 'chuckwalla',
    name: 'Chuckwalla Valley Raceway',
    region: 'Desert Center, CA',
    lat: 33.7495,
    lon: -115.3256,
    radiusKm: 4.5,
    icao: 'KBLH',
    stationName: 'Blythe Airport ASOS',
    elevationM: 445,
    defaultConfig: 'Full Course (2.68 mi)',
    typicalTempF: 82,
    typicalHumidityPct: 20,
    typicalWindMph: 8,
    typicalWindDirDeg: 270,
  },
  {
    id: 'ridge_mp',
    name: 'Ridge Motorsports Park',
    region: 'Shelton, WA',
    lat: 47.2546,
    lon: -123.1904,
    radiusKm: 4.0,
    icao: 'KSHN',
    stationName: 'Sanderson Field AWOS',
    elevationM: 108,
    defaultConfig: 'Road Course (2.47 mi)',
    typicalTempF: 63,
    typicalHumidityPct: 58,
  },
  {
    id: 'portland_ir',
    name: 'Portland International Raceway',
    region: 'Portland, OR',
    lat: 45.5952,
    lon: -122.6946,
    radiusKm: 3.5,
    icao: 'KPDX',
    stationName: 'Portland Intl ASOS',
    elevationM: 9,
    defaultConfig: 'Chicane Course (1.967 mi)',
    typicalTempF: 66,
    typicalHumidityPct: 55,
  },
  {
    id: 'pacific_raceways',
    name: 'Pacific Raceways',
    region: 'Kent, WA',
    lat: 47.3228,
    lon: -122.1422,
    radiusKm: 4.0,
    icao: 'KRNT',
    stationName: 'Renton Municipal ASOS',
    elevationM: 95,
    defaultConfig: 'Road Course (2.25 mi)',
    typicalTempF: 64,
    typicalHumidityPct: 56,
  },
  {
    id: 'utah_mc',
    name: 'Utah Motorsports Campus',
    region: 'Grantsville, UT',
    lat: 40.5796,
    lon: -112.3806,
    radiusKm: 5.0,
    icao: 'KTVY',
    stationName: 'Bolinder Field-Tooele Valley AWOS',
    elevationM: 1320,
    defaultConfig: 'Outer Loop (4.486 mi)',
    configs: [
      { minM: 6500, maxM: 7600, label: 'Outer Loop (4.486 mi)' },
      { minM: 4500, maxM: 5400, label: 'Perimeter Course (3.048 mi)' },
      { minM: 3100, maxM: 3800, label: 'East / West Course (2.20 mi)' },
    ],
    typicalTempF: 73,
    typicalHumidityPct: 26,
  },
  {
    id: 'podium_club',
    name: 'Podium Club at Attesa',
    region: 'Casa Grande, AZ',
    lat: 32.8639,
    lon: -111.8358,
    radiusKm: 4.5,
    icao: 'KCGZ',
    stationName: 'Casa Grande Municipal AWOS',
    elevationM: 425,
    defaultConfig: 'Full Circuit (2.32 mi)',
    typicalTempF: 84,
    typicalHumidityPct: 21,
  },
  {
    id: 'inde_ranch',
    name: 'Inde Motorsports Ranch',
    region: 'Willcox, AZ',
    lat: 32.3372,
    lon: -109.9419,
    radiusKm: 4.5,
    icao: 'KALK',
    stationName: 'Sierra Vista / Cochise AWOS',
    elevationM: 1275,
    defaultConfig: 'Full Course (2.75 mi)',
    typicalTempF: 79,
    typicalHumidityPct: 24,
  },
  {
    id: 'high_plains',
    name: 'High Plains Raceway',
    region: 'Deer Trail, CO',
    lat: 39.7405,
    lon: -103.8903,
    radiusKm: 4.5,
    icao: 'KLIC',
    stationName: 'Limon Municipal ASOS',
    elevationM: 1512,
    defaultConfig: 'Full Course (2.55 mi)',
    typicalTempF: 72,
    typicalHumidityPct: 27,
  },
  {
    id: 'pueblo_mp',
    name: 'Pueblo Motorsports Park',
    region: 'Pueblo, CO',
    lat: 38.2856,
    lon: -104.7003,
    radiusKm: 4.0,
    icao: 'KPUB',
    stationName: 'Pueblo Memorial ASOS',
    elevationM: 1470,
    defaultConfig: 'Road Course (2.20 mi)',
    typicalTempF: 75,
    typicalHumidityPct: 25,
  },
  {
    id: 'cota',
    name: 'Circuit of the Americas (COTA)',
    region: 'Austin, TX',
    lat: 30.1328,
    lon: -97.6411,
    radiusKm: 5.0,
    icao: 'KAUS',
    stationName: 'Austin-Bergstrom Intl ASOS',
    elevationM: 162,
    defaultConfig: 'Grand Prix Circuit (3.426 mi)',
    typicalTempF: 81,
    typicalHumidityPct: 52,
  },
  {
    id: 'msr_cresson',
    name: 'Motorsport Ranch Cresson',
    region: 'Cresson, TX',
    lat: 32.5332,
    lon: -97.6493,
    radiusKm: 4.5,
    icao: 'KGDJ',
    stationName: 'Granbury Regional AWOS',
    elevationM: 255,
    defaultConfig: '3.1-Mile Combined / 1.7-Mile',
    typicalTempF: 80,
    typicalHumidityPct: 48,
  },
  {
    id: 'eagles_canyon',
    name: 'Eagles Canyon Raceway',
    region: 'Decatur, TX',
    lat: 33.4383,
    lon: -97.4328,
    radiusKm: 4.5,
    icao: 'KLUD',
    stationName: 'Decatur Municipal AWOS',
    elevationM: 295,
    defaultConfig: 'Full Course (2.70 mi)',
    typicalTempF: 79,
    typicalHumidityPct: 46,
  },
  {
    id: 'hallett',
    name: 'Hallett Motor Racing Circuit',
    region: 'Jennings, OK',
    lat: 36.2217,
    lon: -96.4589,
    radiusKm: 4.0,
    icao: 'KBVO',
    stationName: 'Bartlesville / Tulsa ASOS',
    elevationM: 252,
    defaultConfig: 'Road Course (1.80 mi)',
    typicalTempF: 77,
    typicalHumidityPct: 52,
  },
  {
    id: 'ozarks_ir',
    name: 'Ozarks International Raceway',
    region: 'Gravois Mills, MO',
    lat: 38.1872,
    lon: -92.8364,
    radiusKm: 5.0,
    icao: 'KAIZ',
    stationName: 'Lee C. Fine Memorial AWOS',
    elevationM: 265,
    defaultConfig: 'Outer Circuit (3.97 mi)',
    typicalTempF: 74,
    typicalHumidityPct: 55,
  },
  {
    id: 'road_america',
    name: 'Road America',
    region: 'Elkhart Lake, WI',
    lat: 43.7979,
    lon: -87.9897,
    radiusKm: 5.5,
    icao: 'KSBM',
    stationName: 'Sheboygan County Memorial ASOS',
    elevationM: 288,
    defaultConfig: 'Full Circuit (4.048 mi)',
    typicalTempF: 68,
    typicalHumidityPct: 58,
  },
  {
    id: 'autobahn_cc',
    name: 'Autobahn Country Club',
    region: 'Joliet, IL',
    lat: 41.4547,
    lon: -88.1281,
    radiusKm: 4.5,
    icao: 'KLOT',
    stationName: 'Lewis University AWOS',
    elevationM: 185,
    defaultConfig: 'Full / South Circuit',
    typicalTempF: 71,
    typicalHumidityPct: 56,
  },
  {
    id: 'gingerman',
    name: 'GingerMan Raceway',
    region: 'South Haven, MI',
    lat: 42.4086,
    lon: -86.1381,
    radiusKm: 4.0,
    icao: 'KLWA',
    stationName: 'South Haven Area Regional AWOS',
    elevationM: 204,
    defaultConfig: 'Full Course (2.14 mi)',
    typicalTempF: 69,
    typicalHumidityPct: 60,
  },
  {
    id: 'mid_ohio',
    name: 'Mid-Ohio Sports Car Course',
    region: 'Lexington, OH',
    lat: 40.6894,
    lon: -82.6365,
    radiusKm: 4.5,
    icao: 'KMFD',
    stationName: 'Mansfield Lahm Regional ASOS',
    elevationM: 380,
    defaultConfig: 'Club / Pro Course (2.258 mi)',
    typicalTempF: 71,
    typicalHumidityPct: 58,
  },
  {
    id: 'ims_indy',
    name: 'Indianapolis Motor Speedway',
    region: 'Speedway, IN',
    lat: 39.795,
    lon: -86.2347,
    radiusKm: 4.5,
    icao: 'KEYE',
    stationName: 'Eagle Creek Airpark ASOS',
    elevationM: 223,
    defaultConfig: 'Grand Prix Road Course (2.439 mi)',
    typicalTempF: 73,
    typicalHumidityPct: 56,
  },
  {
    id: 'ncm_mp',
    name: 'NCM Motorsports Park',
    region: 'Bowling Green, KY',
    lat: 37.0031,
    lon: -86.3686,
    radiusKm: 4.5,
    icao: 'KBWG',
    stationName: 'Bowling Green-Warren County ASOS',
    elevationM: 165,
    defaultConfig: 'Grand Full Course (3.15 mi)',
    typicalTempF: 76,
    typicalHumidityPct: 58,
  },
  {
    id: 'barber_mp',
    name: 'Barber Motorsports Park',
    region: 'Leeds, AL',
    lat: 33.5326,
    lon: -86.6196,
    radiusKm: 4.0,
    icao: 'KBHM',
    stationName: 'Birmingham-Shuttlesworth ASOS',
    elevationM: 196,
    defaultConfig: 'Road Course (2.38 mi)',
    typicalTempF: 78,
    typicalHumidityPct: 60,
  },
  {
    id: 'road_atlanta',
    name: 'Michelin Raceway Road Atlanta',
    region: 'Braselton, GA',
    lat: 34.1458,
    lon: -83.8172,
    radiusKm: 4.5,
    icao: 'KGVL',
    stationName: 'Lee Gilmer Memorial ASOS',
    elevationM: 325,
    defaultConfig: 'Grand Prix Course (2.54 mi)',
    typicalTempF: 76,
    typicalHumidityPct: 58,
  },
  {
    id: 'roebling_road',
    name: 'Roebling Road Raceway',
    region: 'Bloomingdale, GA',
    lat: 32.1678,
    lon: -81.3208,
    radiusKm: 4.0,
    icao: 'KSAV',
    stationName: 'Savannah/Hilton Head ASOS',
    elevationM: 18,
    defaultConfig: 'Road Course (2.02 mi)',
    typicalTempF: 80,
    typicalHumidityPct: 64,
  },
  {
    id: 'cmp_kershaw',
    name: 'Carolina Motorsports Park',
    region: 'Kershaw, SC',
    lat: 34.4878,
    lon: -80.5653,
    radiusKm: 4.0,
    icao: 'KCDN',
    stationName: 'Woodward Field AWOS',
    elevationM: 138,
    defaultConfig: 'Full Course (2.279 mi)',
    typicalTempF: 78,
    typicalHumidityPct: 58,
  },
  {
    id: 'vir',
    name: 'VIRginia International Raceway',
    region: 'Alton, VA',
    lat: 36.5673,
    lon: -79.2064,
    radiusKm: 5.5,
    icao: 'KDAN',
    stationName: 'Danville Regional ASOS',
    elevationM: 145,
    defaultConfig: 'Full Course (3.27 mi)',
    configs: [
      { minM: 6200, maxM: 7100, label: 'Grand Course (4.10 mi)' },
      { minM: 4800, maxM: 5800, label: 'Full Course (3.27 mi)' },
      { minM: 3300, maxM: 4100, label: 'North Course (2.25 mi)' },
    ],
    typicalTempF: 75,
    typicalHumidityPct: 58,
  },
  {
    id: 'summit_point',
    name: 'Summit Point Motorsports Park',
    region: 'Summit Point, WV',
    lat: 39.2439,
    lon: -77.9736,
    radiusKm: 4.5,
    icao: 'KMRB',
    stationName: 'Eastern WV Regional ASOS',
    elevationM: 182,
    defaultConfig: 'Summit Point Main (2.00 mi)',
    typicalTempF: 72,
    typicalHumidityPct: 57,
  },
  {
    id: 'pitt_race',
    name: 'Pittsburgh International Race Complex',
    region: 'Wampum, PA',
    lat: 40.8406,
    lon: -80.3458,
    radiusKm: 4.5,
    icao: 'KBVI',
    stationName: 'Beaver County AWOS',
    elevationM: 335,
    defaultConfig: 'Full Track (2.78 mi)',
    typicalTempF: 70,
    typicalHumidityPct: 58,
  },
  {
    id: 'watkins_glen',
    name: 'Watkins Glen International',
    region: 'Watkins Glen, NY',
    lat: 42.3369,
    lon: -76.9272,
    radiusKm: 5.0,
    icao: 'KELM',
    stationName: 'Elmira Corning Regional ASOS',
    elevationM: 465,
    defaultConfig: 'Grand Prix Boot (3.40 mi)',
    configs: [
      { minM: 5100, maxM: 5900, label: 'Grand Prix Boot (3.40 mi)' },
      { minM: 3700, maxM: 4300, label: 'Short / NASCAR Course (2.45 mi)' },
    ],
    typicalTempF: 68,
    typicalHumidityPct: 58,
  },
  {
    id: 'lime_rock',
    name: 'Lime Rock Park',
    region: 'Lakeville, CT',
    lat: 41.9281,
    lon: -73.3839,
    radiusKm: 4.0,
    icao: 'KPOU',
    stationName: 'Hudson Valley Regional ASOS',
    elevationM: 175,
    defaultConfig: 'Classic Course (1.53 mi)',
    typicalTempF: 69,
    typicalHumidityPct: 58,
  },
  {
    id: 'njmp',
    name: 'New Jersey Motorsports Park',
    region: 'Millville, NJ',
    lat: 39.3606,
    lon: -75.0706,
    radiusKm: 4.5,
    icao: 'KMIV',
    stationName: 'Millville Municipal ASOS',
    elevationM: 23,
    defaultConfig: 'Thunderbolt (2.25 mi)',
    configs: [
      { minM: 3350, maxM: 3950, label: 'Thunderbolt (2.25 mi)' },
      { minM: 2800, maxM: 3349, label: 'Lightning (1.90 mi)' },
    ],
    typicalTempF: 73,
    typicalHumidityPct: 59,
  },
  {
    id: 'sebring',
    name: 'Sebring International Raceway',
    region: 'Sebring, FL',
    lat: 27.4547,
    lon: -81.3483,
    radiusKm: 5.5,
    icao: 'KSEF',
    stationName: 'Sebring Regional AWOS',
    elevationM: 19,
    defaultConfig: 'Full Course (3.74 mi)',
    typicalTempF: 83,
    typicalHumidityPct: 64,
  },
  {
    id: 'daytona',
    name: 'Daytona International Speedway',
    region: 'Daytona Beach, FL',
    lat: 29.1856,
    lon: -81.0694,
    radiusKm: 5.0,
    icao: 'KDAB',
    stationName: 'Daytona Beach Intl ASOS',
    elevationM: 10,
    defaultConfig: 'Road Course (3.56 mi)',
    typicalTempF: 81,
    typicalHumidityPct: 66,
  },
  {
    id: 'homestead',
    name: 'Homestead-Miami Speedway',
    region: 'Homestead, FL',
    lat: 25.4519,
    lon: -80.4086,
    radiusKm: 4.5,
    icao: 'KHST',
    stationName: 'Homestead ARB ASOS',
    elevationM: 2,
    defaultConfig: 'Road Course (2.21 mi)',
    typicalTempF: 84,
    typicalHumidityPct: 68,
  },
];

const DEG2RAD = Math.PI / 180.0;

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG2RAD;
  const dLon = (lon2 - lon1) * DEG2RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 6371.0 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function recognizeCircuitByCoords(
  latDeg: number,
  lonDeg: number,
  trackLengthM?: number
): {
  spec: MotorsportCircuitSpec | null;
  distanceKm: number;
  resolvedConfig: string;
  formattedTrackName: string;
} {
  let nearest: MotorsportCircuitSpec | null = null;
  let bestDist = Infinity;

  const vboxPosWest =
    latDeg >= 24.0 && latDeg <= 52.0 && lonDeg >= 65.0 && lonDeg <= 125.5;
  const normLonDeg = vboxPosWest ? -lonDeg : lonDeg;

  for (const c of MOTORSPORT_CIRCUITS) {
    const d = haversineKm(latDeg, normLonDeg, c.lat, c.lon);
    if (d < bestDist) {
      bestDist = d;
      nearest = c;
    }
  }

  if (nearest && bestDist <= nearest.radiusKm) {
    let configLabel = nearest.defaultConfig;
    if (nearest.id === 'thunderhill') {
      if (trackLengthM && trackLengthM >= 6800) {
        configLabel = '5-Mile Combined (5.00 mi)';
      } else if (normLonDeg < -122.3372 && (!trackLengthM || trackLengthM <= 3750)) {
        configLabel = 'West Track (2.00 mi)';
      } else {
        configLabel = 'East Bypass / Cyclone (3.00 mi)';
      }
    } else if (trackLengthM && nearest.configs) {
      const matched = nearest.configs.find(
        (cfg) => trackLengthM >= cfg.minM && trackLengthM <= cfg.maxM
      );
      if (matched) configLabel = matched.label;
    }
    return {
      spec: nearest,
      distanceKm: bestDist,
      resolvedConfig: configLabel,
      formattedTrackName: `${nearest.name} (${configLabel})`,
    };
  }

  const lenSuffix = trackLengthM ? ` (${trackLengthM.toFixed(0)} m)` : '';
  return {
    spec: null,
    distanceKm: bestDist,
    resolvedConfig: trackLengthM ? `${(trackLengthM / 1609.344).toFixed(2)} mi GPS Loop` : 'GPS Surveyed Circuit',
    formattedTrackName: `GPS Surveyed Circuit${lenSuffix}`,
  };
}

function evalSaeJ1349(
  ambientTempF: number,
  baroInhg: number,
  humidityPct: number
): { saeCf: number; stdCf: number; dinCf: number; rhoAir: number } {
  return computeAllCorrectionFactors(ambientTempF, baroInhg, humidityPct);
}

const WEATHER_SUPPORTED_EXT_RE = /\.(csv|vbo|tsv|msl|txt|log|xrk|xrz|zrk|ld|ibt)$/i;

function trimUtf8SliceTail(bytes: Uint8Array): Uint8Array {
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

function decodeWeatherTelemetryBytes(bytes: Uint8Array, isTruncatedSlice = false): string {
  if (bytes.length === 0) return '';
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
    return new TextDecoder('utf-16le').decode(aligned).replace(/^\uFEFF/, '');
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
    return new TextDecoder('utf-16be').decode(aligned).replace(/^\uFEFF/, '');
  }
  const headLen = Math.min(bytes.length, 512);
  let evenNuls = 0;
  let oddNuls = 0;
  for (let i = 0; i < headLen; i++) {
    if (bytes[i] === 0) {
      if (i % 2 === 0) evenNuls++;
      else oddNuls++;
    }
  }
  if (headLen >= 16 && (evenNuls > 0 || oddNuls > 0)) {
    const half = Math.max(1, Math.floor(headLen / 2));
    if (oddNuls / half > 0.35 && evenNuls / half < 0.05) {
      const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
      return new TextDecoder('utf-16le').decode(aligned).replace(/^\uFEFF/, '');
    }
    if (evenNuls / half > 0.35 && oddNuls / half < 0.05) {
      const aligned = isTruncatedSlice && bytes.length % 2 !== 0 ? bytes.subarray(0, bytes.length - 1) : bytes;
      return new TextDecoder('utf-16be').decode(aligned).replace(/^\uFEFF/, '');
    }
  }
  const utf8Target = isTruncatedSlice ? trimUtf8SliceTail(bytes) : bytes;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(utf8Target).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('iso-8859-1').decode(bytes).replace(/^\uFEFF/, '');
  }
}

function splitDelimitedRow(line: string, delimiter = ','): string[] {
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

function medianNum(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
}

function detectDelimiterFast(lines: string[], filename = ''): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.tsv') || lower.endsWith('.msl')) {
    if (lines.slice(0, 40).some((ln) => (ln.match(/\t/g) || []).length >= 4)) return '\t';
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
  const medTabs = medianNum(probe.map((ln) => countUnquoted(ln, '\t')));
  const medSemis = medianNum(probe.map((ln) => countUnquoted(ln, ';')));
  const medCommas = medianNum(probe.map((ln) => countUnquoted(ln, ',')));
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

function parseLocaleNum(val: string, decimalComma = false): number {
  let s = (val || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return NaN;
  if (decimalComma || /^[+-]?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  return Number(s);
}

function isNumericCellFast(val: string, decimalComma: boolean): boolean {
  let s = (val || '').trim().replace(/^["']|["']$/g, '');
  if (!s) return false;
  if (decimalComma) s = s.replace(',', '.');
  if (Number.isFinite(Number(s))) return true;
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}[T\s]\d{1,2}:\d{2}/.test(s)) return true;
  if (/^\d{1,2}:\d{2}(:\d{2})?/.test(s)) return true;
  if (/^[NSEWnsew]?\s*[+-]?\d+\s*[°dD]/.test(s)) return true;
  return false;
}

function parseCoordFast(val: string, isVboMinutes = false, decimalComma = false): number {
  let s = (val || '').trim();
  if (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
    s = s.slice(1, -1).trim();
  }
  if (!s) return NaN;
  if (decimalComma && /^[NSEWnsew]?\s*[+-]?\d+,\d+\s*°?\s*[NSEWnsew]?$/.test(s)) {
    s = s.replace(',', '.');
  }
  if (isVboMinutes) {
    const n = parseLocaleNum(s, decimalComma);
    return Number.isFinite(n) ? n / 60.0 : NaN;
  }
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

interface ExtractedSessionGeo {
  latDeg: number;
  lonDeg: number;
  altM: number;
  utcTimestampIso: string | null;
  gpsClockHourUtc: number | null;
  gpsClockHhMm: string | null;
  medianCoolantF: number | null;
  venueHint: string | null;
  timestampPrecision?: 'exact_telemetry' | 'date_midday_est' | 'climatology_no_date';
}

const CIRCUIT_TIMEZONE_BY_ID: Record<string, string> = {
  sonoma: 'America/Los_Angeles',
  thunderhill: 'America/Los_Angeles',
  laguna_seca: 'America/Los_Angeles',
  buttonwillow: 'America/Los_Angeles',
  willow_springs: 'America/Los_Angeles',
  chuckwalla: 'America/Los_Angeles',
  ridge_mp: 'America/Los_Angeles',
  portland_ir: 'America/Los_Angeles',
  pacific_raceways: 'America/Los_Angeles',
  podium_club: 'America/Phoenix',
  inde_ranch: 'America/Phoenix',
  utah_mc: 'America/Denver',
  high_plains: 'America/Denver',
  pueblo_mp: 'America/Denver',
  cota: 'America/Chicago',
  msr_cresson: 'America/Chicago',
  eagles_canyon: 'America/Chicago',
  hallett: 'America/Chicago',
  ozarks_ir: 'America/Chicago',
  road_america: 'America/Chicago',
  autobahn_cc: 'America/Chicago',
  ncm_mp: 'America/Chicago',
  barber_mp: 'America/Chicago',
  ims_indy: 'America/Indiana/Indianapolis',
  gingerman: 'America/New_York',
  mid_ohio: 'America/New_York',
  road_atlanta: 'America/New_York',
  roebling_road: 'America/New_York',
  cmp_kershaw: 'America/New_York',
  vir: 'America/New_York',
  summit_point: 'America/New_York',
  pitt_race: 'America/New_York',
  watkins_glen: 'America/New_York',
  lime_rock: 'America/New_York',
  njmp: 'America/New_York',
  sebring: 'America/New_York',
  daytona: 'America/New_York',
  homestead: 'America/New_York',
};

const US_STATE_TIMEZONE: Record<string, string> = {
  CA: 'America/Los_Angeles',
  OR: 'America/Los_Angeles',
  WA: 'America/Los_Angeles',
  NV: 'America/Los_Angeles',
  AZ: 'America/Phoenix',
  UT: 'America/Denver',
  CO: 'America/Denver',
  NM: 'America/Denver',
  WY: 'America/Denver',
  MT: 'America/Denver',
  ID: 'America/Denver',
  TX: 'America/Chicago',
  OK: 'America/Chicago',
  KS: 'America/Chicago',
  NE: 'America/Chicago',
  SD: 'America/Chicago',
  ND: 'America/Chicago',
  MN: 'America/Chicago',
  IA: 'America/Chicago',
  MO: 'America/Chicago',
  AR: 'America/Chicago',
  LA: 'America/Chicago',
  WI: 'America/Chicago',
  IL: 'America/Chicago',
  MS: 'America/Chicago',
  AL: 'America/Chicago',
  TN: 'America/Chicago',
  KY: 'America/New_York',
  IN: 'America/Indiana/Indianapolis',
  MI: 'America/New_York',
  OH: 'America/New_York',
  GA: 'America/New_York',
  FL: 'America/New_York',
  SC: 'America/New_York',
  NC: 'America/New_York',
  VA: 'America/New_York',
  WV: 'America/New_York',
  MD: 'America/New_York',
  DE: 'America/New_York',
  PA: 'America/New_York',
  NJ: 'America/New_York',
  NY: 'America/New_York',
  CT: 'America/New_York',
  RI: 'America/New_York',
  MA: 'America/New_York',
  VT: 'America/New_York',
  NH: 'America/New_York',
  ME: 'America/New_York',
};

export function resolveCircuitTimeZone(
  circuitId: string | null | undefined,
  regionLabel: string | null | undefined,
  latDeg: number,
  lonDeg: number
): string {
  if (circuitId && CIRCUIT_TIMEZONE_BY_ID[circuitId]) {
    return CIRCUIT_TIMEZONE_BY_ID[circuitId];
  }
  if (regionLabel) {
    const stMatch = regionLabel.match(/,\s*([A-Z]{2})\b/);
    if (stMatch && US_STATE_TIMEZONE[stMatch[1]]) {
      return US_STATE_TIMEZONE[stMatch[1]];
    }
  }
  if (latDeg >= 24.0 && latDeg <= 55.0 && lonDeg >= -130.0 && lonDeg <= -60.0) {
    if (latDeg >= 31.3 && latDeg <= 37.0 && lonDeg >= -114.8 && lonDeg <= -109.04) {
      return 'America/Phoenix';
    }
    if (lonDeg <= -114.5) return 'America/Los_Angeles';
    if (lonDeg <= -102.0) return 'America/Denver';
    if (lonDeg <= -86.0) return 'America/Chicago';
    return 'America/New_York';
  }
  const offsetHours = Math.max(-12, Math.min(14, Math.round(lonDeg / 15)));
  if (offsetHours === 0) return 'UTC';
  // POSIX Etc/GMT sign convention is inverted (Etc/GMT+8 = UTC-8)
  return `Etc/GMT${offsetHours > 0 ? '-' : '+'}${Math.abs(offsetHours)}`;
}

function getLocalYmdInTimeZone(ms: number, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(ms));
    const map: Record<string, string> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }
    if (map.year && map.month && map.day) {
      return `${map.year}-${map.month}-${map.day}`;
    }
  } catch {
    // Fallback to UTC slice
  }
  return new Date(ms).toISOString().slice(0, 10);
}

function localWallClockToUtcIso(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string
): string | null {
  const guessUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  if (!Number.isFinite(guessUtcMs)) return null;
  try {
    const getOffsetMs = (ms: number): number => {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date(ms));
      const map: Record<string, number> = {};
      for (const p of parts) {
        if (p.type !== 'literal') map[p.type] = Number(p.value);
      }
      const asUtc = Date.UTC(
        map.year,
        (map.month || 1) - 1,
        map.day || 1,
        (map.hour === 24 ? 0 : map.hour) || 0,
        map.minute || 0,
        map.second || 0
      );
      return asUtc - ms;
    };
    const off1 = getOffsetMs(guessUtcMs);
    const refinedMs = guessUtcMs - off1;
    const off2 = getOffsetMs(refinedMs);
    return new Date(guessUtcMs - off2).toISOString().replace(/\.\d{3}Z$/, 'Z');
  } catch {
    return new Date(guessUtcMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
}

function alignLocalDateWithUtcClock(
  localYmd: string,
  utcHour: number,
  utcMinute: number,
  utcSecond: number,
  timeZone: string
): string | null {
  const m = localYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const baseMs = Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    utcHour,
    utcMinute,
    utcSecond
  );
  if (!Number.isFinite(baseMs)) return null;
  for (const dayShift of [0, 1, -1]) {
    const candMs = baseMs + dayShift * 86_400_000;
    if (getLocalYmdInTimeZone(candMs, timeZone) === localYmd) {
      return new Date(candMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
    }
  }
  return new Date(baseMs).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function formatTelemetryWeatherTimestamps(
  utcIso: string,
  timeZone: string,
  isMiddayEst = false
): {
  localLabel: string;
  utcLabel: string;
  combinedLabel: string;
} {
  const ms = Date.parse(utcIso);
  if (!Number.isFinite(ms)) {
    return {
      localLabel: utcIso,
      utcLabel: utcIso,
      combinedLabel: utcIso,
    };
  }
  const dt = new Date(ms);
  const utcYmd = dt.toISOString().slice(0, 10);
  const utcHm = dt.toISOString().slice(11, 16);
  const utcLabel = `${utcYmd} ${utcHm} UTC`;

  try {
    const dateFmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const timeFmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: 'short',
    });
    const localDatePart = dateFmt.format(dt);
    const localTimePart = timeFmt.format(dt);
    const localYmd = getLocalYmdInTimeZone(ms, timeZone);
    const localLabel = `${localDatePart} • ${localTimePart}`;

    let utcShort = `${utcHm} UTC`;
    if (localYmd !== utcYmd) {
      const utcShortDate = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
      }).format(dt);
      utcShort = `${utcShortDate} ${utcHm} UTC`;
    }
    const estSuffix = isMiddayEst ? ' • Midday Est.' : '';
    return {
      localLabel: `${localLabel}${estSuffix}`,
      utcLabel,
      combinedLabel: `${localLabel} (${utcShort})${estSuffix}`,
    };
  } catch {
    const estSuffix = isMiddayEst ? ' (Midday Est.)' : '';
    return {
      localLabel: `${utcLabel}${estSuffix}`,
      utcLabel,
      combinedLabel: `${utcLabel}${estSuffix}`,
    };
  }
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

function parseFlexibleDateString(raw: string, preferDayFirst = false): string | null {
  const s = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!s) return null;

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const ymd = s.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  }

  // 1b. Compact YYYYMMDD (e.g. "File created on 20240526-155524" or "20240309")
  const ymdCompact = s.match(/\b(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:[-_T\s]\d{4,6})?\b/);
  if (ymdCompact) {
    return `${ymdCompact[1]}-${ymdCompact[2]}-${ymdCompact[3]}`;
  }

  // 2. Named month e.g. "Sunday, November 8, 2026" or "Nov 8, 2026"
  const mdyText = s.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/);
  if (mdyText) {
    const mm = MONTH_NAME_MAP[mdyText[1].toLowerCase()];
    const dd = Number(mdyText[2]);
    if (mm && dd >= 1 && dd <= 31) {
      return `${mdyText[3]}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  // 3. Day-Month-Year e.g. "08-Nov-2026" or "8 November 2026"
  const dmyText = s.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})\.?[-\s,]+(20\d{2})\b/);
  if (dmyText) {
    const dd = Number(dmyText[1]);
    const mm = MONTH_NAME_MAP[dmyText[2].toLowerCase()];
    if (mm && dd >= 1 && dd <= 31) {
      return `${dmyText[3]}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  // 4. Numeric slash/dash e.g. "11/08/2026" or "11/8/26"
  const slash = s.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2}|2\d)\b/);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const yyyy = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
    const mm = preferDayFirst || a > 12 ? b : a;
    const dd = preferDayFirst || a > 12 ? a : b;
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  return null;
}

function parseFlexibleWallTimeString(
  raw: string
): { hh: number; mm: number; ss: number; explicitUtc: boolean } | null {
  const s = raw.trim().replace(/^["']|["']$/g, '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(AM|PM|UTC|Z)?$/i);
  if (!m) return null;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const ss = m[3] ? Number(m[3]) : 0;
  const tag = (m[4] || '').toUpperCase();
  if (mm < 0 || mm > 59 || ss < 0 || ss > 59) return null;
  if (tag === 'AM' || tag === 'PM') {
    if (hh < 1 || hh > 12) return null;
    if (tag === 'AM' && hh === 12) hh = 0;
    else if (tag === 'PM' && hh !== 12) hh += 12;
  } else if (hh < 0 || hh > 23) {
    return null;
  }
  return { hh, mm, ss, explicitUtc: tag === 'UTC' || tag === 'Z' };
}

function parseFilenameDateHint(rawName: string): string | null {
  // Strip Google Drive folder-zip export suffixes e.g. "-20261107T014756Z-1-001"
  const cleaned = rawName.replace(/-\d{8}T\d{6}Z-\d+-\d+/gi, '');

  // 1. Explicit YYYY-MM-DD or YYYY_MM_DD in filename
  const ymd = cleaned.match(/(?:^|[^\d])(20\d{2})[-_](0[1-9]|1[0-2])[-_](0[1-9]|[12]\d|3[01])(?:[^\d]|$)/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
  }

  // 1b. Compact YYYYMMDD or YYYYMMDD-HHMMSS in filename (e.g. "Log-20240309-221409 Laguna Seca.vbo")
  const ymdCompact = cleaned.match(
    /(?:^|[^\d])(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:[-_T](\d{2})(\d{2})(\d{2})?)?(?:[^\d]|$)/
  );
  if (ymdCompact) {
    return `${ymdCompact[1]}-${ymdCompact[2]}-${ymdCompact[3]}`;
  }

  // 2. Explicit US M_D_YYYY or M_D_YY in filename (e.g. "Spec E46_Sonoma Race_11_8_26_Val.csv")
  const mdy = cleaned.match(
    /(?:^|[^\d])(0?[1-9]|1[0-2])[-_](0?[1-9]|[12]\d|3[01])[-_](20\d{2}|2[0-9])(?:[^\d]|$)/
  );
  if (mdy) {
    const yyyy = mdy[3].length === 2 ? `20${mdy[3]}` : mdy[3];
    return `${yyyy}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`;
  }

  // 3. Explicit named month + day + 4-digit year in filename (e.g. "Sonoma_Sep_13_2026.csv" or "13_Sep_2026.csv")
  // Never fabricate a synthetic day when only month + year are present (e.g. "aj_nov_sample_2026.csv").
  const namedMdy = cleaned.match(
    /(?:^|[^a-zA-Z0-9])([A-Za-z]{3,9})[-_\s](0?[1-9]|[12]\d|3[01])[-_\s,]+(20\d{2})(?:[^0-9]|$)/
  );
  if (namedMdy) {
    const mm = MONTH_NAME_MAP[namedMdy[1].toLowerCase()];
    const dd = Number(namedMdy[2]);
    if (mm && dd >= 1 && dd <= 31) {
      return `${namedMdy[3]}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  const namedDmy = cleaned.match(
    /(?:^|[^0-9])(0?[1-9]|[12]\d|3[01])[-_\s]([A-Za-z]{3,9})[-_\s,]+(20\d{2})(?:[^0-9]|$)/
  );
  if (namedDmy) {
    const dd = Number(namedDmy[1]);
    const mm = MONTH_NAME_MAP[namedDmy[2].toLowerCase()];
    if (mm && dd >= 1 && dd <= 31) {
      return `${namedDmy[3]}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  return null;
}

function extractGeoAndTimestampFromText(
  text: string,
  filename: string,
  _fileLastModifiedMs?: number,
  channelOverrides?: Record<string, ChannelOverrideSpec>,
  outerFilename?: string
): ExtractedSessionGeo | null {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const lowerName = filename.toLowerCase();

  let isoDatePart: string | null = null; // YYYY-MM-DD
  let dateIsExplicitUtc = false;
  let isoTimeParts: { hh: number; mm: number; ss: number } | null = null;
  let headerWallTime: { hh: number; mm: number; ss: number; explicitUtc: boolean } | null = null;
  let isoHasDotNetExportTicks = false;
  let dateCameFromFileCreatedHeader = false;
  let venueHint: string | null = null;
  let prevNonEmptyLower = '';

  // Scan top 45 lines for authentic session Date/Time metadata or Venue hints
  // Note: Racelogic Circuit Tools CSV exports place a PC batch-export timestamp immediately after "[Information]"
  // (e.g. "[Information]\n2026-11-07T01:44:45.5295306Z") which reflects PC export time, NOT the track session date.
  for (let i = 0; i < Math.min(lines.length, 45); i++) {
    const l = lines[i].trim();
    if (!l) continue;
    const isRacelogicExportInfoLine = prevNonEmptyLower === '[information]';

    if (!isRacelogicExportInfoLine) {
      // Match ISO8601 e.g. 2026-05-18T21:38:55Z
      const isoMatch = l.match(
        /\b(20\d{2}-\d{2}-\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?(Z)?\b/
      );
      if (isoMatch && !isoDatePart) {
        isoDatePart = isoMatch[1];
        isoTimeParts = {
          hh: Number(isoMatch[2]),
          mm: Number(isoMatch[3]),
          ss: isoMatch[4] ? Number(isoMatch[4]) : 0,
        };
        dateIsExplicitUtc = Boolean(isoMatch[6]);
        isoHasDotNetExportTicks = Boolean(isoMatch[5] && isoMatch[5].length >= 7);
      }

      // Match VBOX header "File created on DD/MM/YYYY @ HH:MM" or standalone YYYY-MM-DD / MM/DD/YYYY
      if (!isoDatePart) {
        const isFileCreatedLine = l.toLowerCase().includes('file created');
        const isVboCreated = lowerName.endsWith('.vbo') || isFileCreatedLine;
        const parsedHeaderDate = parseFlexibleDateString(l, isVboCreated);
        if (parsedHeaderDate) {
          isoDatePart = parsedHeaderDate;
          dateCameFromFileCreatedHeader = isFileCreatedLine;
          const atTime = l.match(/@\s*(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM|UTC|Z)?)/i);
          if (atTime && !headerWallTime) {
            headerWallTime = parseFlexibleWallTimeString(atTime[1]);
          }
        }
      }
    }

    const metaDelim = l.includes('\t') ? '\t' : l.includes(';') && !l.includes(',') ? ';' : ',';
    const cols = splitDelimitedRow(l.replace(/^[#/;]+\s*/, ''), metaDelim);
    if (cols.length >= 2) {
      const k = cols[0].replace(/^["']|["']$/g, '').trim().toLowerCase();
      const restJoined = cols
        .slice(1)
        .map((c) => c.replace(/^["']|["']$/g, '').trim())
        .filter(Boolean)
        .join(', ');
      const vFirst = cols[1].replace(/^["']|["']$/g, '').trim();
      if ((k === 'venue' || k === 'track' || k === 'session') && vFirst.length > 2) {
        venueHint = vFirst;
      } else if (
        !isRacelogicExportInfoLine &&
        (k === 'date' || k === 'log date' || k === 'session date')
      ) {
        const isMoTeC = lines.slice(0, 5).some((x) => x.toLowerCase().includes('motec'));
        const dParsed =
          parseFlexibleDateString(restJoined, isMoTeC) ?? parseFlexibleDateString(vFirst, isMoTeC);
        if (dParsed) {
          isoDatePart = dParsed;
          dateIsExplicitUtc = false;
        }
      } else if (
        !isRacelogicExportInfoLine &&
        (k === 'time' || k === 'log time' || k === 'session time' || k === 'start time')
      ) {
        const tParsed = parseFlexibleWallTimeString(vFirst);
        if (tParsed) {
          headerWallTime = tParsed;
        }
      }
    }
    prevNonEmptyLower = l.toLowerCase();
  }

  let headers: string[] = [];
  let units: string[] = [];
  let dataStartIdx = 0;
  let isSpaceVbo = false;
  let isVboxLog = false;
  let delimiter = ',';
  let decimalComma = false;

  if (lowerName.endsWith('.vbo') || lines.slice(0, 80).some((l) => l.trim().toLowerCase() === '[column names]')) {
    isSpaceVbo = true;
    isVboxLog = true;
    let sec = '';
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].trim();
      if (!s) continue;
      if (s.startsWith('[') && s.endsWith(']')) {
        sec = s.toLowerCase();
        if (sec === '[data]') {
          dataStartIdx = i + 1;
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
    isVboxLog = true;
    for (let i = 0; i < Math.min(lines.length, 80); i++) {
      const t = lines[i].trim().toLowerCase();
      if (t === '[unit]' || t === '[units]' || t === '[channel units]') {
        delimiter = detectDelimiterFast(lines.slice(i + 1, i + 25), filename);
        units = splitDelimitedRow(lines[i + 1] || '', delimiter);
      } else if (t === '[column name]' || t === '[column names]') {
        delimiter = detectDelimiterFast(lines.slice(i + 1, i + 25), filename);
        decimalComma = delimiter === ';';
        headers = splitDelimitedRow((lines[i + 1] || '').trim().replace(new RegExp(`${delimiter}+$`), ''), delimiter);
        dataStartIdx = i + 2;
        break;
      }
    }
  } else {
    delimiter = detectDelimiterFast(lines, filename);
    decimalComma = delimiter === ';';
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
      const cols = splitDelimitedRow(lines[i], delimiter).map((c) => c.replace(/^["']|["']$/g, '').trim());
      parsedTop.push({ lineIdx: i, cols });
    }
    for (let pos = 0; pos < parsedTop.length; pos++) {
      const { lineIdx, cols } = parsedTop[pos];
      const nonEmpty = cols.filter((c) => c !== '');
      if (nonEmpty.length >= 4 && cols.length >= 5) {
        const numHead = nonEmpty.slice(0, 6).filter((c) => isNumericCellFast(c, decimalComma)).length;
        if (numHead >= nonEmpty.slice(0, 6).length * 0.5) continue;
        if (pos + 1 < parsedTop.length) {
          const n1 = parsedTop[pos + 1];
          const n1Ne = n1.cols.filter((x) => x !== '');
          const n1Nums = n1Ne.slice(0, 6).filter((x) => isNumericCellFast(x, decimalComma)).length;
          if (n1Ne.length >= 4 && n1Nums >= 2) {
            headers = cols;
            dataStartIdx = lineIdx + 1;
            break;
          }
          if (pos + 2 < parsedTop.length && n1Ne.length >= 3 && n1Nums === 0) {
            const n2 = parsedTop[pos + 2];
            const n2Ne = n2.cols.filter((x) => x !== '');
            const n2Nums = n2Ne.slice(0, 6).filter((x) => isNumericCellFast(x, decimalComma)).length;
            if (n2Ne.length >= 4 && n2Nums >= 2) {
              headers = cols;
              units = n1.cols;
              dataStartIdx = n1.lineIdx + 1;
              break;
            }
            if (pos + 3 < parsedTop.length && n2Ne.length >= 3 && n2Nums === 0) {
              const n3 = parsedTop[pos + 3];
              const n3Nums = n3.cols.filter((x) => x !== '').slice(0, 6).filter((x) => isNumericCellFast(x, decimalComma)).length;
              if (n3Nums >= 2) {
                headers = cols;
                units = n1.cols;
                dataStartIdx = n2.lineIdx + 1;
                break;
              }
            }
          }
        }
      }
    }
  }

  if (headers.length === 0) return null;
  const hJoin = headers.join(' ').toLowerCase();
  if (hJoin.includes('braketrigger') || hJoin.includes('avi sync time') || hJoin.includes('dual antenna status')) {
    isVboxLog = true;
  }

  const stripUnits = (s: string) =>
    s
      .replace(/^\uFEFF/, '')
      .trim()
      .replace(/^["']|["']$/g, '')
      .toLowerCase()
      .replace(/\s*\*[a-z0-9_-]+\s*$/i, '')
      .replace(/(?:\s*(?:\((?:[^()]*|\([^()]*\))*\)|\[[^\][]*\])\s*)+$/, '')
      .trim();

  const normHeaders = headers.map(stripUnits);
  const slugHeaders = normHeaders.map((nh) => nh.replace(/[\s_-]+/g, '_').replace(/^_+|_+$/g, ''));

  const findCol = (canon: string, aliases: string[]): number => {
    const ov = channelOverrides?.[canon]?.column;
    if (ov) {
      const target = stripUnits(ov);
      const idx = normHeaders.findIndex((h, k) => h === target || headers[k].trim().toLowerCase() === target);
      if (idx >= 0) return idx;
    }
    for (const a of aliases) {
      const idx = normHeaders.indexOf(a);
      if (idx >= 0) return idx;
      const aSlug = a.replace(/[\s_-]+/g, '_').replace(/^_+|_+$/g, '');
      const sIdx = slugHeaders.indexOf(aSlug);
      if (sIdx >= 0) return sIdx;
    }
    return -1;
  };

  const idxLat = findCol('lat_deg', [
    'latitude', 'gps_lat', 'lat', 'gps latitude', 'pos_lat', 'lat_wgs84', 'latitude_wgs84',
    'poslat', 'gps_latitude', 'position_lat', 'gnss_lat', 'latitude_deg', 'gps_lat_deg',
  ]);
  const idxLon = findCol('lon_deg', [
    'longitude', 'gps_lon', 'gps_long', 'long', 'lon', 'gps longitude', 'pos_lon', 'lon_wgs84',
    'longitude_wgs84', 'poslong', 'gps_longitude', 'lng', 'gps_lng', 'position_lon', 'gnss_lon', 'longitude_deg', 'gps_lon_deg',
  ]);
  const idxAlt = findCol('alt_m', [
    'height', 'gps_altitude', 'altitude', 'alt', 'gps height', 'elevation', 'gnss_alt_ft',
    'gps_alt', 'gnss_alt', 'alt_ft', 'alt_m', 'altitude_ft', 'altitude_m', 'elev',
  ]);
  const idxTime = findCol('time_s', [
    'utc time', 'utc_time', 'utc_timestamp', 'timestamp', 'datetime', 'date_time', 'iso_time',
    'time', 'elapsed_time', 'elapsed time', 'session_time', 'gps_time',
  ]);
  const idxWaterF = findCol('water_temp_f', ['water_temp', 'coolant_temperature', 'coolant temp', 'ect']);

  if (idxLat < 0 || idxLon < 0) return null;

  const uAlt = idxAlt >= 0 ? (units[idxAlt] || headers[idxAlt] || '').toLowerCase() : '';
  const uWater = idxWaterF >= 0 ? (units[idxWaterF] || headers[idxWaterF] || '').toLowerCase() : '';
  const lats: number[] = [];
  const lons: number[] = [];
  const alts: number[] = [];
  const coolantFs: number[] = [];
  let gpsClockHourUtc: number | null = null;
  let gpsClockHhMm: string | null = null;
  let extractGeoClockStash: {
    gpsClockParts: { hh: number; mm: number; ss: number };
    rowIsoExplicitUtc: boolean;
  } | null = null;

  const latProbe = lines
    .slice(dataStartIdx, Math.min(lines.length, dataStartIdx + 30))
    .map((ln) => {
      const s = ln?.trim() || '';
      if (!s || s.startsWith('#') || s.startsWith('//')) return NaN;
      const c = isSpaceVbo ? s.split(/\s+/) : splitDelimitedRow(s, delimiter);
      return parseCoordFast(c[idxLat] || '', false, decimalComma);
    })
    .filter(Number.isFinite);
  const vboArcMin = isSpaceVbo && latProbe.length > 0 && medianNum(latProbe.map(Math.abs)) > 90.0;

  const maxScan = Math.min(lines.length, dataStartIdx + 450);
  for (let i = dataStartIdx; i < maxScan; i += 2) {
    const rawLine = lines[i]?.trim();
    if (
      !rawLine ||
      rawLine.startsWith('#') ||
      rawLine.startsWith('//') ||
      rawLine.startsWith('MARK ') ||
      (delimiter !== ';' && rawLine.startsWith(';'))
    ) {
      continue;
    }
    const cols = isSpaceVbo ? rawLine.split(/\s+/) : splitDelimitedRow(rawLine, delimiter);
    if (cols.length <= Math.max(idxLat, idxLon)) continue;

    const lat = parseCoordFast(cols[idxLat] || '', vboArcMin, decimalComma);
    let lon = parseCoordFast(cols[idxLon] || '', vboArcMin, decimalComma);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) < 0.01) continue;
    if (isVboxLog && lat >= 24.0 && lat <= 52.0 && lon >= 65.0 && lon <= 125.5) lon = -lon;

    lats.push(lat);
    lons.push(lon);

    if (idxAlt >= 0) {
      let a = parseLocaleNum(cols[idxAlt] || '', decimalComma);
      if (Number.isFinite(a)) {
        if (uAlt.includes('ft') || uAlt.includes('feet')) a *= 0.3048;
        alts.push(a);
      }
    }

    if (idxWaterF >= 0) {
      const w = parseLocaleNum(cols[idxWaterF] || '', decimalComma);
      if (Number.isFinite(w) && w > 40 && w < 280) {
        const wf = uWater.includes('c') || (!uWater.includes('f') && w < 135) ? (w * 9) / 5 + 32 : w;
        coolantFs.push(wf);
      }
    }

    let gpsClockParts: { hh: number; mm: number; ss: number } | null = null;
    let rowIsoExplicitUtc = false;
    if (gpsClockHourUtc === null && idxTime >= 0) {
      const rawT = (cols[idxTime] || '').trim().replace(/^["']|["']$/g, '');
      const colonMatch = rawT.match(/^(\d{1,2}):(\d{2}):(\d{2})/);
      if (colonMatch) {
        const hh = Number(colonMatch[1]);
        const mm = Number(colonMatch[2]);
        const ss = Number(colonMatch[3]);
        if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59) {
          gpsClockHourUtc = hh + mm / 60.0 + ss / 3600.0;
          gpsClockHhMm = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
          gpsClockParts = { hh, mm, ss };
        }
      } else if (/^\d{6}([.,]\d+)?$/.test(rawT)) {
        const numT = parseLocaleNum(rawT, decimalComma);
        const hh = Math.floor(numT / 10000);
        const mm = Math.floor((numT % 10000) / 100);
        const ss = Math.floor(numT % 100);
        if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59) {
          gpsClockHourUtc = hh + mm / 60.0 + ss / 3600.0;
          gpsClockHhMm = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
          gpsClockParts = { hh, mm, ss };
        }
      } else {
        // Row-level ISO timestamp e.g. RaceBox / TrackAddict 2026-05-18T21:57:50.100Z or 2026/05/18 21:57:50
        const rowIso = rawT.match(
          /^(20\d{2})[-/](\d{1,2})[-/](\d{1,2})[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z)?/i
        );
        if (rowIso) {
          if (!isoDatePart) {
            isoDatePart = `${rowIso[1]}-${rowIso[2].padStart(2, '0')}-${rowIso[3].padStart(2, '0')}`;
          }
          const hh = Number(rowIso[4]);
          const mm = Number(rowIso[5]);
          const ss = rowIso[6] ? Number(rowIso[6]) : 0;
          gpsClockHourUtc = hh + mm / 60.0 + ss / 3600.0;
          gpsClockHhMm = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
          gpsClockParts = { hh, mm, ss };
          rowIsoExplicitUtc = Boolean(rowIso[7]);
        }
      }
    }
    if (gpsClockParts && ! (extractGeoClockStash)) {
      extractGeoClockStash = { gpsClockParts, rowIsoExplicitUtc };
    }
  }

  if (lats.length === 0) return null;

  const medLat = medianNum(lats);
  const medLon = medianNum(lons);
  const prelimCircuit = recognizeCircuitByCoords(medLat, medLon);
  const circuitTz = resolveCircuitTimeZone(
    prelimCircuit.spec?.id,
    prelimCircuit.spec?.region,
    medLat,
    medLon
  );

  // Reject .NET export timestamps whose UTC hour disagrees with the GPS satellite clock
  if (isoDatePart && isoHasDotNetExportTicks && gpsClockHourUtc !== null && isoTimeParts !== null) {
    const isoFracHour = isoTimeParts.hh + isoTimeParts.mm / 60.0;
    const hourDiff = Math.min(
      Math.abs(gpsClockHourUtc - isoFracHour),
      24 - Math.abs(gpsClockHourUtc - isoFracHour)
    );
    if (hourDiff > 1.25) {
      isoDatePart = null;
      isoTimeParts = null;
      dateIsExplicitUtc = false;
    }
  }

  const fnDateHint =
    parseFilenameDateHint(outerFilename || filename) ?? parseFilenameDateHint(filename);
  if (!isoDatePart || (dateCameFromFileCreatedHeader && fnDateHint && fnDateHint !== isoDatePart)) {
    if (fnDateHint) {
      isoDatePart = fnDateHint;
      dateIsExplicitUtc = false;
    }
  }

  const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
  let utcTimestampIso: string | null = null;
  let timestampPrecision: ExtractedSessionGeo['timestampPrecision'] = 'climatology_no_date';

  if (isoDatePart) {
    if (extractGeoClockStash) {
      const { hh, mm, ss } = extractGeoClockStash.gpsClockParts;
      if (dateIsExplicitUtc || extractGeoClockStash.rowIsoExplicitUtc) {
        utcTimestampIso = `${isoDatePart}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}Z`;
      } else {
        utcTimestampIso = alignLocalDateWithUtcClock(isoDatePart, hh, mm, ss, circuitTz);
      }
      timestampPrecision = 'exact_telemetry';
    } else if (isoTimeParts) {
      const { hh, mm, ss } = isoTimeParts;
      if (dateIsExplicitUtc) {
        utcTimestampIso = `${isoDatePart}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}Z`;
      } else {
        const [y, m, d] = isoDatePart.split('-').map(Number);
        utcTimestampIso = localWallClockToUtcIso(y, m, d, hh, mm, ss, circuitTz);
      }
      timestampPrecision = 'exact_telemetry';
    } else if (headerWallTime) {
      const { hh, mm, ss, explicitUtc } = headerWallTime;
      if (explicitUtc) {
        utcTimestampIso = `${isoDatePart}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}Z`;
      } else {
        const [y, m, d] = isoDatePart.split('-').map(Number);
        utcTimestampIso = localWallClockToUtcIso(y, m, d, hh, mm, ss, circuitTz);
      }
      timestampPrecision = 'exact_telemetry';
    } else {
      const [y, m, d] = isoDatePart.split('-').map(Number);
      utcTimestampIso = localWallClockToUtcIso(y, m, d, 13, 30, 0, circuitTz);
      timestampPrecision = 'date_midday_est';
    }
  }

  if (utcTimestampIso && gpsClockHourUtc === null) {
    const h = Number(utcTimestampIso.slice(11, 13));
    const m = Number(utcTimestampIso.slice(14, 16));
    if (Number.isFinite(h) && Number.isFinite(m)) {
      gpsClockHourUtc = h + m / 60.0;
      gpsClockHhMm = `${pad2(h)}:${pad2(m)}`;
    }
  }

  return {
    latDeg: medLat,
    lonDeg: medLon,
    altM: alts.length > 0 ? medianNum(alts) : 0,
    utcTimestampIso,
    gpsClockHourUtc,
    gpsClockHhMm,
    medianCoolantF: coolantFs.length >= 5 ? medianNum(coolantFs) : null,
    venueHint,
    timestampPrecision,
  };
}

const COMPASS_16 = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

export function degreesToCompassCardinal(deg: number | null | undefined): string | null {
  if (deg == null || !Number.isFinite(deg)) return null;
  const norm = ((deg % 360) + 360) % 360;
  const idx = Math.round(norm / 22.5) % 16;
  return COMPASS_16[idx];
}

interface OpenMeteoHourlyPayload {
  elevation?: number;
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    relative_humidity_2m?: (number | null)[];
    surface_pressure?: (number | null)[];
    pressure_msl?: (number | null)[];
    wind_speed_10m?: (number | null)[];
    wind_direction_10m?: (number | null)[];
  };
}

interface StationWeatherLookupResult {
  tempF: number;
  surfaceBaroInhg: number;
  mslBaroInhg: number;
  humidityPct: number;
  windMph: number | null;
  windDirDeg: number | null;
  demElevationM: number | null;
  matchedTimeLabel: string;
  metarObsWindow?: string | null;
  sourceKind: 'live_metar_archive' | 'live_forecast_obs';
  isDirectMetar?: boolean;
}

interface IemMetarObs {
  ms: number;
  tmpf: number;
  relh: number;
  alti: number;
  windMph: number;
  windDeg: number | null;
}

const iemStationDayCache = new Map<string, { fetchedAtMs: number; obs: IemMetarObs[] }>();
const iemInflightRequests = new Map<string, Promise<string | null>>();
const openMeteoCache = new Map<string, { fetchedAtMs: number; payload: OpenMeteoHourlyPayload }>();

function hmUtcFromMs(ms: number): string {
  return new Date(ms).toISOString().slice(11, 16);
}

async function fetchIemCsvWithRetry(url: string): Promise<string | null> {
  const existing = iemInflightRequests.get(url);
  if (existing) return existing;

  const task = (async (): Promise<string | null> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          return await res.text();
        }
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          await new Promise((r) => setTimeout(r, 750));
          continue;
        }
        return null;
      } catch {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 500));
          continue;
        }
        return null;
      }
    }
    return null;
  })();

  iemInflightRequests.set(url, task);
  try {
    return await task;
  } finally {
    iemInflightRequests.delete(url);
  }
}

async function fetchIemAsosHistoricalMetar(
  icaoField: string | null | undefined,
  elevationM: number,
  utcTimestampIso: string | null
): Promise<StationWeatherLookupResult | null> {
  if (!utcTimestampIso || !icaoField) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  // Extract valid 4-letter ICAO station identifiers (e.g., 'KDVO / KAPC' -> ['KDVO', 'KAPC'])
  const rawTokens = icaoField
    .split(/[/,&\s]+/)
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z]{4}$/.test(s) && s !== 'GRID' && s !== 'AWOS' && s !== 'LOCAL');
  if (rawTokens.length === 0) return null;
  const icaoCodes = rawTokens.slice(0, 2);

  const nowMs = Date.now();
  const targetMs = Date.parse(utcTimestampIso);
  if (!Number.isFinite(targetMs) || targetMs > nowMs + 6 * 3600_000) return null;

  const todayYmd = new Date(nowMs).toISOString().slice(0, 10);
  const neededYmds = Array.from(
    new Set([
      new Date(targetMs - 2 * 3600_000).toISOString().slice(0, 10),
      new Date(targetMs).toISOString().slice(0, 10),
      new Date(targetMs + 2 * 3600_000).toISOString().slice(0, 10),
    ])
  );

  const isDayCached = (code: string, ymd: string): boolean => {
    const entry = iemStationDayCache.get(`${code}:${ymd}`);
    if (!entry) return false;
    return ymd < todayYmd || nowMs - entry.fetchedAtMs < 900_000;
  };

  const needsFetch = icaoCodes.some((code) => neededYmds.some((ymd) => !isDayCached(code, ymd)));

  if (needsFetch) {
    // Fetch a 3-day race-weekend UTC window so Friday/Saturday/Sunday sessions hit cache cleanly
    const startDt = new Date(targetMs - 24 * 3600_000);
    const endDt = new Date(targetMs + 48 * 3600_000);
    const startDayMs = Date.UTC(
      startDt.getUTCFullYear(),
      startDt.getUTCMonth(),
      startDt.getUTCDate()
    );
    const endDayMs = Date.UTC(endDt.getUTCFullYear(), endDt.getUTCMonth(), endDt.getUTCDate());

    const stationParams: string[] = [];
    const stationToIcao = new Map<string, string>();
    for (const code of icaoCodes) {
      // US CONUS 4-letter Kxxx stations use 3-letter FAA LIDs in IEM ASOS/AWOS archives
      const lid = code.startsWith('K') ? code.slice(1) : code;
      stationParams.push(`station=${encodeURIComponent(lid)}`);
      stationToIcao.set(lid, code);
      stationToIcao.set(code, code);
    }

    const url =
      `https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?${stationParams.join('&')}` +
      `&data=tmpf&data=relh&data=alti&data=mslp&data=drct&data=sknt` +
      `&year1=${startDt.getUTCFullYear()}&month1=${startDt.getUTCMonth() + 1}&day1=${startDt.getUTCDate()}` +
      `&year2=${endDt.getUTCFullYear()}&month2=${endDt.getUTCMonth() + 1}&day2=${endDt.getUTCDate()}` +
      `&tz=Etc%2FUTC&format=onlycomma&latlon=no&elev=no&missing=M&trace=T&direct=no&report_type=3&report_type=4`;

    const csvText = await fetchIemCsvWithRetry(url);
    if (csvText) {
      const lines = csvText.split(/\r?\n/);
      const parsedBuckets = new Map<string, IemMetarObs[]>();
      let validRowsCount = 0;

      for (let i = 1; i < lines.length; i++) {
        const ln = lines[i].trim();
        if (!ln) continue;
        const parts = ln.split(',');
        if (parts.length < 8) continue;
        const stRaw = parts[0].trim().toUpperCase();
        const canonIcao = stationToIcao.get(stRaw);
        if (!canonIcao) continue;

        const validIso = `${parts[1].trim().replace(' ', 'T')}:00Z`;
        const obsMs = Date.parse(validIso);
        if (!Number.isFinite(obsMs)) continue;

        const tmpf = Number(parts[2]);
        const relh = parts[3] === 'M' ? NaN : Number(parts[3]);
        const alti = parts[4] === 'M' ? NaN : Number(parts[4]);
        const mslp = parts[5] === 'M' ? NaN : Number(parts[5]);
        const drct = parts[6] === 'M' ? NaN : Number(parts[6]);
        const sknt = parts[7] === 'M' ? NaN : Number(parts[7]);

        const resolvedAlti = Number.isFinite(alti)
          ? alti
          : Number.isFinite(mslp)
            ? mslp / 33.8638866667
            : NaN;
        if (!Number.isFinite(tmpf) || !Number.isFinite(resolvedAlti)) continue;
        if (tmpf < -40 || tmpf > 135 || resolvedAlti < 26.0 || resolvedAlti > 31.6) continue;

        const windMph = Number.isFinite(sknt) && sknt >= 0 ? sknt * 1.15077945 : 0;
        const windDeg =
          windMph > 0.2 && Number.isFinite(drct) ? ((drct % 360) + 360) % 360 : null;

        const obsYmd = new Date(obsMs).toISOString().slice(0, 10);
        const key = `${canonIcao}:${obsYmd}`;
        const arr = parsedBuckets.get(key) ?? [];
        arr.push({
          ms: obsMs,
          tmpf,
          relh: Number.isFinite(relh) ? Math.max(5, Math.min(100, relh)) : 45,
          alti: resolvedAlti,
          windMph,
          windDeg,
        });
        parsedBuckets.set(key, arr);
        validRowsCount++;
      }

      if (validRowsCount > 0) {
        for (let dayMs = startDayMs; dayMs < endDayMs; dayMs += 86_400_000) {
          const ymd = new Date(dayMs).toISOString().slice(0, 10);
          for (const code of icaoCodes) {
            const key = `${code}:${ymd}`;
            const obs = parsedBuckets.get(key) ?? [];
            obs.sort((a, b) => a.ms - b.ms);
            iemStationDayCache.set(key, { fetchedAtMs: nowMs, obs });
          }
        }
      }
    }
  }

  try {
    const stationEstimates: Array<{
      weight: number;
      tmpf: number;
      relh: number;
      alti: number;
      windEast: number;
      windNorth: number;
      obsNote: string;
    }> = [];

    const toVec = (o: IemMetarObs): [number, number] => {
      if (o.windDeg === null || o.windMph <= 0.2) return [0, 0];
      const rad = (o.windDeg * Math.PI) / 180.0;
      return [o.windMph * Math.sin(rad), o.windMph * Math.cos(rad)];
    };

    for (let sIdx = 0; sIdx < icaoCodes.length; sIdx++) {
      const code = icaoCodes[sIdx];
      const obsList: IemMetarObs[] = [];
      for (const ymd of neededYmds) {
        const cached = iemStationDayCache.get(`${code}:${ymd}`);
        if (cached) obsList.push(...cached.obs);
      }
      if (obsList.length === 0) continue;
      obsList.sort((a, b) => a.ms - b.ms);

      let before: IemMetarObs | null = null;
      let after: IemMetarObs | null = null;
      for (const o of obsList) {
        if (o.ms <= targetMs && targetMs - o.ms <= 90 * 60_000) {
          before = o;
        }
        if (o.ms >= targetMs && o.ms - targetMs <= 90 * 60_000 && after === null) {
          after = o;
        }
      }

      let tmpf: number;
      let relh: number;
      let alti: number;
      let windEast: number;
      let windNorth: number;
      let obsNote: string;

      if (before && after && after.ms > before.ms) {
        const alpha = (targetMs - before.ms) / (after.ms - before.ms);
        tmpf = before.tmpf + alpha * (after.tmpf - before.tmpf);
        relh = before.relh + alpha * (after.relh - before.relh);
        alti = before.alti + alpha * (after.alti - before.alti);
        const [e0, n0] = toVec(before);
        const [e1, n1] = toVec(after);
        windEast = e0 + alpha * (e1 - e0);
        windNorth = n0 + alpha * (n1 - n0);
        obsNote = `${code} ${hmUtcFromMs(before.ms)}–${hmUtcFromMs(after.ms)}Z`;
      } else {
        const pick = before ?? after;
        if (!pick) continue;
        tmpf = pick.tmpf;
        relh = pick.relh;
        alti = pick.alti;
        [windEast, windNorth] = toVec(pick);
        obsNote = `${code} ${hmUtcFromMs(pick.ms)}Z`;
      }

      stationEstimates.push({
        weight: sIdx === 0 ? 0.65 : 0.35,
        tmpf,
        relh,
        alti,
        windEast,
        windNorth,
        obsNote,
      });
    }

    if (stationEstimates.length === 0) return null;

    const wSum = stationEstimates.reduce((acc, e) => acc + e.weight, 0);
    const meanTmpf = stationEstimates.reduce((acc, e) => acc + e.weight * e.tmpf, 0) / wSum;
    const meanRelh = stationEstimates.reduce((acc, e) => acc + e.weight * e.relh, 0) / wSum;
    const meanAlti = stationEstimates.reduce((acc, e) => acc + e.weight * e.alti, 0) / wSum;
    const meanEast = stationEstimates.reduce((acc, e) => acc + e.weight * e.windEast, 0) / wSum;
    const meanNorth = stationEstimates.reduce((acc, e) => acc + e.weight * e.windNorth, 0) / wSum;

    const elevSafeM = Math.max(0, Number.isFinite(elevationM) ? elevationM : 0);
    const stationBaro =
      meanAlti * Math.pow(Math.max(0.5, 1.0 - 2.25577e-5 * elevSafeM), 5.25588);

    const netWindMph = Math.hypot(meanEast, meanNorth);
    const windMph = Number(netWindMph.toFixed(1));
    const windDirDeg =
      netWindMph > 0.3
        ? Math.round((((Math.atan2(meanEast, meanNorth) * 180.0) / Math.PI) % 360 + 360) % 360)
        : null;

    const targetIsoMin = new Date(targetMs).toISOString().slice(0, 16).replace('T', ' ');

    return {
      tempF: Number(meanTmpf.toFixed(1)),
      surfaceBaroInhg: Number(stationBaro.toFixed(2)),
      mslBaroInhg: Number(meanAlti.toFixed(2)),
      humidityPct: Math.round(Math.max(5, Math.min(100, meanRelh))),
      windMph,
      windDirDeg,
      demElevationM: elevSafeM,
      matchedTimeLabel: `${targetIsoMin} UTC`,
      metarObsWindow: stationEstimates.map((e) => e.obsNote).join(' • '),
      sourceKind: 'live_metar_archive',
      isDirectMetar: true,
    };
  } catch {
    return null;
  }
}

async function fetchOpenMeteoStationWeather(
  latDeg: number,
  lonDeg: number,
  utcTimestampIso: string | null
): Promise<StationWeatherLookupResult | null> {
  // Never fetch today's live weather for an archived log that omits its calendar recording date
  if (!utcTimestampIso) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const nowMs = Date.now();
  let targetMs = Date.parse(utcTimestampIso);
  if (!Number.isFinite(targetMs) || targetMs > nowMs + 6 * 3600_000) {
    // If logger clock was future-dated relative to real UTC clock, preserve hour-of-day on current date
    const fallbackDate = new Date(nowMs - 3600_000);
    const hourStr = utcTimestampIso?.slice(11, 13);
    const minStr = utcTimestampIso?.slice(14, 16);
    if (hourStr && !Number.isNaN(Number(hourStr))) {
      fallbackDate.setUTCHours(
        Number(hourStr),
        minStr && !Number.isNaN(Number(minStr)) ? Number(minStr) : 0,
        0,
        0
      );
      if (fallbackDate.getTime() > nowMs) {
        fallbackDate.setUTCDate(fallbackDate.getUTCDate() - 1);
      }
    }
    targetMs = fallbackDate.getTime();
  }

  const startDateStr = new Date(targetMs - 12 * 3600_000).toISOString().slice(0, 10);
  const endDateStr = new Date(targetMs + 12 * 3600_000).toISOString().slice(0, 10);
  const ageDays = (nowMs - targetMs) / 86400_000;

  // Use high-resolution 3 km HRRR / NWP analysis for sessions within the past 13.5 days; ERA5 archive for older logs
  const useArchive = ageDays > 13.5;
  const endpoint = useArchive
    ? `https://archive-api.open-meteo.com/v1/archive?latitude=${latDeg.toFixed(
        5
      )}&longitude=${lonDeg.toFixed(
        5
      )}&start_date=${startDateStr}&end_date=${endDateStr}&hourly=temperature_2m,relative_humidity_2m,surface_pressure,pressure_msl,wind_speed_10m,wind_direction_10m&timezone=UTC`
    : `https://api.open-meteo.com/v1/forecast?latitude=${latDeg.toFixed(
        5
      )}&longitude=${lonDeg.toFixed(
        5
      )}&hourly=temperature_2m,relative_humidity_2m,surface_pressure,pressure_msl,wind_speed_10m,wind_direction_10m&past_days=14&forecast_days=1&timezone=UTC`;

  try {
    let data: OpenMeteoHourlyPayload | null = null;
    const cached = openMeteoCache.get(endpoint);
    if (cached && nowMs - cached.fetchedAtMs < 900_000) {
      data = cached.payload;
    } else {
      for (let attempt = 0; attempt < 2; attempt++) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4200);
        const res = await fetch(endpoint, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
          data = (await res.json()) as OpenMeteoHourlyPayload;
          openMeteoCache.set(endpoint, { fetchedAtMs: nowMs, payload: data });
          break;
        }
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          await new Promise((r) => setTimeout(r, 650));
          continue;
        }
        break;
      }
    }
    if (!data) return null;

    const times = data.hourly?.time || [];
    if (times.length === 0) return null;

    // Interpolate linearly between bracketing UTC hours around targetMs (eliminates integer-hour truncation)
    let idxBefore = -1;
    let msBefore = -Infinity;
    let idxAfter = -1;
    let msAfter = Infinity;

    times.forEach((t, idx) => {
      if (
        data?.hourly?.temperature_2m?.[idx] == null ||
        data?.hourly?.surface_pressure?.[idx] == null
      ) {
        return;
      }
      const parsed = Date.parse(`${t}Z`);
      if (!Number.isFinite(parsed)) return;
      if (parsed <= targetMs && parsed > msBefore) {
        msBefore = parsed;
        idxBefore = idx;
      }
      if (parsed >= targetMs && parsed < msAfter) {
        msAfter = parsed;
        idxAfter = idx;
      }
    });

    if (idxBefore < 0 && idxAfter < 0) return null;
    if (idxBefore < 0) {
      idxBefore = idxAfter;
      msBefore = msAfter;
    }
    if (idxAfter < 0) {
      idxAfter = idxBefore;
      msAfter = msBefore;
    }

    const alpha =
      idxAfter !== idxBefore && msAfter > msBefore
        ? Math.max(0, Math.min(1, (targetMs - msBefore) / (msAfter - msBefore)))
        : 0;

    const lerp = (a: number | null | undefined, b: number | null | undefined): number | null => {
      if (a == null && b == null) return null;
      if (a == null) return b ?? null;
      if (b == null) return a;
      return a + alpha * (b - a);
    };

    const tC = lerp(data.hourly?.temperature_2m?.[idxBefore], data.hourly?.temperature_2m?.[idxAfter]);
    const rh = lerp(
      data.hourly?.relative_humidity_2m?.[idxBefore],
      data.hourly?.relative_humidity_2m?.[idxAfter]
    );
    const pSurfHpa = lerp(
      data.hourly?.surface_pressure?.[idxBefore],
      data.hourly?.surface_pressure?.[idxAfter]
    );
    const pMslHpa = lerp(
      data.hourly?.pressure_msl?.[idxBefore],
      data.hourly?.pressure_msl?.[idxAfter]
    );

    if (tC == null || pSurfHpa == null) return null;

    const w0 = data.hourly?.wind_speed_10m?.[idxBefore];
    const d0 = data.hourly?.wind_direction_10m?.[idxBefore];
    const w1 = data.hourly?.wind_speed_10m?.[idxAfter];
    const d1 = data.hourly?.wind_direction_10m?.[idxAfter];

    let windMph: number | null = null;
    let windDirDeg: number | null = null;
    if (w0 != null && d0 != null && w1 != null && d1 != null) {
      const r0 = (d0 * Math.PI) / 180.0;
      const r1 = (d1 * Math.PI) / 180.0;
      const eKmh = w0 * Math.sin(r0) + alpha * (w1 * Math.sin(r1) - w0 * Math.sin(r0));
      const nKmh = w0 * Math.cos(r0) + alpha * (w1 * Math.cos(r1) - w0 * Math.cos(r0));
      const spdKmh = Math.hypot(eKmh, nKmh);
      windMph = Number((spdKmh / 1.609344).toFixed(1));
      windDirDeg =
        spdKmh > 0.4
          ? Math.round((((Math.atan2(eKmh, nKmh) * 180.0) / Math.PI) % 360 + 360) % 360)
          : null;
    } else {
      const windKmh = lerp(w0, w1);
      const windDegRaw = d0 ?? d1 ?? null;
      windMph = windKmh != null ? Number((windKmh / 1.609344).toFixed(1)) : null;
      windDirDeg =
        windDegRaw != null && Number.isFinite(windDegRaw)
          ? Math.round(((windDegRaw % 360) + 360) % 360)
          : null;
    }

    const tempF = Number(((tC * 9.0) / 5.0 + 32.0).toFixed(1));
    const surfaceBaroInhg = Number((pSurfHpa / 33.8638866667).toFixed(2));
    const mslBaroInhg = Number(((pMslHpa ?? pSurfHpa) / 33.8638866667).toFixed(2));
    const humidityPct = Math.round(Math.max(5, Math.min(100, rh ?? 40)));
    const targetIsoMin = new Date(targetMs).toISOString().slice(0, 16).replace('T', ' ');
    const obsWindow =
      Number.isFinite(msBefore) && Number.isFinite(msAfter) && msAfter > msBefore
        ? `Hourly Grid ${hmUtcFromMs(msBefore)}–${hmUtcFromMs(msAfter)}Z`
        : Number.isFinite(msBefore)
          ? `Hourly Grid ${hmUtcFromMs(msBefore)}Z`
          : null;

    return {
      tempF,
      surfaceBaroInhg,
      mslBaroInhg,
      humidityPct,
      windMph,
      windDirDeg,
      demElevationM: typeof data.elevation === 'number' ? data.elevation : null,
      matchedTimeLabel: `${targetIsoMin} UTC`,
      metarObsWindow: obsWindow,
      sourceKind: useArchive ? 'live_metar_archive' : 'live_forecast_obs',
    };
  } catch {
    return null;
  }
}

async function resolveUnknownCircuitViaAiOrGeocode(
  latDeg: number,
  lonDeg: number,
  venueHint: string | null,
  providerConfig?: FrontierProviderConfig
): Promise<{
  circuitName: string;
  regionLabel: string;
  icaoStation: string;
  stationName: string;
} | null> {
  // 1. Try Firebase AI Logic (bound to trackdyno-cf096) / optional configured model
  interface AiCircuitGuess {
    circuit_name: string;
    region_label: string;
    icao_station: string;
    station_name: string;
  }
  const aiResp = await generateRuntimeJson<AiCircuitGuess>(
    `Identify the motorsport race circuit or proving ground at WGS84 coordinates (${latDeg.toFixed(
      5
    )}, ${lonDeg.toFixed(5)})${
      venueHint ? `, log header hint: "${venueHint}"` : ''
    }, and its nearest ICAO airport METAR weather station. Return JSON with keys: circuit_name, region_label, icao_station, station_name.`,
    'You are a motorsport telemetry geographer and aviation meteorologist. Return accurate JSON only.',
    providerConfig,
    3000
  );
  if (aiResp?.data?.circuit_name) {
    return {
      circuitName: aiResp.data.circuit_name,
      regionLabel: aiResp.data.region_label || `${latDeg.toFixed(3)}°, ${lonDeg.toFixed(3)}°`,
      icaoStation: aiResp.data.icao_station || 'LOCAL AWOS',
      stationName: aiResp.data.station_name || 'Nearest Aviation Weather Station',
    };
  }

  // 2. Try lightweight reverse geocode (BigDataCloud free client-side CORS reverse geocoder — zero API key)
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2400);
      const r = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latDeg.toFixed(
          4
        )}&longitude=${lonDeg.toFixed(4)}&localityLanguage=en`,
        { signal: ctrl.signal }
      );
      clearTimeout(timer);
      if (r.ok) {
        const j = (await r.json()) as {
          locality?: string;
          city?: string;
          principalSubdivisionCode?: string;
          countryCode?: string;
        };
        const city = j.locality || j.city || 'Regional';
        const state = (j.principalSubdivisionCode || '').replace(/^US-/, '');
        const region = [city, state || j.countryCode].filter(Boolean).join(', ');
        return {
          circuitName: venueHint || `${city} Motorsport Circuit`,
          regionLabel: region,
          icaoStation: 'GRID METAR',
          stationName: `${city} Surface Weather Assimilation`,
        };
      }
    } catch {
      // Ignore network fallback error
    }
  }

  return null;
}

export interface CircuitStartFinishGate {
  id: string;
  circuitId: string;
  label: string;
  latDeg: number;
  lonDeg: number;
  headingDeg: number;
  gateHalfWidthM: number;
}

/**
 * High-precision WGS84 Start/Finish line coordinates & straightaway headings (degrees clockwise from true North).
 * Ordered so Thunderhill East / 5-Mile Main Pit Straight takes priority on 5-Mile Combined sessions while
 * standalone Thunderhill West 2-Mile sessions match West Pit Straight cleanly.
 */
export const CIRCUIT_START_FINISH_GATES: CircuitStartFinishGate[] = [
  {
    id: 'thunderhill_east',
    circuitId: 'thunderhill',
    label: 'Thunderhill East / 5-Mile Start/Finish',
    latDeg: 39.5384764,
    lonDeg: -122.3311785,
    headingDeg: 179.6,
    gateHalfWidthM: 34.0,
  },
  {
    id: 'thunderhill_west',
    circuitId: 'thunderhill',
    label: 'Thunderhill West Start/Finish',
    latDeg: 39.5374544,
    lonDeg: -122.3387965,
    headingDeg: 353.3,
    gateHalfWidthM: 34.0,
  },
  {
    id: 'sonoma_main',
    circuitId: 'sonoma',
    label: 'Sonoma Raceway Start/Finish',
    latDeg: 38.16151,
    lonDeg: -122.454711,
    headingDeg: 307.4,
    gateHalfWidthM: 34.0,
  },
  {
    id: 'laguna_seca_main',
    circuitId: 'laguna_seca',
    label: 'Laguna Seca Start/Finish',
    latDeg: 36.5864582,
    lonDeg: -121.7566371,
    headingDeg: 22.0,
    gateHalfWidthM: 34.0,
  },
];

export interface ResolvedCircuitStartFinishGate extends CircuitStartFinishGate {
  effLonDeg: number;
  lonSign: number;
}

export function getCandidateStartFinishGates(
  medLatDeg: number,
  medLonDeg: number
): ResolvedCircuitStartFinishGate[] {
  if (!Number.isFinite(medLatDeg) || !Number.isFinite(medLonDeg)) return [];
  const vboxPosWest =
    medLatDeg >= 24.0 && medLatDeg <= 52.0 && medLonDeg >= 65.0 && medLonDeg <= 125.5;
  const normLon = vboxPosWest ? -medLonDeg : medLonDeg;
  const lonSign = vboxPosWest ? -1.0 : 1.0;
  const cosLat = Math.cos((medLatDeg * Math.PI) / 180.0);
  return CIRCUIT_START_FINISH_GATES.filter((g) => {
    const dyM = (g.latDeg - medLatDeg) * 111320.0;
    const dxM = (g.lonDeg - normLon) * 111320.0 * cosLat;
    return Math.hypot(dxM, dyM) <= 6000.0;
  }).map((g) => ({
    ...g,
    effLonDeg: vboxPosWest ? -g.lonDeg : g.lonDeg,
    lonSign,
  }));
}

/**
 * Cyclically rotate a closed-loop TrackMapStation[] array so index 0 (s_m = 0, where "S/F" is rendered)
 * aligns with the circuit's real-world Start/Finish straightaway gate (e.g. Thunderhill East/5-Mile or West).
 */
export function alignClosedLoopTrackMapToStartFinish(
  stations: TrackMapStation[]
): TrackMapStation[] {
  const n = stations.length;
  if (n < 20) return stations;
  const endGapM = Math.hypot(
    stations[n - 1].x_m - stations[0].x_m,
    stations[n - 1].y_m - stations[0].y_m
  );
  if (endGapM > 120.0) return stations;

  const validCoords = stations.filter(
    (s) => Number.isFinite(s.lat_deg) && Number.isFinite(s.lon_deg) && Math.abs(s.lat_deg) > 0.1
  );
  if (validCoords.length < 20) return stations;

  const medLat = medianNum(validCoords.map((s) => s.lat_deg));
  const medLon = medianNum(validCoords.map((s) => s.lon_deg));
  const candidates = getCandidateStartFinishGates(medLat, medLon);
  if (candidates.length === 0) return stations;

  const deg2Rad = Math.PI / 180.0;
  for (const gate of candidates) {
    const cosGate = Math.cos(gate.latDeg * deg2Rad);
    const gateUx = Math.sin(gate.headingDeg * deg2Rad) * gate.lonSign;
    const gateUy = Math.cos(gate.headingDeg * deg2Rad);

    let bestK = -1;
    let bestDistM = Infinity;
    for (let k = 0; k < n; k++) {
      const st = stations[k];
      if (!Number.isFinite(st.lat_deg) || !Number.isFinite(st.lon_deg)) continue;
      const dxM = (st.lon_deg - gate.effLonDeg) * deg2Rad * 6371000.0 * cosGate;
      const dyM = (st.lat_deg - gate.latDeg) * deg2Rad * 6371000.0;
      const distM = Math.hypot(dxM, dyM);
      if (distM > gate.gateHalfWidthM) continue;

      const kPrev = (k - 2 + n) % n;
      const kNext = (k + 2) % n;
      const tx = stations[kNext].x_m - stations[kPrev].x_m;
      const ty = stations[kNext].y_m - stations[kPrev].y_m;
      const tNorm = Math.hypot(tx, ty);
      if (tNorm < 1.0) continue;
      const align = Math.abs((tx / tNorm) * gateUx + (ty / tNorm) * gateUy);
      if (align >= 0.78 && distM < bestDistM) {
        bestDistM = distM;
        bestK = k;
      }
    }

    if (bestK >= 0) {
      const curOffsetM = Math.hypot(
        stations[0].x_m - stations[bestK].x_m,
        stations[0].y_m - stations[bestK].y_m
      );
      if (bestK === 0 || curOffsetM <= 15.0) {
        return stations;
      }
      const rotatedRaw = [...stations.slice(bestK), ...stations.slice(0, bestK)];
      let cumS = 0.0;
      return rotatedRaw.map((st, idx) => {
        if (idx > 0) {
          const prev = rotatedRaw[idx - 1];
          const step = Math.hypot(st.x_m - prev.x_m, st.y_m - prev.y_m);
          cumS += Math.min(25.0, Math.max(2.0, step));
        }
        return {
          ...st,
          s_m: Number(cumS.toFixed(1)),
        };
      });
    }
  }

  return stations;
}

async function buildRecognitionFromGeo(
  geo: ExtractedSessionGeo,
  trackLengthM?: number,
  providerConfig?: FrontierProviderConfig,
  opts?: { telemetryOmitsDate?: boolean; sessionDateOverride?: string | null }
): Promise<CircuitWeatherRecognition> {
  const matched = recognizeCircuitByCoords(geo.latDeg, geo.lonDeg, trackLengthM);
  const prelimElevM = Math.max(
    0,
    Math.round(
      matched.spec?.elevationM ?? (Number.isFinite(geo.altM) && geo.altM > -50 ? geo.altM : 30)
    )
  );
  const [iemMetar, openMeteoWeather, dynamicVenue] = await Promise.all([
    matched.spec?.icao
      ? fetchIemAsosHistoricalMetar(matched.spec.icao, prelimElevM, geo.utcTimestampIso)
      : Promise.resolve(null),
    fetchOpenMeteoStationWeather(geo.latDeg, geo.lonDeg, geo.utcTimestampIso),
    matched.spec
      ? Promise.resolve(null)
      : resolveUnknownCircuitViaAiOrGeocode(
          geo.latDeg,
          geo.lonDeg,
          geo.venueHint,
          providerConfig
        ),
  ]);
  const liveWeather = iemMetar ?? openMeteoWeather;

  const elevM = Math.max(
    0,
    Math.round(
      matched.spec?.elevationM ??
        liveWeather?.demElevationM ??
        (Number.isFinite(geo.altM) && geo.altM > -50 ? geo.altM : 30)
    )
  );
  const elevFt = Math.round(elevM / 0.3048);

  const circuitName =
    matched.spec?.name ?? dynamicVenue?.circuitName ?? geo.venueHint ?? 'GPS Surveyed Circuit';
  const circuitConfig = matched.resolvedConfig;
  const regionLabel =
    matched.spec?.region ??
    dynamicVenue?.regionLabel ??
    `${geo.latDeg.toFixed(4)}°, ${geo.lonDeg.toFixed(4)}°`;
  const icaoStation = matched.spec?.icao ?? dynamicVenue?.icaoStation ?? 'GRID AWOS';
  const stationName =
    matched.spec?.stationName ?? dynamicVenue?.stationName ?? 'Trackside Reanalysis Grid';

  const circuitTimeZone = resolveCircuitTimeZone(
    matched.spec?.id ?? null,
    regionLabel,
    geo.latDeg,
    geo.lonDeg
  );
  const isMiddayEst = geo.timestampPrecision === 'date_midday_est';
  const parsedTsMs = geo.utcTimestampIso ? Date.parse(geo.utcTimestampIso) : NaN;
  const sessionLocalYmd =
    geo.utcTimestampIso && Number.isFinite(parsedTsMs)
      ? getLocalYmdInTimeZone(parsedTsMs, circuitTimeZone)
      : null;
  const tsFmt = geo.utcTimestampIso
    ? formatTelemetryWeatherTimestamps(geo.utcTimestampIso, circuitTimeZone, isMiddayEst)
    : null;

  let ambientTempF: number;
  let baroInhg: number;
  let seaLevelInhg: number;
  let humidityPct: number;
  let windMph: number | null = null;
  let windDirDeg: number | null = null;
  let sessionTimeLabel: string;
  let weatherTimestampLocal: string | null = tsFmt?.localLabel ?? null;
  let weatherTimestampUtc: string | null = tsFmt?.utcLabel ?? null;
  let metarObsWindow: string | null = null;
  let timestampPrecision: NonNullable<CircuitWeatherRecognition['timestamp_precision']> =
    geo.utcTimestampIso
      ? isMiddayEst
        ? 'date_midday_est'
        : 'exact_telemetry'
      : 'climatology_no_date';
  let weatherSource: CircuitWeatherRecognition['weather_source'];
  let sourceBadge: string;

  if (liveWeather) {
    ambientTempF = liveWeather.tempF;
    baroInhg = liveWeather.surfaceBaroInhg;
    seaLevelInhg = liveWeather.mslBaroInhg;
    humidityPct = liveWeather.humidityPct;
    windMph = liveWeather.windMph;
    windDirDeg = liveWeather.windDirDeg;
    sessionTimeLabel = tsFmt?.combinedLabel ?? liveWeather.matchedTimeLabel;
    metarObsWindow = liveWeather.metarObsWindow ?? null;
    weatherSource = liveWeather.sourceKind;
    sourceBadge = liveWeather.isDirectMetar
      ? `Official Airport METAR (${icaoStation})`
      : liveWeather.sourceKind === 'live_metar_archive'
        ? `Historical METAR Reanalysis (${icaoStation})`
        : `Live Trackside Atmospheric (${icaoStation})`;
  } else {
    // Diurnal Circuit Climatology & ISA Altitude Baro Fallback (used offline OR when an exported CSV omits its calendar date)
    const isaStationInhg =
      29.92126 * Math.pow(Math.max(0.5, 1.0 - 2.25577e-5 * elevM), 5.25588);
    const baseTempF = matched.spec?.typicalTempF ?? 74.0;
    const baseHumidity = matched.spec?.typicalHumidityPct ?? 38;

    let tempOffsetF = 0;
    let rhOffset = 0;
    let todTag = '';

    if (geo.gpsClockHourUtc !== null) {
      const localSolarHour = (((geo.gpsClockHourUtc + geo.lonDeg / 15.0) % 24) + 24) % 24;
      if (localSolarHour >= 5.5 && localSolarHour < 10.5) {
        tempOffsetF = -6.0;
        rhOffset = 8;
        todTag = 'Morning';
      } else if (localSolarHour >= 10.5 && localSolarHour < 13.2) {
        tempOffsetF = -1.5;
        rhOffset = 2;
        todTag = 'Midday';
      } else if (localSolarHour >= 13.2 && localSolarHour <= 18.5) {
        tempOffsetF = geo.medianCoolantF !== null && geo.medianCoolantF >= 192 ? 8.0 : 6.0;
        rhOffset = -6;
        todTag = 'Afternoon';
      }
    }

    ambientTempF = Number((baseTempF + tempOffsetF).toFixed(1));
    baroInhg = Number(isaStationInhg.toFixed(2));
    seaLevelInhg = 29.92;
    humidityPct = Math.max(10, Math.min(95, Math.round(baseHumidity + rhOffset)));
    // Never guess a directional wind vector without a dated METAR observation: use neutral calm wind (0.0 mph)
    windMph = 0;
    windDirDeg = null;

    if (tsFmt) {
      sessionTimeLabel = `${tsFmt.combinedLabel} • Offline ISA`;
      sourceBadge = `Offline ISA Altitude Baro (${elevFt} ft)`;
    } else if (geo.gpsClockHhMm) {
      sessionTimeLabel = `GPS ${geo.gpsClockHhMm} UTC${todTag ? ` (${todTag} — No Date in CSV)` : ' (No Date in CSV)'}`;
      sourceBadge = `Circuit Climatology (CSV Omits Date — Verify Weather)`;
      weatherTimestampLocal = null;
      weatherTimestampUtc = `GPS ${geo.gpsClockHhMm} UTC (No Date)`;
    } else {
      sessionTimeLabel = 'No Date/Time in Log (Circuit Climatology)';
      sourceBadge = `Circuit Climatology (${elevFt} ft)`;
      weatherTimestampLocal = null;
      weatherTimestampUtc = null;
    }
    weatherSource = 'isa_climatology_fallback';
  }

  const { saeCf, stdCf, dinCf, rhoAir } = evalSaeJ1349(ambientTempF, baroInhg, humidityPct);

  return {
    circuit_id: matched.spec?.id ?? 'custom_gps',
    circuit_name: circuitName,
    circuit_config: circuitConfig,
    region_label: regionLabel,
    icao_station: icaoStation,
    station_name: stationName,
    lat_deg: Number(geo.latDeg.toFixed(5)),
    lon_deg: Number(geo.lonDeg.toFixed(5)),
    elevation_m: elevM,
    elevation_ft: elevFt,
    session_timestamp_utc: geo.utcTimestampIso,
    session_local_ymd: sessionLocalYmd,
    session_time_label: sessionTimeLabel,
    weather_timestamp_local: weatherTimestampLocal,
    weather_timestamp_utc: weatherTimestampUtc,
    metar_obs_window: metarObsWindow,
    timestamp_precision: timestampPrecision,
    gps_clock_utc: geo.gpsClockHhMm ?? null,
    telemetry_omits_date: opts?.telemetryOmitsDate ?? !geo.utcTimestampIso,
    session_date_override: opts?.sessionDateOverride ?? null,
    ambient_temp_f: ambientTempF,
    baro_inhg: baroInhg,
    sea_level_altimeter_inhg: seaLevelInhg,
    humidity_pct: humidityPct,
    wind_mph: windMph,
    wind_dir_deg: windDirDeg,
    wind_cardinal: degreesToCompassCardinal(windDirDeg),
    sae_j1349_factor: Number(saeCf.toFixed(4)),
    std_factor: Number(stdCf.toFixed(4)),
    din_70020_factor: Number(dinCf.toFixed(4)),
    air_density_kg_m3: Number(rhoAir.toFixed(4)),
    weather_source: weatherSource,
    source_badge: sourceBadge,
    auto_applied: true,
  };
}

function applySessionDateOverrideToGeo(
  geo: ExtractedSessionGeo,
  sessionDateOverride?: string | null
): { effectiveGeo: ExtractedSessionGeo; telemetryOmitsDate: boolean; cleanDateOverride: string | null } {
  const telemetryOmitsDate = !geo.utcTimestampIso;
  const cleanDate =
    sessionDateOverride && /^\d{4}-\d{2}-\d{2}$/.test(sessionDateOverride.trim())
      ? sessionDateOverride.trim()
      : null;
  if (!cleanDate) {
    return { effectiveGeo: geo, telemetryOmitsDate, cleanDateOverride: null };
  }

  const prelimCircuit = recognizeCircuitByCoords(geo.latDeg, geo.lonDeg);
  const circuitTz = resolveCircuitTimeZone(
    prelimCircuit.spec?.id,
    prelimCircuit.spec?.region,
    geo.latDeg,
    geo.lonDeg
  );

  let utcIso: string;
  let precision: NonNullable<ExtractedSessionGeo['timestampPrecision']>;
  if (geo.gpsClockHhMm && /^\d{2}:\d{2}$/.test(geo.gpsClockHhMm)) {
    const [hh, mm] = geo.gpsClockHhMm.split(':').map(Number);
    utcIso =
      alignLocalDateWithUtcClock(cleanDate, hh, mm, 0, circuitTz) ??
      `${cleanDate}T${geo.gpsClockHhMm}:00Z`;
    precision = 'exact_telemetry';
  } else if (geo.utcTimestampIso) {
    const tMatch = geo.utcTimestampIso.match(/T(\d{2}):(\d{2}):(\d{2})/);
    if (tMatch) {
      utcIso =
        alignLocalDateWithUtcClock(
          cleanDate,
          Number(tMatch[1]),
          Number(tMatch[2]),
          Number(tMatch[3]),
          circuitTz
        ) ?? `${cleanDate}T${tMatch[1]}:${tMatch[2]}:${tMatch[3]}Z`;
    } else {
      const [y, m, d] = cleanDate.split('-').map(Number);
      utcIso = localWallClockToUtcIso(y, m, d, 13, 30, 0, circuitTz) ?? `${cleanDate}T20:00:00Z`;
    }
    precision = geo.timestampPrecision ?? 'exact_telemetry';
  } else {
    const [y, m, d] = cleanDate.split('-').map(Number);
    utcIso = localWallClockToUtcIso(y, m, d, 13, 30, 0, circuitTz) ?? `${cleanDate}T20:00:00Z`;
    precision = 'date_midday_est';
  }

  return {
    effectiveGeo: {
      ...geo,
      utcTimestampIso: utcIso,
      timestampPrecision: precision,
    },
    telemetryOmitsDate,
    cleanDateOverride: cleanDate,
  };
}

export async function recognizeWeatherAndCircuitFromFile(
  file: File,
  channelOverrides?: Record<string, ChannelOverrideSpec>,
  providerConfig?: FrontierProviderConfig,
  sessionDateOverride?: string | null
): Promise<CircuitWeatherRecognition | null> {
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    let targetBytes = buf;
    let entryName = file.name;

    if (file.name.toLowerCase().endsWith('.zip')) {
      const unzipped = unzipSync(buf);
      const summaryNames = new Set([
        'laptimerdb.csv',
        'laptimercardb.csv',
        'laptimertrackdb.csv',
        'laptimereventdb.csv',
        'session_summary.csv',
        'lap_summary.csv',
      ]);
      let entries = Object.entries(unzipped)
        .filter(([name, bytes]) => {
          const base = name.split('/').pop() || name;
          return (
            !name.endsWith('/') &&
            !name.includes('__MACOSX') &&
            !base.startsWith('.') &&
            !base.startsWith('__') &&
            bytes.length > 0 &&
            WEATHER_SUPPORTED_EXT_RE.test(base)
          );
        })
        .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
      if (entries.length > 1) {
        const nonSummary = entries.filter(
          ([name]) => !summaryNames.has((name.split('/').pop() || name).toLowerCase())
        );
        if (nonSummary.length > 0) entries = nonSummary;
        const nonSidecarTxt = entries.filter(([name, bytes]) => {
          const lowBase = (name.split('/').pop() || name).toLowerCase();
          if (!lowBase.endsWith('.txt')) return true;
          if (bytes.length < 48) return false;
          return !/^(readme|license|copying|changelog|notes?|info|manifest|summary|vehicle)(\b|_|-|\.)/i.test(
            lowBase
          );
        });
        if (nonSidecarTxt.length > 0) entries = nonSidecarTxt;
      }
      if (entries.length === 0) return null;
      const pick = entries[Math.floor(entries.length / 2)];
      entryName = pick[0];
      targetBytes = pick[1];
    }

    if (isSupportedBinaryTelemetryBytes(targetBytes, entryName)) {
      const binGeo = extractBinaryGeoAndTimestamp(targetBytes, entryName);
      if (!binGeo) return null;
      const baseGeo: ExtractedSessionGeo = {
        ...binGeo,
        timestampPrecision: binGeo.utcTimestampIso ? 'exact_telemetry' : 'climatology_no_date',
      };
      const { effectiveGeo, telemetryOmitsDate, cleanDateOverride } = applySessionDateOverrideToGeo(
        baseGeo,
        sessionDateOverride
      );
      return buildRecognitionFromGeo(effectiveGeo, undefined, providerConfig, {
        telemetryOmitsDate,
        sessionDateOverride: cleanDateOverride,
      });
    }

    const isTrunc = targetBytes.length > 393216;
    const sampleText = decodeWeatherTelemetryBytes(
      targetBytes.subarray(0, Math.min(targetBytes.length, 393216)),
      isTrunc
    );

    const geo = extractGeoAndTimestampFromText(
      sampleText,
      entryName,
      file.lastModified,
      channelOverrides,
      file.name
    );
    if (!geo) return null;
    const { effectiveGeo, telemetryOmitsDate, cleanDateOverride } = applySessionDateOverrideToGeo(
      geo,
      sessionDateOverride
    );
    return buildRecognitionFromGeo(effectiveGeo, undefined, providerConfig, {
      telemetryOmitsDate,
      sessionDateOverride: cleanDateOverride,
    });
  } catch {
    return null;
  }
}

export async function recognizeWeatherAndCircuitFromCoords(
  latDeg: number,
  lonDeg: number,
  altitudeM: number,
  trackLengthM?: number,
  sessionTimestampUtc?: string | null,
  providerConfig?: FrontierProviderConfig
): Promise<CircuitWeatherRecognition> {
  const hmMatch = sessionTimestampUtc?.match(/^\d{4}-\d{2}-\d{2}T(\d{2}):(\d{2})/);
  const parsedHour = hmMatch ? Number(hmMatch[1]) + Number(hmMatch[2]) / 60.0 : null;
  const hhMm = hmMatch ? `${hmMatch[1]}:${hmMatch[2]}` : null;
  return buildRecognitionFromGeo(
    {
      latDeg,
      lonDeg,
      altM: altitudeM,
      utcTimestampIso: sessionTimestampUtc ?? null,
      gpsClockHourUtc: parsedHour,
      gpsClockHhMm: hhMm,
      medianCoolantF: null,
      venueHint: null,
      timestampPrecision: sessionTimestampUtc ? 'exact_telemetry' : 'climatology_no_date',
    },
    trackLengthM,
    providerConfig
  );
}
