import { NICKNAME_PATTERN } from "@/features/auth/constants";
import type { AuthUser, OnboardingStep, UserRole } from "@/features/auth/types";

const RESERVED_PROFILE_PATH_SEGMENTS = new Set([
  "access",
  "admin",
  "api",
  "auth",
  "bookmarks",
  "complete-profile",
  "create-topic",
  "posts",
  "drafts",
  "favicon.ico",
  "forgot-password",
  "for-psychologists",
  "profile",
  "reset-password",
  "robots.txt",
  "search",
  "settings",
  "sign-in",
  "sign-up",
  "sitemap.xml",
]);

export const RESERVED_NICKNAME_MESSAGE = "Это имя аккаунта недоступно.";

export function sanitizeProfileText(value: string | null | undefined) {
  return (value ?? "").trim().replace(/\s+/g, " ");
}

export function normalizeNickname(value: string | null | undefined) {
  return sanitizeProfileText(value).replace(/^@+/, "").toLowerCase();
}

export function buildDisplayName(params: {
  email?: string;
  firstName?: string | null;
  lastName?: string | null;
  nickname?: string | null;
  role: UserRole;
}) {
  if (params.role === "specialist") {
    const specialistName = [params.firstName, params.lastName]
      .map((part) => sanitizeProfileText(part))
      .filter(Boolean)
      .join(" ");

    if (specialistName) {
      return specialistName;
    }
  }

  const nickname = sanitizeProfileText(params.nickname);

  if (nickname) {
    return nickname;
  }

  const fallbackLocalPart = params.email?.split("@")[0]?.trim();
  return fallbackLocalPart || "Новый профиль";
}

export function resolveOnboardingStep(params: {
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  nickname?: string | null;
  onboardingStep?: OnboardingStep | null;
  role: UserRole;
}) {
  if (params.onboardingStep === "role") {
    return "role" as const;
  }

  if (params.onboardingStep === "user-profile") {
    return "user-profile" as const;
  }

  if (params.onboardingStep === "specialist-profile") {
    return "specialist-profile" as const;
  }

  if (params.onboardingStep === "complete") {
    return "complete" as const;
  }

  if (params.role === "specialist") {
    return sanitizeProfileText(params.firstName) && sanitizeProfileText(params.lastName)
      ? ("complete" as const)
      : ("specialist-profile" as const);
  }

  return sanitizeProfileText(params.displayName)
    ? ("complete" as const)
    : ("user-profile" as const);
}

export function buildPostAuthRedirectPath(user: AuthUser, nextPath: string) {
  return resolveOnboardingStep(user) === "complete"
    ? nextPath
    : `/complete-profile?next=${encodeURIComponent(nextPath)}`;
}

export function getUserHandle(user: Pick<AuthUser, "displayName" | "nickname">) {
  return sanitizeProfileText(user.displayName) || "Профиль";
}

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "c",
  ч: "ch",
  ш: "sh",
  щ: "sch",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

function transliterateToLatin(value: string) {
  return value
    .toLowerCase()
    .split("")
    .map((char) => CYRILLIC_TO_LATIN[char] ?? char)
    .join("");
}

export function slugifyDisplayName(value: string | null | undefined) {
  const slug = transliterateToLatin(sanitizeProfileText(value))
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  return slug || "u";
}

export function getPublicProfileSlugSuffix(userId: string | null | undefined) {
  return sanitizeProfileText(userId).replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toLowerCase();
}

export function buildPublicProfileSlug(user: Pick<AuthUser, "displayName" | "id">) {
  const suffix = getPublicProfileSlugSuffix(user.id);

  return `${slugifyDisplayName(user.displayName)}-${suffix || "profile"}`;
}

export function normalizePublicProfileSlug(value: string | null | undefined) {
  return sanitizeProfileText(value).toLowerCase();
}

export function getPublicProfileSlugSuffixFromSlug(value: string | null | undefined) {
  const normalizedSlug = normalizePublicProfileSlug(value);
  const match = normalizedSlug.match(/-([a-z0-9]{4,})$/);

  return match?.[1] ?? null;
}

export function buildPublicProfilePath(user: Pick<AuthUser, "displayName" | "id"> | null | undefined) {
  if (!user?.id) {
    return null;
  }

  return `/u/${encodeURIComponent(buildPublicProfileSlug(user))}`;
}

export function isReservedProfilePathSegment(value: string | null | undefined) {
  const normalizedValue = normalizeNickname(value);
  return normalizedValue ? RESERVED_PROFILE_PATH_SEGMENTS.has(normalizedValue) : false;
}

export function buildProfilePathFromNickname(nickname: string | null | undefined) {
  const normalizedNickname = normalizeNickname(nickname);

  if (
    !normalizedNickname
    || !NICKNAME_PATTERN.test(normalizedNickname)
    || isReservedProfilePathSegment(normalizedNickname)
  ) {
    return null;
  }

  return `/${encodeURIComponent(normalizedNickname)}`;
}

export function buildOwnProfilePath(user: Pick<AuthUser, "displayName" | "id">) {
  return buildPublicProfilePath(user);
}

export function buildPublicProfilePathFromHandle(handle: string | null | undefined) {
  void handle;
  return null;
}
