export const SURVEY_VERSION = 'fall2026_v2';

export const COMPLETION_STATUS_OPTIONS = new Set([
  'Completed the challenge',
  'Participated but could not complete',
  'Registered but could not participate',
]);

export const NON_COMPLETION_STATUSES = new Set([
  'Participated but could not complete',
  'Registered but could not participate',
]);

export const COMPLETION_BARRIER_OPTIONS = new Set([
  'Work or personal commitments',
  'Lack of motivation',
  'Difficulty staying consistent',
  'Difficulty accessing body composition scans',
  'App or technical issues',
  'Challenge duration',
  'Other',
]);

export const CHALLENGE_HIGHLIGHT_OPTIONS = new Set([
  'Community support and motivation',
  'Competitive leaderboard',
  'Weekly check-in accountability',
  'Scoring methodology',
  'Tracking my fitness progress',
  'Building healthier habits',
  'EleFit scale and app integration',
]);

export const IMPROVEMENT_AREA_OPTIONS = new Set([
  'App usability and navigation',
  'App speed and stability',
  'Measurement submissions',
  'Scoring and leaderboard transparency',
  'Workout tracking',
  'Nutrition and calorie tracking',
  'AI coaching (Ask Ele)',
  'Progress reports and insights',
  'Notifications and reminders',
  'Other',
]);

export const WOULD_RECOMMEND_OPTIONS = new Set(['Definitely', 'Maybe', 'No']);

export const NEXT_CHALLENGE_INTEREST_OPTIONS = new Set([
  'Yes, count me in!',
  'Interested, depending on the format',
  'Not this time',
]);

export const POSITIVE_NEXT_INTERESTS = new Set([
  'Yes, count me in!',
  'Interested, depending on the format',
]);

export const PREFERRED_CHALLENGE_TYPE_OPTIONS = new Set([
  'Body recomposition',
  'Strength and muscle building',
  'Healthy habits and consistency',
  'Steps and physical activity',
  'Team-based fitness challenge',
  'Overall fitness challenge',
]);

export const PREFERRED_SUPPORT_OPTIONS = new Set([
  'Personalized workout plans',
  'Nutrition guidance',
  'AI fitness coaching',
  'Expert fitness sessions',
  'Weekly progress reports',
  'Community activities',
  'Personal accountability and reminders',
]);

export class ValidationError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.field = field;
  }
}

function validateOptionArray(value, allowedSet, maxItems, fieldName) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new ValidationError(`${fieldName} must be an array of options.`, fieldName);
  }
  if (value.length > maxItems) {
    throw new ValidationError(`${fieldName} exceeds maximum allowed selections (${maxItems}).`, fieldName);
  }
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (typeof item !== 'string' || !allowedSet.has(item)) {
      throw new ValidationError(`Invalid option in ${fieldName}.`, fieldName);
    }
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

/**
 * Strictly validates all 13 `fall2026_v2` survey fields on the server.
 * Any `userId`, `id`, `createdAt`, or `role` passed by the client is explicitly ignored.
 */
