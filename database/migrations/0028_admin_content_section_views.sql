CREATE TABLE IF NOT EXISTS admin_content_section_views (
  section_key TEXT PRIMARY KEY CHECK (section_key IN ('posts', 'comments')),
  viewed_at TIMESTAMPTZ NOT NULL,
  viewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL
);

