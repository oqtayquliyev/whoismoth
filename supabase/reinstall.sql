-- WhoIsMoth clean reinstall for Supabase: drops every WhoIsMoth table, then applies 010, 011, 012.
-- DESTRUCTIVE for WhoIsMoth tables only (Supabase Auth users in the auth schema are untouched).
DROP TABLE IF EXISTS invites, uploads, contribution_events, followups, integrity_signals, disputes, ledger_entries, payouts, payment_events, orders, xp_events, upvotes, takes, seats, products, notifications, audit_events, rate_limits, email_tokens, auth_accounts, sessions, users, schema_migrations CASCADE;

-- ===== 010_whoismoth_tables =====
-- WHOISMOTH schema (Supabase / Postgres, production).
-- Run once in Supabase → SQL Editor on a FRESH database, or via npm run db:migrate.
-- If this database still holds tables from the previous WhoIsMoth app, run supabase/reset_previous_app.sql first.

CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);


CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  email_verified_at TEXT,
  password_hash TEXT,
  name TEXT NOT NULL,
  handle TEXT NOT NULL UNIQUE,
  bio TEXT NOT NULL DEFAULT '',
  skills TEXT NOT NULL DEFAULT '',
  portfolio_url TEXT,
  payout_method TEXT,
  payout_details TEXT,
  notify_email INTEGER NOT NULL DEFAULT 1,
  banned_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE auth_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (provider, provider_account_id)
);

CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE email_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify', 'reset')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  audience TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('idea', 'prototype', 'beta', 'launched')),
  question TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '',
  competitors TEXT NOT NULL DEFAULT '',
  test_scope TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('awaiting_funding', 'open', 'closed', 'hidden')),
  reward_pool_cents INTEGER NOT NULL DEFAULT 0,
  fee_cents INTEGER NOT NULL DEFAULT 0,
  funded_at TEXT,
  deadline_at TEXT NOT NULL,
  report_token TEXT NOT NULL,
  upvote_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX products_status_idx ON products (status, created_at);
CREATE INDEX products_owner_idx ON products (owner_id);

CREATE TABLE seats (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0 AND position < 5),
  role TEXT NOT NULL,
  reward_cents INTEGER NOT NULL DEFAULT 0 CHECK (reward_cents >= 0),
  status TEXT NOT NULL CHECK (status IN ('open', 'taken', 'submitted', 'revision', 'approved', 'rejected')),
  judge_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  via_spin INTEGER NOT NULL DEFAULT 0,
  claimed_at TEXT,
  hold_expires_at TEXT,
  submitted_at TEXT,
  decided_at TEXT,
  decision_reason TEXT,
  is_top INTEGER NOT NULL DEFAULT 0,
  UNIQUE (product_id, position),
  UNIQUE (product_id, judge_id)
);
CREATE INDEX seats_judge_idx ON seats (judge_id);

CREATE TABLE takes (
  id TEXT PRIMARY KEY,
  seat_id TEXT NOT NULL UNIQUE REFERENCES seats(id) ON DELETE CASCADE,
  judge_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  headline TEXT NOT NULL DEFAULT '',
  works TEXT NOT NULL DEFAULT '',
  fixes TEXT NOT NULL DEFAULT '',
  suggestion TEXT NOT NULL DEFAULT '',
  score INTEGER,
  basis TEXT NOT NULL DEFAULT 'opinion' CHECK (basis IN ('tested', 'opinion', 'mixed')),
  evidence_url TEXT NOT NULL DEFAULT '',
  coi_declared INTEGER NOT NULL DEFAULT 0,
  content_hash TEXT,
  flags TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX takes_hash_idx ON takes (content_hash);

CREATE TABLE upvotes (
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (product_id, user_id)
);

CREATE TABLE xp_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  kind TEXT NOT NULL,
  points INTEGER NOT NULL,
  ref_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, kind, ref_id)
);
CREATE INDEX xp_user_idx ON xp_events (user_id, created_at);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ref TEXT NOT NULL UNIQUE,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'refunded')),
  external_sale_id TEXT UNIQUE,
  verification_method TEXT,
  is_test INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  paid_at TEXT
);

CREATE TABLE payment_events (
  id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  external_sale_id TEXT,
  outcome TEXT NOT NULL,
  error_code TEXT,
  received_at TEXT NOT NULL
);

CREATE TABLE payouts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  method TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

-- Append-only. Balances are always SUM(amount_cents); nothing is ever updated in place.
CREATE TABLE ledger_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('reward', 'reversal', 'payout', 'payout_return')),
  amount_cents INTEGER NOT NULL,
  seat_id TEXT REFERENCES seats(id) ON DELETE SET NULL,
  payout_id TEXT REFERENCES payouts(id) ON DELETE SET NULL,
  memo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (seat_id, kind),
  UNIQUE (payout_id, kind)
);
CREATE INDEX ledger_user_idx ON ledger_entries (user_id, created_at);

