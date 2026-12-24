ALTER TABLE user_notification_preferences
  ADD COLUMN IF NOT EXISTS new_followers_enabled BOOLEAN NOT NULL DEFAULT TRUE;
