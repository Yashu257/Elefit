import rawExportData from '../data/elefit_thunder_export.json';
import type {
  AdminAuditNote,
  AdminOverviewData,
  AnalyticsData,
  ChallengeMetaInfo,
  LeaderboardData,
  LeaderboardRow,
  MeasurementDelta,
  OverviewStats,
  ParticipantDetail,
  ParticipantSummary,
  ParticipantTrendSeries,
  RawParticipant,
  RawScoreRecord,
  RawSubmission,
  RawThunderExport,
  SanitizedCheckinAward,
  SanitizedSubmission,
  ScoringExampleRecord,
  ScoringMethodologyData,
  StatusBreakdownItem,
} from '../types/challenge';
import {
  extractDistinctAlias,
  formatMonthDay,
  formatParticipantDisplayName,
  formatReviewStatus,
  formatSubmissionType,
  normalizeSourceLabel,
} from '../utils/formatters';
import type {
  ChallengeRegistryEntry,
  CommunityAchievements,
  PublishedLeaderboardPayload,
} from '../types/portal';
import type { ChallengeDataProvider } from './dataProvider';
import { isFirebaseConfigured } from './firebase/firebaseConfig';
import { readAuthenticatedParticipantFromFirestore } from './firebase/firestoreUserReader';

const rawData = rawExportData as unknown as RawThunderExport;

interface IdentityMapping {
  publicId: string;
  displayName: string;
  rawName: string;
  alias: string | null;
  disambiguatorTag: string | null;
}

/**
 * Builds deterministic, privacy-safe identities keyed strictly by stable userId
 * (never merging participants by name). Dynamically formats EVERY participant with
 * a distinct alternative name as "Primary Name (Alternative Name)" without duplicating
 * identical primary/alias values or inventing aliases.
 */
function buildIdentityMaps(participants: RawParticipant[]): {
  byUserId: Map<string, IdentityMapping>;
  userIdByPublicId: Map<string, string>;
} {
  const baseDisplayCounts = new Map<string, number>();
  for (const p of participants) {
    const base = formatParticipantDisplayName(p.name, p.alias).toLowerCase();
    baseDisplayCounts.set(base, (baseDisplayCounts.get(base) ?? 0) + 1);
  }

  const seenPerBase = new Map<string, number>();
  const byUserId = new Map<string, IdentityMapping>();
  const userIdByPublicId = new Map<string, string>();

  participants.forEach((p, idx) => {
    const publicId = `EF-${String(idx + 1).padStart(2, '0')}`;
    const rawName = p.name.trim();
    const distinctAlias = extractDistinctAlias(rawName, p.alias);
    const baseDisplay = formatParticipantDisplayName(rawName, distinctAlias);
    const baseKey = baseDisplay.toLowerCase();

    let disambiguatorTag: string | null = distinctAlias;
    let displayName = baseDisplay;

    // Only append a numeric fallback if two distinct userIds still have identical formatted names
    if ((baseDisplayCounts.get(baseKey) ?? 1) > 1) {
      const seq = (seenPerBase.get(baseKey) ?? 0) + 1;
      seenPerBase.set(baseKey, seq);
      disambiguatorTag = distinctAlias ? `${distinctAlias} #${seq}` : `#${seq}`;
      displayName = `${baseDisplay} (#${seq})`;
    }

    byUserId.set(p.userId, {
      publicId,
      displayName,
      rawName,
      alias: distinctAlias,
      disambiguatorTag,
    });
    userIdByPublicId.set(publicId, p.userId);
  });

  return { byUserId, userIdByPublicId };
}

function getIsoWeekStart(isoDate: string): string {
  const d = new Date(isoDate);
  const utcDay = d.getUTCDay();
  const diffToMonday = (utcDay + 6) % 7;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diffToMonday));
  return monday.toISOString().slice(0, 10);
}

function sanitizeSubmission(sub: RawSubmission, sequenceIndex: number): SanitizedSubmission {
  const photos = Array.isArray(sub.raw?.photos) ? sub.raw.photos : [];
  const rawNotes = sub.raw?.notes?.trim() ?? '';
  const adminNotes = sub.adminReviewNotes?.trim() || null;

  return {
    submissionKey: `SUB-${String(sequenceIndex + 1).padStart(2, '0')}`,
    type: sub.type,
    reviewStatus: sub.reviewStatus,
    createdAt: sub.createdAt,
    updatedAt: sub.updatedAt,
    resubmitCount: sub.resubmitCount ?? 0,
    hasAdminNotes: Boolean(adminNotes),
    adminReviewNotes: adminNotes,
    reportedUnit: sub.raw?.unit ?? 'kg',
    normalizedSource: normalizeSourceLabel(sub.raw?.source),
    rawSource: sub.raw?.source ?? 'Unspecified',
    hasParticipantNotes: rawNotes.length > 0,
    // Strip all Firebase Storage URLs — retain only count for verification status
    privateScanPhotoCount: photos.length,
    weightKg: sub.normalized?.weightKg ?? null,
    muscleMassKg: sub.normalized?.muscleMassKg ?? null,
    bodyFatPct: sub.normalized?.bodyFatPct ?? null,
    rawWeight: sub.raw?.weight ?? null,
    rawMuscleMass: sub.raw?.muscleMass ?? null,
    rawBodyFat: sub.raw?.bodyFat ?? null,
    excludedFromScoring: Boolean(sub.excludedFromScoring),
  };
}

