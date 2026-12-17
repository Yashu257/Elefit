import type {
  AdminOverviewData,
  AnalyticsData,
  ChallengeMetaInfo,
  LeaderboardData,
  OverviewStats,
  ParticipantDetail,
  ParticipantSummary,
  ScoringMethodologyData,
} from '../types/challenge';
import type {
  ChallengeRegistryEntry,
  CommunityAchievements,
  PublishedLeaderboardPayload,
} from '../types/portal';

/**
 * Centralized data provider contract.
 * Separates public published challenge results from private participant measurements
 * so LocalJsonChallengeProvider can be swapped for FirestoreChallengeProvider cleanly.
 */
export interface ChallengeDataProvider {
  readonly providerName: string;
  readonly isLiveFirebase: boolean;

  getChallengeRegistry(): Promise<ChallengeRegistryEntry[]>;
  getChallengeMeta(): Promise<ChallengeMetaInfo>;
  getOverviewStats(): Promise<OverviewStats>;
  getCommunityAchievements(): Promise<CommunityAchievements>;
  getPublishedLeaderboardMeta(): Promise<PublishedLeaderboardPayload>;
  getLeaderboard(): Promise<LeaderboardData>;
  getParticipants(): Promise<ParticipantSummary[]>;
  getParticipantByPublicId(publicId: string): Promise<ParticipantDetail | null>;
  /** Strictly resolves the signed-in participant's own record by verified Firebase Auth UID */
  getParticipantByAuthUid(authUid: string): Promise<ParticipantDetail | null>;
  getScoringMethodology(): Promise<ScoringMethodologyData>;
  getAnalyticsData(): Promise<AnalyticsData>;
  getAdminOverview(): Promise<AdminOverviewData>;
}
