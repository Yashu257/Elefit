import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  EyeOff,
  Info,
  Lock,
  MessageSquareHeart,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trophy,
  UserCheck,
} from 'lucide-react';
import {
  APP_NOT_USED_LABEL,
  CHALLENGE_HIGHLIGHT_OPTIONS,
  COMPLETION_BARRIER_OPTIONS,
  COMPLETION_STATUS_OPTIONS,
  createInitialFeedbackFormState,
  DEFAULT_CHALLENGE_SLUG,
  FEEDBACK_SUCCESS_MESSAGE,
  FEEDBACK_SURVEY_VERSION,
  IMPROVEMENT_AREA_OPTIONS,
  NEXT_CHALLENGE_INTEREST_OPTIONS,
  PREFERRED_CHALLENGE_TYPE_OPTIONS,
  PREFERRED_SUPPORT_OPTIONS,
  shouldShowCompletionBarriers,
  shouldShowPreferredChallengeTypes,
  validateFeedbackForm,
  WOULD_RECOMMEND_OPTIONS,
  type CompletionStatusOption,
  type FeedbackFormState,
  type FeedbackValidationErrors,
  type NextChallengeInterestOption,
  type WouldRecommendOption,
} from '../data/feedbackSurveyConfig';
import { feedbackService } from '../services';
import { useAppSettings } from '../context/AppSettingsContext';

const STAR_LABELS = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'] as const;

