import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  computeFeedbackAnalytics,
  DEFAULT_CHALLENGE_ID,
  FEEDBACK_SURVEY_VERSION,
  normalizeRawFeedbackRecord,
  shouldShowCompletionBarriers,
  shouldShowPreferredChallengeTypes,
  type FeedbackDashboardAnalytics,
  type FeedbackFilterOptions,
  type NormalizedFeedbackRecord,
} from '../data/feedbackSurveyConfig';
import type { FeedbackSubmissionInput } from '../types/portal';
import { getFirebaseAuth, getFirebaseDb } from './firebase/firebaseApp';
import {
  FIRESTORE_COLLECTIONS,
  getFirebaseEnvConfig,
  isFirebaseEmulatorEnabled,
  isProductionFeedbackWriteBlocked,
} from './firebase/firebaseConfig';

const LEGACY_STORAGE_KEY = 'elefit_challenge_feedback_v1';
const DEV_SANDBOX_STORAGE_KEY = 'elefit_challenge_feedback_v2_dev';

export type FeedbackStorageMode =
  | 'firestore-emulator'
  | 'firestore-live'
  | 'local-dev-sandbox';

export interface FeedbackStorageModeInfo {
  mode: FeedbackStorageMode;
  label: string;
  description: string;
  isProductionProtected: boolean;
}

function buildSanitizedFirestorePayload(input: FeedbackSubmissionInput) {
  const isAnonymous = Boolean(input.isAnonymous);
  const didNotUseApp = Boolean(input.didNotUseApp);
  const barriers = shouldShowCompletionBarriers(input.completionStatus)
    ? [...input.completionBarriers]
    : [];
  const nextTypes = shouldShowPreferredChallengeTypes(input.nextChallengeInterest)
    ? [...input.preferredChallengeTypes]
    : [];

  return {
    challengeId: input.challengeId || DEFAULT_CHALLENGE_ID,
    challengeSlug: input.challengeSlug,
    surveyVersion: FEEDBACK_SURVEY_VERSION,
    isAnonymous,
    // Strictly null for anonymous submissions — never linked to any UID/email/name
    userId: isAnonymous ? null : input.userId,
    challengeRating: input.challengeRating,
    completionStatus: input.completionStatus,
    completionBarriers: barriers,
    challengeHighlights: [...input.challengeHighlights],
    appRating: didNotUseApp ? null : input.appRating,
    didNotUseApp,
    appUsageStatus: didNotUseApp ? ('did_not_use' as const) : ('used' as const),
    improvementAreas: [...input.improvementAreas],
    wouldRecommend: input.wouldRecommend,
    nextChallengeInterest: input.nextChallengeInterest,
    preferredChallengeTypes: nextTypes,
    preferredSupport: [...input.preferredSupport],
    personalAchievement: input.personalAchievement.trim(),
    writtenFeedback: input.writtenFeedback.trim(),
    // Anonymous responses cannot store contact consent
    testimonialConsent: isAnonymous ? false : Boolean(input.testimonialConsent),
  };
}

/**
 * Feedback Service for `challengeFeedback` (`fall2026_v2`).
 *
 * Environment safety:
 * - When Firebase Emulator Suite is enabled (`VITE_USE_FIREBASE_EMULATORS=true`),
 *   reads and writes go directly to the local Firestore Emulator `challengeFeedback` collection.
 * - When running in local development against production Firebase (`getfit-with-elefit`),
 *   all writes to production Firestore are strictly blocked and isolated inside a local dev
 *   sandbox (`elefit_challenge_feedback_v2_dev`) so production data is never mutated.
 * - Preserves backward compatibility with legacy v1 feedback documents.
 */
class FeedbackService {
  private inFlightPromise: Promise<NormalizedFeedbackRecord> | null = null;
  private simulateNextFailureMessage: string | null = null;

  /** Dev/QA helper to test failure preservation and retry without altering production behavior. */
  setSimulateNextFailureOnce(message: string | null): void {
    this.simulateNextFailureMessage = message;
  }

  getStorageModeInfo(): FeedbackStorageModeInfo {
    if (isFirebaseEmulatorEnabled()) {
      return {
        mode: 'firestore-emulator',
        label: 'Firestore Local Emulator (challengeFeedback)',
        description:
          'Connected to local Firebase Emulators. Safe for development test records with zero impact on production.',
        isProductionProtected: true,
      };
    }

    if (isProductionFeedbackWriteBlocked()) {
      return {
        mode: 'local-dev-sandbox',
        label: 'Local Dev Sandbox (Production Firestore Protected)',
        description:
          'Production Firebase (getfit-with-elefit) writes are locked off in local dev mode. Start Firebase Emulators with VITE_USE_FIREBASE_EMULATORS=true to test directly against Firestore Emulator.',
        isProductionProtected: true,
      };
    }

    return {
      mode: 'firestore-live',
      label: 'Cloud Firestore (challengeFeedback)',
      description: 'Connected to Cloud Firestore challengeFeedback collection.',
      isProductionProtected: false,
    };
  }

