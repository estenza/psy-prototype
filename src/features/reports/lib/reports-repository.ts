import "server-only";

import { randomUUID } from "node:crypto";
import {
  isPostgresAuthEnabled,
  queryAuthPostgres,
} from "@/lib/auth-postgres";
import { getDatabase } from "@/lib/db";
import { runStorageUnitOfWork } from "@/lib/unit-of-work";
import { canUsePublicActivity } from "@/features/auth/lib/permissions";
import { getUserHandle } from "@/features/auth/lib/profile";
import type { SessionUser } from "@/features/auth/types";
import { findPostById } from "@/features/feed/lib/posts-repository";
import { isContentReportReason } from "@/features/reports/lib/report-copy";
import type {
  AdminReportItem,
  AdminReportsFilters,
  AdminReportsUncheckedCounts,
  ContentReportObjectType,
  ContentReportPriority,
  ContentReportReason,
  ContentReportStatus,
} from "@/features/reports/types";

type ContentReportRow = {
  id: string;
  created_at: string;
  updated_at: string;
  object_type: ContentReportObjectType;
  object_id: string;
  post_id: string | null;
  comment_id: string | null;
  reason: ContentReportReason;
  details: string | null;
  status: ContentReportStatus;
  priority: ContentReportPriority;
  target_snapshot_title: string | null;
  target_snapshot_text: string | null;
  target_snapshot_metadata: string | Record<string, unknown> | null;
  admin_note: string | null;
  same_target_reports_count: number | string | null;
  reporter_reports_count: number | string | null;
  content_status: string | null;
  content_fragment: string | null;
  reporter_user_id: string;
  reporter_display_name: string;
  reporter_nickname: string | null;
  content_author_user_id: string;
  content_author_display_name: string;
  content_author_nickname: string | null;
};

type CommentReportTargetRow = {
  id: string;
  post_id: string;
  author_user_id: string;
  body_text: string;
  status: string;
  post_title: string | null;
};

type ProfileReportTargetRow = {
  id: string;
  display_name: string;
  nickname: string | null;
  profile_description: string | null;
  role: string | null;
  specialist_status: string | null;
};

type CreateContentReportParams = {
  actor: SessionUser;
  authorUserId: string;
  details?: string | null;
  objectId: string;
  objectType: ContentReportObjectType;
  postId?: string | null;
  commentId?: string | null;
  reason: ContentReportReason;
  targetSnapshotMetadata?: Record<string, unknown> | null;
  targetSnapshotText?: string | null;
  targetSnapshotTitle?: string | null;
};

export type CreateContentReportResult = {
  duplicate: boolean;
};

const REPORT_DETAILS_MAX_LENGTH = 1000;

export class ReportsRepositoryError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ReportsRepositoryError";
    this.status = status;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

function assertCanSubmitReport(actor: SessionUser) {
  if (actor.isBanned) {
    throw new ReportsRepositoryError("Жалобы для этого аккаунта временно недоступны.", 403);
  }

  if (!canUsePublicActivity(actor)) {
    throw new ReportsRepositoryError(
      "Активность для специалистов доступна только после верификации.",
      403,
    );
  }
}

function normalizeDetails(value: string | null | undefined) {
  const details = value?.trim() ?? "";

  if (!details) {
    return null;
  }

  if (details.length > REPORT_DETAILS_MAX_LENGTH) {
    throw new ReportsRepositoryError(
      `Текст жалобы должен быть не длиннее ${REPORT_DETAILS_MAX_LENGTH} символов.`,
      400,
    );
  }

  return details;
}

function trimFragment(value: string | null | undefined) {
  const normalizedValue = (value ?? "").replace(/\s+/g, " ").trim();

  if (normalizedValue.length <= 220) {
    return normalizedValue;
  }

  return `${normalizedValue.slice(0, 219).trimEnd()}…`;
}

function buildUserHandle(row: {
  displayName: string;
  nickname: string | null;
}) {
  return getUserHandle({
    displayName: row.displayName,
    nickname: row.nickname,
  });
}

