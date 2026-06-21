ALTER TABLE content_reports
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal';

ALTER TABLE content_reports
  ADD COLUMN IF NOT EXISTS target_snapshot_title TEXT;

ALTER TABLE content_reports
  ADD COLUMN IF NOT EXISTS target_snapshot_text TEXT;

ALTER TABLE content_reports
  ADD COLUMN IF NOT EXISTS target_snapshot_metadata JSONB;

ALTER TABLE content_reports
  ADD COLUMN IF NOT EXISTS admin_note TEXT;

ALTER TABLE content_reports
  DROP CONSTRAINT IF EXISTS content_reports_object_type_check;

ALTER TABLE content_reports
  DROP CONSTRAINT IF EXISTS content_reports_reason_check;

ALTER TABLE content_reports
  DROP CONSTRAINT IF EXISTS content_reports_status_check;

ALTER TABLE content_reports
  DROP CONSTRAINT IF EXISTS content_reports_priority_check;

UPDATE content_reports
SET reason = CASE reason
  WHEN 'spam' THEN 'spam_fraud'
  WHEN 'abuse' THEN 'abuse_threats'
  WHEN 'violence' THEN 'self_harm_violence'
  WHEN 'misleading' THEN 'misleading'
  ELSE 'other'
END
WHERE reason IN (
  'spam',
  'abuse',
  'illegal',
  'pornography',
  'violence',
  'misleading',
  'politics'
);

UPDATE content_reports
SET status = CASE status
  WHEN 'reviewed' THEN 'in_review'
  WHEN 'dismissed' THEN 'rejected'
  WHEN 'action_taken' THEN 'accepted'
  ELSE 'new'
END
WHERE status IN ('open', 'reviewed', 'dismissed', 'action_taken');

UPDATE content_reports
SET priority = CASE
  WHEN reason = 'self_harm_violence' THEN 'high'
  ELSE 'normal'
END
WHERE priority IS NULL
  OR priority NOT IN ('normal', 'high');

UPDATE content_reports
SET
  target_snapshot_title = COALESCE(target_snapshot_title, posts.title),
  target_snapshot_text = COALESCE(target_snapshot_text, posts.excerpt),
  target_snapshot_metadata = COALESCE(
    target_snapshot_metadata,
    jsonb_build_object(
      'postId', posts.id,
      'postTitle', posts.title
    )
  )
FROM posts
WHERE content_reports.object_type = 'post'
  AND content_reports.post_id = posts.id;

UPDATE content_reports
SET
  target_snapshot_text = COALESCE(target_snapshot_text, post_comments.body_text),
  target_snapshot_metadata = COALESCE(
    target_snapshot_metadata,
    jsonb_build_object(
      'postId', post_comments.post_id,
      'commentId', post_comments.id
    )
  )
FROM post_comments
WHERE content_reports.object_type = 'comment'
  AND content_reports.comment_id = post_comments.id;

ALTER TABLE content_reports
  ADD CONSTRAINT content_reports_object_type_check
  CHECK (
    object_type IN (
      'post',
      'comment',
      'expert_post',
      'specialist_article',
      'specialist_profile'
    )
  );

ALTER TABLE content_reports
  ADD CONSTRAINT content_reports_reason_check
  CHECK (
    reason IN (
      'abuse_threats',
      'unsafe_communication',
      'dangerous_advice',
      'self_harm_violence',
      'spam_fraud',
      'privacy',
      'misleading',
      'other'
    )
  );

ALTER TABLE content_reports
  ADD CONSTRAINT content_reports_status_check
  CHECK (status IN ('new', 'in_review', 'accepted', 'rejected', 'closed'));

ALTER TABLE content_reports
  ADD CONSTRAINT content_reports_priority_check
  CHECK (priority IN ('normal', 'high'));

CREATE INDEX IF NOT EXISTS content_reports_priority_idx
  ON content_reports (priority, created_at DESC);

CREATE INDEX IF NOT EXISTS content_reports_object_idx
  ON content_reports (object_type, object_id);
