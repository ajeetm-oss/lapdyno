import React from 'react';
import type { CarStage } from './paddockTypes';
import { STAGE_META } from './paddockTypes';

export const inputCls =
  'impound-input w-full px-3 py-2 text-base placeholder:text-[var(--text-muted)] disabled:opacity-60';
export const selectCls = `${inputCls} h-[42px] whitespace-nowrap overflow-hidden text-ellipsis`;
export const labelCls = 'block text-sm font-semibold text-[var(--text-secondary)] mb-1';
export const mutedCls = 'text-sm text-[var(--text-muted)]';

type BtnKind = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';
const BTN: Record<BtnKind, string> = {
  primary: 'bg-amber-500 hover:bg-amber-400 text-slate-900 border-amber-600',
  success: 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-700',
  secondary: 'bg-[var(--bg-panel)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-strong)]',
  danger: 'bg-white hover:bg-red-50 text-red-700 border-red-400',
  ghost: 'bg-transparent hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-transparent',
};

export const Btn: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind; small?: boolean }
> = ({ kind = 'secondary', small = false, className = '', ...rest }) => (
  <button
    type="button"
    {...rest}
    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
      small ? 'px-2.5 py-1 text-sm' : 'px-4 py-2 text-base'
    } ${BTN[kind]} ${className}`}
  />
);

const TONE: Record<string, string> = {
  slate: 'bg-slate-200 text-slate-800 border-slate-300',
  sky: 'bg-sky-100 text-sky-800 border-sky-300',
  violet: 'bg-violet-100 text-violet-800 border-violet-300',
  red: 'bg-red-100 text-red-800 border-red-300',
  emerald: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  amber: 'bg-amber-100 text-amber-900 border-amber-300',
};

export const Badge: React.FC<{ tone?: string; children: React.ReactNode; className?: string }> = ({
  tone = 'slate',
  children,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${
      TONE[tone] || TONE.slate
    } ${className}`}
  >
    {children}
  </span>
);

export const StageBadge: React.FC<{ stage: CarStage }> = ({ stage }) => (
  <Badge tone={STAGE_META[stage].tone}>{STAGE_META[stage].label}</Badge>
);

export const Section: React.FC<{
  n: number;
  title: string;
  done?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
}> = ({ n, title, done, right, children }) => (
  <section className="impound-panel p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
      <h3 className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
            done ? 'bg-emerald-600 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
        >
          {done ? '✓' : n}
        </span>
        {title}
      </h3>
      {right}
    </div>
    {children}
  </section>
);

export function fmtBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function fmtTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export function numOrNull(raw: string): number | null {
  if (raw.trim() === '') return null;
  const v = Number(raw);
  return Number.isFinite(v) ? v : null;
}
