import type { ChallengeDataProvider } from './dataProvider';
import { LocalJsonChallengeProvider } from './localJsonProvider';

/**
 * Single centralized data service instance consumed across all React hooks and pages.
 * Public views read exclusively from the sanitized published-results projection;
 * private measurements and admin views require authenticated RBAC access.
 */
export const challengeDataService: ChallengeDataProvider = new LocalJsonChallengeProvider();

export type { ChallengeDataProvider } from './dataProvider';
export { authAdapter } from './firebase/authService';
export { FIRESTORE_COLLECTIONS, isFirebaseConfigured } from './firebase/firebaseConfig';
export { feedbackService } from './feedbackService';
