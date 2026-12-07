import type {
  AdminReportAction,
  ContentReportPriority,
  ContentReportReason,
  ContentReportStatus,
  ContentReportObjectType,
} from "@/features/reports/types";

export const REPORT_REASONS = [
  { value: "abuse_threats", label: "Оскорбления, травля или угрозы" },
  { value: "unsafe_communication", label: "Обесценивание или небезопасное общение" },
  { value: "dangerous_advice", label: "Опасный совет" },
  { value: "self_harm_violence", label: "Самоповреждение, суицид или насилие" },
  { value: "spam_fraud", label: "Спам, реклама или мошенничество" },
  { value: "privacy", label: "Конфиденциальный или опубликованный без согласия контент" },
  { value: "misleading", label: "Недостоверная или вводящая в заблуждение информация" },
  { value: "other", label: "Другое" },
] as const satisfies ReadonlyArray<{
  label: string;
  value: ContentReportReason;
}>;

export const REPORT_REASON_LABELS = Object.fromEntries(
  REPORT_REASONS.map((reason) => [reason.value, reason.label]),
) as Record<ContentReportReason, string>;

export const REPORT_STATUS_LABELS = {
  accepted: "Принята",
  closed: "Закрыта",
  in_review: "В работе",
  new: "Новая",
  rejected: "Отклонена",
} as const satisfies Record<ContentReportStatus, string>;

export const REPORT_PRIORITY_LABELS = {
  high: "Высокий",
  normal: "Обычный",
} as const satisfies Record<ContentReportPriority, string>;

export const REPORT_OBJECT_TYPE_LABELS = {
  comment: "Комментарий",
  expert_post: "Материал специалиста",
  post: "Пост",
  specialist_article: "Статья специалиста",
  specialist_profile: "Анкета специалиста",
} as const satisfies Record<ContentReportObjectType, string>;

export const ADMIN_REPORT_ACTIONS = [
  "start-review",
  "hide-content",
  "accept-report",
  "reject-report",
  "close-report",
  "delete-content",
  "restore-content",
  "ban-author",
] as const satisfies ReadonlyArray<AdminReportAction>;

export const ADMIN_REPORT_ACTION_LABELS = {
  "accept-report": "Принять жалобу",
  "ban-author": "Забанить автора",
  "close-report": "Закрыть",
  "delete-content": "Удалить контент",
  "hide-content": "Скрыть контент",
  "reject-report": "Отклонить",
  "restore-content": "Восстановить контент",
  "start-review": "Взять в работу",
} as const satisfies Record<AdminReportAction, string>;

export function isContentReportReason(value: unknown): value is ContentReportReason {
  return REPORT_REASONS.some((reason) => reason.value === value);
}

export function isContentReportStatus(value: unknown): value is ContentReportStatus {
  return Object.hasOwn(REPORT_STATUS_LABELS, String(value));
}

export function isContentReportPriority(value: unknown): value is ContentReportPriority {
  return Object.hasOwn(REPORT_PRIORITY_LABELS, String(value));
}
