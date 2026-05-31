"use client";

import { Avatar } from "@heroui/react";
import { useState } from "react";
import { getUserAvatarTone } from "@/lib/avatar-tone";
import { GeneratedUserAvatar } from "@/features/auth/components/generated-user-avatar";

type UserAvatarProps = {
  avatarUrl: string | null;
  avatarSeed?: string | null;
  fallbackText?: string;
  name: string;
  showStatusDot?: boolean;
  size?: "comment-md" | "comment-sm" | "follow-list" | "header" | "lg" | "md" | "menu" | "popover" | "profile-xl" | "sm";
  outerBorderClassName?: string;
  useGeneratedFallback?: boolean;
};

const avatarSizeClasses = {
  header: "type-caption-small h-9 w-9 shrink-0 rounded-full font-semibold",
  "follow-list": "h-12 w-12 shrink-0 rounded-full text-[16px]",
  lg: "type-h1 h-20 w-20 shrink-0 rounded-full font-bold leading-none",
  md: "type-caption h-11 w-11 shrink-0 rounded-full font-semibold",
  menu: "type-caption-small h-8 w-8 shrink-0 rounded-full font-semibold",
  popover: "h-14 w-14 shrink-0 rounded-full text-[16px]",
  "profile-xl": "h-28 w-28 shrink-0 rounded-full text-[28px] min-[480px]:h-[136px] min-[480px]:w-[136px] min-[480px]:text-[34px]",
  sm: "type-caption h-10 w-10 shrink-0 rounded-full font-semibold lg:h-11 lg:w-11 lg:text-sm",
  "comment-md": "type-caption-small h-9 w-9 shrink-0 rounded-full font-bold",
  "comment-sm": "type-caption-small h-6 w-6 shrink-0 rounded-full font-semibold",
};

const statusDotClasses = {
  header: "bottom-0 right-0 h-2.5 w-2.5 border",
  "follow-list": "bottom-0 right-0 h-2.5 w-2.5 border",
  lg: "bottom-1 right-1 h-3.5 w-3.5 border-2",
  md: "bottom-0.5 right-0.5 h-2.5 w-2.5 border",
  menu: "bottom-0 right-0 h-2.5 w-2.5 border",
  popover: "bottom-0.5 right-0.5 h-3 w-3 border",
  "profile-xl": "bottom-2 right-2 h-5 w-5 border-2",
  sm: "bottom-0.5 right-0.5 h-2.5 w-2.5 border",
  "comment-md": "bottom-0 right-0 h-2.5 w-2.5 border",
  "comment-sm": "bottom-0 right-0 h-2.5 w-2.5 border",
};

export function getUserInitials(name: string) {
  const parts = name.split(/\s+/).filter(Boolean).slice(0, 2);

  if (parts.length === 0) {
    return "U";
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function isLegacyGeneratedAvatarUrl(url: string) {
  return url.includes("api.dicebear.com");
}

export function UserAvatar({
  avatarUrl,
  avatarSeed,
  fallbackText,
  name,
  outerBorderClassName,
  showStatusDot = false,
  size = "md",
  useGeneratedFallback = true,
}: UserAvatarProps) {
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const avatarClassName = avatarSizeClasses[size];
  const statusDotClassName = statusDotClasses[size];
  const initials = fallbackText?.trim() || getUserInitials(name);
  const normalizedAvatarUrl = avatarUrl?.trim() || null;
  const uploadedAvatarUrl = normalizedAvatarUrl && !isLegacyGeneratedAvatarUrl(normalizedAvatarUrl)
    ? normalizedAvatarUrl
    : null;
  const resolvedAvatarUrl = uploadedAvatarUrl && uploadedAvatarUrl !== failedAvatarUrl
    ? uploadedAvatarUrl
    : null;
  const shouldShowUploadedImage = Boolean(resolvedAvatarUrl);
  const shouldShowGeneratedAvatar = useGeneratedFallback && !shouldShowUploadedImage;
  const fallbackClassName = shouldShowUploadedImage || shouldShowGeneratedAvatar
    ? shouldShowGeneratedAvatar
      ? "relative h-full w-full overflow-hidden bg-transparent text-transparent"
      : "bg-[var(--surface-secondary)] text-transparent"
    : `${getUserAvatarTone(name)} inline-flex items-center justify-center`;

  return (
    <span className="relative inline-flex flex-none">
      <Avatar.Root
        className={`${avatarClassName} relative overflow-hidden ${outerBorderClassName ?? ""}`.trim()}
      >
        {shouldShowUploadedImage ? (
          <Avatar.Image
            src={resolvedAvatarUrl ?? undefined}
            alt={name}
            className="pointer-events-none select-none object-cover"
            loading="eager"
            draggable={false}
            onError={() => setFailedAvatarUrl(resolvedAvatarUrl)}
          />
        ) : null}
        <Avatar.Fallback className={fallbackClassName}>
          {shouldShowGeneratedAvatar ? (
            <GeneratedUserAvatar name={name} seed={avatarSeed?.trim() || name} />
          ) : shouldShowUploadedImage ? null : initials}
        </Avatar.Fallback>
      </Avatar.Root>

      {showStatusDot ? (
        <span
          className={`${statusDotClassName} absolute rounded-full border-[var(--background-primary)] bg-[var(--success)]`.trim()}
        />
      ) : null}
    </span>
  );
}
