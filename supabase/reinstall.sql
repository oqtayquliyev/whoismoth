-- WhoIsMoth clean reinstall for Supabase: drops every WhoIsMoth table, then applies 010 to 018.
-- DESTRUCTIVE for WhoIsMoth tables only (Supabase Auth users in the auth schema are untouched).
DROP TABLE IF EXISTS voice_signals, city_presence, seat_requests, product_tasks, city_locks, city_messages, bug_reports, error_log, payout_requests, contractor_terms, table_views, idempotency_keys, creator_ratings, saved_reviewers, account_links, match_alert_log, role_badges, seat_reminders, hold_lapses, reports, messages, domain_proofs, refund_requests, credit_entries, invites, uploads, integrity_signals, followups, contribution_events, rate_limits, audit_events, notifications, disputes, ledger_entries, payouts, payment_events, orders, xp_events, upvotes, takes, seats, products, email_tokens, sessions, auth_accounts, users, schema_migrations CASCADE;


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

-- ===== 013_trust_money_disputes =====
-- Phase 1-3 foundations: money states, clearing, platform credit, trust, ownership proof,
-- dispute ladder, messages, reports, payout requests, reminders, error log.
-- Safe to run more than once.
-- Timestamps are ISO-8601 strings; money is integer cents; flags are 0/1 integers.

-- ---- users: trust, identity, payout, 2FA ----
ALTER TABLE users ADD COLUMN IF NOT EXISTS identity_verified_at TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS legal_name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS tax_form_at TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS payout_last4 TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS payout_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS signup_key TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_flag TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS match_alerts INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS creator_warned_at TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled_at TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted_at TEXT;
CREATE INDEX IF NOT EXISTS users_payout_hash_idx ON users (payout_hash);
CREATE INDEX IF NOT EXISTS users_signup_key_idx ON users (signup_key);

-- ---- products ----
ALTER TABLE products ADD COLUMN IF NOT EXISTS work_order TEXT NOT NULL DEFAULT 'parallel';
ALTER TABLE products ADD COLUMN IF NOT EXISTS extended_at TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS settled_at TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS terms_ack_at TEXT;

-- ---- seats: pause / skip / auto-approve extension / lapse tracking ----
ALTER TABLE seats ADD COLUMN IF NOT EXISTS skipped_at TEXT;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS paused_at TEXT;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS paused_reason TEXT;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS approve_ext_at TEXT;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS hold_ms INTEGER;
ALTER TABLE seats ADD COLUMN IF NOT EXISTS first_seen_at TEXT;

-- ---- takes: evidence image ----
ALTER TABLE takes ADD COLUMN IF NOT EXISTS evidence_image_id TEXT;
ALTER TABLE takes ADD COLUMN IF NOT EXISTS checklist TEXT NOT NULL DEFAULT '';

-- ---- ledger: clearing window ----
ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS available_at TEXT;

-- ---- disputes: settle -> mediation -> final ----
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS stage TEXT NOT NULL DEFAULT 'settle';
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS settle_until TEXT;
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS creator_reply TEXT NOT NULL DEFAULT '';
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS proposal TEXT NOT NULL DEFAULT '';
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS proposal_until TEXT;
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS proposal_by TEXT;
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS proposal_percent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS judge_accepts INTEGER;
ALTER TABLE disputes ADD COLUMN IF NOT EXISTS owner_accepts INTEGER;

-- ---- uploads: object storage pointer ----
ALTER TABLE uploads ADD COLUMN IF NOT EXISTS storage_path TEXT;
ALTER TABLE uploads ADD COLUMN IF NOT EXISTS width INTEGER;
ALTER TABLE uploads ADD COLUMN IF NOT EXISTS height INTEGER;
ALTER TABLE uploads ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'table';

-- ---- platform credit (unfilled seats, tips budget) ----
CREATE TABLE IF NOT EXISTS credit_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL,
  kind TEXT NOT NULL,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  seat_id TEXT REFERENCES seats(id) ON DELETE SET NULL,
  memo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (kind, seat_id)
);
CREATE INDEX IF NOT EXISTS credit_user_idx ON credit_entries (user_id, created_at);