  private readLocalKey(key: string): Record<string, unknown>[] {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
    } catch {
      return [];
    }
  }

  private writeLocalKey(key: string, records: Record<string, unknown>[]): void {
    try {
      window.localStorage.setItem(key, JSON.stringify(records));
    } catch {
      // Ignore quota errors in restricted browsing modes
    }
  }

  private readAllLocalNormalized(): NormalizedFeedbackRecord[] {
    const v2Raw = this.readLocalKey(DEV_SANDBOX_STORAGE_KEY);
    const legacyRaw = this.readLocalKey(LEGACY_STORAGE_KEY);

    const seenIds = new Set<string>();
    const combined: NormalizedFeedbackRecord[] = [];

    for (const item of [...v2Raw, ...legacyRaw]) {
      const norm = normalizeRawFeedbackRecord(item);
      if (!seenIds.has(norm.id)) {
        seenIds.add(norm.id);
        combined.push(norm);
      }
    }

    return combined.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async submitFeedback(input: FeedbackSubmissionInput): Promise<NormalizedFeedbackRecord> {
    // Hard in-flight guard prevents duplicate submissions from rapid clicks or race conditions
    if (this.inFlightPromise) {
      return this.inFlightPromise;
    }

    const execute = async (): Promise<NormalizedFeedbackRecord> => {
      if (this.simulateNextFailureMessage) {
        const msg = this.simulateNextFailureMessage;
        this.simulateNextFailureMessage = null;
        throw new Error(msg);
      }

      const payload = buildSanitizedFirestorePayload(input);
      const modeInfo = this.getStorageModeInfo();

      // 1. Firestore path (Local Emulator OR authorized live Firestore)
      if (modeInfo.mode === 'firestore-emulator' || modeInfo.mode === 'firestore-live') {
        const db = getFirebaseDb();
        const auth = getFirebaseAuth();
        if (!db || !auth) {
          throw new Error('Firebase Firestore is not initialized. Please check your configuration.');
        }
        if (!auth.currentUser) {
          throw new Error('Please sign in with your EleFit account to submit feedback.');
        }

        const effectiveUserId = payload.isAnonymous ? null : auth.currentUser.uid;
        const firestoreDocData = {
          ...payload,
          userId: effectiveUserId,
          createdAt: serverTimestamp(),
        };

        let createdDocId: string;
        try {
          if (!payload.isAnonymous && effectiveUserId) {
            // Deterministic doc ID enforces server-side duplicate prevention via Firestore Rules
            createdDocId = `${payload.challengeId}__${effectiveUserId}__${payload.surveyVersion}`;
            const targetRef = doc(db, FIRESTORE_COLLECTIONS.feedback, createdDocId);
            await setDoc(targetRef, firestoreDocData);
          } else {
            // Random auto-ID ensures zero UID correlation for anonymous responses
            const ref = await addDoc(
              collection(db, FIRESTORE_COLLECTIONS.feedback),
              firestoreDocData,
            );
            createdDocId = ref.id;
          }
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code: unknown }).code)
              : '';
          if (code === 'permission-denied') {
            throw new Error(
              payload.isAnonymous
                ? 'Unable to save anonymous feedback. Please sign in to submit feedback, or verify Firestore rules are deployed.'
                : 'Unable to save feedback. You may have already submitted feedback for this challenge, or your session needs to sign in again.',
            );
          }
          throw err instanceof Error
            ? err
            : new Error('Unable to save feedback to Firebase right now. Please try again.');
        }

        return normalizeRawFeedbackRecord(
          {
            ...payload,
            userId: effectiveUserId,
            id: createdDocId,
            createdAt: new Date().toISOString(),
            storageTarget:
              modeInfo.mode === 'firestore-emulator' ? 'firestore-emulator' : 'firestore',
          },
          createdDocId,
        );
      }

      // 2. Local Dev Sandbox (strictly isolated from production `getfit-with-elefit`)
      const existing = this.readLocalKey(DEV_SANDBOX_STORAGE_KEY);
      if (!payload.isAnonymous && payload.userId) {
        const deterministicId = `${payload.challengeId}__${payload.userId}__${payload.surveyVersion}`;
        const alreadySubmitted = existing.some((r) => r.id === deterministicId);
        if (alreadySubmitted) {
          throw new Error(
            'Feedback for this challenge has already been submitted from this account.',
          );
        }
        const devRecord = {
          ...payload,
          id: deterministicId,
          createdAt: new Date().toISOString(),
          storageTarget: 'local-dev-sandbox',
        };
        existing.unshift(devRecord);
        this.writeLocalKey(DEV_SANDBOX_STORAGE_KEY, existing);
        return normalizeRawFeedbackRecord(devRecord, deterministicId);
      }

      const randomId = `fb-anon-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const anonRecord = {
        ...payload,
        userId: null,
        testimonialConsent: false,
        id: randomId,
        createdAt: new Date().toISOString(),
        storageTarget: 'local-dev-sandbox',
      };
      existing.unshift(anonRecord);
      this.writeLocalKey(DEV_SANDBOX_STORAGE_KEY, existing);
      return normalizeRawFeedbackRecord(anonRecord, randomId);
    };

    this.inFlightPromise = execute().finally(() => {
      this.inFlightPromise = null;
    });

    return this.inFlightPromise;
  }

  /**
   * Fetches feedback analytics for authorized administrators.
   * - Reads Firestore `challengeFeedback` when admin is authenticated & emulator/live Firestore is active.
   * - Never exposes feedback reads to non-admin users.
   * - Preserves legacy v1 documents alongside `fall2026_v2` records.
   */
  async getFeedbackAnalytics(
    filters?: FeedbackFilterOptions,
    options?: { isAdmin?: boolean },
  ): Promise<FeedbackDashboardAnalytics> {
    if (options?.isAdmin === false) {
      throw new Error('Administrator authorization is required to view feedback analytics.');
    }

    const modeInfo = this.getStorageModeInfo();
    const recordsById = new Map<string, NormalizedFeedbackRecord>();
    let loadError: string | null = null;

    // Read Firestore `challengeFeedback` when Firestore is initialized (emulator or live)
    const db = getFirebaseDb();
    if (db && (modeInfo.mode === 'firestore-emulator' || modeInfo.mode === 'firestore-live')) {
      try {
        const q = query(
          collection(db, FIRESTORE_COLLECTIONS.feedback),
          orderBy('createdAt', 'desc'),
        );
        const snap = await getDocs(q);
        for (const docSnap of snap.docs) {
          const norm = normalizeRawFeedbackRecord(
            {
              ...docSnap.data(),
              id: docSnap.id,
              storageTarget:
                modeInfo.mode === 'firestore-emulator' ? 'firestore-emulator' : 'firestore',
            },
            docSnap.id,
          );
          recordsById.set(norm.id, norm);
        }
      } catch (err) {
        console.error('[feedbackService] Failed to load feedback from Firestore', err);
        loadError =
          err instanceof Error
            ? `Unable to load feedback from Firestore: ${err.message}`
            : 'Unable to load feedback from Firestore.';
      }
    }

    if (modeInfo.mode === 'local-dev-sandbox') {
      // Read-only check of live Firestore if admin is signed in (never writes), plus local dev sandbox records
      if (db) {
        try {
          const q = query(
            collection(db, FIRESTORE_COLLECTIONS.feedback),
            orderBy('createdAt', 'desc'),
          );
          const snap = await getDocs(q);
          for (const docSnap of snap.docs) {
            const norm = normalizeRawFeedbackRecord(
              { ...docSnap.data(), id: docSnap.id, storageTarget: 'firestore' },
              docSnap.id,
            );
            recordsById.set(norm.id, norm);
          }
        } catch {
          // Expected if admin claims are not present or collection is restricted
        }
      }

      for (const localRec of this.readAllLocalNormalized()) {
        if (!recordsById.has(localRec.id)) {
          recordsById.set(localRec.id, localRec);
        }
      }
    }

    return {
      ...computeFeedbackAnalytics(Array.from(recordsById.values()), filters),
      loadError,
    };
  }

  getActiveChallengeId(): string {
    return getFirebaseEnvConfig()?.challengeId ?? DEFAULT_CHALLENGE_ID;
  }

  /** Clears ONLY local dev sandbox test records (never touches Firestore or legacy records). */
  clearDevSandboxRecords(): void {
    if (!import.meta.env.DEV) return;
    try {
      window.localStorage.removeItem(DEV_SANDBOX_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export const feedbackService = new FeedbackService();
