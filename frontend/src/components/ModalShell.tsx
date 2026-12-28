import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface ModalShellProps {
  id: string;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  onClose: () => void;
  maxWidthClass?: string;
  closeOnBackdrop?: boolean;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared WCAG 2.2 AA accessible modal container providing:
 * - Portal rendering into #trackdyno-app-shell (outside <header>/<main>/<footer>)
 * - Tab / Shift+Tab focus containment within the dialog
 * - Escape key dismissal (via stable ref so re-renders never yank focus)
 * - Optional backdrop click dismissal
 * - Reference-counted `inert` attribute on sibling background landmarks (never on an ancestor!)
 * - Restoration of keyboard focus to the opener element when closed
 */
export const ModalShell: React.FC<ModalShellProps> = ({
  id,
  ariaLabelledBy,
  ariaLabel,
  onClose,
  maxWidthClass = 'max-w-2xl',
  closeOnBackdrop = true,
  children,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    // Mark sibling landmarks inert (strictly excluding any element that contains this dialog!)
    const dialogNode = dialogRef.current;
    const bgTargets = [
      document.getElementById('trackdyno-brand-bar'),
      document.getElementById('trackdyno-main-content'),
      document.getElementById('trackdyno-site-footer'),
    ].filter(
      (el): el is HTMLElement => el !== null && (!dialogNode || !el.contains(dialogNode))
    );

    for (const el of bgTargets) {
      const locks = Number(el.getAttribute('data-inert-locks') || '0') + 1;
      el.setAttribute('data-inert-locks', String(locks));
      el.setAttribute('inert', '');
      el.setAttribute('aria-hidden', 'true');
    }

    const focusTimer = window.setTimeout(() => {
      const root = dialogRef.current;
      if (!root) return;
      if (document.activeElement && root.contains(document.activeElement)) {
        return;
      }
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        root.focus();
      }
    }, 15);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab') {
        const root = dialogRef.current;
        if (!root) return;
        const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
          (el) => el.offsetParent !== null || el === document.activeElement
        );
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || active === first || !root.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !root.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      for (const el of bgTargets) {
        const nextLocks = Math.max(0, Number(el.getAttribute('data-inert-locks') || '1') - 1);
        if (nextLocks === 0) {
          el.removeAttribute('data-inert-locks');
          el.removeAttribute('inert');
          el.removeAttribute('aria-hidden');
        } else {
          el.setAttribute('data-inert-locks', String(nextLocks));
        }
      }
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        try {
          previousFocusRef.current.focus();
        } catch {
          // Ignore focus restore errors on detached nodes
        }
      }
    };
  }, []);

  const modalNode = (
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) {
          onCloseRef.current();
        }
      }}
      className="no-print fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`w-full ${maxWidthClass} my-auto focus:outline-none`}
      >
        {children}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  const portalTarget = document.getElementById('trackdyno-app-shell') || document.body;
  return createPortal(modalNode, portalTarget);
};
