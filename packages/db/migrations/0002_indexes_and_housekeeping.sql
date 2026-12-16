-- 0002_indexes_and_housekeeping.sql
-- Apply with:  psql "$DIRECT_URL" -f packages/db/migrations/0002_indexes_and_housekeeping.sql
-- Idempotent. Adds the reverse-lookup / foreign-key indexes the application queries rely on
-- (inbox, "liked you", block checks, billing history, moderation queue, erasure/export scans).
-- Large tables: for zero-downtime on a big production database run each statement separately with
-- CREATE INDEX CONCURRENTLY instead of inside one transaction.

CREATE INDEX IF NOT EXISTS idx_swipes_target         ON swipes (target_id);
CREATE INDEX IF NOT EXISTS idx_interests_receiver    ON interests (receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_shortlist_target      ON shortlists (target_id);
CREATE INDEX IF NOT EXISTS idx_views_viewer          ON profile_views (viewer_id, viewed_at);
CREATE INDEX IF NOT EXISTS idx_photo_access_owner    ON photo_access_requests (owner_id, status);
CREATE INDEX IF NOT EXISTS idx_chat_user_b           ON chat_threads (user_b_id);
CREATE INDEX IF NOT EXISTS idx_block_blocked         ON user_blocks (blocked_id);
CREATE INDEX IF NOT EXISTS idx_crm_mobile            ON crm_leads (mobile);
CREATE INDEX IF NOT EXISTS idx_orders_user           ON razorpay_orders (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_invoices_user         ON gst_invoices (user_id, issued_at);
CREATE INDEX IF NOT EXISTS idx_safety_status         ON safety_reports (status, created_at);
CREATE INDEX IF NOT EXISTS idx_safety_reported       ON safety_reports (reported_user_id);
