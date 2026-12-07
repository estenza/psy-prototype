import type { PostIntent, PostTopic } from "@/types/post-taxonomy";
import type { UserSummary } from "@/types/user";
import type {
  POST_CONTENT_TYPES,
  POST_MUTATION_SOURCES,
  POST_ROUTE_ERROR_CODES,
} from "@/features/feed/constants/post-mutation";

export type Post = {
  id: string;
  createdAt: Date;
  intent: PostIntent;
  topic?: PostTopic;
  subtopic?: string | null;
  author: UserSummary;
  activity: {
    publishedAtLabel: string;
    compactPublishedAtLabel: string;
    lastCommentAtLabel: string;
    lastCommentAuthor: string;
  };
  content: {
    title: string;
    excerpt: string;
  };
  stats: {
    comments: number;
    likes: number;
    views: number;
  };
  viewer: {
    authorFollowing: boolean;
    isAuthor: boolean;
    liked: boolean;
    bookmarked: boolean;
    profileFavorite: boolean;
  };
  editorState?: {
    content: string;
    coverImageUrl: string | null;
    intent: PostIntent;
    subtopic: string | null;
    summary: string;
    topic: PostTopic | null;
    title: string;
  };
  media?: {
    type: "image";
    src: string;
    alt?: string;
  };
};

export type ViewMode = "card" | "compact";

export type FeedScope = "all" | "following";

export type FeedSortMode = "Новые" | "Обсуждают";

export type FeedTopicFilter = PostTopic | "all" | `subtopic:${string}`;

export type FeedPageInfo = {
  endCursor: string | null;
  hasNextPage: boolean;
};

export type ApiPostRecord = {
  id: string;
  created_at_iso: string;
  intent: PostIntent;
  topic?: PostTopic;
  author: {
    id?: string;
    avatar_url?: string | null;
    display_name: string;
    role?: "user" | "specialist" | null;
    specialist_status?: "none" | "pending" | "verified" | "rejected" | "suspended" | null;
    username: string;
  };
  timeline: {
    published_at_label: string;
    last_comment_at_label: string;
    last_comment_author: string;
  };
  body: {
    title: string;
    excerpt: string;
    detail?: string;
    media?: {
      kind: "image";
      url: string;
      alt_text?: string;
    };
  };
  counters: {
    comments: number;
    likes: number;
    views?: number;
  };
  viewer_state: {
    author_following?: boolean;
    is_author?: boolean;
    liked: boolean;
    bookmarked: boolean;
    profile_favorite?: boolean;
  };
};

export type PostMutationSource =
  (typeof POST_MUTATION_SOURCES)[keyof typeof POST_MUTATION_SOURCES];

export type PostContentType =
  (typeof POST_CONTENT_TYPES)[keyof typeof POST_CONTENT_TYPES];

export type PostRouteErrorCode =
  (typeof POST_ROUTE_ERROR_CODES)[keyof typeof POST_ROUTE_ERROR_CODES];

export type PostMutationPayload = {
  content: string;
  contentType?: PostContentType;
  coverImageUrl?: string | null;
  intent: PostIntent;
  source?: PostMutationSource;
  subtopic?: string | null;
  summary?: string | null;
  title: string;
  topic: PostTopic | null;
};

export type PostMutationResponse = {
  ok: true;
  post: Post;
};

export type PostRouteErrorResponse = {
  code?: PostRouteErrorCode;
  error: string;
  fieldErrors?: Partial<Record<"content" | "intent" | "subtopic" | "summary" | "title" | "topic", string>>;
};

export type PostsResponsePayload = {
  pageInfo?: FeedPageInfo;
  posts: Post[];
};

export type AdminPostStatus = "deleted" | "hidden" | "published";

export type AdminPostsFilters = {
  search: string;
  status: AdminPostStatus | "all";
};

export type AdminPostTimelineItem = {
  id: string;
  title: string;
  bodyHtml: string;
  bodyText: string;
  excerpt: string;
  intent: PostIntent;
  topic: PostTopic | null;
  subtopic: string | null;
  status: AdminPostStatus;
  hiddenReason: string | null;
  commentsCount: number;
  likesCount: number;
  viewsCount: number;
  uncheckedReportsCount: number;
  createdAt: string;
  updatedAt: string;
  hiddenAt: string | null;
  deletedAt: string | null;
  author: {
    id: string;
    name: string;
    handle: string;
  };
};
