import "server-only";

import { OTP_TTL_SECONDS } from "@/features/auth/lib/otp";

export type EmailTemplateId =
  | "auth_otp"
  | "email_change_otp"
  | "email_changed"
  | "password_reset"
  | "specialist_application_email_code"
  | "specialist_application_received"
  | "specialist_application_rejected"
  | "specialist_application_review_passed";

export type EmailTemplateVariables = Record<string, string | number | null | undefined>;

export type RenderedEmailTemplate = {
  html: string;
  subject: string;
  text: string;
};

const FOOTER_TEXT = "Это сервисное письмо. Вы получили его, потому что используете „внутри.“";
const OTP_TTL_MINUTES = Math.round(OTP_TTL_SECONDS / 60);

function readVariable(
  variables: EmailTemplateVariables,
  key: string,
  fallback = "",
) {
  const value = variables[key];

  if (value === null || value === undefined) {
    return fallback;
  }

  return String(value);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderHtml(subject: string, paragraphs: string[]) {
  const body = paragraphs
    .filter((paragraph) => paragraph.trim().length > 0)
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("\n");

  return [
    "<!doctype html>",
    '<html lang="ru">',
    "<head>",
    '<meta charset="utf-8" />',
    `<title>${escapeHtml(subject)}</title>`,
    "</head>",
    '<body style="margin:0;padding:24px;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#111827;">',
    body,
    `<p style="margin-top:32px;color:#6b7280;font-size:14px;">${escapeHtml(FOOTER_TEXT)}</p>`,
    "</body>",
    "</html>",
  ].join("\n");
}

function renderMessage(subject: string, paragraphs: string[]): RenderedEmailTemplate {
  const textParagraphs = [...paragraphs, FOOTER_TEXT].filter((paragraph) => paragraph.trim().length > 0);

  return {
    html: renderHtml(subject, paragraphs),
    subject,
    text: textParagraphs.join("\n\n"),
  };
}

function greeting(name: string) {
  return name.trim() ? `Добрый день, ${name.trim()}.` : "Добрый день.";
}

export function renderEmailTemplate(
  template: EmailTemplateId,
  variables: EmailTemplateVariables = {},
): RenderedEmailTemplate {
  switch (template) {
    case "auth_otp": {
      const code = readVariable(variables, "code");

      return renderMessage("Код для входа на «внутри.»", [
        `Ваш код для входа: ${code}`,
        `Код действует ${OTP_TTL_MINUTES} минут. Если вы не запрашивали вход, просто проигнорируйте письмо.`,
      ]);
    }

    case "email_change_otp": {
      const code = readVariable(variables, "code");

      return renderMessage("Код подтверждения нового email", [
        `Ваш код подтверждения: ${code}`,
        `Введите его на сайте, чтобы подтвердить изменение email. Код действует ${OTP_TTL_MINUTES} минут.`,
        "Если вы не запрашивали изменение email, просто проигнорируйте письмо.",
      ]);
    }

    case "specialist_application_email_code": {
      const code = readVariable(variables, "code");

      return renderMessage("Код подтверждения email для заявки на «внутри.»", [
        `Ваш код подтверждения: ${code}`,
        `Введите его на сайте, чтобы продолжить заполнение заявки специалиста. Код действует ${OTP_TTL_MINUTES} минут.`,
      ]);
    }

    case "specialist_application_received": {
      const name = readVariable(variables, "name");

      return renderMessage("Заявка на размещение анкеты получена", [
        greeting(name),
        "Спасибо за заявку на размещение анкеты на «внутри». Мы проверим анкету и документы и свяжемся с вами по указанному контакту.",
      ]);
    }

    case "specialist_application_review_passed": {
      const name = readVariable(variables, "name");
      const contactMethod = readVariable(variables, "contactMethod", "указанном контакте");

      return renderMessage("Заявка на размещение анкеты", [
        greeting(name),
        "Спасибо за заявку на размещение анкеты на «внутри». Мы проверили анкету и документы — всё в порядке для следующего шага.",
        `В ближайшее время напишем вам в ${contactMethod}, чтобы договориться о коротком звонке-знакомстве. После звонка обычно даём ответ сразу или в течение 24 часов.`,
        "Если появятся вопросы, просто ответьте на это письмо.",
      ]);
    }

    case "specialist_application_rejected": {
      const name = readVariable(variables, "name");
      const reason = readVariable(variables, "reason", "не указана");
      const applicationUrl = readVariable(variables, "applicationUrl");

      return renderMessage("Заявка на размещение анкеты", [
        greeting(name),
        "Спасибо за заявку на размещение анкеты на «внутри».",
        `Мы посмотрели информацию и пока не готовы опубликовать анкету. Причина: ${reason}.`,
        applicationUrl ? `Если хотите, вы можете обновить данные и отправить заявку ещё раз: ${applicationUrl}.` : "",
        "Если что-то осталось непонятным, напишите нам в ответ на это письмо.",
      ]);
    }

    case "email_changed": {
      return renderMessage("Email аккаунта изменён", [
        "Email вашего аккаунта на «внутри» был изменён.",
        "Если это были не вы, напишите нам в ответ на это письмо.",
      ]);
    }

    case "password_reset": {
      const resetUrl = readVariable(variables, "resetUrl");
      const expiresAt = readVariable(variables, "expiresAt");

      return renderMessage("Сброс пароля для «внутри.»", [
        "Мы получили запрос на восстановление пароля для аккаунта внутри.",
        `Чтобы задать новый пароль, откройте ссылку: ${resetUrl}`,
        expiresAt ? `Ссылка действует до ${expiresAt} и сработает только один раз.` : "",
        "Если это были не вы, просто проигнорируйте это письмо.",
      ]);
    }
  }
}
