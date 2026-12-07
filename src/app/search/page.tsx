import { AccountSectionShell } from "@/components/layout/account-section-shell";
import { HistoryPageHeader } from "@/components/layout/history-page-header";
import { SearchPageContent } from "@/features/search/components/search-page-content";

type SearchPageProps = {
  searchParams: Promise<{
    full?: string | string[];
    q?: string | string[];
  }>;
};

function getSingleSearchParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedSearchParams = await searchParams;
  const initialQuery = getSingleSearchParam(resolvedSearchParams.q);
  const initialFullResults = getSingleSearchParam(resolvedSearchParams.full) === "1";

  return (
    <AccountSectionShell
      activeSection="search"
      header={<HistoryPageHeader hideBackOnMobile title="Поиск" />}
      contentClassName="flex w-full min-w-0 flex-col gap-0"
    >
      <SearchPageContent
        initialFullResults={initialFullResults}
        initialQuery={initialQuery}
      />
    </AccountSectionShell>
  );
}
