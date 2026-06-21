import "server-only";

import {
  createPost,
  deletePost,
  PostRepositoryError,
  setPostBookmark,
  setPostLike,
  setPostProfileFavorite,
  updatePost,
} from "@/features/feed/lib/posts-repository";
import { isVerifiedSpecialist } from "@/features/auth/lib/permissions";
import {
  POST_CONTENT_TYPES,
  POST_MUTATION_SOURCES,
  POST_ROUTE_ERROR_CODES,
} from "@/features/feed/constants/post-mutation";
import type { SessionUser } from "@/features/auth/types";
import type { PostMutationPayload } from "@/features/feed/types";

function isGuestUserTopicPublication(payload: PostMutationPayload) {
  return payload.source === POST_MUTATION_SOURCES.guestTopicFlow
    && payload.contentType === POST_CONTENT_TYPES.userTopic;
}

export function publishPost(actor: SessionUser, payload: PostMutationPayload) {
  if (isGuestUserTopicPublication(payload) && isVerifiedSpecialist(actor)) {
    throw new PostRepositoryError(
      "Этот email привязан к профилю специалиста. Через эту форму публикуются пользовательские темы.",
      {
        code: POST_ROUTE_ERROR_CODES.specialistEmailInUserFlow,
        status: 403,
      },
    );
  }

  return createPost({
    author: actor,
    content: payload.content,
    contentType: payload.contentType,
    coverImageUrl: payload.coverImageUrl,
    intent: payload.intent,
    subtopic: payload.subtopic,
    summary: payload.summary,
    title: payload.title,
    topic: payload.topic,
  });
}

export function revisePost(
  actor: SessionUser,
  postId: string,
  payload: PostMutationPayload,
) {
  return updatePost(postId, {
    author: actor,
    content: payload.content,
    contentType: payload.contentType,
    coverImageUrl: payload.coverImageUrl,
    intent: payload.intent,
    subtopic: payload.subtopic,
    summary: payload.summary,
    title: payload.title,
    topic: payload.topic,
  });
}

export function removePost(actor: SessionUser, postId: string) {
  return deletePost(postId, actor);
}

export function togglePostLike(params: {
  actor: SessionUser;
  liked: boolean;
  postId: string;
}) {
  return setPostLike(params);
}

export function togglePostBookmark(params: {
  actor: SessionUser;
  bookmarked: boolean;
  postId: string;
}) {
  return setPostBookmark(params);
}

export function togglePostProfileFavorite(params: {
  actor: SessionUser;
  favorited: boolean;
  postId: string;
}) {
  return setPostProfileFavorite(params);
}
