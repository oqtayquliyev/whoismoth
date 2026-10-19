-- WhoIsMoth: store the official profile photo URL when Business Discovery is configured (SQLite).
ALTER TABLE report_accounts ADD COLUMN photo_url TEXT;
