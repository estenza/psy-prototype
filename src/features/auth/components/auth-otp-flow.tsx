"use client";

import { InputOTP, REGEXP_ONLY_DIGITS } from "@heroui/react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { AuthField } from "@/features/auth/components/auth-field";
import { YandexIdButton } from "@/features/auth/components/yandex-id-button";
import { buildPostAuthRedirectPath } from "@/features/auth/lib/profile";
import {
  SpecialistEmailInUserFlowError,
  publishStoredTopicDraftAfterAuth,
} from "@/features/topic-creation/lib/publish-stored-topic-draft";
import {
  clearStoredTopicDraftGuestEmail,
  requestTopicDraftRestore,
} from "@/features/topic-creation/lib/draft-storage";
import type {
  AuthErrorResponse,
  AuthMessageResponse,
  AuthSuccessResponse,
  AuthUser,
} from "@/features/auth/types";

type AuthOtpFlowProps = {
  initialEmail?: string;
  methodTitle?: string;
  nextHref: string;
  onAuthenticated?: (user: AuthUser) => Promise<void> | void;
  onSessionChanged?: () => Promise<unknown> | unknown;
  titleAs?: "h1" | "h2";
};

type FlowStep = "method" | "email" | "otp" | "specialist-choice";
type OtpPurpose = "sign-in";

const RESEND_COOLDOWN_SECONDS = 60;

