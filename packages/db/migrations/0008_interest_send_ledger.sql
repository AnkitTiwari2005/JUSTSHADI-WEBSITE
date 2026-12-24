-- 0008_interest_send_ledger.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0008_interest_send_ledger.sql
-- Idempotent. Apply BEFORE deploying the code.
-- A re-sent interest reuses its row, so rows alone can no longer say how many requests were sent. This ledger does.

CREATE TABLE IF NOT EXISTS interest_sends (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sent_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_interest_sends_sender ON interest_sends (sender_id, sent_at);

-- Carry over what has already been sent, once.
INSERT INTO interest_sends (sender_id, receiver_id, sent_at)
SELECT i.sender_id, i.receiver_id, i.created_at
FROM interests i
WHERE NOT EXISTS (SELECT 1 FROM interest_sends);
