import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getFirebaseEnvConfig } from './firebaseConfig';

let cachedApp: FirebaseApp | null = null;

/**
 * Lazily initializes the Firebase Web App only when real VITE_FIREBASE_*
 * credentials are present. Never invents credentials or writes to production DB.
 */
export function getFirebaseApp(): FirebaseApp | null {
  if (cachedApp) return cachedApp;
  const config = getFirebaseEnvConfig();
  if (!config) return null;

  const options: Record<string, string> = {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
  };
  if (config.messagingSenderId) options.messagingSenderId = config.messagingSenderId;
  if (config.appId) options.appId = config.appId;

  cachedApp = getApps().length > 0 ? getApp() : initializeApp(options);
  return cachedApp;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  return app ? getAuth(app) : null;
}

export function getFirebaseDb(): Firestore | null {
  const app = getFirebaseApp();
  return app ? getFirestore(app) : null;
}
