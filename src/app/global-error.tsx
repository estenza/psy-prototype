"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AppBrand } from "@/components/layout/app-brand";
import { buttonClassName } from "@/components/ui/button-styles";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ru" suppressHydrationWarning>
      <body className="antialiased">
        <main className="surface-primary flex min-h-dvh flex-col text-[var(--label-primary)]">
          <header className="px-5 min-[720px]:px-10">
            <div className="mx-auto flex h-20 w-full max-w-[936px] items-center">
              <Link href="/" aria-label="внутри" className="text-[var(--accent-primary)]">
                <AppBrand wordmarkClassName="h-8 w-auto" />
              </Link>
            </div>
          </header>

          <div className="flex flex-1 items-center justify-center px-5 pb-10">
            <section className="surface-elevated w-full max-w-[520px] rounded-[28px] px-5 py-12 text-center">
              <h1 className="type-h4 font-semibold text-[var(--label-primary)]">
                Что-то пошло не так
              </h1>
              <p className="mx-auto mt-3 max-w-[400px] type-caption text-[var(--label-tertiary)]">
                Не получилось запустить приложение. Попробуйте обновить страницу
              </p>
              <div className="mt-6 flex flex-col items-center gap-2">
                <button
                  type="button"
                  className={buttonClassName({
                    className: "type-caption-medium",
                    size: "m",
                    variant: "secondary",
                  })}
                  onClick={reset}
                >
                  Попробовать снова
                </button>
                <Link
                  href="/"
                  className={buttonClassName({
                    className: "type-caption-medium",
                    size: "m",
                    variant: "quaternary",
                  })}
                >
                  На главную
                </Link>
              </div>
            </section>
          </div>
        </main>
      </body>
    </html>
  );
}