function parseSnapshotMetadata(
  value: string | Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!value) {
    return null;
  }

  if (typeof value !== "string") {
    return value;
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function getReportPriority(reason: ContentReportReason): ContentReportPriority {
  return reason === "self_harm_violence" ? "high" : "normal";
}

function mapReportRow(row: ContentReportRow): AdminReportItem {
  const snapshotText = row.target_snapshot_text ?? row.content_fragment;

  return {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    objectType: row.object_type,
    objectId: row.object_id,
    postId: row.post_id,
    commentId: row.comment_id,
    reason: row.reason,
    details: row.details,
    status: row.status,
    priority: row.priority,
    contentStatus: row.content_status,
    contentFragment: trimFragment(snapshotText),
    targetSnapshotTitle: row.target_snapshot_title,
    targetSnapshotText: snapshotText,
    targetSnapshotMetadata: parseSnapshotMetadata(row.target_snapshot_metadata),
    adminNote: row.admin_note,
    sameTargetReportsCount: Number(row.same_target_reports_count ?? 1),
    reporterReportsCount: Number(row.reporter_reports_count ?? 1),
    reporter: {
      id: row.reporter_user_id,
      name: row.reporter_display_name,
      handle: buildUserHandle({
        displayName: row.reporter_display_name,
        nickname: row.reporter_nickname,
      }),
    },
    contentAuthor: {
      id: row.content_author_user_id,
      name: row.content_author_display_name,
      handle: buildUserHandle({
        displayName: row.content_author_display_name,
        nickname: row.content_author_nickname,
      }),
    },
  };
}

async function queryPgRows<T extends Record<string, unknown>>(
  query: string,
  values: unknown[] = [],
) {
  const result = await queryAuthPostgres<T>(query, values);
  return result.rows;
}

function buildReportFiltersWhere(filters: AdminReportsFilters, postgres: boolean) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  const addParam = (value: unknown) => {
    params.push(value);
    return postgres ? `$${params.length}` : "?";
  };

  if (filters.status !== "all") {
    conditions.push(`content_reports.status = ${addParam(filters.status)}`);
  }

  if (filters.objectType !== "all") {
    conditions.push(`content_reports.object_type = ${addParam(filters.objectType)}`);
  }

  if (filters.reason !== "all") {
    conditions.push(`content_reports.reason = ${addParam(filters.reason)}`);
  }

  if (filters.priority !== "all") {
    conditions.push(`content_reports.priority = ${addParam(filters.priority)}`);
  }

  if (filters.search) {
    const searchValue = `%${filters.search.toLowerCase()}%`;
    const reporterName = addParam(searchValue);
    const reporterNickname = addParam(searchValue);
    const authorName = addParam(searchValue);
    const authorNickname = addParam(searchValue);
    const snapshotTitle = addParam(searchValue);
    const snapshotText = addParam(searchValue);
    const postTitle = addParam(searchValue);
    const postExcerpt = addParam(searchValue);
    const commentBody = addParam(searchValue);
    const details = addParam(searchValue);
    conditions.push(`(
      LOWER(reporters.display_name) LIKE ${reporterName}
      OR LOWER(COALESCE(reporters.nickname, '')) LIKE ${reporterNickname}
      OR LOWER(content_authors.display_name) LIKE ${authorName}
      OR LOWER(COALESCE(content_authors.nickname, '')) LIKE ${authorNickname}
      OR LOWER(COALESCE(content_reports.target_snapshot_title, '')) LIKE ${snapshotTitle}
      OR LOWER(COALESCE(content_reports.target_snapshot_text, '')) LIKE ${snapshotText}
      OR LOWER(COALESCE(posts.title, '')) LIKE ${postTitle}
      OR LOWER(COALESCE(posts.excerpt, '')) LIKE ${postExcerpt}
      OR LOWER(COALESCE(post_comments.body_text, '')) LIKE ${commentBody}
      OR LOWER(COALESCE(content_reports.details, '')) LIKE ${details}
    )`);
  }

  return {
    params,
    whereClause: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
  };
}

function buildContentReportInsertPayload(params: CreateContentReportParams) {
  return {
    details: normalizeDetails(params.details),
    id: randomUUID(),
    priority: getReportPriority(params.reason),
    snapshotMetadata: params.targetSnapshotMetadata
      ? JSON.stringify(params.targetSnapshotMetadata)
      : null,
    timestamp: new Date().toISOString(),
  };
}

