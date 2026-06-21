import { AdminBrowserRedirect } from "@/features/admin/components/admin-browser-redirect";
import { AdminConsoleShell } from "@/features/admin/components/admin-console-shell";
import { AdminSpecialistApplicationsTable } from "@/features/admin/components/admin-specialist-applications-table";
import { requireModeratorPageAccess } from "@/features/admin/lib/admin-access";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import {
  countNewSpecialistApplications,
  listSpecialistApplications,
} from "@/features/specialists/lib/specialist-applications-repository";
import { getUncheckedAdminReportsCounts } from "@/features/reports/lib/reports-service";

export default async function AdminApplicationsPage() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return (
      <AdminBrowserRedirect
        href={`/access?next=${encodeURIComponent("/admin/applications")}`}
      />
    );
  }

  await requireModeratorPageAccess();

  const [applications, newApplicationsCount, uncheckedReportsCounts] = await Promise.all([
    listSpecialistApplications(),
    countNewSpecialistApplications(),
    getUncheckedAdminReportsCounts(),
  ]);

  return (
    <AdminConsoleShell
      contentClassName="min-w-[1040px]"
      currentUser={currentUser}
      newApplicationsCount={newApplicationsCount}
      selectedHref="/admin/applications"
      uncheckedReportsCounts={uncheckedReportsCounts}
    >
      <AdminSpecialistApplicationsTable applications={applications} />
    </AdminConsoleShell>
  );
}
