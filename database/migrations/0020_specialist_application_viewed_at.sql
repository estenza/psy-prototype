ALTER TABLE specialist_applications
  ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMPTZ;

ALTER TABLE specialist_applications
  ADD COLUMN IF NOT EXISTS viewed_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS specialist_applications_new_submitted_idx
  ON specialist_applications(submitted_at DESC)
  WHERE status IN ('pending_review', 'pending_changes')
    AND viewed_at IS NULL;

WITH ranked_active_applications AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY lower(email)
      ORDER BY submitted_at DESC, updated_at DESC, id DESC
    ) AS duplicate_rank
  FROM specialist_applications
  WHERE status IN ('pending_review', 'pending_changes')
)
DELETE FROM specialist_applications
WHERE id IN (
  SELECT id
  FROM ranked_active_applications
  WHERE duplicate_rank > 1
);
