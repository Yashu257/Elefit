import { Link } from 'react-router-dom';
import { AlertTriangle, Inbox, Lock, RefreshCw, ShieldCheck } from 'lucide-react';

export function PageSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-32 rounded-2xl bg-slate-200/80" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-28 rounded-2xl border border-slate-200/70 bg-white p-5">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
            <div className="mt-3 h-2.5 w-32 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 rounded-2xl border border-slate-200/70 bg-white" />
        <div className="h-72 rounded-2xl border border-slate-200/70 bg-white" />
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">Unable to load dashboard data</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#111619] px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400 shadow-xs ring-1 ring-slate-200/80">
        <Inbox className="h-5 w-5" />
      </div>
      <h4 className="mt-3.5 text-sm font-semibold text-slate-900">{title}</h4>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PrivacyRestrictedState({
  title,
  description,
  showSignInLink = true,
}: {
  title: string;
  description: string;
  showSignInLink?: boolean;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
      <div className="mx-auto max-w-lg text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111619] text-[#9AE62E]">
          <Lock className="h-5 w-5" />
        </div>
        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#EEF9E1] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#2E7D1B]">
          <ShieldCheck className="h-3.5 w-3.5" />
          Protected Access
        </span>
        <h3 className="mt-3 font-display text-lg font-extrabold text-[#111619]">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {showSignInLink && (
            <Link
              to="/login"
              className="elefit-neon-btn inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-extrabold transition"
            >
              Sign In
            </Link>
          )}
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Back to Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
