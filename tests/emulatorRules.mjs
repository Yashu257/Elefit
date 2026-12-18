import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  getIdTokenResult,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-elefit-dev';
const AUTH_EMULATOR = 'http://127.0.0.1:9099';
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const CHALLENGE_ID = 'ELBIyxIT0X3bGJC8Pzu9';
const CHALLENGE_SLUG = 'thunder-fall-2026';
const SURVEY_VERSION = 'fall2026_v2';

// Clear emulator state cleanly before testing so results are deterministic
await fetch(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/accounts`, { method: 'DELETE' });
await fetch(
  `http://${FIRESTORE_HOST}:${FIRESTORE_PORT}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
  { method: 'DELETE' },
);

const app = initializeApp({
  apiKey: 'demo-api-key',
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
});

const auth = getAuth(app);
connectAuthEmulator(auth, AUTH_EMULATOR, { disableWarnings: true });
const db = getFirestore(app);
connectFirestoreEmulator(db, FIRESTORE_HOST, FIRESTORE_PORT);

async function expectPermissionDenied(label, fn) {
  try {
    await fn();
    throw new Error(`EXPECTED permission-denied for "${label}", but operation SUCCEEDED!`);
  } catch (err) {
    const code = err?.code || '';
    assert.equal(
      code,
      'permission-denied',
      `Expected permission-denied for "${label}", got: ${code} (${err?.message})`,
    );
    console.log(`PASS [DENIED as expected]: ${label}`);
  }
}

async function setAdminCustomClaim(uid) {
  const res = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner',
      },
      body: JSON.stringify({
        localId: uid,
        customAttributes: JSON.stringify({ admin: true, role: 'admin' }),
      }),
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to set admin custom claim: ${res.status} ${await res.text()}`);
  }
}

async function createSyntheticUser(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const uid = cred.user.uid;
  await signOut(auth);
  return uid;
}

console.log('=== 1. Creating synthetic Auth Emulator accounts (demo-elefit-dev) ===');
const adminUid = await createSyntheticUser('admin-qa@elefit-dev.local', 'EleFitDevAdmin!2026');
await setAdminCustomClaim(adminUid);
const uid1 = await createSyntheticUser('participant1-qa@elefit-dev.local', 'EleFitDevUser!2026');
const uid2 = await createSyntheticUser('participant2-qa@elefit-dev.local', 'EleFitDevUser!2026');
const uid3 = await createSyntheticUser('participant3-qa@elefit-dev.local', 'EleFitDevUser!2026');
const uid4 = await createSyntheticUser('participant4-qa@elefit-dev.local', 'EleFitDevUser!2026');
const uid5 = await createSyntheticUser('participant5-qa@elefit-dev.local', 'EleFitDevUser!2026');
console.log('Created 1 synthetic Admin + 5 synthetic Participants in Auth Emulator.');

// Seed minimal user role docs in Firestore Emulator (as Admin) for profile resolution
await signInWithEmailAndPassword(auth, 'admin-qa@elefit-dev.local', 'EleFitDevAdmin!2026');
const adminToken = await getIdTokenResult(auth.currentUser, true);
assert.equal(adminToken.claims.admin, true, 'Admin custom claim must be true');
await setDoc(doc(db, 'users', adminUid), {
  firstName: 'QA Admin',
  role: 'admin',
  isAdmin: true,
});
await setDoc(doc(db, 'users', uid5), {
  firstName: 'Synthetic Participant 5',
  role: 'participant',
});
await signOut(auth);

console.log('\n=== 2. Testing Unauthenticated Access Restrictions ===');
await expectPermissionDenied('Unauthenticated read of challengeFeedback', () =>
  getDocs(collection(db, 'challengeFeedback')),
);
await expectPermissionDenied('Unauthenticated create in challengeFeedback', () =>
  addDoc(collection(db, 'challengeFeedback'), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: serverTimestamp(),
    isAnonymous: true,
    userId: null,
    challengeRating: 5,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 5,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Yes, count me in!',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: false,
  }),
);

console.log('\n=== 3. Creating Record #1 (Normal Identified Submission) + Duplicate & Read Tests ===');
await signInWithEmailAndPassword(auth, 'participant1-qa@elefit-dev.local', 'EleFitDevUser!2026');
const normalDocId = `${CHALLENGE_ID}__${uid1}__${SURVEY_VERSION}`;
await setDoc(doc(db, 'challengeFeedback', normalDocId), {
  challengeId: CHALLENGE_ID,
  challengeSlug: CHALLENGE_SLUG,
  surveyVersion: SURVEY_VERSION,
  createdAt: serverTimestamp(),
  isAnonymous: false,
  userId: uid1,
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
  personalAchievement: 'Completed all 12 weeks and reduced body fat steadily.',
  writtenFeedback: 'Weekly streak milestones inside the app would be motivating.',
  testimonialConsent: true,
});
console.log(`PASS [CREATED]: Record #1 (Normal Identified) -> ${normalDocId}`);

