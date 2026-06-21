import {
  DEFAULT_TOPIC_FORMAT,
  EMPTY_TOPIC_DRAFT,
  EMPTY_TOPIC_DRAFT_FIELDS,
  SPECIALIST_POST_SUMMARY_MAX_LENGTH,
  TOPIC_FORMAT_META,
} from "@/features/topic-creation/constants";
import {
  DEFAULT_POST_SUBTOPIC,
  isPostIntent,
  normalizePostTopic,
  POST_TOPIC_SUBTOPICS,
} from "@/constants/post-taxonomy";
import type { TopicDraft, TopicDraftFields, TopicFormat } from "@/features/topic-creation/types";
import type { PostIntent, PostTopic } from "@/types/post-taxonomy";

const TOPIC_DRAFT_STORAGE_KEY = "psy-prototype:create-topic:draft";
const TOPIC_DRAFT_RESTORE_REQUEST_KEY =
  "psy-prototype:create-topic:draft-restore-request";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function hasHtmlMarkup(content: string) {
  return /<\/?[a-z][\s\S]*>/i.test(content);
}

function convertPlainTextToHtml(content: string) {
  const paragraphs = content
    .trim()
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

function normalizeRichTextDraftContent(content: string) {
  const trimmedContent = content.trim();

  if (!trimmedContent) {
    return "";
  }

  if (hasHtmlMarkup(trimmedContent)) {
    return trimmedContent;
  }

  return convertPlainTextToHtml(trimmedContent);
}

function normalizeStoredFormat(value: unknown, fallbackIntent?: unknown): TopicFormat {
  if (
    value === "opinions"
    || value === "specialists"
    || value === "vent"
    || value === "demo-consultation"
  ) {
    return value;
  }

  if (fallbackIntent === "support") {
    return "demo-consultation";
  }

  return DEFAULT_TOPIC_FORMAT;
}

function normalizeStoredIntent(value: unknown, format: TopicFormat): PostIntent {
  if (value === "experience") {
    return "discussion";
  }

  if (isPostIntent(value)) {
    return value;
  }

  return TOPIC_FORMAT_META[format].legacyIntent;
}

function normalizeStoredTopic(value: unknown): PostTopic {
  return normalizePostTopic(value) ?? EMPTY_TOPIC_DRAFT.topic ?? "emotions";
}

function normalizeStoredSubtopics(value: unknown, topic: PostTopic | null): string[] {
  if (!Array.isArray(value) || !topic) {
    return [DEFAULT_POST_SUBTOPIC];
  }

  const availableSubtopics = new Set(POST_TOPIC_SUBTOPICS[topic] ?? []);
  const storedSubtopic = value.find((item): item is string => (
    typeof item === "string" && availableSubtopics.has(item)
  ));

  return [storedSubtopic ?? DEFAULT_POST_SUBTOPIC];
}

function normalizeStoredFields(
  value: unknown,
  fallback: {
    content?: string;
    title?: string;
  },
): TopicDraftFields {
  if (value && typeof value === "object") {
    const candidate = value as Partial<Record<keyof TopicDraftFields, unknown>>;
    const secondaryValue = typeof candidate.secondary === "string" ? candidate.secondary : "";
    const tertiaryValue = typeof candidate.tertiary === "string" ? candidate.tertiary : "";

    const secondaryContent = [secondaryValue, tertiaryValue]
      .map((fieldValue) => fieldValue.trim())
      .filter(Boolean)
      .join("\n\n");

    return {
      primary: typeof candidate.primary === "string" ? candidate.primary : "",
      secondary: normalizeRichTextDraftContent(secondaryContent),
      tertiary: "",
    };
  }

  return {
    primary: fallback.title?.trim() ?? "",
    secondary: fallback.content ? normalizeRichTextDraftContent(fallback.content) : "",
    tertiary: "",
  };
}

function buildDraftTitle(fields: TopicDraftFields) {
  return fields.primary.trim();
}

function buildDraftContent(fields: TopicDraftFields) {
  return fields.secondary.trim();
}

function normalizeStoredSummary(value: unknown) {
  return typeof value === "string"
    ? value.slice(0, SPECIALIST_POST_SUMMARY_MAX_LENGTH)
    : "";
}

function normalizeStoredCoverImageUrl(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

export function createEmptyTopicDraft(): TopicDraft {
  return {
    ...EMPTY_TOPIC_DRAFT,
    fields: { ...EMPTY_TOPIC_DRAFT_FIELDS },
  };
}

export function getTopicContentTextLength(content: string) {
  return content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().length;
}

export function hasTopicBodyContent(content: string) {
  return (
    getTopicContentTextLength(content) > 0 ||
    /<img[\s>]|data-embedded-media=/i.test(content)
  );
}

export function hasMeaningfulTopicDraft(
  draft:
    | Pick<TopicDraft, "fields">
    | Pick<TopicDraft, "content" | "coverImageUrl" | "summary" | "title">,
) {
  if ("fields" in draft) {
    return (
      draft.fields.primary.trim().length > 0
      || hasTopicBodyContent(draft.fields.secondary)
      || draft.fields.tertiary.trim().length > 0
    );
  }

  return (
    draft.title.trim().length > 0
    || draft.summary.trim().length > 0
    || Boolean(draft.coverImageUrl)
    || draft.content.trim().length > 0
  );
}

export function serializeTopicSnapshot(
  draft:
    | Pick<TopicDraft, "coverImageUrl" | "fields" | "format" | "guestEmail" | "subtopics" | "summary" | "topic">
    | Pick<TopicDraft, "content" | "coverImageUrl" | "intent" | "summary" | "title" | "topic">,
) {
  if ("fields" in draft) {
    return JSON.stringify({
      coverImageUrl: draft.coverImageUrl,
      fields: draft.fields,
      format: draft.format,
      guestEmail: draft.guestEmail,
      subtopics: draft.subtopics,
      summary: draft.summary,
      topic: draft.topic,
    });
  }

  return JSON.stringify({
    content: draft.content,
    coverImageUrl: draft.coverImageUrl,
    intent: draft.intent,
    summary: draft.summary,
    topic: draft.topic,
    title: draft.title,
  });
}

export function normalizeTopicDraft(
  draft: Partial<TopicDraft> & {
    content?: string;
    coverImageUrl?: string | null;
    fields?: TopicDraftFields;
    format?: TopicFormat;
    intent?: PostIntent;
    summary?: string;
    title?: string;
  },
): TopicDraft {
  const format = normalizeStoredFormat(draft.format, draft.intent);
  const fields = normalizeStoredFields(draft.fields, {
    content: draft.content,
    title: draft.title,
  });
  const intent = normalizeStoredIntent(draft.intent, format);
  const title = buildDraftTitle(fields);
  const content = buildDraftContent(fields);
  const coverImageUrl = normalizeStoredCoverImageUrl(draft.coverImageUrl);
  const summary = normalizeStoredSummary(draft.summary);
  const topic = normalizeStoredTopic(draft.topic);

  return {
    content,
    coverImageUrl,
    editingPostId: typeof draft.editingPostId === "string" ? draft.editingPostId : null,
    fields,
    format,
    guestEmail: typeof draft.guestEmail === "string" ? draft.guestEmail : "",
    intent,
    summary,
    subtopics: normalizeStoredSubtopics(draft.subtopics, topic),
    topic,
    title,
    updatedAt: draft.updatedAt ?? null,
  };
}

export function readStoredTopicDraft(): TopicDraft | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawDraft = window.localStorage.getItem(TOPIC_DRAFT_STORAGE_KEY);

    if (!rawDraft) {
      return null;
    }

    const parsedDraft: unknown = JSON.parse(rawDraft);

    if (!parsedDraft || typeof parsedDraft !== "object") {
      return null;
    }

    const draftRecord = parsedDraft as Record<string, unknown>;
    const topic = normalizeStoredTopic(draftRecord.topic);
    const updatedAt =
      typeof draftRecord.updatedAt === "string" ? draftRecord.updatedAt : null;

    return normalizeTopicDraft({
      content: typeof draftRecord.content === "string" ? draftRecord.content : "",
      coverImageUrl: normalizeStoredCoverImageUrl(draftRecord.coverImageUrl),
      editingPostId:
        typeof draftRecord.editingPostId === "string" ? draftRecord.editingPostId : null,
      fields: "fields" in draftRecord
        ? (draftRecord.fields as TopicDraftFields)
        : undefined,
      format: "format" in draftRecord
        ? (draftRecord.format as TopicFormat)
        : undefined,
      guestEmail: typeof draftRecord.guestEmail === "string" ? draftRecord.guestEmail : "",
      intent: "intent" in draftRecord
        ? (draftRecord.intent as PostIntent)
        : undefined,
      summary: typeof draftRecord.summary === "string" ? draftRecord.summary : "",
      title: typeof draftRecord.title === "string" ? draftRecord.title : "",
      subtopics: "subtopics" in draftRecord
        ? (draftRecord.subtopics as string[])
        : undefined,
      topic,
      updatedAt,
    });
  } catch {
    return null;
  }
}

