import "server-only";

import { getAppEnvironment } from "@/lib/app-env";

export type EmailDeliveryMode = "console" | "disabled" | "real" | "telegram";
export type EmailProvider = "console" | "disabled" | "postbox" | "telegram";

export type EmailAddress = {
  address: string;
  name?: string;
};

export type EmailDeliveryConfig = {
  deliveryMode: EmailDeliveryMode;
  from: EmailAddress;
  heloHost: string;
  provider: EmailProvider;
  replyTo?: string;
  smtp: {
    host: string;
    password: string;
    port: number;
    secure: boolean;
    username: string;
  };
  telegram: {
    botToken: string;
    chatId: string;
  };
};

const DEFAULT_POSTBOX_SMTP_HOST = "postbox.cloud.yandex.net";
const DEFAULT_EMAIL_FROM = "внутри. <no-reply@localhost>";

function readEnv(name: string) {
  return process.env[name]?.trim() || "";
}

function parseBoolean(value: string) {
  return value === "true" || value === "1";
}

export function isProductionLikeEmailRuntime() {
  const appEnvironment = getAppEnvironment();
  return process.env.NODE_ENV === "production" || appEnvironment === "production";
}

export function parseEmailAddress(value: string): EmailAddress {
  const trimmedValue = value.trim();
  const match = trimmedValue.match(/^(.*)<([^<>]+)>$/);

  if (!match) {
    return {
      address: trimmedValue,
    };
  }

  const rawName = match[1].trim().replace(/^"|"$/g, "");
  const address = match[2].trim();

  return {
    address,
    name: rawName || undefined,
  };
}

function readDeliveryMode(): EmailDeliveryMode {
  const rawMode = readEnv("EMAIL_DELIVERY_MODE").toLowerCase();
  const rawProvider = readEnv("EMAIL_PROVIDER").toLowerCase();

  if (
    rawMode === "console"
    || rawMode === "disabled"
    || rawMode === "real"
    || rawMode === "telegram"
  ) {
    return rawMode;
  }

  if (rawProvider === "postbox" || rawProvider === "real") {
    return "real";
  }

  if (rawProvider === "console" || rawProvider === "disabled" || rawProvider === "telegram") {
    return rawProvider;
  }

  if (isProductionLikeEmailRuntime()) {
    return "real";
  }

  return readEnv("TELEGRAM_BOT_TOKEN") && readEnv("TELEGRAM_CHAT_ID")
    ? "telegram"
    : "console";
}

function readSmtpConfig(deliveryMode: EmailDeliveryMode) {
  const postboxHost = readEnv("POSTBOX_SMTP_HOST") || DEFAULT_POSTBOX_SMTP_HOST;
  const postboxPort = Number.parseInt(readEnv("POSTBOX_SMTP_PORT"), 10);
  const legacyPort = Number.parseInt(readEnv("AUTH_SMTP_PORT"), 10);
  const provider = readEnv("EMAIL_PROVIDER").toLowerCase();
  const usePostbox = deliveryMode === "real" && provider !== "smtp";
  const host = usePostbox
    ? postboxHost
    : readEnv("AUTH_SMTP_HOST") || postboxHost;
  const port = usePostbox
    ? Number.isNaN(postboxPort) ? 587 : postboxPort
    : Number.isNaN(legacyPort) ? 587 : legacyPort;
  const secure = usePostbox
    ? port === 465
    : parseBoolean(readEnv("AUTH_SMTP_SECURE")) || port === 465;

  return {
    host,
    password: usePostbox
      ? readEnv("POSTBOX_SMTP_PASSWORD") || readEnv("POSTBOX_API_KEY_SECRET")
      : readEnv("AUTH_SMTP_PASSWORD"),
    port,
    secure,
    username: usePostbox
      ? readEnv("POSTBOX_SMTP_USERNAME") || readEnv("POSTBOX_API_KEY_ID") || readEnv("POSTBOX_API_KEY")
      : readEnv("AUTH_SMTP_USERNAME"),
  };
}

export function getEmailDeliveryConfig(): EmailDeliveryConfig {
  const deliveryMode = readDeliveryMode();
  const provider: EmailProvider = deliveryMode === "real"
    ? "postbox"
    : deliveryMode;

  return {
    deliveryMode,
    from: parseEmailAddress(readEnv("EMAIL_FROM") || readEnv("AUTH_EMAIL_FROM") || DEFAULT_EMAIL_FROM),
    heloHost: readEnv("AUTH_SMTP_HELO_HOST") || "localhost",
    provider,
    replyTo: readEnv("EMAIL_REPLY_TO") || undefined,
    smtp: readSmtpConfig(deliveryMode),
    telegram: {
      botToken: readEnv("TELEGRAM_BOT_TOKEN"),
      chatId: readEnv("TELEGRAM_CHAT_ID"),
    },
  };
}

export function assertEmailDeliveryConfigured(config: EmailDeliveryConfig) {
  if (config.deliveryMode !== "real") {
    return;
  }

  const configuredFrom = readEnv("EMAIL_FROM") || readEnv("AUTH_EMAIL_FROM");
  const missingFields = [
    config.from.address && (!isProductionLikeEmailRuntime() || configuredFrom) ? "" : "EMAIL_FROM",
    config.smtp.host ? "" : "POSTBOX_SMTP_HOST",
    config.smtp.username ? "" : "POSTBOX_SMTP_USERNAME or POSTBOX_API_KEY_ID",
    config.smtp.password ? "" : "POSTBOX_SMTP_PASSWORD or POSTBOX_API_KEY_SECRET",
  ].filter(Boolean);

  if (missingFields.length > 0) {
    throw new Error(`Email delivery is not configured: ${missingFields.join(", ")}`);
  }
}