function StarRatingField({
  id,
  questionNumber,
  question,
  required,
  value,
  disabled,
  disabledNote,
  error,
  onChange,
}: {
  id: string;
  questionNumber: string;
  question: string;
  required?: boolean;
  value: number | null;
  disabled?: boolean;
  disabledNote?: string;
  error?: string;
  onChange: (rating: number) => void;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayValue = disabled ? 0 : hovered ?? value ?? 0;

  return (
    <div id={id} className="scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-bold text-[#111619]">
          <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">{questionNumber}</span>
          {question}
          {required && <span className="ml-1 text-rose-600">*</span>}
        </p>
        {value !== null && !disabled && (
          <span className="rounded-full bg-[#EEF9E1] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2E7D1B]">
            {value} / 5 · {STAR_LABELS[value - 1]}
          </span>
        )}
        {disabled && disabledNote && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
            {disabledNote}
          </span>
        )}
      </div>

      <div
        className={`mt-3 flex flex-wrap items-center gap-1.5 ${
          disabled ? 'pointer-events-none opacity-45' : ''
        }`}
        role="radiogroup"
        aria-label={question}
        aria-disabled={disabled}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= displayValue;
          const isSelected = !disabled && value === star;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onMouseEnter={() => !disabled && setHovered(star)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => !disabled && onChange(star)}
              className={`rounded-xl border p-2 transition focus:outline-none focus:ring-2 focus:ring-[#65C419] ${
                isSelected
                  ? 'border-[#65C419] bg-[#F5FBE9]'
                  : 'border-slate-200/80 bg-white hover:border-[#8CE619] hover:scale-105'
              }`}
              aria-label={`${question}: ${star} out of 5 (${STAR_LABELS[star - 1]})`}
            >
              <Star
                className={`h-7 w-7 transition ${
                  active ? 'fill-[#8CE619] text-[#3F8E16]' : 'fill-slate-100 text-slate-300'
                }`}
              />
            </button>
          );
        })}
        {value === null && !disabled && (
          <span className="ml-2 text-xs text-slate-400">Select 1 to 5 stars</span>
        )}
      </div>

      {error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-600" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function MultiSelectGroup({
  id,
  questionNumber,
  question,
  helperText,
  options,
  selected,
  onToggle,
}: {
  id: string;
  questionNumber: string;
  question: string;
  helperText?: string;
  options: readonly string[];
  selected: string[];
  onToggle: (option: string) => void;
}) {
  return (
    <div id={id} className="scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-bold text-[#111619]">
          <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">{questionNumber}</span>
          {question}
        </p>
        <span className="text-[11px] font-medium text-slate-400">
          {selected.length > 0 ? `${selected.length} selected` : 'Select all that apply'}
        </span>
      </div>
      {helperText && <p className="mt-1 text-xs text-slate-500">{helperText}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((opt) => {
          const isChecked = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              onClick={() => onToggle(opt)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-left text-xs font-semibold transition sm:text-[13px] ${
                isChecked
                  ? 'border-[#111619] bg-[#111619] text-[#9AE62E] shadow-2xs'
                  : 'border-slate-200 bg-[#F8FAF6] text-slate-700 hover:border-[#65C419] hover:bg-white'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                  isChecked
                    ? 'border-[#9AE62E] bg-[#9AE62E] text-[#111619]'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
              </span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FeedbackPage() {
  const { session } = useAppSettings();
  const [form, setForm] = useState<FeedbackFormState>(() => createInitialFeedbackFormState());
  const [errors, setErrors] = useState<FeedbackValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submittedRecordId, setSubmittedRecordId] = useState<string | null>(null);
  const [submittedAnonymously, setSubmittedAnonymously] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const storageMode = useMemo(() => feedbackService.getStorageModeInfo(), []);

  const showQ3 = shouldShowCompletionBarriers(form.completionStatus);
  const showQ9 = shouldShowPreferredChallengeTypes(form.nextChallengeInterest);

  const requiredCompletedCount = useMemo(() => {
    let count = 0;
    if (form.challengeRating !== null) count += 1;
    if (form.completionStatus) count += 1;
    if (form.didNotUseApp || form.appRating !== null) count += 1;
    if (form.wouldRecommend) count += 1;
    if (form.nextChallengeInterest) count += 1;
    return count;
  }, [
    form.challengeRating,
    form.completionStatus,
    form.didNotUseApp,
    form.appRating,
    form.wouldRecommend,
    form.nextChallengeInterest,
  ]);

  const toggleArrayField = (
    field:
      | 'completionBarriers'
      | 'challengeHighlights'
      | 'improvementAreas'
      | 'preferredChallengeTypes'
      | 'preferredSupport',
    option: string,
  ) => {
    setForm((prev) => {
      const current = prev[field];
      const next = current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option];
      return { ...prev, [field]: next };
    });
  };

  const handleCompletionStatusChange = (status: CompletionStatusOption) => {
    setForm((prev) => ({
      ...prev,
      completionStatus: status,
      // Clear Q3 conditional answers immediately when Q2 changes to Completed
      completionBarriers: shouldShowCompletionBarriers(status) ? prev.completionBarriers : [],
    }));
    setErrors((prev) => ({ ...prev, completionStatus: undefined }));
  };

  const handleNextInterestChange = (interest: NextChallengeInterestOption) => {
    setForm((prev) => ({
      ...prev,
      nextChallengeInterest: interest,
      // Clear Q9 conditional answers immediately when Q8 changes to "Not this time"
      preferredChallengeTypes: shouldShowPreferredChallengeTypes(interest)
        ? prev.preferredChallengeTypes
        : [],
    }));
    setErrors((prev) => ({ ...prev, nextChallengeInterest: undefined }));
  };

  const handleDidNotUseAppToggle = () => {
    setForm((prev) => {
      const nextDidNotUse = !prev.didNotUseApp;
      return {
        ...prev,
        didNotUseApp: nextDidNotUse,
        appRating: nextDidNotUse ? null : prev.appRating,
      };
    });
    setErrors((prev) => ({ ...prev, appRating: undefined }));
  };

  const handleAnonymousToggle = (nextAnonymous: boolean) => {
    setForm((prev) => ({
      ...prev,
      isAnonymous: nextAnonymous,
      // Anonymous responses cannot store contact identity or testimonial contact consent
      testimonialConsent: nextAnonymous ? false : prev.testimonialConsent,
    }));
  };

  const performSave = async () => {
    if (submittingRef.current) return;

    const validationErrors = validateFeedbackForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setSubmitError('Please complete all required questions highlighted below before submitting.');
      const firstField = Object.keys(validationErrors)[0];
      const el = document.getElementById(`field-${firstField}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setErrors({});
    setSubmitError(null);
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const saved = await feedbackService.submitFeedback({
        challengeId: feedbackService.getActiveChallengeId(),
        challengeSlug: DEFAULT_CHALLENGE_SLUG,
        surveyVersion: FEEDBACK_SURVEY_VERSION,
        isAnonymous: form.isAnonymous,
        // Strictly null when anonymous — never link UID, email, or name
        userId: form.isAnonymous ? null : session.authUid,
        challengeRating: form.challengeRating as number,
        completionStatus: form.completionStatus as CompletionStatusOption,
        completionBarriers: showQ3 ? form.completionBarriers : [],
        challengeHighlights: form.challengeHighlights,
        appRating: form.didNotUseApp ? null : form.appRating,
        didNotUseApp: form.didNotUseApp,
        appUsageStatus: form.didNotUseApp ? 'did_not_use' : 'used',
        improvementAreas: form.improvementAreas,
        wouldRecommend: form.wouldRecommend as WouldRecommendOption,
        nextChallengeInterest: form.nextChallengeInterest as NextChallengeInterestOption,
        preferredChallengeTypes: showQ9 ? form.preferredChallengeTypes : [],
        preferredSupport: form.preferredSupport,
        personalAchievement: form.personalAchievement.trim(),
        writtenFeedback: form.writtenFeedback.trim(),
        testimonialConsent: form.isAnonymous ? false : form.testimonialConsent,
      });

      // Clear form ONLY after confirmed save
      setSubmittedAnonymously(saved.isAnonymous);
      setSubmittedRecordId(saved.id);
      setForm(createInitialFeedbackFormState());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      // Preserve ALL entered answers on failure so user can retry without re-typing
      setSubmitError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to save your feedback right now. Your answers have been preserved — please retry.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await performSave();
  };

  const jumpToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const sectionNav = [
    { id: 'section-challenge', label: '1. Challenge (Q1–Q4)' },
    { id: 'section-app', label: '2. App (Q5–Q7)' },
    { id: 'section-newyear', label: '3. New Year 2027 (Q8–Q10)' },
    { id: 'section-written', label: '4. Written (Q11–Q13)' },
  ];

  return (
    <div className="pb-12">
      {/* Dark Charcoal Header — preserves existing portal design */}
      <section className="bg-[#111619] text-white">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9AE62E]/15 px-3 py-1 text-xs font-bold text-[#9AE62E]">
              <MessageSquareHeart className="h-3.5 w-3.5" />
              EleFit Thunder Challenge — Fall 2026
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-300">
              Survey {FEEDBACK_SURVEY_VERSION}
            </span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Share Your Challenge Feedback
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Help us elevate the EleFit mobile app and shape our upcoming New Year 2027 Challenge.
            Takes 2–3 minutes across four quick sections.
          </p>

          {/* In-form Section Quick Navigation — preserves all entered answers */}
          {!submittedRecordId && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <div className="flex flex-wrap gap-1.5">
                {sectionNav.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => jumpToSection(s.id)}
                    className="rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-[#9AE62E]/60 hover:text-[#9AE62E]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <span className="font-mono text-xs font-bold text-[#9AE62E]">
                {requiredCompletedCount} / 5 required answered
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:px-8">
        {submittedRecordId ? (
          <div
            className="rounded-3xl border border-[#D7F0BA] bg-white p-8 text-center shadow-sm sm:p-10"
            role="status"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-extrabold text-[#111619]">
              Feedback Submitted
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed font-medium text-slate-700">
              {FEEDBACK_SUCCESS_MESSAGE}
            </p>
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-2">
              {submittedAnonymously && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  <EyeOff className="h-3.5 w-3.5" />
                  Submitted anonymously (no identity linked)
                </span>
              )}
              <span className="rounded-full bg-[#F5FBE9] px-3 py-1 font-mono text-[11px] text-slate-500">
                Ref: {submittedRecordId}
              </span>
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/"
                className="elefit-neon-btn rounded-full px-6 py-2.5 text-sm font-extrabold"
              >
                Back to Challenge Overview
              </Link>
              <Link
                to="/leaderboard"
                className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                View Leaderboard
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            {/* Development environment protection banner (shown only when production writes are locked off) */}
            {storageMode.isProductionProtected && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-bold">{storageMode.label}</p>
                  <p className="mt-0.5 leading-relaxed text-amber-800">{storageMode.description}</p>
                </div>
              </div>
            )}

            {/* Anonymous vs Identified Privacy Mode Card */}
            <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[#111619]">
                    Privacy Preference
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Choose whether to submit anonymously or link your feedback to your signed-in
                    EleFit account.
                  </p>
                </div>
                <div className="inline-flex shrink-0 rounded-2xl border border-slate-200 bg-[#F8FAF6] p-1">
                  <button
                    type="button"
                    onClick={() => handleAnonymousToggle(false)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      !form.isAnonymous
                        ? 'bg-[#111619] text-[#9AE62E] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAnonymousToggle(true)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      form.isAnonymous
                        ? 'bg-[#111619] text-[#9AE62E] shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Submit Anonymously
                  </button>
                </div>
              </div>

              {form.isAnonymous ? (
                <div className="mt-3 flex items-start gap-2 rounded-2xl border border-[#D7F0BA] bg-[#F5FBE9]/70 px-3.5 py-2.5 text-xs text-slate-700">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3F8E16]" />
                  <span>
                    <strong>Anonymous Mode active:</strong> Your feedback document will store{' '}
                    <code className="font-mono">userId: null</code> with zero email, name, or
                    profile details, and will appear strictly as <strong>Anonymous</strong> in the
                    Admin Dashboard and CSV exports. Testimonial contact consent (Q13) is disabled
                    because we will not store your identity.
                  </span>
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-slate-500">
                  {session.isAuthenticated
                    ? 'Signed in: your submission is protected against duplicate entries and visible only to authorized EleFit administrators.'
                    : 'Not signed in: you can still complete the form or switch to Anonymous Mode. In live Firestore, authenticated sign-in is required to submit.'}
                </p>
              )}
            </section>

            {/* ============================================================
                SECTION 1 — CHALLENGE EXPERIENCE (Q1–Q4)
               ============================================================ */}
            <section
              id="section-challenge"
              className="scroll-mt-24 space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8"
            >
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
                  <Trophy className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3F8E16]">
                    Section 1 of 4
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[#111619]">
                    Challenge Experience
                  </h2>
                </div>
              </div>

              {/* Q1 */}
              <StarRatingField
                id="field-challengeRating"
                questionNumber="Q1."
                question="How would you rate your overall challenge experience?"
                required
                value={form.challengeRating}
                error={errors.challengeRating}
                onChange={(rating) => {
                  setForm((prev) => ({ ...prev, challengeRating: rating }));
                  setErrors((prev) => ({ ...prev, challengeRating: undefined }));
                }}
              />

              {/* Q2 */}
              <div id="field-completionStatus" className="scroll-mt-24 border-t border-slate-100 pt-6">
                <p className="text-sm font-bold text-[#111619]">
                  <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">Q2.</span>
                  Did you complete the Fall 2026 challenge?
                  <span className="ml-1 text-rose-600">*</span>
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3" role="radiogroup">
                  {COMPLETION_STATUS_OPTIONS.map((option) => {
                    const selected = form.completionStatus === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleCompletionStatusChange(option)}
                        className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-left text-xs font-bold transition sm:text-[13px] ${
                          selected
                            ? 'border-[#3F8E16] bg-[#EEF9E1] text-[#111619] ring-1 ring-[#65C419]'
                            : 'border-slate-200 bg-[#F8FAF6] text-slate-700 hover:border-[#8CE619] hover:bg-white'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            selected ? 'border-[#3F8E16] bg-[#3F8E16]' : 'border-slate-300 bg-white'
                          }`}
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                        <span>{option}</span>
                      </button>
                    );
                  })}
                </div>
                {errors.completionStatus && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-600" role="alert">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.completionStatus}
                  </p>
                )}
              </div>

              {/* Q3 — Conditional on Q2 non-completion */}
              {showQ3 && (
                <div className="rounded-2xl border border-[#D7F0BA] bg-[#F8FCF3] p-5">
                  <MultiSelectGroup
                    id="field-completionBarriers"
                    questionNumber="Q3."
                    question="What prevented you from completing the challenge?"
                    helperText="Your honest feedback helps us remove friction in future challenges."
                    options={COMPLETION_BARRIER_OPTIONS}
                    selected={form.completionBarriers}
                    onToggle={(opt) => toggleArrayField('completionBarriers', opt)}
                  />
                </div>
              )}

              {/* Q4 */}
              <div className="border-t border-slate-100 pt-6">
                <MultiSelectGroup
                  id="field-challengeHighlights"
                  questionNumber="Q4."
                  question="What did you enjoy most about the challenge?"
                  options={CHALLENGE_HIGHLIGHT_OPTIONS}
                  selected={form.challengeHighlights}
                  onToggle={(opt) => toggleArrayField('challengeHighlights', opt)}
                />
              </div>
            </section>

            {/* ============================================================
                SECTION 2 — ELEFIT APP EXPERIENCE (Q5–Q7)
               ============================================================ */}
            <section
              id="section-app"
              className="scroll-mt-24 space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8"
            >
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3F8E16]">
                    Section 2 of 4
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[#111619]">
                    EleFit App Experience
                  </h2>
                </div>
              </div>

              {/* Q5 */}
              <div className="space-y-3">
                <StarRatingField
                  id="field-appRating"
                  questionNumber="Q5."
                  question="How would you rate your EleFit app experience?"
                  required={!form.didNotUseApp}
                  value={form.appRating}
                  disabled={form.didNotUseApp}
                  disabledNote="Excluded from numerical rating"
                  error={errors.appRating}
                  onChange={(rating) => {
                    setForm((prev) => ({ ...prev, appRating: rating, didNotUseApp: false }));
                    setErrors((prev) => ({ ...prev, appRating: undefined }));
                  }}
                />

                <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200 bg-[#F8FAF6] px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#65C419]">
                  <input
                    type="checkbox"
                    checked={form.didNotUseApp}
                    onChange={handleDidNotUseAppToggle}
                    className="h-4 w-4 rounded border-slate-300 accent-[#3F8E16]"
                  />
                  <span>{APP_NOT_USED_LABEL}</span>
                </label>
              </div>

              {/* Q6 */}
              <div className="border-t border-slate-100 pt-6">
                <MultiSelectGroup
                  id="field-improvementAreas"
                  questionNumber="Q6."
                  question="Which areas of EleFit need improvement?"
                  options={IMPROVEMENT_AREA_OPTIONS}
                  selected={form.improvementAreas}
                  onToggle={(opt) => toggleArrayField('improvementAreas', opt)}
                />
              </div>

              {/* Q7 */}
              <div id="field-wouldRecommend" className="scroll-mt-24 border-t border-slate-100 pt-6">
                <p className="text-sm font-bold text-[#111619]">
                  <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">Q7.</span>
                  Would you recommend EleFit to friends and family?
                  <span className="ml-1 text-rose-600">*</span>
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3" role="radiogroup">
                  {WOULD_RECOMMEND_OPTIONS.map((option) => {
                    const selected = form.wouldRecommend === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setForm((prev) => ({
                            ...prev,
                            wouldRecommend: option as WouldRecommendOption,
                          }));
                          setErrors((prev) => ({ ...prev, wouldRecommend: undefined }));
                        }}
                        className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold transition sm:text-sm ${
                          selected
                            ? 'border-[#3F8E16] bg-[#3F8E16] text-white shadow-xs'
                            : 'border-slate-200 bg-[#F8FAF6] text-slate-700 hover:border-[#8CE619] hover:bg-white'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
                {errors.wouldRecommend && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-600" role="alert">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.wouldRecommend}
                  </p>
                )}
              </div>
            </section>

            {/* ============================================================
                SECTION 3 — NEW YEAR 2027 CHALLENGE (Q8–Q10)
               ============================================================ */}
            <section
              id="section-newyear"
              className="scroll-mt-24 space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8"
            >
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3F8E16]">
                    Section 3 of 4
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[#111619]">
                    New Year 2027 Challenge
                  </h2>
                </div>
              </div>

              {/* Q8 */}
              <div id="field-nextChallengeInterest" className="scroll-mt-24">
                <p className="text-sm font-bold text-[#111619]">
                  <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">Q8.</span>
                  Would you participate in the EleFit New Year 2027 Challenge?
                  <span className="ml-1 text-rose-600">*</span>
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3" role="radiogroup">
                  {NEXT_CHALLENGE_INTEREST_OPTIONS.map((option) => {
                    const selected = form.nextChallengeInterest === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleNextInterestChange(option)}
                        className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-left text-xs font-bold transition sm:text-[13px] ${
                          selected
                            ? 'border-[#3F8E16] bg-[#EEF9E1] text-[#111619] ring-1 ring-[#65C419]'
                            : 'border-slate-200 bg-[#F8FAF6] text-slate-700 hover:border-[#8CE619] hover:bg-white'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            selected ? 'border-[#3F8E16] bg-[#3F8E16]' : 'border-slate-300 bg-white'
                          }`}
                        >
                          {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                        </span>
                        <span>{option}</span>
                      </button>
                    );
                  })}
                </div>
                {errors.nextChallengeInterest && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-600" role="alert">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.nextChallengeInterest}
                  </p>
                )}
              </div>

              {/* Q9 — Conditional on Q8 Yes or Interested */}
              {showQ9 && (
                <div className="rounded-2xl border border-[#D7F0BA] bg-[#F8FCF3] p-5">
                  <MultiSelectGroup
                    id="field-preferredChallengeTypes"
                    questionNumber="Q9."
                    question="What type of challenge would you prefer?"
                    options={PREFERRED_CHALLENGE_TYPE_OPTIONS}
                    selected={form.preferredChallengeTypes}
                    onToggle={(opt) => toggleArrayField('preferredChallengeTypes', opt)}
                  />
                </div>
              )}

              {/* Q10 */}
              <div className="border-t border-slate-100 pt-6">
                <MultiSelectGroup
                  id="field-preferredSupport"
                  questionNumber="Q10."
                  question="What additional support would you like during the next challenge?"
                  options={PREFERRED_SUPPORT_OPTIONS}
                  selected={form.preferredSupport}
                  onToggle={(opt) => toggleArrayField('preferredSupport', opt)}
                />
              </div>
            </section>

            {/* ============================================================
                SECTION 4 — WRITTEN FEEDBACK (Q11–Q13)
               ============================================================ */}
            <section
              id="section-written"
              className="scroll-mt-24 space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8"
            >
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
                  <MessageSquareHeart className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#3F8E16]">
                    Section 4 of 4
                  </p>
                  <h2 className="font-display text-lg font-extrabold text-[#111619]">
                    Written Feedback
                  </h2>
                </div>
              </div>

              {/* Q11 */}
              <div>
                <label
                  htmlFor="field-personalAchievement"
                  className="block text-sm font-bold text-[#111619]"
                >
                  <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">Q11.</span>
                  What was your biggest personal achievement during the challenge?
                  <span className="ml-1.5 text-xs font-normal text-slate-400">(Optional)</span>
                </label>
                <textarea
                  id="field-personalAchievement"
                  rows={3}
                  maxLength={2000}
                  value={form.personalAchievement}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, personalAchievement: e.target.value }))
                  }
                  placeholder="e.g., dropped 4% body fat, built a consistent 5x/week workout routine, improved energy..."
                  className="mt-2.5 w-full rounded-2xl border border-slate-200 bg-[#F8FAF6] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#65C419] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Q12 */}
              <div>
                <label
                  htmlFor="field-writtenFeedback"
                  className="block text-sm font-bold text-[#111619]"
                >
                  <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">Q12.</span>
                  What could we have done better?
                  <span className="ml-1.5 text-xs font-normal text-slate-400">(Optional)</span>
                </label>
                <textarea
                  id="field-writtenFeedback"
                  rows={4}
                  maxLength={3000}
                  value={form.writtenFeedback}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, writtenFeedback: e.target.value }))
                  }
                  placeholder="Share any ideas, friction points, or suggestions to make future challenges and the EleFit app better..."
                  className="mt-2.5 w-full rounded-2xl border border-slate-200 bg-[#F8FAF6] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#65C419] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Q13 */}
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAF6] p-4">
                <label
                  className={`flex items-start gap-3 ${
                    form.isAnonymous ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  }`}
                >
                  <input
                    id="field-testimonialConsent"
                    type="checkbox"
                    disabled={form.isAnonymous}
                    checked={form.isAnonymous ? false : form.testimonialConsent}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, testimonialConsent: e.target.checked }))
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#3F8E16]"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#111619]">
                      <span className="mr-1.5 font-mono text-xs text-[#3F8E16]">Q13.</span>
                      May we contact you about sharing your fitness journey as an EleFit
                      testimonial?
                      <span className="ml-1.5 text-xs font-normal text-slate-400">(Optional)</span>
                    </p>
                    <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4D9E15]" />
                      <span>
                        {form.isAnonymous
                          ? 'Disabled while Submit Anonymously is selected because no identity or contact information is stored. Turn off Anonymous Mode if you would like EleFit to reach out.'
                          : 'Contact consent only — this is not permission to publish a testimonial. EleFit will always obtain your separate explicit permission before publishing any quote or story.'}
                      </span>
                    </p>
                  </div>
                </label>
              </div>
            </section>

            {/* Validation / Network Failure Banner with Retry */}
            {submitError && (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs text-rose-800 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <p className="font-bold text-rose-900">Submission could not be completed</p>
                    <p className="mt-0.5 leading-relaxed">{submitError}</p>
                  </div>
                </div>
                {Object.keys(errors).length === 0 && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void performSave()}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-rose-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-800 disabled:opacity-60"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Submission
                  </button>
                )}
              </div>
            )}

            {/* Sign-in required prompt when connected to Firestore (from PR #1) */}
            {!session.isAuthenticated &&
              !session.isAuthLoading &&
              storageMode.mode !== 'local-dev-sandbox' && (
                <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                  Please{' '}
                  <Link to="/login" className="underline hover:text-amber-950">
                    sign in
                  </Link>{' '}
                  with your EleFit account to submit feedback to Firestore.
                </p>
              )}

            {/* Submit Bar */}
            <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white px-6 py-5 shadow-xs sm:flex-row sm:items-center">
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4D9E15]" />
                <span>
                  Stored securely in <code className="font-mono">challengeFeedback</code> (version{' '}
                  <code className="font-mono">{FEEDBACK_SURVEY_VERSION}</code>). Restricted to
                  authorized EleFit administrators — never shared with other participants, and never
                  includes scan images or body measurements.
                </span>
              </p>

              <button
                type="submit"
                disabled={
                  submitting ||
                  (!session.isAuthenticated && storageMode.mode !== 'local-dev-sandbox')
                }
                className="elefit-neon-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Saving Feedback...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
