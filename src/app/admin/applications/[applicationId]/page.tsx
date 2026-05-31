import { notFound } from "next/navigation";
import { AdminBrowserRedirect } from "@/features/admin/components/admin-browser-redirect";
import { AdminConsoleShell } from "@/features/admin/components/admin-console-shell";
import { AdminSpecialistApplicationDetails } from "@/features/admin/components/admin-specialist-application-details";
import { requireModeratorPageAccess } from "@/features/admin/lib/admin-access";
import { getCurrentUser } from "@/features/auth/lib/current-user";
import { getUncheckedAdminReportsCounts } from "@/features/reports/lib/reports-service";
import { getSpecialistApplicationById } from "@/features/specialists/lib/specialist-applications-repository";

export default async function AdminApplicationDetailsPage({
  params,
}: {
  params: Promise<{
    applicationId: string;
  }>;
}) {
  const { applicationId } = await params;
  const currentUser = await getCurrentUser();
  const nextPath = `/admin/applications/${applicationId}`;

  if (!currentUser) {
    return (
      <AdminBrowserRedirect
        href={`/access?next=${encodeURIComponent(nextPath)}`}
      />
    );
  }

  await requireModeratorPageAccess();

  const [application, uncheckedReportsCounts] = await Promise.all([
    getSpecialistApplicationById(applicationId),
    getUncheckedAdminReportsCounts(),
  ]);

  if (!application) {
    notFound();
  }

  return (
    <AdminConsoleShell
      contentClassName="min-w-[1040px]"
      currentUser={currentUser}
      selectedHref="/admin/applications"
      uncheckedReportsCounts={uncheckedReportsCounts}
    >
      <AdminSpecialistApplicationDetails application={application} />
    </AdminConsoleShell>
  );
}
