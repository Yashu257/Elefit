import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import type { AuthSession } from '../../types/challenge';
import { FIRESTORE_COLLECTIONS, isFirebaseEmulatorEnabled } from './firebaseConfig';
import { getFirebaseAuth, getFirebaseDb } from './firebaseApp';

export interface SignInCredentials {
  identifier: string;
  password: string;
  rememberMe: boolean;
}

export const UNAUTHENTICATED_SESSION: AuthSession = {
  role: 'public',
  isAuthenticated: false,
  isAuthLoading: false,
  provider: 'firebase-auth',
  authUid: null,
  displayName: null,
  hasVerifiedAdminClaim: false,
};

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      if (isFirebaseEmulatorEnabled()) {
        return 'Invalid emulator credentials. Local Auth Emulator mode is active — production EleFit accounts are isolated and do not exist in the local emulator.';
      }
      return 'Invalid email address or password. Please verify your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address associated with your EleFit account.';
    case 'auth/user-disabled':
      return 'This EleFit account has been disabled. Please contact EleFit support.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful sign-in attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Unable to reach Firebase Authentication. Please check your internet connection and try again.';
    case 'auth/missing-password':
      return 'Please enter your password to continue.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Unable to sign in right now. Please try again.';
  }
}

/**
 * Resolves the authenticated account's role securely from Firebase ID token custom claims
 * (`admin === true` or `role === 'admin'`), with read-only fallback to the user's own
 * trusted Firestore role record (`users/{uid}`) if custom claims are not yet provisioned.
 * Server-side Firestore Security Rules remain the authoritative enforcement boundary.
 */
async function resolveAuthenticatedSession(user: User): Promise<AuthSession> {
  let isAdmin = false;

  try {
    const tokenResult = await user.getIdTokenResult(true);
    const claims = tokenResult.claims;
    if (claims.admin === true || claims.role === 'admin') {
      isAdmin = true;
    }
  } catch {
    isAdmin = false;
  }

  let resolvedName: string | null = user.displayName || null;

  const db = getFirebaseDb();
  if (db) {
    try {
      const userSnap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.users, user.uid));
      if (userSnap.exists()) {
        const data = userSnap.data();
        if (data?.isAdmin === true || data?.role === 'admin' || data?.userType === 'admin') {
          isAdmin = true;
        }
        const profileName =
          data?.firstName || data?.name || data?.displayName || null;
        if (typeof profileName === 'string' && profileName.trim()) {
          resolvedName = profileName.trim();
        }
      }
    } catch {
      // Non-admin or restricted role doc — default safely to participant role
    }
  }

  return {
    role: isAdmin ? 'admin' : 'participant',
    isAuthenticated: true,
    isAuthLoading: false,
    provider: 'firebase-auth',
    authUid: user.uid,
    displayName: resolvedName || (isAdmin ? 'Administrator' : 'EleFit Member'),
    hasVerifiedAdminClaim: isAdmin,
  };
}

class FirebaseAuthService {
  readonly mode = 'firebase-auth' as const;

  isConfigured(): boolean {
    return getFirebaseAuth() !== null;
  }

  subscribe(callback: (session: AuthSession) => void): () => void {
    const auth = getFirebaseAuth();
    if (!auth) {
      callback(UNAUTHENTICATED_SESSION);
      return () => undefined;
    }

    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        callback(UNAUTHENTICATED_SESSION);
        return;
      }
      const session = await resolveAuthenticatedSession(user);
      callback(session);
    });
  }

  async signIn({ identifier, password, rememberMe }: SignInCredentials): Promise<AuthSession> {
    const email = identifier.trim();
    if (!email) {
      throw new Error('Please enter your email address or username.');
    }
    if (!email.includes('@')) {
      throw new Error('Please sign in using the email address linked to your EleFit account.');
    }
    if (!password) {
      throw new Error('Please enter your password.');
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured in this environment. Configure your VITE_FIREBASE_* environment variables to enable live sign-in.',
      );
    }

    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence,
      );
      const credential = await signInWithEmailAndPassword(auth, email, password);
      return await resolveAuthenticatedSession(credential.user);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }

  async sendPasswordReset(identifier: string): Promise<void> {
    const email = identifier.trim();
    if (!email || !email.includes('@')) {
      throw new Error('Please enter the email address associated with your EleFit account.');
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured in this environment. Configure your VITE_FIREBASE_* environment variables to send password reset emails.',
      );
    }

    try {
      await sendPasswordResetEmail(auth, email);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      // Avoid account enumeration on user-not-found
      if (code === 'auth/user-not-found') {
        return;
      }
      throw new Error(mapFirebaseAuthError(err));
    }
  }

  async signOut(): Promise<void> {
    const auth = getFirebaseAuth();
    if (!auth) return;
    await firebaseSignOut(auth);
  }

  canAccessAdmin(session: AuthSession): boolean {
    return session.isAuthenticated && session.role === 'admin' && session.hasVerifiedAdminClaim;
  }

  canViewParticipantRecord(session: AuthSession): boolean {
    return session.isAuthenticated && Boolean(session.authUid);
  }
}

export const authAdapter = new FirebaseAuthService();
