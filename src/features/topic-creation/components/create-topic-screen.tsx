"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "@/components/feedback/toast";
import { AppHeader } from "@/components/layout/app-header";
import { DesktopAppShell } from "@/components/layout/desktop-app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { FieldControlLabel, TextareaField, TextInputField } from "@/components/ui/field-control";
import { DEFAULT_POST_SUBTOPIC } from "@/constants/post-taxonomy";
import {
  SPECIALIST_POST_SUMMARY_MAX_LENGTH,
  TOPIC_FORMAT_META,
} from "@/features/topic-creation/constants";
import { useAuthRequiredModal } from "@/features/auth/components/auth-required-provider";
import { TopicEditor } from "@/features/topic-creation/components/topic-editor";
import { TopicPicker } from "@/features/topic-creation/components/topic-picker";
import { TopicSubtopicPicker } from "@/features/topic-creation/components/topic-subtopic-picker";
import { CompactUploadField } from "@/features/specialists/components/compact-upload-field";
import {
  clearTopicDraft,
  consumeTopicDraftRestoreRequest,
  createEmptyTopicDraft,
  hasMeaningfulTopicDraft,
  hasTopicBodyContent,
  readStoredTopicDraft,
  requestTopicDraftRestore,
  saveTopicDraft,
} from "@/features/topic-creation/lib/draft-storage";
import {
  getCurrentPathWithSearchAndHash,
  normalizeCreateTopicReturnTo,
} from "@/features/topic-creation/lib/create-topic-navigation";
import { buildPostHref } from "@/features/feed/lib/post-navigation";
import {
  POST_CONTENT_TYPES,
  POST_MUTATION_SOURCES,
} from "@/features/feed/constants/post-mutation";
import type { TopicDraftFields, TopicFieldKey, TopicFormat } from "@/features/topic-creation/types";
import type { PostMutationResponse, PostRouteErrorResponse } from "@/features/feed/types";
import type { SpecialistAttachedDocument } from "@/features/auth/types";
import type { PostTopic } from "@/types/post-taxonomy";

const MIN_SUBMIT_LOADING_MS = 1000;
const MAIN_TEXT_LABEL = "Текст";
const MAIN_TEXT_PLACEHOLDER =
  "Опишите ситуацию своими словами: что случилось, как давно это длится, что вас беспокоит и какого отклика вы ждёте";
const TITLE_PLACEHOLDER = "Коротко обозначьте, что хотите обсудить";
const SPECIALIST_SUMMARY_PLACEHOLDER =
  "Кратко опишите, о чём статья и что читатель сможет из неё вынести";
const SPECIALIST_COVER_ASPECT_RATIO = 3 / 2;
const SPECIALIST_COVER_OUTPUT_WIDTH = 1200;
const SPECIALIST_COVER_OUTPUT_HEIGHT = 800;
const TOPIC_PAGE_SCROLL_STORAGE_KEY = "psy-prototype:create-topic:page-scroll";
const TOPIC_EDITOR_SCROLL_STORAGE_KEY = "psy-prototype:create-topic:editor-scroll";

type FieldErrors = Partial<Record<TopicFieldKey | "guestEmail" | "summary" | "topic", string>>;
type TopicPageScrollPosition = {
  mainScrollTop: number;
  windowScrollX: number;
  windowScrollY: number;
};

function isValidEmail(value: string) {
  return /\S+@\S+\.\S+/.test(value);
}

function buildDraftPayload(params: {
  editingPostId: string | null;
  coverImageUrl: string | null;
  fields: TopicDraftFields;
  format: TopicFormat;
  guestEmail: string;
  summary: string;
  subtopic: string;
  topic: PostTopic | null;
}) {
  const title = params.fields.primary.trim();
  const content = params.fields.secondary.trim();

  return {
    content,
    coverImageUrl: params.coverImageUrl,
    editingPostId: params.editingPostId,
    fields: params.fields,
    format: params.format,
    guestEmail: params.guestEmail,
    intent: TOPIC_FORMAT_META[params.format].legacyIntent,
    summary: params.summary.trim(),
    subtopics: params.subtopic === DEFAULT_POST_SUBTOPIC ? [] : [params.subtopic],
    title,
    topic: params.topic,
    updatedAt: new Date().toISOString(),
  };
}

