import type { ContentReportReason } from "@/features/reports/types";

export type PostMenuActionId =
  | "edit"
  | "delete"
  | "follow-author"
  | "follow"
  | "show-less"
  | "profile-favorite"
  | "hide"
  | "block-author"
  | "report";

export type PostMenuActionPayload = {
  details?: string | null;
  reason?: ContentReportReason | null;
};

export const OWN_POST_MENU_ACTIONS = [
  {
    id: "edit",
    icon: "edit",
    label: "Редактировать",
  },
  {
    id: "delete",
    icon: "delete",
    label: "Удалить пост",
  },
] as const satisfies ReadonlyArray<{
  icon: "delete" | "edit";
  id: PostMenuActionId;
  label: string;
}>;

export const COMMUNITY_POST_MENU_ACTIONS = [
  {
    id: "show-less",
    icon: "eye-off",
    label: "Меньше похожих постов",
  },
  {
    id: "follow-author",
    icon: "person-plus",
    label: "Подписаться на автора",
  },
  {
    id: "follow",
    icon: "bell",
    label: "Следить за постом",
  },
  {
    id: "profile-favorite",
    icon: "bookmark",
    label: "Добавить в Избранное",
  },
  {
    id: "hide",
    icon: "ignore",
    label: "Игнорировать автора",
  },
  {
    id: "block-author",
    icon: "ignore",
    label: "В черный список",
  },
  {
    id: "report",
    icon: "flag",
    label: "Пожаловаться на пост",
  },
] as const satisfies ReadonlyArray<{
  icon: "bell" | "bookmark" | "eye-off" | "flag" | "ignore" | "person-plus";
  id: PostMenuActionId;
  label: string;
}>;
