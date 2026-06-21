import { NextRequest, NextResponse } from "next/server";
import { AdminAccessError, requireModeratorUser } from "@/features/admin/lib/admin-access";
import {
  AdminServiceError,
  deleteAdminSpecialistApplication,
  markAdminSpecialistApplicationViewed,
  updateAdminSpecialistApplicationStatus,
} from "@/features/admin/lib/admin-service";

export const runtime = "nodejs";

function buildAdminApplicationErrorResponse(error: unknown) {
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

  console.error("[api/admin/applications/:applicationId]", error);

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
      action?: string | null;
      comment?: string | null;
    };

    if (payload.action === "mark-viewed") {
      const application = await markAdminSpecialistApplicationViewed(
        currentUser,
        applicationId,
      );

      return NextResponse.json({
        application,
        ok: true,
      });
    }

    const application = await updateAdminSpecialistApplicationStatus(
      currentUser,
      applicationId,
      payload,
    );

    return NextResponse.json({
      application,
      ok: true,
    });
  } catch (error) {
    return buildAdminApplicationErrorResponse(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: {
    params: Promise<{
      applicationId: string;
    }>;
  },
) {
  try {
    const currentUser = await requireModeratorUser();
    const { applicationId } = await context.params;

    await deleteAdminSpecialistApplication(currentUser, applicationId);

    return NextResponse.json({
      ok: true,
    });
  } catch (error) {
    return buildAdminApplicationErrorResponse(error);
  }
}
