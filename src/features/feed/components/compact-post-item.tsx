import Image from "next/image";
import { AuthorInline } from "@/components/ui/author-inline";
import { buildPublicProfilePath } from "@/features/auth/lib/profile";
import type {
  PostMenuActionId,
  PostMenuActionPayload,
} from "@/features/feed/constants/post-menu";
import { PostMoreMenu } from "@/features/feed/components/post-more-menu";
import { IntentBadge } from "@/features/feed/components/intent-badge";
import { PostActions } from "@/features/feed/components/post-actions";
import { getPostBodyText } from "@/features/feed/lib/post-detail";
import type { Post } from "@/features/feed/types";

type CompactPostItemProps = {
  post: Post;
  onToggleBookmark: (postId: Post["id"]) => void;
  onToggleLike: (postId: Post["id"], liked: boolean) => void;
  onPostMenuAction: (
    actionId: PostMenuActionId,
    postId: Post["id"],
    payload?: PostMenuActionPayload,
  ) => Promise<void> | void;
  postHref?: string;
};

export function CompactPostItem({
  post,
  onToggleBookmark,
  onToggleLike,
  onPostMenuAction,
  postHref,
}: CompactPostItemProps) {
  const authorProfileHref = post.author.id
    ? buildPublicProfilePath({
        displayName: post.author.name,
        id: post.author.id,
      })
    : null;
  const bodyText = post.author.role === "specialist"
    ? post.content.excerpt
    : getPostBodyText(post);
  const mediaImage = post.media?.type === "image" ? post.media : null;

  return (
    <div className="pointer-events-none grid gap-3">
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
          afterMeta={(
            <span className="inline-flex items-center self-center">
              <IntentBadge authorRole={post.author.role} intent={post.intent} />
            </span>
          )}
        />
        <PostMoreMenu post={post} onAction={onPostMenuAction} />
      </div>

      <div className="grid gap-3 min-[480px]:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className="flex flex-col gap-2 px-0.5">
            <h3 className="app-link-underline type-h3 pointer-events-auto w-fit max-w-full font-semibold text-label-primary">
              {post.content.title}
            </h3>

            <p className="line-clamp-2 type-body text-label-primary">
              {bodyText}
            </p>
          </div>
        </div>

        {mediaImage ? (
          <div className="surface-secondary hidden min-h-[104px] w-[200px] flex-none self-stretch overflow-hidden rounded-2xl min-[480px]:block">
            <Image
              src={mediaImage.src}
              alt={mediaImage.alt ?? "Изображение в посте"}
              width={264}
              height={336}
              unoptimized
              className="surface-secondary h-full w-full object-cover"
            />
          </div>
        ) : null}
      </div>

      <PostActions
        post={post}
        postHref={postHref}
        onToggleBookmark={onToggleBookmark}
        onToggleLike={onToggleLike}
        className="relative z-10 flex flex-wrap items-center gap-2 pt-1"
      />
    </div>
  );
}
