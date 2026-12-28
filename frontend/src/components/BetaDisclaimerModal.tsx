import React from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import { useAppPreferences } from '../preferencesContext';
import { ModalShell } from './ModalShell';
import { TrackDynoLogo } from './TrackDynoLogo';

interface BetaDisclaimerModalProps {
  onClose: () => void;
}

export const BetaDisclaimerModal: React.FC<BetaDisclaimerModalProps> = ({ onClose }) => {
  const {
    archiveLogsConsent,
    setArchiveLogsConsent,
    archivePhotosConsent,
    setArchivePhotosConsent,
    uxTelemetryOptOut,
    setUxTelemetryOptOut,
  } = useAppPreferences();

  return (
    <ModalShell
      id="beta-disclaimer-modal-backdrop"
      ariaLabelledBy="beta-disclaimer-modal-title"
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="w-full rounded-xl bg-[#0F141D] border border-[#2C3A4E] shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)]">
        {/* Modal Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 bg-[#151C28] border-b border-[#263346] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TrackDynoLogo size={26} showWordmark showBeta />
            <span className="hidden sm:inline text-[#2C3A4E]">|</span>
            <h2
              id="beta-disclaimer-modal-title"
              className="text-sm font-bold text-[#F1F5F9] truncate"
            >
              Beta Tester Notice, Terms &amp; Privacy Controls
            </h2>
          </div>

          <button
            id="close-beta-disclaimer-btn"
            type="button"
            onClick={onClose}
            className="icon-action-btn p-2 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1E293B] cursor-pointer shrink-0"
            aria-label="Close Beta Disclaimer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm leading-relaxed text-[#CBD5E1]">
          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/35 text-amber-100">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold text-amber-200">
                Pre-Release Beta Software:
              </strong>{' '}
              LapDyno is an experimental pre-release tool shared with testers for informational
              and evaluation purposes only. By using this application or any exported sheets or
              files, you acknowledge and agree to the terms below.
            </div>
          </div>

          <div className="space-y-3.5">
            <section className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                1. Mathematical Estimates Only &mdash; Not for Engine Tuning or Mechanical Decisions
              </h3>
              <p className="text-[#94A3B8]">
                All Wheel Horsepower (WHP), Wheel Torque, crank BHP, aerodynamic drag (
                <code className="font-mono text-sky-300">Cd&middot;A</code>), rolling resistance,
                atmospheric correction factors, and AI-assisted summaries are physics-based
                estimates calculated from user-supplied telemetry files, vehicle weight, weather,
                and setup inputs. They are{' '}
                <strong className="text-[#E2E8F0]">
                  not measurements from a calibrated physical chassis or hub dynamometer
                </strong>
                . Never rely on LapDyno outputs for ECU calibration, fueling, ignition timing,
                boost control, rev limits, or mechanical safety decisions.
              </p>
            </section>

            <section className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                2. Motorsport Risk &amp; Strictly Off-Track Post-Session Use
              </h3>
              <p className="text-[#94A3B8]">
                Motorsport, track days, and high-performance driving involve inherent risk. LapDyno
                is strictly a <strong className="text-[#E2E8F0]">post-session, off-track</strong>{' '}
                analysis tool. Never view or interact with this software while operating a vehicle,
                and never drive beyond safe personal, vehicle, or track limits to capture telemetry.
              </p>
            </section>

            <section className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                3. Unofficial Estimates &mdash; Not Affiliated With Any Sanctioning Body
              </h3>
              <p className="text-[#94A3B8]">
                LapDyno is an independent software project and is{' '}
                <strong className="text-[#E2E8F0]">
                  not affiliated with, endorsed by, sponsored by, or certified by
                </strong>{' '}
                NASA, SCCA, GRIDLIFE, PCA, BMW CCA, or any other motorsport organization.
              </p>
            </section>

            <section className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                4. Provided &ldquo;AS IS&rdquo; Without Warranty &amp; Limitation of Liability
              </h3>
              <p className="text-[#94A3B8]">
                LapDyno Beta is provided free of charge{' '}
                <strong className="text-[#E2E8F0]">
                  &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo;
                </strong>{' '}
                without warranties of any kind. Creator(s) assume no liability for engine,
                drivetrain, or vehicle damage, personal injury, competition rulings, or data loss.
              </p>
            </section>

            {/* Interactive Privacy & Cloud Archiving Controls */}
            <section className="p-3.5 rounded-lg bg-[#0A0E15] border border-[#263549] space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                5. Privacy &amp; Calibration Data Controls
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Physics solving and your &ldquo;My Cars&rdquo; garage run 100% locally in your
                browser. You can toggle optional anonymized cloud contributions at any time below:
              </p>

              <label className="flex items-start gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={archiveLogsConsent}
                  onChange={(e) => setArchiveLogsConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-amber-500 rounded shrink-0"
                />
                <span>
                  <strong>Share anonymized telemetry logs &amp; car setup</strong> to help calibrate
                  parser support and physics models (&le;10 MB compressed).
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={archivePhotosConsent}
                  onChange={(e) => setArchivePhotosConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-sky-400 rounded shrink-0"
                />
                <span>
                  <strong>Share anonymized car reference photos &amp; Cd&middot;A</strong> when
                  using optional Photo Aero inspection.
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs text-[#CBD5E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={!uxTelemetryOptOut}
                  onChange={(e) => setUxTelemetryOptOut(!e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-500 rounded shrink-0"
                />
                <span>
                  <strong>Share anonymous UI usability events</strong> (screen views &amp; button
                  clicks; typed input values are never recorded).
                </span>
              </label>
            </section>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="shrink-0 px-4 sm:px-6 py-3 bg-[#151C28] border-t border-[#263346] flex items-center justify-between gap-3">
          <span className="text-xs font-mono text-[#8E9EB3]">
            LapDyno Beta &bull; Informational Use Only
          </span>
          <button
            id="acknowledge-beta-disclaimer-btn"
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0D12] font-bold text-xs sm:text-sm cursor-pointer transition-colors"
          >
            Save &amp; Close
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
