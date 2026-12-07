import "server-only";

import { isProductionLikeEmailRuntime } from "@/lib/email/email-config";
import { sendEmail } from "@/lib/email/email-service";
import type { EmailCategory } from "@/lib/email/email-service-types";
import type { EmailTemplateId } from "@/lib/email/email-templates";
import type { OtpPurpose } from "@/features/auth/lib/otp";

type SendPasswordResetEmailInput = {
  expiresAt: string;
  resetUrl: string;
  toEmail: string;
  userId?: string | null;
};

type SendPasswordResetEmailResult = {
  debugResetUrl?: string;
};

type SendSpecialistApplicationReceivedEmailInput = {
  firstName: string;
  toEmail: string;
};

type SendSpecialistApplicationRejectionEmailInput = {
  applicationUrl: string;
  comment: string;
  firstName: string;
  toEmail: string;
};

type SendSpecialistApplicationApprovalEmailInput = {
  firstName: string;
  preferredContactLabel: string;
  toEmail: string;
};

type SendEmailChangedEmailInput = {
  toEmail: string;
  userId?: string | null;
};

type SendOTPEmailInput = {
  adminContext?: boolean;
  code: string;
  purpose: OtpPurpose;
  toEmail: string;
  userId?: string | null;
};

type SendOTPEmailResult = {
  debugOtpCode?: string;
};

function getOtpTemplate(purpose: OtpPurpose): EmailTemplateId {
  if (purpose === "sign-up") {
    return "specialist_application_email_code";
  }

  if (purpose === "email-change") {
    return "email_change_otp";
  }

  return "auth_otp";
}

function getOtpCategory(purpose: OtpPurpose): EmailCategory {
  if (purpose === "sign-up") {
    return "specialist_application";
  }

  if (purpose === "email-change") {
    return "security";
  }

  return "auth";
}

function shouldExposeDebugValue(provider: string) {
  return provider === "console"
    && (!isProductionLikeEmailRuntime() || process.env.DEMO_MODE === "true");
}

export async function sendOTPEmail({
  code,
  purpose,
  toEmail,
  userId,
}: SendOTPEmailInput): Promise<SendOTPEmailResult> {
  const result = await sendEmail({
    category: getOtpCategory(purpose),
    template: getOtpTemplate(purpose),
    to: toEmail,
    userId,
    variables: { code },
  });

  return {
    debugOtpCode: shouldExposeDebugValue(result.provider) ? code : undefined,
  };
}

export async function sendPasswordResetEmail({
  expiresAt,
  resetUrl,
  toEmail,
  userId,
}: SendPasswordResetEmailInput): Promise<SendPasswordResetEmailResult> {
  const result = await sendEmail({
    category: "auth",
    template: "password_reset",
    to: toEmail,
    userId,
    variables: {
      expiresAt: new Date(expiresAt).toISOString(),
      resetUrl,
    },
  });

  return {
    debugResetUrl: shouldExposeDebugValue(result.provider) ? resetUrl : undefined,
  };
}

export async function sendSpecialistApplicationReceivedEmail({
  firstName,
  toEmail,
}: SendSpecialistApplicationReceivedEmailInput) {
  await sendEmail({
    category: "specialist_application",
    template: "specialist_application_received",
    to: toEmail,
    variables: {
      name: firstName,
    },
  });
}

export async function sendSpecialistApplicationRejectionEmail({
  applicationUrl,
  comment,
  firstName,
  toEmail,
}: SendSpecialistApplicationRejectionEmailInput) {
  await sendEmail({
    category: "specialist_application",
    template: "specialist_application_rejected",
    to: toEmail,
    variables: {
      applicationUrl,
      name: firstName,
      reason: comment,
    },
  });
}

export async function sendSpecialistApplicationApprovalEmail({
  firstName,
  preferredContactLabel,
  toEmail,
}: SendSpecialistApplicationApprovalEmailInput) {
  await sendEmail({
    category: "specialist_application",
    template: "specialist_application_review_passed",
    to: toEmail,
    variables: {
      contactMethod: preferredContactLabel,
      name: firstName,
    },
  });
}

export async function sendEmailChangedEmail({
  toEmail,
  userId,
}: SendEmailChangedEmailInput) {
  await sendEmail({
    category: "security",
    template: "email_changed",
    to: toEmail,
    userId,
  });
}
