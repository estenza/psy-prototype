"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AuthorInline } from "@/components/ui/author-inline";
import { PostHeartIcon } from "@/components/ui/icons";
import { buildPublicProfilePath } from "@/features/auth/lib/profile";
import { PostActions } from "@/features/feed/components/post-actions";
import { CommentRichContent } from "@/features/comments/components/comment-rich-content";
import { PostTableOfContents } from "@/features/feed/components/post-table-of-contents";
import type {
  PostMenuActionId,
  PostMenuActionPayload,
} from "@/features/feed/constants/post-menu";
import { IntentBadge } from "@/features/feed/components/intent-badge";
import { PostExpandToggle } from "@/features/feed/components/post-expand-toggle";
import { PostMoreMenu } from "@/features/feed/components/post-more-menu";
import { getPostFullBodyText } from "@/features/feed/lib/post-detail";
import type { PostTableOfContentsItem } from "@/features/feed/lib/post-table-of-contents";
import type { Post } from "@/features/feed/types";

const POST_CARD_PREVIEW_LENGTH = 630;

type CardPostItemProps = {
  post: Post;
  blockPointerEvents?: boolean;
  bodyHtml?: string | null;
  headingIdPrefix?: string;
  leadText?: string | null;
  mediaClassName?: string;
  menuSlot?: ReactNode;
  showReadOnlyLikeCounter?: boolean;
  showActions?: boolean;
  showExpandControl?: boolean;
  showFullBody?: boolean;
  showMenu?: boolean;
  showTitleUnderline?: boolean;
  tableOfContentsItems?: PostTableOfContentsItem[];
  useExcerptAsBody?: boolean;
  onToggleBookmark: (postId: Post["id"]) => void;
  onToggleLike: (postId: Post["id"], liked: boolean) => void;
  onPostMenuAction: (
    actionId: PostMenuActionId,
    postId: Post["id"],
    payload?: PostMenuActionPayload,
  ) => Promise<void> | void;
  postHref?: string;
};

function buildPostCardPreviewText(text: string) {
  const normalizedText = text.replace(/\s+/g, " ").trim();

  if (normalizedText.length <= POST_CARD_PREVIEW_LENGTH) {
    return normalizedText;
  }

  const slicedText = normalizedText.slice(0, POST_CARD_PREVIEW_LENGTH - 1).trimEnd();
  const lastWhitespaceIndex = slicedText.search(/\s+\S*$/);
  const readableCut =
    lastWhitespaceIndex > Math.floor(POST_CARD_PREVIEW_LENGTH * 0.72)
      ? slicedText.slice(0, lastWhitespaceIndex).trimEnd()
      : slicedText;

  return `${readableCut}…`;
}

