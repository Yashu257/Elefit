import {
  addDoc,
  collection,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import type {
  FeedbackAnalyticsSummary,
  FeedbackRecord,
  FeedbackSubmissionInput,
} from '../types/portal';
import { FIRESTORE_COLLECTIONS } from './firebase/firebaseConfig';
import { getFirebaseAuth, getFirebaseDb } from './firebase/firebaseApp';

/**
 * Feedback Service — every submission is persisted to Cloud Firestore
 * (`challengeFeedback`), so responses survive redeploys and are reviewable by
 * admins from any device. Firestore Security Rules allow signed-in users to
 * create their own feedback doc and only admins to read it.
 */

function emptySummary(loadError: string | null = null): FeedbackAnalyticsSummary {
  return {
    totalResponses: 0,
    avgOverallRating: null,
    avgAppRating: null,
    recommendRatePct: null,
    favoriteAspectCounts: [],
    recentFeedback: [],
    loadError,
  };
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  // serverTimestamp() still pending locally — treat as "now"
  return new Date().toISOString();
}

class FeedbackService {
  async submitFeedback(input: FeedbackSubmissionInput): Promise<FeedbackRecord> {
    const db = getFirebaseDb();
    const user = getFirebaseAuth()?.currentUser ?? null;

    if (!db) {
      throw new Error('Feedback storage is not configured. Please try again later.');
    }
    if (!user) {
      throw new Error('Please sign in to submit feedback.');
    }

    const overallRating = Math.round(Number(input.overallRating));
    const appExperienceRating = Math.round(Number(input.appExperienceRating));
    if (
      !(overallRating >= 1 && overallRating <= 5) ||
      !(appExperienceRating >= 1 && appExperienceRating <= 5)
    ) {
      throw new Error('Ratings must be between 1 and 5.');
    }

    const suggestions = input.suggestions.trim().slice(0, 1000);
    const writtenFeedback = input.writtenFeedback.trim().slice(0, 2000);
    if (!suggestions && !writtenFeedback) {
      throw new Error('Please include feedback or suggestions.');
    }

    const data = {
      challengeSlug: input.challengeSlug.slice(0, 64),
      overallRating,
      appExperienceRating,
      favoriteAspect: input.favoriteAspect.trim().slice(0, 120),
      wouldRecommend: Boolean(input.wouldRecommend),
      suggestions,
      writtenFeedback,
      userId: user.uid,
      userEmail: user.email ?? null,
      displayName: input.submittedByPublicId ?? user.displayName ?? null,
      source: 'challenge-portal',
      createdAt: serverTimestamp(),
    };

    const ref = await addDoc(collection(db, FIRESTORE_COLLECTIONS.feedback), data);

    return {
      ...input,
      overallRating,
      appExperienceRating,
      suggestions,
      writtenFeedback,
      id: ref.id,
      submittedAt: new Date().toISOString(),
      storageTarget: 'firestore',
      userId: user.uid,
      userEmail: user.email ?? null,
    };
  }

  /** Admin-only: reads every feedback doc from Firestore (newest first). */
  async getFeedbackAnalytics(challengeSlug?: string): Promise<FeedbackAnalyticsSummary> {
    const db = getFirebaseDb();
    if (!db) return emptySummary('Firebase is not configured — feedback cannot be loaded.');

    let all: FeedbackRecord[];
    try {
      const snap = await getDocs(
        query(collection(db, FIRESTORE_COLLECTIONS.feedback), orderBy('createdAt', 'desc')),
      );
      all = snap.docs.map((d) => {
        const v = d.data();
        return {
          id: d.id,
          challengeSlug: String(v.challengeSlug ?? ''),
          overallRating: Number(v.overallRating ?? 0),
          appExperienceRating: Number(v.appExperienceRating ?? 0),
          favoriteAspect: String(v.favoriteAspect ?? ''),
          wouldRecommend: Boolean(v.wouldRecommend),
          suggestions: String(v.suggestions ?? ''),
          writtenFeedback: String(v.writtenFeedback ?? ''),
          submittedByPublicId:
            (v.displayName as string | null) || (v.userEmail as string | null) || null,
          submittedAt: toIso(v.createdAt),
          storageTarget: 'firestore' as const,
          userId: (v.userId as string | undefined) ?? null,
          userEmail: (v.userEmail as string | null | undefined) ?? null,
        };
      });
    } catch (err) {
      console.error('[feedbackService] Failed to load feedback from Firestore', err);
      return emptySummary(
        err instanceof Error ? `Unable to load feedback: ${err.message}` : 'Unable to load feedback.',
      );
    }

    if (challengeSlug) all = all.filter((r) => r.challengeSlug === challengeSlug);
    const total = all.length;
    if (total === 0) return emptySummary();

    const overallSum = all.reduce((s, r) => s + r.overallRating, 0);
    const appSum = all.reduce((s, r) => s + r.appExperienceRating, 0);
    const recommendCount = all.filter((r) => r.wouldRecommend).length;

    const aspectMap = new Map<string, number>();
    for (const r of all) {
      if (r.favoriteAspect) {
        aspectMap.set(r.favoriteAspect, (aspectMap.get(r.favoriteAspect) ?? 0) + 1);
      }
    }

    return {
      totalResponses: total,
      avgOverallRating: Math.round((overallSum / total) * 10) / 10,
      avgAppRating: Math.round((appSum / total) * 10) / 10,
      recommendRatePct: Math.round((recommendCount / total) * 100),
      favoriteAspectCounts: Array.from(aspectMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([aspect, count]) => ({ aspect, count })),
      recentFeedback: all,
      loadError: null,
    };
  }
}

export const feedbackService = new FeedbackService();
