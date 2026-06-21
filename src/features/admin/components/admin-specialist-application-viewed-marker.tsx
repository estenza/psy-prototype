"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function AdminSpecialistApplicationViewedMarker({
  applicationId,
  isViewed,
}: {
  applicationId: string;
  isViewed: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    if (isViewed) {
      return;
    }

    const abortController = new AbortController();

    async function markViewed() {
      try {
        const response = await fetch(`/api/admin/applications/${applicationId}`, {
          body: JSON.stringify({ action: "mark-viewed" }),
          headers: { "Content-Type": "application/json" },
          method: "PATCH",
          signal: abortController.signal,
        });

        if (response.ok) {
          router.refresh();
        }
      } catch {
        // The next real page visit will try to mark the application viewed again.
      }
    }

    void markViewed();

    return () => {
      abortController.abort();
    };
  }, [applicationId, isViewed, router]);

  return null;
}
