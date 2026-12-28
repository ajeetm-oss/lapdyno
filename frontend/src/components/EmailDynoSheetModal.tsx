import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Send,
  Settings2,
  Share2,
  X,
} from 'lucide-react';
import {
  buildDynoEmailDefaultSubject,
  buildDynoEmailHtmlBody,
  buildDynoEmailSummaryText,
  buildSafeDynoPdfFilename,
  generateDynoSheetPdfBytes,
  isDirectEmailConfigured,
  isValidEmailAddress,
  loadDirectEmailConfig,
  saveDirectEmailConfig,
  sendDynoSheetEmailDirect,
  type DirectEmailProviderKind,
  type DirectEmailSenderConfig,
} from '../dynoSheetPdf';
import type {
  AnalysisResponse,
  CorrectionDisplayMode,
  PinnedBaselineRun,
} from '../types';
import { ModalShell } from './ModalShell';

interface EmailDynoSheetModalProps {
  data: AnalysisResponse;
  correctionMode: CorrectionDisplayMode;
  teamTorqueMode: boolean;
  acceptedWhpLimit: number;
  pinnedBaseline?: PinnedBaselineRun | null;
  isUpdating?: boolean;
  currentWeightLbs?: number | null;
  onClose: () => void;
}

export const EmailDynoSheetModal: React.FC<EmailDynoSheetModalProps> = ({
  data,
  correctionMode,
  teamTorqueMode,
  acceptedWhpLimit,
  pinnedBaseline = null,
  isUpdating = false,
  currentWeightLbs = null,
  onClose,
}) => {
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => emailInputRef.current?.focus(), 25);
    return () => window.clearTimeout(t);
  }, []);

  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [subjectState, setSubjectState] = useState<string | null>(null);
  const defaultSubject = useMemo(
    () => buildDynoEmailDefaultSubject(data, correctionMode),
    [data, correctionMode]
  );
  const subject = subjectState !== null ? subjectState : defaultSubject;
  const [personalNote, setPersonalNote] = useState('');

  const [senderConfig, setSenderConfig] = useState<DirectEmailSenderConfig>(() =>
    loadDirectEmailConfig()
  );
  const [showSenderSettings, setShowSenderSettings] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    kind: 'sent' | 'draft_opened' | 'shared';
    message: string;
  } | null>(null);

  const sheetWeightLbs = data.compliance.scale_weight_lbs;
  const weightOutOfDate =
    currentWeightLbs != null && Math.round(currentWeightLbs) !== Math.round(sheetWeightLbs);
  const exportsLocked = isUpdating || weightOutOfDate;

  const pdfBytes = useMemo(
    () =>
      generateDynoSheetPdfBytes({
        data,
        correctionMode,
        teamTorqueMode,
        acceptedWhpLimit,
        pinnedBaseline,
      }),
    [data, correctionMode, teamTorqueMode, acceptedWhpLimit, pinnedBaseline]
  );

  const pdfFilename = useMemo(
    () => buildSafeDynoPdfFilename(data, teamTorqueMode),
    [data, teamTorqueMode]
  );

  const pdfSizeKb = (pdfBytes.byteLength / 1024).toFixed(1);

  const canWebSharePdf = useMemo(() => {
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const testFile = new File([pdfBytes], pdfFilename, { type: 'application/pdf' });
      return navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  }, [pdfBytes, pdfFilename]);

  const directConfigured = isDirectEmailConfigured(senderConfig);
  const emailValid = isValidEmailAddress(recipientEmail);

  const triggerPdfDownload = () => {
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = pdfFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleUpdateSenderConfig = (patch: Partial<DirectEmailSenderConfig>) => {
    setSenderConfig((prev) => {
      const next = { ...prev, ...patch };
      saveDirectEmailConfig(next);
      return next;
    });
  };

  const handleDirectSend = async () => {
    if (exportsLocked) return;
    if (!emailValid) {
      setSendError('Enter a valid recipient email address (for example, driver@example.com).');
      return;
    }
    setIsSending(true);
    setSendError(null);
    setStatusBanner(null);

    try {
      const textBody = buildDynoEmailSummaryText(
        data,
        correctionMode,
        personalNote,
        recipientName
      );
      const htmlBody = buildDynoEmailHtmlBody(
        data,
        correctionMode,
        personalNote,
        recipientName
      );
      const res = await sendDynoSheetEmailDirect({
        recipientEmail,
        recipientName,
        subject: subject.trim() || defaultSubject,
        textBody,
        htmlBody,
        pdfFilename,
        pdfBytes,
        senderConfig,
      });
      setStatusBanner({
        kind: 'sent',
        message: `PDF dyno sheet sent to ${recipientEmail.trim()} via ${res.deliveredVia}.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to send email directly.';
      setSendError(msg);
    } finally {
      setIsSending(false);
    }
  };

  const handleNativeSharePdf = async () => {
    if (exportsLocked) return;
    setSendError(null);
    setStatusBanner(null);
    try {
      const pdfFile = new File([pdfBytes], pdfFilename, { type: 'application/pdf' });
      const textBody = buildDynoEmailSummaryText(
        data,
        correctionMode,
        personalNote,
        recipientName
      );
      await navigator.share({
        title: subject.trim() || defaultSubject,
        text: textBody,
        files: [pdfFile],
      });
      setStatusBanner({
        kind: 'shared',
        message: `Shared ${pdfFilename} via your device's Mail / Share sheet.`,
      });
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setSendError(
        err instanceof Error ? err.message : 'Unable to open system share sheet.'
      );
    }
  };

  const handleDownloadAndOpenMailDraft = (target: 'mailto' | 'gmail') => {
    if (exportsLocked) return;
    if (!emailValid) {
      setSendError('Enter a valid recipient email address first.');
      return;
    }
    setSendError(null);

    // 1. Download the generated PDF so the user can drag-and-drop it straight into the compose window
    triggerPdfDownload();

    // 2. Open pre-addressed email draft with full dyno summary + attachment reminder
    const summaryText = buildDynoEmailSummaryText(
      data,
      correctionMode,
      personalNote,
      recipientName
    );
    const draftBody = `${summaryText}\n\n[Attach downloaded PDF: ${pdfFilename}]`;
    const cleanTo = recipientEmail.trim();
    const cleanSub = subject.trim() || defaultSubject;

    if (target === 'gmail') {
      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
        cleanTo
      )}&su=${encodeURIComponent(cleanSub)}&body=${encodeURIComponent(draftBody)}`;
      window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    } else {
      const mailtoUrl = `mailto:${encodeURIComponent(cleanTo)}?subject=${encodeURIComponent(
        cleanSub
      )}&body=${encodeURIComponent(draftBody)}`;
      window.location.href = mailtoUrl;
    }

    setStatusBanner({
      kind: 'draft_opened',
      message: `Downloaded "${pdfFilename}" and opened your email draft to ${cleanTo} — attach the downloaded PDF and press Send.`,
    });
  };

  return (
    <ModalShell
      id="email-dyno-sheet-modal-backdrop"
      ariaLabelledBy="email-dyno-modal-title"
      maxWidthClass="max-w-xl"
      onClose={onClose}
    >
      <div className="w-full rounded-xl bg-[#0F141D] border border-[#2C3A4E] shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-1.5rem)]">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#151C28] border-b border-[#263346] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-1.5 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-300 shrink-0">
              <Mail className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="email-dyno-modal-title"
                className="text-sm sm:text-base font-bold text-[#F1F5F9] truncate"
              >
                Email Dyno Sheet (PDF Attachment)
              </h2>
              <p className="text-xs text-[#94A3B8] truncate">
                {data.chassis.name} &bull; {data.track_name}
              </p>
            </div>
          </div>

          <button
            id="close-email-dyno-modal-btn"
            type="button"
            onClick={onClose}
            aria-label="Close email dyno sheet dialog"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1E293B] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {exportsLocked && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              {isUpdating ? (
                <Loader2 className="w-4 h-4 mt-0.5 shrink-0 animate-spin" />
              ) : (
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>
                {isUpdating
                  ? 'Updating dyno numbers with your latest setup changes… PDF attachment unlocks in a moment.'
                  : 'Total weight was changed without re-running. Close and click Run first so the PDF matches.'}
              </span>
            </div>
          )}

          {/* Generated PDF Attachment Preview Pill */}
          <div className="rounded-lg bg-[#0A0E15] border border-[#223044] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-mono font-semibold text-[#F1F5F9] truncate">
                  {pdfFilename}
                </div>
                <div className="text-[11px] text-[#94A3B8]">
                  {pdfSizeKb} KB Vector PDF &bull; WHP/Torque Curve + 250-RPM Table
                </div>
              </div>
            </div>
            <button
              id="email-modal-download-pdf-btn"
              type="button"
              disabled={exportsLocked}
              onClick={triggerPdfDownload}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#162030] hover:bg-[#1E2C42] border border-[#2D3E56] px-2.5 py-1.5 text-xs font-semibold text-sky-200 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              Preview / Save PDF
            </button>
          </div>

          {/* Recipient Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7 space-y-1">
              <label
                htmlFor="dyno-email-to-input"
                className="block text-xs font-semibold text-[#E2E8F0]"
              >
                Recipient Email <span className="text-amber-400">*</span>
              </label>
              <input
                id="dyno-email-to-input"
                ref={emailInputRef}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="driver@example.com"
                value={recipientEmail}
                onChange={(e) => {
                  setRecipientEmail(e.target.value);
                  if (sendError) setSendError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && emailValid && directConfigured && !isSending) {
                    e.preventDefault();
                    void handleDirectSend();
                  }
                }}
                className="impound-input px-3 py-2 text-sm font-medium w-full placeholder:text-slate-500"
              />
            </div>

            <div className="sm:col-span-5 space-y-1">
              <label
                htmlFor="dyno-email-name-input"
                className="block text-xs font-semibold text-[#E2E8F0]"
              >
                Driver Name (Optional)
              </label>
              <input
                id="dyno-email-name-input"
                type="text"
                placeholder="e.g. Alex"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="impound-input px-3 py-2 text-sm font-medium w-full placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="dyno-email-subject-input"
              className="block text-xs font-semibold text-[#E2E8F0]"
            >
              Subject
            </label>
            <input
              id="dyno-email-subject-input"
              type="text"
              value={subject}
              onChange={(e) => setSubjectState(e.target.value)}
              className="impound-input px-3 py-2 text-sm font-medium w-full"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="dyno-email-note-input"
              className="block text-xs font-semibold text-[#E2E8F0]"
            >
              Personal Note (Optional &mdash; WHP/Torque summary is included automatically)
            </label>
            <textarea
              id="dyno-email-note-input"
              rows={2}
              placeholder="e.g. Great running with you at Audi Club! Attached is your LapDyno PDF sheet."
              value={personalNote}
              onChange={(e) => setPersonalNote(e.target.value)}
              className="impound-input px-3 py-2 text-sm w-full resize-y placeholder:text-slate-500"
            />
          </div>

          {sendError && (
            <div className="rounded-lg border border-red-500/45 bg-red-950/40 px-3.5 py-2.5 text-xs sm:text-sm text-red-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{sendError}</span>
            </div>
          )}

          {statusBanner && (
            <div className="rounded-lg border border-emerald-500/45 bg-emerald-950/30 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{statusBanner.message}</span>
            </div>
          )}

          {/* Primary Delivery Actions */}
          <div className="space-y-2.5 pt-1">
            {directConfigured ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  id="send-dyno-email-direct-btn"
                  type="button"
                  disabled={exportsLocked || isSending || !emailValid}
                  onClick={() => void handleDirectSend()}
                  className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending PDF Attachment...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Send Email with PDF Now
                    </>
                  )}
                </button>

                {canWebSharePdf && (
                  <button
                    type="button"
                    disabled={exportsLocked || isSending}
                    onClick={() => void handleNativeSharePdf()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#162030] hover:bg-[#1E2C42] border border-[#2D3E56] px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-sky-400" />
                    Share Sheet
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {canWebSharePdf && (
                    <button
                      id="share-dyno-pdf-native-btn"
                      type="button"
                      disabled={exportsLocked}
                      onClick={() => void handleNativeSharePdf()}
                      className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Share2 className="w-4 h-4" />
                      Share PDF via Mail / AirDrop
                    </button>
                  )}

                  <button
                    id="email-dyno-draft-btn"
                    type="button"
                    disabled={exportsLocked || !emailValid}
                    onClick={() => handleDownloadAndOpenMailDraft('mailto')}
                    className={`flex-1 min-w-[210px] inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 disabled:border-slate-700 disabled:cursor-not-allowed ${
                      canWebSharePdf
                        ? 'bg-[#162030] hover:bg-[#1E2C42] border border-[#2D3E56] text-white'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    <Mail className="w-4 h-4" />
                    Save PDF &amp; Open Mail Draft
                  </button>

                  <button
                    id="email-dyno-gmail-btn"
                    type="button"
                    disabled={exportsLocked || !emailValid}
                    onClick={() => handleDownloadAndOpenMailDraft('gmail')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#162030] hover:bg-[#1E2C42] border border-[#2D3E56] disabled:bg-slate-800 disabled:text-slate-500 disabled:border-slate-700 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-sky-200 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                    Gmail + PDF
                  </button>
                </div>

                <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                  {canWebSharePdf
                    ? 'Tip: "Share PDF via Mail / AirDrop" attaches the PDF directly into Apple Mail or Gmail. Or configure 1-Click Direct Send below to deliver straight to their inbox.'
                    : 'Downloads the 22 KB PDF and opens a pre-addressed email so you can drop the PDF right in — or configure 1-Click Direct Send below to email attachments directly with zero popups.'}
                </p>
              </div>
            )}
          </div>

          {/* Optional 1-Click Direct Send Configuration Accordion */}
          <div className="pt-2 border-t border-[#1D283A]">
            <button
              type="button"
              aria-expanded={showSenderSettings}
              onClick={() => setShowSenderSettings((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-[#94A3B8] hover:text-[#E2E8F0] py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Settings2 className="w-3.5 h-3.5 text-sky-400" />
                1-Click Direct Email Delivery Settings{' '}
                {directConfigured ? (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono text-emerald-300">
                    CONFIGURED
                  </span>
                ) : (
                  <span className="text-[#94A3B8] font-normal">(Optional)</span>
                )}
              </span>
              {showSenderSettings ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showSenderSettings && (
              <div className="mt-2.5 rounded-lg bg-[#0A0E15] border border-[#1E2A3C] p-3.5 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="email-sender-delivery-method"
                      className="block font-semibold text-slate-300"
                    >
                      Delivery Method
                    </label>
                    <select
                      id="email-sender-delivery-method"
                      value={senderConfig.provider}
                      onChange={(e) =>
                        handleUpdateSenderConfig({
                          provider: e.target.value as DirectEmailProviderKind,
                        })
                      }
                      className="impound-input px-2.5 py-1.5 text-xs font-medium w-full"
                    >
                      <option value="brevo_api">
                        Brevo HTTPS API (Works on Static Web / Cell)
                      </option>
                      <option value="smtp_backend">
                        Gmail / SMTP App Password (Local Backend)
                      </option>
                      <option value="resend_backend">Resend API (Local Backend)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="email-sender-from-email"
                      className="block font-semibold text-slate-300"
                    >
                      From Email
                    </label>
                    <input
                      id="email-sender-from-email"
                      type="email"
                      placeholder="you@yourdomain.com"
                      value={senderConfig.senderEmail}
                      onChange={(e) =>
                        handleUpdateSenderConfig({ senderEmail: e.target.value })
                      }
                      className="impound-input px-2.5 py-1.5 text-xs w-full"
                    />
                  </div>
                </div>

                {senderConfig.provider === 'smtp_backend' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-5 space-y-1">
                      <label
                        htmlFor="email-sender-smtp-host"
                        className="block font-semibold text-slate-300"
                      >
                        SMTP Host
                      </label>
                      <input
                        id="email-sender-smtp-host"
                        type="text"
                        placeholder="smtp.gmail.com"
                        value={senderConfig.smtpHost}
                        onChange={(e) =>
                          handleUpdateSenderConfig({ smtpHost: e.target.value })
                        }
                        className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label
                        htmlFor="email-sender-smtp-port"
                        className="block font-semibold text-slate-300"
                      >
                        Port
                      </label>
                      <input
                        id="email-sender-smtp-port"
                        type="number"
                        value={senderConfig.smtpPort}
                        onChange={(e) =>
                          handleUpdateSenderConfig({
                            smtpPort: Number(e.target.value) || 465,
                          })
                        }
                        className="impound-input px-2 py-1.5 text-xs font-mono w-full"
                      />
                    </div>
                    <div className="sm:col-span-5 space-y-1">
                      <label
                        htmlFor="email-sender-smtp-user"
                        className="block font-semibold text-slate-300"
                      >
                        SMTP User
                      </label>
                      <input
                        id="email-sender-smtp-user"
                        type="text"
                        placeholder="you@gmail.com"
                        value={senderConfig.smtpUser}
                        onChange={(e) =>
                          handleUpdateSenderConfig({ smtpUser: e.target.value })
                        }
                        className="impound-input px-2.5 py-1.5 text-xs w-full"
                      />
                    </div>
                    <div className="sm:col-span-12 space-y-1">
                      <label
                        htmlFor="email-sender-smtp-pass"
                        className="block font-semibold text-slate-300"
                      >
                        SMTP / Gmail App Password (saved in this browser only)
                      </label>
                      <input
                        id="email-sender-smtp-pass"
                        type="password"
                        placeholder="xxxx xxxx xxxx xxxx"
                        value={senderConfig.smtpPass}
                        onChange={(e) =>
                          handleUpdateSenderConfig({ smtpPass: e.target.value })
                        }
                        className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-5 space-y-1">
                      <label
                        htmlFor="email-sender-name"
                        className="block font-semibold text-slate-300"
                      >
                        Sender Name
                      </label>
                      <input
                        id="email-sender-name"
                        type="text"
                        placeholder="LapDyno Virtual Dyno"
                        value={senderConfig.senderName}
                        onChange={(e) =>
                          handleUpdateSenderConfig({ senderName: e.target.value })
                        }
                        className="impound-input px-2.5 py-1.5 text-xs w-full"
                      />
                    </div>
                    <div className="sm:col-span-7 space-y-1">
                      <label
                        htmlFor="email-sender-api-key"
                        className="block font-semibold text-slate-300"
                      >
                        {senderConfig.provider === 'brevo_api'
                          ? 'Brevo v3 API Key (xkeysib-...)'
                          : 'Resend API Key (re_...)'}
                      </label>
                      <input
                        id="email-sender-api-key"
                        type="password"
                        placeholder={
                          senderConfig.provider === 'brevo_api' ? 'xkeysib-...' : 're_...'
                        }
                        value={senderConfig.apiKey}
                        onChange={(e) =>
                          handleUpdateSenderConfig({ apiKey: e.target.value })
                        }
                        className="impound-input px-2.5 py-1.5 text-xs font-mono w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
