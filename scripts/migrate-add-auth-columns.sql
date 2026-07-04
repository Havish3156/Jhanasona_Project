-- ============================================================
-- JhanaSona: Add auth columns to existing users table
-- Run: psql -U postgres -d jhanasona -f scripts/migrate-add-auth-columns.sql
-- Safe to run multiple times (uses IF NOT EXISTS / DO blocks)
-- ============================================================

-- Phone number (required for non-Google local accounts)
DO $$ BEGIN
  ALTER TABLE users ADD COLUMN phone_number TEXT;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- Auth provider: 'local' or 'google'
DO $$ BEGIN
  ALTER TABLE users ADD COLUMN provider TEXT NOT NULL DEFAULT 'local';
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- Google OAuth subject ID
DO $$ BEGIN
  ALTER TABLE users ADD COLUMN google_id TEXT UNIQUE;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- Avatar URL (populated from Google profile)
DO $$ BEGIN
  ALTER TABLE users ADD COLUMN avatar_url TEXT;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- Make password_hash nullable (Google users have no password)
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- Index for google_id lookups
CREATE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id);

RAISE NOTICE 'Migration complete: auth columns added to users table.';
