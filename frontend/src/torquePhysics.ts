import type { AnalysisResponse, DynoBinPoint, InterpolatedDynoPoint } from './types';

export const HP_TORQUE_CONST = 5252.1131; // 33,000 / (2 * Math.PI)

export function hpToTorqueLbFt(hp: number, rpm: number): number {
  if (!Number.isFinite(hp) || !Number.isFinite(rpm) || rpm <= 0) return 0;
  return (hp * HP_TORQUE_CONST) / rpm;
}

export interface EnrichedDynoPoint {
  rpm: number;
  p_spec_w_kg: number;
  whp: number;
  whp_ci_low: number;
  whp_ci_high: number;
  bhp: number;
  wtq_lbft: number;
  wtq_ci_low: number;
  wtq_ci_high: number;
  ctq_lbft: number;
  cap_whp: number;
  cap_wtq_lbft: number;
  delta_whp_to_cap: number; // positive = headroom under cap, negative = exceeds cap
  delta_wtq_to_cap: number; // positive = legal torque gain available, negative = over cap
  headroomBand: [number, number]; // [wtq_lbft, max(wtq_lbft, cap_wtq_lbft)]
  overCapBand: [number, number] | null;
}

export interface EnrichedBinPoint extends DynoBinPoint {
  wtq_lbft: number;
  wtq_ci_low: number;
  wtq_ci_high: number;
  ctq_lbft: number;
  gear3_wtq: number | null;
  gear4_wtq: number | null;
  gear5_wtq: number | null;
  cap_whp: number;
  cap_wtq_lbft: number;
  delta_whp_to_cap: number;
  delta_wtq_to_cap: number;
}

export interface TeamTorqueSummary {
  acceptedWhpLimit: number;
  peakWhp: number;
  peakWhpRpm: number;
  whpMarginToLimit: number; // acceptedWhpLimit - peakWhp
  isWithinLimit: boolean;
  peakWtqLbFt: number;
  peakWtqCiHalf: number;
  peakWtqRpm: number;
  peakCrankTqLbFt: number;
  midrangeAvgWtqLbFt: number;
  midrangeSpanLabel: string;
  torqueEnvelopeUtilizationPct: number; // % of theoretical constant-HP torque curve filled
  maxHeadroomLbFt: number;
  maxHeadroomRpm: number;
  overCapBinsCount: number;
  minWotRpmFloor: number;
  isHighRpmTrackBandOnly: boolean;
}

export function enrichInterpolatedDynoPoints(
  points: InterpolatedDynoPoint[],
  acceptedWhpLimit: number
): EnrichedDynoPoint[] {
  return points.map((pt) => {
    const isSpeedMode = pt.wtq_lbft === undefined && pt.rpm < 300;
    const wtq = isSpeedMode ? 0 : pt.wtq_lbft ?? Number(hpToTorqueLbFt(pt.whp, pt.rpm).toFixed(1));
    const wtqLow = isSpeedMode ? 0 : pt.wtq_ci_low ?? Number(hpToTorqueLbFt(pt.whp_ci_low, pt.rpm).toFixed(1));
    const wtqHigh = isSpeedMode ? 0 : pt.wtq_ci_high ?? Number(hpToTorqueLbFt(pt.whp_ci_high, pt.rpm).toFixed(1));
    const ctq = isSpeedMode ? 0 : pt.ctq_lbft ?? Number(hpToTorqueLbFt(pt.bhp, pt.rpm).toFixed(1));
    const capWtq = isSpeedMode ? 0 : Number(hpToTorqueLbFt(acceptedWhpLimit, pt.rpm).toFixed(1));
    const deltaWhp = Number((acceptedWhpLimit - pt.whp).toFixed(1));
    const deltaWtq = isSpeedMode ? 0 : Number((capWtq - wtq).toFixed(1));

    return {
      rpm: pt.rpm,
      p_spec_w_kg: pt.p_spec_w_kg,
      whp: pt.whp,
      whp_ci_low: pt.whp_ci_low,
      whp_ci_high: pt.whp_ci_high,
      bhp: pt.bhp,
      wtq_lbft: wtq,
      wtq_ci_low: wtqLow,
      wtq_ci_high: wtqHigh,
      ctq_lbft: ctq,
      cap_whp: acceptedWhpLimit,
      cap_wtq_lbft: capWtq,
      delta_whp_to_cap: deltaWhp,
      delta_wtq_to_cap: deltaWtq,
      headroomBand: [wtq, Math.max(wtq, capWtq)],
      overCapBand: !isSpeedMode && wtq > capWtq ? [capWtq, wtq] : null,
    };
  });
}

