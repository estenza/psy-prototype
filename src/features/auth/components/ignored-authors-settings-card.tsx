"use client";

import Link from "next/link";
import { toast } from "@/components/feedback/toast";
import { useState } from "react";
import { buttonClassName } from "@/components/ui/button-styles";
import { NotIgnoreAuthorIcon } from "@/components/ui/icons";
import { UserAvatar } from "@/features/auth/components/user-avatar";
import { TopicBackIcon } from "@/features/topic-creation/components/topic-creation-icons";
import { requestUnblockAuthor } from "@/features/feed/lib/blocked-author-client";
import { requestUnignoreAuthor } from "@/features/feed/lib/ignored-author-client";
import type {
  BlockedAuthorSummary,
  IgnoredAuthorSummary,
} from "@/features/auth/types";

type IgnoredAuthorsSettingsCardProps = {
  backHref?: string;
  className?: string;
  embedded?: boolean;
  initialBlockedAuthors: BlockedAuthorSummary[];
  initialIgnoredAuthors: IgnoredAuthorSummary[];
  mode: "blocked" | "ignored";
};

type ManagedAuthor = {
  avatarUrl: string | null;
  id: string;
  name: string;
};

type AuthorListSectionProps<TAuthor extends ManagedAuthor> = {
  actionLabel: string;
  authors: TAuthor[];
  description: string;
  emptyText: string;
  onRemove: (author: TAuthor) => void;
  title?: string;
};

function AuthorListSection<TAuthor extends ManagedAuthor>({
  actionLabel,
  authors,
  description,
  emptyText,
  onRemove,
  title,
}: AuthorListSectionProps<TAuthor>) {
  return (
    <section>
      <div>
        {title ? (
          <h5 className="type-body-medium text-[var(--label-primary)]">
            {title}
          </h5>
        ) : null}
        <p className={`${title ? "mt-1 " : ""}type-caption text-[var(--label-secondary)]`}>
          {description}
        </p>
      </div>

      {authors.length > 0 ? (
        <ul className="mt-4 divide-y divide-[var(--separator)]">
          {authors.map((author) => (
            <li key={author.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar
                  avatarUrl={author.avatarUrl}
                  avatarSeed={author.id}
                  name={author.name}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-semibold text-[var(--label-primary)]">
                    {author.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="interactive-quaternary inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-[14px] font-semibold text-[var(--label-primary)]"
                onClick={() => onRemove(author)}
              >
                <NotIgnoreAuthorIcon />
                <span className="hidden min-[480px]:inline">{actionLabel}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-[20px] bg-[var(--fill-control-subtle)] px-4 py-4 text-[14px] text-[var(--label-secondary)]">
          {emptyText}
        </div>
      )}
    </section>
  );
}

export function IgnoredAuthorsSettingsCard({
  backHref,
  className = "",
  embedded = false,
  initialBlockedAuthors,
  initialIgnoredAuthors,
  mode,
}: IgnoredAuthorsSettingsCardProps) {
  const [ignoredAuthors, setIgnoredAuthors] = useState(initialIgnoredAuthors);
  const [blockedAuthors, setBlockedAuthors] = useState(initialBlockedAuthors);
  const isIgnoredMode = mode === "ignored";
  const title = isIgnoredMode ? "Игнорируемые" : "Черный список";
  const description = isIgnoredMode
    ? "Управляйте авторами, чьи посты вы не хотите видеть в ленте."
    : "Управляйте авторами, взаимодействие с которыми вы хотите ограничить.";

  function handleUnignore(author: IgnoredAuthorSummary) {
    setIgnoredAuthors((current) => current.filter((item) => item.id !== author.id));

    void requestUnignoreAuthor(author.id)
      .then(() => {
        toast.success(`${author.name} больше не в игнорируемых`);
      })
      .catch((error: unknown) => {
        setIgnoredAuthors((current) => (
          current.some((item) => item.id === author.id)
            ? current
            : [author, ...current]
        ));
        const message = error instanceof Error
          ? error.message
          : "Не удалось обновить игнор-лист.";
        toast.danger(message);
      });
  }

  function handleUnblock(author: BlockedAuthorSummary) {
    setBlockedAuthors((current) => current.filter((item) => item.id !== author.id));

    void requestUnblockAuthor(author.id)
      .then(() => {
        toast.success(`${author.name} удален из черного списка`);
      })
      .catch((error: unknown) => {
        setBlockedAuthors((current) => (
          current.some((item) => item.id === author.id)
            ? current
            : [author, ...current]
        ));
        const message = error instanceof Error
          ? error.message
          : "Не удалось обновить черный список.";
        toast.danger(message);
      });
  }

  return (
    <section
      className={`${embedded ? "flex h-full min-h-0 flex-col overflow-hidden" : "surface-elevated flex max-h-[min(720px,calc(100dvh-48px))] flex-col overflow-hidden rounded-[28px]"} ${className}`.trim()}
    >
      <div className="shrink-0 px-5 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-3">
              {backHref ? (
                <Link
                  href={backHref}
                  aria-label="Назад"
                  className={buttonClassName({
                    isIconOnly: true,
                    size: "s",
                    variant: "quaternary",
                  })}
                >
                  <span className="inline-flex items-center justify-center">
                    <TopicBackIcon />
                  </span>
                </Link>
              ) : null}
              <h4 className="type-h4 min-w-0 font-semibold text-[var(--label-primary)]">
                {title}
              </h4>
            </div>
            <p className="mt-2 type-caption text-[var(--label-secondary)]">
              {description}
            </p>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-5">
        {isIgnoredMode ? (
          <AuthorListSection
            actionLabel="Не игнорировать"
            authors={ignoredAuthors}
            description="Посты этих авторов не будут появляться в вашей ленте. Авторы об этом не узнают."
            emptyText="Список игнорируемых пуст"
            onRemove={handleUnignore}
          />
        ) : (
          <AuthorListSection
            actionLabel="Убрать"
            authors={blockedAuthors}
            description="Посты авторов из черного списка не будут появляться в вашей ленте."
            emptyText="Черный список пуст"
            onRemove={handleUnblock}
          />
        )}
      </div>
    </section>
  );
}
