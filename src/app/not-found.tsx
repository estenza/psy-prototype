import type { Metadata } from "next";
import { AppErrorScreen, HomeLinkButton } from "@/components/layout/app-error-screen";

export const metadata: Metadata = {
  title: "Страница не найдена · внутри",
};

export default function NotFound() {
  return (
    <AppErrorScreen
      title="Страница не найдена"
      description="Похоже, такой страницы нет или ссылка устарела"
      action={<HomeLinkButton />}
    />
  );
}
