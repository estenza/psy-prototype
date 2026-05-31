"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SpecialistApplicationForm } from "@/features/specialists/components/specialist-application-form";
import {
  clearSpecialistApplicationState,
  readSpecialistApplicationState,
} from "@/features/specialists/components/specialist-application-flow";
import { SpecialistApplicationSuccessCard } from "@/features/specialists/components/specialist-application-success-card";

function subscribeToApplicationStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
  };
}

function subscribeToClientReady() {
  return () => {};
}

function getApplicationStatusSnapshot() {
  return readSpecialistApplicationState()?.draft.applicationStatus ?? null;
}

function getServerApplicationStatusSnapshot() {
  return null;
}

export function SpecialistApplicationEntry() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isClientReady = useSyncExternalStore(
    subscribeToClientReady,
    () => true,
    () => false,
  );
  const applicationStatus = useSyncExternalStore(
    subscribeToApplicationStorage,
    getApplicationStatusSnapshot,
    getServerApplicationStatusSnapshot,
  );
  const shouldResetApplication = searchParams.get("resetApplication") === "1";

  useEffect(() => {
    if (!shouldResetApplication) {
      return;
    }

    clearSpecialistApplicationState();
    window.dispatchEvent(new Event("storage"));
    router.replace(pathname);
  }, [pathname, router, shouldResetApplication]);

  if (!isClientReady) {
    return (
      <div className="surface-elevated min-h-[496px] w-full rounded-[28px]" />
    );
  }

  if (applicationStatus === "pending_review") {
    return <SpecialistApplicationSuccessCard />;
  }

  return <SpecialistApplicationForm />;
}
