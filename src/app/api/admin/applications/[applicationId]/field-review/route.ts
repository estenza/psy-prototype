import { NextRequest, NextResponse } from "next/server";
import { AdminAccessError, requireModeratorUser } from "@/features/admin/lib/admin-access";
import {
  AdminServiceError,
  updateAdminSpecialistApplicationFieldReview,
} from "@/features/admin/lib/admin-service";

export const runtime = "nodejs";

function buildAdminApplicationFieldReviewErrorResponse(error: unknown) {
  if (error instanceof AdminAccessError || error instanceof AdminServiceError) {
    return NextResponse.json(
      {
        error: error.message,
        fieldErrors: error instanceof AdminServiceError ? error.fieldErrors : undefined,
      },
      {
        status: error.status,
      },
    );
  }

  console.error("[api/admin/applications/:applicationId/field-review]", error);

  return NextResponse.json(
    {
      error: "Внутренняя ошибка админ-зоны.",
    },
    {
      status: 500,
    },
  );
}

export async function PATCH(
  request: NextRequest,
  context: {
    params: Promise<{
      applicationId: string;
    }>;
  },
) {
  try {
    const currentUser = await requireModeratorUser();
    const { applicationId } = await context.params;
    const payload = (await request.json()) as {
      comment?: string | null;
      fieldKey?: string | null;
      status?: string | null;
    };
    const result = await updateAdminSpecialistApplicationFieldReview(
      currentUser,
      applicationId,
      payload,
    );

    return NextResponse.json({
      application: result.application,
      fieldReview: result.fieldReview,
      ok: true,
    });
  } catch (error) {
    return buildAdminApplicationFieldReviewErrorResponse(error);
  }
}
