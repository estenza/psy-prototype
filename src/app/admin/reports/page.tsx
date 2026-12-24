import { AdminBrowserRedirect } from "@/features/admin/components/admin-browser-redirect";
import { AdminConsoleShell } from "@/features/admin/components/admin-console-shell";
import { requireModeratorPageAccess } from "@/features/admin/lib/admin-access";
import { getAdminConsoleCounters } from "@/features/admin/lib/admin-content-section-views";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { buildPublicAppUrl } from "@/lib/app-url";
import { AdminReportsWorkspace } from "@/features/reports/components/admin-reports-workspace";
import {
  getAdminReports,
  normalizeAdminReportsFilters,
} from "@/features/reports/lib/reports-service";

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    objectType?: string;
    priority?: string;
    reason?: string;
    search?: string;
    status?: string;
  }>;
}) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return (
      <AdminBrowserRedirect
        href={`/access?next=${encodeURIComponent("/admin/reports")}`}
      />
    );
  }

  await requireModeratorPageAccess();

  const resolvedSearchParams = await searchParams;
  const filters = normalizeAdminReportsFilters(resolvedSearchParams);
  const [reports, counters] = await Promise.all([
    getAdminReports(filters),
    getAdminConsoleCounters(),
  ]);

  return (
    <AdminConsoleShell
      contentClassName="min-w-[1180px]"
      currentUser={currentUser}
      {...counters}
      selectedHref="/admin/reports"
    >
      <AdminReportsWorkspace filters={filters} reports={reports} publicAppUrl={buildPublicAppUrl()} />
    </AdminConsoleShell>
  );
}
