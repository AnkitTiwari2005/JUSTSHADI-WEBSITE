-- 0005_studio_admin_v2.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0005_studio_admin_v2.sql
-- Idempotent: every DDL statement uses IF NOT EXISTS so re-runs and push-then-migrate stay safe.

ALTER TABLE platform_settings
  ADD COLUMN IF NOT EXISTS default_photo_visibility media_visibility NOT NULL DEFAULT 'ALL_SIGNED_IN';
ALTER TABLE platform_settings
  ADD COLUMN IF NOT EXISTS desk_config jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE crm_leads
  ADD COLUMN IF NOT EXISTS priority boolean NOT NULL DEFAULT false;
ALTER TABLE crm_leads
  ADD COLUMN IF NOT EXISTS follow_up_at timestamptz;

ALTER TABLE cms_job_applications
  ADD COLUMN IF NOT EXISTS status varchar(24) NOT NULL DEFAULT 'NEW';
ALTER TABLE cms_job_applications
  ADD COLUMN IF NOT EXISTS staff_notes text;

ALTER TABLE consultation_bookings
  ADD COLUMN IF NOT EXISTS assigned_staff_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE consultation_bookings
  ADD COLUMN IF NOT EXISTS staff_notes text;

CREATE TABLE IF NOT EXISTS member_notes (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  category       varchar(24) NOT NULL DEFAULT 'GENERAL',
  note           text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_member_notes_user ON member_notes (user_id, created_at);
