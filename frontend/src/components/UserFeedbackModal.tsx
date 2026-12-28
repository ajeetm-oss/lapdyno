import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bug,
  CheckCircle2,
  Lightbulb,
  Loader2,
  MessageSquare,
  Send,
  Star,
  X,
} from 'lucide-react';
import {
  submitUserFeedback,
  type UsabilityScreenId,
  type UserFeedbackCategory,
} from '../usageTelemetry';
import { ModalShell } from './ModalShell';
import { TrackDynoLogo } from './TrackDynoLogo';

interface UserFeedbackModalProps {
  activeScreen: UsabilityScreenId;
  contextSummary: string;
  initialCategory?: UserFeedbackCategory;
  onClose: () => void;
}

const CATEGORY_OPTIONS: Array<{
  id: UserFeedbackCategory;
  label: string;
  shortDesc: string;
  placeholder: string;
  activeClass: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'candid_feedback',
    label: 'Candid Feedback',
    shortDesc: 'First impressions, confusing UI, WHP sanity check',
    placeholder:
      'Be completely candid — what worked smoothly, what felt confusing or clunky, and how did the WHP / torque numbers match what you expected?',
    activeClass: 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200',
    icon: MessageSquare,
  },
  {
    id: 'feature_request',
    label: 'Request a Feature',
    shortDesc: 'Logger formats, cars, comparisons, exports',
    placeholder:
      'What feature, data logger format, car profile, comparison view, or workflow would make LapDyno most useful for you?',
    activeClass: 'bg-sky-500/15 border-sky-400/60 text-sky-200',
    icon: Lightbulb,
  },
  {
    id: 'bug_report',
    label: 'Report a Bug',
    shortDesc: 'Upload issue, wrong car/weather, UI glitch',
    placeholder:
      'What happened vs. what you expected? Mentioning the logger format (.xrk, .vbo, .csv, .zip, etc.) or car helps us reproduce it fast.',
    activeClass: 'bg-amber-500/15 border-amber-400/60 text-amber-200',
    icon: Bug,
  },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Rough',
  2: 'Needs Work',
  3: 'Okay',
  4: 'Solid',
  5: 'Awesome',
};

