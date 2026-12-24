import type { EmailTemplateId, EmailTemplateVariables } from "@/lib/email/email-templates";

export type EmailCategory =
  | "auth"
  | "moderation"
  | "security"
  | "specialist_application"
  | "system";

export type EmailProvider = "console" | "disabled" | "postbox" | "telegram";

export type EmailStatus = "failed" | "queued" | "sent" | "skipped";

export type SendEmailInput = {
  category: EmailCategory;
  html?: string;
  idempotencyKey?: string;
  subject?: string;
  template?: EmailTemplateId;
  text?: string;
  to: string;
  userId?: string | null;
  variables?: EmailTemplateVariables;
};

export type SendEmailResult = {
  debugText?: string;
  eventId?: string;
  provider: EmailProvider;
  providerMessageId?: string;
  status: EmailStatus;
};
