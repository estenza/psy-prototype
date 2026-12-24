import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { buildReportsErrorResponse } from "@/features/reports/lib/reports-http";
import { submitContentReport } from "@/features/reports/lib/reports-service";
import type {
  ContentReportResponse,
  CreateContentReportPayload,
} from "@/features/reports/types";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ commentId: string }> },
) {
  try {
    const { commentId } = await context.params;
    const payload = (await request.json()) as CreateContentReportPayload;

    const result = await submitContentReport({
      currentUser: await getCurrentUser(),
      details: payload.details ?? null,
      reason: payload.reason ?? null,
      targetId: commentId,
      targetType: "comment",
    });

    return NextResponse.json<ContentReportResponse>({
      duplicate: result.duplicate,
      ok: true,
    });
  } catch (error) {
    return buildReportsErrorResponse(
      error,
      "Не удалось отправить жалобу на комментарий.",
      "api/comments/report",
    );
  }
}