export function AuthOtpFlow({
  initialEmail = "",
  methodTitle = "Войти",
  nextHref,
  onAuthenticated,
  onSessionChanged,
  titleAs = "h2",
}: AuthOtpFlowProps) {
  const [step, setStep] = useState<FlowStep>(initialEmail.trim() ? "email" : "method");
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState("");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [specialistFlowUser, setSpecialistFlowUser] = useState<AuthUser | null>(null);
  const [specialistFlowAction, setSpecialistFlowAction] = useState<
    "email" | "specialist" | null
  >(null);
  const [specialistFlowError, setSpecialistFlowError] = useState("");
  const [debugOtpCode, setDebugOtpCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const cooldownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const TitleTag = titleAs;
  const isPublishingFlow = initialEmail.trim().length > 0;

  useEffect(() => {
    if (step === "email") {
      window.setTimeout(() => emailInputRef.current?.focus(), 50);
    }
  }, [step]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) {
        clearInterval(cooldownTimerRef.current);
      }
    };
  }, []);

  function startResendCooldown() {
    if (cooldownTimerRef.current) {
      clearInterval(cooldownTimerRef.current);
    }

    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    cooldownTimerRef.current = setInterval(() => {
      setResendCooldown((previousValue) => {
        if (previousValue <= 1) {
          if (cooldownTimerRef.current) {
            clearInterval(cooldownTimerRef.current);
          }
          return 0;
        }

        return previousValue - 1;
      });
    }, 1000);
  }

  async function sendOtp(targetEmail: string, targetPurpose: OtpPurpose) {
    const response = await fetch("/api/auth/send-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: targetEmail, purpose: targetPurpose }),
    });

    const payload = (await response.json()) as AuthErrorResponse & AuthMessageResponse;

    if (!response.ok) {
      return {
        ok: false,
        error: payload.fieldErrors?.email || payload.error,
        status: response.status,
      };
    }

    return {
      ok: true,
      error: null,
      status: response.status,
      debugOtpCode: payload.debugOtpCode ?? "",
    };
  }

  async function handleEmailSubmit(event: FormEvent) {
    event.preventDefault();
    setEmailError("");
    setIsSubmitting(true);

    try {
      const result = await sendOtp(email, "sign-in");

      if (!result.ok) {
        setEmailError(result.error ?? "Не удалось отправить код.");
        return;
      }

      setDebugOtpCode(result.debugOtpCode ?? "");
      setOtp("");
      setOtpError("");
      setStep("otp");
      startResendCooldown();
    } catch {
      setEmailError("Не удалось отправить код. Попробуйте ещё раз.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleOtpComplete(value: string) {
    if (value.length !== 6 || isSubmitting) {
      return;
    }

    setOtpError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: value, purpose: "sign-in" }),
      });

      const payload = (await response.json()) as AuthSuccessResponse & AuthErrorResponse;

      if (!response.ok) {
        setOtpError(payload.error ?? "Неверный код.");
        setOtp("");
        return;
      }

      if (isPublishingFlow) {
        try {
          await publishStoredTopicDraftAfterAuth();
          window.location.replace("/");
          return;
        } catch (error) {
          if (error instanceof SpecialistEmailInUserFlowError) {
            await onSessionChanged?.();
            setSpecialistFlowUser(payload.user);
            setSpecialistFlowError("");
            setOtp("");
            setStep("specialist-choice");
            return;
          }

          throw error;
        }
        return;
      }

      if (onAuthenticated) {
        await onAuthenticated(payload.user);
        return;
      }

      const redirectPath = buildPostAuthRedirectPath(payload.user, nextHref);
      window.location.replace(redirectPath);
    } catch {
      setOtpError("Не удалось проверить код. Попробуйте ещё раз.");
      setOtp("");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleWriteAsSpecialist() {
    if (!specialistFlowUser || isSubmitting) {
      return;
    }

    setSpecialistFlowError("");
    setSpecialistFlowAction("specialist");
    setIsSubmitting(true);

    try {
      requestTopicDraftRestore();

      if (onAuthenticated) {
        await onAuthenticated(specialistFlowUser);
        return;
      }

      const redirectPath = buildPostAuthRedirectPath(specialistFlowUser, nextHref);
      window.location.replace(redirectPath);
    } catch {
      setSpecialistFlowError("Не удалось открыть редактор. Попробуйте ещё раз.");
    } finally {
      setSpecialistFlowAction(null);
      setIsSubmitting(false);
    }
  }

  async function handleUseDifferentEmail() {
    if (isSubmitting) {
      return;
    }

    setSpecialistFlowError("");
    setSpecialistFlowAction("email");
    setIsSubmitting(true);

    try {
      clearStoredTopicDraftGuestEmail();
      requestTopicDraftRestore();

      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Не удалось выйти из профиля специалиста.");
      }

      await onSessionChanged?.();
      setEmail("");
      setEmailError("");
      setOtp("");
      setOtpError("");
      setSpecialistFlowUser(null);
      setStep("email");
    } catch {
      setSpecialistFlowError("Не удалось сменить email. Попробуйте ещё раз.");
    } finally {
      setSpecialistFlowAction(null);
      setIsSubmitting(false);
    }
  }

  async function handleResend() {
    if (resendCooldown > 0 || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setOtpError("");

    try {
      const result = await sendOtp(email, "sign-in");

      if (!result.ok) {
        setOtpError(result.error ?? "Не удалось отправить код.");
        return;
      }

      setDebugOtpCode(result.debugOtpCode ?? "");
      setOtp("");
      startResendCooldown();
    } catch {
      setOtpError("Не удалось отправить код.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {step === "method" && (
        <div>
          <div className="pr-10">
            <TitleTag className="type-h1 font-bold text-[var(--label-primary)]">
              {methodTitle}
            </TitleTag>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              onClick={() => {
                setStep("email");
              }}
            >
              Войти по почте
            </Button>
            <YandexIdButton
              isPublishingFlow={isPublishingFlow}
              nextHref={nextHref}
            />
          </div>
        </div>
      )}

      {step === "email" && (
        <div>
          {!isPublishingFlow ? (
            <button
              type="button"
              className="mb-4 flex items-center gap-1.5 text-[14px] text-[var(--label-secondary)] hover:text-[var(--label-primary)]"
              onClick={() => setStep("method")}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Назад
            </button>
          ) : null}

          <TitleTag className="type-h1 font-bold text-[var(--label-primary)]">
            {isPublishingFlow
              ? "Посту нужен автор"
              : "Войти по почте"}
          </TitleTag>
          <p className="type-caption mt-1 text-[var(--label-tertiary)]">
            {isPublishingFlow
              ? "Войдите по почте, чтобы опубликовать ваш первый пост. Можно использовать псевдоним и изменить его позже."
              : "Отправим код подтверждения на ваш email"}
          </p>

          <form className="mt-5 flex flex-col gap-4" onSubmit={handleEmailSubmit}>
            <AuthField
              name="email"
              type="email"
              label="Email"
              value={email}
              onChange={(value) => {
                setEmail(value);
                setEmailError("");
              }}
              placeholder="Введите email"
              error={emailError}
              autoComplete="email"
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="mt-1 w-full"
              disabled={isSubmitting}
              isLoading={isSubmitting}
            >
              Получить код
            </Button>
          </form>
        </div>
      )}

      {step === "otp" && (
        <div>
          <button
            type="button"
            className="mb-4 flex items-center gap-1.5 text-[14px] text-[var(--label-secondary)] hover:text-[var(--label-primary)]"
            onClick={() => {
              setStep("email");
              setOtp("");
              setOtpError("");
            }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M10 3L5 8L10 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Назад
          </button>

          <TitleTag className="type-h1 font-bold text-[var(--label-primary)]">
            Введите код
          </TitleTag>
          <p className="type-caption mt-1 text-[var(--label-tertiary)]">
            Отправили на <span className="font-medium text-[var(--label-secondary)]">{email}</span>
          </p>

          <div className="mt-5 flex flex-col gap-4">
            <InputOTP
              maxLength={6}
              pattern={REGEXP_ONLY_DIGITS}
              value={otp}
              isInvalid={Boolean(otpError)}
              isDisabled={isSubmitting}
              onChange={(value) => {
                setOtp(value);
                setOtpError("");
              }}
              onComplete={handleOtpComplete}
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

            {otpError ? (
              <p className="type-caption text-[var(--danger)]">{otpError}</p>
            ) : null}
            {debugOtpCode ? (
              <p className="type-caption rounded-2xl bg-[var(--fill-quaternary)] px-4 py-3 text-[var(--label-secondary)]">
                Локальный код: <span className="font-semibold text-[var(--label-primary)]">{debugOtpCode}</span>
              </p>
            ) : null}
            {isSubmitting ? (
              <p className="type-caption text-[var(--label-tertiary)]">Проверяем код...</p>
            ) : null}
          </div>

          <div className="mt-5 flex items-center gap-1.5">
            <span className="type-caption text-[var(--label-secondary)]">Не получили код?</span>
            {resendCooldown > 0 ? (
              <span className="type-caption text-[var(--label-tertiary)]">
                Повторить через {resendCooldown} с
              </span>
            ) : (
              <button
                type="button"
                className="app-link-underline-always type-caption font-semibold text-[var(--label-primary)] disabled:opacity-50"
                onClick={handleResend}
                disabled={isSubmitting}
              >
                Отправить снова
              </button>
            )}
          </div>
        </div>
      )}

      {step === "specialist-choice" && (
        <div>
          <div className="pr-10">
            <TitleTag className="type-h1 font-bold text-[var(--label-primary)]">
              Это профиль специалиста
            </TitleTag>
          </div>
          <p className="type-body mt-3 text-[var(--label-secondary)]">
            Этот email привязан к профилю специалиста. Через эту форму публикуются пользовательские темы. Вы можете написать материал от имени специалиста или использовать другой email.
          </p>

          {specialistFlowError ? (
            <p className="type-caption mt-4 text-[var(--danger)]">
              {specialistFlowError}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col gap-3">
            <Button
              type="button"
              variant="primary"
              size="md"
              className="w-full"
              disabled={isSubmitting}
              isLoading={specialistFlowAction === "specialist"}
              onClick={() => {
                void handleWriteAsSpecialist();
              }}
            >
              Написать как специалист
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="w-full"
              disabled={isSubmitting}
              isLoading={specialistFlowAction === "email"}
              onClick={() => {
                void handleUseDifferentEmail();
              }}
            >
              Использовать другой email
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
