import crypto from 'node:crypto';

export class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConflictError';
    this.statusCode = 409;
  }
}

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
    this.statusCode = 503;
  }
}

/**
 * Computes a one-way salted HMAC-SHA256 dedupe key stored strictly in the separate,
 * unlinkable `challenge_feedback_receipts` table (no foreign key, no user_id, no timestamp).
 * Access to FEEDBACK_HASH_SALT must be strictly restricted to backend runtime secrets.
 */
export function computeDedupeKey(challengeId, verifiedUid, surveyVersion) {
  const salt = process.env.FEEDBACK_HASH_SALT?.trim();
  if (!salt || salt.length < 16) {
    throw new ConfigError(
      'FEEDBACK_HASH_SALT is not configured (minimum 16 characters required).',
    );
  }
  return crypto
    .createHmac('sha256', salt)
    .update(`${challengeId}:${verifiedUid}:${surveyVersion}`)
    .digest('hex');
}

function mapRowToApiRecord(row) {
  const isAnonymous = Boolean(row.is_anonymous);
  return {
    id: row.firestore_doc_id,
    firestoreDocId: row.firestore_doc_id,
    challengeId: row.challenge_id,
    challengeSlug: row.challenge_slug,
    surveyVersion: row.survey_version,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    storageTarget: 'postgres-api',
    isAnonymous,
    // Strictly null for anonymous submissions — never linked to any participant
    userId: isAnonymous ? null : row.user_id,
    submitterName: null,
    submitterEmail: null,
    challengeRating: Number(row.challenge_rating),
    completionStatus: row.completion_status,
    completionBarriers: Array.isArray(row.completion_barriers) ? row.completion_barriers : [],
    challengeHighlights: Array.isArray(row.challenge_highlights) ? row.challenge_highlights : [],
    appRating: row.did_not_use_app || row.app_rating === null ? null : Number(row.app_rating),
    didNotUseApp: Boolean(row.did_not_use_app),
    appUsageStatus: row.app_usage_status,
    improvementAreas: Array.isArray(row.improvement_areas) ? row.improvement_areas : [],
    wouldRecommend: row.would_recommend,
    nextChallengeInterest: row.next_challenge_interest,
    preferredChallengeTypes: Array.isArray(row.preferred_challenge_types)
      ? row.preferred_challenge_types
      : [],
    preferredSupport: Array.isArray(row.preferred_support) ? row.preferred_support : [],
    personalAchievement: row.personal_achievement ?? '',
    writtenFeedback: row.written_feedback ?? '',
    testimonialConsent: isAnonymous ? false : Boolean(row.testimonial_consent),
  };
}

/**
 * Atomically inserts a duplicate-prevention receipt (no FK, no UID, no timestamp)
 * and the feedback row inside a single PostgreSQL transaction.
 */
