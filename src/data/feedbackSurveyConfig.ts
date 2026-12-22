/**
 * EleFit Challenge Feedback — Survey Specification (`fall2026_v2`),
 * Validation, Analytics Aggregator, and Admin CSV Export Utilities.
 *
 * Strictly implements Naveen's 13-question specification verbatim while
 * maintaining full backward compatibility with previously collected v1 records.
 */

export const FEEDBACK_SURVEY_VERSION = 'fall2026_v2' as const;
export const DEFAULT_CHALLENGE_ID = 'ELBIyxIT0X3bGJC8Pzu9';
export const DEFAULT_CHALLENGE_SLUG = 'thunder-fall-2026';

export const FEEDBACK_SUCCESS_MESSAGE =
  'Thank you for helping us improve EleFit! Your feedback will help shape our upcoming challenges and the EleFit app.';

// Section 1 — Challenge Experience (Q1–Q4)
export const COMPLETION_STATUS_OPTIONS = [
  'Completed the challenge',
  'Participated but could not complete',
  'Registered but could not participate',
] as const;

export type CompletionStatusOption = (typeof COMPLETION_STATUS_OPTIONS)[number];

export const NON_COMPLETION_STATUSES: ReadonlySet<string> = new Set([
  'Participated but could not complete',
  'Registered but could not participate',
]);

export const COMPLETION_BARRIER_OPTIONS = [
  'Work or personal commitments',
  'Lack of motivation',
  'Difficulty staying consistent',
  'Difficulty accessing body composition scans',
  'App or technical issues',
  'Challenge duration',
  'Other',
] as const;

export const CHALLENGE_HIGHLIGHT_OPTIONS = [
  'Community support and motivation',
  'Competitive leaderboard',
  'Weekly check-in accountability',
  'Scoring methodology',
  'Tracking my fitness progress',
  'Building healthier habits',
  'EleFit scale and app integration',
] as const;

// Section 2 — EleFit App Experience (Q5–Q7)
export const APP_NOT_USED_LABEL = 'I did not use the app.';

export const IMPROVEMENT_AREA_OPTIONS = [
  'App usability and navigation',
  'App speed and stability',
  'Measurement submissions',
  'Scoring and leaderboard transparency',
  'Workout tracking',
  'Nutrition and calorie tracking',
  'AI coaching (Ask Ele)',
  'Progress reports and insights',
  'Notifications and reminders',
  'Other',
] as const;

export const WOULD_RECOMMEND_OPTIONS = ['Definitely', 'Maybe', 'No'] as const;
export type WouldRecommendOption = (typeof WOULD_RECOMMEND_OPTIONS)[number];

// Section 3 — New Year 2027 Challenge (Q8–Q10)
export const NEXT_CHALLENGE_INTEREST_OPTIONS = [
  'Yes, count me in!',
  'Interested, depending on the format',
  'Not this time',
] as const;

export type NextChallengeInterestOption = (typeof NEXT_CHALLENGE_INTEREST_OPTIONS)[number];

export const POSITIVE_NEXT_CHALLENGE_INTERESTS: ReadonlySet<string> = new Set([
  'Yes, count me in!',
  'Interested, depending on the format',
]);

export const PREFERRED_CHALLENGE_TYPE_OPTIONS = [
  'Body recomposition',
  'Strength and muscle building',
  'Healthy habits and consistency',
  'Steps and physical activity',
  'Team-based fitness challenge',
  'Overall fitness challenge',
] as const;

export const PREFERRED_SUPPORT_OPTIONS = [
  'Personalized workout plans',
  'Nutrition guidance',
  'AI fitness coaching',
  'Expert fitness sessions',
  'Weekly progress reports',
  'Community activities',
  'Personal accountability and reminders',
] as const;

