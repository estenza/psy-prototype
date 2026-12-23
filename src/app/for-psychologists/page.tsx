import Link from "next/link";
import { AccountSectionShell } from "@/components/layout/account-section-shell";
import { AppBrand } from "@/components/layout/app-brand";
import { HistoryPageHeader } from "@/components/layout/history-page-header";
import { SpecialistApplicationEntry } from "@/features/specialists/components/specialist-application-entry";
import { SpecialistApplicationFlow } from "@/features/specialists/components/specialist-application-flow";
import { getDemoProfilePreview } from "@/features/auth/lib/demo-profile-preview";
import { ProfilePageContent } from "@/features/auth/components/profile-page-content";
import { isPublicDemoHost } from "@/lib/demo-runtime";
import { headers } from "next/headers";

function SpecialistApplicationShell() {
  return (
    <main className="h-dvh overflow-hidden bg-[var(--background-secondary)] text-[var(--label-primary)]">
      <header>
        <div className="px-5 min-[720px]:px-10">
          <div className="mx-auto flex h-20 w-full max-w-[936px] items-center justify-between gap-4">
            <Link href="/" aria-label="внутри" className="text-[var(--accent-primary)]">
              <AppBrand wordmarkClassName="h-8 w-auto" />
            </Link>
          </div>
        </div>
      </header>

      <div className="h-[calc(100dvh-80px)] overflow-hidden bg-[var(--background-secondary)] px-5 pb-8 pt-2 min-[720px]:px-10">
        <SpecialistApplicationFlow />
      </div>
    </main>
  );
}

export default async function ForPsychologistsPage({
  searchParams,
}: {
  searchParams: Promise<{
    flow?: string;
  }>;
}) {
  const resolvedSearchParams = await searchParams;

  if (isPublicDemoHost((await headers()).get("host"))) {
    const preview = await getDemoProfilePreview("specialist");
    if (!preview) {
      return (
        <AccountSectionShell
          activeSection="for-psychologists"
          header={<HistoryPageHeader title="Кабинет специалиста" />}
          contentClassName="flex w-full min-w-0 flex-col gap-0"
        >
          <div className="surface-elevated rounded-[28px] p-6">Демо-профиль специалиста не найден.</div>
        </AccountSectionShell>
      );
    }
    return <ProfilePageContent {...preview} />;
  }

  if (resolvedSearchParams.flow === "application") {
    return <SpecialistApplicationShell />;
  }

  return (
    <AccountSectionShell
      activeSection="for-psychologists"
      header={<HistoryPageHeader title="Специалистам" />}
      contentClassName="flex w-full min-w-0 flex-col gap-0"
    >
      <SpecialistApplicationEntry />
    </AccountSectionShell>
  );
}
