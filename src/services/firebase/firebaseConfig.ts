/**
 * EleFit Firebase Web SDK Configuration.
 *
 * Requires VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID (set in .env.local
 * locally or in Render's Environment panel). Never commits real secrets to Git.
 */

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId?: string;
  appId?: string;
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
  const apiKey = env.VITE_FIREBASE_API_KEY?.trim();
  const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();

  if (!apiKey || !projectId) {
    return null;
  }

  return {
    apiKey,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || `${projectId}.firebasestorage.app`,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    appId: env.VITE_FIREBASE_APP_ID?.trim() || undefined,
    challengeId: env.VITE_ELEFIT_CHALLENGE_ID?.trim() || 'ELBIyxIT0X3bGJC8Pzu9',
  };
}

export function isFirebaseConfigured(): boolean {
  return getFirebaseEnvConfig() !== null;
}