export function validateFeedbackPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Request body must be a JSON object.');
  }

  const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
  if (!challengeId || challengeId.length > 64) {
    throw new ValidationError('challengeId is required (1–64 characters).', 'challengeId');
  }

  const challengeSlug = typeof body.challengeSlug === 'string' ? body.challengeSlug.trim() : '';
  if (!challengeSlug || challengeSlug.length > 64) {
    throw new ValidationError('challengeSlug is required (1–64 characters).', 'challengeSlug');
  }

  const surveyVersion = typeof body.surveyVersion === 'string' ? body.surveyVersion.trim() : '';
  if (surveyVersion !== SURVEY_VERSION) {
    throw new ValidationError(`Unsupported surveyVersion. Expected ${SURVEY_VERSION}.`, 'surveyVersion');
  }

  if (typeof body.isAnonymous !== 'boolean') {
    throw new ValidationError('isAnonymous must be a boolean.', 'isAnonymous');
  }
  const isAnonymous = body.isAnonymous;

  // Q1
  const challengeRating = body.challengeRating;
  if (!Number.isInteger(challengeRating) || challengeRating < 1 || challengeRating > 5) {
    throw new ValidationError('challengeRating must be an integer between 1 and 5.', 'challengeRating');
  }

  // Q2
  const completionStatus = typeof body.completionStatus === 'string' ? body.completionStatus.trim() : '';
  if (!COMPLETION_STATUS_OPTIONS.has(completionStatus)) {
    throw new ValidationError('Invalid completionStatus.', 'completionStatus');
  }

  // Q3 (conditional on Q2 non-completion)
  const rawBarriers = validateOptionArray(
    body.completionBarriers,
    COMPLETION_BARRIER_OPTIONS,
    10,
    'completionBarriers',
  );
  if (!NON_COMPLETION_STATUSES.has(completionStatus) && rawBarriers.length > 0) {
    throw new ValidationError(
      'completionBarriers must be empty when completionStatus is "Completed the challenge".',
      'completionBarriers',
    );
  }
  const completionBarriers = NON_COMPLETION_STATUSES.has(completionStatus) ? rawBarriers : [];

  // Q4
  const challengeHighlights = validateOptionArray(
    body.challengeHighlights,
    CHALLENGE_HIGHLIGHT_OPTIONS,
    10,
    'challengeHighlights',
  );

  // Q5
  if (typeof body.didNotUseApp !== 'boolean') {
    throw new ValidationError('didNotUseApp must be a boolean.', 'didNotUseApp');
  }
  const didNotUseApp = body.didNotUseApp;
  let appRating = null;
  let appUsageStatus = 'did_not_use';
  if (didNotUseApp) {
    if (body.appRating !== null && body.appRating !== undefined) {
      throw new ValidationError('appRating must be null when didNotUseApp is true.', 'appRating');
    }
    appRating = null;
    appUsageStatus = 'did_not_use';
  } else {
    if (!Number.isInteger(body.appRating) || body.appRating < 1 || body.appRating > 5) {
      throw new ValidationError(
        'appRating must be an integer between 1 and 5 when didNotUseApp is false.',
        'appRating',
      );
    }
    appRating = body.appRating;
    appUsageStatus = 'used';
  }

  // Q6
  const improvementAreas = validateOptionArray(
    body.improvementAreas,
    IMPROVEMENT_AREA_OPTIONS,
    12,
    'improvementAreas',
  );

  // Q7
  const wouldRecommend = typeof body.wouldRecommend === 'string' ? body.wouldRecommend.trim() : '';
  if (!WOULD_RECOMMEND_OPTIONS.has(wouldRecommend)) {
    throw new ValidationError('Invalid wouldRecommend value.', 'wouldRecommend');
  }

  // Q8
  const nextChallengeInterest =
    typeof body.nextChallengeInterest === 'string' ? body.nextChallengeInterest.trim() : '';
  if (!NEXT_CHALLENGE_INTEREST_OPTIONS.has(nextChallengeInterest)) {
    throw new ValidationError('Invalid nextChallengeInterest value.', 'nextChallengeInterest');
  }

  // Q9 (conditional on Q8 Yes or Interested)
  const rawPreferredTypes = validateOptionArray(
    body.preferredChallengeTypes,
    PREFERRED_CHALLENGE_TYPE_OPTIONS,
    10,
    'preferredChallengeTypes',
  );
  if (!POSITIVE_NEXT_INTERESTS.has(nextChallengeInterest) && rawPreferredTypes.length > 0) {
    throw new ValidationError(
      'preferredChallengeTypes must be empty when nextChallengeInterest is "Not this time".',
      'preferredChallengeTypes',
    );
  }
  const preferredChallengeTypes = POSITIVE_NEXT_INTERESTS.has(nextChallengeInterest)
    ? rawPreferredTypes
    : [];

  // Q10
  const preferredSupport = validateOptionArray(
    body.preferredSupport,
    PREFERRED_SUPPORT_OPTIONS,
    10,
    'preferredSupport',
  );

  // Q11
  const personalAchievement =
    typeof body.personalAchievement === 'string' ? body.personalAchievement.trim() : '';
  if (personalAchievement.length > 2000) {
    throw new ValidationError('personalAchievement cannot exceed 2000 characters.', 'personalAchievement');
  }

  // Q12
  const writtenFeedback = typeof body.writtenFeedback === 'string' ? body.writtenFeedback.trim() : '';
  if (writtenFeedback.length > 3000) {
    throw new ValidationError('writtenFeedback cannot exceed 3000 characters.', 'writtenFeedback');
  }

  // Q13
  if (body.testimonialConsent !== undefined && typeof body.testimonialConsent !== 'boolean') {
    throw new ValidationError('testimonialConsent must be a boolean.', 'testimonialConsent');
  }
  const testimonialConsent = Boolean(body.testimonialConsent);
  if (isAnonymous && testimonialConsent) {
    throw new ValidationError(
      'testimonialConsent must be false for anonymous submissions.',
      'testimonialConsent',
    );
  }

  return {
    challengeId,
    challengeSlug,
    surveyVersion,
    isAnonymous,
    challengeRating,
    completionStatus,
    completionBarriers,
    challengeHighlights,
    appRating,
    didNotUseApp,
    appUsageStatus,
    improvementAreas,
    wouldRecommend,
    nextChallengeInterest,
    preferredChallengeTypes,
    preferredSupport,
    personalAchievement,
    writtenFeedback,
    testimonialConsent: isAnonymous ? false : testimonialConsent,
  };
}