async function insertContentReport(
  params: CreateContentReportParams,
): Promise<CreateContentReportResult> {
  const prepared = buildContentReportInsertPayload(params);

  return await runStorageUnitOfWork(async (unitOfWork) => {
    if (unitOfWork.kind === "postgres") {
      const result = await unitOfWork.transaction.query<{ id: string }>(
        `INSERT INTO content_reports (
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
          created_at,
          updated_at
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          $9,
          'new',
          $10,
          $11,
          $12,
          $13::jsonb,
          $14,
          $15
        )
        ON CONFLICT (object_type, object_id, reporter_user_id) DO NOTHING
        RETURNING id`,
        [
          prepared.id,
          params.objectType,
          params.objectId,
          params.postId ?? null,
          params.commentId ?? null,
          params.actor.id,
          params.authorUserId,
          params.reason,
          prepared.details,
          prepared.priority,
          params.targetSnapshotTitle ?? null,
          params.targetSnapshotText ?? null,
          prepared.snapshotMetadata,
          prepared.timestamp,
          prepared.timestamp,
        ],
      );

      return {
        duplicate: result.rowCount === 0,
      };
    }

    const result = unitOfWork.database
      .prepare(
        `INSERT INTO content_reports (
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
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?)
        ON CONFLICT(object_type, object_id, reporter_user_id) DO NOTHING`,
      )
      .run(
        prepared.id,
        params.objectType,
        params.objectId,
        params.postId ?? null,
        params.commentId ?? null,
        params.actor.id,
        params.authorUserId,
        params.reason,
        prepared.details,
        prepared.priority,
        params.targetSnapshotTitle ?? null,
        params.targetSnapshotText ?? null,
        prepared.snapshotMetadata,
        prepared.timestamp,
        prepared.timestamp,
      ) as { changes?: number };

    return {
      duplicate: Number(result.changes ?? 0) === 0,
    };
  });
}

export async function createPostReport(params: {
  actor: SessionUser;
  details?: string | null;
  postId: string;
  reason: ContentReportReason;
}) {
  assertCanSubmitReport(params.actor);

  if (!isContentReportReason(params.reason)) {
    throw new ReportsRepositoryError("Выберите причину жалобы.", 400);
  }

  const post = await findPostById(params.postId, params.actor);

  if (!post) {
    throw new ReportsRepositoryError("Пост не найден.", 404);
  }

  const postAuthorId = post.author.id;

  if (!postAuthorId) {
    throw new ReportsRepositoryError("Не удалось определить автора поста.", 500);
  }

  if (postAuthorId === params.actor.id) {
    throw new ReportsRepositoryError("Нельзя пожаловаться на свой пост.", 409);
  }

  return await insertContentReport({
    actor: params.actor,
    authorUserId: postAuthorId,
    details: params.details,
    objectId: params.postId,
    objectType: "post",
    postId: params.postId,
    reason: params.reason,
    targetSnapshotMetadata: {
      postId: params.postId,
      topic: post.topic ?? null,
      subtopic: post.subtopic ?? null,
    },
    targetSnapshotText: post.content.excerpt,
    targetSnapshotTitle: post.content.title,
  });
}

async function findCommentReportTarget(commentId: string) {
  const query = `
    SELECT
      post_comments.id,
      post_comments.post_id,
      post_comments.author_user_id,
      post_comments.body_text,
      post_comments.status,
      posts.title AS post_title
    FROM post_comments
    INNER JOIN posts
      ON posts.id = post_comments.post_id
    WHERE post_comments.id = ${isPostgresAuthEnabled() ? "$1" : "?"}
    LIMIT 1
  `;

  if (isPostgresAuthEnabled()) {
    const rows = await queryPgRows<CommentReportTargetRow>(query, [commentId]);
    return rows[0] ?? null;
  }

  return getDatabase()
    .prepare(query)
    .get(commentId) as CommentReportTargetRow | undefined ?? null;
}

export async function createCommentReport(params: {
  actor: SessionUser;
  commentId: string;
  details?: string | null;
  reason: ContentReportReason;
}) {
  assertCanSubmitReport(params.actor);

  if (!isContentReportReason(params.reason)) {
    throw new ReportsRepositoryError("Выберите причину жалобы.", 400);
  }

  const comment = await findCommentReportTarget(params.commentId);

  if (!comment) {
    throw new ReportsRepositoryError("Комментарий не найден.", 404);
  }

  if (comment.status !== "published") {
    throw new ReportsRepositoryError("Нельзя пожаловаться на скрытый комментарий.", 409);
  }

  if (comment.author_user_id === params.actor.id) {
    throw new ReportsRepositoryError("Нельзя пожаловаться на свой комментарий.", 409);
  }

  return await insertContentReport({
    actor: params.actor,
    authorUserId: comment.author_user_id,
    commentId: params.commentId,
    details: params.details,
    objectId: params.commentId,
    objectType: "comment",
    postId: comment.post_id,
    reason: params.reason,
    targetSnapshotMetadata: {
      postId: comment.post_id,
      commentId: params.commentId,
      postTitle: comment.post_title,
    },
    targetSnapshotText: comment.body_text,
    targetSnapshotTitle: comment.post_title,
  });
}