export function saveTopicDraft(
  draft: Partial<TopicDraft> & {
    content?: string;
    coverImageUrl?: string | null;
    fields?: TopicDraftFields;
    format?: TopicFormat;
    guestEmail?: string;
    intent?: PostIntent;
    summary?: string;
    subtopics?: string[];
    topic?: PostTopic | null;
    title?: string;
  },
) {
  if (typeof window === "undefined") {
    return;
  }

  const normalizedDraft = normalizeTopicDraft(draft);

  window.localStorage.setItem(TOPIC_DRAFT_STORAGE_KEY, JSON.stringify(normalizedDraft));
}

export function clearTopicDraft() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(TOPIC_DRAFT_STORAGE_KEY);
}

export function clearStoredTopicDraftGuestEmail() {
  const draft = readStoredTopicDraft();

  if (!draft) {
    return;
  }

  saveTopicDraft({
    ...draft,
    guestEmail: "",
    updatedAt: new Date().toISOString(),
  });
}

export function requestTopicDraftRestore() {
  if (typeof window === "undefined") {
    return;
  }

  window.sessionStorage.setItem(TOPIC_DRAFT_RESTORE_REQUEST_KEY, "1");
}

export function consumeTopicDraftRestoreRequest() {
  if (typeof window === "undefined") {
    return false;
  }

  const hasPendingRestore = window.sessionStorage.getItem(
    TOPIC_DRAFT_RESTORE_REQUEST_KEY,
  );

  if (!hasPendingRestore) {
    return false;
  }

  window.sessionStorage.removeItem(TOPIC_DRAFT_RESTORE_REQUEST_KEY);

  return true;
}

export function formatDraftTimeLabel(updatedAt: string | null) {
  if (!updatedAt) {
    return "Автосохранение включено";
  }

  const date = new Date(updatedAt);

  if (Number.isNaN(date.getTime())) {
    return "Черновик сохранён";
  }

  return `Сохранено в ${date.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function getInitialTopicSnapshot() {
  return serializeTopicSnapshot(createEmptyTopicDraft());
}
