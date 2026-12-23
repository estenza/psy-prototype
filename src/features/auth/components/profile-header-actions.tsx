"use client";

import { useState } from "react";
import { buttonClassName } from "@/components/ui/button-styles";
import { ProfileEditModal } from "@/features/auth/components/profile-edit-modal";
import { ProfileMoreMenu } from "@/features/auth/components/profile-more-menu";

type ProfileHeaderActionsProps = {
  avatarSeed: string;
  avatarSourceUrl: string | null;
  avatarUrl: string | null;
  displayName: string;
  profileDescription: string | null;
  profilePath: string;
  userHandle: string;
  userId: string;
  viewerIsOwner: boolean;
  demoReadOnly?: boolean;
};

export function ProfileHeaderActions({
  avatarSeed,
  avatarSourceUrl,
  avatarUrl,
  displayName,
  profileDescription,
  profilePath,
  userHandle,
  userId,
  viewerIsOwner,
  demoReadOnly = false,
}: ProfileHeaderActionsProps) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  return (
    <>
      <div className="pointer-events-auto flex items-center justify-end gap-2">
        {viewerIsOwner && !demoReadOnly ? (
          <button
            type="button"
            className={buttonClassName({
              variant: "secondary",
              size: "sm",
            })}
            onClick={() => setIsEditModalOpen(true)}
          >
            <span className="min-[640px]:hidden">Изменить</span>
            <span className="hidden min-[640px]:inline">Изменить профиль</span>
          </button>
        ) : null}

        {!demoReadOnly ? <ProfileMoreMenu
          profilePath={profilePath}
          userHandle={userHandle}
          userId={userId}
          viewerIsOwner={viewerIsOwner}
        /> : null}
      </div>

      {viewerIsOwner && !demoReadOnly ? (
        <ProfileEditModal
          avatarSeed={avatarSeed}
          avatarSourceUrl={avatarSourceUrl}
          avatarUrl={avatarUrl}
          displayName={displayName}
          isOpen={isEditModalOpen}
          profileDescription={profileDescription}
          onClose={() => setIsEditModalOpen(false)}
        />
      ) : null}
    </>
  );
}