function computeMeasurementDelta(
  baseline: SanitizedSubmission | null,
  comparison: SanitizedSubmission | null,
): MeasurementDelta {
  if (!baseline || !comparison) {
    return {
      weightKgDelta: null,
      weightPctDelta: null,
      bodyFatPctPointDelta: null,
      bodyFatRelPctDelta: null,
      muscleMassKgDelta: null,
      musclePctDelta: null,
    };
  }

  const weightKgDelta =
    baseline.weightKg !== null && comparison.weightKg !== null
      ? Math.round((comparison.weightKg - baseline.weightKg) * 100) / 100
      : null;

  const weightPctDelta =
    baseline.weightKg !== null && baseline.weightKg > 0 && comparison.weightKg !== null
      ? Math.round(((comparison.weightKg - baseline.weightKg) / baseline.weightKg) * 10000) / 100
      : null;

  const bodyFatPctPointDelta =
    baseline.bodyFatPct !== null && comparison.bodyFatPct !== null
      ? Math.round((comparison.bodyFatPct - baseline.bodyFatPct) * 100) / 100
      : null;

  const bodyFatRelPctDelta =
    baseline.bodyFatPct !== null && baseline.bodyFatPct > 0 && comparison.bodyFatPct !== null
      ? Math.round(((comparison.bodyFatPct - baseline.bodyFatPct) / baseline.bodyFatPct) * 10000) / 100
      : null;

  const muscleMassKgDelta =
    baseline.muscleMassKg !== null && comparison.muscleMassKg !== null
      ? Math.round((comparison.muscleMassKg - baseline.muscleMassKg) * 100) / 100
      : null;

  const musclePctDelta =
    baseline.muscleMassKg !== null && baseline.muscleMassKg > 0 && comparison.muscleMassKg !== null
      ? Math.round(((comparison.muscleMassKg - baseline.muscleMassKg) / baseline.muscleMassKg) * 10000) / 100
      : null;

  return {
    weightKgDelta,
    weightPctDelta,
    bodyFatPctPointDelta,
    bodyFatRelPctDelta,
    muscleMassKgDelta,
    musclePctDelta,
  };
}

function buildReviewStatusBreakdown(submissions: RawSubmission[]): StatusBreakdownItem[] {
  const counts = new Map<string, number>();
  for (const s of submissions) {
    counts.set(s.reviewStatus, (counts.get(s.reviewStatus) ?? 0) + 1);
  }
  const total = submissions.length;
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([status, count]) => ({
      status,
      label: formatReviewStatus(status),
      count,
      pct: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
    }));
}

function buildWeeklyActivitySeries(submissions: RawSubmission[]) {
  const buckets = new Map<
    string,
    { isoWeekStart: string; count: number; baseline: number; weekly: number; final: number }
  >();

  for (const sub of submissions) {
    const wk = getIsoWeekStart(sub.createdAt);
    const current = buckets.get(wk) ?? {
      isoWeekStart: wk,
      count: 0,
      baseline: 0,
      weekly: 0,
      final: 0,
    };
    current.count += 1;
    if (sub.type === 'baseline') current.baseline += 1;
    else if (sub.type === 'finalSubmission') current.final += 1;
    else current.weekly += 1;
    buckets.set(wk, current);
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.isoWeekStart.localeCompare(b.isoWeekStart))
    .map((b) => ({
      ...b,
      weekLabel: formatMonthDay(`${b.isoWeekStart}T00:00:00Z`),
    }));
}

export class LocalJsonChallengeProvider implements ChallengeDataProvider {
  readonly providerName = 'Local JSON Snapshot (elefit_thunder_export.json)';
  readonly isLiveFirebase = false;

  private readonly data: RawThunderExport;
  private readonly identityByUserId: Map<string, IdentityMapping>;
  private readonly userIdByPublicId: Map<string, string>;
  private readonly scoreByUserId: Map<string, RawScoreRecord>;
  private readonly submissionsByUserId: Map<string, RawSubmission[]>;
  private readonly appRankByUserId: Map<string, number>;
  private readonly infoRankByUserId: Map<string, number>;
  private readonly hasHistoricalRankData: boolean;

  constructor(dataset: RawThunderExport = rawData) {
    this.data = dataset;
    const { byUserId, userIdByPublicId } = buildIdentityMaps(dataset.participants);
    this.identityByUserId = byUserId;
    this.userIdByPublicId = userIdByPublicId;

    this.scoreByUserId = new Map(dataset.scores.map((s) => [s.userId, s]));

    this.submissionsByUserId = new Map();
    for (const sub of dataset.submissions) {
      const list = this.submissionsByUserId.get(sub.userId) ?? [];
      list.push(sub);
      this.submissionsByUserId.set(sub.userId, list);
    }
    for (const [uid, list] of this.submissionsByUserId.entries()) {
      list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      this.submissionsByUserId.set(uid, list);
    }

    this.appRankByUserId = new Map(dataset.leaderboard.byAppPoints.map((e) => [e.userId, e.rank]));
    this.infoRankByUserId = new Map(
      dataset.leaderboard.byInfographicMethod.map((e) => [e.userId, e.rank]),
    );

    this.hasHistoricalRankData =
      dataset.leaderboard.byAppPoints.some((e) => e.previousRank !== undefined && e.previousRank !== null) ||
      dataset.leaderboard.byInfographicMethod.some(
        (e) => e.previousRank !== undefined && e.previousRank !== null,
      );
  }

