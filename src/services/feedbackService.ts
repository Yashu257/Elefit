import {
  buildFeedbackCsv,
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
import { getFirebaseAuth } from './firebase/firebaseApp';
import { getFirebaseEnvConfig } from './firebase/firebaseConfig';

const LEGACY_STORAGE_KEY = 'elefit_challenge_feedback_v1';
const DEV_SANDBOX_STORAGE_KEY = 'elefit_challenge_feedback_v2_dev';

export type FeedbackStorageMode = 'postgres-api' | 'local-dev-sandbox' | 'unconfigured';

export interface FeedbackStorageModeInfo {
  mode: FeedbackStorageMode;
  label: string;
  description: string;
  isProductionProtected: boolean;
}

function resolveApiBaseUrl(): string | null {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!raw) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProto.replace(/\/+$/, '');
}

function isLocalApiUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url);
}

/**
 * Builds the request body sent to POST /api/feedback.
 * NOTE: Deliberately omits `userId` — the backend derives `verifiedUid` exclusively
 * from the cryptographically verified Firebase Auth ID token in `Authorization: Bearer`.
 */
function buildApiSubmissionBody(input: FeedbackSubmissionInput) {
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
    testimonialConsent: isAnonymous ? false : Boolean(input.testimonialConsent),
  };
}

