import type {
  FeedbackAnalyticsSummary,
  FeedbackRecord,
  FeedbackSubmissionInput,
} from '../types/portal';

const STORAGE_KEY = 'elefit_challenge_feedback_v1';

function resolveApiBaseUrl(): string | null {
  const raw = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!raw) return null;
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProto.replace(/\/+$/, '');
}

/**
 * Feedback Service supporting the Render Node.js API (`POST /api/feedback`)
 * with automatic local fallback when running standalone locally without a backend URL.
 */
class FeedbackService {
  private readAll(): FeedbackRecord[] {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as FeedbackRecord[]) : [];
    } catch {
      return [];
    }
  }

  private writeAll(records: FeedbackRecord[]): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors in private browsing
    }
  }

  async submitFeedback(input: FeedbackSubmissionInput): Promise<FeedbackRecord> {
    const apiBase = resolveApiBaseUrl();

    if (apiBase) {
      const response = await fetch(`${apiBase}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(
          typeof errBody.error === 'string'
            ? errBody.error
            : 'Unable to submit feedback to server.',
        );
      }

      const saved = (await response.json()) as FeedbackRecord;
      const local = this.readAll();
      local.unshift(saved);
      this.writeAll(local);
      return saved;
    }

    const record: FeedbackRecord = {
      ...input,
      id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      submittedAt: new Date().toISOString(),
      storageTarget: 'local-preview',
    };
    const all = this.readAll();
    all.unshift(record);
    this.writeAll(all);
    return record;
  }

  async getFeedbackAnalytics(challengeSlug?: string): Promise<FeedbackAnalyticsSummary> {
    const all = this.readAll().filter(
      (r) => !challengeSlug || r.challengeSlug === challengeSlug,
    );
    const total = all.length;

    if (total === 0) {
      return {
        totalResponses: 0,
        avgOverallRating: null,
        avgAppRating: null,
        recommendRatePct: null,
        favoriteAspectCounts: [],
        recentFeedback: [],
      };
    }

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
    };
  }
}

export const feedbackService = new FeedbackService();
