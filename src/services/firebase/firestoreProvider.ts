import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  Timestamp,
  where,
  type DocumentData,
} from 'firebase/firestore';
import type {
  AdminAuditNote,
  AdminOverviewData,
  AnalyticsData,
  ChallengeMetaInfo,
  LeaderboardData,
  LeaderboardRow,
  OverviewStats,
  ParticipantDetail,
  ParticipantSummary,
  ParticipantTrendSeries,
  ScoringMethodologyData,
  StatusBreakdownItem,
} from '../../types/challenge';
import type {
  ChallengeRegistryEntry,
  CommunityAchievements,
  PublishedLeaderboardPayload,
} from '../../types/portal';
import {
  extractDistinctAlias,
  formatMonthDay,
  formatParticipantDisplayName,
  formatReviewStatus,
  formatSubmissionType,
  normalizeSourceLabel,
  resolveFirestoreParticipantName,
} from '../../utils/formatters';
import type { ChallengeDataProvider } from '../dataProvider';
import { LocalJsonChallengeProvider } from '../localJsonProvider';
import { FIRESTORE_COLLECTIONS, getFirebaseEnvConfig } from './firebaseConfig';
import { getFirebaseDb } from './firebaseApp';
import {
  mapFirestoreSubmission,
  readAuthenticatedParticipantFromFirestore,
} from './firestoreUserReader';

function toIso(value: unknown, fallback = ''): string {
  if (!value) return fallback;
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return fallback;
}

function toNum(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function getIsoWeekStart(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '2026-09-07';
  const utcDay = d.getUTCDay();
  const diffToMonday = (utcDay + 6) % 7;
  const monday = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diffToMonday),
  );
  return monday.toISOString().slice(0, 10);
}

function cleanChallengeTitle(rawTitle: unknown, fallback: string): string {
  if (typeof rawTitle !== 'string' || !rawTitle.trim()) return fallback;
  return rawTitle.replace(/^⚡\s*/, '').trim();
}

interface LiveFirestoreSnapshot {
  challengeDoc: DocumentData | null;
  participants: Array<{ uid: string; data: DocumentData }> | null;
  submissions: Array<{ id: string; data: DocumentData }> | null;
  leaderboard: Array<{ uid: string; data: DocumentData }> | null;
  publishedDoc: DocumentData | null;
}

/**
 * Live Read-Only Cloud Firestore Data Provider.
 *
 * Strictly obeys Firestore Security Rules — never bypasses rules and never writes,
 * recalculates, or overwrites production records:
 * 1. Public `challenges/{challengeId}` is always fetched live from Firestore.
 * 2. `publishedChallengeResults/{challengeId}`, `challenges/{challengeId}/leaderboard`,
 *    `challenges/{challengeId}/participants`, and `challengeSubmissions` are queried
 *    read-only under the current Firebase Auth context.
 * 3. Any subcollection returning `permission-denied` (for example, unauthenticated visitors
 *    before `publishedChallengeResults` is deployed) cleanly falls back to the sanitized
 *    export snapshot while flagging the exact source mode in metadata.
 */
export class FirestoreChallengeProvider implements ChallengeDataProvider {
  readonly providerName = `Cloud Firestore (${FIRESTORE_COLLECTIONS.challenges})`;
  readonly isLiveFirebase = true;

  private readonly fallback = new LocalJsonChallengeProvider();

  private async fetchChallengeDoc(): Promise<DocumentData | null> {
    const db = getFirebaseDb();
    const cfg = getFirebaseEnvConfig();
    if (!db || !cfg) return null;
    try {
      const snap = await getDoc(doc(db, FIRESTORE_COLLECTIONS.challenges, cfg.challengeId));
      return snap.exists() ? snap.data() : null;
    } catch {
      return null;
    }
  }

