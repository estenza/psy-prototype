DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'specialist_application_email_verifications'
      AND column_name = 'purpose'
  ) THEN
    ALTER TABLE specialist_application_email_verifications
      ADD COLUMN purpose TEXT NOT NULL DEFAULT 'specialist_application';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS specialist_application_email_verifications_purpose_email_idx
  ON specialist_application_email_verifications (purpose, email, expires_at DESC);