  private buildChallengeMeta(): ChallengeMetaInfo {
    return {
      name: this.data.challenge.name,
      status: this.data.challenge.status,
      startDate: this.data.challenge.startDate,
      endDate: this.data.challenge.endDate,
      entryFee: this.data.challenge.entryFee,
      prizePot: { ...this.data.challenge.prizePot },
      exportedAt: this.data.meta.exportedAt,
      dataSourceMode: 'local-json',
      hasHistoricalRankData: this.hasHistoricalRankData,
    };
  }

  private buildParticipantSummary(p: RawParticipant): ParticipantSummary {
    const idMap = this.identityByUserId.get(p.userId)!;
    const score = this.scoreByUserId.get(p.userId);
    const subs = this.submissionsByUserId.get(p.userId) ?? [];
    const approvedSubs = subs.filter((s) => s.reviewStatus === 'approved');
    const nonApprovedSubs = subs.filter((s) => s.reviewStatus !== 'approved');
    const weeklyCheckInCount = approvedSubs.filter((s) => s.type === 'weeklyCheckIn').length;
    const lastSub = subs.length > 0 ? subs[subs.length - 1] : null;

    return {
      publicId: idMap.publicId,
      displayName: idMap.displayName,
      rawName: idMap.rawName,
      alias: idMap.alias,
      disambiguatorTag: idMap.disambiguatorTag,
      status: p.status,
      eligibleForPrizes: p.eligibleForPrizes,
      disqualified: p.disqualified,
      prizeQualifiedComplete:
        p.eligibleForPrizes && !p.disqualified && p.hasApprovedBaseline && p.hasApprovedFinal,
      bonusPoints: p.bonusPoints ?? 0,
      hasApprovedBaseline: p.hasApprovedBaseline,
      hasApprovedFinal: p.hasApprovedFinal,
      approvedSubmissionCount: p.approvedSubmissionCount,
      totalSubmissionCount: subs.length,
      nonApprovedSubmissionCount: nonApprovedSubs.length,
      weeklyCheckInCount,
      appRank: this.appRankByUserId.get(p.userId) ?? null,
      appPoints: score?.appPoints ?? 0,
      appPointsWithBonus: score?.appPointsWithBonus ?? 0,
      infographicRank: this.infoRankByUserId.get(p.userId) ?? null,
      infographicScore: score?.infographicScore ?? null,
      displayPercents: score?.displayPercents ?? null,
      infographicPercents: score?.infographicPercents ?? null,
      lastSubmissionAt: lastSub?.createdAt ?? null,
      hasResubmissions: subs.some((s) => (s.resubmitCount ?? 0) > 0),
    };
  }

  private buildLeaderboardRows(): LeaderboardData {
    const participantByUserId = new Map(this.data.participants.map((p) => [p.userId, p]));

    // Preserve leaderboard.byAppPoints order & points verbatim
    const appAccumulated: LeaderboardRow[] = this.data.leaderboard.byAppPoints.map((entry) => {
      const p = participantByUserId.get(entry.userId)!;
      const idMap = this.identityByUserId.get(entry.userId)!;
      const score = this.scoreByUserId.get(entry.userId);

      return {
        rank: entry.rank,
        previousRank: entry.previousRank ?? null,
        publicId: idMap.publicId,
        displayName: idMap.displayName,
        rawName: idMap.rawName,
        alias: idMap.alias,
        score: entry.points,
        bonusPoints: p?.bonusPoints ?? 0,
        status: p?.status ?? 'unknown',
        eligibleForPrizes: p?.eligibleForPrizes ?? false,
        disqualified: p?.disqualified ?? false,
        prizeQualifiedComplete: Boolean(
          p && p.eligibleForPrizes && !p.disqualified && p.hasApprovedBaseline && p.hasApprovedFinal,
        ),
        hasApprovedBaseline: p?.hasApprovedBaseline ?? false,
        hasApprovedFinal: p?.hasApprovedFinal ?? false,
        approvedSubmissionCount: p?.approvedSubmissionCount ?? 0,
        percents: score?.displayPercents ?? null,
        pendingClarification: Boolean(entry.pending || p?.parked),
      };
    });

    // Preserve leaderboard.byInfographicMethod order & score verbatim
    const infographicSingle: LeaderboardRow[] = this.data.leaderboard.byInfographicMethod.map(
      (entry) => {
        const p = participantByUserId.get(entry.userId)!;
        const idMap = this.identityByUserId.get(entry.userId)!;
        const score = this.scoreByUserId.get(entry.userId);

        return {
          rank: entry.rank,
          previousRank: entry.previousRank ?? null,
          publicId: idMap.publicId,
          displayName: idMap.displayName,
          rawName: idMap.rawName,
          alias: idMap.alias,
          score: entry.score,
          bonusPoints: p?.bonusPoints ?? 0,
          status: p?.status ?? 'unknown',
          eligibleForPrizes: p?.eligibleForPrizes ?? false,
          disqualified: p?.disqualified ?? false,
          prizeQualifiedComplete: Boolean(
            p && p.eligibleForPrizes && !p.disqualified && p.hasApprovedBaseline && p.hasApprovedFinal,
          ),
          hasApprovedBaseline: p?.hasApprovedBaseline ?? false,
          hasApprovedFinal: p?.hasApprovedFinal ?? false,
          approvedSubmissionCount: p?.approvedSubmissionCount ?? 0,
          percents: score?.infographicPercents ?? null,
          usesInterimComparison: Boolean(p && !p.hasApprovedFinal),
        };
      },
    );

    return {
      hasHistoricalRankData: this.hasHistoricalRankData,
      scoringNote: this.data.scoring.note,
      appAccumulated,
      infographicSingle,
      unrankedInInfographicCount: Math.max(
        0,
        this.data.participants.length - infographicSingle.length,
      ),
    };
  }

