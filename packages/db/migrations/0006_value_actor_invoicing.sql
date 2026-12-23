-- 0006_value_actor_invoicing.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0006_value_actor_invoicing.sql
-- Deploy BEFORE the new code: the application reads these columns.
-- Idempotent.

-- Rupees of paid value a membership period represents (upgrade credit).
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS value_inr integer;

-- Which member caused a notification, so erasing or blocking them can remove it from other inboxes.
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS actor_id uuid REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_notif_actor ON notifications (actor_id);

-- GST: customer's billing state (place of supply) and the booking a consultation invoice belongs to.
ALTER TABLE razorpay_orders
  ADD COLUMN IF NOT EXISTS billing_state varchar(2);
ALTER TABLE gst_invoices
  ADD COLUMN IF NOT EXISTS place_of_supply varchar(2);
ALTER TABLE gst_invoices
  ADD COLUMN IF NOT EXISTS booking_ref varchar(24);
