import React from 'react';

export interface TrackDynoLogoProps {
  /** Pixel height/width of the square instrument emblem (default: 30). */
  size?: number;
  /** Whether to render the "TrackDyno" wordmark beside the emblem (default: true). */
  showWordmark?: boolean;
  /** Optional monospace subtitle under or beside the wordmark. */
  subtitle?: string;
  /** Visual surface variant: 'dark' for app UI, 'print' for white-paper reports & exported HTML. */
  variant?: 'dark' | 'print';
  /** Optional click handler on the emblem (used to preserve the 5-tap Cap Calibration trigger). */
  onIconClick?: () => void;
  /** Layout alignment for hero cards vs inline bars. */
  stacked?: boolean;
}

export const TrackDynoLogo: React.FC<TrackDynoLogoProps> = ({
  size = 30,
  showWordmark = true,
  subtitle,
  variant = 'dark',
  onIconClick,
  stacked = false,
}) => {
  const isPrint = variant === 'print';

  const emblemSvg = (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Instrument Bezel */}
      <rect
        x="1.25"
        y="1.25"
        width="37.5"
        height="37.5"
        rx="9"
        fill={isPrint ? '#0F172A' : '#0D131D'}
        stroke={isPrint ? '#1E293B' : '#26354A'}
        strokeWidth="1.5"
      />

      {/* Upper Swept Tachometer Arc + Redline Tip */}
      <path
        d="M 7 17.5 A 13.5 13.5 0 0 1 29 11"
        stroke="#64748B"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 29 11 A 13.5 13.5 0 0 1 33 17.5"
        stroke="#EF4444"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1="11.8"
        y1="10.3"
        x2="13.1"
        y2="12"
        stroke="#64748B"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <line
        x1="20"
        y1="7.5"
        x2="20"
        y2="9.7"
        stroke="#94A3B8"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <line
        x1="28.2"
        y1="10.3"
        x2="26.9"
        y2="12"
        stroke="#FCA5A5"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* 5,252 RPM HP = Torque Crossover Guide */}
      <line
        x1="22"
        y1="15.5"
        x2="22"
        y2="32.5"
        stroke="#334155"
        strokeWidth="1"
        strokeDasharray="1.8 1.8"
      />

      {/* Sky-Cyan Wheel Torque Curve */}
      <path
        d="M 7.5 28 C 11.2 20.5, 16 18.2, 22 21.5 C 26 23.5, 29.5 24.8, 32.5 26"
        stroke="#38BDF8"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Amber Wheel Horsepower Curve */}
      <path
        d="M 7.5 32 C 13 29.5, 17.8 25, 22 21.5 C 25.8 18.3, 28.8 14.8, 32.5 15.2"
        stroke="#F59E0B"
        strokeWidth="2.7"
        strokeLinecap="round"
      />

      {/* 5,252 RPM Intersection Node */}
      <circle
        cx="22"
        cy="21.5"
        r="2.4"
        fill="#F8FAFC"
        stroke={isPrint ? '#0F172A' : '#0D131D'}
        strokeWidth="1.2"
      />
    </svg>
  );

  const iconNode = onIconClick ? (
    <button
      type="button"
      onClick={onIconClick}
      aria-label="TrackDyno Telemetry Dynamometer"
      className="p-0 bg-transparent border-0 cursor-default select-none focus:outline-none shrink-0"
      style={{ background: 'transparent', border: 0, padding: 0 }}
    >
      {emblemSvg}
    </button>
  ) : (
    emblemSvg
  );

  if (!showWordmark) {
    return iconNode;
  }

  const wordmarkFontPx = Math.max(15, Math.round(size * 0.58));

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: stacked ? 'column' : 'row',
        alignItems: 'center',
        gap: stacked ? '8px' : '10px',
        textAlign: stacked ? 'center' : 'left',
      }}
    >
      {iconNode}
      <div style={{ lineHeight: 1.1 }}>
        <div
          style={{
            fontSize: `${wordmarkFontPx}px`,
            fontWeight: 800,
            letterSpacing: '-0.025em',
            color: isPrint ? '#0F172A' : '#F8FAFC',
          }}
        >
          Track<span style={{ color: isPrint ? '#D97706' : '#F59E0B' }}>Dyno</span>
        </div>
        {subtitle && (
          <div
            className="font-mono"
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: isPrint ? '#64748B' : '#94A3B8',
              marginTop: '2px',
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