export interface FeedbackFormState {
  // Privacy mode
  isAnonymous: boolean;
  // Section 1 — Challenge Experience
  challengeRating: number | null;
  completionStatus: CompletionStatusOption | '';
  completionBarriers: string[];
  challengeHighlights: string[];
  // Section 2 — EleFit App Experience
  appRating: number | null;
  didNotUseApp: boolean;
  improvementAreas: string[];
  wouldRecommend: WouldRecommendOption | '';
  // Section 3 — New Year 2027 Challenge
  nextChallengeInterest: NextChallengeInterestOption | '';
  preferredChallengeTypes: string[];
  preferredSupport: string[];
  // Section 4 — Written Feedback
  personalAchievement: string;
  writtenFeedback: string;
  testimonialConsent: boolean;
}

export function createInitialFeedbackFormState(): FeedbackFormState {
  return {
    isAnonymous: false,
    challengeRating: null,
    completionStatus: '',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: null,
    didNotUseApp: false,
    improvementAreas: [],
    wouldRecommend: '',
    nextChallengeInterest: '',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: false,
  };
}

export function shouldShowCompletionBarriers(completionStatus: string): boolean {
  return NON_COMPLETION_STATUSES.has(completionStatus);
}

export function shouldShowPreferredChallengeTypes(nextChallengeInterest: string): boolean {
  return POSITIVE_NEXT_CHALLENGE_INTERESTS.has(nextChallengeInterest);
}

export type FeedbackValidationErrors = Partial<Record<keyof FeedbackFormState, string>>;

/**
 * Validates all required fields and conditional consistency rules for `fall2026_v2`.
 */
export function validateFeedbackForm(state: FeedbackFormState): FeedbackValidationErrors {
  const errors: FeedbackValidationErrors = {};

  if (
    state.challengeRating === null ||
    !Number.isInteger(state.challengeRating) ||
    state.challengeRating < 1 ||
    state.challengeRating > 5
  ) {
    errors.challengeRating = 'Please select a 1 to 5 star rating for your overall challenge experience.';
  }

  if (
    !state.completionStatus ||
    !(COMPLETION_STATUS_OPTIONS as readonly string[]).includes(state.completionStatus)
  ) {
    errors.completionStatus = 'Please indicate whether you completed the Fall 2026 challenge.';
  }

  if (!state.didNotUseApp) {
    if (
      state.appRating === null ||
      !Number.isInteger(state.appRating) ||
      state.appRating < 1 ||
      state.appRating > 5
    ) {
      errors.appRating =
        'Please rate your EleFit app experience (1–5 stars) or select "I did not use the app."';
    }
  }

  if (
    !state.wouldRecommend ||
    !(WOULD_RECOMMEND_OPTIONS as readonly string[]).includes(state.wouldRecommend)
  ) {
    errors.wouldRecommend = 'Please select whether you would recommend EleFit.';
  }

  if (
    !state.nextChallengeInterest ||
    !(NEXT_CHALLENGE_INTEREST_OPTIONS as readonly string[]).includes(state.nextChallengeInterest)
  ) {
    errors.nextChallengeInterest =
      'Please select your interest in the EleFit New Year 2027 Challenge.';
  }

  return errors;
}

/**
 * Normalized feedback record supporting both `fall2026_v2` documents and
 * legacy `v1` records without losing or mutating previously collected feedback.
 */
