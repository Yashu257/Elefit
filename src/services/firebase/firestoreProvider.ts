import type {
  AdminOverviewData,
  AnalyticsData,
  ChallengeMetaInfo,
  LeaderboardData,
  OverviewStats,
  ParticipantDetail,
  ParticipantSummary,
  ScoringMethodologyData,
} from '../../types/challenge';
import type {
  ChallengeRegistryEntry,
  CommunityAchievements,
  PublishedLeaderboardPayload,
} from '../../types/portal';
import type { ChallengeDataProvider } from '../dataProvider';
import { FIRESTORE_COLLECTIONS, getFirebaseEnvConfig } from './firebaseConfig';

/**
 * Cloud Firestore Data Provider Blueprint.
 *
 * Implements the exact same ChallengeDataProvider contract as LocalJsonChallengeProvider
 * so the UI never changes when migrating from local JSON to Firestore.
 *
 * Expected Firestore reads (enforced by Firebase Security Rules):
 * - Public: challenges/{challengeId}, sanitized leaderboard snapshots
 * - Participant: own document in challenges/{challengeId}/participants/{uid} and own challengeSubmissions
 * - Admin (custom claim `admin == true`): full participants, submissions, and review audit
 *
 * NOTE: Intentionally unmounted in v1 so no live production Firebase connection occurs.
 */
export class FirestoreChallengeProvider implements ChallengeDataProvider {
  readonly providerName = `Cloud Firestore (${FIRESTORE_COLLECTIONS.challenges})`;
  readonly isLiveFirebase = true;

  private assertConfigured(): never {
    const cfg = getFirebaseEnvConfig();
    throw new Error(
      cfg
        ? 'FirestoreChallengeProvider is wired as a v2 adapter stub. Install firebase SDK and enable Firestore queries when ready.'
        : 'Firebase credentials are not configured. Set VITE_FIREBASE_* env vars or use LocalJsonChallengeProvider.',
    );
  }

  async getChallengeRegistry(): Promise<ChallengeRegistryEntry[]> {
    return this.assertConfigured();
  }
  async getChallengeMeta(): Promise<ChallengeMetaInfo> {
    return this.assertConfigured();
  }
  async getCommunityAchievements(): Promise<CommunityAchievements> {
    return this.assertConfigured();
  }
  async getPublishedLeaderboardMeta(): Promise<PublishedLeaderboardPayload> {
    return this.assertConfigured();
  }
  async getOverviewStats(): Promise<OverviewStats> {
    return this.assertConfigured();
  }
  async getLeaderboard(): Promise<LeaderboardData> {
    return this.assertConfigured();
  }
  async getParticipants(): Promise<ParticipantSummary[]> {
    return this.assertConfigured();
  }
  async getParticipantByPublicId(_publicId: string): Promise<ParticipantDetail | null> {
    return this.assertConfigured();
  }
  async getParticipantByAuthUid(_authUid: string): Promise<ParticipantDetail | null> {
    return this.assertConfigured();
  }
  async getScoringMethodology(): Promise<ScoringMethodologyData> {
    return this.assertConfigured();
  }
  async getAnalyticsData(): Promise<AnalyticsData> {
    return this.assertConfigured();
  }
  async getAdminOverview(): Promise<AdminOverviewData> {
    return this.assertConfigured();
  }
}
