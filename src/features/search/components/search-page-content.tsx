"use client";

import { SearchField as HeroSearchField, Spinner, cn } from "@heroui/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-styles";
import { MoreIcon, SearchIcon } from "@/components/ui/icons";
import { SEARCH_DISCOVERY } from "@/features/search/lib/search-dictionary";
import { SpecialistCard } from "@/features/specialists/components/specialist-card";
import type {
  SearchPostResult,
  SearchResponsePayload,
  SearchSpecialistResult,
  SearchTopicResult,
} from "@/features/search/types";

const SEARCH_DEBOUNCE_MS = 280;
const SEARCH_PREVIEW_LIMIT = 5;
const DISCOVERY_FALLBACK_VISIBLE_COUNT = 9;
const DISCOVERY_COLLAPSED_MAX_ROWS = 2;
const DISCOVERY_TAG_GAP_PX = 8;
const DISCOVERY_TAG_CLASS_NAME =
  "inline-flex min-h-8 max-w-full min-w-0 items-center rounded-full px-3.5 py-1.5 text-left type-caption-medium whitespace-nowrap transition-[color,background-color] duration-200 ease-out bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] text-[var(--label-secondary)] no-underline hover:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)] focus-visible:bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)] focus-visible:outline-none";
const SEARCH_RESULT_LINK_CLASS_NAME =
  "group -mx-3 grid rounded-[18px] px-3 py-2 transition-colors hover:bg-[var(--fill-quaternary)] focus-visible:bg-[var(--fill-quaternary)] focus-visible:outline-none";

type SearchSuggestionItem = {
  href: string;
  key: string;
  score: number;
  subtitle: string | null;
  title: string;
  typeLabel: string;
};

function formatSearchDate(value: string) {
  return new Intl.DateTimeFormat("ru", {
    day: "numeric",
    month: "short",
  }).format(new Date(value));
}

function hasResults(results: SearchResponsePayload | null) {
  return Boolean(results && results.totalCount > 0);
}

function buildSearchHref(query: string, full = false) {
  const searchParams = new URLSearchParams({ q: query });

  if (full) {
    searchParams.set("full", "1");
  }

  return `/search?${searchParams.toString()}`;
}

function formatSearchActionLabel(query: string) {
  const trimmedQuery = query.trim();
  const queryChars = Array.from(trimmedQuery);
  const displayQuery = queryChars.length > 15
    ? `${queryChars.slice(0, 15).join("").trimEnd()}…`
    : trimmedQuery;

  return `Искать «${displayQuery}»`;
}

function createSuggestionItems(results: SearchResponsePayload | null): SearchSuggestionItem[] {
  if (!results) {
    return [];
  }

  const topicItems = results.groups.topics.map((item) => ({
    href: item.href,
    key: `${item.entityType}:${item.entityId}`,
    score: item.score,
    subtitle: item.subtitle ?? null,
    title: item.title,
    typeLabel: "Подтема",
  }));
  const specialistItems = results.groups.specialists.map((item) => ({
    href: item.href,
    key: `specialist:${item.entityId}`,
    score: item.score,
    subtitle: [item.primaryApproach, ...item.workTopics].filter(Boolean).join(" · ") || null,
    title: item.displayName,
    typeLabel: "Психолог",
  }));
  const postItems = results.groups.posts.map((item) => ({
    href: item.href,
    key: `post:${item.entityId}`,
    score: item.score,
    subtitle: [item.topicLabel, item.subtopic, item.authorName].filter(Boolean).join(" · ") || item.excerpt,
    title: item.title,
    typeLabel: "Пост",
  }));
  const expertPostItems = results.groups.expertPosts.map((item) => ({
    href: item.href,
    key: `expert_post:${item.entityId}`,
    score: item.score,
    subtitle: [item.topicLabel, item.subtopic, item.authorName].filter(Boolean).join(" · ") || item.excerpt,
    title: item.title,
    typeLabel: "Материал специалиста",
  }));

  return [
    ...topicItems,
    ...specialistItems,
    ...postItems,
    ...expertPostItems,
  ]
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "ru"))
    .slice(0, SEARCH_PREVIEW_LIMIT);
}