function buildFilterQueryString(filters?: FeedbackFilterOptions, extra?: Record<string, string>) {
  const params = new URLSearchParams();
  if (filters?.challengeId && filters.challengeId !== 'all') {
    params.set('challengeId', filters.challengeId);
  }
  if (filters?.startDate) params.set('startDate', filters.startDate);
  if (filters?.endDate) params.set('endDate', filters.endDate);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

async function getVerifiedBearerToken(): Promise<string> {
  const auth = getFirebaseAuth();
  if (!auth?.currentUser) {
    throw new Error('Please sign in with your EleFit account to continue.');
  }
  return auth.currentUser.getIdToken();
}

/**
 * Feedback Service — Temporary Render PostgreSQL Backend Storage (`fall2026_v2`).
 *
 * - Browser NEVER connects directly to PostgreSQL.
 * - All feedback writes, admin analytics reads, and CSV/JSON exports go through the
 *   authenticated Render backend API (`POST /api/feedback`, `GET /api/admin/feedback`,
 *   `GET /api/admin/feedback/export`) with `Authorization: Bearer <firebaseIdToken>`.
 * - Zero dual writes to Firebase Firestore; all other EleFit features stay on Firebase.
 */
class FeedbackService {
  private inFlightPromise: Promise<NormalizedFeedbackRecord> | null = null;
  private simulateNextFailureMessage: string | null = null;

  setSimulateNextFailureOnce(message: string | null): void {
    this.simulateNextFailureMessage = message;
  }

  getStorageModeInfo(): FeedbackStorageModeInfo {
    const apiBase = resolveApiBaseUrl();

    if (apiBase) {
      if (isLocalApiUrl(apiBase)) {
        return {
          mode: 'postgres-api',
          label: 'Local PostgreSQL API (Development)',
          description:
            'Connected to the local EleFit backend API backed by local PostgreSQL. Zero impact on production Firebase or Render.',
          isProductionProtected: true,
        };
      }
      return {
        mode: 'postgres-api',
        label: 'Render PostgreSQL API (Temporary Storage)',
        description:
          'Feedback is temporarily stored in Render PostgreSQL via the authenticated EleFit backend API for future migration to Firestore.',
        isProductionProtected: false,
      };
    }

    if (import.meta.env.DEV) {
      return {
        mode: 'local-dev-sandbox',
        label: 'Local Dev Sandbox (No API URL Configured)',
        description:
          'VITE_API_BASE_URL is not set. Start the local backend server and set VITE_API_BASE_URL=http://127.0.0.1:4000 to test against local PostgreSQL.',
        isProductionProtected: true,
      };
    }

    return {
      mode: 'unconfigured',
      label: 'Feedback API Not Configured',
      description: 'VITE_API_BASE_URL must be configured to connect to the feedback backend API.',
      isProductionProtected: true,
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
    if (this.inFlightPromise) {
      return this.inFlightPromise;
    }

    const execute = async (): Promise<NormalizedFeedbackRecord> => {
      if (this.simulateNextFailureMessage) {
        const msg = this.simulateNextFailureMessage;
        this.simulateNextFailureMessage = null;
        throw new Error(msg);
      }

      const body = buildApiSubmissionBody(input);
      const apiBase = resolveApiBaseUrl();

      if (apiBase) {
        const currentUser = getFirebaseAuth()?.currentUser ?? null;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };

        if (currentUser) {
          headers.Authorization = `Bearer ${await currentUser.getIdToken()}`;
        } else {
          // Unauthenticated visitors can submit ONLY anonymously (no identity or testimonial consent)
          body.isAnonymous = true;
          body.testimonialConsent = false;
        }

        let response: Response;
        try {
          response = await fetch(`${apiBase}/api/feedback`, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
          });
        } catch {
          throw new Error(
            'Unable to reach the feedback server right now. Your answers have been preserved — please retry.',
          );
        }

        const parsed = await response.json().catch(() => ({}));
        if (!response.ok) {
          const serverMsg =
            typeof parsed.error === 'string' && parsed.error.trim() ? parsed.error.trim() : null;
          if (response.status === 409) {
            throw new Error(
              serverMsg ?? 'Feedback for this challenge has already been submitted from this account.',
            );
          }
          if (response.status === 401) {
            throw new Error(
              serverMsg ?? 'Your session has expired. Please sign in again and retry.',
            );
          }
          throw new Error(
            serverMsg ?? 'Unable to save your feedback right now. Your answers have been preserved — please retry.',
          );
        }

        return normalizeRawFeedbackRecord({
          ...(parsed as Record<string, unknown>),
          storageTarget: 'postgres-api',
        });
      }

      if (!import.meta.env.DEV) {
        throw new Error('Feedback service is not configured. Please contact EleFit support.');
      }

      // Isolated local dev sandbox fallback when VITE_API_BASE_URL is omitted in dev
      const existing = this.readLocalKey(DEV_SANDBOX_STORAGE_KEY);
      const authUid = getFirebaseAuth()?.currentUser?.uid ?? input.userId;
      if (!body.isAnonymous && authUid) {
        const deterministicId = `${body.challengeId}__${authUid}__${body.surveyVersion}`;
        if (existing.some((r) => r.id === deterministicId)) {
          throw new Error('Feedback for this challenge has already been submitted from this account.');
        }
        const devRecord = {
          ...body,
          userId: authUid,
          id: deterministicId,
          createdAt: new Date().toISOString(),
          storageTarget: 'local-dev-sandbox',
        };
        existing.unshift(devRecord);
        this.writeLocalKey(DEV_SANDBOX_STORAGE_KEY, existing);
        return normalizeRawFeedbackRecord(devRecord, deterministicId);
      }

      const anonId = `anon_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      const anonRecord = {
        ...body,
        userId: null,
        testimonialConsent: false,
        id: anonId,
        createdAt: new Date().toISOString(),
        storageTarget: 'local-dev-sandbox',
      };
      existing.unshift(anonRecord);
      this.writeLocalKey(DEV_SANDBOX_STORAGE_KEY, existing);
      return normalizeRawFeedbackRecord(anonRecord, anonId);
    };

    this.inFlightPromise = execute().finally(() => {
      this.inFlightPromise = null;
    });

    return this.inFlightPromise;
  }

  async getFeedbackAnalytics(
    filters?: FeedbackFilterOptions,
    options?: { isAdmin?: boolean },
  ): Promise<FeedbackDashboardAnalytics> {
    if (options?.isAdmin === false) {
      throw new Error('Administrator authorization is required to view feedback analytics.');
    }

    const apiBase = resolveApiBaseUrl();

    if (apiBase) {
      try {
        const token = await getVerifiedBearerToken();
        const qs = buildFilterQueryString(filters);
        const response = await fetch(`${apiBase}/api/admin/feedback${qs}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const parsed = await response.json().catch(() => ({}));
        if (!response.ok) {
          const msg =
            typeof parsed.error === 'string'
              ? parsed.error
              : `Unable to load feedback analytics (HTTP ${response.status}).`;
          return {
            ...computeFeedbackAnalytics([], filters),
            loadError: msg,
          };
        }

        const rawRecords = Array.isArray(parsed.records) ? parsed.records : [];
        const normalized = rawRecords.map((r: Record<string, unknown>, i: number) =>
          normalizeRawFeedbackRecord(r, `pg-${i}`),
        );
        return {
          ...computeFeedbackAnalytics(normalized, filters),
          loadError: null,
        };
      } catch (err) {
        return {
          ...computeFeedbackAnalytics([], filters),
          loadError:
            err instanceof Error
              ? err.message
              : 'Unable to reach the feedback backend API to load analytics.',
        };
      }
    }

    if (import.meta.env.DEV) {
      return computeFeedbackAnalytics(this.readAllLocalNormalized(), filters);
    }

    return {
      ...computeFeedbackAnalytics([], filters),
      loadError: 'VITE_API_BASE_URL is not configured.',
    };
  }

  /**
   * Downloads filtered feedback export (CSV or Firestore-migration-ready JSON)
   * directly from the authenticated admin-only backend endpoint.
   */
  async downloadAdminExport(
    format: 'csv' | 'json',
    filters?: FeedbackFilterOptions,
    fallbackRecords?: NormalizedFeedbackRecord[],
  ): Promise<{ blob: Blob; filename: string }> {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const defaultFilename = `elefit-challenge-feedback-${dateStamp}.${format}`;
    const apiBase = resolveApiBaseUrl();

    if (apiBase) {
      const token = await getVerifiedBearerToken();
      const qs = buildFilterQueryString(filters, { format });
      const response = await fetch(`${apiBase}/api/admin/feedback/export${qs}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const parsed = await response.json().catch(() => ({}));
        throw new Error(
          typeof parsed.error === 'string'
            ? parsed.error
            : `Export failed (HTTP ${response.status}).`,
        );
      }

      const blob = await response.blob();
      const disposition = response.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/i);
      return { blob, filename: match?.[1] || defaultFilename };
    }

    // Local dev sandbox fallback
    const records = fallbackRecords ?? this.readAllLocalNormalized();
    if (format === 'json') {
      const content = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          source: 'local-dev-sandbox',
          targetFirestoreCollection: 'challengeFeedback',
          recordCount: records.length,
          records,
        },
        null,
        2,
      );
      return {
        blob: new Blob([content], { type: 'application/json;charset=utf-8;' }),
        filename: defaultFilename,
      };
    }

    const csv = buildFeedbackCsv(records);
    return {
      blob: new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      filename: defaultFilename,
    };
  }

  getActiveChallengeId(): string {
    return getFirebaseEnvConfig()?.challengeId ?? DEFAULT_CHALLENGE_ID;
  }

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