export interface NormalizedFeedbackRecord {
  id: string;
  challengeId: string;
  challengeSlug: string;
  surveyVersion: string;
  createdAt: string;
  storageTarget:
    | 'postgres-api'
    | 'firestore'
    | 'firestore-emulator'
    | 'local-dev-sandbox'
    | 'render-api'
    | 'local-preview';
  isAnonymous: boolean;
  /** Strictly null for anonymous submissions — never populated from profile/auth */
  userId: string | null;
  /** Populated ONLY by admin-protected API for identified submissions; null when anonymous */
  submitterName?: string | null;
  submitterEmail?: string | null;
  // Q1
  challengeRating: number | null;
  // Q2
  completionStatus: string | null;
  // Q3
  completionBarriers: string[];
  // Q4
  challengeHighlights: string[];
  // Q5
  appRating: number | null;
  didNotUseApp: boolean;
  appUsageStatus: 'used' | 'did_not_use' | 'unspecified';
  // Q6
  improvementAreas: string[];
  // Q7
  wouldRecommend: WouldRecommendOption | null;
  // Q8
  nextChallengeInterest: NextChallengeInterestOption | null;
  // Q9
  preferredChallengeTypes: string[];
  // Q10
  preferredSupport: string[];
  // Q11
  personalAchievement: string;
  // Q12
  writtenFeedback: string;
  // Q13
  testimonialConsent: boolean;
  // Legacy v1 preserved fields (read-only compatibility)
  legacyFavoriteAspect?: string | null;
  legacySuggestions?: string | null;
}

export interface FeedbackFilterOptions {
  challengeId?: string; // 'all' or specific challengeId
  startDate?: string; // YYYY-MM-DD inclusive
  endDate?: string; // YYYY-MM-DD inclusive
}

export interface ChartCountDatum {
  label: string;
  count: number;
  pct: number;
}

export interface FeedbackDashboardAnalytics {
  totalResponses: number;
  v2ResponsesCount: number;
  legacyResponsesCount: number;
  anonymousCount: number;

  // Summary card metrics with explicit denominators
  avgChallengeRating: number | null;
  challengeRatingCount: number;

  avgAppRating: number | null;
  appRatingCount: number;
  appNonUserCount: number;

  nextChallengeInterestedPct: number | null;
  nextChallengeInterestedCount: number;
  nextChallengeInterestDenominator: number;

  wouldRecommendDefinitelyPct: number | null;
  wouldRecommendDefinitelyCount: number;
  wouldRecommendMaybeCount: number;
  wouldRecommendDenominator: number;

  // All 6 charts
  completionStatusChart: ChartCountDatum[];
  completionStatusDenominator: number;

  completionBarriersChart: ChartCountDatum[];
  completionBarriersRespondents: number;

  challengeHighlightsChart: ChartCountDatum[];
  challengeHighlightsRespondents: number;

  improvementAreasChart: ChartCountDatum[];
  improvementAreasRespondents: number;

  preferredChallengeTypesChart: ChartCountDatum[];
  preferredChallengeTypesRespondents: number;

  preferredSupportChart: ChartCountDatum[];
  preferredSupportRespondents: number;

  // Filtered records (newest first)
  records: NormalizedFeedbackRecord[];
  /** Set when feedback could not be read from Firestore (e.g. rules not deployed) */
  loadError?: string | null;
}

function isValidRating(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 1 && val <= 5;
}

function toCleanStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of val) {
    if (typeof item === 'string' && item.trim()) {
      const trimmed = item.trim();
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
  }
  return out;
}

function normalizeRecommendValue(val: unknown): WouldRecommendOption | null {
  if (val === 'Definitely' || val === 'Maybe' || val === 'No') return val;
  // Backward compatibility for v1 boolean wouldRecommend
  if (val === true) return 'Definitely';
  if (val === false) return 'Maybe';
  return null;
}

/**
 * Normalizes any raw Firestore, API, or localStorage feedback document (both v1 and fall2026_v2)
 * into a consistent read model while strictly protecting anonymous privacy.
 */
