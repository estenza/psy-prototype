import { AccountSectionShell } from "@/components/layout/account-section-shell";
import { HistoryPageHeader } from "@/components/layout/history-page-header";
import { ProfileActivityTabs } from "@/features/auth/components/profile-activity-tabs";
import { ProfileFollowPanel } from "@/features/auth/components/profile-follow-panel";
import { ProfileFollowsModal } from "@/features/auth/components/profile-follows-modal";
import { ProfileHeaderActions } from "@/features/auth/components/profile-header-actions";
import {
  ProfileAboutSection,
  ProfileContactsSection,
  ProfileEducationSection,
  ProfileTherapyMethodsSection,
  ProfileWorkTopicsSection,
} from "@/features/auth/components/profile-info-section";
import { UserAvatar } from "@/features/auth/components/user-avatar";
import { VerifiedSpecialistIcon } from "@/components/ui/icons";
import { formatUserLastSeenLabel } from "@/features/auth/lib/user-presence";
import type {
  AuthUser,
  AuthorFollowListUser,
  AuthorFollowSummary,
} from "@/features/auth/types";
import type { ProfileCommentItem } from "@/features/comments/types";
import type { Post } from "@/features/feed/types";

type ProfilePrimaryColumnProps = {
  favoritePosts: Post[];
  followers: AuthorFollowListUser[];
  followSummary: AuthorFollowSummary;
  following: AuthorFollowListUser[];
  posts: Post[];
  returnFallbackHref?: string;
  profilePath: string;
  replies: ProfileCommentItem[];
  user: AuthUser;
  viewerIsOwner: boolean;
};

export function ProfilePrimaryColumn({
  favoritePosts,
  followers,
  followSummary,
  following,
  posts,
  profilePath,
  replies,
  user,
  viewerIsOwner,
}: ProfilePrimaryColumnProps) {
  const isSpecialist = user.role === "specialist";
  const isVerifiedSpecialist = user.role === "specialist"
    && user.specialistStatus === "verified";
  const profileDescription = user.profileDescription?.trim() ?? "";
  const profileActionsTopClassName = isSpecialist
    ? "top-[148px] min-[480px]:top-[180px]"
    : "top-4 min-[480px]:top-5";

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <section className="surface-elevated overflow-hidden rounded-[28px]">
        <div className="relative p-4 min-[480px]:p-5">
          <div className={`absolute right-4 z-20 min-[480px]:right-5 ${profileActionsTopClassName}`}>
            <ProfileHeaderActions
              avatarSeed={user.id}
              avatarSourceUrl={user.avatarSourceUrl}
              avatarUrl={user.avatarUrl}
              displayName={user.displayName}
              profileDescription={user.profileDescription}
              profilePath={profilePath}
              userHandle={user.displayName}
              userId={user.id}
              viewerIsOwner={viewerIsOwner}
            />
          </div>

          <div className="flex flex-col gap-4">
            <div className="relative z-10">
              <UserAvatar
                avatarUrl={user.avatarUrl}
                avatarSeed={user.id}
                name={user.displayName}
                outerBorderClassName="shadow-[0_0_0_4px_#fff]"
                size="profile-xl"
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col pr-12">
              <div className="inline-flex max-w-full items-start gap-1">
                <div className="flex min-w-0 flex-col gap-0">
                  <h1 className="type-h1 inline-flex max-w-full items-center gap-1 font-semibold text-[var(--label-primary)]">
                    <span className="min-w-0 truncate">{user.displayName}</span>
                    {isVerifiedSpecialist ? <VerifiedSpecialistIcon size={24} /> : null}
                  </h1>
                  <p className="truncate type-caption text-[var(--label-tertiary)]">
                    {formatUserLastSeenLabel(user.updatedAt)}
                  </p>
                </div>

              </div>

              <ProfileFollowPanel
                followedUserId={user.id}
                initialSummary={followSummary}
                actionTopClassName={profileActionsTopClassName}
                profilePath={profilePath}
                userHandle={user.displayName}
                viewerIsOwner={viewerIsOwner}
              >
                {profileDescription && user.role !== "specialist" ? (
                  <p className="pt-4 whitespace-pre-wrap type-body text-[var(--label-primary)]">
                    {profileDescription}
                  </p>
                ) : null}
              </ProfileFollowPanel>
            </div>
          </div>
        </div>
      </section>

      {isVerifiedSpecialist && profileDescription ? (
        <ProfileAboutSection description={profileDescription} />
      ) : null}

      {isVerifiedSpecialist ? (
        <ProfileEducationSection education={user.education} />
      ) : null}

      {isVerifiedSpecialist && user.specialties.length > 0 ? (
        <ProfileTherapyMethodsSection specialties={user.specialties} />
      ) : null}

      {isVerifiedSpecialist ? (
        <ProfileWorkTopicsSection workTopics={user.workTopics} />
      ) : null}

      {isVerifiedSpecialist ? (
        <ProfileContactsSection
          specialistTelegramUrl={user.specialistTelegramUrl}
          specialistMaxUrl={user.specialistMaxUrl}
          specialistWhatsappUrl={user.specialistWhatsappUrl}
        />
      ) : null}

      <ProfileActivityTabs
        posts={posts}
        favoritePosts={favoritePosts}
        displayName={user.displayName}
        replies={replies}
        viewerIsOwner={viewerIsOwner}
      />
      <ProfileFollowsModal followers={followers} following={following} />
    </div>
  );
}

export function ProfilePageContent(props: ProfilePrimaryColumnProps) {
  return (
    <AccountSectionShell
      activeSection={props.viewerIsOwner ? "profile" : null}
      contentClassName="flex w-full min-w-0 flex-col gap-0"
      header={
        <HistoryPageHeader
          alwaysUseFallback
          fallbackHref={props.returnFallbackHref ?? "/"}
          title="Профиль"
        />
      }
      sectionClassName="w-full min-w-0"
    >
      <ProfilePrimaryColumn {...props} />
    </AccountSectionShell>
  );
}
