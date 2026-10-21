-- OPTIONAL, DESTRUCTIVE: removes every table from the previous WhoIsMoth app
-- (Instagram suggestions tracker). Run manually in Supabase → SQL Editor only if you
-- are reusing that database and no longer need its data. Back up first.
DROP TABLE IF EXISTS snapshot_accounts, snapshots, observation_sessions, observations, report_accounts,
  account_metadata, report_results, purchase_intents, payments, payment_events, reports, visitors,
  login_tokens, sessions, users, settings, admin_audit_events, rate_limits, schema_migrations CASCADE;