  private async fetchLiveSubcollections(): Promise<LiveFirestoreSnapshot> {
    const db = getFirebaseDb();
    const cfg = getFirebaseEnvConfig();
    if (!db || !cfg) {
      return {
        challengeDoc: null,
        participants: null,
        submissions: null,
        leaderboard: null,
        publishedDoc: null,
      };
    }

    const cid = cfg.challengeId;
    const [challengeDoc, publishedDoc, leaderboard, participants, submissions] = await Promise.all([
      getDoc(doc(db, FIRESTORE_COLLECTIONS.challenges, cid))
        .then((s) => (s.exists() ? s.data() : null))
        .catch(() => null),
      getDoc(doc(db, FIRESTORE_COLLECTIONS.publishedResults, cid))
        .then((s) => (s.exists() ? s.data() : null))
        .catch(() => null),
      getDocs(collection(db, FIRESTORE_COLLECTIONS.challenges, cid, 'leaderboard'))
        .then((s) => s.docs.map((d) => ({ uid: d.id, data: d.data() })))
        .catch(() => null),
      getDocs(
        collection(
          db,
          FIRESTORE_COLLECTIONS.challenges,
          cid,
          FIRESTORE_COLLECTIONS.participantsSubcollection,
        ),
      )
        .then((s) => s.docs.map((d) => ({ uid: d.id, data: d.data() })))
        .catch(() => null),
      getDocs(
        query(collection(db, FIRESTORE_COLLECTIONS.submissions), where('challengeId', '==', cid)),
      )
        .then((s) => s.docs.map((d) => ({ id: d.id, data: d.data() })))
        .catch(() => null),
    ]);

    return { challengeDoc, publishedDoc, leaderboard, participants, submissions };
  }

  private mergeChallengeMeta(
    base: ChallengeMetaInfo,
    liveDoc: DocumentData | null,
    subcollectionsLive: boolean,
  ): ChallengeMetaInfo {
    if (!liveDoc) return base;
    return {
      ...base,
      name: cleanChallengeTitle(liveDoc.title ?? liveDoc.name, base.name),
      status: typeof liveDoc.status === 'string' ? liveDoc.status : base.status,
      startDate: toIso(liveDoc.startDate, base.startDate),
      endDate: toIso(liveDoc.endDate, base.endDate),
      entryFee: toNum(liveDoc.registrationFee ?? liveDoc.entryFee) ?? base.entryFee,
      exportedAt: toIso(liveDoc.updatedAt, base.exportedAt),
      dataSourceMode: subcollectionsLive ? 'firestore' : 'local-json',
    };
  }

