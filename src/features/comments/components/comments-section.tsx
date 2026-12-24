"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuthRequiredAction } from "@/features/auth/hooks/use-auth-required-action";
import { CommentsComposer } from "@/features/comments/components/comments-composer";
import { CommentsHeader } from "@/features/comments/components/comments-header";
import { CommentList } from "@/features/comments/components/comment-list";
import { useComments } from "@/features/comments/hooks/use-comments";

type CommentsSectionProps = {
  pageId: string;
  highlightedCommentId?: string | null;
  highlightedCommentIds?: string[];
  onTotalCountChange?: (totalCount: number) => void;
  readOnly?: boolean;
  showReadOnlyActions?: boolean;
  showReadOnlyMenu?: boolean;
};

const COMMENTS_AUTH_MODAL_TITLE = "Войдите, чтобы оставлять комментарии";
const EMPTY_HIGHLIGHTED_COMMENT_IDS: string[] = [];

function CommentsComposerSkeleton() {
  return (
    <div className="flex w-full min-w-0 flex-col gap-3" aria-hidden="true">
      <div className="comment-editor-shell relative w-full overflow-hidden rounded-[16px]">
        <div className="flex min-h-[72px] flex-col gap-3 px-4 pb-2 pt-3">
          <div className="comment-skeleton h-6 w-40 rounded-full" />
          <div className="comment-skeleton h-5 w-28 rounded-full" />
        </div>
      </div>
    </div>
  );
}

function CommentItemSkeleton() {
  return (
    <article className="flex gap-3" aria-hidden="true">
      <div className="comment-skeleton h-10 w-10 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex items-center gap-2">
          <div className="comment-skeleton h-5 w-28 rounded-full" />
          <div className="comment-skeleton h-4 w-20 rounded-full" />
        </div>
        <div className="mt-3 space-y-2">
          <div className="comment-skeleton h-5 w-full rounded-full" />
          <div className="comment-skeleton h-5 w-[82%] rounded-full" />
          <div className="comment-skeleton h-5 w-[56%] rounded-full" />
        </div>
        <div className="mt-4 flex items-center gap-2">
          <div className="comment-skeleton h-9 w-9 rounded-full" />
          <div className="comment-skeleton h-9 w-9 rounded-full" />
          <div className="comment-skeleton h-9 w-9 rounded-full" />
        </div>
      </div>
    </article>
  );
}

function CommentsListSkeleton() {
  return (
    <div className="flex flex-col gap-6 py-1" aria-hidden="true">
      <CommentItemSkeleton />
      <CommentItemSkeleton />
      <CommentItemSkeleton />
    </div>
  );
}