CREATE TABLE disputes (
  id TEXT PRIMARY KEY,
  seat_id TEXT NOT NULL UNIQUE REFERENCES seats(id) ON DELETE CASCADE,
  judge_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'upheld', 'overturned')),
  resolution_note TEXT NOT NULL DEFAULT '',
  resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  resolved_at TEXT
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  href TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX notifications_user_idx ON notifications (user_id, created_at);

CREATE TABLE audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE rate_limits (
  bucket TEXT NOT NULL,
  window_start BIGINT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (bucket, window_start)
);

-- Lock every table away from Supabase's public API roles. The app connects
-- server-side as the database owner via DATABASE_URL; anon/authenticated get nothing.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['schema_migrations','users','auth_accounts','sessions','email_tokens','products','seats','takes','upvotes',
    'xp_events','orders','payment_events','payouts','ledger_entries','disputes','notifications','audit_events','rate_limits']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- ===== 011_contribution_protocol =====
-- Human Contribution Protocol (Supabase / Postgres). Safe to run more than once.: contribution modes, accepted terms, observations,
-- AI-use declarations, follow-up questions, integrity signals and the receipt event log.

ALTER TABLE seats ADD COLUMN IF NOT EXISTS mode TEXT NOT NULL DEFAULT 'human_led' CHECK (mode IN ('human_only', 'human_led', 'collab'));
ALTER TABLE seats ADD COLUMN IF NOT EXISTS evidence_req TEXT NOT NULL DEFAULT 'none' CHECK (evidence_req IN ('none', 'link', 'steps', 'both'));
ALTER TABLE seats ADD COLUMN IF NOT EXISTS criteria TEXT NOT NULL DEFAULT '';
ALTER TABLE seats ADD COLUMN IF NOT EXISTS terms_accepted_at TEXT;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS terms_snapshot TEXT NOT NULL DEFAULT '';

ALTER TABLE takes ADD COLUMN IF NOT EXISTS observations TEXT NOT NULL DEFAULT '';
ALTER TABLE takes ADD COLUMN IF NOT EXISTS ai_use TEXT NOT NULL DEFAULT 'none' CHECK (ai_use IN ('none', 'editing', 'collab'));
ALTER TABLE takes ADD COLUMN IF NOT EXISTS ai_note TEXT NOT NULL DEFAULT '';
ALTER TABLE takes ADD COLUMN IF NOT EXISTS q_relevance INTEGER;
ALTER TABLE takes ADD COLUMN IF NOT EXISTS q_specific INTEGER;
ALTER TABLE takes ADD COLUMN IF NOT EXISTS q_actionable INTEGER;
ALTER TABLE takes ADD COLUMN IF NOT EXISTS q_evidence INTEGER;

-- Append-only record of what actually happened to a seat. The Contribution Receipt is built from it.
CREATE TABLE IF NOT EXISTS contribution_events (
  id TEXT PRIMARY KEY,
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  actor_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS contribution_events_seat_idx ON contribution_events (seat_id, created_at);

-- One follow-up per seat, grounded in a specific submitted finding.
CREATE TABLE IF NOT EXISTS followups (
  id TEXT PRIMARY KEY,
  seat_id TEXT NOT NULL UNIQUE REFERENCES seats(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('system', 'creator')),
  answer TEXT,
  asked_at TEXT NOT NULL,
  answered_at TEXT
);

-- Warning signals. Never proof of misconduct: a moderator dismisses or confirms each one.
CREATE TABLE IF NOT EXISTS integrity_signals (
  id TEXT PRIMARY KEY,
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('open', 'dismissed', 'confirmed')),
  reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  UNIQUE (seat_id, kind)
);
CREATE INDEX IF NOT EXISTS integrity_signals_status_idx ON integrity_signals (status, created_at);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['contribution_events','followups','integrity_signals']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- ===== 012_visibility_invites_uploads =====
-- Private/public tables, anonymous participants, screenshot uploads, per-seat invite links, onboarding.
-- Safe to run more than once.

ALTER TABLE products ADD COLUMN IF NOT EXISTS visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private'));
ALTER TABLE products ADD COLUMN IF NOT EXISTS anonymous INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS onboarded_at TEXT;

-- Screenshots (base64 text keeps one code path for SQLite and Postgres). Unattached files are purged after a day.
CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_b64 TEXT NOT NULL,
  attached INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS uploads_owner_idx ON uploads (owner_id, created_at);

-- One invite link per seat. Whoever opens it is told who invited them and to which role.
CREATE TABLE IF NOT EXISTS invites (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  accepted_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  accepted_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS invites_product_idx ON invites (product_id);
CREATE INDEX IF NOT EXISTS invites_seat_idx ON invites (seat_id);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['uploads','invites']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

INSERT INTO schema_migrations (name, applied_at) VALUES ('010_whoismoth_tables.sql', now()::text), ('011_contribution_protocol.sql', now()::text), ('012_visibility_invites_uploads.sql', now()::text) ON CONFLICT (name) DO NOTHING;
