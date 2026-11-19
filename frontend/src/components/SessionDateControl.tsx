import React, { useRef, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';

interface SessionDateControlProps {
  idPrefix: string;
  value: string;
  fallbackIsoDate?: string | null;
  isUpdating?: boolean;
  compact?: boolean;
  fullWidth?: boolean;
  autoApply?: boolean;
  hideClear?: boolean;
  onApply: (dateIso: string) => void;
}

const MONTHS: { value: string; label: string }[] = [
  { value: '01', label: 'Jan (01)' },
  { value: '02', label: 'Feb (02)' },
  { value: '03', label: 'Mar (03)' },
  { value: '04', label: 'Apr (04)' },
  { value: '05', label: 'May (05)' },
  { value: '06', label: 'Jun (06)' },
  { value: '07', label: 'Jul (07)' },
  { value: '08', label: 'Aug (08)' },
  { value: '09', label: 'Sep (09)' },
  { value: '10', label: 'Oct (10)' },
  { value: '11', label: 'Nov (11)' },
  { value: '12', label: 'Dec (12)' },
];

function getMaxDaysInMonth(yearNum: number, monthNum: number): number {
  if (!Number.isFinite(monthNum) || monthNum < 1 || monthNum > 12) return 31;
  const y = Number.isFinite(yearNum) && yearNum >= 1970 && yearNum <= 2100 ? yearNum : 2024;
  return new Date(Date.UTC(y, monthNum, 0)).getUTCDate();
}

function parseIsoParts(iso: string): { year: string; month: string; day: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return { year: '', month: '', day: '' };
  return { year: m[1], month: m[2], day: m[3] };
}

export const SessionDateControl: React.FC<SessionDateControlProps> = ({
  idPrefix,
  value,
  fallbackIsoDate = null,
  isUpdating = false,
  compact = false,
  fullWidth = false,
  autoApply = false,
  hideClear = false,
  onApply,
}) => {
  const displayIso = value || fallbackIsoDate || '';
  const initial = parseIsoParts(displayIso);
  const [syncedValue, setSyncedValue] = useState<string>(displayIso);
  const [monthDraft, setMonthDraft] = useState<string>(initial.month);
  const [dayDraft, setDayDraft] = useState<string>(initial.day);
  const [yearDraft, setYearDraft] = useState<string>(initial.year);
  const yearSelectOnMouseUpRef = useRef(false);

  if (syncedValue !== displayIso) {
    setSyncedValue(displayIso);
    const next = parseIsoParts(displayIso);
    setMonthDraft(next.month);
    setDayDraft(next.day);
    setYearDraft(next.year);
  }

  const buildValidIso = (mStr: string, dStr: string, yStr: string): string | null => {
    if (!/^\d{4}$/.test(yStr) || !/^\d{2}$/.test(mStr) || !/^\d{2}$/.test(dStr)) return null;
    const yNum = Number(yStr);
    const mNum = Number(mStr);
    const dNum = Number(dStr);
    if (yNum < 1990 || yNum > 2100 || mNum < 1 || mNum > 12) return null;
    const mMax = getMaxDaysInMonth(yNum, mNum);
    const clampedD = Math.min(dNum, mMax);
    if (clampedD < 1 || clampedD > mMax) return null;
    return `${String(yNum).padStart(4, '0')}-${String(mNum).padStart(2, '0')}-${String(clampedD).padStart(2, '0')}`;
  };

  const yearNum = /^\d{4}$/.test(yearDraft) ? Number(yearDraft) : NaN;
  const monthNum = /^\d{2}$/.test(monthDraft) ? Number(monthDraft) : NaN;
  const maxDays = getMaxDaysInMonth(yearNum, monthNum);
  const rawDayNum = /^\d{2}$/.test(dayDraft) ? Number(dayDraft) : NaN;
  const clampedDayNum = Number.isFinite(rawDayNum) ? Math.min(rawDayNum, maxDays) : NaN;

  const candidateIso = buildValidIso(monthDraft, dayDraft, yearDraft) || '';
  const isCompleteValid = candidateIso !== '';

  const isDirty = isCompleteValid && candidateIso !== displayIso;
  const isAlreadyApplied = isCompleteValid && candidateIso === displayIso && displayIso !== '';

  const maybeAutoCommit = (mStr: string, dStr: string, yStr: string) => {
    if (!autoApply) return;
    const nextIso = buildValidIso(mStr, dStr, yStr);
    if (nextIso && nextIso !== displayIso) {
      onApply(nextIso);
    }
  };

  const handleYearInput = (raw: string) => {
    const trimmed = raw.trim();
    // Support pasting full ISO YYYY-MM-DD or US MM/DD/YYYY dates directly
    const isoPaste = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
    if (isoPaste) {
      const nextY = isoPaste[1];
      const nextM = isoPaste[2].padStart(2, '0');
      const nextD = isoPaste[3].padStart(2, '0');
      setYearDraft(nextY);
      setMonthDraft(nextM);
      setDayDraft(nextD);
      maybeAutoCommit(nextM, nextD, nextY);
      return;
    }
    const usPaste = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
    if (usPaste) {
      const nextM = usPaste[1].padStart(2, '0');
      const nextD = usPaste[2].padStart(2, '0');
      const nextY = usPaste[3];
      setMonthDraft(nextM);
      setDayDraft(nextD);
      setYearDraft(nextY);
      maybeAutoCommit(nextM, nextD, nextY);
      return;
    }
    const nextY = raw.replace(/\D/g, '').slice(0, 4);
    setYearDraft(nextY);
    maybeAutoCommit(monthDraft, dayDraft, nextY);
  };

  const commitIfValid = () => {
    if (isCompleteValid && candidateIso) {
      if (clampedDayNum !== rawDayNum) {
        setDayDraft(String(clampedDayNum).padStart(2, '0'));
      }
      onApply(candidateIso);
    }
  };

  const dayOptions = Array.from({ length: maxDays }, (_, idx) => {
    const d = String(idx + 1).padStart(2, '0');
    return d;
  });

  const padCls = fullWidth
    ? compact
      ? 'px-1.5 py-1.5 text-xs'
      : 'px-1.5 py-2 text-sm'
    : compact
      ? 'px-2.5 py-1.5 text-xs'
      : 'px-2.5 py-2 text-sm';

  if (fullWidth) {
    return (
      <div
        id={`${idPrefix}-control`}
        className="w-full space-y-1.5"
        role="group"
        aria-label="Session Calendar Date (Month, Day, Year)"
      >
        <div className="grid grid-cols-12 gap-1.5 w-full">
          <select
            id={`${idPrefix}-month`}
            aria-label="Session Month"
            value={monthDraft}
            onChange={(e) => {
              const nextM = e.target.value;
              let nextD = dayDraft;
              if (nextM && dayDraft) {
                const mMax = getMaxDaysInMonth(yearNum, Number(nextM));
                if (Number(dayDraft) > mMax) {
                  nextD = String(mMax).padStart(2, '0');
                  setDayDraft(nextD);
                }
              }
              setMonthDraft(nextM);
              maybeAutoCommit(nextM, nextD, yearDraft);
            }}
            className={`col-span-4 impound-input ${padCls} font-mono w-full min-w-0`}
          >
            <option value="">Mon</option>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label.slice(0, 3)}
              </option>
            ))}
          </select>

          <select
            id={`${idPrefix}-day`}
            aria-label="Session Day"
            value={
              dayDraft && Number(dayDraft) <= maxDays
                ? dayDraft
                : dayDraft
                  ? String(maxDays).padStart(2, '0')
                  : ''
            }
            onChange={(e) => {
              const nextD = e.target.value;
              setDayDraft(nextD);
              maybeAutoCommit(monthDraft, nextD, yearDraft);
            }}
            className={`col-span-4 impound-input ${padCls} font-mono w-full min-w-0`}
          >
            <option value="">Day</option>
            {dayOptions.map((d) => (
              <option key={d} value={d}>
                {Number(d)}
              </option>
            ))}
          </select>

          <input
            id={`${idPrefix}-year`}
            type="text"
            inputMode="numeric"
            aria-label="Session Year (YYYY)"
            placeholder="YYYY"
            value={yearDraft}
            onFocus={(e) => {
              if (e.currentTarget.value) {
                e.currentTarget.select();
                yearSelectOnMouseUpRef.current = true;
              }
            }}
            onMouseUp={(e) => {
              if (yearSelectOnMouseUpRef.current) {
                yearSelectOnMouseUpRef.current = false;
                e.preventDefault();
              }
            }}
            onBlur={() => {
              yearSelectOnMouseUpRef.current = false;
            }}
            onChange={(e) => handleYearInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitIfValid();
              }
            }}
            className={`col-span-4 impound-input ${padCls} font-mono text-center w-full px-1.5 placeholder:text-[#64748B] ${
              yearDraft.length === 4 && (yearNum < 1990 || yearNum > 2100)
                ? 'border-red-500! text-red-200!'
                : ''
            }`}
          />
        </div>

        {(isDirty || (!hideClear && value)) && (
          <div className="flex items-center justify-end gap-1.5">
            {isDirty && (
              <button
                id={`${idPrefix}-apply-btn`}
                type="button"
                disabled={!isCompleteValid || isUpdating}
                onClick={commitIfValid}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded font-semibold bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 cursor-pointer"
              >
                Apply Date
              </button>
            )}
            {!hideClear && value && (
              <button
                id={`${idPrefix}-clear-btn`}
                type="button"
                disabled={isUpdating}
                onClick={() => {
                  const fb = parseIsoParts(fallbackIsoDate || '');
                  setMonthDraft(fb.month);
                  setDayDraft(fb.day);
                  setYearDraft(fb.year);
                  onApply('');
                }}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] rounded font-medium bg-[#172130] hover:bg-[#223047] text-[#CBD5E1] border border-[#32435C] cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
                {fallbackIsoDate ? 'Reset to File Date' : 'Clear'}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      id={`${idPrefix}-control`}
      className="inline-flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Session Calendar Date (Month, Day, Year)"
    >
      <select
        id={`${idPrefix}-month`}
        aria-label="Session Month"
        value={monthDraft}
        onChange={(e) => {
          const nextM = e.target.value;
          let nextD = dayDraft;
          if (nextM && dayDraft) {
            const mMax = getMaxDaysInMonth(yearNum, Number(nextM));
            if (Number(dayDraft) > mMax) {
              nextD = String(mMax).padStart(2, '0');
              setDayDraft(nextD);
            }
          }
          setMonthDraft(nextM);
          maybeAutoCommit(nextM, nextD, yearDraft);
        }}
        className={`impound-input ${padCls} font-mono w-[96px]`}
      >
        <option value="">Month</option>
        {MONTHS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>

      <select
        id={`${idPrefix}-day`}
        aria-label="Session Day"
        value={dayDraft && Number(dayDraft) <= maxDays ? dayDraft : dayDraft ? String(maxDays).padStart(2, '0') : ''}
        onChange={(e) => {
          const nextD = e.target.value;
          setDayDraft(nextD);
          maybeAutoCommit(monthDraft, nextD, yearDraft);
        }}
        className={`impound-input ${padCls} font-mono w-[68px]`}
      >
        <option value="">Day</option>
        {dayOptions.map((d) => (
          <option key={d} value={d}>
            {Number(d)}
          </option>
        ))}
      </select>

      <input
        id={`${idPrefix}-year`}
        type="text"
        inputMode="numeric"
        aria-label="Session Year (YYYY)"
        placeholder="YYYY"
        value={yearDraft}
        onFocus={(e) => {
          if (e.currentTarget.value) {
            e.currentTarget.select();
            yearSelectOnMouseUpRef.current = true;
          }
        }}
        onMouseUp={(e) => {
          if (yearSelectOnMouseUpRef.current) {
            yearSelectOnMouseUpRef.current = false;
            e.preventDefault();
          }
        }}
        onBlur={() => {
          yearSelectOnMouseUpRef.current = false;
        }}
        onChange={(e) => handleYearInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commitIfValid();
          }
        }}
        className={`impound-input ${padCls} font-mono text-center w-[72px] placeholder:text-[#64748B] ${
          yearDraft.length === 4 && (yearNum < 1990 || yearNum > 2100)
            ? 'border-red-500! text-red-200!'
            : ''
        }`}
      />

      <button
        id={`${idPrefix}-apply-btn`}
        type="button"
        disabled={!isCompleteValid || isUpdating}
        onClick={commitIfValid}
        className={`inline-flex items-center gap-1 ${padCls} rounded font-semibold border transition-colors ${
          isUpdating
            ? 'bg-sky-500/15 border-sky-500/40 text-sky-200 cursor-wait'
            : isDirty
              ? 'bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border-amber-300 cursor-pointer'
              : isAlreadyApplied
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300 cursor-pointer'
                : 'bg-[#171E2B] text-[#64748B] border-[#263244] cursor-not-allowed'
        }`}
      >
        {isUpdating ? (
          <>
            <Loader2 className="w-3 h-3 animate-spin" />
            Fetching&hellip;
          </>
        ) : isAlreadyApplied ? (
          <>
            <Check className="w-3 h-3" />
            Applied
          </>
        ) : displayIso ? (
          'Update Date'
        ) : (
          'Apply Date'
        )}
      </button>

      {!hideClear && value && (
        <button
          id={`${idPrefix}-clear-btn`}
          type="button"
          disabled={isUpdating}
          onClick={() => {
            const fb = parseIsoParts(fallbackIsoDate || '');
            setMonthDraft(fb.month);
            setDayDraft(fb.day);
            setYearDraft(fb.year);
            onApply('');
          }}
          title="Clear custom session date override"
          className={`inline-flex items-center gap-0.5 ${padCls} rounded font-medium bg-[#172130] hover:bg-[#223047] text-[#CBD5E1] border border-[#32435C] cursor-pointer`}
        >
          <X className="w-3 h-3" />
          Clear
        </button>
      )}
    </div>
  );
};
