import "server-only";

import { sendEmailViaSmtp } from "@/features/auth/lib/smtp-client";

function getTelegramConfig() {
  return {
    botToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || "",
    chatId: process.env.TELEGRAM_CHAT_ID?.trim() || "",
  };
}

function isTelegramConfigured() {
  const { botToken, chatId } = getTelegramConfig();
  return Boolean(botToken && chatId);
}

function buildOtpTelegramText({
  action,
  code,
  toEmail,
}: {
  action: string;
  code: string;
  toEmail: string;
}) {
  return `Код: <b><code>${code}</code></b>\n\nEmail: <code>${toEmail}</code>\nДействие: ${action}\n\n⏱ Действителен 15 минут`;
}

async function sendViaTelegram(text: string) {
  const { botToken, chatId } = getTelegramConfig();

  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Telegram API error: ${body}`);
  }
}

type SendPasswordResetEmailInput = {
  expiresAt: string;
  resetUrl: string;
  toEmail: string;
};

type SendPasswordResetEmailResult = {
  debugResetUrl?: string;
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

function escapeTelegramHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function getSmtpConfig() {
  const host = process.env.AUTH_SMTP_HOST?.trim() || "";
  const port = Number.parseInt(process.env.AUTH_SMTP_PORT?.trim() || "", 10);
  const username = process.env.AUTH_SMTP_USERNAME?.trim() || "";
  const password = process.env.AUTH_SMTP_PASSWORD ?? "";
  const from = process.env.AUTH_EMAIL_FROM?.trim() || "";
  const heloHost = process.env.AUTH_SMTP_HELO_HOST?.trim() || "localhost";
  const secure =
    process.env.AUTH_SMTP_SECURE?.trim() === "true" ||
    (!Number.isNaN(port) && port === 465);

  return {
    from,
    heloHost,
    host,
    password,
    port: Number.isNaN(port) ? secure ? 465 : 587 : port,
    secure,
    username,
  };
}

function isSmtpConfigured() {
  const config = getSmtpConfig();
  return Boolean(config.host && config.from);
}

type SendOTPEmailInput = {
  adminContext?: boolean;
  code: string;
  purpose: "sign-in" | "sign-up";
  toEmail: string;
};

type SendOTPEmailResult = {
  debugOtpCode?: string;
};

export async function sendOTPEmail({
  adminContext = false,
  code,
  toEmail,
}: SendOTPEmailInput): Promise<SendOTPEmailResult> {
  const config = getSmtpConfig();
  const action = "вход";
  const shouldAlsoSendToTelegram = adminContext && isTelegramConfigured();
  const emailText = [
    "Здравствуйте!",
    "",
    "Ваш код для входа в приложении внутри:",
    "",
    code,
    "",
    "Код действителен 15 минут и работает только один раз.",
    "Если это были не вы — просто проигнорируйте это письмо.",
  ].join("\n");

  if (isSmtpConfigured()) {
    await sendEmailViaSmtp({
      from: config.from,
      fromName: "внутри",
      heloHost: config.heloHost,
      host: config.host,
      password: config.password,
      port: config.port,
      secure: config.secure,
      subject: `Код подтверждения: ${code}`,
      text: emailText,
      to: toEmail,
      username: config.username || undefined,
    });

    if (shouldAlsoSendToTelegram) {
      await sendViaTelegram(buildOtpTelegramText({ action, code, toEmail }));
    }

    return {};
  }

  if (isTelegramConfigured()) {
    await sendViaTelegram(buildOtpTelegramText({ action, code, toEmail }));
    return {};
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("OTP delivery is not configured.");
  }

  console.info("[auth/otp][preview]", {
    code,
    purpose: "sign-in",
    toEmail,
  });

  return {
    debugOtpCode: code,
  };
}

export async function sendPasswordResetEmail({
  expiresAt,
  resetUrl,
  toEmail,
}: SendPasswordResetEmailInput): Promise<SendPasswordResetEmailResult> {
  const config = getSmtpConfig();
  const text = [
    "Здравствуйте!",
    "",
    "Мы получили запрос на восстановление пароля для аккаунта внутри.",
    "Чтобы задать новый пароль, откройте ссылку:",
    resetUrl,
    "",
    `Ссылка действует до ${new Date(expiresAt).toISOString()} и сработает только один раз.`,
    "Если это были не вы, просто проигнорируйте это письмо.",
  ].join("\n");

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Password reset email transport is not configured.");
    }

    console.info("[auth/password-reset][preview]", {
      resetUrl,
      toEmail,
    });

    return {
      debugResetUrl: resetUrl,
    };
  }

  await sendEmailViaSmtp({
    from: config.from,
    fromName: "vnutri.live",
    heloHost: config.heloHost,
    host: config.host,
    password: config.password,
    port: config.port,
    secure: config.secure,
    subject: "Сброс пароля для внутри",
    text,
    to: toEmail,
    username: config.username || undefined,
  });

  return {};
}

export async function sendSpecialistApplicationRejectionEmail({
  applicationUrl,
  comment,
  firstName,
  toEmail,
}: SendSpecialistApplicationRejectionEmailInput) {
  const config = getSmtpConfig();
  const greeting = firstName.trim()
    ? `Добрый день, ${firstName.trim()}.`
    : "Добрый день.";
  const text = [
    greeting,
    "",
    "Спасибо за заявку на размещение анкеты на «внутри».",
    "",
    `Мы посмотрели информацию и пока не готовы опубликовать анкету. Причина: ${comment}.`,
    "",
    `Если хотите, вы можете обновить данные и отправить заявку ещё раз: ${applicationUrl}.`,
    "",
    "Если что-то осталось непонятным, напишите нам в ответ на это письмо.",
  ].join("\n");

  if (isTelegramConfigured()) {
    await sendViaTelegram([
      `Письмо для: <code>${escapeTelegramHtml(toEmail)}</code>`,
      "",
      escapeTelegramHtml(text),
    ].join("\n"));

    return;
  }

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Specialist application rejection email transport is not configured.");
    }

    console.info("[specialist-application/rejection][preview]", {
      applicationUrl,
      comment,
      firstName,
      toEmail,
    });

    return;
  }

  await sendEmailViaSmtp({
    from: config.from,
    fromName: "внутри",
    heloHost: config.heloHost,
    host: config.host,
    password: config.password,
    port: config.port,
    secure: config.secure,
    subject: "По заявке психолога на внутри",
    text,
    to: toEmail,
    username: config.username || undefined,
  });
}

export async function sendSpecialistApplicationApprovalEmail({
  firstName,
  preferredContactLabel,
  toEmail,
}: SendSpecialistApplicationApprovalEmailInput) {
  const config = getSmtpConfig();
  const greeting = firstName.trim()
    ? `Добрый день, ${firstName.trim()}.`
    : "Добрый день.";
  const text = [
    greeting,
    "",
    "Спасибо за заявку на размещение анкеты на «внутри». Мы проверили анкету и документы — всё в порядке для следующего шага.",
    "",
    `В ближайшее время напишем вам в ${preferredContactLabel}, чтобы договориться о коротком звонке-знакомстве. После звонка обычно даём ответ сразу или в течение 24 часов.`,
    "",
    "Если появятся вопросы, просто ответьте на это письмо.",
  ].join("\n");

  if (isTelegramConfigured()) {
    await sendViaTelegram([
      `Письмо для: <code>${escapeTelegramHtml(toEmail)}</code>`,
      "",
      escapeTelegramHtml(text),
    ].join("\n"));

    return;
  }

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Specialist application approval email transport is not configured.");
    }

    console.info("[specialist-application/approval][preview]", {
      firstName,
      preferredContactLabel,
      toEmail,
    });

    return;
  }

  await sendEmailViaSmtp({
    from: config.from,
    fromName: "внутри",
    heloHost: config.heloHost,
    host: config.host,
    password: config.password,
    port: config.port,
    secure: config.secure,
    subject: "По заявке психолога на внутри",
    text,
    to: toEmail,
    username: config.username || undefined,
  });
}