  async getChallengeRegistry(): Promise<ChallengeRegistryEntry[]> {
    return [
      {
        slug: 'thunder-fall-2026',
        challengeId: this.data.challenge.id,
        name: this.data.challenge.name,
        seasonLabel: 'Fall 2026',
        status: this.data.challenge.status,
        startDate: this.data.challenge.startDate,
        endDate: this.data.challenge.endDate,
        isCurrent: true,
        participantCount: this.data.participants.length,
        description:
          'Body-composition transformation challenge measured by verified baseline, weekly check-ins, and final scans across body fat reduction (50%), weight loss (30%), and muscle mass gain (20%).',
      },
    ];
  }

  async getChallengeMeta(): Promise<ChallengeMetaInfo> {
    return this.buildChallengeMeta();
  }

  async getCommunityAchievements(): Promise<CommunityAchievements> {
    let completedPairsCount = 0;
    let totalWeightLostKg = 0;
    let netCohortWeightDeltaKg = 0;
    const bfReductions: number[] = [];
    const positiveMuscleGains: number[] = [];

    for (const sc of this.data.scores) {
      const p = this.data.participants.find((x) => x.userId === sc.userId);
      if (!p || !p.hasApprovedFinal || !sc.baselineId || !sc.finalId) continue;

      const subs = this.submissionsByUserId.get(sc.userId) ?? [];
      const base = subs.find((s) => s.id === sc.baselineId);
      const fin = subs.find((s) => s.id === sc.finalId);
      if (!base || !fin) continue;

      completedPairsCount += 1;
      const bw = base.normalized?.weightKg;
      const fw = fin.normalized?.weightKg;
      const bbf = base.normalized?.bodyFatPct;
      const fbf = fin.normalized?.bodyFatPct;
      const bm = base.normalized?.muscleMassKg;
      const fm = fin.normalized?.muscleMassKg;

      if (bw !== null && bw !== undefined && fw !== null && fw !== undefined) {
        const lost = bw - fw;
        if (lost > 0) totalWeightLostKg += lost;
        netCohortWeightDeltaKg += fw - bw;
      }
      if (bbf !== null && bbf !== undefined && fbf !== null && fbf !== undefined) {
        bfReductions.push(bbf - fbf);
      }
      if (bm !== null && bm !== undefined && fm !== null && fm !== undefined) {
        const gained = fm - bm;
        if (gained > 0) positiveMuscleGains.push(gained);
      }
    }

    const positiveBf = bfReductions.filter((v) => v > 0);
    const totalParticipants = this.data.participants.length;

    const topBodyFatReductionPct = Math.max(
      0,
      ...this.data.scores.map((s) => s.infographicPercents?.bodyFat ?? 0),
    );
    const topWeightLossPct = Math.max(
      0,
      ...this.data.scores.map((s) => s.infographicPercents?.weight ?? 0),
    );
    const topMuscleGainPct = Math.max(
      0,
      ...this.data.scores.map((s) => s.infographicPercents?.muscle ?? 0),
    );

    return {
      completedPairsCount,
      totalParticipants,
      completionRatePct:
        totalParticipants > 0 ? Math.round((completedPairsCount / totalParticipants) * 100) : 0,
      totalWeightLostKg: Math.round(totalWeightLostKg * 10) / 10,
      netCohortWeightDeltaKg: Math.round(netCohortWeightDeltaKg * 10) / 10,
      avgBodyFatReductionPts:
        bfReductions.length > 0
          ? Math.round((bfReductions.reduce((a, b) => a + b, 0) / bfReductions.length) * 10) / 10
          : 0,
      avgPositiveBodyFatReductionPts:
        positiveBf.length > 0
          ? Math.round((positiveBf.reduce((a, b) => a + b, 0) / positiveBf.length) * 10) / 10
          : 0,
      positiveBodyFatReducersCount: positiveBf.length,
      avgPositiveMuscleGainKg:
        positiveMuscleGains.length > 0
          ? Math.round(
              (positiveMuscleGains.reduce((a, b) => a + b, 0) / positiveMuscleGains.length) * 10,
            ) / 10
          : 0,
      positiveMuscleGainersCount: positiveMuscleGains.length,
      topBodyFatReductionPct: Math.round(topBodyFatReductionPct * 100) / 100,
      topWeightLossPct: Math.round(topWeightLossPct * 100) / 100,
      topMuscleGainPct: Math.round(topMuscleGainPct * 100) / 100,
    };
  }

