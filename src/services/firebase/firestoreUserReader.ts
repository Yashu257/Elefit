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
  MeasurementDelta,
  MetricPercents,
  ParticipantDetail,
  SanitizedCheckinAward,
  SanitizedSubmission,
} from '../../types/challenge';
import {
  normalizeSourceLabel,
  resolveFirestoreParticipantName,
} from '../../utils/formatters';
import { FIRESTORE_COLLECTIONS, getFirebaseEnvConfig } from './firebaseConfig';
import { getFirebaseDb } from './firebaseApp';

const LB_TO_KG = 0.45359237;

function toIsoString(value: unknown): string {
  if (!value) return new Date(0).toISOString();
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
  return new Date(0).toISOString();
}

function toNumberOrNull(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function asObject(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}

function normalizeMassToKg(val: number | null, unit: string): number | null {
  if (val === null) return null;
  const u = unit.trim().toLowerCase();
  const normalized = u === 'lb' || u === 'lbs' ? val * LB_TO_KG : val;
  return Math.round(normalized * 100) / 100;
}

/**
 * Maps a Firestore `challengeSubmissions` document into a sanitized domain record.
 * Supports EleFit's production Firestore nested `data` block (`doc.data.weight`,
 * `doc.data.bodyFat`, `doc.data.muscleMass`, `doc.data.unit`, `doc.data.photos`, etc.)
 * as well as `raw` / `normalized` / top-level fallback fields.
 */
export function mapFirestoreSubmission(raw: DocumentData, index: number): SanitizedSubmission {
  const dataBlock = asObject(raw.data);
  const rawBlock = asObject(raw.raw);
  const normBlock = asObject(raw.normalized);

  const unit = String(
    dataBlock.unit ??
      dataBlock.weightUnit ??
      rawBlock.unit ??
      raw.unit ??
      raw.weightUnit ??
      'kg',
  );

  const rawWeight = toNumberOrNull(
    dataBlock.weight ??
      dataBlock.weightKg ??
      rawBlock.weight ??
      raw.weight ??
      raw.weightKg,
  );

  const rawMuscle = toNumberOrNull(
    dataBlock.muscleMass ??
      dataBlock.muscleMassKg ??
      dataBlock.skeletalMuscleMass ??
      dataBlock.skeletalMuscle ??
      dataBlock.smm ??
      rawBlock.muscleMass ??
      raw.muscleMass ??
      raw.skeletalMuscleMass ??
      raw.skeletalMuscle,
  );

  const rawBodyFat = toNumberOrNull(
    dataBlock.bodyFat ??
      dataBlock.bodyFatPct ??
      dataBlock.bodyFatPercent ??
      dataBlock.bodyFatPercentage ??
      rawBlock.bodyFat ??
      normBlock.bodyFatPct ??
      raw.bodyFat ??
      raw.bodyFatPct,
  );

  const photosSource =
    (Array.isArray(dataBlock.photos) ? dataBlock.photos : null) ??
    (Array.isArray(rawBlock.photos) ? rawBlock.photos : null) ??
    (Array.isArray(raw.photos) ? raw.photos : []);

  const notesRaw = dataBlock.notes ?? rawBlock.notes ?? raw.notes;
  const notes = typeof notesRaw === 'string' ? notesRaw.trim() : '';

  const adminNotes =
    typeof raw.adminReviewNotes === 'string' && raw.adminReviewNotes.trim()
      ? raw.adminReviewNotes.trim()
      : null;

  const sourceRaw = dataBlock.source ?? rawBlock.source ?? raw.source;
  const sourceStr = typeof sourceRaw === 'string' ? sourceRaw : 'Unspecified';

  const weightKg =
    toNumberOrNull(normBlock.weightKg) ??
    toNumberOrNull(dataBlock.weightKg) ??
    toNumberOrNull(raw.weightKg) ??
    normalizeMassToKg(rawWeight, unit);

  const muscleMassKg =
    toNumberOrNull(normBlock.muscleMassKg) ??
    toNumberOrNull(dataBlock.muscleMassKg) ??
    toNumberOrNull(raw.muscleMassKg) ??
    normalizeMassToKg(rawMuscle, unit);

  return {
    submissionKey: `FS-SUB-${String(index + 1).padStart(2, '0')}`,
    type: String(raw.type ?? dataBlock.type ?? 'weeklyCheckIn'),
    reviewStatus: String(raw.reviewStatus ?? raw.status ?? 'pending'),
    createdAt: toIsoString(raw.createdAt ?? dataBlock.createdAt),
    updatedAt: toIsoString(raw.updatedAt ?? raw.createdAt ?? dataBlock.createdAt),
    resubmitCount: toNumberOrNull(raw.resubmitCount) ?? 0,
    hasAdminNotes: Boolean(adminNotes),
    adminReviewNotes: adminNotes,
    reportedUnit: unit,
    normalizedSource: normalizeSourceLabel(sourceStr),
    rawSource: sourceStr,
    hasParticipantNotes: notes.length > 0,
    // Strip Firebase Storage scan URLs — retain count only
    privateScanPhotoCount: photosSource.length,
    weightKg,
    muscleMassKg,
    bodyFatPct: rawBodyFat,
    rawWeight,
    rawMuscleMass: rawMuscle,
    rawBodyFat,
    excludedFromScoring: Boolean(raw.excludedFromScoring ?? dataBlock.excludedFromScoring),
  };
}

function computeDelta(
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
    baseline.weightKg && comparison.weightKg !== null
      ? Math.round(((comparison.weightKg - baseline.weightKg) / baseline.weightKg) * 10000) / 100
      : null;

  const bodyFatPctPointDelta =
    baseline.bodyFatPct !== null && comparison.bodyFatPct !== null
      ? Math.round((comparison.bodyFatPct - baseline.bodyFatPct) * 100) / 100
      : null;
  const bodyFatRelPctDelta =
    baseline.bodyFatPct && comparison.bodyFatPct !== null
      ? Math.round(((comparison.bodyFatPct - baseline.bodyFatPct) / baseline.bodyFatPct) * 10000) /
        100
      : null;

  const muscleMassKgDelta =
    baseline.muscleMassKg !== null && comparison.muscleMassKg !== null
      ? Math.round((comparison.muscleMassKg - baseline.muscleMassKg) * 100) / 100
      : null;
  const musclePctDelta =
    baseline.muscleMassKg && comparison.muscleMassKg !== null
      ? Math.round(
          ((comparison.muscleMassKg - baseline.muscleMassKg) / baseline.muscleMassKg) * 10000,
        ) / 100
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

/**
 * Read-only local replay of approved check-ins for displaying a signed-in participant's
 * own App Accumulated breakdown (matches EleFit's high-water-mark 50/30/20 × 10 formula).
 */
function replayApprovedCheckins(
  baseline: SanitizedSubmission | null,
  approvedSubs: SanitizedSubmission[],
): { awards: SanitizedCheckinAward[]; totalPoints: number; displayPercents: MetricPercents | null } {
  if (!baseline || baseline.weightKg === null || baseline.bodyFatPct === null || baseline.muscleMassKg === null) {
    return { awards: [], totalPoints: 0, displayPercents: null };
  }

  const postBaseline = approvedSubs.filter((s) => s.submissionKey !== baseline.submissionKey);
  if (postBaseline.length === 0) {
    return { awards: [], totalPoints: 0, displayPercents: null };
  }

  let bestBf = baseline.bodyFatPct;
  let bestWt = baseline.weightKg;
  let bestMm = baseline.muscleMassKg;
  let totalPoints = 0;

  const awards: SanitizedCheckinAward[] = [];

  postBaseline.forEach((sub, idx) => {
    let bfImp = 0;
    let wtImp = 0;
    let mmImp = 0;

    if (sub.bodyFatPct !== null && bestBf > 0 && sub.bodyFatPct < bestBf) {
      bfImp = ((bestBf - sub.bodyFatPct) / bestBf) * 100;
      bestBf = sub.bodyFatPct;
    }
    if (sub.weightKg !== null && bestWt > 0 && sub.weightKg < bestWt) {
      wtImp = ((bestWt - sub.weightKg) / bestWt) * 100;
      bestWt = sub.weightKg;
    }
    if (sub.muscleMassKg !== null && bestMm > 0 && sub.muscleMassKg > bestMm) {
      mmImp = ((sub.muscleMassKg - bestMm) / bestMm) * 100;
      bestMm = sub.muscleMassKg;
    }

    const weeklyComposite = 0.5 * bfImp + 0.3 * wtImp + 0.2 * mmImp;
    const pts = Math.round(Math.max(0, weeklyComposite) * 10 * 100) / 100;
    totalPoints = Math.round((totalPoints + pts) * 100) / 100;

    awards.push({
      sequence: idx + 1,
      type: sub.type,
      date: sub.createdAt,
      bodyFatImpPct: Math.round(bfImp * 100) / 100,
      weightImpPct: Math.round(wtImp * 100) / 100,
      muscleImpPct: Math.round(mmImp * 100) / 100,
      pointsEarned: pts,
    });
  });

  const displayPercents: MetricPercents = {
    bodyFat:
      baseline.bodyFatPct > 0
        ? Math.round(Math.max(0, ((baseline.bodyFatPct - bestBf) / baseline.bodyFatPct) * 100) * 100) / 100
        : 0,
    weight:
      baseline.weightKg > 0
        ? Math.round(Math.max(0, ((baseline.weightKg - bestWt) / baseline.weightKg) * 100) * 100) / 100
        : 0,
    muscle:
      baseline.muscleMassKg > 0
        ? Math.round(Math.max(0, ((bestMm - baseline.muscleMassKg) / baseline.muscleMassKg) * 100) * 100) / 100
        : 0,
  };

  return { awards, totalPoints, displayPercents };
}

/**
 * Strictly READ-ONLY Firestore lookup for the currently authenticated user's own
 * challenge record. Never reads other users' documents and never writes to Firestore.
 */
export async function readAuthenticatedParticipantFromFirestore(
  authUid: string,
): Promise<ParticipantDetail | null> {
  const db = getFirebaseDb();
  const cfg = getFirebaseEnvConfig();
  if (!db || !cfg || !authUid) return null;

  const challengeId = cfg.challengeId;

  const [participantSnap, userSnap, leaderboardSnap, submissionsSnap] = await Promise.all([
    getDoc(
      doc(
        db,
        FIRESTORE_COLLECTIONS.challenges,
        challengeId,
        FIRESTORE_COLLECTIONS.participantsSubcollection,
        authUid,
      ),
    ).catch(() => null),
    getDoc(doc(db, FIRESTORE_COLLECTIONS.users, authUid)).catch(() => null),
    getDoc(
      doc(db, FIRESTORE_COLLECTIONS.challenges, challengeId, 'leaderboard', authUid),
    ).catch(() => null),
    getDocs(
      query(
        collection(db, FIRESTORE_COLLECTIONS.submissions),
        where('userId', '==', authUid),
        where('challengeId', '==', challengeId),
      ),
    ).catch(() => null),
  ]);

  const pData = participantSnap?.exists() ? participantSnap.data() : null;
  const uData = userSnap?.exists() ? userSnap.data() : null;
  const lbData = leaderboardSnap?.exists() ? leaderboardSnap.data() : null;
  const rawSubmissions: DocumentData[] = submissionsSnap
    ? submissionsSnap.docs.map((d) => d.data())
    : [];

  if (!pData && rawSubmissions.length === 0) {
    return null;
  }

  const sanitizedSubs = rawSubmissions
    .map((r, i) => mapFirestoreSubmission(r, i))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const approvedSubs = sanitizedSubs.filter((s) => s.reviewStatus === 'approved');
  const nonApprovedSubs = sanitizedSubs.filter((s) => s.reviewStatus !== 'approved');
  const baselineSubmission =
    approvedSubs.find((s) => s.type === 'baseline') ??
    sanitizedSubs.find((s) => s.type === 'baseline') ??
    null;
  const finalSubmission =
    approvedSubs.find((s) => s.type === 'finalSubmission') ??
    sanitizedSubs.find((s) => s.type === 'finalSubmission') ??
    null;
  const weeklyCheckIns = sanitizedSubs.filter((s) => s.type === 'weeklyCheckIn');

  const latestComparisonSubmission =
    finalSubmission ??
    (approvedSubs.length > 1 ? approvedSubs[approvedSubs.length - 1] : null);

  const hasApprovedBaseline =
    typeof pData?.hasApprovedBaseline === 'boolean'
      ? pData.hasApprovedBaseline
      : Boolean(approvedSubs.find((s) => s.type === 'baseline'));
  const hasApprovedFinal =
    typeof pData?.hasApprovedFinal === 'boolean'
      ? pData.hasApprovedFinal
      : Boolean(approvedSubs.find((s) => s.type === 'finalSubmission'));

  const eligibleForPrizes =
    typeof pData?.eligibleForPrizes === 'boolean' ? pData.eligibleForPrizes : false;
  const disqualified = typeof pData?.disqualified === 'boolean' ? pData.disqualified : false;
  const bonusPoints = toNumberOrNull(pData?.bonusPoints) ?? 0;

  const replay = replayApprovedCheckins(baselineSubmission, approvedSubs);

  const storedAppPoints = toNumberOrNull(
    pData?.appPoints ??
      pData?.points ??
      pData?.score ??
      lbData?.motivationalScore,
  );

  const storedAppWithBonus =
    toNumberOrNull(pData?.appPointsWithBonus ?? pData?.totalPoints) ??
    (storedAppPoints !== null ? Math.round((storedAppPoints + bonusPoints) * 100) / 100 : 0);

  const infographicScore: number | null = toNumberOrNull(
    pData?.infographicScore ?? lbData?.officialScore,
  );

  let infographicPercents: MetricPercents | null = null;
  if (
    baselineSubmission &&
    latestComparisonSubmission &&
    baselineSubmission.bodyFatPct &&
    latestComparisonSubmission.bodyFatPct !== null &&
    baselineSubmission.weightKg &&
    latestComparisonSubmission.weightKg !== null &&
    baselineSubmission.muscleMassKg &&
    latestComparisonSubmission.muscleMassKg !== null
  ) {
    const bf =
      Math.round(
        ((baselineSubmission.bodyFatPct - latestComparisonSubmission.bodyFatPct) /
          baselineSubmission.bodyFatPct) *
          10000,
      ) / 100;
    const wt =
      Math.round(
        ((baselineSubmission.weightKg - latestComparisonSubmission.weightKg) /
          baselineSubmission.weightKg) *
          10000,
      ) / 100;
    const mm =
      Math.round(
        ((latestComparisonSubmission.muscleMassKg - baselineSubmission.muscleMassKg) /
          baselineSubmission.muscleMassKg) *
          10000,
      ) / 100;
    infographicPercents = { bodyFat: bf, weight: wt, muscle: mm };
  }

  const storedDisplayPercents: MetricPercents | null =
    toNumberOrNull(lbData?.bodyFatChangePercent) !== null ||
    toNumberOrNull(lbData?.weightLossPercent) !== null ||
    toNumberOrNull(lbData?.muscleGainPercent) !== null
      ? {
          bodyFat: toNumberOrNull(lbData?.bodyFatChangePercent) ?? 0,
          weight: toNumberOrNull(lbData?.weightLossPercent) ?? 0,
          muscle: toNumberOrNull(lbData?.muscleGainPercent) ?? 0,
        }
      : replay.displayPercents;

  const resolvedName = resolveFirestoreParticipantName({
    participantData: pData,
    leaderboardData: lbData,
    userData: uData,
  });

  return {
    publicId: 'MY-RECORD',
    displayName: resolvedName.displayName,
    rawName: resolvedName.primaryName,
    alias: resolvedName.alias,
    disambiguatorTag: resolvedName.alias,
    status: String(pData?.status ?? 'active'),
    eligibleForPrizes,
    disqualified,
    prizeQualifiedComplete:
      eligibleForPrizes && !disqualified && hasApprovedBaseline && hasApprovedFinal,
    bonusPoints,
    hasApprovedBaseline,
    hasApprovedFinal,
    approvedSubmissionCount:
      toNumberOrNull(pData?.approvedSubmissionCount) ?? approvedSubs.length,
    totalSubmissionCount: sanitizedSubs.length,
    nonApprovedSubmissionCount: nonApprovedSubs.length,
    weeklyCheckInCount: weeklyCheckIns.filter((s) => s.reviewStatus === 'approved').length,
    appRank: toNumberOrNull(pData?.rank ?? pData?.appRank ?? lbData?.rank),
    appPoints: storedAppPoints ?? 0,
    appPointsWithBonus: storedAppWithBonus,
    infographicRank: toNumberOrNull(pData?.infographicRank),
    infographicScore,
    displayPercents: storedDisplayPercents,
    infographicPercents,
    lastSubmissionAt:
      sanitizedSubs.length > 0 ? sanitizedSubs[sanitizedSubs.length - 1].createdAt : null,
    hasResubmissions: sanitizedSubs.some((s) => s.resubmitCount > 0),
    baselineSubmission,
    finalSubmission,
    latestComparisonSubmission,
    weeklyCheckIns,
    allSubmissions: sanitizedSubs,
    checkinAwards: replay.awards,
    measurementDelta: computeDelta(baselineSubmission, latestComparisonSubmission),
  };
}
