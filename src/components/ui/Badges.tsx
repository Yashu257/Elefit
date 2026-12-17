import { Award, CheckCircle2, Clock, ShieldAlert, XCircle } from 'lucide-react';
import type { ReviewStatus } from '../../types/challenge';
import { formatReviewStatus } from '../../utils/formatters';

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <CheckCircle2 className="h-3 w-3" />
        Approved
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
        <Clock className="h-3 w-3" />
        Pending Review
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
        <XCircle className="h-3 w-3" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700 ring-1 ring-inset ring-orange-600/20">
      <ShieldAlert className="h-3 w-3" />
      {formatReviewStatus(status)}
    </span>
  );
}

export function CompletionBadge({
  hasBaseline,
  hasFinal,
}: {
  hasBaseline: boolean;
  hasFinal: boolean;
}) {
  if (hasBaseline && hasFinal) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <CheckCircle2 className="h-3 w-3" />
        Baseline + Final
      </span>
    );
  }
  if (hasBaseline && !hasFinal) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
        <Clock className="h-3 w-3" />
        Pending Final
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-300/60">
      Missing Baseline
    </span>
  );
}

export function EligibilityBadge({
  eligibleForPrizes,
  disqualified,
  prizeQualifiedComplete,
}: {
  eligibleForPrizes: boolean;
  disqualified: boolean;
  prizeQualifiedComplete?: boolean;
}) {
  if (disqualified) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-inset ring-rose-600/20">
        <XCircle className="h-3 w-3" />
        Disqualified
      </span>
    );
  }
  if (!eligibleForPrizes) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-300/60">
        Not Prize Eligible
      </span>
    );
  }
  if (prizeQualifiedComplete === false) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-300/70"
        title="Marked prize-eligible on enrollment, awaiting approved final measurement"
      >
        <Clock className="h-3 w-3 text-amber-600" />
        Eligible · Pending Final
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
      <Award className="h-3 w-3" />
      Prize Qualified
    </span>
  );
}

export function RankBadge({ rank }: { rank: number | null }) {
  if (rank === null) {
    return <span className="text-xs font-medium text-slate-400">—</span>;
  }
  if (rank === 1) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#111417] text-xs font-bold text-[#34D399] ring-1 ring-emerald-500/40 tabular-nums">
        1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-slate-100 tabular-nums">
        2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold text-white tabular-nums">
        3
      </span>
    );
  }
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-700 tabular-nums">
      {rank}
    </span>
  );
}
