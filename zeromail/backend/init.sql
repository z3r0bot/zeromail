-- ZeroMail MVP - Day 1 schema (dev)
-- NOTE: This is a starter schema for development. We'll evolve it as endpoints land.

BEGIN;

-- UUID support
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- users
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  username VARCHAR(50) NOT NULL,
  email VARCHAR(255) NOT NULL,

  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,

  public_key TEXT,
  encrypted_private_key TEXT,

  -- 2FA fields (placeholder for later)
  twofa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  twofa_secret TEXT,
  twofa_recovery_codes TEXT,

  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at);

-- ============================================================================
-- emails
-- ============================================================================
CREATE TABLE IF NOT EXISTS emails (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- foldering / state
  folder VARCHAR(32) NOT NULL DEFAULT 'inbox', -- inbox|sent|drafts|trash|spam|archive
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  is_starred BOOLEAN NOT NULL DEFAULT FALSE,

  -- metadata
  from_address VARCHAR(255),
  to_addresses TEXT,      -- comma-separated for now
  cc_addresses TEXT,
  bcc_addresses TEXT,
  subject TEXT,
  sent_at TIMESTAMPTZ,

  -- encryption-related fields (MVP placeholders)
  encryption_version VARCHAR(32) NOT NULL DEFAULT 'v1',
  encrypted_subject TEXT,
  encrypted_body TEXT,
  encrypted_headers TEXT,
  encrypted_attachments JSONB,
  encryption_key_id TEXT,
  iv TEXT,
  auth_tag TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_emails_user_id ON emails (user_id);
CREATE INDEX IF NOT EXISTS idx_emails_user_folder ON emails (user_id, folder);
CREATE INDEX IF NOT EXISTS idx_emails_user_folder_sent_at ON emails (user_id, folder, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_emails_user_is_read ON emails (user_id, is_read);

-- ============================================================================
-- sessions (JWT session tracking)
-- ============================================================================
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  jwt_id VARCHAR(128) NOT NULL, -- jti
  refresh_token_hash TEXT,

  ip_address VARCHAR(64),
  user_agent TEXT,

  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_jwt_id ON sessions (jwt_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

-- ============================================================================
-- audit_logs (security event logging)
-- ============================================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  user_id UUID REFERENCES users(id) ON DELETE SET NULL,

  event_type VARCHAR(64) NOT NULL, -- login_success|login_failure|password_change|2fa_enabled|etc
  event_action VARCHAR(64),
  metadata JSONB,

  ip_address VARCHAR(64),
  user_agent TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_event_type ON audit_logs (event_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC);

-- ============================================================================
-- Seed: dev test user
-- ============================================================================
INSERT INTO users (username, email, password_hash, salt, twofa_enabled, is_active)
VALUES ('testuser', 'test@zerodomain.co', 'dev-placeholder-hash', 'dev-placeholder-salt', FALSE, TRUE)
ON CONFLICT (email) DO NOTHING;

COMMIT;

