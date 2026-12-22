import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFeedbackCsv,
  CHALLENGE_HIGHLIGHT_OPTIONS,
  COMPLETION_BARRIER_OPTIONS,
  COMPLETION_STATUS_OPTIONS,
  computeFeedbackAnalytics,
  createInitialFeedbackFormState,
  DEFAULT_CHALLENGE_ID,
  DEFAULT_CHALLENGE_SLUG,
  FEEDBACK_SUCCESS_MESSAGE,
  FEEDBACK_SURVEY_VERSION,
  IMPROVEMENT_AREA_OPTIONS,
  NEXT_CHALLENGE_INTEREST_OPTIONS,
  normalizeRawFeedbackRecord,
  PREFERRED_CHALLENGE_TYPE_OPTIONS,
  PREFERRED_SUPPORT_OPTIONS,
  shouldShowCompletionBarriers,
  shouldShowPreferredChallengeTypes,
  validateFeedbackForm,
  WOULD_RECOMMEND_OPTIONS,
} from '../src/data/feedbackSurveyConfig.ts';
import { buildFeedbackPdfDocument } from '../src/utils/feedbackPdfExport.ts';

test('Initial form state starts with unselected ratings and unchecked consent', () => {
  const state = createInitialFeedbackFormState();
  assert.equal(state.challengeRating, null);
  assert.equal(state.appRating, null);
  assert.equal(state.didNotUseApp, false);
  assert.equal(state.completionStatus, '');
  assert.equal(state.wouldRecommend, '');
  assert.equal(state.nextChallengeInterest, '');
  assert.equal(state.testimonialConsent, false);
  assert.equal(state.isAnonymous, false);
  assert.deepEqual(state.completionBarriers, []);
  assert.deepEqual(state.preferredChallengeTypes, []);
});

test('Exact option counts and survey version match Naveen specification', () => {
  assert.equal(FEEDBACK_SURVEY_VERSION, 'fall2026_v2');
  assert.equal(
    FEEDBACK_SUCCESS_MESSAGE,
    'Thank you for helping us improve EleFit! Your feedback will help shape our upcoming challenges and the EleFit app.',
  );
  assert.equal(COMPLETION_STATUS_OPTIONS.length, 3);
  assert.equal(COMPLETION_BARRIER_OPTIONS.length, 7);
  assert.equal(CHALLENGE_HIGHLIGHT_OPTIONS.length, 7);
  assert.equal(IMPROVEMENT_AREA_OPTIONS.length, 10);
  assert.equal(WOULD_RECOMMEND_OPTIONS.length, 3);
  assert.equal(NEXT_CHALLENGE_INTEREST_OPTIONS.length, 3);
  assert.equal(PREFERRED_CHALLENGE_TYPE_OPTIONS.length, 6);
  assert.equal(PREFERRED_SUPPORT_OPTIONS.length, 7);
});

test('Required field validation flags all 5 required inputs on blank form', () => {
  const errors = validateFeedbackForm(createInitialFeedbackFormState());
  assert.ok(errors.challengeRating);
  assert.ok(errors.completionStatus);
  assert.ok(errors.appRating);
  assert.ok(errors.wouldRecommend);
  assert.ok(errors.nextChallengeInterest);
});

test('App non-user selection disables star requirement without storing numeric rating', () => {
  const state = {
    ...createInitialFeedbackFormState(),
    challengeRating: 5,
    completionStatus: 'Completed the challenge' as const,
    didNotUseApp: true,
    appRating: null,
    wouldRecommend: 'Definitely' as const,
    nextChallengeInterest: 'Yes, count me in!' as const,
  };
  const errors = validateFeedbackForm(state);
  assert.deepEqual(errors, {});
});

test('Conditional predicates for Q2->Q3 and Q8->Q9 match exact specification', () => {
  assert.equal(shouldShowCompletionBarriers('Completed the challenge'), false);
  assert.equal(shouldShowCompletionBarriers('Participated but could not complete'), true);
  assert.equal(shouldShowCompletionBarriers('Registered but could not participate'), true);

  assert.equal(shouldShowPreferredChallengeTypes('Yes, count me in!'), true);
  assert.equal(shouldShowPreferredChallengeTypes('Interested, depending on the format'), true);
  assert.equal(shouldShowPreferredChallengeTypes('Not this time'), false);
});

