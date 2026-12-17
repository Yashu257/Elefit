// Raw JSON export types (matches elefit_thunder_export.json verbatim)

export interface RawExportMeta {
  exportedAt: string;
  projectId: string;
  challengeId: string;
  source: string;
}

export interface RawChallenge {
  id: string;
  name: string;
  status: string;
  startDate: string;
  endDate: string;
  entryFee: number | null;
  prizePot: Record<string, number>;
}

export interface RawScoringConfig {
  weights: {
    bodyFat: number;
    weightLoss: number;
    muscleGain: number;
  };
  pointsScale: number;
  formulas: {
    bodyFat: string;
    weight: string;
    muscle: string;
    composite: string;
  };
  appMethod: string;
  infographicMethod: string;
  note: string;
}

export interface RawParticipant {
  userId: string;
  name: string;
  alias?: string | null;
  email: string;
  status: string;
  eligibleForPrizes: boolean;
  disqualified: boolean;
  bonusPoints: number;
  hasApprovedBaseline: boolean;
  hasApprovedFinal: boolean;
  approvedSubmissionCount: number;
  verificationStatus?: string | null;
  verificationNotes?: string;
  parked?: boolean;
}

export type SubmissionType = 'baseline' | 'weeklyCheckIn' | 'finalSubmission' | string;
export type ReviewStatus = 'approved' | 'pending' | 'rejected' | 'needsRevision' | string;

export interface RawSubmission {
  id: string;
  userId: string;
  type: SubmissionType;
  reviewStatus: ReviewStatus;
  createdAt: string;
  updatedAt: string;
  resubmitCount: number;
  adminReviewNotes: string | null;
  excludedFromScoring?: boolean;
  raw: {
    weight: number | null;
    unit: 'kg' | 'lb' | string;
    bodyFat: number | null;
    muscleMass: number | null;
    source: string;
    notes: string;
    photos: string[];
  };
  normalized: {
    weightKg: number | null;
    muscleMassKg: number | null;
    bodyFatPct: number | null;
  };
}

export interface RawCheckinAward {
  submissionId: string;
  type: SubmissionType;
  date: string;
  bodyFatImpPct: number;
  weightImpPct: number;
  muscleImpPct: number;
  pointsEarned: number;
}

export interface MetricPercents {
  bodyFat: number;
  weight: number;
  muscle: number;
}

export interface RawScoreRecord {
  userId: string;
  name: string;
  appPoints: number;
  appPointsWithBonus: number;
  displayPercents?: MetricPercents | null;
  checkinAwards?: RawCheckinAward[];
  infographicScore: number | null;
  infographicPercents?: MetricPercents | null;
  baselineId?: string | null;
  finalId?: string | null;
}

export interface RawAppLeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  alias?: string | null;
  points: number;
  pending?: boolean;
  previousRank?: number | null;
}

export interface RawInfographicLeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  alias?: string | null;
  score: number;
  previousRank?: number | null;
}

export interface RawThunderExport {
  meta: RawExportMeta;
  challenge: RawChallenge;
  scoring: RawScoringConfig;
  counts: {
    participants: number;
    submissions: number;
  };
  participants: RawParticipant[];
  submissions: RawSubmission[];
  scores: RawScoreRecord[];
  leaderboard: {
    byAppPoints: RawAppLeaderboardEntry[];
    byInfographicMethod: RawInfographicLeaderboardEntry[];
  };
}

// ============================================================================
// Privacy-Safe Sanitized Domain Models (ZERO emails, userIds, or Storage URLs)
// ============================================================================

export type DisplayUnit = 'kg' | 'lb';

export type AccessRole = 'public' | 'participant' | 'admin';

export interface AuthSession {
  role: AccessRole;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  provider: 'firebase-auth';
  /** Verified Firebase Auth UID (internal only — never rendered on public pages) */
  authUid: string | null;
  /** Safe display name derived from the authenticated profile */
  displayName: string | null;
  /** True only when Firebase ID token custom claims verify admin authorization */
  hasVerifiedAdminClaim: boolean;
}

export interface ChallengeMetaInfo {
  name: string;
  status: string;
  startDate: string;
  endDate: string;
  entryFee: number | null;
  prizePot: Record<string, number>;
  exportedAt: string;
  dataSourceMode: 'local-json' | 'firestore';
  hasHistoricalRankData: boolean;
}

