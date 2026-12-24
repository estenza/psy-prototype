import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildAuthErrorResponse } from "@/features/auth/lib/auth-http";
import { sendOTPEmail } from "@/features/auth/lib/auth-email";
import { AuthServiceError } from "@/features/auth/lib/auth-service";
import { EmailDeliveryError } from "@/lib/email/email-service";
import {
  createOtpCode,
  deleteExpiredOtpCodes,
  findUserByEmail,
} from "@/features/auth/lib/auth-repository";
import { EMAIL_PATTERN } from "@/features/auth/constants";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import {
  buildOtpExpiresAt,
  generateOtpCode,
  hashOtpCode,
} from "@/features/auth/lib/otp";
import { consumeOtpSendRateLimit } from "@/features/auth/lib/otp-rate-limit";
import type { AuthMessageResponse } from "@/features/auth/types";

export const runtime = "nodejs";

function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      throw new AuthServiceError({ message: "Нужно войти в аккаунт.", status: 401 });
    }

    const body = (await request.json()) as {
      email?: unknown;
    };
    const email = normalizeEmail(body.email);

    if (!EMAIL_PATTERN.test(email)) {
      throw new AuthServiceError({
        message: "Укажите корректный email.",
        status: 400,
        fieldErrors: { email: "Укажите корректный email." },
      });
    }

    if (email === currentUser.email.trim().toLowerCase()) {
      throw new AuthServiceError({
        message: "Новый email совпадает с текущим.",
        status: 400,
        fieldErrors: { email: "Новый email совпадает с текущим." },
      });
    }

    const existingUser = await findUserByEmail(email);

    if (existingUser && existingUser.id !== currentUser.id) {
      throw new AuthServiceError({
        message: "Этот email уже занят.",
        status: 409,
        fieldErrors: { email: "Этот email уже занят." },
      });
    }

    await deleteExpiredOtpCodes();

    const rateLimit = await consumeOtpSendRateLimit({
      email,
      request,
    });

    if (!rateLimit.allowed) {
      throw new AuthServiceError({
        message: "Слишком много попыток. Попробуйте позже.",
        status: 429,
      });
    }

    const code = generateOtpCode();

    await createOtpCode({
      id: randomUUID(),
      email,
      codeHash: hashOtpCode(code),
      expiresAt: buildOtpExpiresAt(),
      purpose: "email-change",
    });

    let debugOtpCode: string | undefined;

    try {
      const emailResult = await sendOTPEmail({
        code,
        purpose: "email-change",
        toEmail: email,
      });
      debugOtpCode = emailResult.debugOtpCode;
    } catch (error) {
      if (error instanceof EmailDeliveryError) {
        throw new AuthServiceError({
          message: "Не удалось отправить код. Попробуйте ещё раз.",
          status: 503,
          fieldErrors: { email: "Не удалось отправить код. Попробуйте ещё раз." },
        });
      }

      throw error;
    }

    return NextResponse.json<AuthMessageResponse>({
      ok: true,
      message: "Код отправлен.",
      debugOtpCode,
    });
  } catch (error) {
    return buildAuthErrorResponse(error);
  }
}
