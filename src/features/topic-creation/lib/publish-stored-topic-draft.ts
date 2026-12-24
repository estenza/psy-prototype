import {
  clearTopicDraft,
  consumeTopicDraftRestoreRequest,
  readStoredTopicDraft,
} from "@/features/topic-creation/lib/draft-storage";
import {
  markPublishedPostForHighlight,
  markPublishedPostToast,
} from "@/features/feed/lib/published-posts";
import {
  POST_CONTENT_TYPES,
  POST_MUTATION_SOURCES,
  POST_ROUTE_ERROR_CODES,
} from "@/features/feed/constants/post-mutation";
import type {
  PostMutationResponse,
  PostRouteErrorResponse,
} from "@/features/feed/types";

export class SpecialistEmailInUserFlowError extends Error {
  readonly code = POST_ROUTE_ERROR_CODES.specialistEmailInUserFlow;

  constructor(message: string) {
    super(message);
    this.name = "SpecialistEmailInUserFlowError";
  }
}

export async function publishStoredTopicDraftAfterAuth() {
  const draft = readStoredTopicDraft();

  if (!draft || !draft.title.trim()) {
    return null;
  }

  const response = await fetch("/api/posts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      content: draft.content,
      contentType: POST_CONTENT_TYPES.userTopic,
      intent: draft.intent,
      source: POST_MUTATION_SOURCES.guestTopicFlow,
      subtopic: draft.subtopics[0] ?? null,
      title: draft.title,
      topic: draft.topic,
    }),
  });
  const payload =
    (await response.json()) as PostMutationResponse | PostRouteErrorResponse;

  if (!response.ok) {
    const errorPayload = payload as PostRouteErrorResponse;

    if (errorPayload.code === POST_ROUTE_ERROR_CODES.specialistEmailInUserFlow) {
      throw new SpecialistEmailInUserFlowError(
        errorPayload.error ?? "Этот email привязан к профилю специалиста.",
      );
    }

    throw new Error(errorPayload.error ?? "Не удалось опубликовать пост");
  }

  const successPayload = payload as PostMutationResponse;

  clearTopicDraft();
  consumeTopicDraftRestoreRequest();
  markPublishedPostForHighlight(successPayload.post.id);
  markPublishedPostToast("Пост опубликован");

  return successPayload.post;
}