CREATE TABLE IF NOT EXISTS refund_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  status TEXT NOT NULL DEFAULT 'open',
  note TEXT NOT NULL DEFAULT '',
  resolution TEXT NOT NULL DEFAULT '',
  resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  resolved_at TEXT
);
CREATE INDEX IF NOT EXISTS refund_requests_status_idx ON refund_requests (status, created_at);

-- ---- ownership proof for security-tester seats ----
CREATE TABLE IF NOT EXISTS domain_proofs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host TEXT NOT NULL,
  token TEXT NOT NULL,
  method TEXT,
  verified_at TEXT,
  last_checked_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, host)
);

-- ---- per-seat message thread ----
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  attachment_id TEXT,
  masked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_seat_idx ON messages (seat_id, created_at);

-- ---- reports + moderation ----
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_kind TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  resolution TEXT NOT NULL DEFAULT '',
  resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  UNIQUE (reporter_id, target_kind, target_id)
);
CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status, created_at);

-- ---- reviewer reliability ----
CREATE TABLE IF NOT EXISTS hold_lapses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seat_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS hold_lapses_user_idx ON hold_lapses (user_id, created_at);

CREATE TABLE IF NOT EXISTS seat_reminders (
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (seat_id, kind)
);

CREATE TABLE IF NOT EXISTS role_badges (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  earned_at TEXT NOT NULL,
  PRIMARY KEY (user_id, role)
);