  async getPublishedLeaderboardMeta(): Promise<PublishedLeaderboardPayload> {
    return {
      collectionPath: 'publishedChallengeResults/thunder-fall-2026',
      publishedAt: this.data.meta.exportedAt,
      challengeSlug: 'thunder-fall-2026',
      challengeName: this.data.challenge.name,
      hasHistoricalRankData: this.hasHistoricalRankData,
      scoringNote: this.data.scoring.note,
      approvedOnly: true,
      appAccumulatedCount: this.data.leaderboard.byAppPoints.length,
      infographicSingleCount: this.data.leaderboard.byInfographicMethod.length,
    };
  }

  async getOverviewStats(): Promise<OverviewStats> {
    const participants = this.data.participants;
    const submissions = this.data.submissions;
    const approvedSubmissions = submissions.filter((s) => s.reviewStatus === 'approved').length;
    const nonApprovedSubmissions = submissions.length - approvedSubmissions;
    const withApprovedBaseline = participants.filter((p) => p.hasApprovedBaseline).length;
    const withApprovedFinal = participants.filter((p) => p.hasApprovedFinal).length;
    const withBothBaselineAndFinal = participants.filter(
      (p) => p.hasApprovedBaseline && p.hasApprovedFinal,
    ).length;
    const pendingFinalCount = participants.filter((p) => !p.hasApprovedFinal).length;
    const prizeEligibleRegistered = participants.filter(
      (p) => p.eligibleForPrizes && !p.disqualified,
    ).length;
    const prizeQualifiedComplete = participants.filter(
      (p) => p.eligibleForPrizes && !p.disqualified && p.hasApprovedBaseline && p.hasApprovedFinal,
    ).length;
    const activeParticipants = participants.filter((p) => p.status === 'active').length;
    const disqualifiedParticipants = participants.filter((p) => p.disqualified).length;

    const typeCounts = new Map<string, number>();
    for (const s of submissions) {
      typeCounts.set(s.type, (typeCounts.get(s.type) ?? 0) + 1);
    }
    const submissionTypeBreakdown = ['baseline', 'weeklyCheckIn', 'finalSubmission']
      .filter((t) => (typeCounts.get(t) ?? 0) > 0)
      .map((type) => ({
        type,
        label: formatSubmissionType(type),
        count: typeCounts.get(type) ?? 0,
      }));

    const lb = this.buildLeaderboardRows();

    return {
      challenge: this.buildChallengeMeta(),
      totalParticipants: participants.length,
      activeParticipants,
      disqualifiedParticipants,
      totalSubmissions: submissions.length,
      approvedSubmissions,
      nonApprovedSubmissions,
      approvalRatePct:
        submissions.length > 0 ? Math.round((approvedSubmissions / submissions.length) * 1000) / 10 : 0,
      withApprovedBaseline,
      withApprovedFinal,
      withBothBaselineAndFinal,
      pendingFinalCount,
      prizeEligibleRegistered,
      prizeQualifiedComplete,
      weeklyCheckInsTotal: typeCounts.get('weeklyCheckIn') ?? 0,
      avgApprovedSubmissionsPerParticipant:
        participants.length > 0
          ? Math.round((approvedSubmissions / participants.length) * 10) / 10
          : 0,
      reviewStatusBreakdown: buildReviewStatusBreakdown(submissions),
      submissionTypeBreakdown,
      weeklyActivitySeries: buildWeeklyActivitySeries(submissions),
      topAppLeaders: lb.appAccumulated.slice(0, 3),
      topInfographicLeaders: lb.infographicSingle.slice(0, 3),
      scoringNote: this.data.scoring.note,
    };
  }

  async getLeaderboard(): Promise<LeaderboardData> {
    return this.buildLeaderboardRows();
  }

  async getParticipants(): Promise<ParticipantSummary[]> {
    return this.data.participants.map((p) => this.buildParticipantSummary(p));
  }

  async getParticipantByPublicId(publicId: string): Promise<ParticipantDetail | null> {
    const userId = this.userIdByPublicId.get(publicId);
    if (!userId) return null;
    return this.buildParticipantDetailByUserId(userId);
  }

  async getParticipantByAuthUid(authUid: string): Promise<ParticipantDetail | null> {
    if (!authUid) return null;
    if (isFirebaseConfigured()) {
      const liveRecord = await readAuthenticatedParticipantFromFirestore(authUid);
      if (liveRecord) return liveRecord;
    }
    return this.buildParticipantDetailByUserId(authUid);
  }

