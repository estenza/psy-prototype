"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ThemePreferenceCard } from "@/components/theme/theme-preference-card";
import { buttonClassName } from "@/components/ui/button-styles";
import { CircleBanIcon, IgnoreAuthorIcon } from "@/components/ui/icons";
import { AuthField } from "@/features/auth/components/auth-field";
import { IgnoredAuthorsSettingsCard } from "@/features/auth/components/ignored-authors-settings-card";
import { SettingsDeleteAccountButton } from "@/features/auth/components/settings-delete-account-button";
import { SettingsSignOutButton } from "@/features/auth/components/settings-sign-out-button";
import { TopicBackIcon } from "@/features/topic-creation/components/topic-creation-icons";
import { NotificationPreferencesCard } from "@/features/notifications/components/notification-preferences-card";
import {
  ACCOUNT_SUBSECTIONS,
  DEFAULT_SETTINGS_SECTION,
  PRIVACY_AND_SAFETY_SUBSECTIONS,
  SETTINGS_SECTIONS,
} from "@/features/auth/lib/settings-navigation";
import { getSettingsReturnPath } from "@/features/auth/lib/settings-return-path";
import type {
  AccountSubsectionId,
  PrivacyAndSafetySubsectionId,
  SettingsSectionId,
} from "@/features/auth/lib/settings-navigation";
import type {
  BlockedAuthorSummary,
  IgnoredAuthorSummary,
  NotificationPreferences,
  SessionUser,
} from "@/features/auth/types";

type SettingsPageContentProps = {
  activeAccountSubsectionId?: AccountSubsectionId;
  activePrivacyAndSafetySubsectionId?: PrivacyAndSafetySubsectionId;
  activeSectionId: SettingsSectionId;
  blockedAuthors: BlockedAuthorSummary[];
  currentUser: SessionUser;
  ignoredAuthors: IgnoredAuthorSummary[];
  notificationPreferences: NotificationPreferences;
};

type SettingsMenuContentProps = {
  activeAccountSubsectionId?: AccountSubsectionId;
  activePrivacyAndSafetySubsectionId?: PrivacyAndSafetySubsectionId;
  activeSectionId?: SettingsSectionId | null;
  embedded?: boolean;
  showHeader?: boolean;
  showNavigation?: boolean;
};

const settingsPrimaryCardHeightClassName =
  "min-[720px]:min-h-[calc(100dvh-var(--app-header-height)-92px-40px)]";
const settingsEmbeddedPanelClassName = "h-full min-h-0 overflow-hidden";

export function SettingsDesktopRedirect() {
  const router = useRouter();

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 720px)");

    function syncSettingsIndexRoute() {
      if (mediaQuery.matches) {
        router.replace(DEFAULT_SETTINGS_SECTION.href);
      }
    }

    syncSettingsIndexRoute();
    mediaQuery.addEventListener("change", syncSettingsIndexRoute);

    return () => {
      mediaQuery.removeEventListener("change", syncSettingsIndexRoute);
    };
  }, [router]);

  return null;
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
      <path
        d="M6 3.5L10.5 8L6 12.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PrivacyChatIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M6 8C6.55228 8 7 8.44772 7 9C7 9.55228 6.55228 10 6 10C5.44772 10 5 9.55228 5 9C5 8.44772 5.44772 8 6 8Z"
        fill="currentColor"
      />
      <path
        d="M10 8C10.5523 8 11 8.44772 11 9C11 9.55228 10.5523 10 10 10C9.44772 10 9 9.55228 9 9C9 8.44772 9.44772 8 10 8Z"
        fill="currentColor"
      />
      <path
        d="M14 8C14.5523 8 15 8.44772 15 9C15 9.55228 14.5523 10 14 10C13.4477 10 13 9.55228 13 9C13 8.44772 13.4477 8 14 8Z"
        fill="currentColor"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M14 2.41602C16.6234 2.41602 18.75 4.54364 18.75 7.16699V10.6934C18.7497 13.3165 16.6232 15.4434 14 15.4434H6.02734C5.85672 15.4434 5.69072 15.5016 5.55762 15.6084L2.46973 18.0859C2.24484 18.2662 1.93568 18.3013 1.67578 18.1768C1.416 18.0521 1.25037 17.7891 1.25 17.501V7.16699C1.25 4.54364 3.37665 2.41602 6 2.41602H14ZM6 3.91699C4.20507 3.91699 2.75 5.37207 2.75 7.16699V15.9365L4.61914 14.4385C5.01845 14.1182 5.51547 13.9434 6.02734 13.9434H14C15.7947 13.9434 17.2497 12.488 17.25 10.6934V7.16699C17.25 5.37207 15.7949 3.91699 14 3.91699H6Z"
        fill="currentColor"
      />
    </svg>
  );
}

function PrivacyContentIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M13.8496 2C16.1416 2 18 3.85841 18 6.15039V13.8496C18 16.1416 16.1416 18 13.8496 18H6.15039C3.85841 18 2 16.1416 2 13.8496V6.15039C2 3.85841 3.85841 2 6.15039 2H13.8496ZM3.5 8V13.8496C3.5 15.3132 4.68684 16.5 6.15039 16.5H13.8496C15.3132 16.5 16.5 15.3132 16.5 13.8496V8H3.5ZM6.15039 3.5C4.68684 3.5 3.5 4.68684 3.5 6.15039V6.5H16.5V6.15039C16.5 4.68684 15.3132 3.5 13.8496 3.5H6.15039Z"
        fill="currentColor"
      />
    </svg>
  );
}

function PrivacyAndSafetySubsectionIcon({
  subsectionId,
}: {
  subsectionId: PrivacyAndSafetySubsectionId;
}) {
  if (subsectionId === "blocked_authors") {
    return <CircleBanIcon />;
  }

  if (subsectionId === "ignored_authors") {
    return <IgnoreAuthorIcon />;
  }

  if (subsectionId === "chat") {
    return <PrivacyChatIcon />;
  }

  return <PrivacyContentIcon />;
}

function AccountSubsectionIcon({
  subsectionId,
}: {
  subsectionId: AccountSubsectionId;
}) {
  if (subsectionId === "deactivate_account") {
    return <DeleteOutlineIcon />;
  }

  return <AccountInfoIcon />;
}

function AccountInfoIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M2.75 5.75C2.75 4.36929 3.86929 3.25 5.25 3.25H14.75C16.1307 3.25 17.25 4.36929 17.25 5.75V14.25C17.25 15.6307 16.1307 16.75 14.75 16.75H5.25C3.86929 16.75 2.75 15.6307 2.75 14.25V5.75Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5.5 7.25H14.5M5.5 10H11.5M5.5 12.75H9.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DeleteOutlineIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M7.25 3.75H12.75M4.75 6.25H15.25M6 6.25L6.55 15.05C6.6326 16.3716 7.72889 17.4 9.05208 17.4H10.9479C12.2711 17.4 13.3674 16.3716 13.45 15.05L14 6.25M8.5 8.75V14.25M11.5 8.75V14.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SettingsCardTitle({
  backHref,
  title,
}: {
  backHref?: string;
  title: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Назад"
          className={buttonClassName({
            isIconOnly: true,
            size: "s",
            variant: "quaternary",
          })}
        >
          <span className="inline-flex items-center justify-center">
            <TopicBackIcon />
          </span>
        </Link>
      ) : null}
      <h4 className="type-h4 min-w-0 font-semibold text-[var(--label-primary)]">
        {title}
      </h4>
    </div>
  );
}

function SettingsPlaceholderCard({
  backHref,
  embedded = false,
  title,
}: {
  backHref?: string;
  embedded?: boolean;
  title: string;
}) {
  return (
    <section className={embedded ? "p-5" : "surface-elevated rounded-[28px] p-5"}>
      <SettingsCardTitle backHref={backHref} title={title} />
      <div className="mt-5 rounded-[20px] bg-[var(--fill-control-subtle)] px-4 py-4 text-[14px] text-[var(--label-secondary)]">
        Содержимое подраздела появится здесь.
      </div>
    </section>
  );
}

