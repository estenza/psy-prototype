import { NextRequest, NextResponse } from "next/server";
import { buildAuthErrorResponse } from "@/features/auth/lib/auth-http";
import { sendEmailChangedEmail } from "@/features/auth/lib/auth-email";
import { AuthServiceError } from "@/features/auth/lib/auth-service";
import {
  findActiveOtpCode,
  findUserByEmail,
  incrementOtpAttempts,
  markOtpCodeAsUsed,
  updateUserEmail,
} from "@/features/auth/lib/auth-repository";
import { EMAIL_PATTERN } from "@/features/auth/constants";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { hashOtpCode, OTP_MAX_ATTEMPTS } from "@/features/auth/lib/otp";
import type { AuthSuccessResponse } from "@/features/auth/types";

export const runtime = "nodejs";

function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizeCode(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function isUniqueEmailConstraintError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  const message = error.message.toLowerCase();

  return message.includes("unique") || message.includes("constraint");
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      throw new AuthServiceError({ message: "Нужно войти в аккаунт.", status: 401 });
    }

    const body = (await request.json()) as {
      code?: unknown;
      email?: unknown;
    };
    const email = normalizeEmail(body.email);
    const code = normalizeCode(body.code);

    if (!EMAIL_PATTERN.test(email) || code.length !== 6) {
      throw new AuthServiceError({ message: "Некорректный запрос.", status: 400 });
    }

    if (email === currentUser.email.trim().toLowerCase()) {
      throw new AuthServiceError({
        message: "Новый email совпадает с текущим.",
        status: 400,
      });
    }

    const otpRecord = await findActiveOtpCode(email, "email-change");

    if (!otpRecord) {
      throw new AuthServiceError({
        message: "Код недействителен или устарел. Запросите новый.",
        status: 401,
      });
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      throw new AuthServiceError({
        message: "Превышен лимит попыток. Запросите новый код.",
        status: 429,
      });
    }

    if (hashOtpCode(code) !== otpRecord.code_hash) {
      await incrementOtpAttempts(otpRecord.id);
      const attemptsLeft = OTP_MAX_ATTEMPTS - otpRecord.attempts - 1;

      throw new AuthServiceError({
        message: attemptsLeft > 0
          ? `Неверный код. Осталось попыток: ${attemptsLeft}.`
          : "Неверный код. Запросите новый.",
        status: 401,
      });
    }

    const existingUser = await findUserByEmail(email);

    if (existingUser && existingUser.id !== currentUser.id) {
      throw new AuthServiceError({
        message: "Этот email уже занят.",
        status: 409,
      });
    }

    let updatedUser;

    try {
      updatedUser = await updateUserEmail({
        email,
        userId: currentUser.id,
      });
    } catch (error) {
      if (isUniqueEmailConstraintError(error)) {
        throw new AuthServiceError({
          message: "Этот email уже занят.",
          status: 409,
        });
      }

      throw error;
    }

    if (!updatedUser) {
      throw new AuthServiceError({
        message: "Не удалось изменить email. Попробуйте ещё раз.",
        status: 500,
      });
    }

    await markOtpCodeAsUsed(otpRecord.id);
    await sendEmailChangedEmail({
      toEmail: currentUser.email,
      userId: currentUser.id,
    }).catch((error: unknown) => {
      console.error("[api/auth/email-change/notify]", error);
    });

    return NextResponse.json<AuthSuccessResponse>({
      ok: true,
      user: updatedUser,
    });
  } catch (error) {
    return buildAuthErrorResponse(error);
  }
}