// Server-side duplicate submission check
await expectPermissionDenied('Participant duplicate submission on same deterministic doc ID', () =>
  setDoc(doc(db, 'challengeFeedback', normalDocId), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: serverTimestamp(),
    isAnonymous: false,
    userId: uid1,
    challengeRating: 4,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 4,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Yes, count me in!',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: 'Duplicate attempt',
    testimonialConsent: false,
  }),
);

// Non-anonymous submission with random doc ID must be rejected
await expectPermissionDenied('Identified submission attempting bypass via random doc ID', () =>
  addDoc(collection(db, 'challengeFeedback'), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: serverTimestamp(),
    isAnonymous: false,
    userId: uid1,
    challengeRating: 5,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 5,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Yes, count me in!',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: false,
  }),
);

// Participant cannot read challengeFeedback
await expectPermissionDenied('Participant attempting to list challengeFeedback', () =>
  getDocs(collection(db, 'challengeFeedback')),
);
await expectPermissionDenied('Participant attempting to read single feedback doc', () =>
  getDoc(doc(db, 'challengeFeedback', normalDocId)),
);
await signOut(auth);

console.log('\n=== 4. Schema & Privacy Rules Enforcement + Record #2 (Anonymous Submission) ===');
await signInWithEmailAndPassword(auth, 'participant2-qa@elefit-dev.local', 'EleFitDevUser!2026');

// Invalid anonymous payloads MUST be rejected
await expectPermissionDenied('Anonymous submission attempting to attach userId', () =>
  addDoc(collection(db, 'challengeFeedback'), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: serverTimestamp(),
    isAnonymous: true,
    userId: uid2,
    challengeRating: 4,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 5,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Not this time',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: false,
  }),
);

await expectPermissionDenied('Anonymous submission attempting testimonialConsent=true', () =>
  addDoc(collection(db, 'challengeFeedback'), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: serverTimestamp(),
    isAnonymous: true,
    userId: null,
    challengeRating: 4,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 5,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Not this time',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: true,
  }),
);

await expectPermissionDenied('Payload attempting forbidden extra field (email / scan photo)', () =>
  addDoc(collection(db, 'challengeFeedback'), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: serverTimestamp(),
    isAnonymous: true,
    userId: null,
    email: 'leak@example.com',
    challengeRating: 4,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 5,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Not this time',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: false,
  }),
);

await expectPermissionDenied('Payload attempting forged client timestamp instead of serverTimestamp()', () =>
  addDoc(collection(db, 'challengeFeedback'), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: Timestamp.fromDate(new Date('2025-01-01T00:00:00Z')),
    isAnonymous: true,
    userId: null,
    challengeRating: 4,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 5,
    didNotUseApp: false,
    appUsageStatus: 'used',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Not this time',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: false,
  }),
);

await expectPermissionDenied('Payload attempting didNotUseApp=true with numeric appRating=0', () =>
  addDoc(collection(db, 'challengeFeedback'), {
    challengeId: CHALLENGE_ID,
    challengeSlug: CHALLENGE_SLUG,
    surveyVersion: SURVEY_VERSION,
    createdAt: serverTimestamp(),
    isAnonymous: true,
    userId: null,
    challengeRating: 4,
    completionStatus: 'Completed the challenge',
    completionBarriers: [],
    challengeHighlights: [],
    appRating: 0,
    didNotUseApp: true,
    appUsageStatus: 'did_not_use',
    improvementAreas: [],
    wouldRecommend: 'Definitely',
    nextChallengeInterest: 'Not this time',
    preferredChallengeTypes: [],
    preferredSupport: [],
    personalAchievement: '',
    writtenFeedback: '',
    testimonialConsent: false,
  }),
);