export function enrichDynoBins(
  bins: DynoBinPoint[],
  acceptedWhpLimit: number
): EnrichedBinPoint[] {
  return bins.map((b) => {
    const isSpeedMode = b.wtq_lbft === undefined && b.rpm < 300;
    const wtq = isSpeedMode ? 0 : b.wtq_lbft ?? Number(hpToTorqueLbFt(b.whp, b.rpm).toFixed(1));
    const wtqLow = isSpeedMode ? 0 : b.wtq_ci_low ?? Number(hpToTorqueLbFt(b.whp_ci_low, b.rpm).toFixed(1));
    const wtqHigh = isSpeedMode ? 0 : b.wtq_ci_high ?? Number(hpToTorqueLbFt(b.whp_ci_high, b.rpm).toFixed(1));
    const ctq = isSpeedMode ? 0 : b.ctq_lbft ?? Number(hpToTorqueLbFt(b.bhp, b.rpm).toFixed(1));
    const g3Tq = isSpeedMode
      ? null
      : b.gear3_wtq !== undefined
      ? b.gear3_wtq
      : b.gear3_whp !== null
      ? Number(hpToTorqueLbFt(b.gear3_whp, b.rpm).toFixed(1))
      : null;
    const g4Tq = isSpeedMode
      ? null
      : b.gear4_wtq !== undefined
      ? b.gear4_wtq
      : b.gear4_whp !== null
      ? Number(hpToTorqueLbFt(b.gear4_whp, b.rpm).toFixed(1))
      : null;
    const g5Tq = isSpeedMode
      ? null
      : b.gear5_wtq !== undefined
      ? b.gear5_wtq
      : b.gear5_whp !== null
      ? Number(hpToTorqueLbFt(b.gear5_whp, b.rpm).toFixed(1))
      : null;
    const capWtq = isSpeedMode ? 0 : Number(hpToTorqueLbFt(acceptedWhpLimit, b.rpm).toFixed(1));

    return {
      ...b,
      wtq_lbft: wtq,
      wtq_ci_low: wtqLow,
      wtq_ci_high: wtqHigh,
      ctq_lbft: ctq,
      gear3_wtq: g3Tq,
      gear4_wtq: g4Tq,
      gear5_wtq: g5Tq,
      cap_whp: acceptedWhpLimit,
      cap_wtq_lbft: capWtq,
      delta_whp_to_cap: Number((acceptedWhpLimit - b.whp).toFixed(1)),
      delta_wtq_to_cap: isSpeedMode ? 0 : Number((capWtq - wtq).toFixed(1)),
    };
  });
}

