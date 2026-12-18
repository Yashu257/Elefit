-- EleFit Challenge Portal — Temporary PostgreSQL Feedback Schema (`fall2026_v2`)
-- 1-to-1 compatible with future idempotent migration back to Firestore `challengeFeedback`.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Primary feedback storage table
CREATE TABLE IF NOT EXISTS challenge_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firestore_doc_id VARCHAR(192) NOT NULL UNIQUE,
  challenge_id VARCHAR(64) NOT NULL,
  challenge_slug VARCHAR(64) NOT NULL,
  survey_version VARCHAR(32) NOT NULL DEFAULT 'fall2026_v2',
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  user_id VARCHAR(128) NULL,

  -- Section 1: Challenge Experience (Q1–Q4)
  challenge_rating SMALLINT NOT NULL CHECK (challenge_rating BETWEEN 1 AND 5),
  completion_status VARCHAR(64) NOT NULL CHECK (completion_status IN (
    'Completed the challenge',
    'Participated but could not complete',
    'Registered but could not participate'
  )),
  completion_barriers TEXT[] NOT NULL DEFAULT '{}',
  challenge_highlights TEXT[] NOT NULL DEFAULT '{}',

  -- Section 2: EleFit App Experience (Q5–Q7)
  app_rating SMALLINT NULL CHECK (app_rating IS NULL OR (app_rating BETWEEN 1 AND 5)),
  did_not_use_app BOOLEAN NOT NULL DEFAULT FALSE,
  app_usage_status VARCHAR(16) NOT NULL CHECK (app_usage_status IN ('used', 'did_not_use')),
  improvement_areas TEXT[] NOT NULL DEFAULT '{}',
  would_recommend VARCHAR(16) NOT NULL CHECK (would_recommend IN ('Definitely', 'Maybe', 'No')),

  -- Section 3: New Year 2027 Challenge (Q8–Q10)
  next_challenge_interest VARCHAR(64) NOT NULL CHECK (next_challenge_interest IN (
    'Yes, count me in!',
    'Interested, depending on the format',
    'Not this time'
  )),
  preferred_challenge_types TEXT[] NOT NULL DEFAULT '{}',
  preferred_support TEXT[] NOT NULL DEFAULT '{}',

  -- Section 4: Written Feedback (Q11–Q13)
  personal_achievement TEXT NOT NULL DEFAULT '' CHECK (char_length(personal_achievement) <= 2000),
  written_feedback TEXT NOT NULL DEFAULT '' CHECK (char_length(written_feedback) <= 3000),
  testimonial_consent BOOLEAN NOT NULL DEFAULT FALSE,

  -- Timestamps & migration tracking
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  migrated_to_firestore_at TIMESTAMPTZ NULL,

  -- Invariants enforced at database level
  CONSTRAINT chk_anonymous_privacy CHECK (
    (is_anonymous = TRUE AND user_id IS NULL AND testimonial_consent = FALSE)
    OR (is_anonymous = FALSE AND user_id IS NOT NULL AND char_length(user_id) > 0)
  ),
  CONSTRAINT chk_app_usage_rating CHECK (
    (did_not_use_app = TRUE AND app_usage_status = 'did_not_use' AND app_rating IS NULL)
    OR (did_not_use_app = FALSE AND app_usage_status = 'used' AND app_rating BETWEEN 1 AND 5)
  ),
  CONSTRAINT chk_barriers_conditional CHECK (
    completion_status IN ('Participated but could not complete', 'Registered but could not participate')
    OR cardinality(completion_barriers) = 0
  ),
  CONSTRAINT chk_preferred_types_conditional CHECK (
    next_challenge_interest IN ('Yes, count me in!', 'Interested, depending on the format')
    OR cardinality(preferred_challenge_types) = 0
  )
);

-- Prevents duplicate identified submissions directly on the feedback table
CREATE UNIQUE INDEX IF NOT EXISTS uq_challenge_feedback_identified
  ON challenge_feedback (challenge_id, user_id, survey_version)
  WHERE is_anonymous = FALSE AND user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_challenge_feedback_challenge_created
  ON challenge_feedback (challenge_id, created_at DESC);

-- 2. Separate, UNLINKABLE duplicate-prevention receipt table
--    - No foreign key to `challenge_feedback`
--    - No `user_id` column (only one-way HMAC-SHA256(FEEDBACK_HASH_SALT, challengeId:uid:surveyVersion))
--    - No timestamp column (prevents timestamp-correlation attacks against anonymous rows)
CREATE TABLE IF NOT EXISTS challenge_feedback_receipts (
  dedupe_key CHAR(64) PRIMARY KEY,
  challenge_id VARCHAR(64) NOT NULL,
  survey_version VARCHAR(32) NOT NULL
);
