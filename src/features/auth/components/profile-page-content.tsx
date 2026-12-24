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
  followers: AuthorFollowListUser[];
  followSummary: AuthorFollowSummary;
  following: AuthorFollowListUser[];
  posts: Post[];
  returnFallbackHref?: string;
  profilePath: string;
  replies: ProfileCommentItem[];
  user: AuthUser | PublicProfileUser;
  viewerIsOwner: boolean;
};

export type PublicProfileUser = Pick<
  AuthUser,
  | "id"
  | "displayName"
  | "avatarUrl"
  | "avatarSourceUrl"
  | "profileDescription"
  | "education"
  | "specialties"
  | "workTopics"
  | "specialistTelegramUrl"
  | "specialistMaxUrl"
  | "specialistWhatsappUrl"
  | "role"
  | "specialistStatus"
  | "updatedAt"
>;

export function toPublicProfileUser(user: AuthUser): PublicProfileUser {
  return {
    id: user.id,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    avatarSourceUrl: user.avatarSourceUrl,
    profileDescription: user.profileDescription,
    education: user.education.map((item) => ({
      id: item.id,
      kind: item.kind,
      type: item.type,
      year: item.year,
      institution: item.institution,
      program: item.program,
      qualification: item.qualification,
      approach: item.approach,
      status: item.status,
      academicHours: item.academicHours,
      documents: [],
    })),
    specialties: user.specialties,
    workTopics: user.workTopics,
    specialistTelegramUrl: user.specialistTelegramUrl,
    specialistMaxUrl: user.specialistMaxUrl,
    specialistWhatsappUrl: user.specialistWhatsappUrl,
    role: user.role,
    specialistStatus: user.specialistStatus,
    updatedAt: user.updatedAt,
  };
}

export function ProfilePrimaryColumn({
  followers,
  followSummary,
  following,
  posts,
  profilePath,
  replies,
  user,
  viewerIsOwner,
}: ProfilePrimaryColumnProps) {
  const isVerifiedSpecialist = user.role === "specialist"
    && user.specialistStatus === "verified";
  const profileDescription = user.profileDescription?.trim() ?? "";

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <section className="surface-elevated overflow-hidden rounded-[28px]">
        <div className="relative p-4 min-[480px]:p-6">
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

            <div className="flex min-w-0 flex-1 flex-col">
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
                profilePath={profilePath}
                userHandle={user.displayName}
                viewerIsOwner={viewerIsOwner}
                actionSlot={(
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
                )}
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
        displayName={user.displayName}
        replies={replies}
        viewerIsOwner={viewerIsOwner}
      />
      <ProfileFollowsModal followers={followers} following={following} />
    </div>
  );
}

type ProfilePageContentProps = ProfilePrimaryColumnProps & {
  activeSection?: "profile" | "for-psychologists" | null;
  sectionTitle?: string;
};

export function ProfilePageContent(props: ProfilePageContentProps) {
  return (
    <AccountSectionShell
      activeSection={props.activeSection ?? (props.viewerIsOwner ? "profile" : null)}
      contentClassName="flex w-full min-w-0 flex-col gap-0"
      header={
        <HistoryPageHeader
          alwaysUseFallback
          fallbackHref={props.returnFallbackHref ?? "/"}
          hideBackOnMobile={props.viewerIsOwner}
          title={props.sectionTitle ?? (props.user.role === "specialist"
            ? "Профиль специалиста"
            : "Профиль")}
        />
      }
      sectionClassName="w-full min-w-0"
    >
      <ProfilePrimaryColumn {...props} />
    </AccountSectionShell>
  );
}
