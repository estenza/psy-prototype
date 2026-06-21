"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { DesktopAppShell } from "@/components/layout/desktop-app-shell";
import { buttonClassName } from "@/components/ui/button-styles";
import { ContentPlaceholder } from "@/components/ui/content-placeholder";

type AppErrorScreenProps = {
  action?: ReactNode;
  description: ReactNode;
  title: ReactNode;
};

export function HomeLinkButton({ children = "На главную" }: { children?: ReactNode }) {
  return (
    <Link
      href="/"
      className={buttonClassName({
        className: "type-caption-medium",
        size: "m",
        variant: "quaternary",
      })}
    >
      {children}
    </Link>
  );
}

export function AppErrorScreen({
  action,
  description,
  title,
}: AppErrorScreenProps) {
  return (
    <div className="surface-primary text-label-primary min-h-[100svh] min-[480px]:min-h-dvh">
      <AppHeader showCreateAction={false} showSearch={false} />

      <div className="min-[480px]:pt-[var(--app-header-height)]">
        <DesktopAppShell
          activeSection={null}
          centerClassName="w-full max-w-[var(--app-shell-primary-column-width)]"
          fitCenterToContent
          showRightSidebar={false}
        >
          <section className="min-w-0 px-2 pb-8 min-[480px]:pb-12">
            <ContentPlaceholder
              titleAs="h1"
              title={title}
              description={description}
              action={action ?? <HomeLinkButton />}
            />
          </section>
        </DesktopAppShell>
      </div>
    </div>
  );
}
