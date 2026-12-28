import {
  getCorrectionModeMeta,
  getCorrectionScale,
  resolveCorrectionFactor,
} from './exportDynoCsv';
import {
  computeTeamTorqueSummary,
  enrichDynoBins,
  enrichInterpolatedDynoPoints,
  hpToTorqueLbFt,
} from './torquePhysics';
import type {
  AnalysisResponse,
  CorrectionDisplayMode,
  InterpolatedDynoPoint,
  PinnedBaselineRun,
} from './types';

export interface DynoSheetPdfOptions {
  data: AnalysisResponse;
  correctionMode: CorrectionDisplayMode;
  teamTorqueMode?: boolean;
  acceptedWhpLimit?: number;
  pinnedBaseline?: PinnedBaselineRun | null;
}

export type DirectEmailProviderKind = 'brevo_api' | 'smtp_backend' | 'resend_backend';

export interface DirectEmailSenderConfig {
  provider: DirectEmailProviderKind;
  senderEmail: string;
  senderName: string;
  apiKey: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
}

const DIRECT_EMAIL_CONFIG_STORAGE_KEY = 'trackdyno_direct_email_config_v1';

const ENV_BREVO_KEY = (
  (import.meta.env.VITE_BREVO_API_KEY as string | undefined) || ''
).trim();
const ENV_SENDER_EMAIL = (
  (import.meta.env.VITE_SENDER_EMAIL as string | undefined) || ''
).trim();
const ENV_SENDER_NAME = (
  (import.meta.env.VITE_SENDER_NAME as string | undefined) || 'LapDyno Virtual Dyno'
).trim();

export function loadDirectEmailConfig(): DirectEmailSenderConfig {
  const fallback: DirectEmailSenderConfig = {
    provider: 'brevo_api',
    senderEmail: ENV_SENDER_EMAIL,
    senderName: ENV_SENDER_NAME || 'LapDyno Virtual Dyno',
    apiKey: ENV_BREVO_KEY,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 465,
    smtpUser: ENV_SENDER_EMAIL,
    smtpPass: '',
  };
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(DIRECT_EMAIL_CONFIG_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DirectEmailSenderConfig>;
    const rawSender = (parsed.senderName ?? fallback.senderName).trim();
    return {
      provider:
        parsed.provider === 'smtp_backend' || parsed.provider === 'resend_backend'
          ? parsed.provider
          : 'brevo_api',
      senderEmail: (parsed.senderEmail ?? fallback.senderEmail).trim(),
      senderName:
        !rawSender || rawSender === 'TrackDyno Virtual Dyno'
          ? 'LapDyno Virtual Dyno'
          : rawSender,
      apiKey: (parsed.apiKey ?? fallback.apiKey).trim(),
      smtpHost: (parsed.smtpHost ?? fallback.smtpHost).trim() || 'smtp.gmail.com',
      smtpPort: Number(parsed.smtpPort) || 465,
      smtpUser: (parsed.smtpUser ?? fallback.smtpUser).trim(),
      smtpPass: parsed.smtpPass ?? fallback.smtpPass,
    };
  } catch {
    return fallback;
  }
}

export function saveDirectEmailConfig(cfg: DirectEmailSenderConfig): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(DIRECT_EMAIL_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors
  }
}

export function isDirectEmailConfigured(cfg: DirectEmailSenderConfig): boolean {
  if (cfg.provider === 'brevo_api' || cfg.provider === 'resend_backend') {
    return Boolean(cfg.apiKey.trim() && isValidEmailAddress(cfg.senderEmail));
  }
  if (cfg.provider === 'smtp_backend') {
    return Boolean(
      cfg.smtpHost.trim() &&
        cfg.smtpPort > 0 &&
        cfg.smtpUser.trim() &&
        cfg.smtpPass.trim() &&
        isValidEmailAddress(cfg.senderEmail || cfg.smtpUser)
    );
  }
  return false;
}

export function isValidEmailAddress(raw: string): boolean {
  const s = raw.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
}

export function buildSafeDynoPdfFilename(
  data: AnalysisResponse,
  teamTorqueMode = false
): string {
  const safeCar = (data.chassis.name || 'Vehicle')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  const prefix = teamTorqueMode ? 'LapDyno_TeamSetup' : 'LapDyno_DynoSheet';
  const sid = (data.session_id || 'run').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  return `${prefix}_${safeCar || 'Car'}_LD-${sid}.pdf`;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Escapes text into a PDF 1.4 WinAnsiEncoding string literal `(...)`.
 */
function pdfTextLiteral(raw: string): string {
  let out = '(';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    const ch = raw[i];
    if (ch === '\\') out += '\\\\';
    else if (ch === '(') out += '\\(';
    else if (ch === ')') out += '\\)';
    else if (code === 0x2022) out += '\\225'; // •
    else if (code === 0x2013) out += '\\226'; // –
    else if (code === 0x2014) out += '\\227'; // —
    else if (code === 0x00b0) out += '\\260'; // °
    else if (code === 0x00b1) out += '\\261'; // ±
    else if (code === 0x00b2) out += '\\262'; // ²
    else if (code === 0x00d7) out += '\\327'; // ×
    else if (code >= 32 && code <= 126) out += ch;
    else if (code >= 160 && code <= 255) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      out += ' ';
    }
  }
  out += ')';
  return out;
}