export function CommentsSection({
  pageId,
  highlightedCommentId = null,
  highlightedCommentIds = EMPTY_HIGHLIGHTED_COMMENT_IDS,
  onTotalCountChange,
  readOnly = false,
  showReadOnlyActions = false,
  showReadOnlyMenu = false,
}: CommentsSectionProps) {
  const { isAuthenticated, openAuthModal, runIfAuthorized } = useAuthRequiredAction();
  const highlightedCommentIdsFromProps = useMemo(
    () => (
      highlightedCommentIds.length > 0
        ? highlightedCommentIds
        : highlightedCommentId
          ? [highlightedCommentId]
          : []
    ),
    [highlightedCommentId, highlightedCommentIds],
  );
  const highlightedCommentIdsKey = highlightedCommentIdsFromProps.join("|");
  const [dismissedHighlightedCommentIdsKey, setDismissedHighlightedCommentIdsKey] = useState<
    string | null
  >(null);
  const activeHighlightedCommentIds =
    highlightedCommentIdsKey && dismissedHighlightedCommentIdsKey !== highlightedCommentIdsKey
      ? highlightedCommentIdsFromProps
      : EMPTY_HIGHLIGHTED_COMMENT_IDS;
  const {
    blockCommentAuthor,
    data,
    dismissFeedback,
    deleteComment,
    editComment,
    error,
    feedback,
    reportComment,
    setSort,
    sort,
    status,
    submitComment,
    submittingTarget,
    voteComment,
  } = useComments(pageId);
  const isInitialLoading = status === "loading" && !data;

  const canPost = data?.capabilities.canPost ?? false;
  const postDisabledReason = data?.capabilities.postDisabledReason ?? null;
  const viewerIsAuthenticated = data?.viewer.isAuthenticated ?? isAuthenticated;
  const submitDisabled = viewerIsAuthenticated ? !canPost : false;
  const composerDisabledReason = viewerIsAuthenticated ? postDisabledReason : null;
  const openCommentsAuthModal = () => {
    openAuthModal({ methodTitle: COMMENTS_AUTH_MODAL_TITLE });
  };

  useEffect(() => {
    if (activeHighlightedCommentIds.length === 0 || !data) {
      return;
    }

    const firstHighlightedCommentId = activeHighlightedCommentIds[0];
    let attempts = 0;
    const maxAttempts = 8;
    let highlightTimeoutId: number | null = null;

    const scrollToHighlightedComment = () => {
      if (!firstHighlightedCommentId) {
        return;
      }

      const commentElement = document.querySelector<HTMLElement>(
        `[data-comment-id="${firstHighlightedCommentId}"]`,
      );

      if (!commentElement) {
        attempts += 1;

        if (attempts < maxAttempts) {
          window.setTimeout(scrollToHighlightedComment, 150);
        }

        return;
      }

      commentElement.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });

      highlightTimeoutId = window.setTimeout(() => {
        setDismissedHighlightedCommentIdsKey(highlightedCommentIdsKey);
      }, 2500);
    };

    scrollToHighlightedComment();

    return () => {
      if (highlightTimeoutId !== null) {
        window.clearTimeout(highlightTimeoutId);
      }
    };
  }, [activeHighlightedCommentIds, data, highlightedCommentIdsKey]);

  useEffect(() => {
    if (!data) {
      return;
    }

    onTotalCountChange?.(data.totalCount);
  }, [data, onTotalCountChange]);

  return (
    <section className="flex w-full flex-col gap-6">
      <div className="comments-top flex flex-col gap-4">
        <CommentsHeader
          totalCount={data?.totalCount ?? 0}
          sort={sort}
          onSortChange={setSort}
        />

        {isInitialLoading ? <CommentsComposerSkeleton /> : null}

        {data && !readOnly ? (
          <CommentsComposer
            viewer={data.viewer}
            placeholder="Введите комментарий..."
            submitLabel="Отправить"
            submitDisabled={submitDisabled}
            editorDisabled={submitDisabled}
            disabledReason={composerDisabledReason}
            submitting={submittingTarget === "root"}
            onSubmit={(body) =>
              runIfAuthorized(
                () => submitComment({ pageId, body }),
                undefined,
                { methodTitle: COMMENTS_AUTH_MODAL_TITLE },
              ).then((result) => (typeof result === "boolean" ? result : false))
            }
          />
        ) : null}

        {feedback ? (
          <button
            type="button"
            className={`type-caption-small w-fit rounded-full px-3 py-1 ${
              feedback.kind === "error"
                ? "bg-[var(--color-danger-soft)] text-[var(--accent-like)]"
                : "bg-[var(--fill-quaternary)] text-[var(--label-secondary)]"
            }`.trim()}
            onClick={dismissFeedback}
          >
            {feedback.message}
          </button>
        ) : null}
      </div>

      <div className="comments flex flex-col gap-6">
        {isInitialLoading ? <CommentsListSkeleton /> : null}

        {data && data.comments.length > 0 ? (
          <CommentList
            comments={data.comments}
            viewer={data.viewer}
            canPostReply={readOnly ? false : data.capabilities.canReply}
            postDisabledReason={postDisabledReason}
            isViewerAuthenticated={viewerIsAuthenticated}
            onRequireAuth={openCommentsAuthModal}
            submittingTarget={submittingTarget}
            onSubmitReply={(body, parentId) =>
              runIfAuthorized(
                () =>
                  submitComment({
                    pageId,
                    body,
                    parentId,
                  }),
                undefined,
                { methodTitle: COMMENTS_AUTH_MODAL_TITLE },
              ).then((result) => (typeof result === "boolean" ? result : false))
            }
            onDeleteComment={(commentId) =>
              runIfAuthorized(() => deleteComment(commentId)).then(() => undefined)
            }
            onEditComment={(commentId, body) =>
              runIfAuthorized(() => editComment(commentId, body)).then((result) =>
                typeof result === "boolean" ? result : false,
              )
            }
            onVote={(commentId, type) => {
              void runIfAuthorized(() => voteComment(commentId, type));
            }}
            onBlock={blockCommentAuthor}
            onReport={(commentId, payload) =>
              runIfAuthorized(
                () => reportComment(commentId, payload),
                undefined,
                { methodTitle: "Войдите, чтобы отправить жалобу" },
              ).then(() => undefined)
            }
            highlightedCommentIds={activeHighlightedCommentIds}
            readOnlyLike={readOnly}
            showActions={readOnly ? showReadOnlyActions : true}
            showMenu={readOnly ? showReadOnlyMenu : true}
            showReplyAction={!readOnly}
          />
        ) : null}

        {error && status === "error" ? (
          <div className="border-separator rounded-[20px] border px-4 py-4">
            <p className="type-caption-medium text-label-primary">
              Не удалось загрузить комментарии.
            </p>
            <p className="type-caption text-label-secondary mt-1">
              Комментарии временно недоступны. Попробуйте обновить страницу позже.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