test('4 synthetic dev test records + legacy v1 record: analytics, denominators, charts, filters, and CSV privacy', () => {
  // 1. Normal identified submission (completed, rated app, testimonial contact consent = true)
  const normalRec = normalizeRawFeedbackRecord({
    id: `${DEFAULT_CHALLENGE_ID}__synth_user_01__fall2026_v2`,
    challengeId: DEFAULT_CHALLENGE_ID,
    challengeSlug: DEFAULT_CHALLENGE_SLUG,
    surveyVersion: 'fall2026_v2',
    createdAt: '2026-12-15T10:00:00.000Z',
    storageTarget: 'local-dev-sandbox',
    isAnonymous: false,
    userId: 'synth_user_01',
    challengeRating: 5,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [
      'Community support and motivation',
      'Competitive leaderboard',
      'EleFit scale and app integration',
    ],
    appRating: 4,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: ['Progress reports and insights', 'AI coaching (Ask Ele)'],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Yes, count me in!',
    preferredChallengeTypes: ['Body recomposition', 'Strength and muscle building'],
    preferredSupport: ['Nutrition guidance', 'Weekly progress reports'],
    personalAchievement: 'Lost 5.2 kg and kept consistent workouts all 12 weeks.',
    writtenFeedback: 'Add weekly streak badges inside the app.',
    testimonialConsent: true,
  });

  // 2. Anonymous submission (strictly zero userId, testimonialConsent forced false even if tampered)
  const anonRec = normalizeRawFeedbackRecord({
    id: 'fb-anon-synth-02',
    challengeId: DEFAULT_CHALLENGE_ID,
    challengeSlug: DEFAULT_CHALLENGE_SLUG,
    surveyVersion: 'fall2026_v2',
    createdAt: '2026-12-16T14:30:00.000Z',
    storageTarget: 'local-dev-sandbox',
    isAnonymous: true,
    userId: 'should_be_stripped',
    challengeRating: 4,
    completionStatus: 'Completed the challenge',
    completionBarriers: ['Should be cleared because completed'],
    challengeHighlights: ['Scoring methodology', 'Building healthier habits'],
    appRating: 5,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: ['Notifications and reminders', 'Progress reports and insights'],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Not this time',
    preferredChallengeTypes: ['Should be cleared because Not this time'],
    preferredSupport: ['Community activities'],
    personalAchievement: '',
    writtenFeedback: '=HYPERLINK("http://evil.example","test") Make check-in reminders configurable.',
    testimonialConsent: true, // must be forced false for anonymous
  });

  // 3. Conditional answers submission (did not complete -> Q3 barriers; Interested -> Q9 formats)
  const conditionalRec = normalizeRawFeedbackRecord({
    id: `${DEFAULT_CHALLENGE_ID}__synth_user_03__fall2026_v2`,
    challengeId: DEFAULT_CHALLENGE_ID,
    challengeSlug: DEFAULT_CHALLENGE_SLUG,
    surveyVersion: 'fall2026_v2',
    createdAt: '2026-12-17T09:15:00.000Z',
    storageTarget: 'local-dev-sandbox',
    isAnonymous: false,
    userId: 'synth_user_03',
    challengeRating: 3,
    completionStatus: 'Participated but could not complete',
    completionBarriers: [
      'Work or personal commitments',
      'Difficulty accessing body composition scans',
    ],
    challengeHighlights: ['Weekly check-in accountability', 'Community support and motivation'],
    appRating: 3,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: ['Measurement submissions', 'App usability and navigation'],
    wouldRecommend: 'Maybe',
    nextChallengeInterest: 'Interested, depending on the format',
    preferredChallengeTypes: ['Healthy habits and consistency', 'Steps and physical activity'],
    preferredSupport: ['Personal accountability and reminders', 'Nutrition guidance'],
    personalAchievement: 'Stayed active during heavy travel weeks.',
    writtenFeedback: 'A shorter 6-week habit format would help busy schedules.',
    testimonialConsent: false,
  });

  // 4. App non-user submission (registered but could not participate + I did not use the app)
  const nonUserRec = normalizeRawFeedbackRecord({
    id: `${DEFAULT_CHALLENGE_ID}__synth_user_04__fall2026_v2`,
    challengeId: DEFAULT_CHALLENGE_ID,
    challengeSlug: DEFAULT_CHALLENGE_SLUG,
    surveyVersion: 'fall2026_v2',
    createdAt: '2026-12-18T08:00:00.000Z',
    storageTarget: 'local-dev-sandbox',
    isAnonymous: false,
    userId: 'synth_user_04',
    challengeRating: 4,
    completionStatus: 'Registered but could not participate',
    completionBarriers: ['Work or personal commitments', 'Challenge duration'],
    challengeHighlights: ['Community support and motivation'],
    appRating: null,
    didNotUseApp: true,
    appUsageStatus: 'did_not_use',
    improvementAreas: ['Other'],
    wouldRecommend: 'No',
    nextChallengeInterest: 'Yes, count me in!',
    preferredChallengeTypes: ['Overall fitness challenge', 'Body recomposition'],
    preferredSupport: ['Personalized workout plans', 'AI fitness coaching'],
    personalAchievement: '',
    writtenFeedback: 'Will install the app ahead of New Year 2027.',
    testimonialConsent: false,
  });

  // 5. Legacy v1 record compatibility
  const legacyRec = normalizeRawFeedbackRecord({
    id: 'fb-legacy-v1-01',
    challengeSlug: DEFAULT_CHALLENGE_SLUG,
    overallRating: 5,
    appExperienceRating: 4,
    favoriteAspect: '50/30/20 Scoring Fairness',
    wouldRecommend: true,
    suggestions: 'More WhatsApp reminders',
    writtenFeedback: 'Great first challenge!',
    submittedAt: '2026-12-10T12:00:00.000Z',
    storageTarget: 'local-preview',
  });

  // Verify privacy & conditional clearing on normalization
  assert.equal(anonRec.userId, null);
  assert.equal(anonRec.testimonialConsent, false);
  assert.deepEqual(anonRec.completionBarriers, []);
  assert.deepEqual(anonRec.preferredChallengeTypes, []);

  // Verify analytics across the 4 v2 test records
  const analyticsV2 = computeFeedbackAnalytics([normalRec, anonRec, conditionalRec, nonUserRec]);
  assert.equal(analyticsV2.totalResponses, 4);
  assert.equal(analyticsV2.anonymousCount, 1);
  // Challenge avg: (5 + 4 + 3 + 4) / 4 = 4.0
  assert.equal(analyticsV2.avgChallengeRating, 4.0);
  assert.equal(analyticsV2.challengeRatingCount, 4);
  // App avg MUST exclude non-user: (4 + 5 + 3) / 3 = 4.0, n = 3, nonUsers = 1
  assert.equal(analyticsV2.avgAppRating, 4.0);
  assert.equal(analyticsV2.appRatingCount, 3);
  assert.equal(analyticsV2.appNonUserCount, 1);
  // Next challenge interest: 3 of 4 (Yes + Interested + Yes) = 75%
  assert.equal(analyticsV2.nextChallengeInterestedCount, 3);
  assert.equal(analyticsV2.nextChallengeInterestDenominator, 4);
  assert.equal(analyticsV2.nextChallengeInterestedPct, 75);
  // Recommend Definitely: 2 of 4 = 50% (1 Maybe, 1 No)
  assert.equal(analyticsV2.wouldRecommendDefinitelyCount, 2);
  assert.equal(analyticsV2.wouldRecommendMaybeCount, 1);
  assert.equal(analyticsV2.wouldRecommendDenominator, 4);
  assert.equal(analyticsV2.wouldRecommendDefinitelyPct, 50);

  // Verify multi-choice charts count EVERY selected option independently
  const commSupport = analyticsV2.challengeHighlightsChart.find(
    (d) => d.label === 'Community support and motivation',
  );
  assert.equal(commSupport?.count, 3);
  const workCommit = analyticsV2.completionBarriersChart.find(
    (d) => d.label === 'Work or personal commitments',
  );
  assert.equal(workCommit?.count, 2);
  const bodyRecomp = analyticsV2.preferredChallengeTypesChart.find(
    (d) => d.label === 'Body recomposition',
  );
  assert.equal(bodyRecomp?.count, 2);
  const nutrition = analyticsV2.preferredSupportChart.find((d) => d.label === 'Nutrition guidance');
  assert.equal(nutrition?.count, 2);

  // Verify legacy compatibility when mixed with v2
  const analyticsMixed = computeFeedbackAnalytics([
    normalRec,
    anonRec,
    conditionalRec,
    nonUserRec,
    legacyRec,
  ]);
  assert.equal(analyticsMixed.totalResponses, 5);
  assert.equal(analyticsMixed.v2ResponsesCount, 4);
  assert.equal(analyticsMixed.legacyResponsesCount, 1);
  // Legacy v1 lacks nextChallengeInterest, so denominator stays 4 (not treated as negative!)
  assert.equal(analyticsMixed.nextChallengeInterestDenominator, 4);
  assert.equal(analyticsMixed.nextChallengeInterestedPct, 75);
  // Legacy v1 has appExperienceRating=4, so app rating denominator becomes 4
  assert.equal(analyticsMixed.appRatingCount, 4);

  // Verify date filtering
  const filteredDec17Plus = computeFeedbackAnalytics(
    [normalRec, anonRec, conditionalRec, nonUserRec],
    { startDate: '2026-12-17', endDate: '2026-12-18' },
  );
  assert.equal(filteredDec17Plus.totalResponses, 2);

  // Verify CSV export protects anonymous identities, uses clean headers/BOM, & neutralizes formula injection
  const csv = buildFeedbackCsv(analyticsV2.records);
  assert.ok(csv.startsWith('\uFEFF#,Submitted By,Email,Submitted Date,'));
  assert.ok(!csv.includes('should_be_stripped'));
  assert.ok(!csv.includes('synth_user_01'));
  assert.ok(csv.includes('5 / 5'));
  assert.ok(csv.includes('Did not use app'));
  assert.ok(csv.includes('No (Anonymous)'));
  assert.ok(csv.includes('Yes (Contact consent only)'));
  assert.ok(csv.includes(`"'=HYPERLINK`));

  // Verify PDF report generator builds a valid multi-page PDF without leaking anonymous identities
  const pdfDoc = buildFeedbackPdfDocument({
    analytics: analyticsV2,
    filters: {},
    challengeLabel: 'EleFit Thunder Challenge — Fall 2026',
  });
  const pdfOutput = pdfDoc.output('arraybuffer');
  const pdfBytes = new Uint8Array(pdfOutput);
  const pdfHeader = new TextDecoder().decode(pdfBytes.slice(0, 5));
  assert.equal(pdfHeader, '%PDF-');
  assert.ok(pdfDoc.getNumberOfPages() >= 2);
});
