import { notFound } from "next/navigation";
import { AdminBrowserRedirect } from "@/features/admin/components/admin-browser-redirect";
import { AdminConsoleShell } from "@/features/admin/components/admin-console-shell";
import { AdminSpecialistApplicationDetails } from "@/features/admin/components/admin-specialist-application-details";
import { requireModeratorPageAccess } from "@/features/admin/lib/admin-access";
import { getAdminConsoleCounters } from "@/features/admin/lib/admin-content-section-views";
import { getCurrentUser } from "@/features/auth/lib/current-user";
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

  const application = await getSpecialistApplicationById(applicationId);

  if (!application) {
    notFound();
  }

  const counters = await getAdminConsoleCounters();
  const visibleNewApplicationsCount = application.viewedAt
    ? counters.newApplicationsCount
    : Math.max(0, counters.newApplicationsCount - 1);

  return (
    <AdminConsoleShell
      contentClassName="min-w-[1040px]"
      currentUser={currentUser}
      {...counters}
      newApplicationsCount={visibleNewApplicationsCount}
      selectedHref="/admin/applications"
      title=""
    >
      <AdminSpecialistApplicationDetails application={application} />
    </AdminConsoleShell>
  );
}
