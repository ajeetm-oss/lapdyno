import { resolveCorrectionFactor } from './exportDynoCsv';
import { computeTeamTorqueSummary } from './torquePhysics';
import type { AnalysisResponse } from './types';
import {
  convertTorque,
  formatElevationFromMeters,
  formatSpeedFromMph,
  torqueUnitLabel,
  type UnitSystem,
} from './unitSystem';

export interface SolveStageItem {
  id: string;
  label: string;
  activeDetail: string;
  durationMs: number;
  status: 'pending' | 'running' | 'done';
  completedSummary?: string;
}

export function buildStageCompletedSummary(
  stageId: string,
  res: AnalysisResponse | null,
  unitSystem: UnitSystem = 'imperial'
): string | undefined {
  if (!res) return undefined;
  switch (stageId) {
    case 'ingest':
      return `${res.total_samples.toLocaleString()} rows @ ${res.sample_rate_hz.toFixed(1)} Hz • ${res.detected_platform}`;
    case 'spline':
      return `${res.flying_laps_count} flying laps • ${res.track_name} • ${formatElevationFromMeters(res.elevation_delta_m, unitSystem, 0)} elevation change mapped`;
    case 'gears':
      return res.gps_only_mode
        ? `GPS-Only Mode (no OBD RPM) • ${res.wot_samples.toLocaleString()} clean straightaway readings`
        : `${res.gear_clusters.length} gears detected • ${res.wot_samples.toLocaleString()} full-throttle readings`;
    case 'ols': {
      if (res.gps_only_mode) {
        return `Peak ${res.compliance.peak_whp.toFixed(1)} WHP @ ${formatSpeedFromMph(res.compliance.peak_rpm, unitSystem, 0)} • Cd·A ${res.fitted_cda_m2.toFixed(3)} m²`;
      }
      const tq = computeTeamTorqueSummary(res, 255, 1.0);
      const dispTq = convertTorque(tq.peakWtqLbFt, unitSystem).toFixed(1);
      return `Peak ${res.compliance.peak_whp.toFixed(1)} WHP @ ${res.compliance.peak_rpm.toLocaleString()} RPM • Peak ${dispTq} ${torqueUnitLabel(unitSystem)} @ ${tq.peakWtqRpm.toLocaleString()} RPM`;
    }
    case 'sae': {
      const passCnt = res.anticheat_gates.filter((g) => g.status === 'PASS').length;
      const sae = resolveCorrectionFactor(res.compliance, 'sae_j1349');
      return `SAE J1349 weather factor ${sae.toFixed(3)}x • ${passCnt}/${res.anticheat_gates.length} checks clear`;
    }
    default:
      return undefined;
  }
}

export function buildCompletedStagesFromAnalysis(
  res: AnalysisResponse,
  unitSystem: UnitSystem = 'imperial'
): SolveStageItem[] {
  const totalMs = Math.max(12, Math.round(res.solve_time_ms || 35));
  const weights = [0.16, 0.24, 0.18, 0.28, 0.14];
  const defs = [
    {
      id: 'ingest',
      label: 'Reading Telemetry File & Verifying Channels',
      activeDetail: 'Checking timestamps, GPS coordinates, speed units, and engine RPM...',
    },
    {
      id: 'spline',
      label: 'Mapping Track Layout & Road Grade',
      activeDetail: 'Building 5-meter GPS track loop and consensus elevation profile across laps...',
    },
    {
      id: 'gears',
      label: 'Detecting Transmission Gears & Full-Throttle Pulls',
      activeDetail: 'Identifying gear ratios and clean straightaway full-throttle sections...',
    },
    {
      id: 'ols',
      label: 'Calculating Aerodynamic Drag, Wheel HP & Torque Curves',
      activeDetail: 'Separating road load across gears and building 50-RPM curves...',
    },
    {
      id: 'sae',
      label: 'Applying Weather Correction & 6-Point Integrity Checks',
      activeDetail: 'Evaluating SAE J1349, STD, and DIN 70020 factors + 6 signal checks...',
    },
  ];
  return defs.map((d, i) => ({
    ...d,
    durationMs: Math.max(2, Math.round(totalMs * weights[i])),
    status: 'done',
    completedSummary: buildStageCompletedSummary(d.id, res, unitSystem),
  }));
}
