-- 0009_rate_limit_counters.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0009_rate_limit_counters.sql
-- Idempotent. Safe to apply before or after deploying the code: until the table exists the app keeps limiting
-- per server instance, as it did before.

CREATE TABLE IF NOT EXISTS rate_limit_counters (
  bucket_key   varchar(64) NOT NULL,
  window_start timestamptz NOT NULL,
  hits         integer     NOT NULL DEFAULT 1,
  PRIMARY KEY (bucket_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_window ON rate_limit_counters (window_start);

ALTER TABLE rate_limit_counters ENABLE ROW LEVEL SECURITY;
