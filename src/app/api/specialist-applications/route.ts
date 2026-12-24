import { NextRequest, NextResponse } from "next/server";
import {
  AdminServiceError,
  createSpecialistApplication,
} from "@/features/admin/lib/admin-service";
import { sendSpecialistApplicationReceivedEmail } from "@/features/auth/lib/auth-email";
import { EMAIL_PATTERN } from "@/features/auth/constants";
import { consumeSpecialistApplicationEmailVerification } from "@/features/specialists/lib/specialist-applications-repository";
import type {
  AdminManagedUserErrorResponse,
  AdminManagedUserResponse,
  AdminManagedUserPayload,
} from "@/features/admin/types";

export const runtime = "nodejs";

const SPECIALIST_APPLICATION_MAX_REQUEST_BYTES = 25 * 1024 * 1024;

function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function readVerificationToken(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readOptionalText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function buildSpecialistApplicationErrorResponse(error: unknown) {
  if (error instanceof AdminServiceError) {
    return NextResponse.json<AdminManagedUserErrorResponse>(
      {
        error: error.message,
        fieldErrors: error.fieldErrors,
      },
      {
        status: error.status,
      },
    );
  }

  console.error("[api/specialist-applications]", error);

  return NextResponse.json<AdminManagedUserErrorResponse>(
    {
      error: "Не удалось отправить заявку.",
    },
    {
      status: 500,
    },
  );
}

export async function POST(request: NextRequest) {
  try {
    const contentLength = Number(request.headers.get("content-length") ?? 0);

    if (
      Number.isFinite(contentLength)
      && contentLength > SPECIALIST_APPLICATION_MAX_REQUEST_BYTES
    ) {
      throw new AdminServiceError("Заявка слишком большая.", 413, {
        education: "Уменьшите размер приложенных документов.",
      });
    }

    const payload = (await request.json()) as AdminManagedUserPayload & {
      email?: string;
      emailVerificationToken?: string;
    };
    const email = normalizeEmail(payload.email);
    const emailVerificationToken = readVerificationToken(payload.emailVerificationToken);

    if (!EMAIL_PATTERN.test(email) || !emailVerificationToken) {
      throw new AdminServiceError("Подтвердите email перед отправкой заявки.", 401, {
        email: "Подтвердите email перед отправкой заявки.",
      });
    }

    const emailIsVerified = await consumeSpecialistApplicationEmailVerification({
      email,
      token: emailVerificationToken,
    });

    if (!emailIsVerified) {
      throw new AdminServiceError("Подтверждение email устарело. Запросите новый код.", 401, {
        email: "Подтверждение email устарело. Запросите новый код.",
      });
    }

    const user = await createSpecialistApplication(payload);

    await sendSpecialistApplicationReceivedEmail({
      firstName: readOptionalText(payload.firstName),
      toEmail: email,
    }).catch((error: unknown) => {
      console.error("[api/specialist-applications/received-email]", error);
    });

    return NextResponse.json<AdminManagedUserResponse>({
      ok: true,
      user,
    });
  } catch (error) {
    return buildSpecialistApplicationErrorResponse(error);
  }
}
