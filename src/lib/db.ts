import "server-only";

import { randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { getAppEnvironment } from "@/lib/app-env";

const DATABASE_PATH =
  process.env.AUTH_DATABASE_PATH?.trim() || join(process.cwd(), "data", "app.db");

type GlobalDatabaseCache = typeof globalThis & {
  __psyPrototypeDatabase?: DatabaseSync;
};

function readTableColumns(database: DatabaseSync, tableName: string) {
  return database
    .prepare(`PRAGMA table_info(${tableName})`)
    .all() as Array<{
    name: string;
  }>;
}

function readForeignKeys(database: DatabaseSync, tableName: string) {
  return database
    .prepare(`PRAGMA foreign_key_list(${tableName})`)
    .all() as Array<{
    table: string;
  }>;
}

function tableExists(database: DatabaseSync, tableName: string) {
  const row = database
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1")
    .get(tableName);

  return Boolean(row);
}

function renameTableIfNeeded(database: DatabaseSync, oldName: string, newName: string) {
  if (!tableExists(database, oldName) || tableExists(database, newName)) {
    return;
  }

  database.exec(`ALTER TABLE ${oldName} RENAME TO ${newName};`);
}

function renameColumnIfNeeded(
  database: DatabaseSync,
  tableName: string,
  oldName: string,
  newName: string,
) {
  if (!tableExists(database, tableName)) {
    return;
  }

  const columns = new Set(readTableColumns(database, tableName).map((column) => column.name));

  if (!columns.has(oldName) || columns.has(newName)) {
    return;
  }

  database.exec(`ALTER TABLE ${tableName} RENAME COLUMN ${oldName} TO ${newName};`);
}

function migrateLegacyPostTables(database: DatabaseSync) {
  database.exec("PRAGMA foreign_keys = OFF;");
  renameTableIfNeeded(database, "discussions", "posts");
  renameTableIfNeeded(database, "discussion_reactions", "post_reactions");
  renameTableIfNeeded(database, "discussion_comments", "post_comments");
  renameTableIfNeeded(database, "discussion_comment_reactions", "post_comment_reactions");
  renameTableIfNeeded(database, "discussion_comment_reports", "post_comment_reports");
  renameColumnIfNeeded(database, "post_reactions", "discussion_id", "post_id");
  renameColumnIfNeeded(database, "post_comments", "discussion_id", "post_id");
  database.exec("PRAGMA foreign_keys = ON;");
}

function createUsersTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      nickname TEXT UNIQUE,
      first_name TEXT,
      last_name TEXT,
      patronymic TEXT,
      avatar_url TEXT,
      avatar_source_url TEXT,
      avatar_card_url TEXT,
      profile_cover_url TEXT,
      profile_description TEXT,
      education_json TEXT NOT NULL DEFAULT '[]',
      specialties_json TEXT NOT NULL DEFAULT '[]',
      work_topics_json TEXT NOT NULL DEFAULT '[]',
      specialist_gender TEXT CHECK (specialist_gender IS NULL OR specialist_gender IN ('female', 'male')),
      specialist_birth_date TEXT,
      specialist_phone_country TEXT,
      specialist_phone_number TEXT,
      specialist_telegram_url TEXT,
      specialist_max_url TEXT,
      specialist_whatsapp_url TEXT,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'specialist')),
      specialist_status TEXT NOT NULL DEFAULT 'none' CHECK (
        specialist_status IN ('none', 'pending', 'verified', 'rejected', 'suspended')
      ),
      is_moderator INTEGER NOT NULL DEFAULT 0 CHECK (is_moderator IN (0, 1)),
      is_banned INTEGER NOT NULL DEFAULT 0 CHECK (is_banned IN (0, 1)),
      ban_reason TEXT,
      onboarding_step TEXT NOT NULL DEFAULT 'role' CHECK (
        onboarding_step IN ('role', 'user-profile', 'specialist-profile', 'complete')
      ),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function ensureUsersTableColumns(database: DatabaseSync) {
  const columns = new Set(readTableColumns(database, "users").map((column) => column.name));

  if (!columns.has("avatar_source_url")) {
    database.exec("ALTER TABLE users ADD COLUMN avatar_source_url TEXT;");
  }

  if (!columns.has("avatar_card_url")) {
    database.exec("ALTER TABLE users ADD COLUMN avatar_card_url TEXT;");
  }

  if (!columns.has("profile_description")) {
    database.exec("ALTER TABLE users ADD COLUMN profile_description TEXT;");
  }

  if (!columns.has("profile_cover_url")) {
    database.exec("ALTER TABLE users ADD COLUMN profile_cover_url TEXT;");
  }

  if (!columns.has("education_json")) {
    database.exec("ALTER TABLE users ADD COLUMN education_json TEXT NOT NULL DEFAULT '[]';");
  }

  if (!columns.has("specialties_json")) {
    database.exec("ALTER TABLE users ADD COLUMN specialties_json TEXT NOT NULL DEFAULT '[]';");
  }

  if (!columns.has("work_topics_json")) {
    database.exec("ALTER TABLE users ADD COLUMN work_topics_json TEXT NOT NULL DEFAULT '[]';");
  }

  if (!columns.has("specialist_gender")) {
    database.exec("ALTER TABLE users ADD COLUMN specialist_gender TEXT CHECK (specialist_gender IS NULL OR specialist_gender IN ('female', 'male'));");
  }

  if (!columns.has("specialist_birth_date")) {
    database.exec("ALTER TABLE users ADD COLUMN specialist_birth_date TEXT;");
  }

  if (!columns.has("specialist_phone_country")) {
    database.exec("ALTER TABLE users ADD COLUMN specialist_phone_country TEXT;");
  }

  if (!columns.has("specialist_phone_number")) {
    database.exec("ALTER TABLE users ADD COLUMN specialist_phone_number TEXT;");
  }

  if (!columns.has("specialist_telegram_url")) {
    database.exec("ALTER TABLE users ADD COLUMN specialist_telegram_url TEXT;");
  }

  if (!columns.has("specialist_max_url")) {
    database.exec("ALTER TABLE users ADD COLUMN specialist_max_url TEXT;");
  }

  if (!columns.has("specialist_whatsapp_url")) {
    database.exec("ALTER TABLE users ADD COLUMN specialist_whatsapp_url TEXT;");
  }

  if (!columns.has("is_banned")) {
    database.exec("ALTER TABLE users ADD COLUMN is_banned INTEGER NOT NULL DEFAULT 0;");
  }

  if (!columns.has("ban_reason")) {
    database.exec("ALTER TABLE users ADD COLUMN ban_reason TEXT;");
  }
}