  private buildParticipantDetailByUserId(userId: string): ParticipantDetail | null {
    const participant = this.data.participants.find((p) => p.userId === userId);
    if (!participant) return null;

    const summary = this.buildParticipantSummary(participant);
    const rawSubs = this.submissionsByUserId.get(userId) ?? [];
    const score = this.scoreByUserId.get(userId);

    const sanitizedSubs = rawSubs.map((s, idx) => sanitizeSubmission(s, idx));
    const subByRawId = new Map<string, SanitizedSubmission>();
    rawSubs.forEach((s, idx) => subByRawId.set(s.id, sanitizedSubs[idx]));

    const baselineSubmission =
      (score?.baselineId ? subByRawId.get(score.baselineId) : null) ??
      sanitizedSubs.find((s) => s.type === 'baseline' && s.reviewStatus === 'approved') ??
      sanitizedSubs.find((s) => s.type === 'baseline') ??
      null;

    const finalSubmission =
      sanitizedSubs.find((s) => s.type === 'finalSubmission' && s.reviewStatus === 'approved') ??
      sanitizedSubs.find((s) => s.type === 'finalSubmission') ??
      null;

    const latestComparisonSubmission =
      finalSubmission ??
      (score?.finalId ? subByRawId.get(score.finalId) ?? null : null);

    const weeklyCheckIns = sanitizedSubs.filter((s) => s.type === 'weeklyCheckIn');

    const checkinAwards: SanitizedCheckinAward[] = (score?.checkinAwards ?? []).map((a, idx) => ({
      sequence: idx + 1,
      type: a.type,
      date: a.date,
      bodyFatImpPct: a.bodyFatImpPct,
      weightImpPct: a.weightImpPct,
      muscleImpPct: a.muscleImpPct,
      pointsEarned: a.pointsEarned,
    }));

    return {
      ...summary,
      baselineSubmission,
      finalSubmission,
      latestComparisonSubmission,
      weeklyCheckIns,
      allSubmissions: sanitizedSubs,
      checkinAwards,
      measurementDelta: computeMeasurementDelta(baselineSubmission, latestComparisonSubmission),
    };
  }

  async getScoringMethodology(): Promise<ScoringMethodologyData> {
    // Select real participants that have baseline + comparison data to illustrate both methods
    const examples: ScoringExampleRecord[] = [];

    for (const entry of this.data.leaderboard.byAppPoints) {
      const score = this.scoreByUserId.get(entry.userId);
      const idMap = this.identityByUserId.get(entry.userId);
      if (!score || !idMap || !score.baselineId || !score.finalId) continue;

      const userSubs = this.submissionsByUserId.get(entry.userId) ?? [];
      const baselineRaw = userSubs.find((s) => s.id === score.baselineId);
      const finalRaw = userSubs.find((s) => s.id === score.finalId);
      if (!baselineRaw || !finalRaw) continue;

      const participant = this.data.participants.find((p) => p.userId === entry.userId);

      examples.push({
        publicId: idMap.publicId,
        displayName: idMap.displayName,
        baseline: {
          date: baselineRaw.createdAt,
          weightKg: baselineRaw.normalized?.weightKg ?? null,
          bodyFatPct: baselineRaw.normalized?.bodyFatPct ?? null,
          muscleMassKg: baselineRaw.normalized?.muscleMassKg ?? null,
        },
        finalOrLatest: {
          date: finalRaw.createdAt,
          type: finalRaw.type,
          weightKg: finalRaw.normalized?.weightKg ?? null,
          bodyFatPct: finalRaw.normalized?.bodyFatPct ?? null,
          muscleMassKg: finalRaw.normalized?.muscleMassKg ?? null,
        },
        appPoints: score.appPoints,
        bonusPoints: participant?.bonusPoints ?? 0,
        appPointsWithBonus: score.appPointsWithBonus,
        displayPercents: score.displayPercents ?? null,
        checkinAwards: (score.checkinAwards ?? []).map((a, idx) => ({
          sequence: idx + 1,
          type: a.type,
          date: a.date,
          bodyFatImpPct: a.bodyFatImpPct,
          weightImpPct: a.weightImpPct,
          muscleImpPct: a.muscleImpPct,
          pointsEarned: a.pointsEarned,
        })),
        infographicScore: score.infographicScore,
        infographicPercents: score.infographicPercents ?? null,
        appRank: this.appRankByUserId.get(entry.userId) ?? null,
        infographicRank: this.infoRankByUserId.get(entry.userId) ?? null,
      });
    }

    return {
      config: this.data.scoring,
      examples,
    };
  }