export function CardPostItem({
  post,
  blockPointerEvents = true,
  bodyHtml = null,
  headingIdPrefix,
  leadText = null,
  mediaClassName = "",
  menuSlot,
  showReadOnlyLikeCounter = false,
  showActions = true,
  showExpandControl = false,
  showFullBody = true,
  showMenu = true,
  showTitleUnderline = true,
  tableOfContentsItems = [],
  useExcerptAsBody = false,
  onToggleBookmark,
  onToggleLike,
  onPostMenuAction,
  postHref,
}: CardPostItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const shouldShowIntentBadge = post.author.role !== "specialist" && post.intent !== "discussion";
  const fullBodyText = useMemo(() => getPostFullBodyText(post), [post]);
  const bodyText = useExcerptAsBody
    ? post.content.excerpt
    : fullBodyText || post.content.excerpt;
  const previewText = useMemo(
    () => buildPostCardPreviewText(bodyText),
    [bodyText],
  );
  const normalizedFullBodyText = bodyText.replace(/\s+/g, " ").trim();
  const normalizedPreviewText = previewText.replace(/\s+/g, " ").trim();
  const canExpand =
    showExpandControl &&
    showFullBody &&
    !useExcerptAsBody &&
    normalizedFullBodyText.length > normalizedPreviewText.length &&
    normalizedFullBodyText !== normalizedPreviewText;
  const isBodyExpanded = isExpanded && canExpand;
  const displayedBodyText = isBodyExpanded ? bodyText : previewText;
  const shouldRenderRichBody = Boolean(bodyHtml && showFullBody);
  const shouldClampRichBody = Boolean(shouldRenderRichBody && showExpandControl && canExpand && !isBodyExpanded);
  const mediaElement = post.media?.type === "image" ? (
    <div className={`surface-secondary overflow-hidden rounded-2xl ${mediaClassName}`.trim()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={post.media.src}
        alt={post.media.alt ?? "Изображение в посте"}
        className="surface-secondary block h-auto w-full"
      />
    </div>
  ) : null;
  const shouldShowMediaBeforeBody = Boolean(
    mediaElement && post.author.role === "specialist" && showFullBody,
  );
  const authorProfileHref = post.author.id
    ? buildPublicProfilePath({
        displayName: post.author.name,
        id: post.author.id,
      })
    : null;

  return (
    <div className={`${blockPointerEvents ? "pointer-events-none" : ""} flex flex-col gap-4`.trim()}>
      <div className="flex items-center justify-between gap-2">
        <AuthorInline
          avatarUrl={post.author.avatarUrl}
          handle={post.author.name}
          id={post.author.id ?? null}
          name={post.author.name}
          meta={post.activity.publishedAtLabel}
          compactMeta={post.activity.compactPublishedAtLabel}
          caption={post.author.role === "specialist" ? "Психолог" : undefined}
          profileHref={authorProfileHref}
          role={post.author.role}
          specialistStatus={post.author.specialistStatus}
          className="min-w-0 flex-1"
          metaRowClassName="flex min-h-9 min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5"
          nameStackClassName="grid min-w-0 gap-0"
          nameMetaLineClassName="flex min-w-0 items-center gap-x-2"
        />
        {showMenu ? menuSlot ?? <PostMoreMenu post={post} onAction={onPostMenuAction} /> : null}
      </div>

      {shouldShowIntentBadge ? (
        <div className="flex flex-wrap items-center gap-2">
          <IntentBadge authorRole={post.author.role} intent={post.intent} />
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 px-0.5">
          <h3 className={`${showTitleUnderline ? "app-link-underline " : ""}type-h3 pointer-events-auto w-fit max-w-full font-semibold text-label-primary`}>
            {post.content.title}
          </h3>

          {leadText?.trim() ? (
            <p className="type-body pointer-events-auto text-label-primary">
              {leadText.trim()}
            </p>
          ) : null}
        </div>

        {shouldShowMediaBeforeBody ? (
          <div className="pt-1">
            {mediaElement}
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          {tableOfContentsItems.length > 0 ? (
            <div className="pointer-events-auto pt-2">
              <PostTableOfContents items={tableOfContentsItems} />
            </div>
          ) : null}

          {shouldRenderRichBody && bodyHtml ? (
            <div className={`pointer-events-auto px-0.5 ${
              tableOfContentsItems.length > 0 ? "mt-4" : ""
            }`.trim()}
            >
              <CommentRichContent
                headingIdPrefix={headingIdPrefix}
                html={bodyHtml}
                isClamped={shouldClampRichBody}
              />
            </div>
          ) : (
            <p className="type-body pointer-events-auto px-0.5 text-label-primary">
              {displayedBodyText}
            </p>
          )}

          {canExpand ? (
            <div className="px-0.5">
              <PostExpandToggle
                isExpanded={isExpanded}
                onToggle={() => setIsExpanded((current) => !current)}
              />
            </div>
          ) : null}
        </div>
      </div>

      {shouldShowMediaBeforeBody ? null : mediaElement}

      {showActions ? (
        <PostActions
          post={post}
          postHref={postHref}
          onToggleBookmark={onToggleBookmark}
          onToggleLike={onToggleLike}
          className="relative z-10 flex flex-wrap items-center gap-2 pt-1"
        />
      ) : showReadOnlyLikeCounter ? (
        <div
          className="type-caption inline-flex min-h-7 w-fit items-center gap-1 text-[var(--label-secondary)]"
          aria-label={`Нравится: ${post.stats.likes}`}
        >
          <span className="flex h-5 w-5 flex-none items-center justify-center">
            <PostHeartIcon filled={false} />
          </span>
          <span className="flex items-center leading-5">{post.stats.likes}</span>
        </div>
      ) : null}
    </div>
  );
}
