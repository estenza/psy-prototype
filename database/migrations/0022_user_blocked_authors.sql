CREATE TABLE IF NOT EXISTS user_blocked_authors (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, blocked_user_id),
  CHECK (user_id <> blocked_user_id)
);

CREATE INDEX IF NOT EXISTS user_blocked_authors_user_id_idx
  ON user_blocked_authors (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS user_blocked_authors_blocked_user_id_idx
  ON user_blocked_authors (blocked_user_id);
