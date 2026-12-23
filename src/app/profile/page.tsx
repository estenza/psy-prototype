import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ProfilePageContent } from "@/features/auth/components/profile-page-content";
import { listAuthorPublishedComments } from "@/features/comments/lib/comments-service";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { listAuthorProfilePosts } from "@/features/feed/lib/post-query-service";
import { buildOwnProfilePath } from "@/features/auth/lib/profile";
import {
  getAuthorFollowSummary,
  listAuthorFollowers,
  listAuthorFollowing,
} from "@/features/social/lib/follows-repository";
import { getDemoProfilePreview } from "@/features/auth/lib/demo-profile-preview";
import { isPublicDemoHost } from "@/lib/demo-runtime";

export default async function ProfilePage() {
  if (isPublicDemoHost((await headers()).get("host"))) {
    const preview = await getDemoProfilePreview("community");
    if (!preview) redirect("/");
    return <ProfilePageContent {...preview} />;
  }

  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/");
  }

  const ownProfilePath = buildOwnProfilePath(currentUser);

  if (ownProfilePath) {
    redirect(ownProfilePath);
  }

  const [
    posts,
    replies,
    followSummary,
    followers,
    following,
  ] = await Promise.all([
    listAuthorProfilePosts(currentUser.id, currentUser),
    listAuthorPublishedComments({
      authorUserId: currentUser.id,
      viewerUserId: currentUser.id,
    }),
    getAuthorFollowSummary(currentUser.id, currentUser.id),
    listAuthorFollowers(currentUser.id),
    listAuthorFollowing(currentUser.id),
  ]);

  return (
    <ProfilePageContent
      posts={posts}
      followers={followers}
      followSummary={followSummary}
      following={following}
      replies={replies}
      user={currentUser}
      viewerIsOwner
      profilePath="/profile"
    />
  );
}
