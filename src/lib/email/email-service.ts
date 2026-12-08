import "server-only";

import { sendEmailViaSmtp } from "@/features/auth/lib/smtp-client";
import {
  assertEmailDeliveryConfigured,
  getEmailDeliveryConfig,
  isProductionLikeEmailRuntime,
} from "@/lib/email/email-config";
import { recordEmailEvent } from "@/lib/email/email-events";
import { renderEmailTemplate } from "@/lib/email/email-templates";
import type { SendEmailInput, SendEmailResult } from "@/lib/email/email-service-types";

export class EmailDeliveryError extends Error {
  constructor(message = "Не удалось отправить email.") {
    super(message);
    this.name = "EmailDeliveryError";
  }
}

function escapeTelegramHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

async function sendViaTelegram({
  botToken,
  chatId,
  subject,
  text,
  to,
}: {
  botToken: string;
  chatId: string;
  subject: string;
  text: string;
  to: string;
}) {
  if (!botToken || !chatId) {
    throw new Error("Telegram email fallback is not configured.");
  }

  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      parse_mode: "HTML",
      text: [
        `Письмо для: <code>${escapeTelegramHtml(to)}</code>`,
        `Тема: <b>${escapeTelegramHtml(subject)}</b>`,
        "",
        escapeTelegramHtml(text),
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Telegram API error: ${body}`);
  }
}

function resolveEmailContent(input: SendEmailInput) {
  if (input.template) {
    return renderEmailTemplate(input.template, input.variables);
  }

  if (!input.subject || !input.text) {
    throw new Error("Email subject and text are required when template is not provided.");
  }

  return {
    html: input.html ?? "",
    subject: input.subject,
    text: input.text,
  };
}

async function tryRecordEmailEvent(input: Parameters<typeof recordEmailEvent>[0]) {
  try {
    return await recordEmailEvent(input);
  } catch (error) {
    console.error("[email/events]", error);
    return undefined;
  }
}

const SECRET_ENV_NAMES = [
  "AUTH_SMTP_PASSWORD",
  "POSTBOX_API_KEY",
  "POSTBOX_API_KEY_SECRET",
  "POSTBOX_SMTP_PASSWORD",
  "TELEGRAM_BOT_TOKEN",
];

function sanitizeErrorMessage(message: string) {
  return SECRET_ENV_NAMES.reduce((sanitizedMessage, envName) => {
    const secretValue = process.env[envName];

    if (!secretValue || secretValue.length < 4) {
      return sanitizedMessage;
    }

    return sanitizedMessage.replaceAll(secretValue, "[redacted]");
  }, message)
    .replace(/(POSTBOX_[A-Z_]+)=\S+/g, "$1=[redacted]")
    .replace(/(AUTH_SMTP_[A-Z_]+)=\S+/g, "$1=[redacted]");
}

function readErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  return sanitizeErrorMessage(message);
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  if (process.env.DEMO_MODE === "true") {
    return { provider: "console", status: "skipped" };
  }

  const config = getEmailDeliveryConfig();
  const content = resolveEmailContent(input);
  const template = input.template ?? "custom";
  let provider = config.provider;

  if (config.deliveryMode === "disabled") {
    const eventId = await tryRecordEmailEvent({
      category: input.category,
      idempotencyKey: input.idempotencyKey,
      provider,
      status: "skipped",
      subject: content.subject,
      template,
      toEmail: input.to,
      userId: input.userId,
    });

    return {
      eventId,
      provider,
      status: "skipped",
    };
  }

  try {
    let providerMessageId: string | undefined;

    if (config.deliveryMode === "real") {
      assertEmailDeliveryConfigured(config);
      const smtpResult = await sendEmailViaSmtp({
        from: config.from.address,
        fromName: config.from.name,
        heloHost: config.heloHost,
        host: config.smtp.host,
        html: content.html,
        password: config.smtp.password,
        port: config.smtp.port,
        replyTo: config.replyTo,
        secure: config.smtp.secure,
        subject: content.subject,
        text: content.text,
        to: input.to,
        username: config.smtp.username,
      });

      providerMessageId = smtpResult.messageId;
    } else if (config.deliveryMode === "telegram") {
      try {
        await sendViaTelegram({
          botToken: config.telegram.botToken,
          chatId: config.telegram.chatId,
          subject: content.subject,
          text: content.text,
          to: input.to,
        });
      } catch (error) {
        if (isProductionLikeEmailRuntime()) {
          throw error;
        }

        provider = "console";
        console.error("[email/telegram-fallback]", readErrorMessage(error));
        console.info("[email/console]", {
          category: input.category,
          subject: content.subject,
          template,
          text: content.text,
          to: input.to,
        });
      }
    } else {
      console.info("[email/console]", {
        category: input.category,
        subject: content.subject,
        template,
        text: isProductionLikeEmailRuntime() ? "[omitted]" : content.text,
        to: input.to,
      });
    }

    const eventId = await tryRecordEmailEvent({
      category: input.category,
      idempotencyKey: input.idempotencyKey,
      provider,
      providerMessageId,
      status: "sent",
      subject: content.subject,
      template,
      toEmail: input.to,
      userId: input.userId,
    });

    return {
      debugText: config.deliveryMode === "console" && !isProductionLikeEmailRuntime()
        ? content.text
        : undefined,
      eventId,
      provider,
      providerMessageId,
      status: "sent",
    };
  } catch (error) {
    await tryRecordEmailEvent({
      category: input.category,
      errorMessage: readErrorMessage(error),
      idempotencyKey: input.idempotencyKey,
      provider,
      status: "failed",
      subject: content.subject,
      template,
      toEmail: input.to,
      userId: input.userId,
    });

    console.error("[email/send]", {
      category: input.category,
      error: readErrorMessage(error),
      provider,
      template,
    });

    throw new EmailDeliveryError();
  }
}
