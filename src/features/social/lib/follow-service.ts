import "server-only";

import {
  getAuthorFollowSummary,
  setAuthorFollow,
  setPostFollow,
} from "@/features/social/lib/follows-repository";
import { createAuthorFollowedNotification } from "@/features/notifications/lib/notifications-repository";
import type { SessionUser } from "@/features/auth/types";

export async function toggleAuthorFollow(params: {
  actor: SessionUser;
  followedUserId: string;
  following: boolean;
}) {
  const didChange = await setAuthorFollow(params);

  if (params.following && didChange) {
    await createAuthorFollowedNotification({
      actor: params.actor,
      followedUserId: params.followedUserId,
    }).catch((error: unknown) => {
      console.error("[follow-service/create-author-followed-notification]", error);
    });
  }

  return getAuthorFollowSummary(params.followedUserId, params.actor.id);
}

export function togglePostFollow(params: {
  actor: SessionUser;
  following: boolean;
  postId: string;
}) {
  return setPostFollow(params);
}