function wasLoadedByPageReload() {
  if (typeof window === "undefined") {
    return false;
  }

  const [navigationEntry] = window.performance.getEntriesByType("navigation");

  return Boolean(navigationEntry)
    && "type" in navigationEntry
    && navigationEntry.type === "reload";
}

function getTopicPageScrollContainer() {
  if (typeof document === "undefined") {
    return null;
  }

  return document.querySelector(".app-shell-main") as HTMLElement | null;
}

function readTopicPageScrollPosition(): TopicPageScrollPosition | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const rawValue = window.sessionStorage.getItem(TOPIC_PAGE_SCROLL_STORAGE_KEY);

    if (!rawValue) {
      return null;
    }

    const parsedValue: unknown = JSON.parse(rawValue);

    if (!parsedValue || typeof parsedValue !== "object") {
      return null;
    }

    const candidate = parsedValue as Partial<TopicPageScrollPosition>;

    return {
      mainScrollTop: Number.isFinite(candidate.mainScrollTop)
        ? Number(candidate.mainScrollTop)
        : 0,
      windowScrollX: Number.isFinite(candidate.windowScrollX)
        ? Number(candidate.windowScrollX)
        : 0,
      windowScrollY: Number.isFinite(candidate.windowScrollY)
        ? Number(candidate.windowScrollY)
        : 0,
    };
  } catch {
    return null;
  }
}

function saveTopicPageScrollPosition() {
  if (typeof window === "undefined") {
    return;
  }

  const scrollContainer = getTopicPageScrollContainer();
  const scrollPosition: TopicPageScrollPosition = {
    mainScrollTop: scrollContainer?.scrollTop ?? 0,
    windowScrollX: window.scrollX,
    windowScrollY: window.scrollY,
  };

  window.sessionStorage.setItem(
    TOPIC_PAGE_SCROLL_STORAGE_KEY,
    JSON.stringify(scrollPosition),
  );
}

function hasRestorableTopicFormState({
  fields,
  format,
  guestEmail,
  coverImageUrl,
  summary,
  subtopic,
  topic,
}: {
  fields: TopicDraftFields;
  format: TopicFormat;
  guestEmail: string;
  coverImageUrl: string | null;
  summary: string;
  subtopic: string;
  topic: PostTopic | null;
}) {
  const emptyDraft = createEmptyTopicDraft();

  return (
    hasMeaningfulTopicDraft({ fields })
    || topic !== emptyDraft.topic
    || format !== emptyDraft.format
    || subtopic !== (emptyDraft.subtopics[0] ?? DEFAULT_POST_SUBTOPIC)
    || Boolean(coverImageUrl)
    || summary.trim().length > 0
    || guestEmail.trim().length > 0
  );
}

function isPostEditDraft(editingPostId: string | null | undefined) {
  return Boolean(editingPostId);
}

function getImageMimeTypeFromDataUrl(value: string) {
  return /^data:([^;,]+)/.exec(value)?.[1] ?? "image/jpeg";
}

function TopicCreationFormPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="surface-card grid gap-5 rounded-[28px] p-6"
    >
      <div className="grid gap-3">
        <div className="surface-secondary h-16 w-full max-w-[320px] rounded-[18px]" />
        <div className="flex flex-wrap gap-2">
          <div className="surface-secondary h-8 w-28 rounded-full" />
          <div className="surface-secondary h-8 w-36 rounded-full" />
          <div className="surface-secondary h-8 w-24 rounded-full" />
        </div>
      </div>
      <div className="grid gap-5">
        <div className="grid gap-2">
          <div className="surface-secondary h-5 w-24 rounded-full" />
          <div className="surface-secondary h-16 rounded-[18px]" />
        </div>
        <div className="grid gap-2">
          <div className="surface-secondary h-5 w-52 rounded-full" />
          <div className="surface-secondary h-[220px] rounded-[18px]" />
        </div>
      </div>
      <div className="surface-secondary h-11 w-full rounded-full min-[480px]:w-[220px]" />
    </div>
  );
}

