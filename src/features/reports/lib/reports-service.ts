import "server-only";

import { banAdminManagedUser } from "@/features/admin/lib/admin-service";
import { canModerateContent } from "@/features/auth/lib/permissions";
import type { SessionUser } from "@/features/auth/types";
import { moderatePostComment } from "@/features/comments/lib/comments-repository";
import { moderatePost } from "@/features/feed/lib/posts-repository";
import {
  countUncheckedContentReportsByType,
  createCommentReport,
  createPostReport,
  createProfileReport,
  findContentReportById,
  listContentReports,
  ReportsRepositoryError,
  updateContentReportStatus,
} from "@/features/reports/lib/reports-repository";
import {
  REPORT_REASON_LABELS,
  isContentReportPriority,
  isContentReportReason,
  isContentReportStatus,
} from "@/features/reports/lib/report-copy";
import type {
  AdminReportAction,
  AdminReportsFilters,
  ContentReportObjectType,
  ContentReportPriority,
  ContentReportReason,
  ContentReportStatus,
} from "@/features/reports/types";

const REPORT_OBJECT_TYPE_VALUES = new Set<ContentReportObjectType>([
  "comment",
  "expert_post",
  "post",
  "specialist_article",
  "specialist_profile",
]);

const ADMIN_REPORT_ACTION_VALUES = new Set<AdminReportAction | "dismiss" | "mark-reviewed">([
  "accept-report",
  "ban-author",
  "close-report",
  "delete-content",
  "dismiss",
  "hide-content",
  "mark-reviewed",
  "reject-report",
  "restore-content",
  "start-review",
]);

export class ReportsServiceError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ReportsServiceError";
    this.status = status;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

function toServiceError(error: unknown) {
  if (error instanceof ReportsServiceError || error instanceof ReportsRepositoryError) {
    return error;
  }

  console.error("[reports-service]", error);
  return new ReportsServiceError("Внутренняя ошибка жалоб.", 500);
}

function normalizeAdminAction(action: AdminReportAction | "dismiss" | "mark-reviewed") {
  if (action === "dismiss") {
    return "reject-report" satisfies AdminReportAction;
  }

  if (action === "mark-reviewed") {
    return "start-review" satisfies AdminReportAction;
  }

  return action;
}

export function normalizeAdminReportsFilters(input: {
  objectType?: string | null;
  priority?: string | null;
  reason?: string | null;
  search?: string | null;
  status?: string | null;
}): AdminReportsFilters {
  const statusCandidate = input.status as ContentReportStatus | "all" | null | undefined;
  const objectTypeCandidate = input.objectType as ContentReportObjectType | "all" | null | undefined;
  const reasonCandidate = input.reason as ContentReportReason | "all" | null | undefined;
  const priorityCandidate = input.priority as ContentReportPriority | "all" | null | undefined;

  return {
    objectType:
      objectTypeCandidate && REPORT_OBJECT_TYPE_VALUES.has(objectTypeCandidate as ContentReportObjectType)
        ? objectTypeCandidate as ContentReportObjectType
        : "all",
    priority:
      priorityCandidate && isContentReportPriority(priorityCandidate)
        ? priorityCandidate
        : "all",
    reason:
      reasonCandidate && isContentReportReason(reasonCandidate)
        ? reasonCandidate
        : "all",
    search: input.search?.trim().slice(0, 120) ?? "",
    status:
      statusCandidate && isContentReportStatus(statusCandidate)
        ? statusCandidate
        : "all",
  };
}

export async function submitPostReport(params: {
  currentUser: SessionUser | null;
  details?: string | null;
  postId: string;
  reason?: string | null;
}) {
  return await submitContentReport({
    currentUser: params.currentUser,
    details: params.details,
    reason: params.reason,
    targetId: params.postId,
    targetType: "post",
  });
}

