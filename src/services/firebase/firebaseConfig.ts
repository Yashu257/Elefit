/**
 * Future Firebase Integration Configuration Contract.
 *
 * Version 1 runs exclusively on the local JSON snapshot (no credentials required,
 * zero network calls to production Firebase). When ready to connect Cloud Firestore
 * and Firebase Auth, supply VITE_FIREBASE_* environment variables and switch
 * DATA_PROVIDER_MODE='firestore' in src/services/index.ts.
 */

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  challengeId: string;
}

export const FIRESTORE_COLLECTIONS = {
  challenges: 'challenges',
  publishedResults: 'publishedChallengeResults',
  participantsSubcollection: 'participants',
  submissions: 'challengeSubmissions',
  feedback: 'challengeFeedback',
  users: 'users',
} as const;

export function getFirebaseEnvConfig(): FirebaseEnvConfig | null {
  const env = import.meta.env;
  const apiKey = env.VITE_FIREBASE_API_KEY;
  const projectId = env.VITE_FIREBASE_PROJECT_ID;
  const appId = env.VITE_FIREBASE_APP_ID;

  if (!apiKey || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
    projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId,
    challengeId: env.VITE_ELEFIT_CHALLENGE_ID ?? '',
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseEnvConfig() !== null;
}