function repairSpecialistModeratorFlags(database: DatabaseSync) {
  database
    .prepare(`
      UPDATE users
      SET
        is_moderator = 0,
        updated_at = ?
      WHERE role = 'specialist' AND is_moderator = 1
    `)
    .run(new Date().toISOString());
}

function readJsonArrayValue(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function createSpecialistApplicationsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS specialist_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      email TEXT NOT NULL,
      status TEXT NOT NULL CHECK (
        status IN ('draft', 'pending_review', 'changes_requested', 'published', 'pending_changes', 'rejected')
      ),
      payload_json TEXT NOT NULL,
      review_json TEXT NOT NULL DEFAULT '{}',
      submitted_at TEXT NOT NULL,
      reviewed_at TEXT,
      reviewed_by_user_id TEXT,
      viewed_at TEXT,
      viewed_by_user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
      FOREIGN KEY (reviewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
      FOREIGN KEY (viewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS specialist_applications_status_submitted_idx
      ON specialist_applications (status, submitted_at DESC);

    CREATE INDEX IF NOT EXISTS specialist_applications_user_submitted_idx
      ON specialist_applications (user_id, submitted_at DESC);

    CREATE INDEX IF NOT EXISTS specialist_applications_email_submitted_idx
      ON specialist_applications (email, submitted_at DESC);
  `);
}

function createSpecialistApplicationEmailVerificationsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS specialist_application_email_verifications (
      token_hash TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL DEFAULT 'specialist_application',
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS specialist_application_email_verifications_email_idx
      ON specialist_application_email_verifications (email, expires_at DESC);
  `);

  const columns = new Set(
    readTableColumns(database, "specialist_application_email_verifications").map(
      (column) => column.name,
    ),
  );

  if (!columns.has("purpose")) {
    database.exec(`
      ALTER TABLE specialist_application_email_verifications
        ADD COLUMN purpose TEXT NOT NULL DEFAULT 'specialist_application';
    `);
  }

  database.exec(`
    CREATE INDEX IF NOT EXISTS specialist_application_email_verifications_purpose_email_idx
      ON specialist_application_email_verifications (purpose, email, expires_at DESC);
  `);
}

function ensureSpecialistApplicationsTableColumns(database: DatabaseSync) {
  const columns = new Set(
    readTableColumns(database, "specialist_applications").map((column) => column.name),
  );

  if (!columns.has("viewed_at")) {
    database.exec("ALTER TABLE specialist_applications ADD COLUMN viewed_at TEXT;");
  }

  if (!columns.has("viewed_by_user_id")) {
    database.exec("ALTER TABLE specialist_applications ADD COLUMN viewed_by_user_id TEXT;");
  }

  database.exec(`
    CREATE INDEX IF NOT EXISTS specialist_applications_new_submitted_idx
      ON specialist_applications (submitted_at DESC)
      WHERE status IN ('pending_review', 'pending_changes')
        AND viewed_at IS NULL;
  `);
}

function repairDuplicateActiveSpecialistApplications(database: DatabaseSync) {
  database.exec(`
    DELETE FROM specialist_applications
    WHERE id IN (
      SELECT id
      FROM (
        SELECT
          id,
          row_number() OVER (
            PARTITION BY lower(email)
            ORDER BY submitted_at DESC, updated_at DESC, id DESC
          ) AS duplicate_rank
        FROM specialist_applications
        WHERE status IN ('pending_review', 'pending_changes')
      )
      WHERE duplicate_rank > 1
    );
  `);
}

function migrateSpecialistApplicationsRejectedStatus(database: DatabaseSync) {
  const row = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'specialist_applications' LIMIT 1")
    .get() as { sql?: string } | undefined;

  if (!row?.sql || row.sql.includes("'rejected'")) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;
    ALTER TABLE specialist_applications RENAME TO specialist_applications_legacy_status;
  `);

  createSpecialistApplicationsTable(database);

  database.exec(`
    INSERT INTO specialist_applications (
      id,
      user_id,
      email,
      status,
      payload_json,
      review_json,
      submitted_at,
      reviewed_at,
      reviewed_by_user_id,
      viewed_at,
      viewed_by_user_id,
      created_at,
      updated_at
    )
    SELECT
      id,
      user_id,
      email,
      status,
      payload_json,
      review_json,
      submitted_at,
      reviewed_at,
      reviewed_by_user_id,
      NULL,
      NULL,
      created_at,
      updated_at
    FROM specialist_applications_legacy_status;

    DROP TABLE specialist_applications_legacy_status;
    PRAGMA foreign_keys = ON;
  `);

  createSpecialistApplicationsTable(database);
}

const SPECIALIST_APPLICATION_ID_MIN = 10_000_000;
const SPECIALIST_APPLICATION_ID_MAX = 100_000_000;

function createSpecialistApplicationId(database: DatabaseSync) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const id = String(randomInt(SPECIALIST_APPLICATION_ID_MIN, SPECIALIST_APPLICATION_ID_MAX));
    const row = database
      .prepare("SELECT 1 AS record_exists FROM specialist_applications WHERE id = ? LIMIT 1")
      .get(id);

    if (!row) {
      return id;
    }
  }

  throw new Error("Failed to generate unique specialist application id.");
}

function repairPendingSpecialistApplicationRecords(database: DatabaseSync) {
  const pendingUsersWithoutApplication = database
    .prepare(`
      SELECT
        id,
        email,
        display_name,
        first_name,
        last_name,
        patronymic,
        avatar_url,
        avatar_source_url,
        avatar_card_url,
        profile_description,
        education_json,
        specialties_json,
        work_topics_json,
        specialist_gender,
        specialist_birth_date,
        specialist_phone_country,
        specialist_phone_number,
        specialist_telegram_url,
        specialist_max_url,
        specialist_whatsapp_url,
        updated_at
      FROM users
      WHERE role = 'specialist'
        AND specialist_status = 'pending'
        AND NOT EXISTS (
          SELECT 1
          FROM specialist_applications
          WHERE specialist_applications.user_id = users.id
            AND specialist_applications.status IN ('pending_review', 'pending_changes')
        )
    `)
    .all() as Array<{
      id: string;
      email: string;
      display_name: string;
      first_name: string | null;
      last_name: string | null;
      patronymic: string | null;
      avatar_url: string | null;
      avatar_source_url: string | null;
      avatar_card_url: string | null;
      profile_description: string | null;
      education_json: string;
      specialties_json: string;
      work_topics_json: string;
      specialist_gender: string | null;
      specialist_birth_date: string | null;
      specialist_phone_country: string | null;
      specialist_phone_number: string | null;
      specialist_telegram_url: string | null;
      specialist_max_url: string | null;
      specialist_whatsapp_url: string | null;
      updated_at: string;
    }>;

  if (pendingUsersWithoutApplication.length === 0) {
    return;
  }

  const insertApplication = database.prepare(`
    INSERT INTO specialist_applications (
      id,
      user_id,
      email,
      status,
      payload_json,
      review_json,
      submitted_at,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, 'pending_review', ?, '{}', ?, ?, ?)
  `);

  for (const user of pendingUsersWithoutApplication) {
    const submittedAt = user.updated_at || new Date().toISOString();
    const payload = {
      avatarCardUrl: user.avatar_card_url,
      avatarSourceUrl: user.avatar_source_url,
      avatarUrl: user.avatar_url,
      displayName: user.display_name,
      education: readJsonArrayValue(user.education_json),
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      patronymic: user.patronymic,
      profileDescription: user.profile_description,
      role: "specialist",
      specialties: readJsonArrayValue(user.specialties_json),
      specialistApplication: null,
      specialistBirthDate: user.specialist_birth_date,
      specialistGender: user.specialist_gender,
      specialistMaxUrl: user.specialist_max_url,
      specialistPhoneCountry: user.specialist_phone_country,
      specialistPhoneNumber: user.specialist_phone_number,
      specialistTelegramUrl: user.specialist_telegram_url,
      specialistWhatsappUrl: user.specialist_whatsapp_url,
      workTopics: readJsonArrayValue(user.work_topics_json),
    };

    insertApplication.run(
      createSpecialistApplicationId(database),
      user.id,
      user.email,
      JSON.stringify(payload),
      submittedAt,
      submittedAt,
      submittedAt,
    );
  }
}

function createPostsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      author_user_id TEXT NOT NULL,
      intent TEXT NOT NULL CHECK (intent IN ('support', 'discussion')),
      topic TEXT CHECK (
        topic IS NULL OR topic IN (
          'relationships',
          'emotions',
          'self-esteem',
          'family',
          'work-money',
          'habits-addictions',
          'crisis-loss',
          'self-development',
          'social-situations',
          'hard-states'
        )
      ),
      subtopic TEXT,
      title TEXT NOT NULL,
      body_html TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      media_type TEXT CHECK (media_type IS NULL OR media_type IN ('image')),
      media_url TEXT,
      media_alt TEXT,
      comments_count INTEGER NOT NULL DEFAULT 0,
      likes_count INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (author_user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS posts_created_at_idx
      ON posts (created_at DESC);
    CREATE INDEX IF NOT EXISTS posts_author_user_id_idx
      ON posts (author_user_id);

    CREATE TABLE IF NOT EXISTS post_reactions (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reaction_type TEXT NOT NULL DEFAULT 'like' CHECK (reaction_type IN ('like')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      UNIQUE (post_id, user_id, reaction_type)
    );

    CREATE INDEX IF NOT EXISTS post_reactions_post_id_idx
      ON post_reactions (post_id);
    CREATE INDEX IF NOT EXISTS post_reactions_user_id_idx
      ON post_reactions (user_id);

    CREATE TABLE IF NOT EXISTS user_profile_favorite_posts (
      user_id TEXT NOT NULL,
      post_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS user_profile_favorite_posts_user_id_idx
      ON user_profile_favorite_posts (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS user_profile_favorite_posts_post_id_idx
      ON user_profile_favorite_posts (post_id);
  `);
}

function createPostViewsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS post_views (
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS post_views_user_id_idx
      ON post_views (user_id);
  `);
}

function ensurePostsTableColumns(database: DatabaseSync) {
  const columns = new Set(readTableColumns(database, "posts").map((column) => column.name));

  if (!columns.has("views_count")) {
    database.exec("ALTER TABLE posts ADD COLUMN views_count INTEGER NOT NULL DEFAULT 0;");
  }

  if (!columns.has("status")) {
    database.exec("ALTER TABLE posts ADD COLUMN status TEXT NOT NULL DEFAULT 'published';");
  }

  if (!columns.has("hidden_reason")) {
    database.exec("ALTER TABLE posts ADD COLUMN hidden_reason TEXT;");
  }

  if (!columns.has("hidden_at")) {
    database.exec("ALTER TABLE posts ADD COLUMN hidden_at TEXT;");
  }

  if (!columns.has("deleted_at")) {
    database.exec("ALTER TABLE posts ADD COLUMN deleted_at TEXT;");
  }

  if (!columns.has("subtopic")) {
    database.exec("ALTER TABLE posts ADD COLUMN subtopic TEXT;");
  }

  database.exec(`
    CREATE INDEX IF NOT EXISTS posts_status_created_at_idx
      ON posts (status, created_at DESC);
  `);
}

function createUserIgnoredAuthorsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS user_ignored_authors (
      user_id TEXT NOT NULL,
      ignored_user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, ignored_user_id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (ignored_user_id) REFERENCES users (id) ON DELETE CASCADE,
      CHECK (user_id <> ignored_user_id)
    );

    CREATE INDEX IF NOT EXISTS user_ignored_authors_user_id_idx
      ON user_ignored_authors (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS user_ignored_authors_ignored_user_id_idx
      ON user_ignored_authors (ignored_user_id);
  `);
}

function createUserBlockedAuthorsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS user_blocked_authors (
      user_id TEXT NOT NULL,
      blocked_user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, blocked_user_id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (blocked_user_id) REFERENCES users (id) ON DELETE CASCADE,
      CHECK (user_id <> blocked_user_id)
    );

    CREATE INDEX IF NOT EXISTS user_blocked_authors_user_id_idx
      ON user_blocked_authors (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS user_blocked_authors_blocked_user_id_idx
      ON user_blocked_authors (blocked_user_id);
  `);
}

function createUserBookmarksTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS user_bookmarked_posts (
      user_id TEXT NOT NULL,
      post_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS user_bookmarked_posts_user_id_idx
      ON user_bookmarked_posts (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS user_bookmarked_posts_post_id_idx
      ON user_bookmarked_posts (post_id);
  `);
}

function createUserFollowsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS user_followed_posts (
      user_id TEXT NOT NULL,
      post_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, post_id),
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS user_followed_posts_user_id_idx
      ON user_followed_posts (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS user_followed_posts_post_id_idx
      ON user_followed_posts (post_id);

    CREATE TABLE IF NOT EXISTS user_followed_authors (
      follower_user_id TEXT NOT NULL,
      followed_user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (follower_user_id, followed_user_id),
      FOREIGN KEY (follower_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (followed_user_id) REFERENCES users (id) ON DELETE CASCADE,
      CHECK (follower_user_id <> followed_user_id)
    );

    CREATE INDEX IF NOT EXISTS user_followed_authors_follower_user_id_idx
      ON user_followed_authors (follower_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS user_followed_authors_followed_user_id_idx
      ON user_followed_authors (followed_user_id);
  `);
}

function createNotificationsTables(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS user_notification_preferences (
      user_id TEXT PRIMARY KEY,
      post_replies_enabled INTEGER NOT NULL DEFAULT 1 CHECK (post_replies_enabled IN (0, 1)),
      direct_replies_enabled INTEGER NOT NULL DEFAULT 1 CHECK (direct_replies_enabled IN (0, 1)),
      followed_post_replies_enabled INTEGER NOT NULL DEFAULT 1 CHECK (followed_post_replies_enabled IN (0, 1)),
      followed_author_posts_enabled INTEGER NOT NULL DEFAULT 1 CHECK (followed_author_posts_enabled IN (0, 1)),
      new_followers_enabled INTEGER NOT NULL DEFAULT 1 CHECK (new_followers_enabled IN (0, 1)),
      system_messages_enabled INTEGER NOT NULL DEFAULT 1 CHECK (system_messages_enabled IN (0, 1)),
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_notifications (
      id TEXT PRIMARY KEY,
      recipient_user_id TEXT NOT NULL,
      actor_user_id TEXT,
      type TEXT NOT NULL CHECK (
        type IN (
          'post_reply',
          'direct_reply',
          'followed_post_reply',
          'followed_author_post',
          'system'
        )
      ),
      post_id TEXT,
      comment_id TEXT,
      title TEXT NOT NULL,
      body TEXT,
      href TEXT NOT NULL,
      dedupe_key TEXT NOT NULL,
      read_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (recipient_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL,
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
      FOREIGN KEY (comment_id) REFERENCES post_comments (id) ON DELETE CASCADE,
      UNIQUE (recipient_user_id, dedupe_key)
    );

    CREATE INDEX IF NOT EXISTS user_notifications_recipient_created_at_idx
      ON user_notifications (recipient_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS user_notifications_recipient_read_at_idx
      ON user_notifications (recipient_user_id, read_at);
  `);
}

function createNotificationOutboxTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS notification_outbox (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL CHECK (
        event_type IN ('post.published', 'comment.created', 'author.followed')
      ),
      aggregate_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'processing', 'processed', 'failed')
      ),
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      available_at TEXT NOT NULL,
      processing_started_at TEXT,
      processed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS notification_outbox_pending_idx
      ON notification_outbox (status, available_at, created_at);

    CREATE INDEX IF NOT EXISTS notification_outbox_aggregate_idx
      ON notification_outbox (event_type, aggregate_id);
  `);
}

function migrateNotificationPreferenceColumns(database: DatabaseSync) {
  renameColumnIfNeeded(
    database,
    "user_notification_preferences",
    "bookmarked_post_replies_enabled",
    "followed_post_replies_enabled",
  );

  const columns = new Set(
    readTableColumns(database, "user_notification_preferences").map((column) => column.name),
  );

  if (!columns.has("new_followers_enabled")) {
    database.exec(`
      ALTER TABLE user_notification_preferences
        ADD COLUMN new_followers_enabled INTEGER NOT NULL DEFAULT 1 CHECK (new_followers_enabled IN (0, 1));
    `);
  }
}

function migrateNotificationOutboxEventTypes(database: DatabaseSync) {
  if (!tableExists(database, "notification_outbox")) {
    return;
  }

  const row = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'notification_outbox' LIMIT 1")
    .get() as { sql?: string } | undefined;
  const tableSql = row?.sql ?? "";

  if (tableSql.includes("'author.followed'")) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;
    ALTER TABLE notification_outbox RENAME TO notification_outbox_legacy_event_type;
  `);

  createNotificationOutboxTable(database);

  database.exec(`
    INSERT INTO notification_outbox (
      id,
      event_type,
      aggregate_id,
      payload_json,
      status,
      attempts,
      last_error,
      available_at,
      processing_started_at,
      processed_at,
      created_at
    )
    SELECT
      id,
      event_type,
      aggregate_id,
      payload_json,
      status,
      attempts,
      last_error,
      available_at,
      processing_started_at,
      processed_at,
      created_at
    FROM notification_outbox_legacy_event_type;

    DROP TABLE notification_outbox_legacy_event_type;
    PRAGMA foreign_keys = ON;
  `);
}