CREATE TABLE IF NOT EXISTS match_alert_log (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS match_alert_user_idx ON match_alert_log (user_id, created_at);

-- ---- trust and anti-abuse ----
CREATE TABLE IF NOT EXISTS account_links (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (user_a, user_b, kind)
);

CREATE TABLE IF NOT EXISTS saved_reviewers (
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (owner_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS creator_ratings (
  seat_id TEXT PRIMARY KEY REFERENCES seats(id) ON DELETE CASCADE,
  rater_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ratee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  brief_clear INTEGER NOT NULL,
  fair INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS creator_ratings_ratee_idx ON creator_ratings (ratee_id);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT NOT NULL,
  user_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (key, user_id)
);

CREATE TABLE IF NOT EXISTS table_views (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS table_views_product_idx ON table_views (product_id, created_at);

CREATE TABLE IF NOT EXISTS contractor_terms (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  accepted_at TEXT NOT NULL,
  PRIMARY KEY (user_id, version)
);

-- ---- payout requests (two-person approval above a threshold) ----
CREATE TABLE IF NOT EXISTS payout_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  method TEXT NOT NULL,
  reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  requested_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  approved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  payout_id TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS payout_requests_status_idx ON payout_requests (status, created_at);

-- ---- diagnostics ----
CREATE TABLE IF NOT EXISTS error_log (
  id TEXT PRIMARY KEY,
  message TEXT NOT NULL,
  stack TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL DEFAULT '',
  digest TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS error_log_created_idx ON error_log (created_at);

CREATE TABLE IF NOT EXISTS bug_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  page TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['credit_entries','refund_requests','domain_proofs','messages','reports','hold_lapses','seat_reminders','role_badges','match_alert_log','account_links','saved_reviewers','creator_ratings','idempotency_keys','table_views','contractor_terms','payout_requests','error_log','bug_reports']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- ===== 014_city =====
-- Marketplace City: public and room chat, and door locks for stores.
-- Timestamps are ISO-8601 strings; flags are 0/1 integers.
-- Safe to run more than once.

-- channel is 'city:YYYY-MM-DD' (public chat of that day's city) or 'room:<product id>' (inside one store).
CREATE TABLE IF NOT EXISTS city_messages (
  id TEXT PRIMARY KEY,
  channel TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  handle TEXT NOT NULL,
  name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS city_messages_channel_idx ON city_messages (channel, created_at);

-- A client can lock the door of their store. One row per locked store.
CREATE TABLE IF NOT EXISTS city_locks (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  locked INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['city_messages','city_locks']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- ===== 015_tasks_requests_brand =====
-- Marketplace City, part 2: extra tasks on a table, seat requests (an invitation to the client first), brand logo and colour.
-- Timestamps are ISO-8601 strings; flags are 0/1 integers.
-- Safe to run more than once.

ALTER TABLE products ADD COLUMN IF NOT EXISTS logo_id TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand_color TEXT NOT NULL DEFAULT '';
-- 1 = people must ask the client first; the client approves who sits (the spin-the-bottle draw is exempt).
ALTER TABLE products ADD COLUMN IF NOT EXISTS approve_seats INTEGER NOT NULL DEFAULT 0;

-- The client can add more tasks to a table after it opened. A task may belong to one seat (its holder works on it).
-- reward_cents is the planned payment, adjustable later; it is not part of the funded pool.
CREATE TABLE IF NOT EXISTS product_tasks (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  seat_id TEXT REFERENCES seats(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  due_at TEXT,
  reward_cents INTEGER NOT NULL DEFAULT 0 CHECK (reward_cents >= 0),
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'doing', 'review', 'done')),
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS product_tasks_product_idx ON product_tasks (product_id, position);

-- Someone who wants a seat asks the client first. The client approves or declines.
CREATE TABLE IF NOT EXISTS seat_requests (
  id TEXT PRIMARY KEY,
  seat_id TEXT NOT NULL REFERENCES seats(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined', 'cancelled')),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  decided_at TEXT,
  UNIQUE (seat_id, user_id)
);
CREATE INDEX IF NOT EXISTS seat_requests_product_idx ON seat_requests (product_id, status);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['product_tasks','seat_requests']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;


-- ===== 016_city_presence =====
-- Marketplace City, part 3: who is walking in the city right now (live presence, so everyone sees the same people).
-- One row per signed-in person; rows older than a few seconds are ignored and cleaned up. Timestamps are ISO-8601 strings.

CREATE TABLE IF NOT EXISTS city_presence (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  x REAL NOT NULL,
  z REAL NOT NULL,
  heading REAL NOT NULL DEFAULT 0,
  inside TEXT NOT NULL DEFAULT '',
  look TEXT NOT NULL DEFAULT '{}',
  seen_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS city_presence_day_idx ON city_presence (day, seen_at);

DO $$
BEGIN
  ALTER TABLE public.city_presence ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.city_presence FROM anon, authenticated;
END $$;

-- ===== 017_voice_signals =====
-- Marketplace City, part 4: table meetings with voice. Browsers set up peer-to-peer audio calls and pass their
-- connection offers through this short-lived table (nothing here is audio). Rows are deleted after a couple of minutes.

CREATE TABLE IF NOT EXISTS voice_signals (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  from_handle TEXT NOT NULL,
  to_handle TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL,
  payload TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS voice_signals_room_idx ON voice_signals (product_id, created_at);

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['voice_signals']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

-- ===== 018_status_limits_proposals =====
-- Marketplace City, part 5: a status line above your head, room capacity set by the client, and proposals
-- (a seat request carries a short message, one optional link and one optional image).

ALTER TABLE users ADD COLUMN IF NOT EXISTS city_status TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS city_status_kind TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS city_status_role TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS city_status_at TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS room_limit INTEGER NOT NULL DEFAULT 8;
ALTER TABLE seat_requests ADD COLUMN IF NOT EXISTS link TEXT NOT NULL DEFAULT '';
ALTER TABLE seat_requests ADD COLUMN IF NOT EXISTS upload_id TEXT;

-- these tables are already locked down; stating it again keeps every migration self-checking
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['users','products','seat_requests']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
  END LOOP;
END $$;

INSERT INTO schema_migrations (name, applied_at) VALUES ('010_whoismoth_tables.sql', now()::text), ('011_contribution_protocol.sql', now()::text), ('012_visibility_invites_uploads.sql', now()::text), ('013_trust_money_disputes.sql', now()::text), ('014_city.sql', now()::text), ('015_tasks_requests_brand.sql', now()::text), ('016_city_presence.sql', now()::text), ('017_voice_signals.sql', now()::text), ('018_status_limits_proposals.sql', now()::text) ON CONFLICT (name) DO NOTHING;