export async function submitContentReport(params: {
  currentUser: SessionUser | null;
  details?: string | null;
  reason?: string | null;
  targetId?: string | null;
  targetType?: string | null;
}) {
  try {
    if (!params.currentUser) {
      throw new ReportsServiceError("Нужно войти в аккаунт, чтобы отправить жалобу.", 401);
    }

    if (!params.targetId) {
      throw new ReportsServiceError("Не удалось определить материал для жалобы.", 400);
    }

    if (!REPORT_OBJECT_TYPE_VALUES.has(params.targetType as ContentReportObjectType)) {
      throw new ReportsServiceError("Этот тип жалобы пока не поддерживается.", 400);
    }

    if (!isContentReportReason(params.reason)) {
      throw new ReportsServiceError("Выберите причину жалобы.", 400);
    }

    if (params.targetType === "post") {
      return await createPostReport({
        actor: params.currentUser,
        details: params.details,
        postId: params.targetId,
        reason: params.reason,
      });
    }

    if (params.targetType === "comment") {
      return await createCommentReport({
        actor: params.currentUser,
        commentId: params.targetId,
        details: params.details,
        reason: params.reason,
      });
    }

    if (params.targetType === "specialist_profile") {
      return await createProfileReport({
        actor: params.currentUser,
        details: params.details,
        reason: params.reason,
        userId: params.targetId,
      });
    }

    throw new ReportsServiceError("Этот тип жалобы пока не поддерживается.", 400);
  } catch (error) {
    throw toServiceError(error);
  }
}

export async function getAdminReports(filters: AdminReportsFilters) {
  try {
    return await listContentReports(filters);
  } catch (error) {
    throw toServiceError(error);
  }
}

export async function getUncheckedAdminReportsCounts() {
  try {
    return await countUncheckedContentReportsByType();
  } catch (error) {
    throw toServiceError(error);
  }
}

export async function applyAdminReportAction(params: {
  action: AdminReportAction | "dismiss" | "mark-reviewed";
  actor: SessionUser | null;
  reportId: string;
}) {
  try {
    if (!params.actor || !canModerateContent(params.actor)) {
      throw new ReportsServiceError("Недостаточно прав для работы с жалобами.", 403);
    }

    if (!ADMIN_REPORT_ACTION_VALUES.has(params.action)) {
      throw new ReportsServiceError("Недопустимое действие по жалобе.", 400);
    }

    const action = normalizeAdminAction(params.action);
    const report = await findContentReportById(params.reportId);

    if (action === "start-review") {
      await updateContentReportStatus({
        actor: params.actor,
        reportId: params.reportId,
        status: "in_review",
      });
      return;
    }

    if (action === "accept-report") {
      await updateContentReportStatus({
        actor: params.actor,
        reportId: params.reportId,
        status: "accepted",
      });
      return;
    }

    if (action === "reject-report") {
      await updateContentReportStatus({
        actor: params.actor,
        reportId: params.reportId,
        status: "rejected",
      });
      return;
    }

    if (action === "close-report") {
      await updateContentReportStatus({
        actor: params.actor,
        reportId: params.reportId,
        status: "closed",
      });
      return;
    }

    if (action === "ban-author") {
      await banAdminManagedUser(params.actor, report.contentAuthor.id, {
        reason: `Жалоба: ${REPORT_REASON_LABELS[report.reason]}`,
      });
      await updateContentReportStatus({
        actor: params.actor,
        reportId: params.reportId,
        status: "accepted",
      });
      return;
    }

    const moderationAction = action === "delete-content"
      ? "delete"
      : action === "restore-content"
        ? "restore"
        : "hide";
    const reason = `Жалоба: ${REPORT_REASON_LABELS[report.reason]}`;

    if (report.objectType === "post") {
      if (!report.postId) {
        throw new ReportsServiceError("Не удалось найти пост для жалобы.", 404);
      }

      await moderatePost({
        action: moderationAction,
        actor: params.actor,
        postId: report.postId,
        reason,
      });
    } else if (report.objectType === "comment") {
      if (!report.commentId) {
        throw new ReportsServiceError("Не удалось найти комментарий для жалобы.", 404);
      }

      await moderatePostComment({
        action: moderationAction,
        actor: params.actor,
        commentId: report.commentId,
        reason,
      });
    } else {
      throw new ReportsServiceError("Для этого типа жалобы действие пока недоступно.", 400);
    }

    await updateContentReportStatus({
      actor: params.actor,
      reportId: params.reportId,
      status: "accepted",
    });
  } catch (error) {
    throw toServiceError(error);
  }
}
