"use client";

import { Modal } from "@heroui/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CrossSmallIcon } from "@/components/ui/icons";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import {
  COOKIE_CONSENT_COOKIE_NAME,
  COOKIE_CONSENT_MAX_AGE,
  COOKIE_CONSENT_STORAGE_KEY,
  type CookieConsentValue,
} from "@/components/privacy/cookie-consent-constants";

function readSavedConsent(): CookieConsentValue | null {
  if (typeof window === "undefined") {
    return null;
  }

  const savedStorageValue = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);

  if (savedStorageValue === "accepted" || savedStorageValue === "necessary") {
    return savedStorageValue;
  }

  const cookieValue = document.cookie
    .split("; ")
    .find((item) => item.startsWith(`${COOKIE_CONSENT_COOKIE_NAME}=`))
    ?.split("=")[1];

  return cookieValue === "accepted" || cookieValue === "necessary"
    ? cookieValue
    : null;
}

function saveConsent(value: CookieConsentValue) {
  window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, value);
  document.cookie = [
    `${COOKIE_CONSENT_COOKIE_NAME}=${value}`,
    "path=/",
    `max-age=${COOKIE_CONSENT_MAX_AGE}`,
    "SameSite=Lax",
  ].join(";");
}

function CookieSettingsModal({
  analyticsEnabled,
  onAnalyticsEnabledChange,
  onClose,
  onSave,
}: {
  analyticsEnabled: boolean;
  onAnalyticsEnabledChange: (value: boolean) => void;
  onClose: () => void;
  onSave: (value: CookieConsentValue) => void;
}) {
  return (
    <Modal.Backdrop
      isOpen
      variant="opaque"
      isDismissable
      className="pointer-events-auto fixed inset-0 z-[420]"
      onClick={(event) => {
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (target?.closest('[data-slot="modal-dialog"]')) return;
        onClose();
      }}
    >
      <Modal.Container scroll="outside" className="!p-4">
        <Modal.Dialog
          aria-labelledby="cookie-settings-title"
          className="modal-surface w-full max-w-[520px] p-5"
        >
          <Modal.Body className="grid gap-5 p-0">
            <header className="relative pr-12">
              <h3
                id="cookie-settings-title"
                className="type-h3 font-bold text-[var(--label-primary)]"
              >
                Настройки cookies
              </h3>
              <p className="mt-2 type-body text-[var(--label-primary)]">
                Мы используем cookies для работы сайта. С вашего согласия также
                используем аналитику, чтобы понимать, как люди пользуются
                «внутри.» и улучшать продукт.
              </p>
              <button
                type="button"
                aria-label="Закрыть настройки cookies"
                className="absolute right-0 top-0 grid size-9 place-items-center rounded-full text-[var(--label-primary)] transition-colors hover:bg-[var(--fill-quaternary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] active:bg-[var(--fill-tertiary)]"
                onClick={onClose}
              >
                <CrossSmallIcon />
              </button>
            </header>

            <div className="grid gap-3">
              <section className="rounded-[20px] bg-[var(--fill-quaternary)] px-4 py-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h4 className="type-body-medium text-[var(--label-primary)]">
                      Необходимые cookies
                    </h4>
                    <p className="mt-1 type-caption text-[var(--label-secondary)]">
                      Нужны для входа, безопасности и сохранения настроек. Их
                      нельзя отключить через интерфейс сайта.
                    </p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--background-primary)] px-3 py-1 type-caption-medium text-[var(--label-secondary)]">
                    Всегда включены
                  </span>
                </div>
              </section>

              <section className="rounded-[20px] bg-[var(--fill-quaternary)] px-4 py-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h4 className="type-body-medium text-[var(--label-primary)]">
                      Аналитические cookies
                    </h4>
                    <p className="mt-1 type-caption text-[var(--label-secondary)]">
                      Помогают понять, какие разделы полезны, где возникают
                      ошибки и как улучшать интерфейс.
                    </p>
                  </div>
                  <ToggleSwitch
                    aria-label="Аналитические cookies"
                    checked={analyticsEnabled}
                    onClick={() => onAnalyticsEnabledChange(!analyticsEnabled)}
                  />
                </div>
              </section>
            </div>

            <div className="grid gap-2 min-[480px]:grid-cols-3">
              <Button
                type="button"
                variant="primary"
                className="!w-full !justify-center"
                onClick={() => onSave(analyticsEnabled ? "accepted" : "necessary")}
              >
                Сохранить
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="!w-full !justify-center"
                onClick={() => onSave("accepted")}
              >
                Принять все
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="!w-full !justify-center"
                onClick={() => onSave("necessary")}
              >
                Только необходимые
              </Button>
            </div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

export function CookieConsentBanner({
  initialConsent = null,
}: {
  initialConsent?: CookieConsentValue | null;
}) {
  const [consent, setConsent] = useState<CookieConsentValue | null>(
    () => initialConsent ?? readSavedConsent(),
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAnalyticsEnabled, setIsAnalyticsEnabled] = useState(false);

  if (consent) {
    return null;
  }

  function handleConsent(nextConsent: CookieConsentValue) {
    saveConsent(nextConsent);
    setConsent(nextConsent);
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[380] px-3 pb-[calc(12px+env(safe-area-inset-bottom))] min-[480px]:left-auto min-[480px]:right-0 min-[480px]:w-[min(440px,calc(100vw-32px))] min-[480px]:px-6 min-[480px]:pb-6">
      <section
        aria-label="Уведомление о cookies"
        className="pointer-events-auto relative mx-auto grid w-full gap-6 rounded-[24px] bg-[var(--accent-primary)] p-6 text-white"
      >
        <div className="grid gap-3 pr-10">
          <h2 className="type-body-medium text-white">
            Cookies помогают сайту работать лучше
          </h2>
          <p className="type-body text-white/90">
            Мы используем необходимые cookies для входа, безопасности и настроек
            интерфейса. Опциональные cookies будем включать только после вашего
            согласия.
          </p>
          <button
            type="button"
            className="app-link-underline-always app-link-underline-current w-fit text-[16px] leading-6 text-white"
            onClick={() => setIsSettingsOpen(true)}
          >
            Настройки cookies
          </button>
        </div>

        <div className="grid gap-3">
          <button
            type="button"
            className="h-12 rounded-[14px] bg-white px-5 text-center type-body-medium text-black transition-colors hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:bg-white/85"
            onClick={() => handleConsent("accepted")}
          >
            Разрешить все cookies
          </button>
          <button
            type="button"
            className="h-12 rounded-[14px] bg-white px-5 text-center type-body-medium text-black transition-colors hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:bg-white/85"
            onClick={() => handleConsent("necessary")}
          >
            Только необходимые
          </button>
        </div>

        <button
          type="button"
          aria-label="Закрыть уведомление о cookies"
          className="absolute right-4 top-4 grid size-9 place-items-center rounded-full text-white transition-colors hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:bg-white/20"
          onClick={() => handleConsent("necessary")}
        >
          <CrossSmallIcon />
        </button>
      </section>
      {isSettingsOpen ? (
        <CookieSettingsModal
          analyticsEnabled={isAnalyticsEnabled}
          onAnalyticsEnabledChange={setIsAnalyticsEnabled}
          onClose={() => setIsSettingsOpen(false)}
          onSave={handleConsent}
        />
      ) : null}
    </div>
  );
}
