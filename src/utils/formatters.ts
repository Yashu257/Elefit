import type { DisplayUnit, ReviewStatus, SubmissionType } from '../types/challenge';

const KG_TO_LB = 2.2046226218;

export function convertWeight(kg: number | null | undefined, unit: DisplayUnit): number | null {
  if (kg === null || kg === undefined || Number.isNaN(kg)) return null;
  const val = unit === 'lb' ? kg * KG_TO_LB : kg;
  return Math.round(val * 100) / 100;
}

export function formatWeight(kg: number | null | undefined, unit: DisplayUnit, decimals = 1): string {
  const converted = convertWeight(kg, unit);
  if (converted === null) return '—';
  return `${converted.toFixed(decimals)} ${unit}`;
}

export function formatWeightDelta(kgDelta: number | null | undefined, unit: DisplayUnit): string {
  if (kgDelta === null || kgDelta === undefined || Number.isNaN(kgDelta)) return '—';
  const converted = unit === 'lb' ? kgDelta * KG_TO_LB : kgDelta;
  const sign = converted > 0 ? '+' : '';
  return `${sign}${converted.toFixed(2)} ${unit}`;
}

export function formatPercent(value: number | null | undefined, options?: { showSign?: boolean; decimals?: number }): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const decimals = options?.decimals ?? 2;
  const sign = options?.showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toFixed(decimals);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function formatMonthDay(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function formatChallengeStatus(status: string): string {
  const map: Record<string, string> = {
    registrationOpen: 'Registration Open',
    active: 'Active',
    inProgress: 'In Progress',
    completed: 'Completed',
    closed: 'Closed',
    draft: 'Draft',
  };
  return map[status] ?? status.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
}

export function formatSubmissionType(type: SubmissionType): string {
  switch (type) {
    case 'baseline':
      return 'Baseline';
    case 'weeklyCheckIn':
      return 'Weekly Check-In';
    case 'finalSubmission':
      return 'Final Submission';
    default:
      return type;
  }
}

export function formatReviewStatus(status: ReviewStatus): string {
  switch (status) {
    case 'approved':
      return 'Approved';
    case 'pending':
      return 'Pending Review';
    case 'rejected':
      return 'Rejected';
    case 'needsRevision':
      return 'Needs Revision';
    default:
      return status.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  }
}

export function normalizeSourceLabel(rawSource: string | null | undefined): string {
  if (!rawSource) return 'Unspecified';
  const key = rawSource.trim().toLowerCase();
  if (key === 'elefit8electrodescale' || key === 'elefit 8-electrode scale') {
    return 'EleFit 8-Electrode Scale';
  }
  if (key === 'elefit 4-electrode scale' || key === 'elefit4electrodescale') {
    return 'EleFit 4-Electrode Scale';
  }
  if (key === 'thirdpartyscan' || key === 'third-party scan/report') {
    return 'Third-Party Scan / Report';
  }
  if (key === 'manualentry' || key === 'manual entry') {
    return 'Manual Entry';
  }
  if (key === 'profileprefill' || key === 'profile prefill') {
    return 'Profile Prefill';
  }
  return rawSource;
}
