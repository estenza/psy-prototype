import "server-only";

import { randomUUID } from "node:crypto";
import { execAuthPostgres, isPostgresAuthEnabled } from "@/lib/auth-postgres";
import { getDatabase } from "@/lib/db";
import type { EmailCategory, EmailProvider, EmailStatus } from "@/lib/email/email-service-types";

export type CreateEmailEventInput = {
  category: EmailCategory;
  errorMessage?: string | null;
  idempotencyKey?: string | null;
  provider: EmailProvider;
  providerMessageId?: string | null;
  status: EmailStatus;
  subject: string;
  template: string;
  toEmail: string;
  userId?: string | null;
};

function sanitizeErrorMessage(errorMessage?: string | null) {
  if (!errorMessage) {
    return null;
  }

  return errorMessage
    .replace(/(POSTBOX_[A-Z_]+)=\S+/g, "$1=[redacted]")
    .replace(/(POSTBOX_API_KEY_SECRET)=\S+/g, "$1=[redacted]")
    .replace(/(AUTH_SMTP_[A-Z_]+)=\S+/g, "$1=[redacted]")
    .slice(0, 1000);
}

export async function recordEmailEvent(input: CreateEmailEventInput) {
  const id = randomUUID();
  const now = new Date().toISOString();
  const sentAt = input.status === "sent" ? now : null;
  const failedAt = input.status === "failed" ? now : null;
  const errorMessage = sanitizeErrorMessage(input.errorMessage);

  if (isPostgresAuthEnabled()) {
    await execAuthPostgres(
      `
        INSERT INTO email_events (
          id,
          user_id,
          to_email,
          template,
          category,
          subject,
          status,
          provider,
          provider_message_id,
          error_message,
          idempotency_key,
          created_at,
          sent_at,
          failed_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
        )
      `,
      [
        id,
        input.userId ?? null,
        input.toEmail,
        input.template,
        input.category,
        input.subject,
        input.status,
        input.provider,
        input.providerMessageId ?? null,
        errorMessage,
        input.idempotencyKey ?? null,
        now,
        sentAt,
        failedAt,
      ],
    );

    return id;
  }

  getDatabase()
    .prepare(`
      INSERT INTO email_events (
        id,
        user_id,
        to_email,
        template,
        category,
        subject,
        status,
        provider,
        provider_message_id,
        error_message,
        idempotency_key,
        created_at,
        sent_at,
        failed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      id,
      input.userId ?? null,
      input.toEmail,
      input.template,
      input.category,
      input.subject,
      input.status,
      input.provider,
      input.providerMessageId ?? null,
      errorMessage,
      input.idempotencyKey ?? null,
      now,
      sentAt,
      failedAt,
    );

  return id;
}
