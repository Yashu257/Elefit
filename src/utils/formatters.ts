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
    case 'needsClarification':
      return 'Needs Clarification';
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

function normalizeNameToken(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Returns the trimmed alternative name / alias ONLY when it exists and is genuinely
 * distinct from the primary name (case- and whitespace-insensitive).
 * Never duplicates identical values (e.g., Raj / Raj -> null) and never invents aliases.
 */
export function extractDistinctAlias(
  primaryName: string | null | undefined,
  alias: string | null | undefined,
): string | null {
  const cleanAlias = typeof alias === 'string' ? alias.trim() : '';
  if (!cleanAlias) return null;

  const cleanPrimary = typeof primaryName === 'string' ? primaryName.trim() : '';
  if (!cleanPrimary) return null;

  const normPrimary = normalizeNameToken(cleanPrimary);
  const normAlias = normalizeNameToken(cleanAlias);
  if (normPrimary === normAlias) return null;

  // Guard against double-wrapping if primaryName already includes "(alias)"
  if (normPrimary.endsWith(`(${normAlias})`)) return null;

  return cleanAlias;
}

/**
 * Dynamically formats any participant's name consistently across the portal:
 * - Two distinct names: "Primary Name (Alternative Name)" (e.g., "Shrini (Ranatunga)")
 * - Single name or identical primary/alias: "Primary Name" (e.g., "Raj", "Naveen Vanam")
 * - Optional fallback disambiguator only when two distinct participants share an
 *   identical primary name with no distinct alias.
 */
export function formatParticipantDisplayName(
  primaryName: string | null | undefined,
  alias?: string | null | undefined,
  fallbackDisambiguator?: string | null,
): string {
  const cleanPrimary = typeof primaryName === 'string' ? primaryName.trim() : '';
  const distinctAlias = extractDistinctAlias(cleanPrimary, alias);

  if (cleanPrimary && distinctAlias) {
    return `${cleanPrimary} (${distinctAlias})`;
  }
  if (cleanPrimary && fallbackDisambiguator && fallbackDisambiguator.trim()) {
    return `${cleanPrimary} (${fallbackDisambiguator.trim()})`;
  }
  if (cleanPrimary) return cleanPrimary;
  if (typeof alias === 'string' && alias.trim()) return alias.trim();
  return 'EleFit Member';
}

function readNonEmptyString(val: unknown): string | null {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

/**
 * Resolves primary name, distinct alias, and formatted "Primary Name (Alternative Name)"
 * from live Firestore participant / leaderboard / user documents without inventing names.
 */
export function resolveFirestoreParticipantName(sources: {
  participantData?: Record<string, unknown> | null;
  leaderboardData?: Record<string, unknown> | null;
  userData?: Record<string, unknown> | null;
}): {
  primaryName: string;
  alias: string | null;
  displayName: string;
} {
  const p = sources.participantData ?? null;
  const lb = sources.leaderboardData ?? null;
  const u = sources.userData ?? null;

  const firstName = readNonEmptyString(u?.firstName);
  const lastName = readNonEmptyString(u?.lastName);
  const userFullName =
    firstName && lastName ? `${firstName} ${lastName}` : firstName ?? readNonEmptyString(u?.name);

  const primaryName =
    readNonEmptyString(p?.name) ??
    userFullName ??
    readNonEmptyString(lb?.name) ??
    readNonEmptyString(p?.displayName) ??
    readNonEmptyString(lb?.displayName) ??
    readNonEmptyString(u?.displayName) ??
    'EleFit Member';

  const aliasCandidates: Array<string | null> = [
    readNonEmptyString(p?.alias),
    readNonEmptyString(p?.nickname),
    readNonEmptyString(lb?.alias),
    readNonEmptyString(lb?.nickname),
    readNonEmptyString(u?.alias),
    readNonEmptyString(u?.nickname),
    readNonEmptyString(p?.displayName),
    readNonEmptyString(lb?.displayName),
    readNonEmptyString(u?.displayName),
  ];

  let distinctAlias: string | null = null;
  for (const candidate of aliasCandidates) {
    const valid = extractDistinctAlias(primaryName, candidate);
    if (valid) {
      distinctAlias = valid;
      break;
    }
  }

  return {
    primaryName,
    alias: distinctAlias,
    displayName: formatParticipantDisplayName(primaryName, distinctAlias),
  };
}
