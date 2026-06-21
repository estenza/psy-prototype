import "server-only";

import { execAuthPostgres, isPostgresAuthEnabled, queryAuthPostgres } from "@/lib/auth-postgres";
import { getDatabase } from "@/lib/db";
import type { BlockedAuthorSummary, UserRole } from "@/features/auth/types";

type BlockedAuthorRow = {
  avatar_url: string | null;
  blocked_at: string;
  display_name: string;
  id: string;
  nickname: string | null;
  role: UserRole | null;
};

export class BlockedAuthorRepositoryError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "BlockedAuthorRepositoryError";
    this.status = status;
  }
}

function readBlockedAuthorRow(result: Record<string, unknown> | undefined | null) {
  if (!result) {
    return null;
  }

  return result as unknown as BlockedAuthorRow;
}

function mapBlockedAuthor(row: BlockedAuthorRow): BlockedAuthorSummary {
  return {
    avatarUrl: row.avatar_url,
    blockedAt: row.blocked_at,
    handle: row.display_name,
    id: row.id,
    name: row.display_name,
    role: row.role,
  };
}

async function queryPgRows<T extends Record<string, unknown>>(query: string, values: unknown[] = []) {
  const result = await queryAuthPostgres<T>(query, values);
  return result.rows;
}

async function queryPgOne<T extends Record<string, unknown>>(query: string, values: unknown[] = []) {
  const rows = await queryPgRows<T>(query, values);
  return rows[0] ?? null;
}

async function findUserForBlock(blockedUserId: string, blockedAt: string) {
  if (isPostgresAuthEnabled()) {
    return readBlockedAuthorRow(
      await queryPgOne<BlockedAuthorRow>(
        `SELECT
          id,
          display_name,
          nickname,
          avatar_url,
          role,
          $2::text AS blocked_at
        FROM users
        WHERE id = $1
        LIMIT 1`,
        [blockedUserId, blockedAt],
      ),
    );
  }

  return readBlockedAuthorRow(
    getDatabase()
      .prepare(
        `SELECT
          id,
          display_name,
          nickname,
          avatar_url,
          role,
          ? AS blocked_at
        FROM users
        WHERE id = ?
        LIMIT 1`,
      )
      .get(blockedAt, blockedUserId),
  );
}

export async function listBlockedAuthors(userId: string) {
  if (isPostgresAuthEnabled()) {
    const rows = await queryPgRows<BlockedAuthorRow>(
      `SELECT
        users.id,
        users.display_name,
        users.nickname,
        users.avatar_url,
        users.role,
        user_blocked_authors.created_at::text AS blocked_at
      FROM user_blocked_authors
      INNER JOIN users ON users.id = user_blocked_authors.blocked_user_id
      WHERE user_blocked_authors.user_id = $1
      ORDER BY user_blocked_authors.created_at DESC`,
      [userId],
    );

    return rows.map(mapBlockedAuthor);
  }

  const rows = getDatabase()
    .prepare(
      `SELECT
        users.id,
        users.display_name,
        users.nickname,
        users.avatar_url,
        users.role,
        user_blocked_authors.created_at AS blocked_at
      FROM user_blocked_authors
      INNER JOIN users ON users.id = user_blocked_authors.blocked_user_id
      WHERE user_blocked_authors.user_id = ?
      ORDER BY user_blocked_authors.created_at DESC`,
    )
    .all(userId) as BlockedAuthorRow[];

  return rows.map(mapBlockedAuthor);
}

export async function blockAuthor(userId: string, blockedUserId: string) {
  if (userId === blockedUserId) {
    throw new BlockedAuthorRepositoryError("Нельзя добавить свой профиль в черный список.");
  }

  const timestamp = new Date().toISOString();
  const blockedAuthor = await findUserForBlock(blockedUserId, timestamp);

  if (!blockedAuthor) {
    throw new BlockedAuthorRepositoryError("Автор не найден.", 404);
  }

  if (isPostgresAuthEnabled()) {
    await execAuthPostgres(
      `INSERT INTO user_blocked_authors (
        user_id,
        blocked_user_id,
        created_at
      )
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id, blocked_user_id) DO NOTHING`,
      [userId, blockedUserId, timestamp],
    );

    return mapBlockedAuthor(blockedAuthor);
  }

  getDatabase()
    .prepare(
      `INSERT OR IGNORE INTO user_blocked_authors (
        user_id,
        blocked_user_id,
        created_at
      )
      VALUES (?, ?, ?)`,
    )
    .run(userId, blockedUserId, timestamp);

  return mapBlockedAuthor(blockedAuthor);
}

export async function unblockAuthor(userId: string, blockedUserId: string) {
  if (isPostgresAuthEnabled()) {
    await execAuthPostgres(
      `DELETE FROM user_blocked_authors
       WHERE user_id = $1
         AND blocked_user_id = $2`,
      [userId, blockedUserId],
    );
    return;
  }

  getDatabase()
    .prepare(
      `DELETE FROM user_blocked_authors
       WHERE user_id = ?
         AND blocked_user_id = ?`,
    )
    .run(userId, blockedUserId);
}