export async function insertFeedbackRecord(pool, validated, verifiedUid) {
  const isAnonymous = validated.isAnonymous;
  if (!verifiedUid && !isAnonymous) {
    throw new Error('Verified user ID is required for non-anonymous feedback.');
  }

  const dedupeKey = verifiedUid
    ? computeDedupeKey(validated.challengeId, verifiedUid, validated.surveyVersion)
    : null;

  const firestoreDocId = isAnonymous
    ? `anon_${crypto.randomUUID()}`
    : `${validated.challengeId}__${verifiedUid}__${validated.surveyVersion}`;
  const storedUserId = isAnonymous ? null : verifiedUid;
  const storedTestimonialConsent = isAnonymous ? false : validated.testimonialConsent;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Insert unlinkable receipt when authenticated — prevents duplicate submissions per UID
    if (dedupeKey) {
      await client.query(
        `INSERT INTO challenge_feedback_receipts (dedupe_key, challenge_id, survey_version)
         VALUES ($1, $2, $3)`,
        [dedupeKey, validated.challengeId, validated.surveyVersion],
      );
    }

    // 2. Insert feedback payload (zero UID, zero consent when anonymous)
    const insertRes = await client.query(
      `INSERT INTO challenge_feedback (
         firestore_doc_id,
         challenge_id,
         challenge_slug,
         survey_version,
         is_anonymous,
         user_id,
         challenge_rating,
         completion_status,
         completion_barriers,
         challenge_highlights,
         app_rating,
         did_not_use_app,
         app_usage_status,
         improvement_areas,
         would_recommend,
         next_challenge_interest,
         preferred_challenge_types,
         preferred_support,
         personal_achievement,
         written_feedback,
         testimonial_consent
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10,
         $11, $12, $13, $14, $15,
         $16, $17, $18,
         $19, $20, $21
       )
       RETURNING *`,
      [
        firestoreDocId,
        validated.challengeId,
        validated.challengeSlug,
        validated.surveyVersion,
        isAnonymous,
        storedUserId,
        validated.challengeRating,
        validated.completionStatus,
        validated.completionBarriers,
        validated.challengeHighlights,
        validated.appRating,
        validated.didNotUseApp,
        validated.appUsageStatus,
        validated.improvementAreas,
        validated.wouldRecommend,
        validated.nextChallengeInterest,
        validated.preferredChallengeTypes,
        validated.preferredSupport,
        validated.personalAchievement,
        validated.writtenFeedback,
        storedTestimonialConsent,
      ],
    );

    await client.query('COMMIT');
    return mapRowToApiRecord(insertRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    if (err && typeof err === 'object' && err.code === '23505') {
      throw new ConflictError(
        'Feedback for this challenge has already been submitted from this account.',
      );
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function listFeedbackRecords(pool, filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.challengeId && filters.challengeId !== 'all') {
    params.push(filters.challengeId);
    conditions.push(`(challenge_id = $${params.length} OR challenge_slug = $${params.length})`);
  }

  if (filters.startDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.startDate)) {
    params.push(filters.startDate);
    conditions.push(`created_at >= ($${params.length}::date AT TIME ZONE 'UTC')`);
  }

  if (filters.endDate && /^\d{4}-\d{2}-\d{2}$/.test(filters.endDate)) {
    params.push(filters.endDate);
    conditions.push(`created_at < (($${params.length}::date + INTERVAL '1 day') AT TIME ZONE 'UTC')`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT *
    FROM challenge_feedback
    ${whereClause}
    ORDER BY created_at DESC
  `;

  const result = await pool.query(sql, params);
  return result.rows.map(mapRowToApiRecord);
}

function escapeCsvCell(value) {
  let safe = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(safe)) {
    safe = `'${safe}`;
  }
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function attachSubmitterProfiles(records, profileByKey) {
  return records.map((r) => {
    if (r.isAnonymous || !r.userId) {
      return {
        ...r,
        userId: null,
        submitterName: null,
        submitterEmail: null,
      };
    }
    const profile = profileByKey.get(`${r.userId}::${r.challengeId || ''}`);
    return {
      ...r,
      submitterName: profile?.submitterName ?? null,
      submitterEmail: profile?.submitterEmail ?? null,
    };
  });
}

function normalizeCsvText(value) {
  const cleaned = String(value ?? '').replace(/\s+/g, ' ').trim();
  return cleaned || '—';
}

function formatCsvDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate || '—';
  return (
    date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    }) + ' UTC'
  );
}

function formatCsvChallengeLabel(challengeId, challengeSlug) {
  if (challengeId === 'ELBIyxIT0X3bGJC8Pzu9' || challengeSlug === 'fall-2026') {
    return 'EleFit Thunder Challenge — Fall 2026';
  }
  return challengeSlug || challengeId || '—';
}

/**
 * Admin-only CSV export matching the frontend `buildFeedbackCsv` format.
 * Includes participant name and email for identified submissions only;
 * anonymous rows remain strictly Anonymous with zero UID/name/email leakage.
 */
