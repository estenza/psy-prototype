import type { FeedScope, FeedSortMode, ViewMode } from "@/features/feed/types";

export const DEFAULT_VIEW_MODE: ViewMode = "card";
export const DEFAULT_FEED_SORT_MODE: FeedSortMode = "Новые";

export const FEED_SORT_OPTIONS: readonly FeedSortMode[] = [
  "Новые",
  "Обсуждают",
];

export const FEED_SCOPE_OPTIONS = [
  { label: "Все", value: "all" as const },
  { label: "Подписки", value: "following" as const },
] satisfies ReadonlyArray<{ label: string; value: FeedScope }>;

export const FEED_VIEW_OPTIONS = [
  { label: "Карточный", value: "card" as const },
  { label: "Компактный", value: "compact" as const },
] satisfies ReadonlyArray<{ label: string; value: ViewMode }>;