// Valid Anonymous Submission (#2)
const anonRef = await addDoc(collection(db, 'challengeFeedback'), {
  challengeId: CHALLENGE_ID,
  challengeSlug: CHALLENGE_SLUG,
  surveyVersion: SURVEY_VERSION,
  createdAt: serverTimestamp(),
  isAnonymous: true,
  userId: null,
  challengeRating: 4,
  completionStatus: 'Completed the challenge',
  completionBarriers: [],
  challengeHighlights: ['Scoring methodology', 'Building healthier habits'],
  appRating: 5,
  didNotUseApp: false,
  appUsageStatus: 'used',
  improvementAreas: ['Notifications and reminders', 'Progress reports and insights'],
  wouldRecommend: 'Definitely',
  nextChallengeInterest: 'Not this time',
  preferredChallengeTypes: [],
  preferredSupport: ['Community activities'],
  personalAchievement: 'Maintained clean nutrition habits across busy work weeks.',
  writtenFeedback: 'Allow customizing check-in reminder days and times.',
  testimonialConsent: false,
});
assert.ok(!anonRef.id.includes(uid2), 'Anonymous doc ID must not include participant UID');
console.log(`PASS [CREATED]: Record #2 (Anonymous) -> ${anonRef.id}`);
await signOut(auth);

console.log('\n=== 5. Creating Record #3 (Conditional Q3 + Q9 Submission) ===');
await signInWithEmailAndPassword(auth, 'participant3-qa@elefit-dev.local', 'EleFitDevUser!2026');
const condDocId = `${CHALLENGE_ID}__${uid3}__${SURVEY_VERSION}`;
await setDoc(doc(db, 'challengeFeedback', condDocId), {
  challengeId: CHALLENGE_ID,
  challengeSlug: CHALLENGE_SLUG,
  surveyVersion: SURVEY_VERSION,
  createdAt: serverTimestamp(),
  isAnonymous: false,
  userId: uid3,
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
  writtenFeedback: 'A shorter 6-week consistency track would help during busy travel quarters.',
  testimonialConsent: false,
});
console.log(`PASS [CREATED]: Record #3 (Conditional Q3+Q9) -> ${condDocId}`);
await signOut(auth);

console.log('\n=== 6. Creating Record #4 (App Non-User Submission) ===');
await signInWithEmailAndPassword(auth, 'participant4-qa@elefit-dev.local', 'EleFitDevUser!2026');
const nonUserDocId = `${CHALLENGE_ID}__${uid4}__${SURVEY_VERSION}`;
await setDoc(doc(db, 'challengeFeedback', nonUserDocId), {
  challengeId: CHALLENGE_ID,
  challengeSlug: CHALLENGE_SLUG,
  surveyVersion: SURVEY_VERSION,
  createdAt: serverTimestamp(),
  isAnonymous: false,
  userId: uid4,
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
  writtenFeedback: 'Planning to set up the EleFit app ahead of New Year 2027.',
  testimonialConsent: false,
});
console.log(`PASS [CREATED]: Record #4 (App Non-User) -> ${nonUserDocId}`);
await signOut(auth);

console.log('\n=== 7. Verifying Authorized Admin Read & Anonymous Privacy ===');
await signInWithEmailAndPassword(auth, 'admin-qa@elefit-dev.local', 'EleFitDevAdmin!2026');
const allSnap = await getDocs(collection(db, 'challengeFeedback'));
assert.equal(allSnap.size, 4, 'Admin must read exactly 4 synthetic development test records');

const docsSummary = allSnap.docs.map((d) => {
  const data = d.data();
  if (data.isAnonymous) {
    assert.equal(data.userId, null, 'Stored anonymous record must have userId: null');
    assert.equal(data.testimonialConsent, false, 'Stored anonymous record must have testimonialConsent: false');
    assert.ok(!('email' in data) && !('name' in data), 'No PII allowed on anonymous record');
  }
  return {
    id: d.id,
    isAnonymous: data.isAnonymous,
    userId: data.userId,
    surveyVersion: data.surveyVersion,
    challengeRating: data.challengeRating,
    appRating: data.appRating,
    didNotUseApp: data.didNotUseApp,
    appUsageStatus: data.appUsageStatus,
    completionStatus: data.completionStatus,
    completionBarriers: data.completionBarriers,
    nextChallengeInterest: data.nextChallengeInterest,
    preferredChallengeTypes: data.preferredChallengeTypes,
    testimonialConsent: data.testimonialConsent,
    hasServerTimestamp: Boolean(data.createdAt?.toDate),
  };
});

console.log('PASS [ADMIN READ]: 4 synthetic records verified in Firestore Emulator:');
console.log(JSON.stringify(docsSummary, null, 2));
await signOut(auth);
process.exit(0);
