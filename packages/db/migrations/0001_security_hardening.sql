-- 0001_security_hardening.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0001_security_hardening.sql
-- (or run `npm run push -w @justshadi/db`, which derives the same structure from schema.ts).
-- Idempotent: every statement uses IF NOT EXISTS / guarded updates.

BEGIN;

-- 1. Phone verification + per-account brute-force protection --------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts integer NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until timestamptz;

-- Grandfather accounts that existed before verification was enforced. REMOVE this statement if you would rather
-- force every existing member to re-verify their mobile number on next login.
UPDATE users SET phone_verified_at = created_at WHERE phone_verified_at IS NULL;

-- 2. Payment order typing (membership vs consultation token) -----------------------------------------------------
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS kind varchar(24) NOT NULL DEFAULT 'MEMBERSHIP';
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS booking_ref varchar(24);
ALTER TABLE razorpay_orders ADD COLUMN IF NOT EXISTS customer_gstin varchar(24);
UPDATE razorpay_orders SET kind = 'CONSULTATION_TOKEN' WHERE plan_code = 'PANDIT_TOKEN' AND kind <> 'CONSULTATION_TOKEN';

-- 3. Webhook idempotency ----------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS webhook_events (
  event_id    varchar(120) PRIMARY KEY,
  provider    varchar(24) NOT NULL DEFAULT 'razorpay',
  event_type  varchar(60),
  received_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Gapless GST invoice sequence per financial year -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoice_counters (
  fiscal_year varchar(9) PRIMARY KEY,
  last_number integer NOT NULL DEFAULT 0
);

-- 5. Consultation bookings with race-free slot capacity ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultation_bookings (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref           varchar(24) NOT NULL UNIQUE,
  slot_date             date NOT NULL,
  slot_time             varchar(16) NOT NULL,
  channel               varchar(24) NOT NULL,
  topic                 varchar(80) NOT NULL,
  name                  varchar(100) NOT NULL,
  mobile                varchar(20) NOT NULL,
  email                 varchar(160),
  city                  varchar(80),
  notes                 text,
  kundli_summary        text,
  wants_priority_token  boolean NOT NULL DEFAULT false,
  priority_status       varchar(12) NOT NULL DEFAULT 'NONE',
  status                varchar(12) NOT NULL DEFAULT 'RESERVED',
  razorpay_order_id     varchar(80),
  lead_id               uuid REFERENCES crm_leads(id) ON DELETE SET NULL,
  user_id               uuid REFERENCES users(id) ON DELETE SET NULL,
  consent_accepted_at   timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_consult_active_slot
  ON consultation_bookings (slot_date, slot_time) WHERE status <> 'CANCELLED';
CREATE INDEX IF NOT EXISTS idx_consult_date ON consultation_bookings (slot_date);

COMMIT;

-- 6. Finally apply RLS to every table (including the new ones above):
--    psql "$DIRECT_URL" -f packages/db/src/supabase-rls.sql
