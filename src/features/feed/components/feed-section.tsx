"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-styles";
import { ContentPlaceholder } from "@/components/ui/content-placeholder";
import { FeedToolbar } from "@/features/feed/components/feed-toolbar";
import { PostFeedItem } from "@/features/feed/components/post-feed-item";
import { useFeed } from "@/features/feed/hooks/use-feed";
import { isInteractivePostCardTarget } from "@/features/feed/lib/post-card-navigation";
import type { FeedPageInfo, Post } from "@/features/feed/types";

type FeedSectionProps = {
  initialPageInfo?: FeedPageInfo;
  initialPosts: Post[];
  serverError?: boolean;
};

export function FeedSection({
  initialPageInfo,
  initialPosts,
  serverError = false,
}: FeedSectionProps) {
  const router = useRouter();
  const {
    activeTopic,
    feed,
    feedScope,
    handlePostMenuAction,
    highlightedPostId,
    isLoadingMore,
    loadMorePosts,
    pageInfo,
    setActiveTopic,
    setFeedScope,
    sortMode,
    setSortMode,
    viewMode,
    setViewMode,
    toggleBookmark,
    toggleLike,
  } = useFeed({ initialPageInfo, initialPosts });
  const emptyTitle = feedScope === "following"
    ? "В подписках пока пусто"
    : activeTopic === "all"
      ? "Пока никто ничего не запостил :("
      : "Пока здесь пусто";
  const emptyDescription = feedScope === "following"
    ? "Подпишитесь на авторов, и их публикации появятся здесь"
    : activeTopic === "all"
      ? "Напишите первый пост, и он сразу появится в ленте"
      : "В этой теме ещё нет публикаций. Можно выбрать другую тему, вернуться к общей ленте или написать первый пост.";
  const emptyAction = feedScope === "all" && activeTopic === "all" ? (
    <Link
      href="/create-topic?returnTo=%2F"
      className={buttonClassName({
        className: "type-caption-medium h-11 px-6",
        variant: "primary",
      })}
    >
      Написать
    </Link>
  ) : null;

  return (
    <section className="mx-auto w-full min-w-0 max-w-[var(--app-shell-primary-column-width)]">
      <FeedToolbar
        activeTopic={activeTopic}
        feedScope={feedScope}
        sortMode={sortMode}
        viewMode={viewMode}
        onFeedScopeChange={setFeedScope}
        onTopicChange={setActiveTopic}
        onSortModeChange={setSortMode}
        onViewModeChange={setViewMode}
      />

      <div className="px-0 min-[480px]:pb-12">
        <div className="space-y-2 min-[480px]:space-y-3 min-[480px]:space-y-4">
          {serverError ? (
            <ContentPlaceholder
              title="Не получилось загрузить публикации"
              description="Попробуйте ещё раз"
              action={(
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => router.refresh()}
                  className="type-caption-medium px-6"
                >
                  Попробовать снова
                </Button>
              )}
            />
          ) : feed.length > 0 ? (
            feed.map((post) => {
              const isHighlighted = post.id === highlightedPostId;

              return (
                <article
                  key={post.id}
                  className="group relative cursor-pointer"
                  role="link"
                  tabIndex={0}
                  aria-label={post.content.title}
                  onClick={(event) => {
                    if (isInteractivePostCardTarget(event.target, event.currentTarget)) {
                      return;
                    }

                    router.push(`/posts/${post.id}`);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" && event.key !== " ") {
                      return;
                    }

                    if (isInteractivePostCardTarget(event.target, event.currentTarget)) {
                      return;
                    }

                    event.preventDefault();
                    router.push(`/posts/${post.id}`);
                  }}
                >
                  <div
                    className={`surface-card feed-card-surface relative p-4 min-[480px]:p-6 ${
                      isHighlighted ? "feed-post-flash" : ""
                    }`}
                  >
                    <PostFeedItem
                      onPostMenuAction={handlePostMenuAction}
                      post={post}
                      viewMode={viewMode}
                      onToggleBookmark={toggleBookmark}
                      onToggleLike={toggleLike}
                    />
                  </div>
                </article>
              );
            })
          ) : (
            <ContentPlaceholder
              title={emptyTitle}
              description={emptyDescription}
              action={emptyAction}
              mobilePageCentered
            />
          )}

          {pageInfo?.hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isLoadingMore}
                isLoading={isLoadingMore}
                onClick={loadMorePosts}
                className="type-caption-medium px-6 disabled:cursor-wait disabled:opacity-70"
              >
                Показать еще
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
