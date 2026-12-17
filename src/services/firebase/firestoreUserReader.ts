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
import { normalizeSourceLabel } from '../../utils/formatters';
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

function normalizeMassToKg(val: number | null, unit: string): number | null {
  if (val === null) return null;
  const normalized = unit.trim().toLowerCase() === 'lb' ? val * LB_TO_KG : val;
  return Math.round(normalized * 100) / 100;
}

function mapFirestoreSubmission(raw: DocumentData, index: number): SanitizedSubmission {
  const unit = String(raw.unit ?? raw.weightUnit ?? 'kg');
  const rawWeight = toNumberOrNull(raw.weight);
  const rawMuscle = toNumberOrNull(raw.muscleMass ?? raw.skeletalMuscle);
  const rawBodyFat = toNumberOrNull(raw.bodyFat ?? raw.bodyFatPct);
  const photos = Array.isArray(raw.photos) ? raw.photos : [];
  const notes = typeof raw.notes === 'string' ? raw.notes.trim() : '';
  const adminNotes =
    typeof raw.adminReviewNotes === 'string' && raw.adminReviewNotes.trim()
      ? raw.adminReviewNotes.trim()
      : null;

  const weightKg = toNumberOrNull(raw.weightKg) ?? normalizeMassToKg(rawWeight, unit);
  const muscleMassKg = toNumberOrNull(raw.muscleMassKg) ?? normalizeMassToKg(rawMuscle, unit);

  return {
    submissionKey: `FS-SUB-${String(index + 1).padStart(2, '0')}`,
    type: String(raw.type ?? 'weeklyCheckIn'),
    reviewStatus: String(raw.reviewStatus ?? raw.status ?? 'pending'),
    createdAt: toIsoString(raw.createdAt),
    updatedAt: toIsoString(raw.updatedAt ?? raw.createdAt),
    resubmitCount: toNumberOrNull(raw.resubmitCount) ?? 0,
    hasAdminNotes: Boolean(adminNotes),
    adminReviewNotes: adminNotes,
    reportedUnit: unit,
    normalizedSource: normalizeSourceLabel(typeof raw.source === 'string' ? raw.source : null),
    rawSource: typeof raw.source === 'string' ? raw.source : 'Unspecified',
    hasParticipantNotes: notes.length > 0,
    // Strip Firebase Storage scan URLs — retain count only
    privateScanPhotoCount: photos.length,
    weightKg,
    muscleMassKg,
    bodyFatPct: rawBodyFat,
    rawWeight,
    rawMuscleMass: rawMuscle,
    rawBodyFat,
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

  // 1. Read participant's own challenge enrollment doc & profile doc
  const [participantSnap, userSnap, submissionsSnap] = await Promise.all([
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

  // Read stored score fields if present on participant document (never writes/overwrites)
  const storedAppPoints = toNumberOrNull(pData?.appPoints ?? pData?.points ?? pData?.score) ?? 0;
  const storedAppWithBonus =
    toNumberOrNull(pData?.appPointsWithBonus ?? pData?.totalPoints) ??
    storedAppPoints + bonusPoints;

  let infographicScore: number | null = toNumberOrNull(pData?.infographicScore);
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
    if (infographicScore === null) {
      infographicScore = Math.round((0.5 * bf + 0.3 * wt + 0.2 * mm) * 100) / 100;
    }
  }

  const displayName =
    String(
      pData?.name ??
        pData?.displayName ??
        uData?.firstName ??
        uData?.name ??
        uData?.displayName ??
        'EleFit Member',
    ).trim() || 'EleFit Member';

  const checkinAwards: SanitizedCheckinAward[] = [];

  return {
    publicId: 'MY-RECORD',
    displayName,
    rawName: displayName,
    disambiguatorTag: null,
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
    appRank: toNumberOrNull(pData?.rank ?? pData?.appRank),
    appPoints: storedAppPoints,
    appPointsWithBonus: storedAppWithBonus,
    infographicRank: toNumberOrNull(pData?.infographicRank),
    infographicScore,
    displayPercents: null,
    infographicPercents,
    lastSubmissionAt:
      sanitizedSubs.length > 0 ? sanitizedSubs[sanitizedSubs.length - 1].createdAt : null,
    hasResubmissions: sanitizedSubs.some((s) => s.resubmitCount > 0),
    baselineSubmission,
    finalSubmission,
    latestComparisonSubmission,
    weeklyCheckIns,
    allSubmissions: sanitizedSubs,
    checkinAwards,
    measurementDelta: computeDelta(baselineSubmission, latestComparisonSubmission),
  };
}
