// Feedback & Multi-Challenge Portal Extensions

export interface ChallengeRegistryEntry {
  slug: string;
  challengeId: string;
  name: string;
  seasonLabel: string;
  status: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  participantCount: number;
  description: string;
}

export interface CommunityAchievements {
  completedPairsCount: number;
  totalParticipants: number;
  completionRatePct: number;
  /** Sum of positive weight reductions (kg) across completed approved baseline->final pairs */
  totalWeightLostKg: number;
  /** Net cohort weight delta (kg) across completed pairs */
  netCohortWeightDeltaKg: number;
  /** Average body fat percentage-point reduction across completed pairs */
  avgBodyFatReductionPts: number;
  /** Average body fat reduction among athletes who lowered body fat */
  avgPositiveBodyFatReductionPts: number;
  positiveBodyFatReducersCount: number;
  /** Average muscle mass gained (kg) among athletes who gained lean muscle */
  avgPositiveMuscleGainKg: number;
  positiveMuscleGainersCount: number;
  /** Best single-athlete relative improvements (%) */
  topBodyFatReductionPct: number;
  topWeightLossPct: number;
  topMuscleGainPct: number;
}

export interface PublishedLeaderboardPayload {
  collectionPath: string;
  publishedAt: string;
  challengeSlug: string;
  challengeName: string;
  hasHistoricalRankData: boolean;
  scoringNote: string;
  approvedOnly: boolean;
  appAccumulatedCount: number;
  infographicSingleCount: number;
}

export interface FeedbackSubmissionInput {
  challengeSlug: string;
  overallRating: number;
  appExperienceRating: number;
  favoriteAspect: string;
  wouldRecommend: boolean;
  suggestions: string;
  writtenFeedback: string;
  /** Optional privacy-safe participant display label (never email or Firebase UID) */
  submittedByPublicId: string | null;
}

export interface FeedbackRecord extends FeedbackSubmissionInput {
  id: string;
  submittedAt: string;
  storageTarget: 'local-preview' | 'render-api' | 'firestore';
  /** Firebase Auth UID of the submitter (admin-only visibility) */
  userId?: string | null;
  userEmail?: string | null;
}

export interface FeedbackAnalyticsSummary {
  totalResponses: number;
  avgOverallRating: number | null;
  avgAppRating: number | null;
  recommendRatePct: number | null;
  favoriteAspectCounts: { aspect: string; count: number }[];
  recentFeedback: FeedbackRecord[];
  /** Set when feedback could not be read from Firestore (e.g. rules not deployed) */
  loadError: string | null;
}
