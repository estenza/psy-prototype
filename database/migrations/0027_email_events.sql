CREATE TABLE IF NOT EXISTS email_events (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  to_email TEXT NOT NULL,
  template TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('auth', 'security', 'specialist_application', 'moderation', 'system')
  ),
  subject TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
  provider TEXT NOT NULL CHECK (provider IN ('postbox', 'telegram', 'console', 'disabled')),
  provider_message_id TEXT,
  error_message TEXT,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ,
  failed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS email_events_created_at_idx
  ON email_events(created_at DESC);

CREATE INDEX IF NOT EXISTS email_events_status_category_idx
  ON email_events(status, category, created_at DESC);

CREATE INDEX IF NOT EXISTS email_events_to_email_idx
  ON email_events(to_email, created_at DESC);

CREATE INDEX IF NOT EXISTS email_events_idempotency_key_idx
  ON email_events(idempotency_key)
  WHERE idempotency_key IS NOT NULL;

DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  SELECT conname INTO constraint_name
  FROM pg_constraint
  WHERE conrelid = 'auth_otp_codes'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%purpose%'
  LIMIT 1;

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE auth_otp_codes DROP CONSTRAINT %I', constraint_name);
  END IF;

  ALTER TABLE auth_otp_codes
    ADD CONSTRAINT auth_otp_codes_purpose_check
    CHECK (purpose IN ('sign-in', 'sign-up', 'email-change'));
END $$;