async function findProfileReportTarget(userId: string) {
  const query = `
    SELECT
      id,
      display_name,
      nickname,
      profile_description,
      role,
      specialist_status
    FROM users
    WHERE id = ${isPostgresAuthEnabled() ? "$1" : "?"}
    LIMIT 1
  `;

  if (isPostgresAuthEnabled()) {
    const rows = await queryPgRows<ProfileReportTargetRow>(query, [userId]);
    return rows[0] ?? null;
  }

  return (
    getDatabase()
      .prepare(query)
      .get(userId) as ProfileReportTargetRow | undefined
  ) ?? null;
}

export async function createProfileReport(params: {
  actor: SessionUser;
  details?: string | null;
  reason: ContentReportReason;
  userId: string;
}) {
  assertCanSubmitReport(params.actor);

  if (!isContentReportReason(params.reason)) {
    throw new ReportsRepositoryError("Выберите причину жалобы.", 400);
  }

  const profile = await findProfileReportTarget(params.userId);

  if (!profile) {
    throw new ReportsRepositoryError("Профиль не найден.", 404);
  }

  if (profile.id === params.actor.id) {
    throw new ReportsRepositoryError("Нельзя пожаловаться на свой профиль.", 409);
  }

  return await insertContentReport({
    actor: params.actor,
    authorUserId: profile.id,
    details: params.details,
    objectId: params.userId,
    objectType: "specialist_profile",
    reason: params.reason,
    targetSnapshotMetadata: {
      role: profile.role,
      specialistStatus: profile.specialist_status,
      nickname: profile.nickname,
    },
    targetSnapshotText: profile.profile_description,
    targetSnapshotTitle: profile.display_name,
  });
}

export async function listContentReports(filters: AdminReportsFilters) {
  const postgres = isPostgresAuthEnabled();
  const { params, whereClause } = buildReportFiltersWhere(filters, postgres);
  const createdAtColumn = postgres
    ? "content_reports.created_at::text AS created_at"
    : "content_reports.created_at";
  const updatedAtColumn = postgres
    ? "content_reports.updated_at::text AS updated_at"
    : "content_reports.updated_at";
  const metadataColumn = postgres
    ? "content_reports.target_snapshot_metadata"
    : "content_reports.target_snapshot_metadata";

  const query = `
    SELECT
      content_reports.id,
      ${createdAtColumn},
      ${updatedAtColumn},
      content_reports.object_type,
      content_reports.object_id,
      content_reports.post_id,
      content_reports.comment_id,
      content_reports.reason,
      content_reports.details,
      content_reports.status,
      content_reports.priority,
      content_reports.target_snapshot_title,
      content_reports.target_snapshot_text,
      ${metadataColumn} AS target_snapshot_metadata,
      content_reports.admin_note,
      (
        SELECT COUNT(*)
        FROM content_reports AS same_target_reports
        WHERE same_target_reports.object_type = content_reports.object_type
          AND same_target_reports.object_id = content_reports.object_id
      ) AS same_target_reports_count,
      (
        SELECT COUNT(*)
        FROM content_reports AS reporter_reports
        WHERE reporter_reports.reporter_user_id = content_reports.reporter_user_id
      ) AS reporter_reports_count,
      CASE
        WHEN content_reports.object_type = 'post' THEN posts.status
        WHEN content_reports.object_type = 'comment' THEN post_comments.status
        ELSE NULL
      END AS content_status,
      CASE
        WHEN content_reports.object_type = 'post' THEN posts.excerpt
        WHEN content_reports.object_type = 'comment' THEN post_comments.body_text
        ELSE content_reports.target_snapshot_text
      END AS content_fragment,
      reporters.id AS reporter_user_id,
      reporters.display_name AS reporter_display_name,
      reporters.nickname AS reporter_nickname,
      content_authors.id AS content_author_user_id,
      content_authors.display_name AS content_author_display_name,
      content_authors.nickname AS content_author_nickname
    FROM content_reports
    INNER JOIN users AS reporters
      ON reporters.id = content_reports.reporter_user_id
    INNER JOIN users AS content_authors
      ON content_authors.id = content_reports.content_author_user_id
    LEFT JOIN posts
      ON posts.id = content_reports.post_id
    LEFT JOIN post_comments
      ON post_comments.id = content_reports.comment_id
    ${whereClause}
    ORDER BY
      CASE content_reports.priority WHEN 'high' THEN 0 ELSE 1 END,
      content_reports.created_at DESC
  `;

  if (postgres) {
    const rows = await queryPgRows<ContentReportRow>(query, params);
    return rows.map(mapReportRow);
  }

  const rows = getDatabase().prepare(query).all(...params) as ContentReportRow[];
  return rows.map(mapReportRow);
}

