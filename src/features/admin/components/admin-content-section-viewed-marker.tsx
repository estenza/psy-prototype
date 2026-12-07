"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { AdminContentSectionKey } from "@/features/admin/lib/admin-content-section-views";

export function AdminContentSectionViewedMarker({
  sectionKey,
}: {
  sectionKey: AdminContentSectionKey;
}) {
  const router = useRouter();

  useEffect(() => {
    const abortController = new AbortController();

    async function markViewed() {
      try {
        const response = await fetch(`/api/admin/content-section-views/${sectionKey}`, {
          method: "PATCH",
          signal: abortController.signal,
        });

        if (response.ok) {
          router.refresh();
        }
      } catch {
        // The next real page visit will try to mark this admin section viewed again.
      }
    }

    void markViewed();

    return () => {
      abortController.abort();
    };
  }, [router, sectionKey]);

  return null;
}

