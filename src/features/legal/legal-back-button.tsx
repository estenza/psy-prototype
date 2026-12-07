"use client";

import { startTransition } from "react";
import { useRouter } from "next/navigation";
import { BackNavigationButton } from "@/features/topic-creation/components/back-navigation-button";

export function LegalBackButton() {
  const router = useRouter();

  function handleBack() {
    startTransition(() => {
      if (window.history.length > 1) {
        router.back();
        return;
      }

      router.push("/");
    });
  }

  return <BackNavigationButton onClick={handleBack} />;
}
