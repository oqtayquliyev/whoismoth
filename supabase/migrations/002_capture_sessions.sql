-- WhoIsMoth v2: guided capture sessions and versioned snapshots (Supabase/Postgres).
-- Paste into Supabase → SQL Editor → Run, once, after 001_init.sql.
-- Observation sessions: one guided run of several suggestion captures.
CREATE TABLE observation_sessions (
  id               TEXT PRIMARY KEY,
  report_id        TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  started_at       TEXT NOT NULL,
  finished_at      TEXT,
  target_captures  INTEGER NOT NULL DEFAULT 5 CHECK (target_captures BETWEEN 2 AND 20),
  status           TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','finished'))
);
CREATE INDEX observation_sessions_report_idx ON observation_sessions(report_id);

-- Accounts observed within a report (the target profile included). Scoped per
-- report on purpose: nothing is aggregated across different users' reports.
CREATE TABLE report_accounts (
  id         TEXT PRIMARY KEY,
  report_id  TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  username   TEXT NOT NULL,
  is_target  INTEGER NOT NULL DEFAULT 0,
  UNIQUE (report_id, username)
);

-- Profile metadata, one row per field, each with its own source and time.
CREATE TABLE account_metadata (
  account_id   TEXT NOT NULL REFERENCES report_accounts(id) ON DELETE CASCADE,
  report_id    TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  field        TEXT NOT NULL CHECK (field IN ('display_name','bio','follower_count','following_count','post_count','is_verified','is_private')),
  value        TEXT NOT NULL,
  source       TEXT NOT NULL,
  recorded_at  TEXT NOT NULL,
  PRIMARY KEY (account_id, field)
);

-- Snapshots of one suggestion list. Never edited in place: a correction adds
-- a new version and marks the old one superseded, so comparisons stay reproducible.
CREATE TABLE snapshots (
  id                  TEXT PRIMARY KEY,
  report_id           TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  session_id          TEXT NOT NULL REFERENCES observation_sessions(id) ON DELETE CASCADE,
  capture_number      INTEGER NOT NULL CHECK (capture_number >= 1),
  version             INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  status              TEXT NOT NULL CHECK (status IN ('current','superseded','removed')),
  captured_at         TEXT NOT NULL,
  source_type         TEXT NOT NULL CHECK (source_type IN ('profile_suggestions','explore','search_suggestions','other')),
  capture_method      TEXT NOT NULL CHECK (capture_method IN ('manual_entry','pasted_text','legacy_import')),
  entry_hash          TEXT NOT NULL,
  client_key          TEXT,
  quality_notes_json  TEXT NOT NULL DEFAULT '[]',
  created_at          TEXT NOT NULL,
  UNIQUE (session_id, capture_number, version),
  UNIQUE (report_id, client_key)
);
CREATE INDEX snapshots_report_idx ON snapshots(report_id, status);

CREATE TABLE snapshot_accounts (
  snapshot_id  TEXT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
  account_id   TEXT NOT NULL REFERENCES report_accounts(id) ON DELETE CASCADE,
  position     INTEGER NOT NULL CHECK (position >= 1),
  PRIMARY KEY (snapshot_id, account_id),
  UNIQUE (snapshot_id, position)
);

-- ---------- Carry over observations recorded with version 1 ----------
INSERT INTO observation_sessions (id, report_id, started_at, target_captures, status)
SELECT 'legacy_' || r.id, r.id, r.created_at, 5, 'open'
FROM reports r WHERE EXISTS (SELECT 1 FROM observations o WHERE o.report_id = r.id);

INSERT INTO report_accounts (id, report_id, username, is_target)
SELECT DISTINCT o.report_id || ':' || o.observed_username, o.report_id, o.observed_username, 0 FROM observations o;

INSERT INTO snapshots (id, report_id, session_id, capture_number, version, status, captured_at, source_type, capture_method, entry_hash, client_key, quality_notes_json, created_at)
SELECT 'legacy_' || g.batch_id, g.report_id, 'legacy_' || g.report_id,
       ROW_NUMBER() OVER (PARTITION BY g.report_id ORDER BY g.first_at, g.batch_id),
       1, 'current', g.first_at, g.source_type, 'legacy_import', 'legacy_' || g.batch_id, NULL,
       '["Imported from an earlier version of WhoIsMoth."]', g.first_at
FROM (SELECT report_id, batch_id, MIN(observed_at) AS first_at, MIN(source_type) AS source_type
      FROM observations GROUP BY report_id, batch_id) g;

INSERT INTO snapshot_accounts (snapshot_id, account_id, position)
SELECT 'legacy_' || o.batch_id, o.report_id || ':' || o.observed_username,
       ROW_NUMBER() OVER (PARTITION BY o.batch_id ORDER BY CASE WHEN o.position IS NULL THEN 1 ELSE 0 END, o.position, o.observed_username)
FROM observations o;

INSERT INTO account_metadata (account_id, report_id, field, value, source, recorded_at)
SELECT o.report_id || ':' || o.observed_username, o.report_id, 'follower_count', CAST(MAX(o.follower_count) AS TEXT), 'user_entered', MAX(o.observed_at)
FROM observations o WHERE o.follower_count IS NOT NULL GROUP BY o.report_id, o.observed_username;

-- Results from the old scoring model are not comparable; reports re-open so
-- they are re-scored with the new model when the user finishes the analysis.
DELETE FROM report_results;
UPDATE reports SET status = 'collecting' WHERE status = 'complete';

INSERT INTO schema_migrations (name, applied_at) VALUES ('002_capture_sessions.sql', to_char(now() AT TIME ZONE 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'));

-- Keep Supabase's public API roles locked out of every table, new ones included.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;
