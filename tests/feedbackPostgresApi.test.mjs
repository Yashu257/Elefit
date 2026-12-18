import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signOut,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getFirestore,
  setDoc,
} from 'firebase/firestore';

// Configure strict local development emulator + local PostgreSQL environment
process.env.DATABASE_URL =
  process.env.DATABASE_URL || `postgres://${process.env.USER || 'user'}@127.0.0.1:5432/elefit_feedback_dev`;
process.env.DATABASE_SSL = 'false';
process.env.FIREBASE_PROJECT_ID = 'demo-elefit-dev';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FEEDBACK_HASH_SALT = 'dev-only-test-hmac-salt-minimum-32-chars-2026!';
process.env.ALLOWED_ORIGINS = 'http://127.0.0.1:5174';

const { closePool, getPool, initDatabaseSchema } = await import('../server/db/pool.mjs');
const { createAppServer } = await import('../server/index.mjs');

const CHALLENGE_ID = 'ELBIyxIT0X3bGJC8Pzu9';
const CHALLENGE_SLUG = 'thunder-fall-2026';
const SURVEY_VERSION = 'fall2026_v2';
const PROJECT_ID = 'demo-elefit-dev';

// Clear local Firebase Auth & Firestore Emulators + PostgreSQL dev tables
await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT_ID}/accounts`, {
  method: 'DELETE',
});
await fetch(
  `http://127.0.0.1:8080/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
  { method: 'DELETE' },
);

await initDatabaseSchema();
const pool = getPool();
await pool.query('TRUNCATE TABLE challenge_feedback, challenge_feedback_receipts');

// Start real backend HTTP server on ephemeral port
const server = createAppServer();
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();
const API_BASE = `http://127.0.0.1:${port}`;

// Connect Firebase SDK to local emulators
const fbApp = initializeApp({ apiKey: 'demo-api-key', projectId: PROJECT_ID });
const auth = getAuth(fbApp);
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const db = getFirestore(fbApp);
connectFirestoreEmulator(db, '127.0.0.1', 8080);

async function createUserAndGetToken(email, userDocData = null) {
  const cred = await createUserWithEmailAndPassword(auth, email, 'EleFitDev!2026');
  if (userDocData) {
    await setDoc(doc(db, 'users', cred.user.uid), userDocData);
  }
  const token = await cred.user.getIdToken();
  const uid = cred.user.uid;
  await signOut(auth);
  return { uid, token };
}

async function apiFetch(pathname, { method = 'GET', token = null, body = undefined } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_BASE}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