export async function countUncheckedContentReportsByType(): Promise<AdminReportsUncheckedCounts> {
  const postgres = isPostgresAuthEnabled();
  const query = `
    SELECT object_type, COUNT(*) AS count
    FROM content_reports
    WHERE status IN (${postgres ? "$1, $2" : "?, ?"})
    GROUP BY object_type
  `;
  const counts = {
    comment: 0,
    post: 0,
  };
  let total = 0;

  if (postgres) {
    const rows = await queryPgRows<{
      count: string;
      object_type: "comment" | "post";
    }>(query, ["new", "in_review"]);

    rows.forEach((row) => {
      total += Number(row.count ?? 0);
      if (row.object_type === "comment" || row.object_type === "post") {
        counts[row.object_type] = Number(row.count ?? 0);
      }
    });
  } else {
    const rows = getDatabase()
      .prepare(query)
      .all("new", "in_review") as Array<{
        count: number;
        object_type: "comment" | "post";
      }>;

    rows.forEach((row) => {
      total += Number(row.count ?? 0);
      if (row.object_type === "comment" || row.object_type === "post") {
        counts[row.object_type] = row.count;
      }
    });
  }

  return {
    ...counts,
    total,
  };
}

export async function updateContentReportStatus(params: {
  actor: SessionUser;
  reportId: string;
  status: ContentReportStatus;
}) {
  const timestamp = new Date().toISOString();
  const shouldResolve = !["new", "in_review"].includes(params.status);

  await runStorageUnitOfWork(async (unitOfWork) => {
    if (unitOfWork.kind === "postgres") {
      await unitOfWork.transaction.query(
        `UPDATE content_reports
         SET status = $1,
             updated_at = $2,
             resolved_at = CASE
               WHEN $3 = FALSE THEN NULL
               WHEN resolved_at IS NULL THEN $4::timestamptz
               ELSE resolved_at
             END,
             resolved_by_user_id = CASE
               WHEN $3 = FALSE THEN NULL
               WHEN resolved_by_user_id IS NULL THEN $5
               ELSE resolved_by_user_id
             END
         WHERE id = $6`,
        [params.status, timestamp, shouldResolve, timestamp, params.actor.id, params.reportId],
      );
      return;
    }

    unitOfWork.database
      .prepare(
        `UPDATE content_reports
         SET status = ?,
             updated_at = ?,
             resolved_at = CASE
               WHEN ? = 0 THEN NULL
               WHEN resolved_at IS NULL THEN ?
               ELSE resolved_at
             END,
             resolved_by_user_id = CASE
               WHEN ? = 0 THEN NULL
               WHEN resolved_by_user_id IS NULL THEN ?
               ELSE resolved_by_user_id
             END
         WHERE id = ?`,
      )
      .run(
        params.status,
        timestamp,
        shouldResolve ? 1 : 0,
        timestamp,
        shouldResolve ? 1 : 0,
        params.actor.id,
        params.reportId,
      );
  });
}

export async function findContentReportById(reportId: string) {
  const reports = await listContentReports({
    objectType: "all",
    priority: "all",
    reason: "all",
    search: "",
    status: "all",
  });
  const report = reports.find((item) => item.id === reportId);

  if (!report) {
    throw new ReportsRepositoryError("Жалоба не найдена.", 404);
  }

  return report;
}
