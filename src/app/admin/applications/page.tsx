import { AdminBrowserRedirect } from "@/features/admin/components/admin-browser-redirect";
import { AdminConsoleShell } from "@/features/admin/components/admin-console-shell";
import { AdminSpecialistApplicationsTable } from "@/features/admin/components/admin-specialist-applications-table";
import { requireModeratorPageAccess } from "@/features/admin/lib/admin-access";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { listSpecialistApplications } from "@/features/specialists/lib/specialist-applications-repository";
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

  const [applications, uncheckedReportsCounts] = await Promise.all([
    listSpecialistApplications(),
    getUncheckedAdminReportsCounts(),
  ]);

  return (
    <AdminConsoleShell
      contentClassName="min-w-[1040px]"
      currentUser={currentUser}
      selectedHref="/admin/applications"
      uncheckedReportsCounts={uncheckedReportsCounts}
    >
      <AdminSpecialistApplicationsTable applications={applications} />
    </AdminConsoleShell>
  );
}
