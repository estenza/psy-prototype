import Link from "next/link";
import { AppBrand } from "@/components/layout/app-brand";
import { BackToTopButton } from "@/components/layout/back-to-top-button";
import {
  type LegalDocument,
  type LegalDocumentSlug,
  legalNavigationItems,
} from "@/features/legal/legal-documents";
import { LegalBackButton } from "@/features/legal/legal-back-button";

type LegalDocumentPageProps = {
  document: LegalDocument;
};

function LegalDocumentIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M10.249 12.8242C10.663 12.8245 10.999 13.1602 10.999 13.5742C10.9988 13.988 10.6629 14.324 10.249 14.3242H7.75C7.33595 14.3242 7.00026 13.9882 7 13.5742C7 13.16 7.33579 12.8242 7.75 12.8242H10.249Z"
        fill="currentColor"
      />
      <path
        d="M12.251 9.8252C12.6649 9.82554 13.001 10.1612 13.001 10.5752C13.0007 10.9891 12.664 11.3251 12.25 11.3252H7.74902C7.33503 11.3249 7 10.9883 7 10.5742C7.00026 10.1602 7.33595 9.8252 7.75 9.8252H12.251Z"
        fill="currentColor"
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10.3711 1.5C10.8271 1.50006 11.2651 1.67799 11.5918 1.99609L16.4697 6.74707C16.8078 7.0764 16.9989 7.528 16.999 8V14.75C16.999 16.8211 15.3201 18.5 13.249 18.5H6.75C4.679 18.5 3.0001 16.821 3 14.75L2.99902 5.25C2.99904 3.17902 4.67804 1.5001 6.74902 1.5H10.3711ZM6.74902 3C5.50647 3.0001 4.49904 4.00745 4.49902 5.25L4.5 14.75C4.50006 15.9926 5.5074 17 6.75 17H13.249C14.4917 17 15.499 15.9926 15.499 14.75V8.5H13.1797C12.7584 8.5 12.3957 8.50065 12.0986 8.47559C11.7924 8.44973 11.4883 8.39236 11.1973 8.23828C10.7987 8.02723 10.4728 7.70133 10.2617 7.30273C10.1077 7.01172 10.0503 6.70763 10.0244 6.40137C9.99935 6.1043 10 5.74162 10 5.32031V3H6.74902ZM11.5 5.32031C11.5 5.76719 11.501 6.05602 11.5195 6.27539C11.5372 6.48454 11.5667 6.56221 11.5869 6.60059C11.6573 6.73345 11.7665 6.84274 11.8994 6.91309C11.9377 6.93332 12.0153 6.96376 12.2246 6.98145C12.444 6.99996 12.7329 7 13.1797 7H14.5801L11.5 4.00098V5.32031Z"
        fill="currentColor"
      />
    </svg>
  );
}

function LegalNavigation({ activeSlug }: { activeSlug: LegalDocumentSlug }) {
  return (
    <nav aria-label="Юридические документы" className="grid gap-1">
      {legalNavigationItems.map((item) => {
        const isActive = item.slug === activeSlug;

        return (
          <Link
            key={item.slug}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={[
              "type-body-medium flex min-h-12 items-center gap-3 rounded-[20px] px-4 py-3 transition-colors",
              isActive
                ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                : "text-[var(--label-tertiary)] hover:bg-[var(--fill-quaternary)] hover:text-[var(--label-primary)]",
            ].join(" ")}
          >
            <LegalDocumentIcon />
            <span className="min-w-0">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function LegalTable({ block }: { block: string }) {
  const rows = block
    .split("\n")
    .map((row) => row.split("\t").map((cell) => cell.trim()))
    .filter((row) => row.some(Boolean));
  const [head = [], ...body] = rows;

  return (
    <div className="overflow-x-auto rounded-[20px] border border-[var(--separator-primary)]">
      <table className="min-w-[960px] border-collapse text-left">
        <thead className="bg-[var(--fill-quaternary)] text-[var(--label-secondary)]">
          <tr>
            {head.map((cell) => (
              <th
                key={cell}
                scope="col"
                className="border-b border-[var(--separator-primary)] px-3 py-3 align-top type-caption"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {head.map((_, cellIndex) => (
                <td
                  key={cellIndex}
                  className="border-b border-[var(--separator-primary)] px-3 py-3 align-top type-caption text-[var(--label-primary)] last:border-b-0"
                >
                  {row[cellIndex] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LegalDocumentContent({ document }: { document: LegalDocument }) {
  const blocks = document.body.split(/\n{2,}/).filter(Boolean);

  return (
    <article className="legal-document-content mx-auto max-w-[640px] pb-8">
      {blocks.map((block, index) => {
        if (index === 0) {
          return (
            <h1 key={index}>
              {document.slug === "terms" ? block : document.title}
            </h1>
          );
        }

        if (/^\d+\.\s/.test(block)) {
          return <h2 key={index}>{block}</h2>;
        }

        if (block.includes("\t")) {
          return <LegalTable key={index} block={block} />;
        }

        const isMetaBlock =
          index === 1 ||
          /^(Редакция от:?|Сайт:|Владелец сайта|Статус владельца|Адрес для|Электронная почта:)/.test(
            block,
          );

        return (
          <p
            key={index}
            className={[
              "whitespace-pre-wrap",
              isMetaBlock
                ? "type-caption text-[var(--label-tertiary)]"
                : "type-body text-[var(--label-primary)]",
            ].join(" ")}
          >
            {block}
          </p>
        );
      })}
    </article>
  );
}

export function LegalDocumentPage({ document }: LegalDocumentPageProps) {
  return (
    <main className="min-h-dvh bg-[var(--background-secondary)] text-[var(--label-primary)]">
      <header>
        <div className="px-5 min-[720px]:px-10">
          <div className="mx-auto flex h-20 w-full max-w-[936px] items-center gap-4">
            <LegalBackButton />
            <Link href="/" aria-label="внутри" className="text-[var(--accent-primary)]">
              <AppBrand wordmarkClassName="h-8 w-auto" />
            </Link>
          </div>
        </div>
      </header>

      <div className="bg-[var(--background-secondary)] px-5 pb-8 pt-2 min-[720px]:px-10">
        <div className="mx-auto flex w-full max-w-[936px] flex-col">
          <div className="grid gap-6 min-[900px]:grid-cols-[280px_640px]">
            <aside className="surface-elevated hidden h-fit rounded-[28px] p-3 min-[900px]:sticky min-[900px]:top-6 min-[900px]:block">
              <LegalNavigation activeSlug={document.slug} />
            </aside>

            <div className="grid gap-4 min-[900px]:contents">
              <div className="surface-elevated rounded-[24px] p-2 min-[900px]:hidden">
                <LegalNavigation activeSlug={document.slug} />
              </div>

              <section className="surface-elevated rounded-[28px]">
                <div className="px-5 py-6 min-[720px]:px-8 min-[720px]:py-8">
                  <LegalDocumentContent document={document} />
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
      <BackToTopButton
        desktopPosition="viewport"
        mobileBottomClassName="bottom-6"
        showIntermediateButton
      />
    </main>
  );
}