export interface ParticipantSummary {
  /** Opaque, deterministic public identifier (never exposes Firebase UID) */
  publicId: string;
  displayName: string;
  rawName: string;
  alias?: string | null;
  disambiguatorTag: string | null;
  status: string;
  eligibleForPrizes: boolean;
  disqualified: boolean;
  /** True only if eligibleForPrizes && !disqualified && hasApprovedBaseline && hasApprovedFinal */
  prizeQualifiedComplete: boolean;
  bonusPoints: number;
  hasApprovedBaseline: boolean;
  hasApprovedFinal: boolean;
  approvedSubmissionCount: number;
  totalSubmissionCount: number;
  nonApprovedSubmissionCount: number;
  weeklyCheckInCount: number;
  appRank: number | null;
  appPoints: number;
  appPointsWithBonus: number;
  infographicRank: number | null;
  infographicScore: number | null;
  displayPercents: MetricPercents | null;
  infographicPercents: MetricPercents | null;
  lastSubmissionAt: string | null;
  hasResubmissions: boolean;
}

export interface SanitizedSubmission {
  /** Opaque per-participant submission sequence key (never exposes raw Storage URLs or UIDs) */
  submissionKey: string;
  type: SubmissionType;
  reviewStatus: ReviewStatus;
  createdAt: string;
  updatedAt: string;
  resubmitCount: number;
  hasAdminNotes: boolean;
  adminReviewNotes: string | null;
  reportedUnit: string;
  normalizedSource: string;
  rawSource: string;
  hasParticipantNotes: boolean;
  /** Number of private scan images attached — URLs are stripped and never exposed */
  privateScanPhotoCount: number;
  weightKg: number | null;
  muscleMassKg: number | null;
  bodyFatPct: number | null;
  rawWeight: number | null;
  rawMuscleMass: number | null;
  rawBodyFat: number | null;
  excludedFromScoring?: boolean;
}

export interface SanitizedCheckinAward {
  sequence: number;
  type: SubmissionType;
  date: string;
  bodyFatImpPct: number;
  weightImpPct: number;
  muscleImpPct: number;
  pointsEarned: number;
}

export interface MeasurementDelta {
  weightKgDelta: number | null;
  weightPctDelta: number | null;
  bodyFatPctPointDelta: number | null;
  bodyFatRelPctDelta: number | null;
  muscleMassKgDelta: number | null;
  musclePctDelta: number | null;
}

export interface ParticipantDetail extends ParticipantSummary {
  baselineSubmission: SanitizedSubmission | null;
  finalSubmission: SanitizedSubmission | null;
  /** Latest non-baseline approved submission used when finalSubmission is absent (e.g. for infographic comparison) */
  latestComparisonSubmission: SanitizedSubmission | null;
  weeklyCheckIns: SanitizedSubmission[];
  allSubmissions: SanitizedSubmission[];
  checkinAwards: SanitizedCheckinAward[];
  measurementDelta: MeasurementDelta;
}

export interface LeaderboardRow {
  rank: number;
  previousRank: number | null;
  publicId: string;
  displayName: string;
  rawName?: string;
  alias?: string | null;
  score: number;
  bonusPoints: number;
  status: string;
  eligibleForPrizes: boolean;
  disqualified: boolean;
  prizeQualifiedComplete: boolean;
  hasApprovedBaseline: boolean;
  hasApprovedFinal: boolean;
  approvedSubmissionCount: number;
  percents: MetricPercents | null;
  /** True when a participant is parked pending clarification (e.g. Neeraj) */
  pendingClarification?: boolean;
  /** Marks entries ranked in Infographic view whose final comparison came from a weekly check-in rather than a formal finalSubmission */
  usesInterimComparison?: boolean;
}

export interface LeaderboardData {
  hasHistoricalRankData: boolean;
  scoringNote: string;
  appAccumulated: LeaderboardRow[];
  infographicSingle: LeaderboardRow[];
  unrankedInInfographicCount: number;
}

export interface StatusBreakdownItem {
  status: string;
  label: string;
  count: number;
  pct: number;
}

export interface OverviewStats {
  challenge: ChallengeMetaInfo;
  totalParticipants: number;
  activeParticipants: number;
  disqualifiedParticipants: number;
  totalSubmissions: number;
  approvedSubmissions: number;
  nonApprovedSubmissions: number;
  approvalRatePct: number;
  withApprovedBaseline: number;
  withApprovedFinal: number;
  withBothBaselineAndFinal: number;
  pendingFinalCount: number;
  prizeEligibleRegistered: number;
  prizeQualifiedComplete: number;
  weeklyCheckInsTotal: number;
  avgApprovedSubmissionsPerParticipant: number;
  reviewStatusBreakdown: StatusBreakdownItem[];
  submissionTypeBreakdown: { type: string; label: string; count: number }[];
  weeklyActivitySeries: { weekLabel: string; isoWeekStart: string; count: number; baseline: number; weekly: number; final: number }[];
  topAppLeaders: LeaderboardRow[];
  topInfographicLeaders: LeaderboardRow[];
  scoringNote: string;
}