function getDiscoveryRowCount(widths: number[], containerWidth: number) {
  if (widths.length === 0) {
    return 0;
  }

  let rowCount = 1;
  let currentRowWidth = 0;

  widths.forEach((width) => {
    if (currentRowWidth === 0) {
      currentRowWidth = width;
      return;
    }

    if (currentRowWidth + DISCOVERY_TAG_GAP_PX + width <= containerWidth + 0.5) {
      currentRowWidth += DISCOVERY_TAG_GAP_PX + width;
      return;
    }

    rowCount += 1;
    currentRowWidth = width;
  });

  return rowCount;
}

function getDiscoveryCollapsedVisibleCount({
  containerWidth,
  itemCount,
  itemWidths,
  moreButtonWidth,
}: {
  containerWidth: number;
  itemCount: number;
  itemWidths: number[];
  moreButtonWidth: number;
}) {
  if (
    containerWidth <= 0
    || moreButtonWidth <= 0
    || itemWidths.length !== itemCount
  ) {
    return Math.min(DISCOVERY_FALLBACK_VISIBLE_COUNT, itemCount);
  }

  if (getDiscoveryRowCount(itemWidths, containerWidth) <= DISCOVERY_COLLAPSED_MAX_ROWS) {
    return itemCount;
  }

  for (let count = itemCount - 1; count > 0; count -= 1) {
    const rowCount = getDiscoveryRowCount(
      [...itemWidths.slice(0, count), moreButtonWidth],
      containerWidth,
    );

    if (rowCount <= DISCOVERY_COLLAPSED_MAX_ROWS) {
      return count;
    }
  }

  return Math.min(1, itemCount);
}

function DiscoveryTag({
  children,
  onSelect,
}: {
  children: string;
  onSelect: (query: string) => void;
}) {
  return (
    <button
      type="button"
      className={DISCOVERY_TAG_CLASS_NAME}
      onClick={() => onSelect(children)}
    >
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}

function DiscoveryTagList({
  items,
  onSelectQuery,
  title,
}: {
  items: string[];
  onSelectQuery: (query: string) => void;
  title: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemMeasureRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const moreMeasureRef = useRef<HTMLSpanElement | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [collapsedVisibleCount, setCollapsedVisibleCount] = useState(
    DISCOVERY_FALLBACK_VISIBLE_COUNT,
  );
  const visibleCount = Math.min(collapsedVisibleCount, items.length);
  const hasOverflow = items.length > visibleCount;
  const visibleItems = isExpanded || !hasOverflow
    ? items
    : items.slice(0, visibleCount);

  useLayoutEffect(() => {
    const containerElement = containerRef.current;

    if (!containerElement) {
      return;
    }

    const measuredContainerElement = containerElement;

    function updateVisibleCount() {
      const nextVisibleCount = getDiscoveryCollapsedVisibleCount({
        containerWidth: measuredContainerElement.getBoundingClientRect().width,
        itemCount: items.length,
        itemWidths: itemMeasureRefs.current.map((element) =>
          element?.getBoundingClientRect().width ?? 0,
        ),
        moreButtonWidth: moreMeasureRef.current?.getBoundingClientRect().width ?? 0,
      });

      setCollapsedVisibleCount((currentVisibleCount) =>
        currentVisibleCount === nextVisibleCount
          ? currentVisibleCount
          : nextVisibleCount,
      );
    }

    updateVisibleCount();

    const resizeObserver = new ResizeObserver(updateVisibleCount);
    resizeObserver.observe(measuredContainerElement);

    return () => {
      resizeObserver.disconnect();
    };
  }, [items]);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className={`flex flex-wrap gap-2 ${
          isExpanded ? "" : "max-h-[72px] overflow-hidden"
        }`.trim()}
        role="group"
        aria-label={title}
      >
        {visibleItems.map((item) => (
          <DiscoveryTag key={item} onSelect={onSelectQuery}>
            {item}
          </DiscoveryTag>
        ))}

        {hasOverflow && !isExpanded ? (
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={`Показать остальные: ${title}`}
            className={`${DISCOVERY_TAG_CLASS_NAME} min-w-8 justify-center px-2`}
            onClick={() => setIsExpanded(true)}
          >
            <MoreIcon />
          </button>
        ) : null}
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap gap-2 opacity-0"
      >
        {items.map((item, index) => (
          <span
            key={item}
            ref={(element) => {
              itemMeasureRefs.current[index] = element;
            }}
            className={DISCOVERY_TAG_CLASS_NAME}
          >
            <span className="min-w-0 truncate">{item}</span>
          </span>
        ))}
        <span
          ref={moreMeasureRef}
          className={`${DISCOVERY_TAG_CLASS_NAME} min-w-8 justify-center px-2`}
        >
          <MoreIcon />
        </span>
      </div>
    </div>
  );
}

function DiscoverySection({
  items,
  onSelectQuery,
  title,
}: {
  items: string[];
  onSelectQuery: (query: string) => void;
  title: string;
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section className="grid gap-3">
      <h2 className="type-caption text-[var(--label-tertiary)]">
        {title}
      </h2>
      <DiscoveryTagList
        items={items}
        onSelectQuery={onSelectQuery}
        title={title}
      />
    </section>
  );
}

function DiscoveryState({ onSelectQuery }: { onSelectQuery: (query: string) => void }) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-6">
        <DiscoverySection
          title="Частые темы"
          items={SEARCH_DISCOVERY.commonTopics}
          onSelectQuery={onSelectQuery}
        />
        <DiscoverySection
          title="Психологи по направлениям"
          items={SEARCH_DISCOVERY.directions}
          onSelectQuery={onSelectQuery}
        />
      </div>
    </div>
  );
}

