import type { ChallengeDataProvider } from './dataProvider';
import { FirestoreChallengeProvider } from './firebase/firestoreProvider';
import { isFirebaseConfigured } from './firebase/firebaseConfig';
import { LocalJsonChallengeProvider } from './localJsonProvider';

/**
 * Single centralized data service instance consumed across all React hooks and pages.
 * Uses live read-only Cloud Firestore when VITE_FIREBASE_* credentials are configured
 * (strictly honoring Firestore Security Rules with safe sanitized fallback for collections
 * restricted from unauthenticated access).
 */
export const challengeDataService: ChallengeDataProvider = isFirebaseConfigured()
  ? new FirestoreChallengeProvider()
  : new LocalJsonChallengeProvider();

export type { ChallengeDataProvider } from './dataProvider';
export { authAdapter } from './firebase/authService';
export { FIRESTORE_COLLECTIONS, isFirebaseConfigured } from './firebase/firebaseConfig';
export { feedbackService } from './feedbackService';