export function normalizeRawFeedbackRecord(
  raw: Record<string, unknown>,
  fallbackId = 'fb-unknown',
): NormalizedFeedbackRecord {
  const isAnonymous = Boolean(raw.isAnonymous);
  const surveyVersion =
    typeof raw.surveyVersion === 'string' && raw.surveyVersion.trim()
      ? raw.surveyVersion.trim()
      : 'legacy_v1';

  const rawChallengeRating = raw.challengeRating ?? raw.overallRating;
  const challengeRating = isValidRating(rawChallengeRating) ? rawChallengeRating : null;

  const didNotUseApp =
    raw.didNotUseApp === true ||
    raw.appUsageStatus === 'did_not_use' ||
    raw.appRating === 'did_not_use' ||
    raw.appRating === APP_NOT_USED_LABEL;

  const rawAppRating = raw.appRating ?? raw.appExperienceRating;
  const appRating = !didNotUseApp && isValidRating(rawAppRating) ? rawAppRating : null;

  const appUsageStatus: 'used' | 'did_not_use' | 'unspecified' = didNotUseApp
    ? 'did_not_use'
    : appRating !== null
      ? 'used'
      : 'unspecified';

  const completionStatus =
    typeof raw.completionStatus === 'string' && raw.completionStatus.trim()
      ? raw.completionStatus.trim()
      : null;

  const completionBarriers = shouldShowCompletionBarriers(completionStatus ?? '')
    ? toCleanStringArray(raw.completionBarriers)
    : [];

  const nextChallengeInterestRaw =
    typeof raw.nextChallengeInterest === 'string' ? raw.nextChallengeInterest.trim() : '';
  const nextChallengeInterest = (NEXT_CHALLENGE_INTEREST_OPTIONS as readonly string[]).includes(
    nextChallengeInterestRaw,
  )
    ? (nextChallengeInterestRaw as NextChallengeInterestOption)
    : null;

  const preferredChallengeTypes = shouldShowPreferredChallengeTypes(nextChallengeInterest ?? '')
    ? toCleanStringArray(raw.preferredChallengeTypes)
    : [];

  const createdAtRaw = raw.createdAt ?? raw.submittedAt;
  let createdAt = new Date(0).toISOString();
  if (typeof createdAtRaw === 'string' && !Number.isNaN(Date.parse(createdAtRaw))) {
    createdAt = createdAtRaw;
  } else if (
    typeof createdAtRaw === 'object' &&
    createdAtRaw !== null &&
    'toDate' in createdAtRaw &&
    typeof (createdAtRaw as { toDate: () => Date }).toDate === 'function'
  ) {
    createdAt = (createdAtRaw as { toDate: () => Date }).toDate().toISOString();
  }

  const rawStorage = String(raw.storageTarget ?? 'postgres-api');
  const storageTarget = (
    [
      'postgres-api',
      'firestore',
      'firestore-emulator',
      'local-dev-sandbox',
      'render-api',
      'local-preview',
    ].includes(rawStorage)
      ? rawStorage
      : 'postgres-api'
  ) as NormalizedFeedbackRecord['storageTarget'];

  const challengeId =
    typeof raw.challengeId === 'string' && raw.challengeId.trim()
      ? raw.challengeId.trim()
      : DEFAULT_CHALLENGE_ID;

  const challengeSlug =
    typeof raw.challengeSlug === 'string' && raw.challengeSlug.trim()
      ? raw.challengeSlug.trim()
      : DEFAULT_CHALLENGE_SLUG;

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallbackId,
    challengeId,
    challengeSlug,
    surveyVersion,
    createdAt,
    storageTarget,
    isAnonymous,
    // Strictly never link anonymous records to any userId or profile
    userId: isAnonymous
      ? null
      : typeof raw.userId === 'string' && raw.userId.trim()
        ? raw.userId.trim()
        : null,
    submitterName: isAnonymous
      ? null
      : typeof raw.submitterName === 'string' && raw.submitterName.trim()
        ? raw.submitterName.trim()
        : null,
    submitterEmail: isAnonymous
      ? null
      : typeof raw.submitterEmail === 'string' && raw.submitterEmail.trim()
        ? raw.submitterEmail.trim()
        : null,
    challengeRating,
    completionStatus,
    completionBarriers,
    challengeHighlights: toCleanStringArray(raw.challengeHighlights),
    appRating,
    didNotUseApp,
    appUsageStatus,
    improvementAreas: toCleanStringArray(raw.improvementAreas),
    wouldRecommend: normalizeRecommendValue(raw.wouldRecommend),
    nextChallengeInterest,
    preferredChallengeTypes,
    preferredSupport: toCleanStringArray(raw.preferredSupport),
    personalAchievement:
      typeof raw.personalAchievement === 'string' ? raw.personalAchievement.trim() : '',
    writtenFeedback: typeof raw.writtenFeedback === 'string' ? raw.writtenFeedback.trim() : '',
    testimonialConsent: isAnonymous ? false : Boolean(raw.testimonialConsent),
    legacyFavoriteAspect:
      typeof raw.favoriteAspect === 'string' && raw.favoriteAspect.trim()
        ? raw.favoriteAspect.trim()
        : null,
    legacySuggestions:
      typeof raw.suggestions === 'string' && raw.suggestions.trim() ? raw.suggestions.trim() : null,
  };
}

