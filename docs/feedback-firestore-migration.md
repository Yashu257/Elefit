# EleFit Challenge Feedback — Temporary PostgreSQL Storage & Future Firestore Migration Guide

## 1. Overview & Strict Scope
During the temporary PostgreSQL phase, **only** challenge feedback submissions (`fall2026_v2`) and admin feedback analytics are stored in Render PostgreSQL via the authenticated Node.js backend (`server/`).

- **Firebase remains unchanged** for Authentication, `users`, `profiles`, `challenges`, `participants`, `challengeSubmissions`, `paymentRecords`, `leaderboard`, `notifications`, `adminAuditLogs`, `earlyAccessLeads`, and existing `firestore.rules`.
- **Zero dual writes:** Feedback writes and admin reads go exclusively to PostgreSQL while this temporary phase is active.
- **No direct browser-to-database access:** Every browser request passes through `server/index.mjs` with a verified Firebase Auth ID token (`Authorization: Bearer <token>`).

---

## 2. Privacy & HMAC Secret Handling

### Anonymous Duplicate Prevention Architecture
Two separate tables are used (`server/db/schema.sql`):
1. `challenge_feedback`: stores survey answers. For anonymous submissions:
   - `is_anonymous = TRUE`
   - `user_id = NULL` (enforced by `CHECK` constraint `chk_anonymous_privacy`)
   - `testimonial_consent = FALSE` (enforced by `CHECK` constraint)
   - `firestore_doc_id = 'anon_<uuid>'` (zero UID)
2. `challenge_feedback_receipts`: stores **only** `(dedupe_key, challenge_id, survey_version)`:
   - `dedupe_key = HMAC-SHA256(FEEDBACK_HASH_SALT, "${challengeId}:${verifiedUid}:${surveyVersion}")`
   - **No foreign key** to `challenge_feedback`, **no `user_id` column**, and **no timestamp column** (prevents join and timestamp correlation).
   - Both tables are written inside one PostgreSQL ACID transaction; repeat submissions from the same signed-in UID return `409 Conflict`.

### Restricted Access to `FEEDBACK_HASH_SALT`
- `FEEDBACK_HASH_SALT` **must** be a cryptographically random secret (≥ 32 bytes), stored strictly in Render's backend environment secrets (never committed to Git, never logged, never prefixed with `VITE_`, never shared with frontend code or CSV/JSON exports).
- Restrict Render backend secret access only to authorized production infrastructure owners.

### Honest Privacy Limitations
- **Guaranteed:** Anonymous feedback rows, the Admin Dashboard, CSV exports, and JSON exports never contain UIDs, emails, names, or links to `challenge_feedback_receipts`. Server logs must never pair `verifiedUid` or `Authorization` headers with `feedback.id`.
- **Pre-image existence check:** Anyone who possesses **both** `FEEDBACK_HASH_SALT` and a known participant's UID could compute `HMAC-SHA256` to check whether that UID submitted *some* feedback (yes/no), though they still cannot tell *which* anonymous row belongs to them when ≥ 2 anonymous rows exist.
- **Single-anonymous-row edge case:** If only 1 anonymous submission exists in total, checking receipts with `FEEDBACK_HASH_SALT` could identify that single row.
- **Unauthenticated anonymous mode (not enabled):** True server-side per-person duplicate prevention requires authenticated-at-edge Firebase Auth tokens. If logged-out public submissions were ever enabled, only weak IP/cookie rate limits would be possible.

---

## 3. Idempotent Migration Back to Firebase Firestore

Every row in `challenge_feedback` carries a unique, deterministic `firestore_doc_id`:
- **Identified:** `{challengeId}__{userId}__fall2026_v2`
- **Anonymous:** `anon_{uuid}`

### Step-by-Step Migration Runbook (When Ready)
1. **Deploy V2 Firestore Rules** (`firestore.rules` with `isValidFeedbackV2`) to production Firebase `getfit-with-elefit` and confirm they are active.
2. **Freeze new writes temporarily** (brief maintenance window) or run a delta pass after switching `feedbackService.ts` back to Firestore.
3. **Export feedback via Admin JSON Export** (`GET /api/admin/feedback/export?format=json` with a verified Admin Bearer token) — or query `challenge_feedback` directly:
   ```sql
   SELECT * FROM challenge_feedback WHERE migrated_to_firestore_at IS NULL ORDER BY created_at ASC;
   ```
4. **Run idempotent import script** (using Firebase Admin SDK `docRef.create(...)`, NOT `set(..., { merge: true })`):
   ```js
   import { Timestamp } from 'firebase-admin/firestore';

   for (const item of exported.records) {
     const ref = firestore.collection('challengeFeedback').doc(item.firestoreDocId);
     const docData = {
       ...item.document,
       // Preserve original PostgreSQL submission timestamp as Firestore Timestamp
       createdAt: Timestamp.fromDate(new Date(item.document.createdAt)),
     };
     try {
       await ref.create(docData); // Fails with ALREADY_EXISTS (code 6) if already imported
       // Mark row as migrated in PostgreSQL
       await pgPool.query(
         'UPDATE challenge_feedback SET migrated_to_firestore_at = NOW() WHERE firestore_doc_id = $1',
         [item.firestoreDocId],
       );
     } catch (err) {
       if (err.code === 6 || err.code === 'already-exists') {
         // Safe idempotent skip — never duplicates or overwrites existing Firestore docs
         continue;
       }
       throw err;
     }
   }
   ```
5. **Reconcile counts & hashes:**
   - Confirm `COUNT(*)` in PostgreSQL matches imported docs in Firestore `challengeFeedback`.
   - Confirm anonymous rows in Firestore have `isAnonymous: true`, `userId: null`, `testimonialConsent: false`, and zero UID in doc ID.
   - Confirm original `createdAt` UTC timestamps match.
6. **Decommission temporary PostgreSQL** only after verifying the Admin Dashboard reads the migrated Firestore docs cleanly and taking a final encrypted backup of `elefit-feedback-db`. Do **not** migrate `challenge_feedback_receipts` into Firestore.
