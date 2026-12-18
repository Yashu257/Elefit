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

import type {
  CompletionStatusOption,
  FeedbackDashboardAnalytics,
  FeedbackFilterOptions,
  NextChallengeInterestOption,
  NormalizedFeedbackRecord,
  WouldRecommendOption,
} from '../data/feedbackSurveyConfig';

export interface FeedbackSubmissionInput {
  challengeId: string;
  challengeSlug: string;
  surveyVersion: 'fall2026_v2';
  isAnonymous: boolean;
  /** Populated ONLY for non-anonymous authenticated submissions; strictly null when anonymous */
  userId: string | null;
  challengeRating: number;
  completionStatus: CompletionStatusOption;
  completionBarriers: string[];
  challengeHighlights: string[];
  /** Number 1..5 when app was used; null when didNotUseApp is true (never 0) */
  appRating: number | null;
  didNotUseApp: boolean;
  appUsageStatus: 'used' | 'did_not_use';
  improvementAreas: string[];
  wouldRecommend: WouldRecommendOption;
  nextChallengeInterest: NextChallengeInterestOption;
  preferredChallengeTypes: string[];
  preferredSupport: string[];
  personalAchievement: string;
  writtenFeedback: string;
  /** Contact consent ONLY (never publication permission); always false when anonymous */
  testimonialConsent: boolean;
}

export type FeedbackRecord = NormalizedFeedbackRecord;
export type FeedbackAnalyticsSummary = FeedbackDashboardAnalytics;
export type { FeedbackFilterOptions };