function CrisisNotice() {
  return (
    <div className="rounded-[18px] border border-[var(--danger)] bg-[var(--color-danger-soft)] px-4 py-3 text-[var(--label-primary)]">
      <p className="type-body">
        Похоже, вам может быть сейчас небезопасно. Если есть риск причинить себе
        вред, обратитесь за срочной помощью или к человеку рядом, которому
        доверяете.
      </p>
    </div>
  );
}

function EmptyState({ onSelectQuery }: { onSelectQuery: (query: string) => void }) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <h2 className="type-h3 text-[var(--label-primary)]">
          Ничего не нашли
        </h2>
        <p className="max-w-[560px] type-body text-[var(--label-secondary)]">
          Попробуйте другой запрос или выберите одну из тем ниже. Если не нашли
          подходящего обсуждения, можно написать свою тему.
        </p>
      </div>
      <Link
        href="/create-topic?returnTo=%2Fsearch"
        className={buttonClassName({
          className: "w-fit",
          variant: "primary",
        })}
      >
        Написать тему
      </Link>
      <DiscoverySection
        title="Частые темы"
        items={SEARCH_DISCOVERY.commonTopics}
        onSelectQuery={onSelectQuery}
      />
    </div>
  );
}

function ResultSection({
  children,
  contentClassName,
  title,
}: {
  children: React.ReactNode;
  contentClassName?: string;
  title: string;
}) {
  return (
    <section className="grid gap-2">
      <h2 className="px-4 type-caption-medium text-[var(--label-tertiary)]">
        {title}
      </h2>
      <div
        className={cn(
          "surface-elevated grid gap-0 rounded-[28px] px-2 py-3",
          contentClassName,
        )}
      >
        {children}
      </div>
    </section>
  );
}

function TopicResultItem({ item }: { item: SearchTopicResult }) {
  const detail = item.subtitle ?? item.description;

  return (
    <Link
      href={item.href}
      className="group grid gap-0.5 rounded-[16px] px-4 py-3 transition-colors hover:bg-[var(--fill-quaternary)] focus-visible:bg-[var(--fill-quaternary)] focus-visible:outline-none"
    >
      <span className="app-link-underline type-body-medium text-[var(--label-primary)] group-hover:underline">
        {item.title}
      </span>
      {detail ? (
        <span className="type-caption text-[var(--label-tertiary)]">
          {detail}
        </span>
      ) : null}
    </Link>
  );
}

function SpecialistResultItem({
  item,
  returnTo,
}: {
  item: SearchSpecialistResult;
  returnTo: string;
}) {
  return (
    <SpecialistCard
      specialist={item}
      returnTo={returnTo}
      surface="embedded"
    />
  );
}

