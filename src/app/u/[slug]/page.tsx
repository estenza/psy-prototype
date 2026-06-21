import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProfilePageContent } from "@/features/auth/components/profile-page-content";
import { listAuthorPublishedComments } from "@/features/comments/lib/comments-service";
import { findUserByIdPrefix } from "@/features/auth/lib/auth-repository";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import {
  listAuthorProfileFavoritePosts,
  listAuthorProfilePosts,
} from "@/features/feed/lib/post-query-service";
import {
  getAuthorFollowSummary,
  listAuthorFollowers,
  listAuthorFollowing,
} from "@/features/social/lib/follows-repository";
import {
  buildPublicProfilePath,
  getPublicProfileSlugSuffixFromSlug,
  normalizePublicProfileSlug,
} from "@/features/auth/lib/profile";
import { normalizePublicProfileReturnTo } from "@/features/auth/lib/public-profile-navigation";
import { buildAbsoluteAppUrl, buildPublicAppUrl } from "@/lib/app-url";

type PublicProfilePageProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    returnTo?: string;
  }>;
};

function resolveMetadataImageUrl(src: string | null | undefined, appUrl: string) {
  if (!src) {
    return null;
  }

  try {
    const imageUrl = new URL(src, appUrl);
    return imageUrl.protocol === "http:" || imageUrl.protocol === "https:"
      ? imageUrl.toString()
      : null;
  } catch {
    return null;
  }
}

async function findUserByPublicSlug(rawSlug: string) {
  const suffix = getPublicProfileSlugSuffixFromSlug(rawSlug);

  if (!suffix) {
    return null;
  }

  return await findUserByIdPrefix(suffix);
}

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const profileUser = await findUserByPublicSlug(rawSlug);

  if (!profileUser) {
    return {
      title: "Профиль · внутри",
      description: "Психологическая платформа",
    };
  }

  const canonicalProfilePath = buildPublicProfilePath(profileUser);

  if (!canonicalProfilePath) {
    return {
      title: "Профиль · внутри",
      description: "Психологическая платформа",
    };
  }

  const appUrl = buildPublicAppUrl();
  const title = `${profileUser.displayName} · внутри`;
  const canShowSpecialistPublicDetails = profileUser.role !== "specialist"
    || profileUser.specialistStatus === "verified";
  const description =
    (canShowSpecialistPublicDetails ? profileUser.profileDescription?.trim() : "")
    || `Профиль ${profileUser.displayName} на психологической платформе внутри.`;
  const canonicalUrl = buildAbsoluteAppUrl(canonicalProfilePath);
  const imageUrl = resolveMetadataImageUrl(
    canShowSpecialistPublicDetails ? profileUser.avatarCardUrl || profileUser.avatarUrl : null,
    appUrl,
  );

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "profile",
      url: canonicalUrl,
      siteName: "внутри",
      title,
      description,
      ...(imageUrl
        ? {
            images: [
              {
                url: imageUrl,
                alt: profileUser.displayName,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

export default async function PublicProfilePage({
  params,
  searchParams,
}: PublicProfilePageProps) {
  const { slug: rawSlug } = await params;
  const resolvedSearchParams = await searchParams;
  const normalizedSlug = normalizePublicProfileSlug(rawSlug);
  const profileUser = await findUserByPublicSlug(normalizedSlug);

  if (!profileUser) {
    notFound();
  }

  const canonicalProfilePath = buildPublicProfilePath(profileUser);

  if (!canonicalProfilePath) {
    notFound();
  }

  if (rawSlug !== normalizedSlug || canonicalProfilePath !== `/u/${normalizedSlug}`) {
    redirect(canonicalProfilePath);
  }

  const currentUser = await getCurrentUser();
  const [
    posts,
    favoritePosts,
    replies,
    followSummary,
    followers,
    following,
  ] = await Promise.all([
    listAuthorProfilePosts(profileUser.id, currentUser),
    listAuthorProfileFavoritePosts(profileUser.id, currentUser),
    listAuthorPublishedComments({
      authorUserId: profileUser.id,
      viewerUserId: currentUser?.id ?? null,
    }),
    getAuthorFollowSummary(profileUser.id, currentUser?.id ?? null),
    listAuthorFollowers(profileUser.id),
    listAuthorFollowing(profileUser.id),
  ]);

  return (
    <ProfilePageContent
      posts={posts}
      favoritePosts={favoritePosts}
      followers={followers}
      followSummary={followSummary}
      following={following}
      user={profileUser}
      replies={replies}
      returnFallbackHref={normalizePublicProfileReturnTo(resolvedSearchParams.returnTo) ?? "/"}
      viewerIsOwner={currentUser?.id === profileUser.id}
      profilePath={canonicalProfilePath}
    />
  );
}