export const UserFeedbackModal: React.FC<UserFeedbackModalProps> = ({
  activeScreen,
  contextSummary,
  initialCategory = 'candid_feedback',
  onClose,
}) => {
  const [category, setCategory] = useState<UserFeedbackCategory>(initialCategory);
  const [rating, setRating] = useState<number>(0);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const t = setTimeout(() => textareaRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, []);

  const activeCategoryMeta =
    CATEGORY_OPTIONS.find((c) => c.id === category) || CATEGORY_OPTIONS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      setErrorMsg('Please write a quick note before sending.');
      textareaRef.current?.focus();
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await submitUserFeedback({
        feedbackType: category,
        rating,
        message: trimmed,
        contact: contact.trim(),
        contextSummary: includeContext ? contextSummary : '',
        activeScreen,
      });
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not submit feedback right now. Please check your connection and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForAnother = () => {
    setSubmitted(false);
    setMessage('');
    setErrorMsg(null);
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  return (
    <ModalShell
      id="user-feedback-modal-backdrop"
      ariaLabelledBy="user-feedback-modal-title"
      maxWidthClass="max-w-xl"
      closeOnBackdrop
      onClose={onClose}
    >
      <div className="w-full rounded-xl bg-[#0F141D] border border-[#2C3A4E] shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)]">
        {/* Modal Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 bg-[#151C28] border-b border-[#263346] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TrackDynoLogo size={26} showWordmark showBeta />
            <span className="hidden sm:inline text-[#2C3A4E]">|</span>
            <h2
              id="user-feedback-modal-title"
              className="text-sm font-bold text-[#F1F5F9] truncate"
            >
              Candid Feedback, Feature Requests &amp; Bugs
            </h2>
          </div>

          <button
            id="close-feedback-modal-btn"
            type="button"
            onClick={onClose}
            className="p-2 sm:p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#1E293B] cursor-pointer shrink-0"
            aria-label="Close Feedback Modal"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-400/45 text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-[#F8FAFC]">
                Thanks &mdash; Your Note Was Received!
              </h3>
              <p className="text-xs sm:text-sm text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                Every candid comment, feature idea, and bug report goes directly into our weekly
                LapDyno engineering &amp; usability review.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                id="feedback-send-another-btn"
                type="button"
                onClick={handleResetForAnother}
                className="px-4 py-2 rounded-lg bg-[#162031] hover:bg-[#1E2B42] border border-[#2C3E58] text-xs sm:text-sm font-semibold text-[#E2E8F0] cursor-pointer transition-colors"
              >
                Send Another Note
              </button>
              <button
                id="feedback-done-btn"
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0D12] text-xs sm:text-sm font-bold cursor-pointer transition-colors"
              >
                Back to LapDyno
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4">
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              Helping test LapDyno Beta? Tell us what felt confusing, what broke, or what you wish
              it did next. <strong className="text-[#E2E8F0]">Blunt &amp; anonymous notes</strong>{' '}
              are super welcome.
            </p>

            {/* Category Selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#CBD5E1] mb-2">
                What would you like to share?
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {CATEGORY_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = category === opt.id;
                  return (
                    <button
                      key={opt.id}
                      id={`feedback-type-${opt.id}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(opt.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                        active
                          ? opt.activeClass
                          : 'bg-[#0B1018] border-[#1F2C3F] text-[#94A3B8] hover:text-[#E2E8F0] hover:border-[#334766]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        {opt.label}
                      </span>
                      <span className="text-xs opacity-85 leading-snug">{opt.shortDesc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional 1-5 Quick Experience Rating */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#CBD5E1]">
                  Overall Experience So Far{' '}
                  <span className="font-normal normal-case text-[#94A3B8]">(optional)</span>
                </span>
                {rating > 0 && (
                  <span className="text-xs font-mono text-amber-300">
                    {rating}/5 &mdash; {RATING_LABELS[rating]}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((val) => {
                  const filled = val <= rating;
                  return (
                    <button
                      key={val}
                      id={`feedback-rating-${val}`}
                      type="button"
                      aria-pressed={rating === val}
                      onClick={() => setRating((prev) => (prev === val ? 0 : val))}
                      title={`Rate ${val} out of 5 (${RATING_LABELS[val]})`}
                      aria-label={`Rate ${val} out of 5`}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        filled
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                          : 'bg-[#0B1018] border-[#1F2C3F] text-[#94A3B8] hover:text-[#CBD5E1] hover:border-[#334766]'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${filled ? 'fill-amber-400 text-amber-400' : ''}`}
                      />
                      <span>{val}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message Input */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="feedback-message-textarea"
                  className="text-xs font-bold uppercase tracking-wider text-[#CBD5E1]"
                >
                  Your Message <span className="text-amber-400">*</span>
                </label>
                <span className="text-[11px] font-mono text-[#64748B]">
                  {message.length}/3500
                </span>
              </div>
              <textarea
                id="feedback-message-textarea"
                ref={textareaRef}
                rows={5}
                maxLength={3500}
                required
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder={activeCategoryMeta.placeholder}
                className="impound-input w-full px-3 py-2.5 text-xs sm:text-sm leading-relaxed resize-y min-h-[112px]"
              />
            </div>

            {/* Optional Contact */}
            <div>
              <label
                htmlFor="feedback-contact-input"
                className="block text-xs font-bold uppercase tracking-wider text-[#CBD5E1] mb-1.5"
              >
                Name or Email{' '}
                <span className="font-normal normal-case text-[#64748B]">
                  (optional &mdash; leave blank to stay anonymous)
                </span>
              </label>
              <input
                id="feedback-contact-input"
                type="text"
                maxLength={160}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="e.g. Alex / alex@example.com (if you'd like a follow-up)"
                className="impound-input w-full px-3 py-2 text-xs sm:text-sm"
              />
            </div>

            {/* Optional Session Context Toggle */}
            {contextSummary && (
              <label className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#0B1018] border border-[#1E2A3B] cursor-pointer select-none">
                <input
                  id="feedback-include-context-checkbox"
                  type="checkbox"
                  checked={includeContext}
                  onChange={(e) => setIncludeContext(e.target.checked)}
                  className="mt-0.5 accent-sky-400"
                />
                <span className="text-[11px] leading-relaxed text-[#94A3B8]">
                  Include current screen &amp; car/logger summary to help reproduce issues:{' '}
                  <code className="font-mono text-sky-300 break-words">{contextSummary}</code>
                </span>
              </label>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 p-3 rounded-lg bg-red-950/45 border border-red-500/45 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="pt-2 border-t border-[#1E293B] flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#162031] hover:bg-[#1E2B42] border border-[#2B3B52] text-xs sm:text-sm font-semibold text-[#CBD5E1] cursor-pointer transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                id="submit-feedback-btn"
                type="submit"
                disabled={isSubmitting || message.trim().length < 3}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0A0D12] border border-amber-300 text-xs sm:text-sm font-bold cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending&hellip;</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Feedback</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </ModalShell>
  );
};