export interface ScoringExampleRecord {
  publicId: string;
  displayName: string;
  baseline: {
    date: string;
    weightKg: number | null;
    bodyFatPct: number | null;
    muscleMassKg: number | null;
  };
  finalOrLatest: {
    date: string;
    type: SubmissionType;
    weightKg: number | null;
    bodyFatPct: number | null;
    muscleMassKg: number | null;
  };
  appPoints: number;
  bonusPoints: number;
  appPointsWithBonus: number;
  displayPercents: MetricPercents | null;
  checkinAwards: SanitizedCheckinAward[];
  infographicScore: number | null;
  infographicPercents: MetricPercents | null;
  appRank: number | null;
  infographicRank: number | null;
}

export interface ScoringMethodologyData {
  config: RawScoringConfig;
  examples: ScoringExampleRecord[];
}

export interface TrendPoint {
  date: string;
  dateLabel: string;
  type: SubmissionType;
  weightKg: number | null;
  bodyFatPct: number | null;
  muscleMassKg: number | null;
}

export interface ParticipantTrendSeries {
  publicId: string;
  displayName: string;
  submissionCount: number;
  hasApprovedFinal: boolean;
  appRank: number | null;
  points: TrendPoint[];
}

export interface AnalyticsData {
  progressComparison: {
    publicId: string;
    displayName: string;
    appRank: number | null;
    appPoints: number;
    infographicScore: number | null;
    hasApprovedFinal: boolean;
    appBodyFatPct: number;
    appWeightPct: number;
    appMusclePct: number;
    infoBodyFatPct: number | null;
    infoWeightPct: number | null;
    infoMusclePct: number | null;
  }[];
  cohortMetricDeltas: {
    publicId: string;
    displayName: string;
    baselineWeightKg: number | null;
    finalWeightKg: number | null;
    weightDeltaKg: number | null;
    baselineBodyFatPct: number | null;
    finalBodyFatPct: number | null;
    bodyFatDeltaPts: number | null;
    baselineMuscleKg: number | null;
    finalMuscleKg: number | null;
    muscleDeltaKg: number | null;
    hasApprovedFinal: boolean;
  }[];
  participantTimelines: ParticipantTrendSeries[];
  trendCoverage?: {
    eligibleCount: number;
    insufficientHistoryCount: number;
    pendingClarificationCount: number;
  };
  submissionByType: { type: string; label: string; count: number }[];
  submissionBySource: { source: string; count: number }[];
  submissionByUnit: { unit: string; count: number }[];
  submissionCadence: { weekLabel: string; count: number; baseline: number; weekly: number; final: number }[];
  verificationStatus: StatusBreakdownItem[];
  verificationAudit: {
    totalSubmissions: number;
    approvedCount: number;
    nonApprovedCount: number;
    resubmittedCount: number;
    withAdminNotesCount: number;
    withScanPhotoCount: number;
    scanCoveragePct: number;
  };
}

export interface AdminAuditNote {
  publicId: string;
  displayName: string;
  submissionType: SubmissionType;
  reviewStatus: ReviewStatus;
  date: string;
  resubmitCount: number;
  adminReviewNotes: string | null;
}

export interface AdminOverviewData {
  challenge: ChallengeMetaInfo;
  kpis: {
    totalParticipants: number;
    pendingFinalCount: number;
    bothApprovedCount: number;
    missingBaselineCount: number;
    disqualifiedCount: number;
    prizeEligibleFlagCount: number;
    prizeIneligibleFlagCount: number;
    prizeQualifiedCompleteCount: number;
    totalSubmissions: number;
    approvedSubmissions: number;
    nonApprovedSubmissions: number;
    resubmittedSubmissions: number;
    submissionsWithAdminNotes: number;
  };
  pendingFinalParticipants: ParticipantSummary[];
  disqualifiedParticipants: ParticipantSummary[];
  allParticipants: ParticipantSummary[];
  reviewStatusBreakdown: StatusBreakdownItem[];
  sourceBreakdown: { source: string; count: number }[];
  reviewAuditItems: AdminAuditNote[];
}
