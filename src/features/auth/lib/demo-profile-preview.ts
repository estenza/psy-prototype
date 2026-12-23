import "server-only";

import { findUserByEmail } from "@/features/auth/lib/auth-repository";
import { buildOwnProfilePath } from "@/features/auth/lib/profile";
import { listAuthorPublishedComments } from "@/features/comments/lib/comments-service";
import { listAuthorProfilePosts } from "@/features/feed/lib/post-query-service";
import {
  getAuthorFollowSummary,
  listAuthorFollowers,
  listAuthorFollowing,
} from "@/features/social/lib/follows-repository";

export async function getDemoProfilePreview(kind: "community" | "specialist") {
  const user = await findUserByEmail(kind === "community"
    ? "demo.user1@vnutri.invalid"
    : "demo.specialist1@vnutri.invalid");

  if (!user || (kind === "specialist" && user.role !== "specialist")) {
    return null;
  }

  const [posts, replies, followSummary, followers, following] = await Promise.all([
    listAuthorProfilePosts(user.id, null),
    listAuthorPublishedComments({ authorUserId: user.id, viewerUserId: null }),
    getAuthorFollowSummary(user.id, null),
    listAuthorFollowers(user.id),
    listAuthorFollowing(user.id),
  ]);

  return {
    posts,
    replies,
    followSummary,
    followers,
    following,
    user,
    profilePath: buildOwnProfilePath(user) ?? (kind === "community" ? "/profile" : "/for-psychologists"),
    viewerIsOwner: false,
    demoReadOnly: true,
    activeSection: kind === "community" ? "profile" as const : "for-psychologists" as const,
    sectionTitle: kind === "community" ? "Профиль" : "Кабинет специалиста",
  };
}
