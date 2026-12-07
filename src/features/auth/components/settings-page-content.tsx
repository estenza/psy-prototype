"use client";

import { InputOTP, Modal, REGEXP_ONLY_DIGITS } from "@heroui/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useState, type FormEvent } from "react";
import { toast } from "@/components/feedback/toast";
import { PageHeader } from "@/components/layout/page-header";
import { ThemePreferenceCard } from "@/components/theme/theme-preference-card";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-styles";
import { fieldControlLabelClassName } from "@/components/ui/field-control";
import { CircleBanIcon, IgnoreAuthorIcon } from "@/components/ui/icons";
import { AuthField } from "@/features/auth/components/auth-field";
import { IgnoredAuthorsSettingsCard } from "@/features/auth/components/ignored-authors-settings-card";
import { SettingsDeleteAccountButton } from "@/features/auth/components/settings-delete-account-button";
import { SettingsSignOutButton } from "@/features/auth/components/settings-sign-out-button";
import { TopicBackIcon } from "@/features/topic-creation/components/topic-creation-icons";
import { NotificationPreferencesCard } from "@/features/notifications/components/notification-preferences-card";
import { EMAIL_PATTERN } from "@/features/auth/constants";
import { dispatchAuthStateChanged } from "@/features/auth/hooks/use-current-user";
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
import type {
  AuthErrorResponse,
  AuthMessageResponse,
  AuthSuccessResponse,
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

type SettingsMobileHeaderModel = {
  backHref: string;
  title: string;
};

const settingsPrimaryCardHeightClassName =
  "min-[720px]:min-h-[calc(100dvh-var(--app-header-height)-92px-40px)]";
const settingsEmbeddedPanelClassName = "h-full min-h-0 overflow-hidden";

type ChangeEmailStep = "email" | "code";

type ChangeEmailModalProps = {
  currentEmail: string;
  isOpen: boolean;
  onClose: () => void;
  onEmailChanged: (email: string) => void;
};

function getSettingsMobileHeaderModel({
  activeAccountSubsectionId,
  activePrivacyAndSafetySubsectionId,
  activeSectionTitle,
}: {
  activeAccountSubsectionId?: AccountSubsectionId;
  activePrivacyAndSafetySubsectionId?: PrivacyAndSafetySubsectionId;
  activeSectionTitle: string;
}): SettingsMobileHeaderModel {
  const activeAccountSubsection = ACCOUNT_SUBSECTIONS.find(
    (subsection) => subsection.id === activeAccountSubsectionId,
  );

  if (activeAccountSubsection) {
    return {
      backHref: "/settings/account",
      title: activeAccountSubsection.title,
    };
  }

  const activePrivacyAndSafetySubsection = PRIVACY_AND_SAFETY_SUBSECTIONS.find(
    (subsection) => subsection.id === activePrivacyAndSafetySubsectionId,
  );

  if (activePrivacyAndSafetySubsection) {
    return {
      backHref: "/settings/privacy_and_safety",
      title: activePrivacyAndSafetySubsection.title,
    };
  }

  return {
    backHref: "/settings",
    title: activeSectionTitle,
  };
}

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

  return <PrivacyContentIcon />;
}

function AccountSubsectionIcon({
  subsectionId,
}: {
  subsectionId: AccountSubsectionId;
}) {
  if (subsectionId === "deactivate_account") {
    return <AccountOffIcon />;
  }

  return <AccountInfoIcon />;
}

function AccountInfoIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M10 1.25C14.8325 1.25 18.75 5.16751 18.75 10C18.75 14.8325 14.8325 18.75 10 18.75C5.16751 18.75 1.25 14.8325 1.25 10C1.25 5.16751 5.16751 1.25 10 1.25ZM7 13.25C5.91292 13.25 5.00596 14.0209 4.7959 15.0459C6.11361 16.4047 7.95772 17.25 10 17.25C12.042 17.25 13.8854 16.4044 15.2031 15.0459C14.993 14.021 14.087 13.25 13 13.25H7ZM10 2.75C5.99594 2.75 2.75 5.99594 2.75 10C2.75 11.3318 3.11064 12.5789 3.7373 13.6514C4.38191 12.5161 5.60124 11.75 7 11.75H13C14.3986 11.75 15.6171 12.5164 16.2617 13.6514C16.8885 12.5788 17.25 11.332 17.25 10C17.25 5.99594 14.0041 2.75 10 2.75ZM9.9209 4.25C11.7677 4.25 13.2654 5.747 13.2656 7.59375C13.2656 9.44072 11.7679 10.9385 9.9209 10.9385C8.07415 10.9382 6.57715 9.44056 6.57715 7.59375C6.57741 5.74716 8.07431 4.25026 9.9209 4.25ZM9.9209 5.75C8.90274 5.75026 8.07741 6.57559 8.07715 7.59375C8.07715 8.61213 8.90258 9.43822 9.9209 9.43848C10.9394 9.43848 11.7656 8.61229 11.7656 7.59375C11.7654 6.57543 10.9393 5.75 9.9209 5.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

function AccountOffIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M14.4171 4.46875C14.7106 4.17661 15.1854 4.17719 15.4776 4.4707C16.5609 5.55904 17.2982 6.94566 17.5967 8.4541C17.8952 9.96247 17.7415 11.5263 17.1553 12.9473C16.5691 14.3682 15.5762 15.5834 14.3018 16.4385C13.0273 17.2936 11.5285 17.75 9.99518 17.75C8.46184 17.75 6.963 17.2936 5.68854 16.4385C4.4142 15.5834 3.42129 14.3682 2.83502 12.9473C2.24882 11.5263 2.09511 9.96246 2.39361 8.4541C2.69219 6.94567 3.42945 5.55903 4.51275 4.4707C4.80494 4.17717 5.27973 4.17663 5.5733 4.46875C5.86687 4.76097 5.86845 5.23573 5.57623 5.5293C4.70217 6.40742 4.10652 7.52642 3.86529 8.74512C3.62406 9.96386 3.74824 11.2272 4.22174 12.375C4.69524 13.5226 5.49684 14.5029 6.52447 15.1924C7.55213 15.8819 8.75987 16.25 9.99518 16.25C11.2305 16.25 12.4382 15.8819 13.4659 15.1924C14.4935 14.5029 15.2951 13.5226 15.7686 12.375C16.2421 11.2272 16.3663 9.96387 16.1251 8.74512C15.8838 7.52641 15.2882 6.40742 14.4141 5.5293C14.1219 5.23574 14.1235 4.76096 14.4171 4.46875Z"
        fill="currentColor"
      />
      <path
        d="M9.99518 0.25C10.4094 0.25 10.7452 0.585786 10.7452 1V9C10.7452 9.41421 10.4094 9.75 9.99518 9.75C9.58099 9.74997 9.24518 9.41419 9.24518 9V1C9.24518 0.585807 9.58099 0.250034 9.99518 0.25Z"
        fill="currentColor"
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
    <section className={embedded ? "px-5 pb-6 pt-4" : "surface-elevated rounded-[28px] p-6"}>
      {!embedded ? <SettingsCardTitle backHref={backHref} title={title} /> : null}
      <div className={`${embedded ? "" : "mt-5 "}rounded-[20px] bg-[var(--fill-control-subtle)] px-4 py-4 text-[14px] text-[var(--label-secondary)]`}>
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
      <header className="px-5 pb-5 pt-4">
        <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
          {title}
        </h4>
      </header>

      <nav aria-label="Подразделы настроек учетной записи" className="flex-1 px-2 pb-2">
        {ACCOUNT_SUBSECTIONS.map((subsection) => (
          <Link
            key={subsection.id}
            href={subsection.href}
            className="flex w-full items-center justify-between gap-3 rounded-[18px] px-2 py-3.5 text-left text-[var(--label-primary)] transition-colors hover:bg-[var(--fill-quaternary)] min-[480px]:px-3"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center text-[var(--label-tertiary)]">
                <AccountSubsectionIcon subsectionId={subsection.id} />
              </span>
              <span className="flex min-w-0 flex-col justify-center">
                <span className="type-body-medium block">
                  {subsection.title}
                </span>
                <span className="mt-1 block type-caption text-[var(--label-tertiary)]">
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
      <header className="px-5 pb-5 pt-4">
        <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
          {title}
        </h4>
      </header>

      <nav aria-label="Подразделы конфиденциальности и безопасности" className="flex-1 px-2 pb-2">
        {PRIVACY_AND_SAFETY_SUBSECTIONS.map((subsection) => (
          <Link
            key={subsection.id}
            href={subsection.href}
            className="flex w-full items-center justify-between gap-3 rounded-[18px] px-2 py-3.5 text-left text-[var(--label-primary)] transition-colors hover:bg-[var(--fill-quaternary)] min-[480px]:px-3"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center text-[var(--label-tertiary)]">
                <PrivacyAndSafetySubsectionIcon subsectionId={subsection.id} />
              </span>
              <span className="flex min-w-0 flex-col justify-center">
                <span className="type-body-medium block">
                  {subsection.title}
                </span>
                <span className="mt-1 block type-caption text-[var(--label-tertiary)]">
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
                className={`flex w-full items-center justify-between gap-3 rounded-[18px] px-2 py-3.5 text-left transition-colors min-[480px]:px-3 ${
                  isActive
                    ? "bg-[var(--fill-selected-subtle)] text-[var(--label-primary)]"
                    : "text-[var(--label-primary)] hover:bg-[var(--fill-quaternary)] min-[720px]:text-[var(--label-tertiary)]"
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

function EmailReadOnlyField({
  email,
  onChangeClick,
}: {
  email: string;
  onChangeClick: () => void;
}) {
  return (
    <div className="grid gap-2 text-sm">
      <span className={fieldControlLabelClassName}>
        Email
      </span>
      <div className="flex min-h-12 w-full items-center justify-between gap-4 rounded-[16px] border border-[var(--separator-primary)] px-4 py-3">
        <span className="min-w-0 truncate type-body text-[var(--label-primary)]">
          {email}
        </span>
        <button
          type="button"
          className="flex-none rounded-full px-0 py-1 type-body-medium text-[var(--label-primary)] transition-colors hover:text-[var(--label-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          onClick={onChangeClick}
        >
          Изменить
        </button>
      </div>
    </div>
  );
}

function ChangeEmailModal({
  currentEmail,
  isOpen,
  onClose,
  onEmailChanged,
}: ChangeEmailModalProps) {
  const [step, setStep] = useState<ChangeEmailStep>("email");
  const [newEmail, setNewEmail] = useState("");
  const [confirmedEmail, setConfirmedEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [debugOtpCode, setDebugOtpCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setStep("email");
    setNewEmail("");
    setConfirmedEmail("");
    setEmailError("");
    setCode("");
    setCodeError("");
    setDebugOtpCode("");
    setIsSubmitting(false);
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const normalizedCurrentEmail = currentEmail.trim().toLowerCase();
  const normalizedNewEmail = newEmail.trim().toLowerCase();

  function validateNewEmail() {
    if (!EMAIL_PATTERN.test(normalizedNewEmail)) {
      setEmailError("Укажите корректный email.");
      return false;
    }

    if (normalizedNewEmail === normalizedCurrentEmail) {
      setEmailError("Новый email совпадает с текущим.");
      return false;
    }

    return true;
  }

  async function requestEmailCode(targetEmail: string, errorTarget: ChangeEmailStep = "email") {
    setIsSubmitting(true);
    setDebugOtpCode("");

    try {
      const response = await fetch("/api/auth/email-change/send-code", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: targetEmail }),
      });
      const payload = (await response.json()) as AuthMessageResponse & AuthErrorResponse;

      if (!response.ok) {
        const message = payload.fieldErrors?.email ?? payload.error ?? "Не удалось отправить код.";

        if (errorTarget === "code") {
          setCodeError(message);
        } else {
          setEmailError(message);
        }

        return false;
      }

      setDebugOtpCode(payload.debugOtpCode ?? "");
      return true;
    } catch {
      const message = "Не удалось отправить код. Попробуйте ещё раз.";

      if (errorTarget === "code") {
        setCodeError(message);
      } else {
        setEmailError(message);
      }

      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleEmailSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailError("");

    if (!validateNewEmail()) {
      return;
    }

    const sent = await requestEmailCode(normalizedNewEmail);

    if (!sent) {
      return;
    }

    setConfirmedEmail(normalizedNewEmail);
    setCode("");
    setCodeError("");
    setStep("code");
  }

  async function handleResendCode() {
    const targetEmail = confirmedEmail || normalizedNewEmail;

    if (!targetEmail) {
      setStep("email");
      return;
    }

    setEmailError("");
    setCodeError("");
    await requestEmailCode(targetEmail, "code");
  }

  async function handleCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCodeError("");

    if (code.trim().length !== 6) {
      setCodeError("Введите код из 6 цифр.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/email-change/confirm", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code,
          email: confirmedEmail,
        }),
      });
      const payload = (await response.json()) as AuthSuccessResponse & AuthErrorResponse;

      if (!response.ok) {
        setCodeError(payload.error ?? "Не удалось подтвердить код.");
        return;
      }

      onEmailChanged(payload.user.email);
      toast.success("Email изменён");
      onClose();
    } catch {
      setCodeError("Не удалось подтвердить код. Попробуйте ещё раз.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal.Backdrop
      isOpen
      variant="opaque"
      isDismissable={!isSubmitting}
      onClick={(event) => {
        const target = event.target instanceof HTMLElement ? event.target : null;

        if (target?.closest('[data-slot="modal-dialog"]')) {
          return;
        }

        if (!isSubmitting) {
          onClose();
        }
      }}
      className="fixed inset-0 z-[320]"
    >
      <Modal.Container scroll="outside" className="!p-4">
        <Modal.Dialog
          aria-label={step === "email" ? "Изменить email" : "Подтвердите новый email"}
          className="modal-surface w-full max-w-[420px] p-5"
        >
          <Modal.Body className="p-0">
            {step === "email" ? (
              <form onSubmit={handleEmailSubmit}>
                <h3 className="type-h3 font-bold text-[var(--label-primary)]">
                  Изменить email
                </h3>
                <p className="mt-2 type-body text-[var(--label-primary)]">
                  Укажите новый email. Мы отправим на него код подтверждения.
                </p>

                <div className="mt-5">
                  <AuthField
                    name="new-email"
                    type="email"
                    label="Новый email"
                    placeholder="name@example.com"
                    value={newEmail}
                    onChange={(value) => {
                      setNewEmail(value);
                      setEmailError("");
                    }}
                    error={emailError}
                    autoComplete="email"
                  />
                </div>

                {debugOtpCode ? (
                  <p className="mt-4 type-caption rounded-2xl bg-[var(--fill-quaternary)] px-4 py-3 text-[var(--label-secondary)]">
                    Локальный код: <span className="font-semibold text-[var(--label-primary)]">{debugOtpCode}</span>
                  </p>
                ) : null}

                <div className="mt-6 flex w-full gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="!w-full !justify-center !text-[var(--label-primary)]"
                    disabled={isSubmitting}
                    onClick={onClose}
                  >
                    Отменить
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="!w-full !justify-center"
                    disabled={isSubmitting}
                    isLoading={isSubmitting}
                  >
                    Отправить код
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCodeSubmit}>
                <h3 className="type-h3 font-bold text-[var(--label-primary)]">
                  Подтвердите новый email
                </h3>
                <p className="mt-2 type-body text-[var(--label-primary)]">
                  Мы отправили код на <span className="font-medium">{confirmedEmail}</span>. Введите его, чтобы подтвердить изменение.
                </p>

                <div className="mt-5 grid gap-2">
                  <span className={fieldControlLabelClassName}>
                    Код из письма
                  </span>
                  <InputOTP
                    maxLength={6}
                    pattern={REGEXP_ONLY_DIGITS}
                    value={code}
                    isInvalid={Boolean(codeError)}
                    isDisabled={isSubmitting}
                    onChange={(value) => {
                      setCode(value);
                      setCodeError("");
                    }}
                    autoFocus
                  >
                    <InputOTP.Group>
                      <InputOTP.Slot index={0} />
                      <InputOTP.Slot index={1} />
                      <InputOTP.Slot index={2} />
                    </InputOTP.Group>
                    <InputOTP.Separator />
                    <InputOTP.Group>
                      <InputOTP.Slot index={3} />
                      <InputOTP.Slot index={4} />
                      <InputOTP.Slot index={5} />
                    </InputOTP.Group>
                  </InputOTP>
                  {codeError ? (
                    <p className="type-caption text-[var(--danger)]">{codeError}</p>
                  ) : null}
                  {debugOtpCode ? (
                    <p className="type-caption rounded-2xl bg-[var(--fill-quaternary)] px-4 py-3 text-[var(--label-secondary)]">
                      Локальный код: <span className="font-semibold text-[var(--label-primary)]">{debugOtpCode}</span>
                    </p>
                  ) : null}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button
                    type="button"
                    className="app-link-underline-always type-caption font-semibold text-[var(--label-primary)] disabled:opacity-50"
                    disabled={isSubmitting}
                    onClick={() => {
                      void handleResendCode();
                    }}
                  >
                    Отправить код ещё раз
                  </button>
                  <button
                    type="button"
                    className="app-link-underline-always type-caption font-semibold text-[var(--label-primary)] disabled:opacity-50"
                    disabled={isSubmitting}
                    onClick={() => {
                      setStep("email");
                      setCode("");
                      setCodeError("");
                    }}
                  >
                    Изменить email
                  </button>
                </div>

                <div className="mt-6 flex w-full gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="!w-full !justify-center !text-[var(--label-primary)]"
                    disabled={isSubmitting}
                    onClick={onClose}
                  >
                    Отменить
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="!w-full !justify-center"
                    disabled={isSubmitting}
                    isLoading={isSubmitting}
                  >
                    Подтвердить
                  </Button>
                </div>
              </form>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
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
  const router = useRouter();
  const [email, setEmail] = useState(currentUser.email);
  const [isChangeEmailModalOpen, setIsChangeEmailModalOpen] = useState(false);
  const activeSection = SETTINGS_SECTIONS.find((section) => section.id === activeSectionId)
    ?? DEFAULT_SETTINGS_SECTION;
  const activePrivacyAndSafetySubsection = PRIVACY_AND_SAFETY_SUBSECTIONS.find(
    (subsection) => subsection.id === activePrivacyAndSafetySubsectionId,
  );
  const activeAccountSubsection = ACCOUNT_SUBSECTIONS.find(
    (subsection) => subsection.id === activeAccountSubsectionId,
  );
  const mobileHeader = getSettingsMobileHeaderModel({
    activeAccountSubsectionId,
    activePrivacyAndSafetySubsectionId,
    activeSectionTitle: activeSection.title,
  });

  function handleMobileHeaderBack() {
    startTransition(() => {
      router.push(mobileHeader.backHref);
    });
  }

  function handleEmailChanged(nextEmail: string) {
    setEmail(nextEmail);
    dispatchAuthStateChanged();
    router.refresh();
  }

  return (
    <section className="w-full min-w-0 min-[480px]:min-h-[calc(100dvh-var(--app-header-height))]">
      <div className="min-w-0 min-[480px]:min-h-[calc(100dvh-var(--app-header-height))]">
        <div className="min-[720px]:hidden">
          <PageHeader
            onBack={handleMobileHeaderBack}
            title={mobileHeader.title}
          />
        </div>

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
                <div className="px-6 py-6">
                  <div className="max-w-[520px]">
                    <EmailReadOnlyField
                      email={email}
                      onChangeClick={() => setIsChangeEmailModalOpen(true)}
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
                <div className="px-6 py-6">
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
      <ChangeEmailModal
        currentEmail={email}
        isOpen={isChangeEmailModalOpen}
        onClose={() => setIsChangeEmailModalOpen(false)}
        onEmailChanged={handleEmailChanged}
      />
    </section>
  );
}
