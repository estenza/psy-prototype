"use client";

import { toast } from "@/components/feedback/toast";
import type { Post } from "@/features/feed/types";

type RouteErrorResponse = {
  error?: string;
};

export function filterPostsByBlockedAuthor(posts: Post[], blockedUserId: string) {
  return posts.filter((post) => post.author.id !== blockedUserId);
}

async function readRouteError(response: Response, fallbackMessage: string) {
  const payload = (await response.json().catch(() => null)) as RouteErrorResponse | null;
  return payload?.error ?? fallbackMessage;
}

export async function requestBlockAuthor(blockedUserId: string) {
  const response = await fetch("/api/blocked-authors", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ blockedUserId }),
  });

  if (!response.ok) {
    throw new Error(await readRouteError(response, "Не удалось обновить черный список."));
  }
}

export async function requestUnblockAuthor(blockedUserId: string) {
  const response = await fetch("/api/blocked-authors", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ blockedUserId }),
  });

  if (!response.ok) {
    throw new Error(await readRouteError(response, "Не удалось обновить черный список."));
  }
}

export function showBlockedAuthorToast(params: {
  authorHandle: string;
  blockedUserId: string;
}) {
  let toastId = "";

  toastId = toast(`${params.authorHandle} добавлен в черный список`, {
    timeout: 3000,
    actionProps: {
      children: "Отменить",
      onPress: () => {
        toast.close(toastId);
        void requestUnblockAuthor(params.blockedUserId).catch((error: unknown) => {
          const message = error instanceof Error
            ? error.message
            : "Не удалось обновить черный список.";
          toast.danger(message);
        });
      },
    },
  });
}