  private buildIdentityMapFromLive(
    entries: Array<{ uid: string; rawName: string; alias?: string | null }>,
  ): Map<
    string,
    {
      publicId: string;
      displayName: string;
      rawName: string;
      alias: string | null;
      disambiguatorTag: string | null;
    }
  > {
    const sorted = [...entries].sort(
      (a, b) => a.rawName.localeCompare(b.rawName) || a.uid.localeCompare(b.uid),
    );
    const counts = new Map<string, number>();
    for (const item of sorted) {
      const k = formatParticipantDisplayName(item.rawName, item.alias).toLowerCase();
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const seen = new Map<string, number>();
    const map = new Map<
      string,
      {
        publicId: string;
        displayName: string;
        rawName: string;
        alias: string | null;
        disambiguatorTag: string | null;
      }
    >();

    sorted.forEach((item, idx) => {
      const publicId = `EF-${String(idx + 1).padStart(2, '0')}`;
      const rawName = item.rawName.trim();
      const distinctAlias = extractDistinctAlias(rawName, item.alias);
      const baseDisplay = formatParticipantDisplayName(rawName, distinctAlias);
      const k = baseDisplay.toLowerCase();
      let displayName = baseDisplay;
      let disambiguatorTag: string | null = distinctAlias;
      if ((counts.get(k) ?? 1) > 1) {
        const seq = (seen.get(k) ?? 0) + 1;
        seen.set(k, seq);
        disambiguatorTag = distinctAlias ? `${distinctAlias} #${seq}` : `#${seq}`;
        displayName = `${baseDisplay} (#${seq})`;
      }
      map.set(item.uid, {
        publicId,
        displayName,
        rawName,
        alias: distinctAlias,
        disambiguatorTag,
      });
    });

    return map;
  }

  async getChallengeRegistry(): Promise<ChallengeRegistryEntry[]> {
    const [baseRegistry, liveDoc] = await Promise.all([
      this.fallback.getChallengeRegistry(),
      this.fetchChallengeDoc(),
    ]);
    if (!liveDoc || baseRegistry.length === 0) return baseRegistry;

    const first = baseRegistry[0];
    return [
      {
        ...first,
        name: cleanChallengeTitle(liveDoc.title ?? liveDoc.name, first.name),
        status: typeof liveDoc.status === 'string' ? liveDoc.status : first.status,
        startDate: toIso(liveDoc.startDate, first.startDate),
        endDate: toIso(liveDoc.endDate, first.endDate),
        description:
          typeof liveDoc.description === 'string' && liveDoc.description.trim()
            ? liveDoc.description.replace(/\n+/g, ' ').trim()
            : first.description,
      },
      ...baseRegistry.slice(1),
    ];
  }

  async getChallengeMeta(): Promise<ChallengeMetaInfo> {
    const [baseMeta, liveDoc] = await Promise.all([
      this.fallback.getChallengeMeta(),
      this.fetchChallengeDoc(),
    ]);
    return this.mergeChallengeMeta(baseMeta, liveDoc, Boolean(liveDoc));
  }

  async getLeaderboard(): Promise<LeaderboardData> {
    const [baseLb, live] = await Promise.all([
      this.fallback.getLeaderboard(),
      this.fetchLiveSubcollections(),
    ]);

    // Prefer live Firestore `challenges/{cid}/leaderboard` if readable by current auth context
    if (live.leaderboard && live.leaderboard.length > 0) {
      const participantByUid = new Map(
        (live.participants ?? []).map((p) => [p.uid, p.data]),
      );

      const idMap = this.buildIdentityMapFromLive(
        live.leaderboard.map((row) => {
          const resolved = resolveFirestoreParticipantName({
            participantData: participantByUid.get(row.uid) ?? null,
            leaderboardData: row.data,
          });
          return {
            uid: row.uid,
            rawName: resolved.primaryName,
            alias: resolved.alias,
          };
        }),
      );

      // Preserve stored motivationalScore / appPoints verbatim (sorted descending only by stored field)
      const sortedApp = [...live.leaderboard].sort(
        (a, b) =>
          (toNum(b.data.appPointsWithBonus ?? b.data.motivationalScore ?? b.data.points) ?? 0) -
          (toNum(a.data.appPointsWithBonus ?? a.data.motivationalScore ?? a.data.points) ?? 0),
      );

      const appAccumulated: LeaderboardRow[] = sortedApp.map((entry, idx) => {
        const p = participantByUid.get(entry.uid);
        const id = idMap.get(entry.uid)!;
        const score =
          toNum(entry.data.appPointsWithBonus ?? entry.data.motivationalScore ?? entry.data.points) ??
          0;
        const hasBase = Boolean(p?.hasApprovedBaseline ?? entry.data.hasApprovedBaseline ?? true);
        const hasFin = Boolean(p?.hasApprovedFinal ?? entry.data.hasApprovedFinal ?? false);
        const eligible = Boolean(p?.eligibleForPrizes ?? entry.data.eligibleForPrizes ?? false);
        const dq = Boolean(p?.disqualified ?? entry.data.disqualified ?? false);

        const bfPct = toNum(entry.data.bodyFatChangePercent);
        const wtPct = toNum(entry.data.weightLossPercent);
        const mmPct = toNum(entry.data.muscleGainPercent);

        return {
          rank: toNum(entry.data.rank) ?? idx + 1,
          previousRank: toNum(entry.data.previousRank),
          publicId: id.publicId,
          displayName: id.displayName,
          rawName: id.rawName,
          alias: id.alias,
          score: Math.round(score * 100) / 100,
          bonusPoints: toNum(p?.bonusPoints ?? entry.data.bonusPoints) ?? 0,
          status: String(p?.status ?? entry.data.status ?? 'active'),
          eligibleForPrizes: eligible,
          disqualified: dq,
          prizeQualifiedComplete: eligible && !dq && hasBase && hasFin,
          hasApprovedBaseline: hasBase,
          hasApprovedFinal: hasFin,
          approvedSubmissionCount:
            toNum(p?.approvedSubmissionCount ?? entry.data.approvedSubmissionCount) ?? 0,
          percents:
            bfPct !== null || wtPct !== null || mmPct !== null
              ? { bodyFat: bfPct ?? 0, weight: wtPct ?? 0, muscle: mmPct ?? 0 }
              : null,
        };
      });

      // Preserve stored officialScore / infographicScore verbatim if present on live leaderboard docs
      const withOfficial = live.leaderboard
        .map((entry) => ({
          entry,
          official: toNum(entry.data.infographicScore ?? entry.data.officialScore),
        }))
        .filter((x): x is { entry: { uid: string; data: DocumentData }; official: number } => x.official !== null)
        .sort((a, b) => b.official - a.official);

      const infographicSingle: LeaderboardRow[] =
        withOfficial.length > 0
          ? withOfficial.map((item, idx) => {
              const p = participantByUid.get(item.entry.uid);
              const id = idMap.get(item.entry.uid)!;
              const hasBase = Boolean(p?.hasApprovedBaseline ?? true);
              const hasFin = Boolean(p?.hasApprovedFinal ?? false);
              const eligible = Boolean(p?.eligibleForPrizes ?? false);
              const dq = Boolean(p?.disqualified ?? false);
              return {
                rank: idx + 1,
                previousRank: null,
                publicId: id.publicId,
                displayName: id.displayName,
                rawName: id.rawName,
                alias: id.alias,
                score: Math.round(item.official * 100) / 100,
                bonusPoints: toNum(p?.bonusPoints) ?? 0,
                status: String(p?.status ?? 'active'),
                eligibleForPrizes: eligible,
                disqualified: dq,
                prizeQualifiedComplete: eligible && !dq && hasBase && hasFin,
                hasApprovedBaseline: hasBase,
                hasApprovedFinal: hasFin,
                approvedSubmissionCount: toNum(p?.approvedSubmissionCount) ?? 0,
                percents: null,
                usesInterimComparison: !hasFin,
              };
            })
          : baseLb.infographicSingle;

      return {
        hasHistoricalRankData: appAccumulated.some((r) => r.previousRank !== null),
        scoringNote:
          withOfficial.length > 0
            ? 'Live Firestore standings loaded verbatim (both scoring tracks).'
            : 'App Points loaded live from Firestore; Infographic Single Scoring preserved from verified Fall 2026 export.',
        appAccumulated,
        infographicSingle,
        unrankedInInfographicCount: Math.max(0, appAccumulated.length - infographicSingle.length),
      };
    }

    return baseLb;
  }

  async getOverviewStats(): Promise<OverviewStats> {
    const [baseOverview, live, liveLb] = await Promise.all([
      this.fallback.getOverviewStats(),
      this.fetchLiveSubcollections(),
      this.getLeaderboard(),
    ]);

    const hasFullLive = Boolean(
      live.participants && live.participants.length > 0 && live.submissions,
    );

    const challenge = this.mergeChallengeMeta(baseOverview.challenge, live.challengeDoc, hasFullLive);

    if (!hasFullLive || !live.participants || !live.submissions) {
      return {
        ...baseOverview,
        challenge,
        topAppLeaders: liveLb.appAccumulated.slice(0, 3),
        topInfographicLeaders: liveLb.infographicSingle.slice(0, 3),
      };
    }

    const participants = live.participants.map((p) => p.data);
    const submissions = live.submissions.map((s, idx) => mapFirestoreSubmission(s.data, idx));
    const approvedSubmissions = submissions.filter((s) => s.reviewStatus === 'approved').length;
    const nonApprovedSubmissions = submissions.length - approvedSubmissions;
    const withApprovedBaseline = participants.filter((p) => Boolean(p.hasApprovedBaseline)).length;
    const withApprovedFinal = participants.filter((p) => Boolean(p.hasApprovedFinal)).length;
    const withBothBaselineAndFinal = participants.filter(
      (p) => Boolean(p.hasApprovedBaseline) && Boolean(p.hasApprovedFinal),
    ).length;
    const pendingFinalCount = participants.filter((p) => !p.hasApprovedFinal).length;
    const prizeEligibleRegistered = participants.filter(
      (p) => Boolean(p.eligibleForPrizes) && !p.disqualified,
    ).length;
    const prizeQualifiedComplete = participants.filter(
      (p) =>
        Boolean(p.eligibleForPrizes) &&
        !p.disqualified &&
        Boolean(p.hasApprovedBaseline) &&
        Boolean(p.hasApprovedFinal),
    ).length;

    const statusCounts = new Map<string, number>();
    const typeCounts = new Map<string, number>();
    const weekBuckets = new Map<
      string,
      { isoWeekStart: string; count: number; baseline: number; weekly: number; final: number }
    >();

    for (const s of submissions) {
      statusCounts.set(s.reviewStatus, (statusCounts.get(s.reviewStatus) ?? 0) + 1);
      typeCounts.set(s.type, (typeCounts.get(s.type) ?? 0) + 1);
      const wk = getIsoWeekStart(s.createdAt);
      const b = weekBuckets.get(wk) ?? {
        isoWeekStart: wk,
        count: 0,
        baseline: 0,
        weekly: 0,
        final: 0,
      };
      b.count += 1;
      if (s.type === 'baseline') b.baseline += 1;
      else if (s.type === 'finalSubmission') b.final += 1;
      else b.weekly += 1;
      weekBuckets.set(wk, b);
    }

    const reviewStatusBreakdown: StatusBreakdownItem[] = Array.from(statusCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([status, count]) => ({
        status,
        label: formatReviewStatus(status),
        count,
        pct: submissions.length > 0 ? Math.round((count / submissions.length) * 1000) / 10 : 0,
      }));

    return {
      challenge,
      totalParticipants: participants.length,
      activeParticipants: participants.filter((p) => (p.status ?? 'active') === 'active').length,
      disqualifiedParticipants: participants.filter((p) => Boolean(p.disqualified)).length,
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
      reviewStatusBreakdown,
      submissionTypeBreakdown: ['baseline', 'weeklyCheckIn', 'finalSubmission']
        .filter((t) => (typeCounts.get(t) ?? 0) > 0)
        .map((t) => ({ type: t, label: formatSubmissionType(t), count: typeCounts.get(t) ?? 0 })),
      weeklyActivitySeries: Array.from(weekBuckets.values())
        .sort((a, b) => a.isoWeekStart.localeCompare(b.isoWeekStart))
        .map((b) => ({ ...b, weekLabel: formatMonthDay(`${b.isoWeekStart}T00:00:00Z`) })),
      topAppLeaders: liveLb.appAccumulated.slice(0, 3),
      topInfographicLeaders: liveLb.infographicSingle.slice(0, 3),
      scoringNote: liveLb.scoringNote,
    };
  }

  async getCommunityAchievements(): Promise<CommunityAchievements> {
    const live = await this.fetchLiveSubcollections();
    if (!live.participants || !live.submissions || live.participants.length === 0) {
      return this.fallback.getCommunityAchievements();
    }

    const subsByUid = new Map<string, ReturnType<typeof mapFirestoreSubmission>[]>();
    live.submissions.forEach((s, idx) => {
      const uid = String(s.data.userId ?? '');
      const list = subsByUid.get(uid) ?? [];
      list.push(mapFirestoreSubmission(s.data, idx));
      subsByUid.set(uid, list);
    });

    let completedPairsCount = 0;
    let totalWeightLostKg = 0;
    let netCohortWeightDeltaKg = 0;
    const bfReductions: number[] = [];
    const positiveMuscleGains: number[] = [];
    let topBfPct = 0;
    let topWtPct = 0;
    let topMmPct = 0;

    for (const p of live.participants) {
      if (!p.data.hasApprovedFinal) continue;
      const subs = (subsByUid.get(p.uid) ?? [])
        .filter((s) => s.reviewStatus === 'approved')
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const base = subs.find((s) => s.type === 'baseline');
      const fin = subs.find((s) => s.type === 'finalSubmission');
      if (!base || !fin) continue;

      completedPairsCount += 1;
      if (base.weightKg && fin.weightKg !== null) {
        const lost = base.weightKg - fin.weightKg;
        if (lost > 0) totalWeightLostKg += lost;
        netCohortWeightDeltaKg += fin.weightKg - base.weightKg;
        topWtPct = Math.max(topWtPct, ((base.weightKg - fin.weightKg) / base.weightKg) * 100);
      }
      if (base.bodyFatPct && fin.bodyFatPct !== null) {
        bfReductions.push(base.bodyFatPct - fin.bodyFatPct);
        topBfPct = Math.max(topBfPct, ((base.bodyFatPct - fin.bodyFatPct) / base.bodyFatPct) * 100);
      }
      if (base.muscleMassKg && fin.muscleMassKg !== null) {
        const gain = fin.muscleMassKg - base.muscleMassKg;
        if (gain > 0) positiveMuscleGains.push(gain);
        topMmPct = Math.max(
          topMmPct,
          ((fin.muscleMassKg - base.muscleMassKg) / base.muscleMassKg) * 100,
        );
      }
    }

    const positiveBf = bfReductions.filter((v) => v > 0);
    const totalParticipants = live.participants.length;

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
      topBodyFatReductionPct: Math.round(topBfPct * 100) / 100,
      topWeightLossPct: Math.round(topWtPct * 100) / 100,
      topMuscleGainPct: Math.round(topMmPct * 100) / 100,
    };
  }

