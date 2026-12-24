import type { NavigationItem, NavigationItemKey } from "@/types/navigation";

export const DEFAULT_ACTIVE_SECTION: NavigationItemKey = "forum";

export const navItems: readonly NavigationItem[] = [
  { name: "Главная", key: "forum", href: "/" },
  { name: "Психологи", key: "psychologists", href: "/psychologists" },
  { name: "Поиск", key: "search", href: "/search" },
  { name: "Профиль", key: "profile", href: "/profile", requiresAuth: true },
  { name: "Закладки", key: "bookmarks", href: "/bookmarks", requiresAuth: true },
  { name: "Черновики", key: "drafts", href: "/drafts", requiresAuth: true },
  { name: "Настройки", key: "settings", href: "/settings/account", requiresAuth: true },
  { name: "Специалистам", key: "for-psychologists", href: "/for-psychologists", guestOnly: true },
] as const;

export function isNavigationItemCurrent(
  pathname: string | null,
  item: Pick<NavigationItem, "href">,
) {
  if (item.href === "#") {
    return false;
  }

  if (item.href === "/") {
    return pathname === "/";
  }

  return pathname === item.href || pathname?.startsWith(`${item.href}/`);
}
