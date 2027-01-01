-- Row-Level Security for EVERY table in the public schema.
-- Idempotent: safe to run repeatedly after each schema migration.
--
-- Threat model: the web app connects with a privileged server-side role (DATABASE_URL), which bypasses RLS.
-- RLS + revoked grants exist so that, if Supabase's auto-generated REST/GraphQL API (PostgREST) is reachable with the
-- public anon key, NOTHING is readable or writable through it. Tables get RLS enabled with NO policies (deny-all for
-- anon/authenticated). CI test `packages/db/src/rls.test.ts` fails if a table is added to schema.ts but not listed here.

ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_delegates ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.otp_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.dpdp_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.partner_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.profile_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.profile_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.swipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.shortlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.profile_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.photo_access_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.safety_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.saved_kundlis ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.razorpay_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.gst_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.crm_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_seo_directories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cms_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.media_blobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.consultation_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.member_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.biodata_intake_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.interest_sends ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.rate_limit_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.member_privacy_settings ENABLE ROW LEVEL SECURITY;

-- Remove any table/sequence/function privileges handed to Supabase's API roles (only runs where those roles exist).
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', r);
    END IF;
  END LOOP;
END $$;

-- Private storage bucket: never publicly readable via anonymous URL (Supabase only).
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public)
    VALUES ('member-media', 'member-media', false)
    ON CONFLICT (id) DO UPDATE SET public = false;
  END IF;
END $$;
