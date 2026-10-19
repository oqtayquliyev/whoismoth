-- WhoIsMoth: store the official profile photo URL when Business Discovery is configured (Postgres).
ALTER TABLE report_accounts ADD COLUMN IF NOT EXISTS photo_url TEXT;
INSERT INTO schema_migrations (name, applied_at) VALUES ('003_profile_photo.sql', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));
-- report_accounts already has RLS enabled and anon/authenticated revoked.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;
