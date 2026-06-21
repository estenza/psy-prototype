"use client";

import { cn } from "@heroui/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import {
  BookmarkIcon,
  ChatIcon,
  VerifiedSpecialistIcon,
} from "@/components/ui/icons";
import { buildPublicProfileHrefWithReturnTo } from "@/features/auth/lib/public-profile-navigation";
import { UserAvatar } from "@/features/auth/components/user-avatar";
import { getRussianPluralLabel } from "@/lib/russian-plural";
import type { SpecialistDirectoryProfile } from "@/features/specialists/types";

type SpecialistCardProps = {
  className?: string;
  returnTo?: string;
  specialist: SpecialistDirectoryProfile;
  surface?: "embedded" | "elevated";
};

type SpecialistCardTab = "brief" | "about";

function formatExperience(years: number | null) {
  if (years === null) {
    return "Опыт не указан";
  }

  if (years === 0) {
    return "Опыт меньше года";
  }

  return `Опыт ${years} ${getRussianPluralLabel(years, {
    one: "год",
    few: "года",
    many: "лет",
  })}`;
}

function TrustBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-h-7 items-center rounded-full bg-[var(--fill-secondary)] px-3 type-caption-medium text-[var(--label-secondary)]">
      {children}
    </span>
  );
}

export function SpecialistCard({
  className,
  returnTo = "/psychologists",
  specialist,
  surface = "elevated",
}: SpecialistCardProps) {
  const router = useRouter();
  const actionRowRef = useRef<HTMLDivElement | null>(null);
  const fullProfileActionRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<SpecialistCardTab>("brief");
  const [useCompactProfileAction, setUseCompactProfileAction] = useState(false);
  const approach = specialist.primaryApproach ?? "Направление не указано";
  const about = specialist.profileDescription?.trim() ?? "";
  const reviewsCount = specialist.reviewsCount ?? 0;
  const visibleTopics = specialist.workTopics.slice(0, 5);
  const hiddenTopicsCount = Math.max(0, specialist.workTopics.length - visibleTopics.length);
  const topicsText = visibleTopics.join(", ");
  const trustBadges = useMemo(
    () => [
      specialist.hasSupervision ? "Супервизия" : null,
      specialist.workFormatLabel,
    ].filter((badge): badge is string => Boolean(badge)),
    [specialist.hasSupervision, specialist.workFormatLabel],
  );
  const profileHref = buildPublicProfileHrefWithReturnTo(
    specialist.profileHref,
    returnTo,
  );

  useLayoutEffect(() => {
    const actionRow = actionRowRef.current;
    const fullProfileAction = fullProfileActionRef.current;

    if (!actionRow || !fullProfileAction || typeof ResizeObserver === "undefined") {
      return;
    }

    function updateProfileActionLabel() {
      if (!actionRow || !fullProfileAction) {
        return;
      }

      const visibleActions = Array.from(
        actionRow.querySelectorAll<HTMLElement>("[data-specialist-card-action]"),
      );
      const rowStyle = window.getComputedStyle(actionRow);
      const columnGap = Number.parseFloat(rowStyle.columnGap || rowStyle.gap || "0") || 0;
      const otherActionsWidth = visibleActions
        .filter((action) => action.dataset.specialistCardAction !== "profile")
        .reduce((totalWidth, action) => totalWidth + action.offsetWidth, 0);
      const totalActionCount = visibleActions.length;
      const requiredWidth = fullProfileAction.offsetWidth
        + otherActionsWidth
        + columnGap * Math.max(0, totalActionCount - 1);

      setUseCompactProfileAction(requiredWidth > actionRow.clientWidth + 0.5);
    }

    updateProfileActionLabel();

    const resizeObserver = new ResizeObserver(updateProfileActionLabel);
    resizeObserver.observe(actionRow);
    resizeObserver.observe(fullProfileAction);

    return () => {
      resizeObserver.disconnect();
    };
  }, [reviewsCount]);

  return (
    <article
      className={cn(
        surface === "elevated"
          ? "surface-elevated feed-card-surface"
          : "feed-card-surface bg-transparent",
        "group grid min-h-full gap-4 overflow-hidden rounded-[28px] px-5 py-4 transition-colors min-[560px]:grid-cols-[128px_minmax(0,1fr)] min-[560px]:gap-5 min-[560px]:py-5",
        className,
      )}
    >
      <Link
        href={profileHref}
        className="relative mx-auto size-32 overflow-hidden rounded-full bg-[var(--fill-secondary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] min-[560px]:mx-0"
        aria-label={`Открыть профиль ${specialist.displayName}`}
      >
        {specialist.photoUrl ? (
          <Image
            src={specialist.photoUrl}
            alt={specialist.displayName}
            fill
            sizes="128px"
            unoptimized
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <UserAvatar
              avatarUrl={null}
              avatarSeed={specialist.id}
              name={specialist.displayName}
              size="profile-xl"
            />
          </div>
        )}
      </Link>

      <div className="grid min-w-0 content-start gap-3">
        <div className="grid justify-items-center gap-1.5 text-center min-[560px]:justify-items-start min-[560px]:text-left">
          <Link
            href={profileHref}
            className="author-profile-name-link -mb-1 inline-flex w-fit max-w-full items-center gap-1.5 rounded-[8px] pb-1 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <h3 className="author-profile-name-text type-h3 min-w-0 truncate pb-px font-semibold text-[var(--label-primary)] transition-[text-decoration-color] duration-100 ease-out">
              {specialist.displayName}
            </h3>
            <VerifiedSpecialistIcon size={20} />
          </Link>
          <div className="flex min-w-0 flex-wrap items-center justify-center gap-1.5 type-caption text-[var(--label-secondary)] min-[560px]:justify-start">
            <span>{formatExperience(specialist.experienceYears)}</span>
            <span aria-hidden="true" className="text-[var(--label-tertiary)]">•</span>
            <span>Диплом проверен</span>
          </div>
          {trustBadges.length > 0 ? (
            <div className="flex flex-wrap justify-center gap-1.5 pt-0.5 min-[560px]:justify-start">
              {trustBadges.map((badge) => (
                <TrustBadge key={badge}>{badge}</TrustBadge>
              ))}
            </div>
          ) : null}
        </div>

        <div className="inline-flex w-fit justify-self-center rounded-full bg-[var(--fill-secondary)] p-1 min-[560px]:justify-self-start">
          {[
            { id: "brief", label: "Основное" },
            { id: "about", label: "О себе" },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveTab(tab.id as SpecialistCardTab)}
                className={`min-h-8 rounded-full px-3 type-caption-medium transition-colors ${
                  isSelected
                    ? "bg-[var(--background-elevated)] text-[var(--label-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[var(--label-tertiary)] hover:text-[var(--label-primary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="h-[132px] overflow-hidden">
          {activeTab === "brief" ? (
            <div className="grid gap-3">
              <div className="grid gap-1">
                <p className="type-caption text-[var(--label-tertiary)]">
                  Подход
                </p>
                <p className="type-body text-[var(--label-primary)]">
                  {approach}
                </p>
              </div>

              {visibleTopics.length > 0 ? (
                <div className="grid gap-1">
                  <p className="type-caption text-[var(--label-tertiary)]">
                    Работает с темами
                  </p>
                  <p className="overflow-hidden type-body text-[var(--label-primary)] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">
                    {topicsText}
                    {hiddenTopicsCount > 0 ? (
                      <>
                        {", "}
                        <Link
                          href={profileHref}
                          className="app-link-underline text-[var(--accent-primary)]"
                        >
                          ещё {hiddenTopicsCount}
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>
              ) : null}
            </div>
          ) : about ? (
            <div className="grid gap-1">
              <h4 className="type-caption text-[var(--label-tertiary)]">
                О специалисте
              </h4>
              <p className="overflow-hidden type-body text-[var(--label-primary)] [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:4]">
                {about}
              </p>
            </div>
          ) : (
            <p className="type-body text-[var(--label-tertiary)]">
              Специалист пока не добавил описание.
            </p>
          )}
        </div>

        <div ref={actionRowRef} className="relative mt-1 flex flex-wrap items-center gap-2">
          <div
            ref={fullProfileActionRef}
            aria-hidden="true"
            className="pointer-events-none invisible absolute left-0 top-0"
          >
            <Button
              variant="secondary"
              size="s"
              className="type-caption inline-flex font-medium"
            >
              Смотреть профиль
            </Button>
          </div>
          <Button
            variant="secondary"
            size="s"
            onPress={() => router.push(profileHref)}
            data-specialist-card-action="profile"
            className="type-caption inline-flex font-medium"
          >
            {useCompactProfileAction ? "Профиль" : "Смотреть профиль"}
          </Button>
          <Button
            variant="tertiary"
            size="s"
            onPress={() => router.push(profileHref)}
            data-specialist-card-action="contacts"
            className="type-caption inline-flex font-medium"
          >
            Контакты
          </Button>
          {reviewsCount > 0 ? (
            <Button
              variant="tertiary-accent"
              size="s"
              icon={<ChatIcon />}
              onPress={() => router.push(profileHref)}
              data-specialist-card-action="reviews"
              className="post-action-button type-caption inline-flex font-medium"
            >
              {reviewsCount} {getRussianPluralLabel(reviewsCount, {
                one: "отзыв",
                few: "отзыва",
                many: "отзывов",
              })}
            </Button>
          ) : null}
          <Button
            isIconOnly
            variant="tertiary"
            size="s"
            aria-label={`Добавить ${specialist.displayName} в избранное`}
            onPress={() => toast.info("Избранные психологи скоро появятся.")}
            data-specialist-card-action="favorite"
            className="type-caption inline-flex font-medium"
          >
            <BookmarkIcon />
          </Button>
        </div>
      </div>
    </article>
  );
}
