-- WhoIsMoth initial schema for Supabase (Postgres).
-- Paste into Supabase → SQL Editor → Run, once.
-- All access goes through the server; the browser never talks to the database.
-- Timestamps are ISO-8601 TEXT so the same queries run on Postgres and SQLite.

CREATE TABLE users (
  id                TEXT PRIMARY KEY,
  auth_provider     TEXT NOT NULL,              -- e.g. 'email_magic_link'
  auth_provider_id  TEXT NOT NULL,              -- provider subject (normalized email for magic link)
  email             TEXT NOT NULL UNIQUE,
  email_verified_at TEXT,
  created_at        TEXT NOT NULL,
  UNIQUE (auth_provider, auth_provider_id)
);

CREATE TABLE sessions (
  id_hash      TEXT PRIMARY KEY,                -- sha256 of the session token; raw token only lives in the cookie
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions(user_id);

CREATE TABLE login_tokens (
  token_hash  TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL,
  used_at     TEXT
);

-- Anonymous report owners. Only a keyed hash of the browser cookie is stored.
CREATE TABLE visitors (
  id_hash     TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL
);

CREATE TABLE reports (
  id                 TEXT PRIMARY KEY,
  target_username    TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN ('collecting','complete','failed')),
  created_at         TEXT NOT NULL,
  updated_at         TEXT NOT NULL,
  analyzed_at        TEXT,
  scoring_version    TEXT,
  observation_count  INTEGER NOT NULL DEFAULT 0,
  result_count       INTEGER NOT NULL DEFAULT 0,
  owner_visitor_hash TEXT NOT NULL REFERENCES visitors(id_hash) ON DELETE CASCADE,
  owner_user_id      TEXT REFERENCES users(id) ON DELETE SET NULL,
  purchase_status    TEXT NOT NULL DEFAULT 'free' CHECK (purchase_status IN ('free','pending','paid','refunded')),
  failure_code       TEXT,
  session_count      INTEGER NOT NULL DEFAULT 0,
  excluded_count     INTEGER NOT NULL DEFAULT 0,
  analysis_notes_json TEXT NOT NULL DEFAULT '[]',
  expires_at         TEXT NOT NULL
);
CREATE INDEX reports_owner_idx ON reports(owner_visitor_hash);
CREATE INDEX reports_created_idx ON reports(created_at);
CREATE INDEX reports_target_idx ON reports(target_username);
CREATE INDEX reports_expires_idx ON reports(expires_at);

CREATE TABLE observations (
  id                 TEXT PRIMARY KEY,
  report_id          TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  batch_id           TEXT NOT NULL,             -- one sitting in which the user recorded what they saw
  observed_username  TEXT NOT NULL,
  position           INTEGER,                   -- 1-based position in the list, if recorded
  follower_count     INTEGER,                   -- public follower count, if the user recorded it
  observed_at        TEXT NOT NULL,
  source_type        TEXT NOT NULL CHECK (source_type IN ('profile_suggestions','explore','search_suggestions','other')),
  provenance         TEXT NOT NULL DEFAULT 'user_recorded',
  created_at         TEXT NOT NULL,
  UNIQUE (report_id, batch_id, observed_username)
);
CREATE INDEX observations_report_idx ON observations(report_id, batch_id);

CREATE TABLE report_results (
  id                  TEXT PRIMARY KEY,
  report_id           TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  candidate_username  TEXT NOT NULL,
  score               INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  explanation_json    TEXT NOT NULL,
  rank                INTEGER NOT NULL CHECK (rank >= 1),
  completeness        DOUBLE PRECISION NOT NULL CHECK (completeness BETWEEN 0 AND 1),
  follower_count      INTEGER,
  appearances         INTEGER NOT NULL,
  first_seen_at       TEXT NOT NULL,
  last_seen_at        TEXT NOT NULL,
  UNIQUE (report_id, rank),
  UNIQUE (report_id, candidate_username)
);

CREATE TABLE purchase_intents (
  ref         TEXT PRIMARY KEY,                 -- random, passed to Gumroad as a URL parameter
  report_id   TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  status      TEXT NOT NULL CHECK (status IN ('pending','fulfilled')),
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL
);
CREATE INDEX purchase_intents_report_idx ON purchase_intents(report_id);

CREATE TABLE payments (
  id                   TEXT PRIMARY KEY,
  report_id            TEXT REFERENCES reports(id) ON DELETE SET NULL,
  provider             TEXT NOT NULL,
  external_sale_id     TEXT NOT NULL,
  product_id           TEXT,
  amount_cents         INTEGER NOT NULL,
  currency             TEXT NOT NULL,
  verification_status  TEXT NOT NULL CHECK (verification_status IN ('verified')),
  verification_method  TEXT NOT NULL CHECK (verification_method IN ('sales_api','license_verify')),
  refund_status        TEXT NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none','refunded','disputed')),
  is_test              INTEGER NOT NULL DEFAULT 0,
  created_at           TEXT NOT NULL,
  updated_at           TEXT NOT NULL,
  UNIQUE (provider, external_sale_id)           -- one sale can unlock exactly one report
);
CREATE INDEX payments_report_idx ON payments(report_id);

-- Every inbound payment notification, for de-duplication and the admin error view.
CREATE TABLE payment_events (
  id            TEXT PRIMARY KEY,
  provider      TEXT NOT NULL,
  event_key     TEXT NOT NULL UNIQUE,           -- sha256 of the raw body
  external_sale_id TEXT,
  outcome       TEXT NOT NULL,                  -- fulfilled | refunded | duplicate_sale | rejected | error
  error_code    TEXT,
  received_at   TEXT NOT NULL
);
CREATE INDEX payment_events_received_idx ON payment_events(received_at);

CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value_json  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  updated_by  TEXT
);

CREATE TABLE admin_audit_events (
  id             TEXT PRIMARY KEY,
  admin_user_id  TEXT,                          -- null for system/security events
  action         TEXT NOT NULL,
  metadata_json  TEXT NOT NULL DEFAULT '{}',
  created_at     TEXT NOT NULL
);
CREATE INDEX admin_audit_created_idx ON admin_audit_events(created_at);

CREATE TABLE rate_limits (
  bucket        TEXT NOT NULL,
  window_start  BIGINT NOT NULL,
  count         INTEGER NOT NULL,
  PRIMARY KEY (bucket, window_start)
);

CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);
INSERT INTO schema_migrations (name, applied_at) VALUES ('001_init.sql', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));

-- Defence in depth: Supabase's public API roles get no access at all.
-- The app connects with the database owner role over DATABASE_URL, which
-- bypasses RLS; the anon and authenticated roles (used by Supabase's REST API
-- and client libraries) are denied by RLS with no policies.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;
