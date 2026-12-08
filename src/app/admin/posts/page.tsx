import { AdminBrowserRedirect } from "@/features/admin/components/admin-browser-redirect";
import { AdminContentSectionViewedMarker } from "@/features/admin/components/admin-content-section-viewed-marker";
import { AdminConsoleShell } from "@/features/admin/components/admin-console-shell";
import { requireModeratorPageAccess } from "@/features/admin/lib/admin-access";
import { getAdminConsoleCounters } from "@/features/admin/lib/admin-content-section-views";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { buildPublicAppUrl } from "@/lib/app-url";
import { AdminPostsWorkspace } from "@/features/feed/components/admin-posts-workspace";
import {
  listAdminPosts,
  normalizeAdminPostsFilters,
} from "@/features/feed/lib/admin-posts-repository";

export default async function AdminPostsPage({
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
        href={`/access?next=${encodeURIComponent("/admin/posts")}`}
      />
    );
  }

  await requireModeratorPageAccess();

  const resolvedSearchParams = await searchParams;
  const filters = normalizeAdminPostsFilters(resolvedSearchParams);
  const [posts, counters] = await Promise.all([
    listAdminPosts(filters),
    getAdminConsoleCounters(),
  ]);

  return (
    <AdminConsoleShell
      contentClassName="min-w-[1180px]"
      currentUser={currentUser}
      {...counters}
      newPostsCount={0}
      selectedHref="/admin/posts"
    >
      <AdminContentSectionViewedMarker sectionKey="posts" />
      <AdminPostsWorkspace filters={filters} posts={posts} publicAppUrl={buildPublicAppUrl()} />
    </AdminConsoleShell>
  );
}