function migrateLegacyNotificationTypes(database: DatabaseSync) {
  if (!tableExists(database, "user_notifications")) {
    return;
  }

  const row = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'user_notifications' LIMIT 1")
    .get() as { sql?: string } | undefined;
  const tableSql = row?.sql ?? "";

  if (!tableSql.includes("'bookmarked_post_reply'") || tableSql.includes("'followed_post_reply'")) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;
    ALTER TABLE user_notifications RENAME TO user_notifications_legacy_type;
  `);

  createNotificationsTables(database);

  database.exec(`
    INSERT INTO user_notifications (
      id,
      recipient_user_id,
      actor_user_id,
      type,
      post_id,
      comment_id,
      title,
      body,
      href,
      dedupe_key,
      read_at,
      created_at
    )
    SELECT
      id,
      recipient_user_id,
      actor_user_id,
      CASE
        WHEN type = 'bookmarked_post_reply' THEN 'followed_post_reply'
        ELSE type
      END,
      post_id,
      comment_id,
      title,
      body,
      href,
      dedupe_key,
      read_at,
      created_at
    FROM user_notifications_legacy_type;

    DROP TABLE user_notifications_legacy_type;
    PRAGMA foreign_keys = ON;
  `);
}

function createPostCommentsTables(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS post_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      author_user_id TEXT NOT NULL,
      parent_comment_id TEXT,
      root_comment_id TEXT,
      depth INTEGER NOT NULL DEFAULT 0 CHECK (depth IN (0, 1)),
      body_html TEXT NOT NULL,
      body_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published' CHECK (
        status IN ('published', 'hidden', 'deleted', 'pending')
      ),
      hidden_reason TEXT,
      likes_count INTEGER NOT NULL DEFAULT 0,
      replies_count INTEGER NOT NULL DEFAULT 0,
      reports_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      edited_at TEXT,
      hidden_at TEXT,
      deleted_at TEXT,
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
      FOREIGN KEY (author_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (parent_comment_id) REFERENCES post_comments (id) ON DELETE CASCADE,
      FOREIGN KEY (root_comment_id) REFERENCES post_comments (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS post_comments_post_id_idx
      ON post_comments (post_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS post_comments_parent_comment_id_idx
      ON post_comments (parent_comment_id);
    CREATE INDEX IF NOT EXISTS post_comments_root_comment_id_idx
      ON post_comments (root_comment_id);
    CREATE INDEX IF NOT EXISTS post_comments_status_idx
      ON post_comments (status);

    CREATE TABLE IF NOT EXISTS post_comment_reactions (
      id TEXT PRIMARY KEY,
      comment_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reaction_type TEXT NOT NULL DEFAULT 'like' CHECK (reaction_type IN ('like')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (comment_id) REFERENCES post_comments (id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
      UNIQUE (comment_id, user_id, reaction_type)
    );

    CREATE INDEX IF NOT EXISTS post_comment_reactions_comment_id_idx
      ON post_comment_reactions (comment_id);
    CREATE INDEX IF NOT EXISTS post_comment_reactions_user_id_idx
      ON post_comment_reactions (user_id);

    CREATE TABLE IF NOT EXISTS post_comment_reports (
      id TEXT PRIMARY KEY,
      comment_id TEXT NOT NULL,
      reporter_user_id TEXT NOT NULL,
      reason TEXT,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (
        status IN ('open', 'reviewed', 'dismissed', 'resolved')
      ),
      resolution_note TEXT,
      resolved_by_user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      resolved_at TEXT,
      FOREIGN KEY (comment_id) REFERENCES post_comments (id) ON DELETE CASCADE,
      FOREIGN KEY (reporter_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
      UNIQUE (comment_id, reporter_user_id)
    );

    CREATE INDEX IF NOT EXISTS post_comment_reports_comment_id_idx
      ON post_comment_reports (comment_id);
    CREATE INDEX IF NOT EXISTS post_comment_reports_status_idx
      ON post_comment_reports (status, created_at DESC);
  `);
}

function createAdminContentSectionViewsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS admin_content_section_views (
      section_key TEXT PRIMARY KEY CHECK (section_key IN ('posts', 'comments')),
      viewed_at TEXT NOT NULL,
      viewed_by_user_id TEXT,
      FOREIGN KEY (viewed_by_user_id) REFERENCES users (id) ON DELETE SET NULL
    );
  `);
}

function createContentReportsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS content_reports (
      id TEXT PRIMARY KEY,
      object_type TEXT NOT NULL CHECK (
        object_type IN (
          'post',
          'comment',
          'expert_post',
          'specialist_article',
          'specialist_profile'
        )
      ),
      object_id TEXT NOT NULL,
      post_id TEXT,
      comment_id TEXT,
      reporter_user_id TEXT NOT NULL,
      content_author_user_id TEXT NOT NULL,
      reason TEXT NOT NULL CHECK (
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
      ),
      details TEXT,
      status TEXT NOT NULL DEFAULT 'new' CHECK (
        status IN ('new', 'in_review', 'accepted', 'rejected', 'closed')
      ),
      priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high')),
      target_snapshot_title TEXT,
      target_snapshot_text TEXT,
      target_snapshot_metadata TEXT,
      admin_note TEXT,
      resolved_by_user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      resolved_at TEXT,
      UNIQUE (object_type, object_id, reporter_user_id),
      CHECK (
        (object_type = 'post' AND post_id = object_id AND comment_id IS NULL)
        OR
        (object_type = 'comment' AND comment_id = object_id AND post_id IS NOT NULL)
        OR
        (object_type IN ('expert_post', 'specialist_article', 'specialist_profile'))
      ),
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
      FOREIGN KEY (comment_id) REFERENCES post_comments (id) ON DELETE CASCADE,
      FOREIGN KEY (reporter_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (content_author_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS content_reports_created_at_idx
      ON content_reports (created_at DESC);
    CREATE INDEX IF NOT EXISTS content_reports_status_idx
      ON content_reports (status, created_at DESC);
    CREATE INDEX IF NOT EXISTS content_reports_object_type_idx
      ON content_reports (object_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS content_reports_reason_idx
      ON content_reports (reason, created_at DESC);
    CREATE INDEX IF NOT EXISTS content_reports_priority_idx
      ON content_reports (priority, created_at DESC);
    CREATE INDEX IF NOT EXISTS content_reports_object_idx
      ON content_reports (object_type, object_id);
    CREATE INDEX IF NOT EXISTS content_reports_reporter_user_id_idx
      ON content_reports (reporter_user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS content_reports_content_author_user_id_idx
      ON content_reports (content_author_user_id, created_at DESC);
  `);
}

