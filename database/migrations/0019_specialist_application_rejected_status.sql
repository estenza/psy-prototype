DO $$
DECLARE
  constraint_name text;
BEGIN
  SELECT conname INTO constraint_name
  FROM pg_constraint
  WHERE conrelid = 'specialist_applications'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%pending_changes%'
  LIMIT 1;

  IF constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE specialist_applications DROP CONSTRAINT %I', constraint_name);
  END IF;
END $$;

ALTER TABLE specialist_applications
  ADD CONSTRAINT specialist_applications_status_check
  CHECK (status IN ('draft', 'pending_review', 'changes_requested', 'published', 'pending_changes', 'rejected'));