export function filterFeedbackRecords(
  records: NormalizedFeedbackRecord[],
  filters?: FeedbackFilterOptions,
): NormalizedFeedbackRecord[] {
  if (!filters) return [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return records
    .filter((r) => {
      if (
        filters.challengeId &&
        filters.challengeId !== 'all' &&
        r.challengeId !== filters.challengeId &&
        r.challengeSlug !== filters.challengeId
      ) {
        return false;
      }

      const recordDay = r.createdAt.slice(0, 10);
      if (filters.startDate && recordDay < filters.startDate) {
        return false;
      }
      if (filters.endDate && recordDay > filters.endDate) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function buildSingleChoiceChart(
  values: (string | null)[],
  canonicalOptions: readonly string[],
): { data: ChartCountDatum[]; denominator: number } {
  const validValues = values.filter((v): v is string => Boolean(v && v.trim()));
  const denominator = validValues.length;
  const counts = new Map<string, number>();
  for (const opt of canonicalOptions) counts.set(opt, 0);
  for (const val of validValues) {
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }
  const data: ChartCountDatum[] = Array.from(counts.entries()).map(([label, count]) => ({
    label,
    count,
    pct: denominator > 0 ? Math.round((count / denominator) * 1000) / 10 : 0,
  }));
  return { data, denominator };
}

function buildMultiChoiceChart(
  arrays: string[][],
  canonicalOptions: readonly string[],
): { data: ChartCountDatum[]; respondents: number } {
  const counts = new Map<string, number>();
  for (const opt of canonicalOptions) counts.set(opt, 0);

  let respondents = 0;
  for (const arr of arrays) {
    if (arr.length > 0) respondents += 1;
    // Count each unique selected option once per response
    const unique = new Set(arr);
    for (const option of unique) {
      counts.set(option, (counts.get(option) ?? 0) + 1);
    }
  }

  const data: ChartCountDatum[] = Array.from(counts.entries())
    .map(([label, count]) => ({
      label,
      count,
      pct: respondents > 0 ? Math.round((count / respondents) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  return { data, respondents };
}

/**
 * Computes all Admin Feedback Dashboard summary metrics and all 6 chart datasets
 * using strictly defined denominators (never treating missing or non-user values as negative or zero).
 */
export function computeFeedbackAnalytics(
  allRecords: NormalizedFeedbackRecord[],
  filters?: FeedbackFilterOptions,
): FeedbackDashboardAnalytics {
  const records = filterFeedbackRecords(allRecords, filters);
  const totalResponses = records.length;
  const v2ResponsesCount = records.filter((r) => r.surveyVersion === FEEDBACK_SURVEY_VERSION).length;
  const legacyResponsesCount = totalResponses - v2ResponsesCount;
  const anonymousCount = records.filter((r) => r.isAnonymous).length;

  // 1. Average Challenge Rating (valid 1..5 only)
  const validChallengeRatings = records
    .map((r) => r.challengeRating)
    .filter((v): v is number => isValidRating(v));
  const challengeRatingCount = validChallengeRatings.length;
  const avgChallengeRating =
    challengeRatingCount > 0
      ? Math.round(
          (validChallengeRatings.reduce((acc, v) => acc + v, 0) / challengeRatingCount) * 10,
        ) / 10
      : null;

  // 2. Average App Rating (strictly excludes non-users and missing ratings)
  const appNonUserCount = records.filter((r) => r.didNotUseApp).length;
  const validAppRatings = records
    .filter((r) => !r.didNotUseApp)
    .map((r) => r.appRating)
    .filter((v): v is number => isValidRating(v));
  const appRatingCount = validAppRatings.length;
  const avgAppRating =
    appRatingCount > 0
      ? Math.round((validAppRatings.reduce((acc, v) => acc + v, 0) / appRatingCount) * 10) / 10
      : null;

  // 3. Interested in Next Challenge (Yes + Interested / all valid Q8 responses)
  const validInterestResponses = records
    .map((r) => r.nextChallengeInterest)
    .filter((v): v is NextChallengeInterestOption => v !== null);
  const nextChallengeInterestDenominator = validInterestResponses.length;
  const nextChallengeInterestedCount = validInterestResponses.filter((v) =>
    POSITIVE_NEXT_CHALLENGE_INTERESTS.has(v),
  ).length;
  const nextChallengeInterestedPct =
    nextChallengeInterestDenominator > 0
      ? Math.round((nextChallengeInterestedCount / nextChallengeInterestDenominator) * 100)
      : null;

  // 4. Would Recommend EleFit (Definitely / all valid Q7 responses; also tracks Maybe count)
  const validRecommendResponses = records
    .map((r) => r.wouldRecommend)
    .filter((v): v is WouldRecommendOption => v !== null);
  const wouldRecommendDenominator = validRecommendResponses.length;
  const wouldRecommendDefinitelyCount = validRecommendResponses.filter(
    (v) => v === 'Definitely',
  ).length;
  const wouldRecommendMaybeCount = validRecommendResponses.filter((v) => v === 'Maybe').length;
  const wouldRecommendDefinitelyPct =
    wouldRecommendDenominator > 0
      ? Math.round((wouldRecommendDefinitelyCount / wouldRecommendDenominator) * 100)
      : null;

  // Charts 1–6
  const completionStatus = buildSingleChoiceChart(
    records.map((r) => r.completionStatus),
    COMPLETION_STATUS_OPTIONS,
  );
  const completionBarriers = buildMultiChoiceChart(
    records.map((r) => r.completionBarriers),
    COMPLETION_BARRIER_OPTIONS,
  );
  const challengeHighlights = buildMultiChoiceChart(
    records.map((r) => r.challengeHighlights),
    CHALLENGE_HIGHLIGHT_OPTIONS,
  );
  const improvementAreas = buildMultiChoiceChart(
    records.map((r) => r.improvementAreas),
    IMPROVEMENT_AREA_OPTIONS,
  );
  const preferredChallengeTypes = buildMultiChoiceChart(
    records.map((r) => r.preferredChallengeTypes),
    PREFERRED_CHALLENGE_TYPE_OPTIONS,
  );
  const preferredSupport = buildMultiChoiceChart(
    records.map((r) => r.preferredSupport),
    PREFERRED_SUPPORT_OPTIONS,
  );

  return {
    totalResponses,
    v2ResponsesCount,
    legacyResponsesCount,
    anonymousCount,
    avgChallengeRating,
    challengeRatingCount,
    avgAppRating,
    appRatingCount,
    appNonUserCount,
    nextChallengeInterestedPct,
    nextChallengeInterestedCount,
    nextChallengeInterestDenominator,
    wouldRecommendDefinitelyPct,
    wouldRecommendDefinitelyCount,
    wouldRecommendMaybeCount,
    wouldRecommendDenominator,
    completionStatusChart: completionStatus.data,
    completionStatusDenominator: completionStatus.denominator,
    completionBarriersChart: completionBarriers.data,
    completionBarriersRespondents: completionBarriers.respondents,
    challengeHighlightsChart: challengeHighlights.data,
    challengeHighlightsRespondents: challengeHighlights.respondents,
    improvementAreasChart: improvementAreas.data,
    improvementAreasRespondents: improvementAreas.respondents,
    preferredChallengeTypesChart: preferredChallengeTypes.data,
    preferredChallengeTypesRespondents: preferredChallengeTypes.respondents,
    preferredSupportChart: preferredSupport.data,
    preferredSupportRespondents: preferredSupport.respondents,
    records,
    loadError: null,
  };
}

function normalizeCsvText(value: string | null | undefined): string {
  const cleaned = (value ?? '').replace(/\s+/g, ' ').trim();
  return cleaned || '—';
}

function formatCsvDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate || '—';
  return (
    date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }) + ' UTC'
  );
}

function formatCsvChallengeLabel(challengeId: string, challengeSlug?: string): string {
  if (challengeId === 'ELBIyxIT0X3bGJC8Pzu9' || challengeSlug === 'fall-2026') {
    return 'EleFit Thunder Challenge — Fall 2026';
  }
  return challengeSlug || challengeId || '—';
}

function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  let safe = value;
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Generates an administrator-only CSV export of filtered feedback responses.
 * Structured for clean Excel / Google Sheets readability with UTF-8 BOM,
 * human-readable dates, normalized single-line text, and strict privacy rules.
 */
export function buildFeedbackCsv(records: NormalizedFeedbackRecord[]): string {
  const headers = [
    '#',
    'Submitted By',
    'Email',
    'Submitted Date',
    'Challenge Rating',
    'App Rating',
    'Completion Status',
    'Recommend EleFit',
    'New Year 2027',
    'Personal Achievement',
    'Written Feedback',
    'Testimonial Contact',
    'Enjoyed Most',
    'Completion Barriers',
    'App Improvements',
    'Preferred Formats',
    'Support Requested',
    'Challenge',
  ];

  const rows = records.map((r, index) => {
    const appRatingCell = r.didNotUseApp
      ? 'Did not use app'
      : r.appRating !== null
        ? `${r.appRating} / 5`
        : '—';

    const combinedWritten = [r.writtenFeedback, r.legacySuggestions ? `Suggestions: ${r.legacySuggestions}` : '']
      .filter(Boolean)
      .join(' | ');

    const testimonialCell = r.isAnonymous
      ? 'No (Anonymous)'
      : r.testimonialConsent
        ? 'Yes (Contact consent only)'
        : 'No';

    const submittedByName = r.isAnonymous
      ? 'Anonymous'
      : r.submitterName || 'Profile unavailable';
    const submittedByEmail = r.isAnonymous ? '—' : r.submitterEmail || '—';

    return [
      String(index + 1),
      submittedByName,
      submittedByEmail,
      formatCsvDate(r.createdAt),
      r.challengeRating !== null ? `${r.challengeRating} / 5` : '—',
      appRatingCell,
      r.completionStatus ?? '—',
      r.wouldRecommend ?? '—',
      r.nextChallengeInterest ?? '—',
      normalizeCsvText(r.personalAchievement),
      normalizeCsvText(combinedWritten),
      testimonialCell,
      r.challengeHighlights.length > 0 ? r.challengeHighlights.join(' | ') : '—',
      r.completionBarriers.length > 0 ? r.completionBarriers.join(' | ') : '—',
      r.improvementAreas.length > 0 ? r.improvementAreas.join(' | ') : '—',
      r.preferredChallengeTypes.length > 0 ? r.preferredChallengeTypes.join(' | ') : '—',
      r.preferredSupport.length > 0 ? r.preferredSupport.join(' | ') : '—',
      formatCsvChallengeLabel(r.challengeId, r.challengeSlug),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