function migrateContentReportsTable(database: DatabaseSync) {
  if (!tableExists(database, "content_reports")) {
    return;
  }

  const columns = new Set(readTableColumns(database, "content_reports").map((column) => column.name));
  const schemaRow = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'content_reports' LIMIT 1")
    .get() as { sql?: string } | undefined;
  const tableSql = schemaRow?.sql ?? "";
  const isModern =
    columns.has("priority")
    && columns.has("target_snapshot_title")
    && columns.has("target_snapshot_text")
    && columns.has("target_snapshot_metadata")
    && columns.has("admin_note")
    && tableSql.includes("self_harm_violence");

  if (isModern) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;

    CREATE TABLE IF NOT EXISTS content_reports_next (
      id TEXT PRIMARY KEY,
      object_type TEXT NOT NULL CHECK (
        object_type IN (
          'post',
          'comment',
          'expert_post',
          'specialist_article',
          'specialist_profile'
        )
      ),
      object_id TEXT NOT NULL,
      post_id TEXT,
      comment_id TEXT,
      reporter_user_id TEXT NOT NULL,
      content_author_user_id TEXT NOT NULL,
      reason TEXT NOT NULL CHECK (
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
      ),
      details TEXT,
      status TEXT NOT NULL DEFAULT 'new' CHECK (
        status IN ('new', 'in_review', 'accepted', 'rejected', 'closed')
      ),
      priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high')),
      target_snapshot_title TEXT,
      target_snapshot_text TEXT,
      target_snapshot_metadata TEXT,
      admin_note TEXT,
      resolved_by_user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      resolved_at TEXT,
      UNIQUE (object_type, object_id, reporter_user_id),
      CHECK (
        (object_type = 'post' AND post_id = object_id AND comment_id IS NULL)
        OR
        (object_type = 'comment' AND comment_id = object_id AND post_id IS NOT NULL)
        OR
        (object_type IN ('expert_post', 'specialist_article', 'specialist_profile'))
      ),
      FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE CASCADE,
      FOREIGN KEY (comment_id) REFERENCES post_comments (id) ON DELETE CASCADE,
      FOREIGN KEY (reporter_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (content_author_user_id) REFERENCES users (id) ON DELETE CASCADE,
      FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE SET NULL
    );

    INSERT OR IGNORE INTO content_reports_next (
      id,
      object_type,
      object_id,
      post_id,
      comment_id,
      reporter_user_id,
      content_author_user_id,
      reason,
      details,
      status,
      priority,
      target_snapshot_title,
      target_snapshot_text,
      target_snapshot_metadata,
      admin_note,
      resolved_by_user_id,
      created_at,
      updated_at,
      resolved_at
    )
    SELECT
      content_reports.id,
      content_reports.object_type,
      content_reports.object_id,
      content_reports.post_id,
      content_reports.comment_id,
      content_reports.reporter_user_id,
      content_reports.content_author_user_id,
      CASE content_reports.reason
        WHEN 'spam' THEN 'spam_fraud'
        WHEN 'abuse' THEN 'abuse_threats'
        WHEN 'violence' THEN 'self_harm_violence'
        WHEN 'misleading' THEN 'misleading'
        ELSE 'other'
      END,
      content_reports.details,
      CASE content_reports.status
        WHEN 'reviewed' THEN 'in_review'
        WHEN 'dismissed' THEN 'rejected'
        WHEN 'action_taken' THEN 'accepted'
        ELSE 'new'
      END,
      CASE
        WHEN content_reports.reason = 'violence' THEN 'high'
        ELSE 'normal'
      END,
      posts.title,
      COALESCE(posts.excerpt, post_comments.body_text),
      NULL,
      NULL,
      content_reports.resolved_by_user_id,
      content_reports.created_at,
      content_reports.updated_at,
      content_reports.resolved_at
    FROM content_reports
    LEFT JOIN posts
      ON posts.id = content_reports.post_id
    LEFT JOIN post_comments
      ON post_comments.id = content_reports.comment_id;

    DROP TABLE content_reports;
    ALTER TABLE content_reports_next RENAME TO content_reports;

    PRAGMA foreign_keys = ON;
  `);
}

function createSessionsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
    CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);
  `);
}

function createOtpCodesTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS auth_otp_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK(purpose IN ('sign-in', 'sign-up', 'email-change')),
      expires_at TEXT NOT NULL,
      used_at TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS auth_otp_codes_email_idx
      ON auth_otp_codes(email, expires_at);

    CREATE TABLE IF NOT EXISTS auth_rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);
}

function migrateOtpCodePurposeConstraint(database: DatabaseSync) {
  const row = database
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'auth_otp_codes' LIMIT 1")
    .get() as { sql?: string } | undefined;

  if (!row?.sql || row.sql.includes("'email-change'")) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS auth_otp_codes_legacy_purpose;
    ALTER TABLE auth_otp_codes RENAME TO auth_otp_codes_legacy_purpose;
  `);

  createOtpCodesTable(database);

  database.exec(`
    INSERT INTO auth_otp_codes (
      id,
      email,
      code_hash,
      purpose,
      expires_at,
      used_at,
      attempts,
      created_at
    )
    SELECT
      id,
      email,
      code_hash,
      purpose,
      expires_at,
      used_at,
      attempts,
      created_at
    FROM auth_otp_codes_legacy_purpose;

    DROP TABLE auth_otp_codes_legacy_purpose;
    PRAGMA foreign_keys = ON;
  `);

  createOtpCodesTable(database);
}

function createEmailEventsTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS email_events (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      to_email TEXT NOT NULL,
      template TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('auth', 'security', 'specialist_application', 'moderation', 'system')),
      subject TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('queued', 'sent', 'failed', 'skipped')),
      provider TEXT NOT NULL CHECK(provider IN ('postbox', 'telegram', 'console', 'disabled')),
      provider_message_id TEXT,
      error_message TEXT,
      idempotency_key TEXT,
      created_at TEXT NOT NULL,
      sent_at TEXT,
      failed_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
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
  `);
}

