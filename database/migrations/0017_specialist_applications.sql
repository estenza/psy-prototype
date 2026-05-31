CREATE TABLE IF NOT EXISTS specialist_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (
    status IN ('draft', 'pending_review', 'changes_requested', 'published', 'pending_changes', 'rejected')
  ),
  payload_json JSONB NOT NULL,
  review_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL,
  reviewed_at TIMESTAMPTZ,
  reviewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS specialist_applications_status_submitted_idx
  ON specialist_applications(status, submitted_at DESC);

CREATE INDEX IF NOT EXISTS specialist_applications_user_submitted_idx
  ON specialist_applications(user_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS specialist_applications_email_submitted_idx
  ON specialist_applications(email, submitted_at DESC);
