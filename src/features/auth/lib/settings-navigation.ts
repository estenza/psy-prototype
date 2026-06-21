export const SETTINGS_SECTIONS = [
  {
    id: "account",
    href: "/settings/account",
    title: "Настройки учетной записи",
  },
  {
    id: "privacy_and_safety",
    href: "/settings/privacy_and_safety",
    title: "Конфиденциальность и безопасность",
  },
  {
    id: "notifications",
    href: "/settings/notifications",
    title: "Уведомления",
  },
  {
    id: "appearance",
    href: "/settings/appearance",
    title: "Оформление",
  },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];

export const DEFAULT_SETTINGS_SECTION = SETTINGS_SECTIONS[0];

export function findSettingsSection(sectionId: string | null | undefined) {
  return SETTINGS_SECTIONS.find((section) => section.id === sectionId) ?? null;
}

export const ACCOUNT_SUBSECTIONS = [
  {
    description: "Email, вход и выход из аккаунта.",
    id: "account_info",
    href: "/settings/account_info",
    title: "Учетная запись",
  },
  {
    description: "Отключите аккаунт и временно скройте профиль, посты и комментарии.",
    id: "deactivate_account",
    href: "/settings/deactivate_account",
    title: "Отключение аккаунта",
  },
] as const;

export type AccountSubsectionId = (typeof ACCOUNT_SUBSECTIONS)[number]["id"];

export function findAccountSubsection(
  subsectionId: string | null | undefined,
) {
  return ACCOUNT_SUBSECTIONS.find((subsection) => subsection.id === subsectionId) ?? null;
}

export const PRIVACY_AND_SAFETY_SUBSECTIONS = [
  {
    description: "Темы и интересы для рекомендаций.",
    id: "content_you_see",
    href: "/settings/content_you_see",
    title: "Контент, который вы видите",
  },
  {
    description: "Авторы, чьи посты не будут появляться в вашей ленте.",
    id: "ignored_authors",
    href: "/settings/ignored_authors",
    title: "Игнорируемые",
  },
  {
    description: "Авторы, взаимодействие с которыми вы хотите ограничить.",
    id: "blocked_authors",
    href: "/settings/blocked_authors",
    title: "Черный список",
  },
  {
    description: "Кто может писать вам в личные сообщения.",
    id: "chat",
    href: "/settings/chat",
    title: "Чат",
  },
] as const;

export type PrivacyAndSafetySubsectionId = (typeof PRIVACY_AND_SAFETY_SUBSECTIONS)[number]["id"];

export function findPrivacyAndSafetySubsection(
  subsectionId: string | null | undefined,
) {
  if (subsectionId === "ignored_and_blocked") {
    return PRIVACY_AND_SAFETY_SUBSECTIONS.find((subsection) => (
      subsection.id === "ignored_authors"
    )) ?? null;
  }

  return PRIVACY_AND_SAFETY_SUBSECTIONS.find((subsection) => subsection.id === subsectionId) ?? null;
}