function AccountSubsectionList({
  embedded = false,
  title,
}: {
  embedded?: boolean;
  title: string;
}) {
  return (
    <section className={embedded ? `flex flex-col ${settingsEmbeddedPanelClassName}` : `surface-elevated flex flex-col overflow-hidden rounded-[28px] ${settingsPrimaryCardHeightClassName}`}>
      <header className="px-5 pb-5 pt-5">
        <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
          {title}
        </h4>
      </header>

      <nav aria-label="Подразделы настроек учетной записи" className="flex-1 px-2 pb-2">
        {ACCOUNT_SUBSECTIONS.map((subsection) => (
          <Link
            key={subsection.id}
            href={subsection.href}
            className="flex w-full items-center justify-between gap-3 rounded-[18px] px-3 py-3.5 text-left text-[var(--label-primary)] transition-colors hover:bg-[var(--fill-quaternary)]"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center text-[var(--label-tertiary)]">
                <AccountSubsectionIcon subsectionId={subsection.id} />
              </span>
              <span className="flex min-w-0 flex-col justify-center">
                <span className="type-body-medium block">
                  {subsection.title}
                </span>
                <span className="mt-1 block type-caption text-[var(--label-secondary)]">
                  {subsection.description}
                </span>
              </span>
            </span>
            <span className="flex-none text-[var(--label-tertiary)]">
              <ChevronRightIcon />
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

function PrivacyAndSafetySubsectionList({
  embedded = false,
  title,
}: {
  embedded?: boolean;
  title: string;
}) {
  return (
    <section className={embedded ? `flex flex-col ${settingsEmbeddedPanelClassName}` : `surface-elevated flex flex-col overflow-hidden rounded-[28px] ${settingsPrimaryCardHeightClassName}`}>
      <header className="px-5 pb-5 pt-5">
        <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
          {title}
        </h4>
      </header>

      <nav aria-label="Подразделы конфиденциальности и безопасности" className="flex-1 px-2 pb-2">
        {PRIVACY_AND_SAFETY_SUBSECTIONS.map((subsection) => (
          <Link
            key={subsection.id}
            href={subsection.href}
            className="flex w-full items-center justify-between gap-3 rounded-[18px] px-3 py-3.5 text-left text-[var(--label-primary)] transition-colors hover:bg-[var(--fill-quaternary)]"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center text-[var(--label-tertiary)]">
                <PrivacyAndSafetySubsectionIcon subsectionId={subsection.id} />
              </span>
              <span className="flex min-w-0 flex-col justify-center">
                <span className="type-body-medium block">
                  {subsection.title}
                </span>
                <span className="mt-1 block type-caption text-[var(--label-secondary)]">
                  {subsection.description}
                </span>
              </span>
            </span>
            <span className="flex-none text-[var(--label-tertiary)]">
              <ChevronRightIcon />
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

export function SettingsMenuContent({
  activeAccountSubsectionId,
  activePrivacyAndSafetySubsectionId,
  activeSectionId,
  embedded = false,
  showHeader = true,
  showNavigation = true,
}: SettingsMenuContentProps) {
  const router = useRouter();
  const activeNavigationSectionId = activeAccountSubsectionId
    ? "account"
    : activePrivacyAndSafetySubsectionId
      ? "privacy_and_safety"
      : activeSectionId;

  function handleSettingsMenuBack() {
    startTransition(() => {
      router.push(getSettingsReturnPath());
    });
  }

  return (
    <div className={embedded ? "h-full min-h-0 w-full" : "w-full"}>
      {showHeader ? (
        <PageHeader
          onBack={handleSettingsMenuBack}
          title="Настройки"
        />
      ) : null}

      {showNavigation ? (
      <div className={embedded ? `flex flex-col ${settingsEmbeddedPanelClassName}` : `surface-elevated flex flex-col overflow-hidden rounded-[28px] ${settingsPrimaryCardHeightClassName}`}>
        <nav aria-label="Разделы настроек" className="flex-1 p-4">
          {SETTINGS_SECTIONS.map((section) => {
            const isActive = section.id === activeNavigationSectionId;

            return (
              <Link
                key={section.id}
                href={section.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex w-full items-center justify-between gap-3 rounded-[18px] px-3 py-3.5 text-left transition-colors ${
                  isActive
                    ? "bg-[var(--fill-selected-subtle)] text-[var(--label-primary)]"
                    : "text-[var(--label-tertiary)] hover:bg-[var(--fill-quaternary)]"
                }`.trim()}
              >
                <span className="min-w-0">
                  <span className="type-body-medium block">
                    {section.title}
                  </span>
                </span>
                <span className={`flex-none text-[var(--label-tertiary)] ${
                  isActive ? "text-[var(--label-primary)]" : ""
                }`.trim()}>
                  <ChevronRightIcon />
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
      ) : null}
    </div>
  );
}

export function SettingsPageContent({
  activeAccountSubsectionId,
  activePrivacyAndSafetySubsectionId,
  activeSectionId,
  blockedAuthors,
  currentUser,
  ignoredAuthors,
  notificationPreferences,
}: SettingsPageContentProps) {
  const [email, setEmail] = useState(currentUser.email);
  const activeSection = SETTINGS_SECTIONS.find((section) => section.id === activeSectionId)
    ?? DEFAULT_SETTINGS_SECTION;
  const activePrivacyAndSafetySubsection = PRIVACY_AND_SAFETY_SUBSECTIONS.find(
    (subsection) => subsection.id === activePrivacyAndSafetySubsectionId,
  );
  const activeAccountSubsection = ACCOUNT_SUBSECTIONS.find(
    (subsection) => subsection.id === activeAccountSubsectionId,
  );

  return (
    <section className="w-full min-w-0 min-[480px]:min-h-[calc(100dvh-var(--app-header-height))]">
      <div className="min-w-0 min-[480px]:min-h-[calc(100dvh-var(--app-header-height))]">
        <div className="hidden min-[720px]:mb-0 min-[720px]:block min-[720px]:w-[320px]">
          <SettingsMenuContent
            activeAccountSubsectionId={activeAccountSubsectionId}
            activePrivacyAndSafetySubsectionId={activePrivacyAndSafetySubsectionId}
            activeSectionId={activeSectionId}
            showNavigation={false}
          />
        </div>

        <div className={`surface-elevated ${settingsPrimaryCardHeightClassName} overflow-hidden rounded-[28px] min-[720px]:grid min-[720px]:w-full min-[720px]:grid-cols-[320px_minmax(0,1fr)]`}>
          <div className="hidden min-[720px]:block min-[720px]:min-h-0 min-[720px]:p-4 min-[720px]:pr-3">
            <div className="h-full min-h-0 overflow-hidden rounded-[24px] border bg-transparent [border-color:color-mix(in_oklab,var(--separator-primary)_56%,transparent)]">
              <SettingsMenuContent
                activeAccountSubsectionId={activeAccountSubsectionId}
                activePrivacyAndSafetySubsectionId={activePrivacyAndSafetySubsectionId}
                activeSectionId={activeSectionId}
                embedded
                showHeader={false}
              />
            </div>
          </div>

          <div className="min-w-0 min-[720px]:min-h-0 min-[720px]:p-4 min-[720px]:pl-0">
            <div className="h-full min-h-0 overflow-hidden bg-transparent">
            {activeSectionId === "account" && !activeAccountSubsection ? (
              <AccountSubsectionList embedded title={activeSection.title} />
            ) : null}

            {activeAccountSubsectionId === "account_info" ? (
              <section className={settingsEmbeddedPanelClassName}>
                <header className="px-5 pt-5">
                  <SettingsCardTitle
                    backHref="/settings/account"
                    title="Учетная запись"
                  />
                </header>

                <div className="px-5 py-5">
                  <div className="max-w-[420px]">
                    <AuthField
                      name="settings-email"
                      type="email"
                      label="Email"
                      placeholder="Email"
                      value={email}
                      onChange={setEmail}
                      autoComplete="email"
                    />
                  </div>
                  <div className="mt-5">
                    <SettingsSignOutButton />
                  </div>
                </div>
              </section>
            ) : null}

            {activeAccountSubsectionId === "deactivate_account" ? (
              <section className={settingsEmbeddedPanelClassName}>
                <header className="px-5 pt-5">
                  <SettingsCardTitle
                    backHref="/settings/account"
                    title="Отключение аккаунта"
                  />
                </header>

                <div className="px-5 py-5">
                  <p className="max-w-[620px] type-caption text-[var(--label-tertiary)]">
                    Отключение аккаунта скрывает ваш аккаунт, ваши посты и комментарии от других пользователей.
                    Аккаунт и его данные можно будет восстановить в течение 30 дней после отключения.
                  </p>
                  <div className="mt-5">
                    <SettingsDeleteAccountButton />
                  </div>
                </div>
              </section>
            ) : null}

            {activeSectionId === "privacy_and_safety" && !activePrivacyAndSafetySubsection ? (
              <PrivacyAndSafetySubsectionList embedded title={activeSection.title} />
            ) : null}

            {activePrivacyAndSafetySubsectionId === "ignored_authors" ? (
              <IgnoredAuthorsSettingsCard
                backHref="/settings/privacy_and_safety"
                className={settingsEmbeddedPanelClassName}
                embedded
                initialBlockedAuthors={blockedAuthors}
                initialIgnoredAuthors={ignoredAuthors}
                mode="ignored"
              />
            ) : null}

            {activePrivacyAndSafetySubsectionId === "blocked_authors" ? (
              <IgnoredAuthorsSettingsCard
                backHref="/settings/privacy_and_safety"
                className={settingsEmbeddedPanelClassName}
                embedded
                initialBlockedAuthors={blockedAuthors}
                initialIgnoredAuthors={ignoredAuthors}
                mode="blocked"
              />
            ) : null}

            {activePrivacyAndSafetySubsectionId === "chat" ? (
              <SettingsPlaceholderCard
                backHref="/settings/privacy_and_safety"
                embedded
                title="Чат"
              />
            ) : null}

            {activePrivacyAndSafetySubsectionId === "content_you_see" ? (
              <SettingsPlaceholderCard
                backHref="/settings/privacy_and_safety"
                embedded
                title="Контент, который вы видите"
              />
            ) : null}

            {activeSectionId === "notifications" ? (
              <NotificationPreferencesCard
                className={settingsEmbeddedPanelClassName}
                embedded
                initialPreferences={notificationPreferences}
                title={activeSection.title}
              />
            ) : null}

            {activeSectionId === "appearance" ? (
              <ThemePreferenceCard
                className={settingsEmbeddedPanelClassName}
                embedded
                title={activeSection.title}
              />
            ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