export function CreateTopicScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openAuthModal, user } = useAuthRequiredModal();
  const initialDraft = createEmptyTopicDraft();
  const [fields, setFields] = useState<TopicDraftFields>(initialDraft.fields);
  const [format, setFormat] = useState<TopicFormat>(initialDraft.format);
  const [topic, setTopic] = useState<PostTopic | null>(initialDraft.topic);
  const [subtopic, setSubtopic] = useState<string>(
    initialDraft.subtopics[0] ?? DEFAULT_POST_SUBTOPIC,
  );
  const [editingPostId, setEditingPostId] = useState<string | null>(initialDraft.editingPostId);
  const [coverImageUrl, setCoverImageUrl] = useState(initialDraft.coverImageUrl);
  const [guestEmail, setGuestEmail] = useState("");
  const [summary, setSummary] = useState(initialDraft.summary);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasInitializedDraft, setHasInitializedDraft] = useState(false);
  const isDraftPersistencePausedRef = useRef(false);
  const shouldRestoreScrollRef = useRef(false);
  const hasRestoredPageScrollRef = useRef(false);
  const returnTo = normalizeCreateTopicReturnTo(searchParams.get("returnTo"));
  const isSpecialistAuthor = user?.role === "specialist";
  const isEditing = Boolean(user && editingPostId);
  const activeEditingPostId = user ? editingPostId : null;
  const createTitle = isSpecialistAuthor
    ? "О чем хотите рассказать?"
    : "Что хотите обсудить?";
  const mainTextLabel = isSpecialistAuthor ? "Текст" : MAIN_TEXT_LABEL;
  const submitLabel = user
    ? (isEditing ? "Сохранить" : "Опубликовать")
    : "Войти и опубликовать";
  const coverImageDocuments: SpecialistAttachedDocument[] = coverImageUrl
    ? [{
        id: "specialist-post-cover-image",
        mimeType: getImageMimeTypeFromDataUrl(coverImageUrl),
        name: "Заглавное фото",
        previewUrl: coverImageUrl,
        size: 0,
        status: "pending_review",
        url: coverImageUrl,
      }]
    : [];

  useLayoutEffect(() => {
    const shouldRestoreDraft = typeof window !== "undefined"
      && (consumeTopicDraftRestoreRequest() || wasLoadedByPageReload());
    const storedDraft = shouldRestoreDraft
      ? readStoredTopicDraft()
      : null;

    shouldRestoreScrollRef.current = shouldRestoreDraft;

    if (storedDraft) {
      if (!user && isPostEditDraft(storedDraft.editingPostId)) {
        clearTopicDraft();
        setHasInitializedDraft(true);
        return;
      }

      setCoverImageUrl(storedDraft.coverImageUrl);
      setFields(storedDraft.fields);
      setFormat(storedDraft.format);
      setTopic(storedDraft.topic);
      setSubtopic(storedDraft.subtopics[0] ?? DEFAULT_POST_SUBTOPIC);
      setEditingPostId(user ? storedDraft.editingPostId : null);
      setGuestEmail(storedDraft.guestEmail);
      setSummary(storedDraft.summary);
    }

    setHasInitializedDraft(true);
  }, [user]);

  useLayoutEffect(() => {
    if (
      !hasInitializedDraft
      || !shouldRestoreScrollRef.current
      || hasRestoredPageScrollRef.current
      || typeof window === "undefined"
    ) {
      return;
    }

    const savedScrollPosition = readTopicPageScrollPosition();

    if (!savedScrollPosition) {
      hasRestoredPageScrollRef.current = true;
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const scrollContainer = getTopicPageScrollContainer();

        if (scrollContainer) {
          scrollContainer.scrollTop = Math.min(
            savedScrollPosition.mainScrollTop,
            Math.max(scrollContainer.scrollHeight - scrollContainer.clientHeight, 0),
          );
        }

        window.scrollTo(
          savedScrollPosition.windowScrollX,
          savedScrollPosition.windowScrollY,
        );
        hasRestoredPageScrollRef.current = true;
      });
    });
  }, [hasInitializedDraft]);

  useEffect(() => {
    if (!hasInitializedDraft || typeof window === "undefined") {
      return;
    }

    const scrollContainer = getTopicPageScrollContainer();

    scrollContainer?.addEventListener("scroll", saveTopicPageScrollPosition, {
      passive: true,
    });
    window.addEventListener("scroll", saveTopicPageScrollPosition, { passive: true });
    window.addEventListener("beforeunload", saveTopicPageScrollPosition);

    return () => {
      saveTopicPageScrollPosition();
      scrollContainer?.removeEventListener("scroll", saveTopicPageScrollPosition);
      window.removeEventListener("scroll", saveTopicPageScrollPosition);
      window.removeEventListener("beforeunload", saveTopicPageScrollPosition);
    };
  }, [hasInitializedDraft]);

  useEffect(() => {
    if (user || !isPostEditDraft(editingPostId)) {
      return;
    }

    const emptyDraft = createEmptyTopicDraft();

    clearTopicDraft();
    setEditingPostId(null);
    setFieldErrors({});
    setCoverImageUrl(emptyDraft.coverImageUrl);
    setFields(emptyDraft.fields);
    setFormat(emptyDraft.format);
    setGuestEmail("");
    setSummary(emptyDraft.summary);
    setSubtopic(emptyDraft.subtopics[0] ?? DEFAULT_POST_SUBTOPIC);
    setTopic(emptyDraft.topic);
  }, [editingPostId, user]);

  useEffect(() => {
    if (!hasInitializedDraft || isDraftPersistencePausedRef.current) {
      return;
    }

    const nextDraft = buildDraftPayload({
      editingPostId: activeEditingPostId,
      coverImageUrl,
      fields,
      format,
      guestEmail,
      summary,
      subtopic,
      topic,
    });

    if (hasRestorableTopicFormState({
      fields,
      format,
      guestEmail,
      coverImageUrl,
      summary,
      subtopic,
      topic,
    })) {
      saveTopicDraft(nextDraft);
      return;
    }

    clearTopicDraft();
  }, [
    activeEditingPostId,
    coverImageUrl,
    fields,
    format,
    guestEmail,
    hasInitializedDraft,
    summary,
    subtopic,
    topic,
  ]);

  function updateField(key: TopicFieldKey, value: string) {
    setFields((currentFields) => ({
      ...currentFields,
      [key]: value,
    }));
    setFieldErrors((currentErrors) => {
      if (!currentErrors[key]) {
        return currentErrors;
      }

      return {
        ...currentErrors,
        [key]: undefined,
      };
    });
  }

  function updateTopic(nextTopic: PostTopic | null) {
    setTopic(nextTopic);
    setSubtopic(DEFAULT_POST_SUBTOPIC);
    setFieldErrors((currentErrors) => ({
      ...currentErrors,
      topic: undefined,
    }));
  }

  function handleBack() {
    startTransition(() => {
      if (returnTo) {
        router.push(returnTo);
        return;
      }

      if (window.history.length > 1) {
        router.back();
        return;
      }

      router.push("/");
    });
  }

  function validateForm() {
    const nextErrors: FieldErrors = {};

    if (!fields.primary.trim()) {
      nextErrors.primary = "Напишите хотя бы немного";
    }

    if (!hasTopicBodyContent(fields.secondary)) {
      nextErrors.secondary = "Напишите хотя бы немного";
    }

    if (isSpecialistAuthor) {
      const trimmedSummary = summary.trim();

      if (!trimmedSummary) {
        nextErrors.summary = "Добавьте краткое описание";
      } else if (trimmedSummary.length > SPECIALIST_POST_SUMMARY_MAX_LENGTH) {
        nextErrors.summary = `Описание должно быть не длиннее ${SPECIALIST_POST_SUMMARY_MAX_LENGTH} символов`;
      }
    }

    if (!user) {
      const normalizedEmail = guestEmail.trim();

      if (!normalizedEmail) {
        nextErrors.guestEmail = "Введите email, чтобы войти и опубликовать";
      } else if (!isValidEmail(normalizedEmail)) {
        nextErrors.guestEmail = "Похоже, email введён с ошибкой";
      }
    }

    return nextErrors;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validateForm();
    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const nextDraft = buildDraftPayload({
      editingPostId: activeEditingPostId,
      coverImageUrl,
      fields,
      format,
      guestEmail,
      summary,
      subtopic,
      topic,
    });

    if (!user) {
      saveTopicDraft(nextDraft);
      requestTopicDraftRestore();
      openAuthModal({
        initialEmail: guestEmail.trim(),
        nextHref: getCurrentPathWithSearchAndHash(),
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const loadingDelay = new Promise((resolve) => {
        window.setTimeout(resolve, MIN_SUBMIT_LOADING_MS);
      });
      const coverImage = isSpecialistAuthor ? coverImageUrl : null;
      const responsePromise = fetch(
        activeEditingPostId ? `/api/posts/${activeEditingPostId}` : "/api/posts",
        {
          method: activeEditingPostId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            content: nextDraft.content,
            contentType: isSpecialistAuthor
              ? POST_CONTENT_TYPES.expertPost
              : POST_CONTENT_TYPES.userTopic,
            coverImageUrl: isSpecialistAuthor ? coverImage : undefined,
            intent: nextDraft.intent,
            summary: isSpecialistAuthor ? nextDraft.summary : undefined,
            source: isSpecialistAuthor
              ? POST_MUTATION_SOURCES.specialistPostEditor
              : POST_MUTATION_SOURCES.userPostEditor,
            subtopic: nextDraft.subtopics[0] ?? null,
            title: nextDraft.title,
            topic: nextDraft.topic,
          }),
        },
      );
      const [response] = await Promise.all([responsePromise, loadingDelay]);
      const payload =
        (await response.json()) as PostMutationResponse | PostRouteErrorResponse;

      if (!response.ok) {
        const errorPayload = payload as PostRouteErrorResponse;
        setFieldErrors((currentErrors) => ({
          ...currentErrors,
          ...(errorPayload.fieldErrors ?? {}),
        }));
        throw new Error(errorPayload.error ?? "Не удалось сохранить пост.");
      }

      const successPayload = payload as PostMutationResponse;
      const wasEditing = Boolean(activeEditingPostId);
      const postHref = buildPostHref(successPayload.post.id, returnTo);
      const emptyDraft = createEmptyTopicDraft();

      isDraftPersistencePausedRef.current = true;
      clearTopicDraft();
      setEditingPostId(null);
      setFieldErrors({});
      setCoverImageUrl(emptyDraft.coverImageUrl);
      setFields(emptyDraft.fields);
      setFormat(emptyDraft.format);
      setGuestEmail("");
      setSummary(emptyDraft.summary);
      setSubtopic(emptyDraft.subtopics[0] ?? DEFAULT_POST_SUBTOPIC);
      setTopic(emptyDraft.topic);

      toast.success(wasEditing ? "Пост обновлён" : "Пост опубликован");
      startTransition(() => {
        if (wasEditing) {
          router.replace(postHref);
          return;
        }

        router.push(postHref);
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Не удалось сохранить пост.";
      toast.danger(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="surface-primary text-label-primary min-h-[100svh] min-[480px]:min-h-dvh">
      <AppHeader />

      <div className="min-[480px]:pt-[var(--app-header-height)]">
        <DesktopAppShell
          activeSection={null}
          centerClassName="w-full max-w-[var(--app-shell-primary-column-width)]"
          fitCenterToContent
        >
          <section className="min-w-0">
            <div className={hasInitializedDraft ? "" : "invisible"}>
              <PageHeader
                hideBackOnMobile
                onBack={handleBack}
                title={isEditing ? "Редактировать пост" : createTitle}
                titleAs="h4"
              />
            </div>

            <div className="px-0 pb-8 min-[480px]:pb-12">
              {hasInitializedDraft ? (
                <form
                  onSubmit={handleSubmit}
                  className="surface-card flex flex-col gap-6 rounded-[28px] p-6"
                >
                  <div className="grid gap-3">
                    <TopicPicker value={topic ?? "emotions"} onChange={updateTopic} />
                    {topic ? (
                      <TopicSubtopicPicker
                        topic={topic}
                        value={subtopic}
                        onChange={setSubtopic}
                      />
                    ) : null}
                  </div>

                  <div className="grid gap-5">
                    <TextInputField
                      error={fieldErrors.primary}
                      label="Заголовок"
                      onChange={(value) => updateField("primary", value)}
                      placeholder={TITLE_PLACEHOLDER}
                      value={fields.primary}
                    />

                    {isSpecialistAuthor ? (
                      <TextareaField
                        error={fieldErrors.summary}
                        helper={(
                          <span className="type-caption-small-medium text-[var(--label-tertiary)]">
                            {summary.trim().length}/{SPECIALIST_POST_SUMMARY_MAX_LENGTH}
                          </span>
                        )}
                        label="Краткое описание"
                        maxLength={SPECIALIST_POST_SUMMARY_MAX_LENGTH}
                        minHeightClassName="min-h-[112px]"
                        onChange={(value) => {
                          setSummary(value);
                          setFieldErrors((currentErrors) => ({
                            ...currentErrors,
                            summary: undefined,
                          }));
                        }}
                        placeholder={SPECIALIST_SUMMARY_PLACEHOLDER}
                        rows={3}
                        value={summary}
                      />
                    ) : null}

                    <div className="grid gap-2 text-sm">
                      <FieldControlLabel>{mainTextLabel}</FieldControlLabel>
                      <TopicEditor
                        content={fields.secondary}
                        enableHeadings={isSpecialistAuthor}
                        errorMessage={fieldErrors.secondary}
                        invalid={Boolean(fieldErrors.secondary)}
                        minHeightClassName="min-h-[220px]"
                        onChange={(value) => updateField("secondary", value)}
                        placeholder={MAIN_TEXT_PLACEHOLDER}
                        scrollStorageKey={TOPIC_EDITOR_SCROLL_STORAGE_KEY}
                        shouldRestoreScroll={shouldRestoreScrollRef.current}
                      />
                    </div>

                    {isSpecialistAuthor ? (
                      <div className="grid gap-2 text-sm">
                        <FieldControlLabel>Заглавное фото</FieldControlLabel>
                        <CompactUploadField
                          accept={{
                            "image/jpeg": [".jpg", ".jpeg"],
                            "image/png": [".png"],
                          }}
                          cropAspectRatio="3:2"
                          cropImage
                          cropOutputHeight={SPECIALIST_COVER_OUTPUT_HEIGHT}
                          cropOutputWidth={SPECIALIST_COVER_OUTPUT_WIDTH}
                          documents={coverImageDocuments}
                          emptyTitle="Добавить фото"
                          helperText="JPG или PNG, 3:2"
                          id="topic-cover-photo"
                          multiple={false}
                          tileAspectRatio={SPECIALIST_COVER_ASPECT_RATIO}
                          onChange={(documents) => {
                            setCoverImageUrl(documents[0]?.url ?? null);
                          }}
                        />
                      </div>
                    ) : null}

                    {!user ? (
                      <>
                      <TextInputField
                        error={fieldErrors.guestEmail}
                        label="Оставьте ваш Email"
                        onChange={(value) => {
                          setGuestEmail(value);
                          setFieldErrors((currentErrors) => ({
                            ...currentErrors,
                            guestEmail: undefined,
                          }));
                        }}
                        placeholder="example@mail.com"
                        value={guestEmail}
                      />
                      <p className="-mt-3 type-caption text-[var(--label-tertiary)]">
                        Вы специалист?{" "}
                        <Link
                          href="/for-psychologists"
                          className="app-link-underline-always font-medium text-[var(--label-secondary)] hover:text-[var(--label-primary)]"
                        >
                          Вам сюда
                        </Link>
                      </p>
                      </>
                    ) : null}
                  </div>

                  <div className="flex justify-start">
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={isSubmitting}
                      isLoading={isSubmitting}
                      className="relative w-full min-w-[220px] min-[480px]:w-auto"
                    >
                      {submitLabel}
                    </Button>
                  </div>
                </form>
              ) : (
                <TopicCreationFormPlaceholder />
              )}
            </div>
          </section>
        </DesktopAppShell>
      </div>
    </div>
  );
}
