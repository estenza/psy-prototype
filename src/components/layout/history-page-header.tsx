"use client";

import { startTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";

type HistoryPageHeaderProps = {
  alwaysUseFallback?: boolean;
  action?: ReactNode;
  fallbackHref?: string;
  hideBackOnMobile?: boolean;
  title?: React.ReactNode;
};

export function HistoryPageHeader({
  alwaysUseFallback = false,
  action,
  fallbackHref = "/",
  hideBackOnMobile = false,
  title,
}: HistoryPageHeaderProps) {
  const router = useRouter();

  function handleBack() {
    startTransition(() => {
      if (!alwaysUseFallback && window.history.length > 1) {
        router.back();
        return;
      }

      router.push(fallbackHref);
    });
  }

  return (
    <PageHeader
      action={action}
      hideBackOnMobile={hideBackOnMobile}
      onBack={handleBack}
      title={title}
    />
  );
}
