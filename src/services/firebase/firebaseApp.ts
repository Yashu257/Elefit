import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import {
  getEmulatorEndpoints,
  getFirebaseEnvConfig,
  isFirebaseEmulatorEnabled,
} from './firebaseConfig';

let cachedApp: FirebaseApp | null = null;
let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;

/**
 * Lazily initializes the Firebase Web App only when real VITE_FIREBASE_*
 * credentials are present (or when running against local Firebase Emulators).
 * Never invents credentials or writes to production DB in dev mode.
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
  if (!app) return null;
  const auth = getAuth(app);
  if (isFirebaseEmulatorEnabled() && !authEmulatorConnected) {
    const { authUrl } = getEmulatorEndpoints();
    connectAuthEmulator(auth, authUrl, { disableWarnings: true });
    authEmulatorConnected = true;
  }
  return auth;
}

export function getFirebaseDb(): Firestore | null {
  const app = getFirebaseApp();
  if (!app) return null;
  const db = getFirestore(app);
  if (isFirebaseEmulatorEnabled() && !firestoreEmulatorConnected) {
    const { firestoreHost, firestorePort } = getEmulatorEndpoints();
    connectFirestoreEmulator(db, firestoreHost, firestorePort);
    firestoreEmulatorConnected = true;
  }
  return db;
}
