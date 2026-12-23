-- 0007_biodata_intake_queue.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0007_biodata_intake_queue.sql
-- Idempotent: safe to re-run and compatible with drizzle-kit push.

CREATE TABLE IF NOT EXISTS biodata_intake_items (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_number        serial NOT NULL,
  status              varchar(20) NOT NULL DEFAULT 'TO_CHECK',
  source_format       varchar(32) NOT NULL DEFAULT 'Manual',
  filename            varchar(180) NOT NULL DEFAULT '',
  candidate_name      varchar(140) NOT NULL DEFAULT '',
  gender              varchar(12),
  age                 integer,
  city_label          varchar(80),
  mobile              varchar(20),
  raw_text            text NOT NULL DEFAULT '',
  draft_payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  photo_keys          jsonb NOT NULL DEFAULT '[]'::jsonb,
  photo_count         integer NOT NULL DEFAULT 0,
  claimed_by_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  first_checked_by_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  approved_user_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  rejection_reason    varchar(300),
  approved_at         timestamptz,
  created_by_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_intake_queue_status_updated ON biodata_intake_items (status, updated_at);
CREATE INDEX IF NOT EXISTS idx_intake_queue_claimed ON biodata_intake_items (claimed_by_id, status);
CREATE INDEX IF NOT EXISTS idx_intake_queue_approved ON biodata_intake_items (reviewed_by_id, approved_at);
