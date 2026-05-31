UPDATE users
SET
  is_moderator = FALSE,
  updated_at = NOW()
WHERE role = 'specialist' AND is_moderator = TRUE;
