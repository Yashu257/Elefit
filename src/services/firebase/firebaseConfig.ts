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

export function isFirebaseEmulatorEnabled(): boolean {
  return import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true';
}

export function getEmulatorEndpoints(): {
  firestoreHost: string;
  firestorePort: number;
  authUrl: string;
} {
  return {
    firestoreHost: import.meta.env.VITE_FIRESTORE_EMULATOR_HOST?.trim() || '127.0.0.1',
    firestorePort: Number(import.meta.env.VITE_FIRESTORE_EMULATOR_PORT || 8080),
    authUrl: import.meta.env.VITE_AUTH_EMULATOR_URL?.trim() || 'http://127.0.0.1:9099',
  };
}

/**
 * Hard safety guard preventing accidental test writes to production Firebase (`getfit-with-elefit`)
 * while running in local development without the Firebase Emulator Suite enabled.
 */
export function isProductionFeedbackWriteBlocked(): boolean {
  const cfg = getFirebaseEnvConfig();
  if (!cfg) return true;
  if (isFirebaseEmulatorEnabled()) return false;
  if (import.meta.env.DEV && cfg.projectId === 'getfit-with-elefit') {
    return import.meta.env.VITE_ALLOW_PROD_FEEDBACK_WRITES !== 'true';
  }
  return false;
}