function truncateText(str: string, maxChars: number): string {
  if (str.length <= maxChars) return str;
  return `${str.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function estimateHelveticaWidth(str: string, fontSize: number, bold = false): number {
  const avgFactor = bold ? 0.545 : 0.515;
  let units = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if ('il.,:;!| '.includes(c)) units += 0.28;
    else if ('mwMW@#%&'.includes(c)) units += 0.82;
    else if (c >= 'A' && c <= 'Z') units += 0.66;
    else units += avgFactor;
  }
  return units * fontSize;
}

/**
 * Generates a crisp, self-contained single-page US Letter (612 x 792 pt) Vector PDF 1.4 dyno sheet
 * (~22 KB) including the WHP & Wheel Torque curve chart, 95% confidence band, KPI cards, and RPM table.
 */
export function generateDynoSheetPdfBytes(opts: DynoSheetPdfOptions): Uint8Array<ArrayBuffer> {
  const {
    data,
    correctionMode,
    teamTorqueMode = false,
    acceptedWhpLimit = Math.round(data.compliance.peak_whp),
    pinnedBaseline = null,
  } = opts;

  const { compliance, chassis, dyno_bins, dyno_smooth_50rpm, anticheat_gates } = data;
  const corrScale = getCorrectionScale(compliance, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const activeCf =
    correctionMode === 'uncorrected' ? 1.0 : resolveCorrectionFactor(compliance, correctionMode);
  const baseCorrScale = pinnedBaseline ? getCorrectionScale(pinnedBaseline, correctionMode) : 1.0;

  const isGpsOnly = Boolean(data.gps_only_mode);
  const scaledSmooth: InterpolatedDynoPoint[] = dyno_smooth_50rpm.map((pt) => ({
    ...pt,
    whp: Number((pt.whp * corrScale).toFixed(1)),
    whp_ci_low: Number((pt.whp_ci_low * corrScale).toFixed(1)),
    whp_ci_high: Number((pt.whp_ci_high * corrScale).toFixed(1)),
    bhp: Number((pt.bhp * corrScale).toFixed(1)),
    wtq_lbft: pt.wtq_lbft !== undefined ? Number((pt.wtq_lbft * corrScale).toFixed(1)) : undefined,
    wtq_ci_low:
      pt.wtq_ci_low !== undefined ? Number((pt.wtq_ci_low * corrScale).toFixed(1)) : undefined,
    wtq_ci_high:
      pt.wtq_ci_high !== undefined ? Number((pt.wtq_ci_high * corrScale).toFixed(1)) : undefined,
    ctq_lbft: pt.ctq_lbft !== undefined ? Number((pt.ctq_lbft * corrScale).toFixed(1)) : undefined,
  }));
  const enrichedSmooth = enrichInterpolatedDynoPoints(scaledSmooth, acceptedWhpLimit);

  const scaledBins = dyno_bins.map((b) => ({
    ...b,
    whp: Number((b.whp * corrScale).toFixed(1)),
    whp_ci_low: Number((b.whp_ci_low * corrScale).toFixed(1)),
    whp_ci_high: Number((b.whp_ci_high * corrScale).toFixed(1)),
    bhp: Number((b.bhp * corrScale).toFixed(1)),
    wtq_lbft: b.wtq_lbft !== undefined ? Number((b.wtq_lbft * corrScale).toFixed(1)) : undefined,
    wtq_ci_low:
      b.wtq_ci_low !== undefined ? Number((b.wtq_ci_low * corrScale).toFixed(1)) : undefined,
    wtq_ci_high:
      b.wtq_ci_high !== undefined ? Number((b.wtq_ci_high * corrScale).toFixed(1)) : undefined,
    ctq_lbft: b.ctq_lbft !== undefined ? Number((b.ctq_lbft * corrScale).toFixed(1)) : undefined,
  }));
  const enrichedBins = enrichDynoBins(scaledBins, acceptedWhpLimit);
  const tqSummary = computeTeamTorqueSummary(data, acceptedWhpLimit, corrScale);

  const dispPeakWhp = Number((compliance.peak_whp * corrScale).toFixed(1));
  const dispPeakBhp = Math.round(
    dispPeakWhp / Math.max(1.0 - chassis.drivetrain_loss_pct / 100.0, 0.5)
  );
  const dispAvgWhp = Number((compliance.nasa_6pt_whp * corrScale).toFixed(1));

  const W = 612;
  const H = 792;
  const yTop = (t: number) => Number((H - t).toFixed(2));

  const ops: string[] = [];
  const setFillRgb = (r: number, g: number, b: number) =>
    ops.push(`${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} rg`);
  const setStrokeRgb = (r: number, g: number, b: number) =>
    ops.push(`${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} RG`);
  const fillRectTop = (x: number, top: number, w: number, h: number) =>
    ops.push(`${x.toFixed(2)} ${yTop(top + h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  const strokeRectTop = (x: number, top: number, w: number, h: number, lw = 0.75) =>
    ops.push(
      `${lw.toFixed(2)} w ${x.toFixed(2)} ${yTop(top + h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(
        2
      )} re S`
    );
  const drawLineTop = (x1: number, t1: number, x2: number, t2: number, lw = 0.75) =>
    ops.push(
      `${lw.toFixed(2)} w ${x1.toFixed(2)} ${yTop(t1).toFixed(2)} m ${x2.toFixed(2)} ${yTop(
        t2
      ).toFixed(2)} l S`
    );
  const drawTextTop = (
    text: string,
    x: number,
    baselineTop: number,
    font: 'F1' | 'F2' | 'F3',
    size: number,
    rgb: [number, number, number]
  ) => {
    setFillRgb(rgb[0], rgb[1], rgb[2]);
    ops.push(
      `BT /${font} ${size.toFixed(1)} Tf ${x.toFixed(2)} ${yTop(baselineTop).toFixed(
        2
      )} Td ${pdfTextLiteral(text)} Tj ET`
    );
  };
  const drawRightTextTop = (
    text: string,
    rightX: number,
    baselineTop: number,
    font: 'F1' | 'F2' | 'F3',
    size: number,
    rgb: [number, number, number]
  ) => {
    const w =
      font === 'F3'
        ? text.length * size * 0.6
        : estimateHelveticaWidth(text, size, font === 'F2');
    drawTextTop(text, rightX - w, baselineTop, font, size, rgb);
  };

  // White page background
  setFillRgb(255, 255, 255);
  fillRectTop(0, 0, W, H);

  const L = 32;
  const R = 580;
  const CW = R - L; // 548 pt

  // 1. Top Dark Masthead Banner (top = 24..72)
  setFillRgb(15, 23, 42);
  fillRectTop(L, 24, CW, 48);
  setFillRgb(245, 158, 11);
  fillRectTop(L, 24, 4.5, 48);

  const sheetTitle = teamTorqueMode
    ? 'LAPDYNO BETA — WHEEL HP & TORQUE CAP CALIBRATION SHEET'
    : 'LAPDYNO BETA — VIRTUAL CHASSIS DYNAMOMETER SHEET';
  drawTextTop(sheetTitle, L + 14, 42, 'F2', 11.2, [248, 250, 252]);

  const carTrackSub = truncateText(
    `${chassis.name}  •  ${data.track_name}  •  ${data.session_label}`,
    86
  );
  drawTextTop(carTrackSub, L + 14, 58, 'F1', 8.5, [203, 213, 225]);

  const nowDate = new Date().toISOString().slice(0, 10);
  drawRightTextTop(
    `ID: LD-${(data.session_id || 'SESSION').toUpperCase()}  •  ${nowDate}`,
    R - 12,
    41,
    'F3',
    7.8,
    [245, 158, 11]
  );
  drawRightTextTop(
    `${modeMeta.fullName} (${activeCf.toFixed(4)}x)`,
    R - 12,
    58,
    'F3',
    7.8,
    [148, 163, 184]
  );

  // 2. Four Headline KPI Cards (top = 80..134)
  const cardGap = 8;
  const cardW = (CW - cardGap * 3) / 4;
  const cardTop = 80;
  const cardH = 54;

  const kpiCards: {
    label: string;
    big: string;
    bigColor: [number, number, number];
    sub: string;
    accent: [number, number, number];
  }[] = [
    {
      label: `PEAK WHEEL HP (${modeMeta.shortLabel})`,
      big: `${dispPeakWhp.toFixed(1)} WHP`,
      bigColor: [185, 28, 28],
      sub: isGpsOnly
        ? `@ ${compliance.peak_rpm} mph  •  ~${dispPeakBhp} BHP`
        : `@ ${compliance.peak_rpm.toLocaleString()} RPM  •  ~${dispPeakBhp} BHP`,
      accent: [220, 38, 38],
    },
    {
      label: isGpsOnly ? 'DYNO MODE' : `PEAK WHEEL TORQUE (${modeMeta.shortLabel})`,
      big: isGpsOnly ? 'GPS Speed' : `${tqSummary.peakWtqLbFt.toFixed(1)} lb-ft`,
      bigColor: [3, 105, 161],
      sub: isGpsOnly
        ? `${data.sample_rate_hz} Hz Road-Load Curve`
        : `@ ${tqSummary.peakWtqRpm.toLocaleString()} RPM  •  ~${Math.round(tqSummary.peakCrankTqLbFt)} lb-ft crank`,
      accent: [2, 132, 199],
    },
    {
      label: `POWERBAND AVG (${modeMeta.shortLabel})`,
      big: `${dispAvgWhp.toFixed(1)} WHP`,
      bigColor: [15, 23, 42],
      sub: `Peak Spec: ${(compliance.peak_spec_w_kg * corrScale).toFixed(1)} W/kg`,
      accent: [71, 85, 105],
    },
    {
      label: 'WEIGHT • AERO • WEATHER',
      big: `${Math.round(compliance.scale_weight_lbs).toLocaleString()} lbs`,
      bigColor: [15, 23, 42],
      sub: `CdA ${data.fitted_cda_m2.toFixed(3)} m² • ${compliance.ambient_temp_f.toFixed(0)}°F, ${compliance.baro_inhg.toFixed(2)}"`,
      accent: [16, 185, 129],
    },
  ];

  kpiCards.forEach((kc, idx) => {
    const cx = L + idx * (cardW + cardGap);
    setFillRgb(248, 250, 252);
    fillRectTop(cx, cardTop, cardW, cardH);
    setStrokeRgb(203, 213, 225);
    strokeRectTop(cx, cardTop, cardW, cardH, 0.7);
    setFillRgb(kc.accent[0], kc.accent[1], kc.accent[2]);
    fillRectTop(cx, cardTop, cardW, 2.5);

    drawTextTop(kc.label, cx + 7, cardTop + 13, 'F2', 6.8, [100, 116, 139]);
    drawTextTop(kc.big, cx + 7, cardTop + 32, 'F2', 13.0, kc.bigColor);
    drawTextTop(truncateText(kc.sub, 36), cx + 7, cardTop + 46, 'F1', 6.9, [71, 85, 105]);
  });

  // 3. Vector WHP & Wheel Torque Dyno Chart (top = 142..366)
  const chartBoxTop = 142;
  const chartBoxH = 224;
  setFillRgb(255, 255, 255);
  fillRectTop(L, chartBoxTop, CW, chartBoxH);
  setStrokeRgb(203, 213, 225);
  strokeRectTop(L, chartBoxTop, CW, chartBoxH, 0.75);

  drawTextTop(
    isGpsOnly
      ? 'Wheel Horsepower vs. Road Speed (MPH)'
      : 'Wheel Horsepower (WHP) & Wheel Torque (lb-ft) vs. Engine Speed (RPM)',
    L + 10,
    chartBoxTop + 14,
    'F2',
    8.2,
    [15, 23, 42]
  );

  // Legend top-right
  setFillRgb(220, 38, 38);
  fillRectTop(R - 178, chartBoxTop + 8.5, 9, 3);
  drawTextTop(`WHP (${modeMeta.shortLabel})`, R - 166, chartBoxTop + 13, 'F2', 7.0, [185, 28, 28]);
  if (!isGpsOnly) {
    setFillRgb(2, 132, 199);
    fillRectTop(R - 104, chartBoxTop + 8.5, 9, 3);
    drawTextTop('Torque (lb-ft)', R - 92, chartBoxTop + 13, 'F2', 7.0, [3, 105, 161]);
  }
  setFillRgb(253, 230, 138);
  fillRectTop(R - 42, chartBoxTop + 7, 8, 6);
  drawTextTop('95% CI', R - 31, chartBoxTop + 13, 'F1', 6.8, [100, 116, 139]);

  const pts = enrichedSmooth;
  if (pts.length >= 2) {
    const px0 = L + 34;
    const px1 = isGpsOnly ? R - 16 : R - 34;
    const pw = px1 - px0;
    const pt0 = chartBoxTop + 24;
    const pt1 = chartBoxTop + chartBoxH - 22;
    const ph = pt1 - pt0;

    const minRpm = pts[0].rpm;
    const maxRpm = Math.max(minRpm + (isGpsOnly ? 10 : 250), pts[pts.length - 1].rpm);
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const p of pts) {
      minVal = Math.min(minVal, p.whp_ci_low, p.whp, isGpsOnly ? p.whp : p.wtq_lbft);
      maxVal = Math.max(maxVal, p.whp_ci_high, p.whp, isGpsOnly ? p.whp : p.wtq_lbft);
      if (teamTorqueMode && !isGpsOnly) {
        minVal = Math.min(minVal, p.cap_wtq_lbft);
        maxVal = Math.max(maxVal, p.cap_wtq_lbft, acceptedWhpLimit * 1.04);
      }
    }
    if (pinnedBaseline) {
      for (const bp of pinnedBaseline.dyno_smooth_50rpm) {
        if (bp.rpm >= minRpm && bp.rpm <= maxRpm) {
          const bWhp = bp.whp * baseCorrScale;
          const bWtq = isGpsOnly
            ? bWhp
            : bp.wtq_lbft !== undefined
              ? bp.wtq_lbft * baseCorrScale
              : hpToTorqueLbFt(bWhp, bp.rpm);
          minVal = Math.min(minVal, bWhp, bWtq);
          maxVal = Math.max(maxVal, bWhp, bWtq);
        }
      }
    }

    const yFloor = Math.max(0, Math.floor((minVal - 15) / 20) * 20);
    const yCeil = Math.max(yFloor + 40, Math.ceil((maxVal + 15) / 20) * 20);
    const xOf = (rpm: number) => px0 + ((rpm - minRpm) / Math.max(maxRpm - minRpm, 1)) * pw;
    const tOf = (val: number) => {
      const clamped = Math.max(yFloor, Math.min(yCeil, val));
      return pt1 - ((clamped - yFloor) / Math.max(yCeil - yFloor, 1)) * ph;
    };

    // Plot background
    setFillRgb(252, 253, 255);
    fillRectTop(px0, pt0, pw, ph);

    // 95% Confidence Interval Polygon
    setFillRgb(254, 243, 199);
    const ciCoords: string[] = [];
    pts.forEach((p, idx) => {
      const x = xOf(p.rpm).toFixed(2);
      const y = yTop(tOf(p.whp_ci_high)).toFixed(2);
      ciCoords.push(`${x} ${y} ${idx === 0 ? 'm' : 'l'}`);
    });
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      ciCoords.push(`${xOf(p.rpm).toFixed(2)} ${yTop(tOf(p.whp_ci_low)).toFixed(2)} l`);
    }
    ciCoords.push('h f');
    ops.push(ciCoords.join(' '));

    // Horizontal Y gridlines & axis labels
    const ySteps = 5;
    for (let i = 0; i <= ySteps; i++) {
      const val = Math.round(yFloor + ((yCeil - yFloor) * i) / ySteps);
      const ty = tOf(val);
      setStrokeRgb(226, 232, 240);
      drawLineTop(px0, ty, px1, ty, 0.5);
      drawRightTextTop(String(val), px0 - 4, ty + 2.5, 'F3', 6.8, [100, 116, 139]);
      if (!isGpsOnly) {
        drawTextTop(String(val), px1 + 4, ty + 2.5, 'F3', 6.8, [3, 105, 161]);
      }
    }

    // Vertical X gridlines & RPM/MPH labels
    const xSpan = Math.max(1, maxRpm - minRpm);
    const tickStep = isGpsOnly
      ? Math.max(10, Math.ceil(xSpan / 100) * 10)
      : Math.max(500, Math.ceil(xSpan / 5000) * 500);
    const firstTick = Math.ceil(minRpm / tickStep) * tickStep;
    for (let r = firstTick; r <= maxRpm; r += tickStep) {
      const tx = xOf(r);
      setStrokeRgb(226, 232, 240);
      drawLineTop(tx, pt0, tx, pt1, 0.5);
      const lbl = isGpsOnly ? `${r} mph` : r.toLocaleString();
      const halfW = (lbl.length * 6.8 * 0.6) / 2;
      drawTextTop(lbl, tx - halfW, pt1 + 11, 'F3', 6.8, [100, 116, 139]);
    }

    // 5,252 RPM crossover dashed vertical line
    if (!isGpsOnly && minRpm <= 5252 && maxRpm >= 5252) {
      const x5252 = xOf(5252);
      ops.push('[2.5 2.5] 0 d');
      setStrokeRgb(148, 163, 184);
      drawLineTop(x5252, pt0, x5252, pt1, 0.65);
      ops.push('[] 0 d');
      drawTextTop('5,252', x5252 + 2.5, pt0 + 9, 'F3', 6.2, [100, 116, 139]);
    }

    // Optional Pinned Baseline WHP Curve
    if (pinnedBaseline) {
      const overlap = pinnedBaseline.dyno_smooth_50rpm.filter(
        (bp) => bp.rpm >= minRpm && bp.rpm <= maxRpm
      );
      if (overlap.length >= 2) {
        ops.push('[3 2.5] 0 d');
        setStrokeRgb(100, 116, 139);
        ops.push('1.10 w');
        const bCmds = overlap.map(
          (bp, idx) =>
            `${xOf(bp.rpm).toFixed(2)} ${yTop(tOf(bp.whp * baseCorrScale)).toFixed(2)} ${
              idx === 0 ? 'm' : 'l'
            }`
        );
        bCmds.push('S');
        ops.push(bCmds.join(' '));
        ops.push('[] 0 d');
      }
    }

    // Wheel Torque Curve (blue)
    if (!isGpsOnly) {
      setStrokeRgb(2, 132, 199);
      ops.push('1.65 w 1 J 1 j');
      const tqCmds = pts.map(
        (p, idx) => `${xOf(p.rpm).toFixed(2)} ${yTop(tOf(p.wtq_lbft)).toFixed(2)} ${idx === 0 ? 'm' : 'l'}`
      );
      tqCmds.push('S');
      ops.push(tqCmds.join(' '));
    }

    // Wheel Horsepower Curve (crimson/amber-red)
    setStrokeRgb(220, 38, 38);
    ops.push('1.95 w 1 J 1 j');
    const hpCmds = pts.map(
      (p, idx) => `${xOf(p.rpm).toFixed(2)} ${yTop(tOf(p.whp)).toFixed(2)} ${idx === 0 ? 'm' : 'l'}`
    );
    hpCmds.push('S');
    ops.push(hpCmds.join(' '));

    // Plot border
    setStrokeRgb(148, 163, 184);
    strokeRectTop(px0, pt0, pw, ph, 0.75);

    // Peak WHP marker dot
    const pkX = xOf(Math.max(minRpm, Math.min(maxRpm, compliance.peak_rpm)));
    const pkT = tOf(dispPeakWhp);
    setFillRgb(220, 38, 38);
    fillRectTop(pkX - 2.4, pkT - 2.4, 4.8, 4.8);

    if (!isGpsOnly && tqSummary.peakWtqRpm >= minRpm && tqSummary.peakWtqRpm <= maxRpm) {
      const tqX = xOf(tqSummary.peakWtqRpm);
      const tqT = tOf(tqSummary.peakWtqLbFt);
      setFillRgb(2, 132, 199);
      fillRectTop(tqX - 2.2, tqT - 2.2, 4.4, 4.4);
    }
  }

  // 4. Session & Integrity Metadata Strip (top = 372..396)
  const metaStripTop = 372;
  setFillRgb(241, 245, 249);
  fillRectTop(L, metaStripTop, CW, 22);
  setStrokeRgb(203, 213, 225);
  strokeRectTop(L, metaStripTop, CW, 22, 0.6);

  const passGates = anticheat_gates.filter((g) => g.status === 'PASS').length;
  const windShort =
    data.wind_applied_mph && data.wind_applied_mph > 0.1
      ? `${data.wind_applied_mph.toFixed(1)} mph ${data.wind_applied_cardinal || ''}`.trim()
      : 'Calm';
  const metaLine = truncateText(
    `Logger: ${data.detected_platform} (${data.sample_rate_hz} Hz)  |  Laps: ${data.flying_laps_count} flying (${data.wot_samples.toLocaleString()} WOT pts)  |  Crr: ${(data.crr_used ?? 0.0195).toFixed(4)}  |  Wind: ${windShort}  |  Integrity: ${passGates}/${anticheat_gates.length} Gates PASS`,
    142
  );
  drawTextTop(metaLine, L + 8, metaStripTop + 14, 'F1', 7.0, [51, 65, 85]);

  // 5. Reconstructed 250-RPM (or MPH) Schedule Table (top = 404..728)
  const tblTop = 404;
  drawTextTop(
    isGpsOnly
      ? 'Reconstructed 5-MPH Wheel Horsepower Schedule'
      : 'Reconstructed 250-RPM Wheel Horsepower & Torque Schedule',
    L,
    tblTop + 9,
    'F2',
    8.5,
    [15, 23, 42]
  );

  const headerTop = tblTop + 15;
  const rowH = 15.2;
  const maxRows = 18;
  const rowsToRender =
    enrichedBins.length <= maxRows
      ? enrichedBins
      : Array.from({ length: maxRows }, (_, i) =>
          enrichedBins[Math.round((i * (enrichedBins.length - 1)) / (maxRows - 1))]
        );

  const cols: { label: string; w: number; align: 'left' | 'right' }[] = [
    { label: isGpsOnly ? 'Speed' : 'Engine RPM', w: 76, align: 'left' },
    { label: `Wheel HP (${modeMeta.shortLabel})`, w: 84, align: 'right' },
    { label: '95% CI Band', w: 98, align: 'right' },
    { label: isGpsOnly ? 'Mode' : 'Wheel Torque', w: 84, align: 'right' },
    { label: 'Est. Crank BHP', w: 80, align: 'right' },
    { label: 'Spec (W/kg)', w: 70, align: 'right' },
    { label: 'Samples', w: 56, align: 'right' },
  ];

  // Table header background
  setFillRgb(15, 23, 42);
  fillRectTop(L, headerTop, CW, rowH + 1);
  let curX = L;
  for (const col of cols) {
    if (col.align === 'left') {
      drawTextTop(col.label, curX + 6, headerTop + 10.8, 'F2', 7.1, [248, 250, 252]);
    } else {
      drawRightTextTop(col.label, curX + col.w - 6, headerTop + 10.8, 'F2', 7.1, [248, 250, 252]);
    }
    curX += col.w;
  }

  rowsToRender.forEach((b, rIdx) => {
    const rTop = headerTop + ( rowH + 1 ) + rIdx * rowH;
    const isPeakRow = b.rpm === compliance.peak_rpm;
    if (isPeakRow) {
      setFillRgb(254, 243, 199);
    } else if (rIdx % 2 === 1) {
      setFillRgb(248, 250, 252);
    } else {
      setFillRgb(255, 255, 255);
    }
    fillRectTop(L, rTop, CW, rowH);
    setStrokeRgb(226, 232, 240);
    drawLineTop(L, rTop + rowH, R, rTop + rowH, 0.45);

    const fontChoice: 'F2' | 'F3' = isPeakRow ? 'F2' : 'F3';
    const textRgb: [number, number, number] = isPeakRow ? [15, 23, 42] : [30, 41, 59];

    const cells = [
      isGpsOnly ? `${b.rpm} mph` : `${b.rpm.toLocaleString()} RPM${isPeakRow ? ' *' : ''}`,
      `${b.whp.toFixed(1)} WHP`,
      `[${b.whp_ci_low.toFixed(1)}, ${b.whp_ci_high.toFixed(1)}]`,
      isGpsOnly ? 'GPS-Only' : `${b.wtq_lbft.toFixed(1)} lb-ft`,
      `${b.bhp.toFixed(1)} BHP`,
      `${(b.p_spec_w_kg * corrScale).toFixed(1)}`,
      String(b.sample_count ?? 0),
    ];

    let cx = L;
    cols.forEach((col, cIdx) => {
      const val = cells[cIdx];
      if (col.align === 'left') {
        drawTextTop(val, cx + 6, rTop + 10.4, fontChoice, 7.2, textRgb);
      } else {
        drawRightTextTop(val, cx + col.w - 6, rTop + 10.4, fontChoice, 7.2, textRgb);
      }
      cx += col.w;
    });
  });

  const totalTblH = rowH + 1 + rowsToRender.length * rowH;
  setStrokeRgb(203, 213, 225);
  strokeRectTop(L, headerTop, CW, totalTblH, 0.65);

  // 6. Beta Disclaimer Footer (top = 746..774)
  drawTextTop(
    'Beta Disclaimer: Generated by LapDyno Beta ("AS IS" for off-track informational use only). All WHP, torque, and drag figures are mathematical estimates',
    L,
    756,
    'F1',
    6.5,
    [100, 116, 139]
  );
  drawTextTop(
    'derived from user-supplied telemetry logs and inputs — not physical roller dynamometer measurements, ECU calibration advice, or sanctioning-body certifications.',
    L,
    766,
    'F1',
    6.5,
    [100, 116, 139]
  );

  // Assemble compliant PDF 1.4 byte stream with exact byte-offset xref table
  const streamContent = ops.join('\n') + '\n';
  const enc = new TextEncoder();
  const streamBytes = enc.encode(streamContent);

  const headerBytes = new Uint8Array([
    0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, // %PDF-1.4\n
    0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a, // binary comment marker
  ]);

  const objects: Uint8Array[] = [
    enc.encode('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'),
    enc.encode('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n'),
    enc.encode(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>\nendobj\n`
    ),
    enc.encode(
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n'
    ),
    enc.encode(
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n'
    ),
    enc.encode(
      '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n'
    ),
  ];

  const obj7Head = enc.encode(`7 0 obj\n<< /Length ${streamBytes.byteLength} >>\nstream\n`);
  const obj7Tail = enc.encode('endstream\nendobj\n');
  const obj7Full = new Uint8Array(obj7Head.byteLength + streamBytes.byteLength + obj7Tail.byteLength);
  obj7Full.set(obj7Head, 0);
  obj7Full.set(streamBytes, obj7Head.byteLength);
  obj7Full.set(obj7Tail, obj7Head.byteLength + streamBytes.byteLength);
  objects.push(obj7Full);

  const offsets: number[] = [];
  let cursor = headerBytes.byteLength;
  for (const obj of objects) {
    offsets.push(cursor);
    cursor += obj.byteLength;
  }

  const xrefOffset = cursor;
  const xrefLines = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
    ...offsets.map((off) => `${String(off).padStart(10, '0')} 00000 n \n`),
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  ];
  const xrefBytes = enc.encode(xrefLines.join(''));

  const totalLen = cursor + xrefBytes.byteLength;
  const finalPdf = new Uint8Array(totalLen);
  let pos = 0;
  finalPdf.set(headerBytes, pos);
  pos += headerBytes.byteLength;
  for (const obj of objects) {
    finalPdf.set(obj, pos);
    pos += obj.byteLength;
  }
  finalPdf.set(xrefBytes, pos);
  return finalPdf;
}

export function downloadDynoSheetPdf(opts: DynoSheetPdfOptions): string {
  const bytes = generateDynoSheetPdfBytes(opts);
  const filename = buildSafeDynoPdfFilename(opts.data, opts.teamTorqueMode);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}

export function buildDynoEmailDefaultSubject(
  data: AnalysisResponse,
  correctionMode: CorrectionDisplayMode
): string {
  const corrScale = getCorrectionScale(data.compliance, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const peakWhp = (data.compliance.peak_whp * corrScale).toFixed(1);
  return `LapDyno Sheet — ${data.chassis.name} (${peakWhp} WHP ${modeMeta.shortLabel})`;
}

export function buildDynoEmailSummaryText(
  data: AnalysisResponse,
  correctionMode: CorrectionDisplayMode,
  personalNote?: string,
  recipientName?: string
): string {
  const c = data.compliance;
  const corrScale = getCorrectionScale(c, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const tq = computeTeamTorqueSummary(data, Math.round(c.peak_whp), corrScale);
  const peakWhp = (c.peak_whp * corrScale).toFixed(1);
  const avgWhp = (c.nasa_6pt_whp * corrScale).toFixed(1);
  const isGpsOnly = Boolean(data.gps_only_mode);

  const lines: string[] = [];
  if (recipientName && recipientName.trim()) {
    lines.push(`Hi ${recipientName.trim()},`, '');
  } else {
    lines.push('Hi,', '');
  }

  if (personalNote && personalNote.trim()) {
    lines.push(personalNote.trim(), '');
  } else {
    lines.push('Attached is your LapDyno Virtual Chassis Dynamometer PDF sheet.', '');
  }

  lines.push(
    `• Vehicle: ${data.chassis.name}`,
    `• Track / Session: ${data.track_name} (${data.flying_laps_count} flying laps, ${data.wot_samples.toLocaleString()} WOT samples)`,
    isGpsOnly
      ? `• Peak Wheel Power: ${peakWhp} WHP @ ${c.peak_rpm} mph (${modeMeta.fullName})`
      : `• Peak Wheel Power: ${peakWhp} WHP @ ${c.peak_rpm.toLocaleString()} RPM (${modeMeta.fullName})`,
    ...(isGpsOnly
      ? []
      : [`• Peak Wheel Torque: ${tq.peakWtqLbFt.toFixed(1)} lb-ft @ ${tq.peakWtqRpm.toLocaleString()} RPM`]),
    `• Powerband Average: ${avgWhp} WHP`,
    `• Test Weight & Aero: ${Math.round(c.scale_weight_lbs).toLocaleString()} lbs • Cd·A ${data.fitted_cda_m2.toFixed(3)} m²`,
    `• Atmosphere: ${c.ambient_temp_f.toFixed(0)}°F, ${c.baro_inhg.toFixed(2)} inHg, ${c.humidity_pct.toFixed(0)}% RH`,
    '',
    '— Generated with LapDyno Beta'
  );
  return lines.join('\n');
}

export function buildDynoEmailHtmlBody(
  data: AnalysisResponse,
  correctionMode: CorrectionDisplayMode,
  personalNote?: string,
  recipientName?: string
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const c = data.compliance;
  const corrScale = getCorrectionScale(c, correctionMode);
  const modeMeta = getCorrectionModeMeta(correctionMode);
  const tq = computeTeamTorqueSummary(data, Math.round(c.peak_whp), corrScale);
  const peakWhp = (c.peak_whp * corrScale).toFixed(1);
  const avgWhp = (c.nasa_6pt_whp * corrScale).toFixed(1);
  const isGpsOnly = Boolean(data.gps_only_mode);
  const greeting = recipientName?.trim() ? `Hi ${esc(recipientName.trim())},` : 'Hi,';
  const intro = personalNote?.trim()
    ? esc(personalNote.trim()).replace(/\n/g, '<br/>')
    : 'Attached is your <strong>LapDyno Virtual Chassis Dynamometer PDF sheet</strong>.';

  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;max-width:600px;line-height:1.5;">
  <p style="margin:0 0 12px;">${greeting}</p>
  <p style="margin:0 0 16px;">${intro}</p>
  <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:14px 16px;margin:0 0 16px;">
    <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:8px;">${esc(data.chassis.name)}</div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <tr><td style="padding:3px 0;color:#475569;">Track / Session</td><td style="padding:3px 0;font-weight:600;text-align:right;">${esc(data.track_name)} (${data.flying_laps_count} laps)</td></tr>
      <tr><td style="padding:3px 0;color:#475569;">Peak Wheel HP (${esc(modeMeta.shortLabel)})</td><td style="padding:3px 0;font-weight:700;color:#b91c1c;text-align:right;">${peakWhp} WHP @ ${isGpsOnly ? `${c.peak_rpm} mph` : `${c.peak_rpm.toLocaleString()} RPM`}</td></tr>
      ${
        isGpsOnly
          ? ''
          : `<tr><td style="padding:3px 0;color:#475569;">Peak Wheel Torque</td><td style="padding:3px 0;font-weight:700;color:#0369a1;text-align:right;">${tq.peakWtqLbFt.toFixed(1)} lb-ft @ ${tq.peakWtqRpm.toLocaleString()} RPM</td></tr>`
      }
      <tr><td style="padding:3px 0;color:#475569;">Powerband Average</td><td style="padding:3px 0;font-weight:600;text-align:right;">${avgWhp} WHP</td></tr>
      <tr><td style="padding:3px 0;color:#475569;">Weight &amp; Aero</td><td style="padding:3px 0;font-family:monospace;text-align:right;">${Math.round(c.scale_weight_lbs).toLocaleString()} lbs &bull; Cd&middot;A ${data.fitted_cda_m2.toFixed(3)} m&sup2;</td></tr>
      <tr><td style="padding:3px 0;color:#475569;">Atmosphere</td><td style="padding:3px 0;font-family:monospace;text-align:right;">${c.ambient_temp_f.toFixed(0)}&deg;F, ${c.baro_inhg.toFixed(2)} inHg, ${c.humidity_pct.toFixed(0)}% RH</td></tr>
    </table>
  </div>
  <p style="font-size:12px;color:#64748b;margin:0;">Full vector WHP &amp; torque curve and 250-RPM table are attached as a PDF.</p>
</div>`;
}

export async function sendDynoSheetEmailDirect(opts: {
  recipientEmail: string;
  recipientName?: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  pdfFilename: string;
  pdfBytes: Uint8Array;
  senderConfig: DirectEmailSenderConfig;
}): Promise<{ deliveredVia: string }> {
  const {
    recipientEmail,
    recipientName,
    subject,
    textBody,
    htmlBody,
    pdfFilename,
    pdfBytes,
    senderConfig,
  } = opts;
  const pdfBase64 = uint8ArrayToBase64(pdfBytes);

  // 1. Direct browser-to-Brevo HTTPS API (works on 100% static Firebase Spark Hosting with CORS + PDF attachment)
  if (senderConfig.provider === 'brevo_api' && senderConfig.apiKey.trim()) {
    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': senderConfig.apiKey.trim(),
      },
      body: JSON.stringify({
        sender: {
          name: senderConfig.senderName || 'LapDyno Virtual Dyno',
          email: senderConfig.senderEmail.trim(),
        },
        to: [
          {
            email: recipientEmail.trim(),
            ...(recipientName?.trim() ? { name: recipientName.trim() } : {}),
          },
        ],
        subject,
        textContent: textBody,
        htmlContent: htmlBody,
        attachment: [
          {
            name: pdfFilename,
            content: pdfBase64,
          },
        ],
      }),
    });

    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try {
        const errJson = (await resp.json()) as { message?: string };
        if (errJson?.message) detail = errJson.message;
      } catch {
        // Ignore parse failure
      }
      throw new Error(`Brevo email delivery failed (${detail}).`);
    }
    return { deliveredVia: 'Brevo Direct API' };
  }

  // 2. Local FastAPI Backend (/api/report/email — supports Gmail/SMTP App Password or Resend API)
  const resp = await fetch('./api/report/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient_email: recipientEmail.trim(),
      recipient_name: recipientName?.trim() || null,
      subject,
      text_body: textBody,
      html_body: htmlBody,
      pdf_filename: pdfFilename,
      pdf_base64: pdfBase64,
      provider: senderConfig.provider,
      sender_email: (senderConfig.senderEmail || senderConfig.smtpUser).trim(),
      sender_name: senderConfig.senderName || 'LapDyno Virtual Dyno',
      api_key: senderConfig.apiKey.trim() || null,
      smtp_host: senderConfig.smtpHost.trim() || null,
      smtp_port: senderConfig.smtpPort || 465,
      smtp_user: senderConfig.smtpUser.trim() || null,
      smtp_pass: senderConfig.smtpPass || null,
    }),
  });

  if (!resp.ok) {
    let detail = `HTTP ${resp.status}`;
    try {
      const errJson = (await resp.json()) as { detail?: string };
      if (errJson?.detail) detail = errJson.detail;
    } catch {
      // Ignore non-JSON error
    }
    throw new Error(detail);
  }
  const out = (await resp.json()) as { delivered_via?: string };
  return { deliveredVia: out.delivered_via || 'LapDyno Mail Relay' };
}
