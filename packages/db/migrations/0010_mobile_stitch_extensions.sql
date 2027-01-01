-- 0010_mobile_stitch_extensions.sql
-- Additive & idempotent tables for synced Family Mode reviews/votes and owner privacy/notification preferences.

CREATE TABLE IF NOT EXISTS family_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vote varchar(16) NOT NULL DEFAULT 'HOLD',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  note varchar(300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_family_review_pair ON family_reviews (primary_user_id, reviewer_user_id, target_user_id);
CREATE INDEX IF NOT EXISTS idx_family_review_target ON family_reviews (primary_user_id, target_user_id);

CREATE TABLE IF NOT EXISTS member_privacy_settings (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  contact_visibility varchar(24) NOT NULL DEFAULT 'ACCEPTED_ONLY',
  notify_views boolean NOT NULL DEFAULT true,
  notify_interests_messages boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE IF EXISTS public.family_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.member_privacy_settings ENABLE ROW LEVEL SECURITY;