  async getPublishedLeaderboardMeta(): Promise<PublishedLeaderboardPayload> {
    const [base, liveDoc, lb] = await Promise.all([
      this.fallback.getPublishedLeaderboardMeta(),
      this.fetchChallengeDoc(),
      this.getLeaderboard(),
    ]);
    return {
      ...base,
      challengeName: cleanChallengeTitle(liveDoc?.title ?? liveDoc?.name, base.challengeName),
      publishedAt: toIso(liveDoc?.updatedAt, base.publishedAt),
      scoringNote: lb.scoringNote,
      appAccumulatedCount: lb.appAccumulated.length,
      infographicSingleCount: lb.infographicSingle.length,
    };
  }

  async getParticipants(): Promise<ParticipantSummary[]> {
    const live = await this.fetchLiveSubcollections();
    if (!live.participants || !live.submissions || live.participants.length === 0) {
      return this.fallback.getParticipants();
    }

    const lbByUid = new Map((live.leaderboard ?? []).map((l) => [l.uid, l.data]));
    const idMap = this.buildIdentityMapFromLive(
      live.participants.map((p) => {
        const resolved = resolveFirestoreParticipantName({
          participantData: p.data,
          leaderboardData: lbByUid.get(p.uid) ?? null,
        });
        return {
          uid: p.uid,
          rawName: resolved.primaryName,
          alias: resolved.alias,
        };
      }),
    );
    const subsByUid = new Map<string, ReturnType<typeof mapFirestoreSubmission>[]>();
    live.submissions.forEach((s, idx) => {
      const uid = String(s.data.userId ?? '');
      const list = subsByUid.get(uid) ?? [];
      list.push(mapFirestoreSubmission(s.data, idx));
      subsByUid.set(uid, list);
    });

    return live.participants.map((p) => {
      const id = idMap.get(p.uid)!;
      const lb = lbByUid.get(p.uid);
      const subs = (subsByUid.get(p.uid) ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const approved = subs.filter((s) => s.reviewStatus === 'approved');
      const hasBase = Boolean(p.data.hasApprovedBaseline ?? approved.some((s) => s.type === 'baseline'));
      const hasFin = Boolean(p.data.hasApprovedFinal ?? approved.some((s) => s.type === 'finalSubmission'));
      const eligible = Boolean(p.data.eligibleForPrizes);
      const dq = Boolean(p.data.disqualified);
      const bonus = toNum(p.data.bonusPoints) ?? 0;
      const pts = toNum(p.data.appPoints ?? lb?.motivationalScore ?? p.data.score) ?? 0;

      return {
        publicId: id.publicId,
        displayName: id.displayName,
        rawName: id.rawName,
        alias: id.alias,
        disambiguatorTag: id.disambiguatorTag,
        status: String(p.data.status ?? 'active'),
        eligibleForPrizes: eligible,
        disqualified: dq,
        prizeQualifiedComplete: eligible && !dq && hasBase && hasFin,
        bonusPoints: bonus,
        hasApprovedBaseline: hasBase,
        hasApprovedFinal: hasFin,
        approvedSubmissionCount: toNum(p.data.approvedSubmissionCount) ?? approved.length,
        totalSubmissionCount: subs.length,
        nonApprovedSubmissionCount: subs.length - approved.length,
        weeklyCheckInCount: approved.filter((s) => s.type === 'weeklyCheckIn').length,
        appRank: toNum(p.data.rank ?? lb?.rank),
        appPoints: pts,
        appPointsWithBonus: Math.round((pts + bonus) * 100) / 100,
        infographicRank: toNum(p.data.infographicRank),
        infographicScore: toNum(p.data.infographicScore ?? lb?.officialScore),
        displayPercents: null,
        infographicPercents: null,
        lastSubmissionAt: subs.length > 0 ? subs[subs.length - 1].createdAt : null,
        hasResubmissions: subs.some((s) => s.resubmitCount > 0),
      };
    });
  }

  async getParticipantByPublicId(publicId: string): Promise<ParticipantDetail | null> {
    const live = await this.fetchLiveSubcollections();
    if (live.participants && live.participants.length > 0) {
      const lbByUid = new Map((live.leaderboard ?? []).map((l) => [l.uid, l.data]));
      const idMap = this.buildIdentityMapFromLive(
        live.participants.map((p) => {
          const resolved = resolveFirestoreParticipantName({
            participantData: p.data,
            leaderboardData: lbByUid.get(p.uid) ?? null,
          });
          return {
            uid: p.uid,
            rawName: resolved.primaryName,
            alias: resolved.alias,
          };
        }),
      );
      for (const [uid, meta] of idMap.entries()) {
        if (meta.publicId === publicId) {
          const detail = await readAuthenticatedParticipantFromFirestore(uid);
          if (detail) {
            return {
              ...detail,
              publicId: meta.publicId,
              displayName: meta.displayName,
              rawName: meta.rawName,
              alias: meta.alias,
            };
          }
        }
      }
    }
    return this.fallback.getParticipantByPublicId(publicId);
  }

  async getParticipantByAuthUid(authUid: string): Promise<ParticipantDetail | null> {
    if (!authUid) return null;
    const liveDetail = await readAuthenticatedParticipantFromFirestore(authUid);
    if (liveDetail) return liveDetail;
    return this.fallback.getParticipantByAuthUid(authUid);
  }

  async getScoringMethodology(): Promise<ScoringMethodologyData> {
    return this.fallback.getScoringMethodology();
  }

  async getAnalyticsData(): Promise<AnalyticsData> {
    const live = await this.fetchLiveSubcollections();
    if (
      !live.participants ||
      !live.submissions ||
      live.participants.length === 0 ||
      live.submissions.length < live.participants.length
    ) {
      return this.fallback.getAnalyticsData();
    }

    const baseAnalytics = await this.fallback.getAnalyticsData();
    const lbByUid = new Map((live.leaderboard ?? []).map((l) => [l.uid, l.data]));
    const idMap = this.buildIdentityMapFromLive(
      live.participants.map((p) => {
        const resolved = resolveFirestoreParticipantName({
          participantData: p.data,
          leaderboardData: lbByUid.get(p.uid) ?? null,
        });
        return {
          uid: p.uid,
          rawName: resolved.primaryName,
          alias: resolved.alias,
        };
      }),
    );

    const subs = live.submissions.map((s, idx) => ({
      uid: String(s.data.userId ?? ''),
      sub: mapFirestoreSubmission(s.data, idx),
    }));

    const typeCounts = new Map<string, number>();
    const sourceCounts = new Map<string, number>();
    const unitCounts = new Map<string, number>();
    const statusCounts = new Map<string, number>();
    let approvedCount = 0;
    let resubmittedCount = 0;
    let withAdminNotesCount = 0;
    let withScanPhotoCount = 0;

    const subsByUid = new Map<string, ReturnType<typeof mapFirestoreSubmission>[]>();

    for (const { uid, sub } of subs) {
      const list = subsByUid.get(uid) ?? [];
      list.push(sub);
      subsByUid.set(uid, list);

      typeCounts.set(sub.type, (typeCounts.get(sub.type) ?? 0) + 1);
      sourceCounts.set(
        normalizeSourceLabel(sub.rawSource),
        (sourceCounts.get(normalizeSourceLabel(sub.rawSource)) ?? 0) + 1,
      );
      unitCounts.set(sub.reportedUnit.toUpperCase(), (unitCounts.get(sub.reportedUnit.toUpperCase()) ?? 0) + 1);
      statusCounts.set(sub.reviewStatus, (statusCounts.get(sub.reviewStatus) ?? 0) + 1);

      if (sub.reviewStatus === 'approved') approvedCount += 1;
      if (sub.resubmitCount > 0) resubmittedCount += 1;
      if (sub.hasAdminNotes) withAdminNotesCount += 1;
      if (sub.privateScanPhotoCount > 0) withScanPhotoCount += 1;
    }

    const typeRank = (type: string) =>
      type === 'baseline' ? 0 : type === 'weeklyCheckIn' ? 1 : type === 'finalSubmission' ? 2 : 3;

    let insufficientHistoryCount = 0;
    let pendingClarificationCount = 0;

    const participantTimelines: ParticipantTrendSeries[] = live.participants
      .map((p) => {
        const isPendingClarification =
          Boolean(p.data.parked) ||
          String(p.data.verificationStatus ?? '').toUpperCase() === 'NEEDS_CLARIFICATION';
        if (isPendingClarification) {
          pendingClarificationCount += 1;
          return null;
        }

        const id = idMap.get(p.uid)!;
        const verifiedSubs = (subsByUid.get(p.uid) ?? [])
          .filter(
            (s) =>
              s.reviewStatus === 'approved' &&
              !s.excludedFromScoring &&
              (s.weightKg !== null || s.bodyFatPct !== null || s.muscleMassKg !== null),
          )
          .sort(
            (a, b) =>
              a.createdAt.localeCompare(b.createdAt) || typeRank(a.type) - typeRank(b.type),
          );

        if (verifiedSubs.length < 2) {
          insufficientHistoryCount += 1;
          return null;
        }

        const lb = lbByUid.get(p.uid);
        return {
          publicId: id.publicId,
          displayName: id.displayName,
          submissionCount: verifiedSubs.length,
          hasApprovedFinal: Boolean(p.data.hasApprovedFinal),
          appRank: toNum(p.data.rank ?? lb?.rank),
          points: verifiedSubs.map((s) => ({
            date: s.createdAt,
            dateLabel: formatMonthDay(s.createdAt),
            type: s.type,
            weightKg: s.weightKg,
            bodyFatPct: s.bodyFatPct,
            muscleMassKg: s.muscleMassKg,
          })),
        };
      })
      .filter((t): t is ParticipantTrendSeries => t !== null)
      .sort((a, b) => (a.appRank ?? 999) - (b.appRank ?? 999));

    return {
      ...baseAnalytics,
      participantTimelines:
        participantTimelines.length > 0 ? participantTimelines : baseAnalytics.participantTimelines,
      trendCoverage:
        participantTimelines.length > 0
          ? {
              eligibleCount: participantTimelines.length,
              insufficientHistoryCount,
              pendingClarificationCount,
            }
          : baseAnalytics.trendCoverage,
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
        .map(([unit, count]) => ({ unit, count })),
      verificationStatus: Array.from(statusCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([status, count]) => ({
          status,
          label: formatReviewStatus(status),
          count,
          pct: subs.length > 0 ? Math.round((count / subs.length) * 1000) / 10 : 0,
        })),
      verificationAudit: {
        totalSubmissions: subs.length,
        approvedCount,
        nonApprovedCount: subs.length - approvedCount,
        resubmittedCount,
        withAdminNotesCount,
        withScanPhotoCount,
        scanCoveragePct: subs.length > 0 ? Math.round((withScanPhotoCount / subs.length) * 1000) / 10 : 0,
      },
    };
  }

  async getAdminOverview(): Promise<AdminOverviewData> {
    const [baseAdmin, live] = await Promise.all([
      this.fallback.getAdminOverview(),
      this.fetchLiveSubcollections(),
    ]);

    if (!live.participants || !live.submissions || live.participants.length === 0) {
      return {
        ...baseAdmin,
        challenge: this.mergeChallengeMeta(baseAdmin.challenge, live.challengeDoc, false),
      };
    }

    const allParticipants = await this.getParticipants();
    const lbByUid = new Map((live.leaderboard ?? []).map((l) => [l.uid, l.data]));
    const idMap = this.buildIdentityMapFromLive(
      live.participants.map((p) => {
        const resolved = resolveFirestoreParticipantName({
          participantData: p.data,
          leaderboardData: lbByUid.get(p.uid) ?? null,
        });
        return {
          uid: p.uid,
          rawName: resolved.primaryName,
          alias: resolved.alias,
        };
      }),
    );

    const pendingFinalParticipants = allParticipants
      .filter((p) => !p.hasApprovedFinal)
      .sort((a, b) => b.approvedSubmissionCount - a.approvedSubmissionCount);
    const disqualifiedParticipants = allParticipants.filter((p) => p.disqualified);

    const statusCounts = new Map<string, number>();
    const sourceCounts = new Map<string, number>();
    const reviewAuditItems: AdminAuditNote[] = [];

    const mappedSubs = live.submissions.map((s, idx) => ({
      uid: String(s.data.userId ?? ''),
      sub: mapFirestoreSubmission(s.data, idx),
    }));

    for (const { uid, sub } of mappedSubs) {
      statusCounts.set(sub.reviewStatus, (statusCounts.get(sub.reviewStatus) ?? 0) + 1);
      const src = normalizeSourceLabel(sub.rawSource);
      sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);

      if (sub.hasAdminNotes || sub.resubmitCount > 0 || sub.reviewStatus !== 'approved') {
        const id = idMap.get(uid);
        reviewAuditItems.push({
          publicId: id?.publicId ?? 'EF-??',
          displayName: id?.displayName ?? 'Participant',
          submissionType: sub.type,
          reviewStatus: sub.reviewStatus,
          date: sub.createdAt,
          resubmitCount: sub.resubmitCount,
          adminReviewNotes: sub.adminReviewNotes,
        });
      }
    }

    reviewAuditItems.sort((a, b) => b.date.localeCompare(a.date));
    const approvedSubmissions = mappedSubs.filter((x) => x.sub.reviewStatus === 'approved').length;

    return {
      challenge: this.mergeChallengeMeta(baseAdmin.challenge, live.challengeDoc, true),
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
        totalSubmissions: mappedSubs.length,
        approvedSubmissions,
        nonApprovedSubmissions: mappedSubs.length - approvedSubmissions,
        resubmittedSubmissions: mappedSubs.filter((x) => x.sub.resubmitCount > 0).length,
        submissionsWithAdminNotes: mappedSubs.filter((x) => x.sub.hasAdminNotes).length,
      },
      pendingFinalParticipants,
      disqualifiedParticipants,
      allParticipants,
      reviewStatusBreakdown: Array.from(statusCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([status, count]) => ({
          status,
          label: formatReviewStatus(status),
          count,
          pct: mappedSubs.length > 0 ? Math.round((count / mappedSubs.length) * 1000) / 10 : 0,
        })),
      sourceBreakdown: Array.from(sourceCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([source, count]) => ({ source, count })),
      reviewAuditItems,
    };
  }
}