function createPasswordResetTokensTable(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS password_reset_tokens_user_id_idx
      ON password_reset_tokens (user_id);
    CREATE INDEX IF NOT EXISTS password_reset_tokens_expires_at_idx
      ON password_reset_tokens (expires_at);
  `);
}

function migrateLegacyUsersTable(database: DatabaseSync) {
  const columns = readTableColumns(database, "users");
  const hasModernColumns = columns.some((column) => column.name === "nickname");

  if (columns.length === 0 || hasModernColumns) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;
    ALTER TABLE users RENAME TO users_legacy_auth;
  `);

  createUsersTable(database);

  database.exec(`
    INSERT INTO users (
      id,
      email,
      password_hash,
      display_name,
      nickname,
      first_name,
      last_name,
      patronymic,
      avatar_url,
      role,
      specialist_status,
      is_moderator,
      onboarding_step,
      created_at,
      updated_at
    )
    SELECT
      id,
      email,
      password_hash,
      display_name,
      CASE
        WHEN role = 'user' AND username IS NOT NULL AND TRIM(username) <> '' THEN username
        ELSE NULL
      END AS nickname,
      NULL AS first_name,
      NULL AS last_name,
      NULL AS patronymic,
      avatar_url,
      CASE
        WHEN role = 'psychologist' THEN 'specialist'
        ELSE 'user'
      END AS role,
      psychologist_status AS specialist_status,
      CASE
        WHEN role = 'moderator' THEN 1
        ELSE 0
      END AS is_moderator,
      'complete' AS onboarding_step,
      created_at,
      updated_at
    FROM users_legacy_auth;

    DROP TABLE users_legacy_auth;
    PRAGMA foreign_keys = ON;
  `);
}

function repairLegacySessionsForeignKey(database: DatabaseSync) {
  const columns = readTableColumns(database, "sessions");

  if (columns.length === 0) {
    return;
  }

  const foreignKeys = readForeignKeys(database, "sessions");
  const referencesLegacyUsers = foreignKeys.some(
    (foreignKey) => foreignKey.table === "users_legacy_auth",
  );

  if (!referencesLegacyUsers) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;
    ALTER TABLE sessions RENAME TO sessions_legacy_fk;
  `);

  createSessionsTable(database);

  database.exec(`
    INSERT INTO sessions (
      id,
      user_id,
      token_hash,
      expires_at,
      created_at
    )
    SELECT
      id,
      user_id,
      token_hash,
      expires_at,
      created_at
    FROM sessions_legacy_fk;

    DROP TABLE sessions_legacy_fk;
    PRAGMA foreign_keys = ON;
  `);
}

function initializeDatabase(database: DatabaseSync) {
  database.exec("PRAGMA foreign_keys = ON;");
  createUsersTable(database);
  migrateLegacyUsersTable(database);
  createUsersTable(database);
  ensureUsersTableColumns(database);
  repairSpecialistModeratorFlags(database);
  createSpecialistApplicationsTable(database);
  createSpecialistApplicationEmailVerificationsTable(database);
  migrateSpecialistApplicationsRejectedStatus(database);
  ensureSpecialistApplicationsTableColumns(database);
  repairPendingSpecialistApplicationRecords(database);
  repairDuplicateActiveSpecialistApplications(database);
  migrateLegacyPostTables(database);
  createPostsTable(database);
  ensurePostsTableColumns(database);
  createPostViewsTable(database);
  createUserIgnoredAuthorsTable(database);
  createUserBlockedAuthorsTable(database);
  createUserBookmarksTable(database);
  createUserFollowsTable(database);
  createPostCommentsTables(database);
  createAdminContentSectionViewsTable(database);
  migrateContentReportsTable(database);
  createContentReportsTable(database);
  migrateLegacyNotificationTypes(database);
  createNotificationsTables(database);
  migrateNotificationPreferenceColumns(database);
  createNotificationOutboxTable(database);
  migrateNotificationOutboxEventTypes(database);
  createSessionsTable(database);
  createPasswordResetTokensTable(database);
  migrateOtpCodePurposeConstraint(database);
  createOtpCodesTable(database);
  createEmailEventsTable(database);
  repairLegacySessionsForeignKey(database);
}

function assertSafeDeployedDatabaseConfig() {
  const appEnvironment = getAppEnvironment();
  const authDatabaseUrl = process.env.AUTH_DATABASE_URL?.trim() || "";
  const isProductionRuntime = process.env.NODE_ENV === "production";

  if (
    (isProductionRuntime || appEnvironment === "production")
    && !authDatabaseUrl
  ) {
    throw new Error(
      "Production auth storage requires AUTH_DATABASE_URL. Refusing to fall back to SQLite in the container filesystem.",
    );
  }
}

export function getDatabase() {
  const globalCache = globalThis as GlobalDatabaseCache;

  if (globalCache.__psyPrototypeDatabase) {
    initializeDatabase(globalCache.__psyPrototypeDatabase);
    return globalCache.__psyPrototypeDatabase;
  }

  assertSafeDeployedDatabaseConfig();

  mkdirSync(dirname(DATABASE_PATH), {
    recursive: true,
  });

  const database = new DatabaseSync(DATABASE_PATH);
  initializeDatabase(database);
  globalCache.__psyPrototypeDatabase = database;

  return database;
}

export function runDatabaseTransaction<T>(
  callback: (database: DatabaseSync) => T,
) {
  const database = getDatabase();

  database.exec("BEGIN IMMEDIATE;");

  try {
    const result = callback(database);
    database.exec("COMMIT;");
    return result;
  } catch (error) {
    database.exec("ROLLBACK;");
    throw error;
  }
}