try {
  console.log('=== 1. Health Check & Schema Verification ===');
  const health = await apiFetch('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.database.connected, true);
  console.log('PASS: /api/health reports database connected');

  // Verify receipts table has NO user_id, NO foreign keys, and NO timestamp column
  const receiptCols = await pool.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'challenge_feedback_receipts' ORDER BY column_name`,
  );
  assert.deepEqual(
    receiptCols.rows.map((r) => r.column_name),
    ['challenge_id', 'dedupe_key', 'survey_version'],
    'challenge_feedback_receipts must contain ONLY dedupe_key, challenge_id, survey_version',
  );
  const receiptFks = await pool.query(
    `SELECT constraint_name FROM information_schema.table_constraints WHERE table_name = 'challenge_feedback_receipts' AND constraint_type = 'FOREIGN KEY'`,
  );
  assert.equal(receiptFks.rows.length, 0, 'challenge_feedback_receipts must have ZERO foreign keys');
  console.log('PASS: challenge_feedback_receipts is unlinkable (no user_id, no FK, no timestamp)');

  console.log('\n=== 2. Creating Synthetic Emulator Accounts (Production users/{uid} Admin Model) ===');
  const adminFlagUser = await createUserAndGetToken('admin-flag@elefit-dev.local', {
    isAdmin: true,
  });
  const superAdminUser = await createUserAndGetToken('superadmin-role@elefit-dev.local', {
    role: 'superAdmin',
  });
  const p1 = await createUserAndGetToken('p1@elefit-dev.local', {
    role: 'participant',
    firstName: 'Aarav',
    lastName: 'Sharma',
    email: 'aarav.qa@elefit-dev.local',
  });
  const p2 = await createUserAndGetToken('p2@elefit-dev.local', {
    role: 'participant',
    name: 'Hidden Anonymous Identity',
    email: 'hidden.anon@elefit-dev.local',
  });
  const p3 = await createUserAndGetToken('p3@elefit-dev.local', {
    role: 'participant',
    name: 'Meera Nair',
    email: 'meera.qa@elefit-dev.local',
  });
  // p4 intentionally has NO name or email to test "Profile unavailable" fallback
  const p4 = await createUserAndGetToken('p4@elefit-dev.local', { role: 'participant' });
  console.log('PASS: Created 2 admin accounts (isAdmin flag + superAdmin role) and 4 participants');

  console.log('\n=== 3. Unauthenticated & Validation Checks ===');
  assert.equal((await apiFetch('/api/feedback', { method: 'POST', body: {} })).status, 400);
  // Unauthenticated identified submission MUST still return 401
  assert.equal(
    (
      await apiFetch('/api/feedback', {
        method: 'POST',
        body: {
          challengeId: CHALLENGE_ID,
          challengeSlug: CHALLENGE_SLUG,
          surveyVersion: SURVEY_VERSION,
          isAnonymous: false,
          challengeRating: 5,
          completionStatus: 'Completed the challenge',
          completionBarriers: [],
          challengeHighlights: [],
          didNotUseApp: false,
          appRating: 5,
          improvementAreas: [],
          wouldRecommend: 'Definitely',
          nextChallengeInterest: 'Not this time',
          preferredChallengeTypes: [],
          preferredSupport: [],
        },
      })
    ).status,
    401,
  );
  // Unauthenticated anonymous submission MUST succeed (201) with userId=null
  const anonGuest = await apiFetch('/api/feedback', {
    method: 'POST',
    body: {
      challengeId: CHALLENGE_ID,
      challengeSlug: CHALLENGE_SLUG,
      surveyVersion: SURVEY_VERSION,
      isAnonymous: true,
      challengeRating: 5,
      completionStatus: 'Completed the challenge',
      completionBarriers: [],
      challengeHighlights: ['Community support and motivation'],
      didNotUseApp: true,
      appRating: null,
      improvementAreas: [],
      wouldRecommend: 'Definitely',
      nextChallengeInterest: 'Yes, count me in!',
      preferredChallengeTypes: ['Body recomposition'],
      preferredSupport: ['Nutrition guidance'],
      personalAchievement: 'Logged-out guest submission test.',
      writtenFeedback: '',
      testimonialConsent: false,
    },
  });
  assert.equal(anonGuest.status, 201);
  assert.equal(anonGuest.json.isAnonymous, true);
  assert.equal(anonGuest.json.userId, null);
  assert.equal(anonGuest.json.testimonialConsent, false);
  assert.ok(anonGuest.json.firestoreDocId.startsWith('anon_'));
  await pool.query('TRUNCATE TABLE challenge_feedback, challenge_feedback_receipts');

  assert.equal((await apiFetch('/api/admin/feedback')).status, 401);
  assert.equal((await apiFetch('/api/admin/feedback/export?format=csv')).status, 401);
  console.log('PASS: Unauthenticated identified/admin return 401; unauthenticated anonymous returns 201');

  // Invalid payloads
  assert.equal(
    (
      await apiFetch('/api/feedback', {
        method: 'POST',
        token: p1.token,
        body: { challengeId: CHALLENGE_ID, challengeSlug: CHALLENGE_SLUG, surveyVersion: SURVEY_VERSION },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await apiFetch('/api/feedback', {
        method: 'POST',
        token: p1.token,
        body: {
          challengeId: CHALLENGE_ID,
          challengeSlug: CHALLENGE_SLUG,
          surveyVersion: SURVEY_VERSION,
          isAnonymous: false,
          challengeRating: 5,
          completionStatus: 'Completed the challenge',
          completionBarriers: ['Lack of motivation'], // forbidden when completed
          challengeHighlights: [],
          didNotUseApp: false,
          appRating: 4,
          improvementAreas: [],
          wouldRecommend: 'Definitely',
          nextChallengeInterest: 'Not this time',
          preferredChallengeTypes: [],
          preferredSupport: [],
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await apiFetch('/api/feedback', {
        method: 'POST',
        token: p1.token,
        body: {
          challengeId: CHALLENGE_ID,
          challengeSlug: CHALLENGE_SLUG,
          surveyVersion: SURVEY_VERSION,
          isAnonymous: false,
          challengeRating: 5,
          completionStatus: 'Completed the challenge',
          completionBarriers: [],
          challengeHighlights: [],
          didNotUseApp: true,
          appRating: 0, // must be null when didNotUseApp=true
          improvementAreas: [],
          wouldRecommend: 'Definitely',
          nextChallengeInterest: 'Not this time',
          preferredChallengeTypes: [],
          preferredSupport: [],
        },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await apiFetch('/api/feedback', {
        method: 'POST',
        token: p1.token,
        body: {
          challengeId: CHALLENGE_ID,
          challengeSlug: CHALLENGE_SLUG,
          surveyVersion: SURVEY_VERSION,
          isAnonymous: true,
          challengeRating: 4,
          completionStatus: 'Completed the challenge',
          completionBarriers: [],
          challengeHighlights: [],
          didNotUseApp: false,
          appRating: 5,
          improvementAreas: [],
          wouldRecommend: 'Definitely',
          nextChallengeInterest: 'Not this time',
          preferredChallengeTypes: [],
          preferredSupport: [],
          testimonialConsent: true, // forbidden when anonymous
        },
      })
    ).status,
    400,
  );
  console.log('PASS: Invalid / inconsistent payloads return 400');

  console.log('\n=== 4. Submitting 4 Synthetic Feedback Records + Duplicate Prevention ===');
  // #1 Normal Identified (with tampered userId in body — server MUST ignore it and use p1.uid!)
  const r1 = await apiFetch('/api/feedback', {
    method: 'POST',
    token: p1.token,
    body: {
      userId: 'FORGED_ATTACKER_UID',
      challengeId: CHALLENGE_ID,
      challengeSlug: CHALLENGE_SLUG,
      surveyVersion: SURVEY_VERSION,
      isAnonymous: false,
      challengeRating: 5,
      completionStatus: 'Completed the challenge',
      completionBarriers: [],
      challengeHighlights: ['Community support and motivation', 'Competitive leaderboard'],
      didNotUseApp: false,
      appRating: 4,
      improvementAreas: ['Progress reports and insights', 'AI coaching (Ask Ele)'],
      wouldRecommend: 'Definitely',
      nextChallengeInterest: 'Yes, count me in!',
      preferredChallengeTypes: ['Body recomposition', 'Strength and muscle building'],
      preferredSupport: ['Nutrition guidance', 'Weekly progress reports'],
      personalAchievement: 'Completed all 12 weeks with steady fat loss.',
      writtenFeedback: 'Weekly streak badges would be great.',
      testimonialConsent: true,
    },
  });
  assert.equal(r1.status, 201);
  assert.equal(r1.json.userId, p1.uid, 'Server must ignore forged frontend userId');
  assert.equal(r1.json.firestoreDocId, `${CHALLENGE_ID}__${p1.uid}__${SURVEY_VERSION}`);
  console.log('PASS: Record #1 (Normal Identified) saved; forged frontend userId ignored');

  // Duplicate identified submit -> 409 Conflict
  const r1Dup = await apiFetch('/api/feedback', {
    method: 'POST',
    token: p1.token,
    body: {
      challengeId: CHALLENGE_ID,
      challengeSlug: CHALLENGE_SLUG,
      surveyVersion: SURVEY_VERSION,
      isAnonymous: false,
      challengeRating: 5,
      completionStatus: 'Completed the challenge',
      completionBarriers: [],
      challengeHighlights: [],
      didNotUseApp: false,
      appRating: 5,
      improvementAreas: [],
      wouldRecommend: 'Definitely',
      nextChallengeInterest: 'Not this time',
      preferredChallengeTypes: [],
      preferredSupport: [],
    },
  });
  assert.equal(r1Dup.status, 409);
  console.log('PASS: Duplicate identified submission rejected with 409 Conflict');

  // #2 Anonymous submission (p2)
  const r2 = await apiFetch('/api/feedback', {
    method: 'POST',
    token: p2.token,
    body: {
      challengeId: CHALLENGE_ID,
      challengeSlug: CHALLENGE_SLUG,
      surveyVersion: SURVEY_VERSION,
      isAnonymous: true,
      challengeRating: 4,
      completionStatus: 'Completed the challenge',
      completionBarriers: [],
      challengeHighlights: ['Scoring methodology'],
      didNotUseApp: false,
      appRating: 5,
      improvementAreas: ['Notifications and reminders'],
      wouldRecommend: 'Definitely',
      nextChallengeInterest: 'Not this time',
      preferredChallengeTypes: [],
      preferredSupport: ['Community activities'],
      personalAchievement: '',
      writtenFeedback: '=HYPERLINK("http://evil.example","x") Allow custom reminder days.',
      testimonialConsent: false,
    },
  });
  assert.equal(r2.status, 201);
  assert.equal(r2.json.isAnonymous, true);
  assert.equal(r2.json.userId, null);
  assert.equal(r2.json.testimonialConsent, false);
  assert.ok(r2.json.firestoreDocId.startsWith('anon_'));
  assert.ok(!r2.json.firestoreDocId.includes(p2.uid));
  console.log('PASS: Record #2 (Anonymous) saved with user_id=NULL and random anon_ doc ID');

  // Duplicate anonymous submit from p2 -> 409 Conflict (blocked by unlinkable receipt table)
  const r2Dup = await apiFetch('/api/feedback', {
    method: 'POST',
    token: p2.token,
    body: {
      challengeId: CHALLENGE_ID,
      challengeSlug: CHALLENGE_SLUG,
      surveyVersion: SURVEY_VERSION,
      isAnonymous: true,
      challengeRating: 3,
      completionStatus: 'Completed the challenge',
      completionBarriers: [],
      challengeHighlights: [],
      didNotUseApp: false,
      appRating: 3,
      improvementAreas: [],
      wouldRecommend: 'Maybe',
      nextChallengeInterest: 'Not this time',
      preferredChallengeTypes: [],
      preferredSupport: [],
    },
  });
  assert.equal(r2Dup.status, 409);
  console.log('PASS: Duplicate anonymous submission rejected with 409 Conflict via unlinkable receipt');

  // #3 Conditional (Q3 + Q9)
  const r3 = await apiFetch('/api/feedback', {
    method: 'POST',
    token: p3.token,
    body: {
      challengeId: CHALLENGE_ID,
      challengeSlug: CHALLENGE_SLUG,
      surveyVersion: SURVEY_VERSION,
      isAnonymous: false,
      challengeRating: 3,
      completionStatus: 'Participated but could not complete',
      completionBarriers: ['Work or personal commitments', 'Difficulty accessing body composition scans'],
      challengeHighlights: ['Community support and motivation'],
      didNotUseApp: false,
      appRating: 3,
      improvementAreas: ['Measurement submissions'],
      wouldRecommend: 'Maybe',
      nextChallengeInterest: 'Interested, depending on the format',
      preferredChallengeTypes: ['Healthy habits and consistency', 'Steps and physical activity'],
      preferredSupport: ['Nutrition guidance'],
      personalAchievement: 'Stayed active during heavy travel.',
      writtenFeedback: 'Shorter 6-week consistency track.',
      testimonialConsent: false,
    },
  });
  assert.equal(r3.status, 201);
  console.log('PASS: Record #3 (Conditional Q3+Q9) saved');

  // #4 App Non-User
  const r4 = await apiFetch('/api/feedback', {
    method: 'POST',
    token: p4.token,
    body: {
      challengeId: CHALLENGE_ID,
      challengeSlug: CHALLENGE_SLUG,
      surveyVersion: SURVEY_VERSION,
      isAnonymous: false,
      challengeRating: 4,
      completionStatus: 'Registered but could not participate',
      completionBarriers: ['Work or personal commitments', 'Challenge duration'],
      challengeHighlights: ['Community support and motivation'],
      didNotUseApp: true,
      appRating: null,
      improvementAreas: ['Other'],
      wouldRecommend: 'No',
      nextChallengeInterest: 'Yes, count me in!',
      preferredChallengeTypes: ['Overall fitness challenge', 'Body recomposition'],
      preferredSupport: ['Personalized workout plans'],
      personalAchievement: '',
      writtenFeedback: 'Will install the app before New Year 2027.',
      testimonialConsent: false,
    },
  });
  assert.equal(r4.status, 201);
  assert.equal(r4.json.appRating, null);
  assert.equal(r4.json.didNotUseApp, true);
  assert.equal(r4.json.appUsageStatus, 'did_not_use');
  console.log('PASS: Record #4 (App Non-User) saved with app_rating=NULL');

  console.log('\n=== 5. Admin Authorization, Filtering & CSV/JSON Exports ===');
  // Non-admin participant -> 403 Forbidden
  assert.equal((await apiFetch('/api/admin/feedback', { token: p1.token })).status, 403);
  assert.equal(
    (await apiFetch('/api/admin/feedback/export?format=csv', { token: p1.token })).status,
    403,
  );
  assert.equal(
    (await apiFetch('/api/admin/feedback/export?format=json', { token: p1.token })).status,
    403,
  );
  console.log('PASS: Non-admin participant denied admin feedback & export (403 Forbidden)');

  // Admin via users/{uid}.isAdmin == true
  const adminRead1 = await apiFetch('/api/admin/feedback', { token: adminFlagUser.token });
  assert.equal(adminRead1.status, 200);
  assert.equal(adminRead1.json.records.length, 4);

  const rec1 = adminRead1.json.records.find((r) => r.userId === p1.uid);
  const rec2 = adminRead1.json.records.find((r) => r.isAnonymous === true);
  const rec3 = adminRead1.json.records.find((r) => r.userId === p3.uid);
  const rec4 = adminRead1.json.records.find((r) => r.userId === p4.uid);

  assert.equal(rec1.submitterName, 'Aarav Sharma');
  assert.equal(rec1.submitterEmail, 'aarav.qa@elefit-dev.local');
  assert.equal(rec3.submitterName, 'Meera Nair');
  assert.equal(rec3.submitterEmail, 'meera.qa@elefit-dev.local');
  assert.equal(rec2.submitterName, null, 'Anonymous submission must never resolve name');
  assert.equal(rec2.submitterEmail, null, 'Anonymous submission must never resolve email');
  assert.equal(rec4.submitterName, null, 'Missing profile must return null (UI shows Profile unavailable)');
  assert.equal(rec4.submitterEmail, null);

  // Admin via users/{uid}.role == 'superAdmin'
  const adminRead2 = await apiFetch('/api/admin/feedback', { token: superAdminUser.token });
  assert.equal(adminRead2.status, 200);
  assert.equal(adminRead2.json.records.length, 4);
  console.log('PASS: Both isAdmin=true and role=superAdmin read all 4 feedback records with accurate Submitted By profiles (200 OK)');

  // Date & challenge filtering
  const emptyFilter = await apiFetch('/api/admin/feedback?startDate=2027-01-01', {
    token: adminFlagUser.token,
  });
  assert.equal(emptyFilter.status, 200);
  assert.equal(emptyFilter.json.records.length, 0);

  const challengeFilter = await apiFetch(`/api/admin/feedback?challengeId=${CHALLENGE_ID}`, {
    token: adminFlagUser.token,
  });
  assert.equal(challengeFilter.status, 200);
  assert.equal(challengeFilter.json.records.length, 4);
  console.log('PASS: Challenge and date filters return exact expected counts');

  // CSV export checks
  const csvRes = await apiFetch('/api/admin/feedback/export?format=csv', {
    token: adminFlagUser.token,
  });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.headers.get('content-type')?.includes('text/csv'));
  assert.ok(!csvRes.text.includes(p1.uid), 'CSV must not leak identified UIDs');
  assert.ok(!csvRes.text.includes(p2.uid), 'CSV must not leak anonymous UIDs');
  assert.ok(!csvRes.text.includes(p4.uid), 'CSV must not leak missing-profile UIDs');
  assert.ok(!csvRes.text.includes('Hidden Anonymous Identity'), 'CSV must not leak anonymous name');
  assert.ok(!csvRes.text.includes('hidden.anon@elefit-dev.local'), 'CSV must not leak anonymous email');
  assert.ok(!csvRes.text.includes('FORGED_ATTACKER_UID'));
  assert.ok(csvRes.text.includes('Aarav Sharma'));
  assert.ok(csvRes.text.includes('aarav.qa@elefit-dev.local'));
  assert.ok(csvRes.text.includes('Meera Nair'));
  assert.ok(csvRes.text.includes('meera.qa@elefit-dev.local'));
  assert.ok(csvRes.text.includes('Profile unavailable'));
  assert.ok(csvRes.text.includes('Anonymous'));
  assert.ok(csvRes.text.includes('Did not use app'));
  assert.ok(csvRes.text.includes('No (Anonymous)'));
  assert.ok(csvRes.text.includes('Yes (Contact consent only)'));
  assert.ok(csvRes.text.includes(`"'=HYPERLINK`), 'CSV must neutralize formula injection');
  console.log('PASS: Admin CSV export verified (Submitted By Name/Email, Profile unavailable, Anonymous safe)');

  // JSON export checks (Firestore-migration ready)
  const jsonRes = await apiFetch('/api/admin/feedback/export?format=json', {
    token: adminFlagUser.token,
  });
  assert.equal(jsonRes.status, 200);
  assert.equal(jsonRes.json.targetFirestoreCollection, 'challengeFeedback');
  assert.equal(jsonRes.json.recordCount, 4);
  const exportedAnon = jsonRes.json.records.find((r) => r.document.isAnonymous === true);
  assert.equal(exportedAnon.document.userId, null);
  assert.equal(exportedAnon.submitterProfile, null);
  assert.equal(exportedAnon.document.testimonialConsent, false);
  const exportedP1 = jsonRes.json.records.find((r) => r.document.userId === p1.uid);
  assert.deepEqual(exportedP1.submitterProfile, {
    name: 'Aarav Sharma',
    email: 'aarav.qa@elefit-dev.local',
  });
  assert.ok(exportedAnon.firestoreDocId.startsWith('anon_'));
  assert.ok(!jsonRes.text.includes(p2.uid), 'JSON export must not leak anonymous UID');
  assert.ok(!jsonRes.text.includes('Hidden Anonymous Identity'), 'JSON export must not leak anonymous name');
  assert.ok(!jsonRes.text.includes('hidden.anon@elefit-dev.local'), 'JSON export must not leak anonymous email');
  assert.ok(!jsonRes.text.includes('dedupe_key'), 'JSON export must not leak receipt hashes');
  console.log('PASS: Admin JSON export verified (Firestore-migration ready, zero anonymous PII)');

  // Direct DB check: 4 feedback rows, 4 receipts, anonymous row has NULL user_id
  const dbFbCount = await pool.query('SELECT COUNT(*)::int AS c FROM challenge_feedback');
  const dbRecCount = await pool.query('SELECT COUNT(*)::int AS c FROM challenge_feedback_receipts');
  assert.equal(dbFbCount.rows[0].c, 4);
  assert.equal(dbRecCount.rows[0].c, 4);
  console.log('\nALL POSTGRESQL + AUTH + ADMIN + EXPORT INTEGRATION TESTS PASSED!');
} finally {
  server.close();
  await closePool();
}
