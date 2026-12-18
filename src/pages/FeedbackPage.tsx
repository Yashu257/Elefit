import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Lock,
  MessageSquareHeart,
  Send,
  Star,
} from 'lucide-react';
import { feedbackService } from '../services';
import { useAppSettings } from '../context/AppSettingsContext';

const FAVORITE_ASPECTS = [
  'Community & Leaderboard',
  '50/30/20 Scoring Fairness',
  'Weekly Check-In Accountability',
  'EleFit Scale & App Tracking',
  'Transformation Motivation',
];

function StarRatingInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div>
      <p className="text-xs font-bold text-[#111619]">{label}</p>
      <div className="mt-2 flex items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className="rounded-xl p-1.5 transition hover:scale-110"
            aria-label={`${label}: ${star} out of 5`}
          >
            <Star
              className={`h-7 w-7 transition ${
                star <= value
                  ? 'fill-[#8CE619] text-[#4D9E15]'
                  : 'fill-slate-100 text-slate-300'
              }`}
            />
          </button>
        ))}
        <span className="ml-2 font-mono text-xs font-bold text-slate-600">{value} / 5</span>
      </div>
    </div>
  );
}

export function FeedbackPage() {
  const { session } = useAppSettings();
  const [overallRating, setOverallRating] = useState(5);
  const [appExperienceRating, setAppExperienceRating] = useState(4);
  const [favoriteAspect, setFavoriteAspect] = useState(FAVORITE_ASPECTS[0]);
  const [wouldRecommend, setWouldRecommend] = useState(true);
  const [suggestions, setSuggestions] = useState('');
  const [writtenFeedback, setWrittenFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session.isAuthenticated) {
      setErrorMsg('Please sign in to submit feedback.');
      return;
    }
    if (!writtenFeedback.trim() && !suggestions.trim()) {
      setErrorMsg('Please share a brief note or suggestion before submitting.');
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const saved = await feedbackService.submitFeedback({
        challengeSlug: 'thunder-fall-2026',
        overallRating,
        appExperienceRating,
        favoriteAspect,
        wouldRecommend,
        suggestions: suggestions.trim(),
        writtenFeedback: writtenFeedback.trim(),
        submittedByPublicId: session.displayName,
      });
      setSubmittedId(saved.id);
    } catch (err) {
      console.error('[FeedbackPage] submit failed', err);
      setErrorMsg(
        err instanceof Error && err.message.startsWith('Please')
          ? err.message
          : 'Unable to save feedback right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedId(null);
    setSuggestions('');
    setWrittenFeedback('');
    setOverallRating(5);
    setAppExperienceRating(4);
  };

  return (
    <div className="pb-10">
      <section className="bg-[#111619] text-white">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9AE62E]/15 px-3 py-1 text-xs font-bold text-[#9AE62E]">
            <MessageSquareHeart className="h-3.5 w-3.5" />
            EleFit Thunder Challenge — Fall 2026
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
            Share Your Challenge Feedback
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Tell us about your transformation journey, the EleFit mobile app experience, and what
            would make our upcoming EleFit challenges even better.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 pt-6 sm:px-6 lg:px-8">
        {submittedId ? (
          <div className="rounded-3xl border border-[#D7F0BA] bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF9E1] text-[#3F8E16]">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-extrabold text-[#111619]">
              Thank You for Your Feedback!
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
              Your response has been recorded securely and is available to EleFit administrators
              under Feedback Analytics.
            </p>
            <p className="mt-3 font-mono text-xs text-slate-400">Reference: {submittedId}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/"
                className="elefit-neon-btn rounded-full px-6 py-2.5 text-sm font-extrabold"
              >
                Back to Challenge Overview
              </Link>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Submit Another Response
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-8"
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <StarRatingInput
                label="Overall Challenge Experience"
                value={overallRating}
                onChange={setOverallRating}
              />
              <StarRatingInput
                label="EleFit App Experience"
                value={appExperienceRating}
                onChange={setAppExperienceRating}
              />
            </div>

            <div>
              <p className="text-xs font-bold text-[#111619]">
                What did you enjoy most about Fall 2026?
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {FAVORITE_ASPECTS.map((aspect) => (
                  <button
                    key={aspect}
                    type="button"
                    onClick={() => setFavoriteAspect(aspect)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      favoriteAspect === aspect
                        ? 'bg-[#111619] text-[#9AE62E]'
                        : 'border border-slate-200 bg-[#F8FAF6] text-slate-600 hover:border-[#8CE619]'
                    }`}
                  >
                    {aspect}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#111619]">
                Would you join or recommend the next EleFit Challenge?
              </p>
              <div className="mt-2 flex gap-3">
                {[
                  { val: true, label: 'Yes, definitely!' },
                  { val: false, label: 'Not sure yet' },
                ].map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setWouldRecommend(opt.val)}
                    className={`rounded-2xl px-4 py-2 text-xs font-bold transition ${
                      wouldRecommend === opt.val
                        ? 'bg-[#3F8E16] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="feedback-suggestions"
                className="block text-xs font-bold text-[#111619]"
              >
                Suggestions for Improvement
              </label>
              <input
                id="feedback-suggestions"
                type="text"
                value={suggestions}
                onChange={(e) => setSuggestions(e.target.value)}
                placeholder="e.g., weekly WhatsApp reminders, scale photo tips, mid-challenge milestones..."
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-[#F8FAF6] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#65C419] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="feedback-written" className="block text-xs font-bold text-[#111619]">
                Your Written Feedback
              </label>
              <textarea
                id="feedback-written"
                rows={4}
                value={writtenFeedback}
                onChange={(e) => setWrittenFeedback(e.target.value)}
                placeholder="Share your experience with the EleFit Thunder Challenge and app..."
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-[#F8FAF6] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#65C419] focus:bg-white focus:outline-none"
              />
            </div>

            {!session.isAuthenticated && !session.isAuthLoading && (
              <p className="rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
                Please{' '}
                <Link to="/login" className="underline">
                  sign in
                </Link>{' '}
                with your EleFit account to submit feedback.
              </p>
            )}

            {errorMsg && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-col justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4D9E15]" />
                <span>
                  Feedback is private to EleFit admins (Firestore{' '}
                  <code className="font-mono">challengeFeedback</code>).
                </span>
              </p>
              <button
                type="submit"
                disabled={submitting || !session.isAuthenticated}
                className="elefit-neon-btn inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold transition disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
