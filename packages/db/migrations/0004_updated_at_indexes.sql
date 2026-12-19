-- 0004_updated_at_indexes.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0004_updated_at_indexes.sql
-- Idempotent. The directory's read-time safety filters ("who was suspended / paused / hid their employer in the last
-- 10 minutes") query updated_at on every directory read; without these they sequentially scan users and profiles.
CREATE INDEX IF NOT EXISTS idx_users_updated_at ON users (updated_at);
CREATE INDEX IF NOT EXISTS idx_profiles_updated_at ON profiles (updated_at);
