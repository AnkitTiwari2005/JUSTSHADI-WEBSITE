-- Applied on Supabase PostgreSQL after initial schema migration.
-- Ensures strict Row-Level Security & private storage bucket enforcement (eliminating photo.php IDOR leaks).

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE dpdp_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Private storage bucket: never publicly readable via anonymous URL.
INSERT INTO storage.buckets (id, name, public)
VALUES ('member-media', 'member-media', false)
ON CONFLICT (id) DO UPDATE SET public = false;
