import React from 'react';
import { useAppPreferences } from '../preferencesContext';

export interface LapDynoLogoProps {
  /** Pixel height/width of the square instrument emblem (default: 30). */
  size?: number;
  /** Whether to render the "LapDyno" wordmark beside the emblem (default: true). */
  showWordmark?: boolean;
  /** Whether to render the compact "BETA" pill beside the wordmark (default: true). */
  showBeta?: boolean;
  /** Optional monospace subtitle under or beside the wordmark. */
  subtitle?: string;
  /** Visual surface variant: 'dark' for app UI, 'print' for white-paper reports & exported HTML. */
  variant?: 'dark' | 'print';
  /** Emblem graphic concept (default: 'circuit' — closed GPS lap loop + 5,252 RPM WHP/WTQ crossover). */
  emblemVariant?: 'circuit' | 'logsheet' | 'traces' | 'sampled';
  /** Optional click handler on the emblem (used to preserve the 5-tap Cap Calibration trigger). */
  onIconClick?: () => void;
  /** Layout alignment for hero cards vs inline bars. */
  stacked?: boolean;
}

export type TrackDynoLogoProps = LapDynoLogoProps;

export const LapDynoLogo: React.FC<LapDynoLogoProps> = ({
  size = 30,
  showWordmark = true,
  showBeta = true,
  subtitle,
  variant = 'dark',
  emblemVariant = 'circuit',
  onIconClick,
  stacked = false,
}) => {
  const { theme } = useAppPreferences();
  const isPrint = variant === 'print';
  const isLight = isPrint || theme === 'daylight';
  const bezelFill = isPrint ? '#0F172A' : '#0D131D';
  const bezelStroke = isPrint ? '#1E293B' : '#26354A';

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
        fill={bezelFill}
        stroke={bezelStroke}
        strokeWidth="1.5"
      />

      {emblemVariant === 'circuit' && (
        <>
          {/* Closed GPS Circuit Lap Loop + Red Apex Sector + Start/Finish Gate */}
          <path
            d="M 10.5 15.5 C 8 15.5, 7.5 11.5, 11 9.5 C 14.5 7.5, 25.5 7.5, 29 9.5 C 32.5 11.5, 32 15.5, 28.5 15.5 Z"
            stroke="#64748B"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M 26.5 8.5 C 30.8 9.6, 32.5 12.6, 30.2 15"
            stroke="#EF4444"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <line
            x1="20"
            y1="6.1"
            x2="20"
            y2="10.1"
            stroke="#F8FAFC"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* 5,252 RPM HP = Torque Crossover Guide */}
          <line
            x1="22"
            y1="17"
            x2="22"
            y2="33"
            stroke="#334155"
            strokeWidth="1"
            strokeDasharray="1.8 1.8"
          />
          {/* Sky-Cyan Wheel Torque Curve */}
          <path
            d="M 7.5 28.5 C 11.2 21, 16 18.8, 22 22 C 26 24, 29.5 25.2, 32.5 26.4"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Amber Wheel Horsepower Curve */}
          <path
            d="M 7.5 32.5 C 13 30, 17.8 25.5, 22 22 C 25.8 18.8, 28.8 15.2, 32.5 15.6"
            stroke="#F59E0B"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          {/* 5,252 RPM Intersection Node */}
          <circle
            cx="22"
            cy="22"
            r="2.4"
            fill="#F8FAFC"
            stroke={bezelFill}
            strokeWidth="1.2"
          />
        </>
      )}

      {emblemVariant === 'logsheet' && (
        <>
          <line x1="7.5" y1="8.5" x2="19.5" y2="8.5" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
          <line x1="7.5" y1="12.2" x2="16.5" y2="12.2" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
          <line x1="7.5" y1="15.9" x2="13.5" y2="15.9" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          <circle cx="31" cy="9.2" r="2.1" fill="#EF4444" />
          <line x1="22" y1="14.5" x2="22" y2="33" stroke="#334155" strokeWidth="1" strokeDasharray="1.8 1.8" />
          <path d="M 7.5 28 C 11.2 20.5, 16 18.4, 22 21.6 C 26 23.6, 29.5 24.9, 32.5 26" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M 7.5 32.2 C 13 29.6, 17.8 25.1, 22 21.6 C 25.8 18.2, 28.8 14.3, 32.5 14.7" stroke="#F59E0B" strokeWidth="2.7" strokeLinecap="round" />
          <circle cx="22" cy="21.6" r="2.4" fill="#F8FAFC" stroke={bezelFill} strokeWidth="1.2" />
        </>
      )}

      {emblemVariant === 'traces' && (
        <>
          <path d="M 6.5 12.5 L 10 12.5 L 11.4 8.8 L 16 8.8" stroke="#EF4444" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M 6.5 19.5 Q 9.5 16.5, 12.5 19.5 T 16 19.5" stroke="#38BDF8" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M 6.5 27.5 L 11 25.5 L 13.5 28 L 16 24.8" stroke="#94A3B8" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="17.8" y1="7.5" x2="17.8" y2="32.5" stroke="#334155" strokeWidth="1.3" strokeDasharray="2 2" />
          <path d="M 18.5 25.5 C 21 20, 23.2 19.5, 25.8 21.5 C 28.5 23.4, 31 24.8, 33.2 25.8" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 18.5 31 C 21.5 28, 23.6 24, 25.8 21.5 C 28.3 18.5, 30.5 13.8, 33.2 14.2" stroke="#F59E0B" strokeWidth="2.7" strokeLinecap="round" />
          <circle cx="25.8" cy="21.5" r="2.2" fill="#F8FAFC" stroke={bezelFill} strokeWidth="1.1" />
        </>
      )}

      {emblemVariant === 'sampled' && (
        <>
          <path d="M 7 17.5 A 13.5 13.5 0 0 1 29 11" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          <path d="M 29 11 A 13.5 13.5 0 0 1 33 17.5" stroke="#EF4444" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="20" y1="7.5" x2="20" y2="9.7" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="22" y1="15.5" x2="22" y2="32.5" stroke="#334155" strokeWidth="1" strokeDasharray="1.8 1.8" />
          <path d="M 7.5 28 C 11.2 20.5, 16 18.2, 22 21.5 C 26 23.5, 29.5 24.8, 32.5 26" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M 7.5 32 C 13 29.5, 17.8 25, 22 21.5 C 25.8 18.3, 28.8 14.8, 32.5 15.2" stroke="#F59E0B" strokeWidth="2.7" strokeLinecap="round" />
          <circle cx="14.5" cy="27.2" r="1.5" fill="#FDE68A" />
          <circle cx="22" cy="21.5" r="2.4" fill="#F8FAFC" stroke={bezelFill} strokeWidth="1.2" />
          <circle cx="29.5" cy="15.3" r="1.6" fill="#FDE68A" />
        </>
      )}
    </svg>
  );

  const iconNode = onIconClick ? (
    <button
      type="button"
      onClick={onIconClick}
      aria-label={showBeta ? 'LapDyno Beta Telemetry Dynamometer' : 'LapDyno Telemetry Dynamometer'}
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
  const betaFontPx = Math.max(9, Math.min(11, Math.round(wordmarkFontPx * 0.52)));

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
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: stacked ? 'center' : 'flex-start',
            gap: stacked ? '7px' : '6px',
            fontSize: `${wordmarkFontPx}px`,
            fontWeight: 800,
            letterSpacing: '-0.025em',
            color: isLight ? '#0F172A' : '#F8FAFC',
          }}
        >
          <span>
            Lap<span style={{ color: isLight ? '#D97706' : '#F59E0B' }}>Dyno</span>
          </span>{' '}
          {showBeta && (
            <span
              className="font-mono"
              style={{
                fontSize: `${betaFontPx}px`,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                lineHeight: 1,
                padding: wordmarkFontPx >= 24 ? '3px 6px' : '2px 5px',
                borderRadius: '4px',
                color: isLight ? '#92400E' : '#FBBF24',
                backgroundColor: isLight ? '#FEF3C7' : 'rgba(245, 158, 11, 0.14)',
                border: isLight ? '1px solid #F59E0B' : '1px solid rgba(245, 158, 11, 0.38)',
              }}
            >
              Beta
            </span>
          )}
        </div>
        {subtitle && (
          <div
            className="font-mono"
            style={{
              fontSize: '10px',
              fontWeight: 700,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: isLight ? '#475569' : '#94A3B8',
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

export const TrackDynoLogo = LapDynoLogo;
