import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import {
  BlockedAuthorRepositoryError,
  blockAuthor,
  unblockAuthor,
} from "@/features/auth/lib/blocked-authors-repository";

export const runtime = "nodejs";

type BlockedAuthorPayload = {
  blockedUserId?: string;
};

async function readBlockedAuthorId(request: NextRequest) {
  const payload = (await request.json().catch(() => null)) as BlockedAuthorPayload | null;
  return payload?.blockedUserId?.trim() || null;
}

function buildErrorResponse(error: unknown, fallbackMessage: string) {
  if (error instanceof BlockedAuthorRepositoryError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status },
    );
  }

  return NextResponse.json(
    {
      error: error instanceof Error ? error.message : fallbackMessage,
    },
    {
      status: 500,
    },
  );
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json(
        { error: "Нужно войти в аккаунт." },
        { status: 401 },
      );
    }

    const blockedUserId = await readBlockedAuthorId(request);

    if (!blockedUserId) {
      return NextResponse.json(
        { error: "Автор не найден." },
        { status: 400 },
      );
    }

    const blockedAuthor = await blockAuthor(currentUser.id, blockedUserId);

    return NextResponse.json({
      blockedAuthor,
      ok: true,
    });
  } catch (error) {
    return buildErrorResponse(error, "Не удалось обновить черный список.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json(
        { error: "Нужно войти в аккаунт." },
        { status: 401 },
      );
    }

    const blockedUserId = await readBlockedAuthorId(request);

    if (!blockedUserId) {
      return NextResponse.json(
        { error: "Автор не найден." },
        { status: 400 },
      );
    }

    await unblockAuthor(currentUser.id, blockedUserId);

    return NextResponse.json({
      ok: true,
    });
  } catch (error) {
    return buildErrorResponse(error, "Не удалось обновить черный список.");
  }
}
