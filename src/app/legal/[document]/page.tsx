import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LegalDocumentPage } from "@/features/legal/legal-document-page";
import {
  isLegalDocumentSlug,
  legalDocuments,
  legalNavigationItems,
} from "@/features/legal/legal-documents";

type LegalPageProps = {
  params: Promise<{
    document: string;
  }>;
};

export function generateStaticParams() {
  return legalNavigationItems.map((item) => ({
    document: item.slug,
  }));
}

export async function generateMetadata({
  params,
}: LegalPageProps): Promise<Metadata> {
  const { document } = await params;

  if (!isLegalDocumentSlug(document)) {
    return {};
  }

  const legalDocument = legalDocuments[document];

  return {
    description: legalDocument.description,
    title: `${legalDocument.title} — внутри`,
  };
}

export default async function LegalPage({ params }: LegalPageProps) {
  const { document } = await params;

  if (document === "privacy" || document === "cookies") {
    redirect("/legal/personal-data");
  }

  if (!isLegalDocumentSlug(document)) {
    notFound();
  }

  return <LegalDocumentPage document={legalDocuments[document]} />;
}
