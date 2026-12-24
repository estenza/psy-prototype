CREATE TABLE IF NOT EXISTS specialist_application_email_verifications (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS specialist_application_email_verifications_email_idx
  ON specialist_application_email_verifications (email, expires_at DESC);