export function serializeFeedbackCsv(records) {
  const headers = [
    '#',
    'Submitted By',
    'Email',
    'Submitted Date',
    'Challenge Rating',
    'App Rating',
    'Completion Status',
    'Recommend EleFit',
    'New Year 2027',
    'Personal Achievement',
    'Written Feedback',
    'Testimonial Contact',
    'Enjoyed Most',
    'Completion Barriers',
    'App Improvements',
    'Preferred Formats',
    'Support Requested',
    'Challenge',
  ];

  const rows = records.map((r, index) => {
    const appRatingCell = r.didNotUseApp
      ? 'Did not use app'
      : r.appRating !== null
        ? `${r.appRating} / 5`
        : '—';

    const testimonialCell = r.isAnonymous
      ? 'No (Anonymous)'
      : r.testimonialConsent
        ? 'Yes (Contact consent only)'
        : 'No';

    const submittedByName = r.isAnonymous
      ? 'Anonymous'
      : r.submitterName || 'Profile unavailable';
    const submittedByEmail = r.isAnonymous ? '—' : r.submitterEmail || '—';

    return [
      String(index + 1),
      submittedByName,
      submittedByEmail,
      formatCsvDate(r.createdAt),
      r.challengeRating !== null ? `${r.challengeRating} / 5` : '—',
      appRatingCell,
      r.completionStatus ?? '—',
      r.wouldRecommend ?? '—',
      r.nextChallengeInterest ?? '—',
      normalizeCsvText(r.personalAchievement),
      normalizeCsvText(r.writtenFeedback),
      testimonialCell,
      r.challengeHighlights.length > 0 ? r.challengeHighlights.join(' | ') : '—',
      r.completionBarriers.length > 0 ? r.completionBarriers.join(' | ') : '—',
      r.improvementAreas.length > 0 ? r.improvementAreas.join(' | ') : '—',
      r.preferredChallengeTypes.length > 0 ? r.preferredChallengeTypes.join(' | ') : '—',
      r.preferredSupport.length > 0 ? r.preferredSupport.join(' | ') : '—',
      formatCsvChallengeLabel(r.challengeId, r.challengeSlug),
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

/**
 * Admin-only JSON export structured for future idempotent import into Firestore `challengeFeedback`.
 * Preserves exact `firestoreDocId`, UTC `createdAt`, `challengeId`, `surveyVersion`, and all 21 fields.
 * Strictly sets `userId: null` and `submitterProfile: null` for anonymous records.
 */
export function serializeFeedbackMigrationJson(records) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      source: 'render-postgresql-temporary',
      targetFirestoreCollection: 'challengeFeedback',
      recordCount: records.length,
      records: records.map((r) => ({
        firestoreDocId: r.firestoreDocId,
        submitterProfile: r.isAnonymous
          ? null
          : {
              name: r.submitterName ?? null,
              email: r.submitterEmail ?? null,
            },
        document: {
          challengeId: r.challengeId,
          challengeSlug: r.challengeSlug,
          surveyVersion: r.surveyVersion,
          createdAt: r.createdAt,
          isAnonymous: r.isAnonymous,
          userId: r.isAnonymous ? null : r.userId,
          challengeRating: r.challengeRating,
          completionStatus: r.completionStatus,
          completionBarriers: r.completionBarriers,
          challengeHighlights: r.challengeHighlights,
          appRating: r.didNotUseApp ? null : r.appRating,
          didNotUseApp: r.didNotUseApp,
          appUsageStatus: r.appUsageStatus,
          improvementAreas: r.improvementAreas,
          wouldRecommend: r.wouldRecommend,
          nextChallengeInterest: r.nextChallengeInterest,
          preferredChallengeTypes: r.preferredChallengeTypes,
          preferredSupport: r.preferredSupport,
          personalAchievement: r.personalAchievement,
          writtenFeedback: r.writtenFeedback,
          testimonialConsent: r.isAnonymous ? false : r.testimonialConsent,
        },
      })),
    },
    null,
    2,
  );
}