  async getAnalyticsData(): Promise<AnalyticsData> {
    const participants = this.data.participants;
    const submissions = this.data.submissions;

    // Progress comparison ordered by App Points leaderboard (only participants with post-baseline comparison)
    const progressComparison = this.data.leaderboard.byAppPoints
      .map((entry) => {
        const p = participants.find((x) => x.userId === entry.userId)!;
        const idMap = this.identityByUserId.get(entry.userId)!;
        const score = this.scoreByUserId.get(entry.userId);
        if (!score?.displayPercents && !score?.infographicPercents) return null;

        return {
          publicId: idMap.publicId,
          displayName: idMap.displayName,
          appRank: entry.rank,
          appPoints: entry.points,
          infographicScore: score?.infographicScore ?? null,
          hasApprovedFinal: p.hasApprovedFinal,
          appBodyFatPct: score?.displayPercents?.bodyFat ?? 0,
          appWeightPct: score?.displayPercents?.weight ?? 0,
          appMusclePct: score?.displayPercents?.muscle ?? 0,
          infoBodyFatPct: score?.infographicPercents?.bodyFat ?? null,
          infoWeightPct: score?.infographicPercents?.weight ?? null,
          infoMusclePct: score?.infographicPercents?.muscle ?? null,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    // Baseline vs final/latest deltas for cohort charts
    const cohortMetricDeltas = this.data.leaderboard.byAppPoints
      .map((entry) => {
        const p = participants.find((x) => x.userId === entry.userId)!;
        const idMap = this.identityByUserId.get(entry.userId)!;
        const score = this.scoreByUserId.get(entry.userId);
        if (!score?.baselineId || !score?.finalId) return null;

        const userSubs = this.submissionsByUserId.get(entry.userId) ?? [];
        const base = userSubs.find((s) => s.id === score.baselineId);
        const fin = userSubs.find((s) => s.id === score.finalId);
        if (!base || !fin) return null;

        const bw = base.normalized?.weightKg ?? null;
        const fw = fin.normalized?.weightKg ?? null;
        const bbf = base.normalized?.bodyFatPct ?? null;
        const fbf = fin.normalized?.bodyFatPct ?? null;
        const bm = base.normalized?.muscleMassKg ?? null;
        const fm = fin.normalized?.muscleMassKg ?? null;

        return {
          publicId: idMap.publicId,
          displayName: idMap.displayName,
          baselineWeightKg: bw,
          finalWeightKg: fw,
          weightDeltaKg: bw !== null && fw !== null ? Math.round((fw - bw) * 100) / 100 : null,
          baselineBodyFatPct: bbf,
          finalBodyFatPct: fbf,
          bodyFatDeltaPts: bbf !== null && fbf !== null ? Math.round((fbf - bbf) * 100) / 100 : null,
          baselineMuscleKg: bm,
          finalMuscleKg: fm,
          muscleDeltaKg: bm !== null && fm !== null ? Math.round((fm - bm) * 100) / 100 : null,
          hasApprovedFinal: p.hasApprovedFinal,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    // Participant timelines: strictly verified, approved, non-excluded measurements
    // for non-parked participants with >= 2 verified points (ordered chronologically).
    const typeRank = (type: string) =>
      type === 'baseline' ? 0 : type === 'weeklyCheckIn' ? 1 : type === 'finalSubmission' ? 2 : 3;

    let insufficientHistoryCount = 0;
    let pendingClarificationCount = 0;

    const participantTimelines: ParticipantTrendSeries[] = participants
      .map((p) => {
        const isPendingClarification =
          Boolean(p.parked) ||
          String(p.verificationStatus ?? '').toUpperCase() === 'NEEDS_CLARIFICATION';
        if (isPendingClarification) {
          pendingClarificationCount += 1;
          return null;
        }

        const idMap = this.identityByUserId.get(p.userId)!;
        const verifiedSubs = (this.submissionsByUserId.get(p.userId) ?? [])
          .filter(
            (s) =>
              s.reviewStatus === 'approved' &&
              !s.excludedFromScoring &&
              (s.normalized?.weightKg !== null ||
                s.normalized?.bodyFatPct !== null ||
                s.normalized?.muscleMassKg !== null),
          )
          .sort(
            (a, b) =>
              a.createdAt.localeCompare(b.createdAt) || typeRank(a.type) - typeRank(b.type),
          );

        if (verifiedSubs.length < 2) {
          insufficientHistoryCount += 1;
          return null;
        }

        return {
          publicId: idMap.publicId,
          displayName: idMap.displayName,
          submissionCount: verifiedSubs.length,
          hasApprovedFinal: p.hasApprovedFinal,
          appRank: this.appRankByUserId.get(p.userId) ?? null,
          points: verifiedSubs.map((s) => ({
            date: s.createdAt,
            dateLabel: formatMonthDay(s.createdAt),
            type: s.type,
            weightKg: s.normalized?.weightKg ?? null,
            bodyFatPct: s.normalized?.bodyFatPct ?? null,
            muscleMassKg: s.normalized?.muscleMassKg ?? null,
          })),
        };
      })
      .filter((t): t is ParticipantTrendSeries => t !== null)
      .sort((a, b) => (a.appRank ?? 999) - (b.appRank ?? 999));

    // Distributions
    const typeCounts = new Map<string, number>();
    const sourceCounts = new Map<string, number>();
    const unitCounts = new Map<string, number>();

    let approvedCount = 0;
    let resubmittedCount = 0;
    let withAdminNotesCount = 0;
    let withScanPhotoCount = 0;

    for (const s of submissions) {
      typeCounts.set(s.type, (typeCounts.get(s.type) ?? 0) + 1);
      const cleanSource = normalizeSourceLabel(s.raw?.source);
      sourceCounts.set(cleanSource, (sourceCounts.get(cleanSource) ?? 0) + 1);
      const unit = (s.raw?.unit ?? 'unknown').toLowerCase();
      unitCounts.set(unit, (unitCounts.get(unit) ?? 0) + 1);

      if (s.reviewStatus === 'approved') approvedCount += 1;
      if ((s.resubmitCount ?? 0) > 0) resubmittedCount += 1;
      if (s.adminReviewNotes && s.adminReviewNotes.trim().length > 0) withAdminNotesCount += 1;
      if (Array.isArray(s.raw?.photos) && s.raw.photos.length > 0) withScanPhotoCount += 1;
    }

    return {
      progressComparison,
      cohortMetricDeltas,
      participantTimelines,
      trendCoverage: {
        eligibleCount: participantTimelines.length,
        insufficientHistoryCount,
        pendingClarificationCount,
      },
      submissionByType: Array.from(typeCounts.entries()).map(([type, count]) => ({
        type,
        label: formatSubmissionType(type),
        count,
      })),
      submissionBySource: Array.from(sourceCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([source, count]) => ({ source, count })),
      submissionByUnit: Array.from(unitCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([unit, count]) => ({ unit: unit.toUpperCase(), count })),
      submissionCadence: buildWeeklyActivitySeries(submissions),
      verificationStatus: buildReviewStatusBreakdown(submissions),
      verificationAudit: {
        totalSubmissions: submissions.length,
        approvedCount,
        nonApprovedCount: submissions.length - approvedCount,
        resubmittedCount,
        withAdminNotesCount,
        withScanPhotoCount,
        scanCoveragePct:
          submissions.length > 0 ? Math.round((withScanPhotoCount / submissions.length) * 1000) / 10 : 0,
      },
    };
  }

  async getAdminOverview(): Promise<AdminOverviewData> {
    const allParticipants = this.data.participants.map((p) => this.buildParticipantSummary(p));
    const submissions = this.data.submissions;

    const pendingFinalParticipants = allParticipants
      .filter((p) => !p.hasApprovedFinal)
      .sort((a, b) => b.approvedSubmissionCount - a.approvedSubmissionCount);

    const disqualifiedParticipants = allParticipants.filter((p) => p.disqualified);

    const sourceCounts = new Map<string, number>();
    const reviewAuditItems: AdminAuditNote[] = [];

    for (const s of submissions) {
      const cleanSource = normalizeSourceLabel(s.raw?.source);
      sourceCounts.set(cleanSource, (sourceCounts.get(cleanSource) ?? 0) + 1);

      const hasNote = Boolean(s.adminReviewNotes && s.adminReviewNotes.trim().length > 0);
      const hasResubmit = (s.resubmitCount ?? 0) > 0;
      const isNonApproved = s.reviewStatus !== 'approved';

      if (hasNote || hasResubmit || isNonApproved) {
        const idMap = this.identityByUserId.get(s.userId);
        reviewAuditItems.push({
          publicId: idMap?.publicId ?? 'EF-??',
          displayName: idMap?.displayName ?? 'Unknown',
          submissionType: s.type,
          reviewStatus: s.reviewStatus,
          date: s.createdAt,
          resubmitCount: s.resubmitCount ?? 0,
          adminReviewNotes: s.adminReviewNotes?.trim() || null,
        });
      }
    }

    reviewAuditItems.sort((a, b) => b.date.localeCompare(a.date));

    const approvedSubmissions = submissions.filter((s) => s.reviewStatus === 'approved').length;

    return {
      challenge: this.buildChallengeMeta(),
      kpis: {
        totalParticipants: allParticipants.length,
        pendingFinalCount: pendingFinalParticipants.length,
        bothApprovedCount: allParticipants.filter((p) => p.hasApprovedBaseline && p.hasApprovedFinal)
          .length,
        missingBaselineCount: allParticipants.filter((p) => !p.hasApprovedBaseline).length,
        disqualifiedCount: disqualifiedParticipants.length,
        prizeEligibleFlagCount: allParticipants.filter((p) => p.eligibleForPrizes).length,
        prizeIneligibleFlagCount: allParticipants.filter((p) => !p.eligibleForPrizes).length,
        prizeQualifiedCompleteCount: allParticipants.filter((p) => p.prizeQualifiedComplete).length,
        totalSubmissions: submissions.length,
        approvedSubmissions,
        nonApprovedSubmissions: submissions.length - approvedSubmissions,
        resubmittedSubmissions: submissions.filter((s) => (s.resubmitCount ?? 0) > 0).length,
        submissionsWithAdminNotes: submissions.filter(
          (s) => s.adminReviewNotes && s.adminReviewNotes.trim().length > 0,
        ).length,
      },
      pendingFinalParticipants,
      disqualifiedParticipants,
      allParticipants,
      reviewStatusBreakdown: buildReviewStatusBreakdown(submissions),
      sourceBreakdown: Array.from(sourceCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([source, count]) => ({ source, count })),
      reviewAuditItems,
    };
  }
}