function PostResultItem({ item }: { item: SearchPostResult }) {
  const meta = [
    item.topicLabel,
    item.subtopic,
    item.authorName,
    formatSearchDate(item.publishedAt),
  ].filter(Boolean);

  return (
    <Link
      href={item.href}
      className={`${SEARCH_RESULT_LINK_CLASS_NAME} gap-1`}
    >
      <p className="type-caption text-[var(--label-tertiary)]">
        {meta.join(" · ")}
      </p>
      <h3 className="app-link-underline line-clamp-1 type-body-medium text-[var(--label-primary)] group-hover:underline">
        {item.title}
      </h3>
      <p className="line-clamp-2 type-caption text-[var(--label-secondary)]">
        {item.excerpt}
      </p>
    </Link>
  );
}

function SearchResults({
  onShowAll,
  query,
  results,
}: {
  onShowAll: () => void;
  query: string;
  results: SearchResponsePayload;
}) {
  const { expertPosts, posts, specialists, topics } = results.groups;
  const searchReturnTo = buildSearchHref(query);

  return (
    <div className="grid gap-5 pt-6">
      {results.isCrisisQuery ? <CrisisNotice /> : null}
      {topics.length > 0 ? (
        <ResultSection title="Темы" contentClassName="py-2">
          {topics.map((item) => <TopicResultItem key={item.entityId} item={item} />)}
        </ResultSection>
      ) : null}
      {specialists.length > 0 ? (
        <ResultSection title="Специалисты" contentClassName="p-0 min-[480px]:p-0">
          {specialists.map((item) => (
            <SpecialistResultItem
              key={item.entityId}
              item={item}
              returnTo={searchReturnTo}
            />
          ))}
        </ResultSection>
      ) : null}
      {posts.length > 0 ? (
        <ResultSection title="Посты">
          {posts.map((item) => <PostResultItem key={item.entityId} item={item} />)}
        </ResultSection>
      ) : null}
      {expertPosts.length > 0 ? (
        <ResultSection title="Материалы специалистов">
          {expertPosts.map((item) => <PostResultItem key={item.entityId} item={item} />)}
        </ResultSection>
      ) : null}
      {results.totalCount > topics.length + specialists.length + posts.length + expertPosts.length ? (
        <Link
          href={buildSearchHref(query, true)}
          onClick={onShowAll}
          className="app-link-underline w-fit type-body-medium text-[var(--accent-primary)]"
        >
          Показать все результаты
        </Link>
      ) : null}
    </div>
  );
}

function SearchSuggestionsDropdown({
  error,
  isLoading,
  onSubmitSearch,
  query,
  results,
}: {
  error: string | null;
  isLoading: boolean;
  onSubmitSearch: () => void;
  query: string;
  results: SearchResponsePayload | null;
}) {
  const items = createSuggestionItems(results);
  const hasResolvedEmptyState = Boolean(results) && items.length === 0;

  return (
    <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-[20px] bg-[var(--background-elevated)] shadow-[var(--shadow-overlay)]">
      <div className="grid p-2">
        {isLoading ? (
          <div className="flex items-center gap-2 px-3 py-2 type-caption text-[var(--label-tertiary)]">
            <Spinner color="current" size="sm" />
            <span>Ищем…</span>
          </div>
        ) : null}
        {!isLoading && error ? (
          <p className="px-3 py-2 type-caption text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        {!isLoading && !error ? items.map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className="grid gap-0.5 rounded-[14px] px-3 py-2 text-left no-underline transition-colors hover:bg-[var(--fill-quaternary)] focus-visible:bg-[var(--fill-quaternary)] focus-visible:outline-none"
          >
            <span className="type-caption text-[var(--label-tertiary)]">
              {item.typeLabel}
            </span>
            <span className="line-clamp-1 type-body-medium text-[var(--label-primary)]">
              {item.title}
            </span>
            {item.subtitle ? (
              <span className="line-clamp-1 type-caption text-[var(--label-secondary)]">
                {item.subtitle}
              </span>
            ) : null}
          </Link>
        )) : null}
        {!isLoading && !error && hasResolvedEmptyState ? (
          <p className="px-3 py-2 type-caption text-[var(--label-tertiary)]">
            Ничего не нашли
          </p>
        ) : null}
      </div>
      <div className="bg-[var(--background-elevated)] p-2">
        <Button
          className="w-full"
          size="s"
          variant="primary"
          onPress={onSubmitSearch}
        >
          {formatSearchActionLabel(query)}
        </Button>
      </div>
    </div>
  );
}

