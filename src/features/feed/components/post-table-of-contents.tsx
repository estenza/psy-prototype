"use client";

import type { MouseEvent } from "react";
import type { PostTableOfContentsItem } from "@/features/feed/lib/post-table-of-contents";

type PostTableOfContentsProps = {
  items: PostTableOfContentsItem[];
};

export function PostTableOfContents({
  items,
}: PostTableOfContentsProps) {
  if (items.length === 0) {
    return null;
  }

  function handleItemClick(event: MouseEvent<HTMLAnchorElement>, id: string) {
    const target = document.getElementById(id);

    if (!target) {
      return;
    }

    event.preventDefault();
    target.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    window.history.replaceState(null, "", `#${id}`);
  }

  return (
    <nav
      aria-label="Содержание поста"
      className="surface-secondary rounded-2xl px-4 py-5"
    >
      <h4 className="type-body font-semibold text-label-primary">Содержание</h4>
      <ol className="mt-3 flex flex-col gap-2">
        {items.map((item) => (
          <li
            key={item.id}
            className={item.level === 2 ? "pl-5" : ""}
          >
            <a
              href={`#${item.id}`}
              className="type-caption group grid grid-cols-[auto_1fr] gap-2 text-label-primary transition-colors hover:text-[var(--accent-primary)]"
              onClick={(event) => handleItemClick(event, item.id)}
            >
              <span className="tabular-nums text-[var(--label-tertiary)] group-hover:text-[var(--accent-primary)]">
                {item.number}
              </span>
              <span>{item.title}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
