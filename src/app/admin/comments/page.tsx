import { AdminBrowserRedirect } from "@/features/admin/components/admin-browser-redirect";
import { AdminContentSectionViewedMarker } from "@/features/admin/components/admin-content-section-viewed-marker";
import { AdminConsoleShell } from "@/features/admin/components/admin-console-shell";
import { requireModeratorPageAccess } from "@/features/admin/lib/admin-access";
import { getAdminConsoleCounters } from "@/features/admin/lib/admin-content-section-views";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { buildPublicAppUrl } from "@/lib/app-url";
import { AdminCommentsWorkspace } from "@/features/comments/components/admin-comments-workspace";
import {
  listAdminComments,
  normalizeAdminCommentsFilters,
} from "@/features/comments/lib/admin-comments-repository";

export default async function AdminCommentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    status?: string;
  }>;
}) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return (
      <AdminBrowserRedirect
        href={`/access?next=${encodeURIComponent("/admin/comments")}`}
      />
    );
  }

  await requireModeratorPageAccess();

  const resolvedSearchParams = await searchParams;
  const filters = normalizeAdminCommentsFilters(resolvedSearchParams);
  const [comments, counters] = await Promise.all([
    listAdminComments(filters),
    getAdminConsoleCounters(),
  ]);

  return (
    <AdminConsoleShell
      contentClassName="min-w-[1180px]"
      currentUser={currentUser}
      {...counters}
      newCommentsCount={0}
      selectedHref="/admin/comments"
    >
      <AdminContentSectionViewedMarker sectionKey="comments" />
      <AdminCommentsWorkspace comments={comments} filters={filters} publicAppUrl={buildPublicAppUrl()} />
    </AdminConsoleShell>
  );
}
