import "server-only";

import { isPostgresAuthEnabled, queryAuthPostgres } from "@/lib/auth-postgres";
import { getDatabase } from "@/lib/db";
import { getUncheckedAdminReportsCounts } from "@/features/reports/lib/reports-service";
import { countNewSpecialistApplications } from "@/features/specialists/lib/specialist-applications-repository";

export type AdminContentSectionKey = "comments" | "posts";

export type AdminConsoleCounters = {
  newApplicationsCount: number;
  newCommentsCount: number;
  newPostsCount: number;
  uncheckedReportsCounts: Awaited<ReturnType<typeof getUncheckedAdminReportsCounts>>;
};

const ADMIN_CONTENT_SECTION_KEYS = new Set<AdminContentSectionKey>([
  "comments",
  "posts",
]);

const EPOCH_ISO = "1970-01-01T00:00:00.000Z";

export function isAdminContentSectionKey(value: string): value is AdminContentSectionKey {
  return ADMIN_CONTENT_SECTION_KEYS.has(value as AdminContentSectionKey);
}

async function getAdminContentSectionViewedAt(sectionKey: AdminContentSectionKey) {
  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ viewed_at: string | null }>(
      `
        SELECT viewed_at::text AS viewed_at
        FROM admin_content_section_views
        WHERE section_key = $1
        LIMIT 1
      `,
      [sectionKey],
    );

    return result.rows[0]?.viewed_at ?? EPOCH_ISO;
  }

  const row = getDatabase()
    .prepare(`
      SELECT viewed_at
      FROM admin_content_section_views
      WHERE section_key = ?
      LIMIT 1
    `)
    .get(sectionKey) as { viewed_at: string | null } | undefined;

  return row?.viewed_at ?? EPOCH_ISO;
}

export async function countNewAdminPosts() {
  const viewedAt = await getAdminContentSectionViewedAt("posts");

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ count: string }>(
      `
        SELECT count(*)::text AS count
        FROM posts
        WHERE status = 'published'
          AND created_at > $1::timestamptz
      `,
      [viewedAt],
    );

    return Number(result.rows[0]?.count ?? 0);
  }

  const row = getDatabase()
    .prepare(`
      SELECT count(*) AS count
      FROM posts
      WHERE status = 'published'
        AND created_at > ?
    `)
    .get(viewedAt) as { count: number } | undefined;

  return row?.count ?? 0;
}

export async function countNewAdminComments() {
  const viewedAt = await getAdminContentSectionViewedAt("comments");

  if (isPostgresAuthEnabled()) {
    const result = await queryAuthPostgres<{ count: string }>(
      `
        SELECT count(*)::text AS count
        FROM post_comments
        WHERE status IN ('published', 'pending')
          AND created_at > $1::timestamptz
      `,
      [viewedAt],
    );

    return Number(result.rows[0]?.count ?? 0);
  }

  const row = getDatabase()
    .prepare(`
      SELECT count(*) AS count
      FROM post_comments
      WHERE status IN ('published', 'pending')
        AND created_at > ?
    `)
    .get(viewedAt) as { count: number } | undefined;

  return row?.count ?? 0;
}

export async function markAdminContentSectionViewed({
  sectionKey,
  viewedByUserId,
}: {
  sectionKey: AdminContentSectionKey;
  viewedByUserId: string;
}) {
  const now = new Date().toISOString();

  if (isPostgresAuthEnabled()) {
    await queryAuthPostgres(
      `
        INSERT INTO admin_content_section_views (
          section_key,
          viewed_at,
          viewed_by_user_id
        )
        VALUES ($1, $2, $3)
        ON CONFLICT (section_key) DO UPDATE SET
          viewed_at = EXCLUDED.viewed_at,
          viewed_by_user_id = EXCLUDED.viewed_by_user_id
      `,
      [sectionKey, now, viewedByUserId],
    );

    return;
  }

  getDatabase()
    .prepare(`
      INSERT INTO admin_content_section_views (
        section_key,
        viewed_at,
        viewed_by_user_id
      )
      VALUES (?, ?, ?)
      ON CONFLICT(section_key) DO UPDATE SET
        viewed_at = excluded.viewed_at,
        viewed_by_user_id = excluded.viewed_by_user_id
    `)
    .run(sectionKey, now, viewedByUserId);
}

export async function getAdminConsoleCounters(): Promise<AdminConsoleCounters> {
  const [
    newApplicationsCount,
    newPostsCount,
    newCommentsCount,
    uncheckedReportsCounts,
  ] = await Promise.all([
    countNewSpecialistApplications(),
    countNewAdminPosts(),
    countNewAdminComments(),
    getUncheckedAdminReportsCounts(),
  ]);

  return {
    newApplicationsCount,
    newCommentsCount,
    newPostsCount,
    uncheckedReportsCounts,
  };
}

