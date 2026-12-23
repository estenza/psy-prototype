import { AccountSectionShell } from "@/components/layout/account-section-shell";
import { HistoryPageHeader } from "@/components/layout/history-page-header";
import { SpecialistsDirectory } from "@/features/specialists/components/specialists-directory";
import { listVerifiedSpecialists } from "@/features/specialists/lib/specialists-directory";

export const dynamic = "force-dynamic";

export default async function PsychologistsPage() {
  const specialists = await listVerifiedSpecialists().catch((error) => {
    console.error("[psychologists/list-verified-specialists]", error);

    return null;
  });

  return (
    <AccountSectionShell
      activeSection="psychologists"
      header={<HistoryPageHeader title="Психологи" />}
      contentClassName="flex w-full min-w-0 flex-col gap-0"
    >
      <SpecialistsDirectory
        specialists={specialists ?? []}
        serverError={!specialists}
      />
    </AccountSectionShell>
  );
}
