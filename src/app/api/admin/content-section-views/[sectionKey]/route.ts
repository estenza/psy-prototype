import { NextResponse } from "next/server";
import { AdminAccessError, requireModeratorUser } from "@/features/admin/lib/admin-access";
import {
  isAdminContentSectionKey,
  markAdminContentSectionViewed,
} from "@/features/admin/lib/admin-content-section-views";

export const runtime = "nodejs";

function buildAdminContentSectionViewErrorResponse(error: unknown) {
  if (error instanceof AdminAccessError) {
    return NextResponse.json(
      {
        error: error.message,
      },
      {
        status: error.status,
      },
    );
  }

  console.error("[api/admin/content-section-views/:sectionKey]", error);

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
  _request: Request,
  context: {
    params: Promise<{
      sectionKey: string;
    }>;
  },
) {
  try {
    const currentUser = await requireModeratorUser();
    const { sectionKey } = await context.params;

    if (!isAdminContentSectionKey(sectionKey)) {
      return NextResponse.json(
        {
          error: "Неизвестный раздел админки.",
        },
        {
          status: 404,
        },
      );
    }

    await markAdminContentSectionViewed({
      sectionKey,
      viewedByUserId: currentUser.id,
    });

    return NextResponse.json({
      ok: true,
    });
  } catch (error) {
    return buildAdminContentSectionViewErrorResponse(error);
  }
}