export function computeTeamTorqueSummary(
  data: AnalysisResponse,
  acceptedWhpLimit: number,
  corrScale = 1.0
): TeamTorqueSummary {
  const scaledSourceBins: DynoBinPoint[] =
    corrScale === 1.0
      ? data.dyno_bins
      : data.dyno_bins.map((b) => ({
          ...b,
          whp: Number((b.whp * corrScale).toFixed(1)),
          whp_ci_low: Number((b.whp_ci_low * corrScale).toFixed(1)),
          whp_ci_high: Number((b.whp_ci_high * corrScale).toFixed(1)),
          bhp: Number((b.bhp * corrScale).toFixed(1)),
          wtq_lbft:
            b.wtq_lbft !== undefined ? Number((b.wtq_lbft * corrScale).toFixed(1)) : undefined,
          wtq_ci_low:
            b.wtq_ci_low !== undefined ? Number((b.wtq_ci_low * corrScale).toFixed(1)) : undefined,
          wtq_ci_high:
            b.wtq_ci_high !== undefined
              ? Number((b.wtq_ci_high * corrScale).toFixed(1))
              : undefined,
          ctq_lbft:
            b.ctq_lbft !== undefined ? Number((b.ctq_lbft * corrScale).toFixed(1)) : undefined,
          gear3_whp: b.gear3_whp !== null ? Number((b.gear3_whp * corrScale).toFixed(1)) : null,
          gear4_whp: b.gear4_whp !== null ? Number((b.gear4_whp * corrScale).toFixed(1)) : null,
          gear5_whp: b.gear5_whp !== null ? Number((b.gear5_whp * corrScale).toFixed(1)) : null,
          gear3_wtq:
            b.gear3_wtq !== undefined && b.gear3_wtq !== null
              ? Number((b.gear3_wtq * corrScale).toFixed(1))
              : undefined,
          gear4_wtq:
            b.gear4_wtq !== undefined && b.gear4_wtq !== null
              ? Number((b.gear4_wtq * corrScale).toFixed(1))
              : undefined,
          gear5_wtq:
            b.gear5_wtq !== undefined && b.gear5_wtq !== null
              ? Number((b.gear5_wtq * corrScale).toFixed(1))
              : undefined,
        }));

  const bins = enrichDynoBins(scaledSourceBins, acceptedWhpLimit);
  const populated = bins.filter((b) => b.sample_count >= 5);
  const pool = populated.length > 0 ? populated : bins;

  let peakTqBin = pool[0];
  for (const b of pool) {
    if (b.wtq_lbft > (peakTqBin?.wtq_lbft ?? -Infinity)) {
      peakTqBin = b;
    }
  }

  // Active WOT powerband / midrange span (5,250 - 7,000 RPM or full pool if narrower)
  const midPool = pool.filter((b) => b.rpm >= 5250 && b.rpm <= 7000);
  const evalPool = midPool.length >= 2 ? midPool : pool;

  const avgWtq =
    evalPool.length > 0
      ? evalPool.reduce((acc, b) => acc + b.wtq_lbft, 0) / evalPool.length
      : 0;
  const avgCapWtq =
    evalPool.length > 0
      ? evalPool.reduce((acc, b) => acc + b.cap_wtq_lbft, 0) / evalPool.length
      : 1;

  let bestHeadroomBin = evalPool[0];
  for (const b of evalPool) {
    if (b.delta_wtq_to_cap > (bestHeadroomBin?.delta_wtq_to_cap ?? -Infinity)) {
      bestHeadroomBin = b;
    }
  }

  const overCapBinsCount = pool.filter((b) => b.whp > acceptedWhpLimit + 0.4).length;
  const peakWhp = Number((data.compliance.peak_whp * corrScale).toFixed(1));
  const whpMargin = Number((acceptedWhpLimit - peakWhp).toFixed(1));

  const isGpsOnly = Boolean(data.gps_only_mode);
  const minMidRpm = evalPool[0]?.rpm ?? (isGpsOnly ? 65 : 5250);
  const maxMidRpm = evalPool[evalPool.length - 1]?.rpm ?? (isGpsOnly ? 105 : 7000);
  const minWotRpmFloor = pool[0] ? (isGpsOnly ? pool[0].rpm : Math.max(1000, pool[0].rpm - 125)) : 4750;
  const resolvedPeakWtqRpm = peakTqBin ? peakTqBin.rpm : data.compliance.peak_rpm;
  const isHighRpmTrackBandOnly = !isGpsOnly && (minWotRpmFloor >= 5500 || resolvedPeakWtqRpm >= 6250);

  return {
    acceptedWhpLimit,
    peakWhp,
    peakWhpRpm: data.compliance.peak_rpm,
    whpMarginToLimit: whpMargin,
    isWithinLimit: whpMargin >= -0.4,
    peakWtqLbFt: !isGpsOnly && peakTqBin ? peakTqBin.wtq_lbft : 0,
    peakWtqCiHalf:
      !isGpsOnly && peakTqBin
        ? Number(((peakTqBin.wtq_ci_high - peakTqBin.wtq_lbft) || 0).toFixed(1))
        : 0,
    peakWtqRpm: resolvedPeakWtqRpm,
    peakCrankTqLbFt: !isGpsOnly && peakTqBin ? peakTqBin.ctq_lbft : 0,
    midrangeAvgWtqLbFt: isGpsOnly ? 0 : Number(avgWtq.toFixed(1)),
    midrangeSpanLabel: isGpsOnly
      ? `${minMidRpm}–${maxMidRpm} mph`
      : `${minMidRpm.toLocaleString()}–${maxMidRpm.toLocaleString()} RPM`,
    torqueEnvelopeUtilizationPct: isGpsOnly
      ? 0
      : Number(Math.min(100, Math.max(0, (avgWtq / Math.max(avgCapWtq, 1)) * 100)).toFixed(1)),
    maxHeadroomLbFt: bestHeadroomBin ? Math.max(0, bestHeadroomBin.delta_wtq_to_cap) : 0,
    maxHeadroomRpm: bestHeadroomBin ? bestHeadroomBin.rpm : minMidRpm,
    overCapBinsCount,
    minWotRpmFloor,
    isHighRpmTrackBandOnly,
  };
}
