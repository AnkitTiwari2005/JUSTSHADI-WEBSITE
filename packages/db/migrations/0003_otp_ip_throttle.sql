-- 0003_otp_ip_throttle.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0003_otp_ip_throttle.sql
-- Idempotent. Adds the requester fingerprint used by per-IP OTP throttles (anti OTP-budget denial of service).
ALTER TABLE otp_verifications ADD COLUMN IF NOT EXISTS ip_hash varchar(64);
CREATE INDEX IF NOT EXISTS idx_otp_target_created ON otp_verifications (target, created_at);