type SearchPageContentProps = {
  initialFullResults?: boolean;
  initialQuery?: string;
};

export function SearchPageContent({
  initialFullResults = false,
  initialQuery = "",
}: SearchPageContentProps) {
  const router = useRouter();
  const [isFullResults, setIsFullResults] = useState(initialFullResults);
  const [query, setQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(() => (
    initialQuery.trim().length >= 2 ? initialQuery : ""
  ));
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [results, setResults] = useState<SearchResponsePayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestionResults, setSuggestionResults] = useState<SearchResponsePayload | null>(null);
  const [isSuggestionsLoading, setIsSuggestionsLoading] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timeoutId);
  }, [query]);

  const normalizedInputQuery = useMemo(() => query.trim(), [query]);
  const normalizedSubmittedQuery = useMemo(() => submittedQuery.trim(), [submittedQuery]);
  const normalizedSuggestionQuery = useMemo(() => debouncedQuery.trim(), [debouncedQuery]);

  useEffect(() => {
    if (normalizedSubmittedQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const searchParams = new URLSearchParams({
      limit: isFullResults ? "20" : "6",
      q: normalizedSubmittedQuery,
      type: "all",
    });

    const loadingTimeoutId = window.setTimeout(() => {
      setIsLoading(true);
      setError(null);
    }, 0);

    fetch(`/api/search?${searchParams.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as SearchResponsePayload | null;

        if (!response.ok || !payload) {
          throw new Error("Не удалось выполнить поиск.");
        }

        setResults(payload);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return;
        }

        setError("Поиск сейчас недоступен. Попробуйте ещё раз.");
        setResults(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => {
      window.clearTimeout(loadingTimeoutId);
      controller.abort();
    };
  }, [isFullResults, normalizedSubmittedQuery]);

  useEffect(() => {
    if (!isSuggestionsOpen || normalizedSuggestionQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const searchParams = new URLSearchParams({
      limit: String(SEARCH_PREVIEW_LIMIT),
      q: normalizedSuggestionQuery,
      type: "all",
    });

    const loadingTimeoutId = window.setTimeout(() => {
      setIsSuggestionsLoading(true);
      setSuggestionError(null);
    }, 0);

    fetch(`/api/search?${searchParams.toString()}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as SearchResponsePayload | null;

        if (!response.ok || !payload) {
          throw new Error("Не удалось выполнить поиск.");
        }

        setSuggestionResults(payload);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === "AbortError") {
          return;
        }

        setSuggestionError("Подсказки сейчас недоступны.");
        setSuggestionResults(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsSuggestionsLoading(false);
        }
      });

    return () => {
      window.clearTimeout(loadingTimeoutId);
      controller.abort();
    };
  }, [isSuggestionsOpen, normalizedSuggestionQuery]);

  function clearSearch() {
    setIsFullResults(false);
    setQuery("");
    setSubmittedQuery("");
    setDebouncedQuery("");
    setResults(null);
    setError(null);
    setIsLoading(false);
    setSuggestionResults(null);
    setSuggestionError(null);
    setIsSuggestionsLoading(false);
    setIsSuggestionsOpen(false);
    router.replace("/search", { scroll: false });
  }

  function submitSearch(rawQuery = query, full = false) {
    const nextQuery = rawQuery.trim();

    if (nextQuery.length < 2) {
      clearSearch();
      return;
    }

    setIsFullResults(full);
    setQuery(nextQuery);
    setSubmittedQuery(nextQuery);
    setDebouncedQuery(nextQuery);
    setSuggestionResults(null);
    setSuggestionError(null);
    setIsSuggestionsLoading(false);
    setIsSuggestionsOpen(false);
    router.push(buildSearchHref(nextQuery, full), { scroll: false });
  }

  function handleQueryChange(nextQuery: string) {
    setIsFullResults(false);
    setQuery(nextQuery);

    if (nextQuery.trim().length === 0) {
      clearSearch();
      return;
    }

    if (nextQuery.trim() !== normalizedSubmittedQuery) {
      setSubmittedQuery("");
      setResults(null);
      setError(null);
      setIsSuggestionsOpen(nextQuery.trim().length >= 2);
    }
  }

  const shouldShowSuggestions = (
    isSuggestionsOpen
    && normalizedInputQuery.length >= 2
    && normalizedInputQuery !== normalizedSubmittedQuery
  );
  const shouldShowDefaultState = normalizedSubmittedQuery.length < 2;
  const areSuggestionsPending = (
    isSuggestionsLoading
    || (shouldShowSuggestions && normalizedSuggestionQuery !== normalizedInputQuery)
  );

  return (
    <div className="grid gap-0 pb-6 min-[480px]:pb-8">
      <section className="surface-elevated relative rounded-[28px] p-6">
        <div
          className="relative z-20"
          onBlurCapture={(event) => {
            const nextTarget = event.relatedTarget;

            if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
              setIsSuggestionsOpen(false);
            }
          }}
        >
          <HeroSearchField
            aria-label="Поиск"
            className="relative z-10 w-full border-0 bg-transparent p-0 shadow-none outline-none ring-0 focus-within:border-0 focus-within:shadow-none focus-within:outline-none"
            fullWidth
            value={query}
            onChange={handleQueryChange}
          >
            <HeroSearchField.Group
              className="search-page-field-group h-12 min-h-12 w-full cursor-text"
              onMouseDown={(event) => {
                const target = event.target;

                if (
                  target instanceof Element
                  && (target.closest("button") || target.closest("input"))
                ) {
                  return;
                }

                event.preventDefault();
                event.currentTarget.querySelector("input")?.focus();
              }}
            >
              <SearchIcon className="h-5 w-5 flex-none text-[var(--label-tertiary)]" />
              <HeroSearchField.Input
                aria-label="Поиск"
                placeholder="Поиск по историям, темам, психологам"
                onFocus={() => {
                  if (normalizedInputQuery.length >= 2 && normalizedInputQuery !== normalizedSubmittedQuery) {
                    setIsSuggestionsOpen(true);
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    submitSearch();
                  }

                  if (event.key === "Escape") {
                    setIsSuggestionsOpen(false);
                  }
                }}
              />
              <HeroSearchField.ClearButton
                aria-label="Очистить поиск"
                onPress={clearSearch}
              />
            </HeroSearchField.Group>
          </HeroSearchField>
          {shouldShowSuggestions ? (
            <SearchSuggestionsDropdown
              error={suggestionError}
              isLoading={areSuggestionsPending}
              query={query}
              results={suggestionResults}
              onSubmitSearch={() => submitSearch()}
            />
          ) : null}
        </div>
      </section>

      {shouldShowDefaultState ? (
        <section className="surface-elevated mt-3 rounded-[28px] p-6">
          <DiscoveryState onSelectQuery={(nextQuery) => submitSearch(nextQuery)} />
        </section>
      ) : null}
      {isLoading ? (
        <section className="surface-elevated mt-3 rounded-[28px] p-6">
          <div className="flex items-center gap-2 type-body text-[var(--label-tertiary)]">
            <Spinner color="current" size="sm" />
            <span>Ищем…</span>
          </div>
        </section>
      ) : null}
      {error ? (
        <section className="surface-elevated mt-3 rounded-[28px] p-6">
          <div className="type-body text-[var(--danger)]">
            {error}
          </div>
        </section>
      ) : null}
      {!isLoading && !error && normalizedSubmittedQuery.length >= 2 && results && hasResults(results) ? (
        <SearchResults
          query={normalizedSubmittedQuery}
          results={results}
          onShowAll={() => setIsFullResults(true)}
        />
      ) : null}
      {!isLoading && !error && normalizedSubmittedQuery.length >= 2 && results && !hasResults(results) ? (
        <section className="surface-elevated mt-3 rounded-[28px] p-6">
          <EmptyState onSelectQuery={(nextQuery) => submitSearch(nextQuery)} />
        </section>
      ) : null}
    </div>
  );
}
