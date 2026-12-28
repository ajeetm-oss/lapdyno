import React, { useState } from 'react';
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

function isValidIsoDate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return y >= 1990 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31;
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
  const [syncedValue, setSyncedValue] = useState<string>(displayIso);
  const [draftIso, setDraftIso] = useState<string>(displayIso);

  if (syncedValue !== displayIso) {
    setSyncedValue(displayIso);
    setDraftIso(displayIso);
  }

  const isCompleteValid = isValidIsoDate(draftIso);
  const isDirty = isCompleteValid && draftIso !== displayIso;
  const isAlreadyApplied = isCompleteValid && draftIso === displayIso && displayIso !== '';

  const padCls = compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm';

  return (
    <div
      id={`${idPrefix}-control`}
      className={fullWidth ? 'w-full space-y-2' : 'inline-flex flex-wrap items-center gap-2'}
    >
      <div className={fullWidth ? 'flex items-center gap-2 w-full' : 'inline-flex items-center gap-2'}>
        <input
          id={`${idPrefix}-date-input`}
          type="date"
          min="1990-01-01"
          max="2100-12-31"
          aria-label="Session Calendar Date"
          value={draftIso}
          onChange={(e) => {
            const next = e.target.value;
            setDraftIso(next);
            if (autoApply && isValidIsoDate(next) && next !== displayIso) {
              onApply(next);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && isCompleteValid) {
              e.preventDefault();
              onApply(draftIso);
            }
          }}
          className={`impound-input ${padCls} font-mono ${fullWidth ? 'w-full flex-1' : 'w-auto'}`}
        />

        {(!autoApply || isDirty) && (
          <button
            id={`${idPrefix}-apply-btn`}
            type="button"
            disabled={!isCompleteValid || isUpdating}
            onClick={() => {
              if (isCompleteValid) onApply(draftIso);
            }}
            className={`inline-flex items-center gap-1 ${padCls} rounded-md font-semibold border transition-colors shrink-0 ${
              isUpdating
                ? 'bg-sky-500/15 border-sky-500/40 text-sky-200 cursor-wait'
                : isDirty
                  ? 'bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border-amber-300 cursor-pointer'
                  : isAlreadyApplied
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300 cursor-pointer'
                    : 'bg-[#171E2B] text-[#8E9EB3] border-[#263244] cursor-not-allowed'
            }`}
          >
            {isUpdating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Fetching&hellip;</span>
              </>
            ) : isAlreadyApplied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Applied</span>
              </>
            ) : (
              <span>Apply Date</span>
            )}
          </button>
        )}

        {!hideClear && value && (
          <button
            id={`${idPrefix}-clear-btn`}
            type="button"
            disabled={isUpdating}
            onClick={() => {
              const fb = fallbackIsoDate || '';
              setDraftIso(fb);
              onApply('');
            }}
            aria-label={fallbackIsoDate ? 'Reset to file date' : 'Clear session date'}
            className={`inline-flex items-center gap-1 ${padCls} rounded-md font-medium bg-[#172130] hover:bg-[#223047] text-[#CBD5E1] border border-[#32435C] cursor-pointer shrink-0`}
          >
            <X className="w-3.5 h-3.5" />
            <span>{fallbackIsoDate ? 'Reset' : 'Clear'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
