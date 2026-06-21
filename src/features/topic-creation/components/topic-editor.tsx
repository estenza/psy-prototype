"use client";

import { FieldError, ScrollShadow } from "@heroui/react";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor } from "@tiptap/react";
import { HoverTooltip } from "@/components/ui/hover-tooltip";
import {
  TopicEditorBoldIcon,
  TopicEditorBulletListIcon,
  TopicEditorCaptionIcon,
  TopicEditorHeadingIcon,
  TopicEditorImageIcon,
  TopicEditorLinkIcon,
  TopicEditorOrderedListIcon,
  TopicEditorQuoteIcon,
  TopicEditorSubheadingIcon,
  TopicEditorThirdLevelHeadingIcon,
  TopicEditorVideoIcon,
} from "@/features/topic-creation/components/topic-creation-icons";
import { CaptionMark } from "@/features/topic-creation/extensions/caption-mark";
import { EmbeddedMedia } from "@/features/topic-creation/extensions/embedded-media";
import { hasTopicBodyContent } from "@/features/topic-creation/lib/draft-storage";

type TopicEditorProps = {
  content: string;
  enableHeadings?: boolean;
  errorMessage?: string;
  invalid?: boolean;
  minHeightClassName?: string;
  onBlur?: () => void;
  onChange: (nextContent: string) => void;
  placeholder: string;
  scrollStorageKey?: string;
  shouldRestoreScroll?: boolean;
};

type ToolbarButtonProps = {
  active?: boolean;
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
};

function normalizeUrl(url: string) {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  return `https://${url}`;
}

type PastedInlineMark = "caption" | "em" | "strong";

function getInlineStyleMarks(element: HTMLElement) {
  const marks: PastedInlineMark[] = [];
  const fontWeight = element.style.fontWeight;
  const fontStyle = element.style.fontStyle;

  if (element.dataset.caption === "true") {
    marks.push("caption");
  }

  if (/^(bold(er)?|[5-9]\d{2,})$/i.test(fontWeight)) {
    marks.push("strong");
  }

  if (fontStyle === "italic") {
    marks.push("em");
  }

  return marks;
}

function createInlineMarkElement(ownerDocument: Document, mark: PastedInlineMark) {
  if (mark === "caption") {
    const wrapper = ownerDocument.createElement("span");
    wrapper.dataset.caption = "true";
    return wrapper;
  }

  return ownerDocument.createElement(mark);
}

function replaceElementWithMarkedContent(element: HTMLElement, marks: PastedInlineMark[]) {
  const ownerDocument = element.ownerDocument;
  const wrappers = marks.map((mark) => createInlineMarkElement(ownerDocument, mark));

  if (wrappers.length === 0) {
    element.replaceWith(...Array.from(element.childNodes));
    return;
  }

  wrappers.forEach((wrapper, index) => {
    const nextWrapper = wrappers[index + 1];

    if (nextWrapper) {
      wrapper.appendChild(nextWrapper);
    }
  });

  const rootWrapper = wrappers[0];
  const targetWrapper = wrappers[wrappers.length - 1];

  while (element.firstChild) {
    targetWrapper.appendChild(element.firstChild);
  }

  element.replaceWith(rootWrapper);
}

function isIgnorableWhitespaceNode(node: Node) {
  return node.nodeType === Node.TEXT_NODE && !node.textContent?.trim();
}

function isElementTag(element: Element, tags: string[]) {
  return tags.includes(element.tagName.toLowerCase());
}

function hasDirectBlockChildren(element: HTMLElement) {
  const blockTags = [
    "blockquote",
    "div",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "li",
    "ol",
    "p",
    "pre",
    "section",
    "ul",
  ];

  return Array.from(element.children).some((child) => (
    isElementTag(child, blockTags)
  ));
}

function convertElementToParagraph(element: HTMLElement) {
  const paragraph = element.ownerDocument.createElement("p");

  while (element.firstChild) {
    paragraph.appendChild(element.firstChild);
  }

  if (!paragraph.textContent?.trim() && paragraph.childNodes.length === 0) {
    paragraph.appendChild(element.ownerDocument.createElement("br"));
  }

  element.replaceWith(paragraph);
}

function unwrapElement(element: HTMLElement) {
  element.replaceWith(...Array.from(element.childNodes));
}

function normalizePastedBlockElements(
  root: HTMLElement,
  { allowHeadings }: { allowHeadings: boolean },
) {
  const paragraphLikeTags = [
    "div",
    "pre",
    "section",
  ];
  const headingTags = ["h1", "h2", "h3", "h4", "h5", "h6"];
  const paragraphLikeSelector = [
    ...paragraphLikeTags,
    ...headingTags,
  ].join(",");

  Array.from(root.querySelectorAll(paragraphLikeSelector))
    .reverse()
    .forEach((element) => {
      if (!(element instanceof HTMLElement)) {
        return;
      }

      if (hasDirectBlockChildren(element)) {
        unwrapElement(element);
        return;
      }

      if (allowHeadings && isElementTag(element, headingTags)) {
        const normalizedHeading = element.ownerDocument.createElement(
          element.tagName.toLowerCase() === "h1"
            ? "h1"
            : element.tagName.toLowerCase() === "h2"
              ? "h2"
              : "h3",
        );

        while (element.firstChild) {
          normalizedHeading.appendChild(element.firstChild);
        }

        element.replaceWith(normalizedHeading);
        return;
      }

      convertElementToParagraph(element);
    });
}

function splitParagraphAtConsecutiveBreaks(paragraph: HTMLParagraphElement) {
  const groups: Node[][] = [[]];
  let pendingBreaks: HTMLBRElement[] = [];

  Array.from(paragraph.childNodes).forEach((childNode) => {
    if (childNode instanceof HTMLBRElement) {
      pendingBreaks.push(childNode);
      return;
    }

    if (pendingBreaks.length > 0 && isIgnorableWhitespaceNode(childNode)) {
      return;
    }

    if (pendingBreaks.length >= 2) {
      groups.push([]);
    } else if (pendingBreaks.length === 1) {
      groups[groups.length - 1].push(pendingBreaks[0]);
    }

    pendingBreaks = [];
    groups[groups.length - 1].push(childNode);
  });

  if (pendingBreaks.length === 1) {
    groups[groups.length - 1].push(pendingBreaks[0]);
  } else if (pendingBreaks.length >= 2) {
    groups.push([]);
  }

  if (groups.length <= 1) {
    return;
  }

  const normalizedParagraphs = groups
    .map((group) => {
      const nextParagraph = paragraph.ownerDocument.createElement("p");

      group.forEach((node) => {
        nextParagraph.appendChild(node);
      });

      return nextParagraph;
    })
    .filter((nextParagraph) => (
      nextParagraph.textContent?.trim()
      || Array.from(nextParagraph.childNodes).some((node) => (
        node instanceof HTMLElement && node.tagName.toLowerCase() !== "br"
      ))
    ));

  paragraph.replaceWith(...normalizedParagraphs);
}

function normalizePastedParagraphBreaks(root: HTMLElement) {
  root.querySelectorAll("p").forEach((paragraph) => {
    splitParagraphAtConsecutiveBreaks(paragraph);
  });
}

function normalizePastedHtml(
  html: string,
  { allowHeadings }: { allowHeadings: boolean },
) {
  if (!html.trim() || typeof window === "undefined") {
    return html;
  }

  const parsedDocument = new DOMParser().parseFromString(html, "text/html");

  parsedDocument.body.querySelectorAll("meta, script, style").forEach((element) => {
    element.remove();
  });

  normalizePastedBlockElements(parsedDocument.body, { allowHeadings });

  parsedDocument.body.querySelectorAll("span, font").forEach((element) => {
    if (!(element instanceof HTMLElement)) {
      return;
    }

    replaceElementWithMarkedContent(element, getInlineStyleMarks(element));
  });

  normalizePastedParagraphBreaks(parsedDocument.body);

  return parsedDocument.body.innerHTML;
}

function normalizeVisibleHtmlEntities(html: string) {
  return html.replace(/&amp;(?:nbsp|#160|#x0*a0);/gi, "\u00A0");
}

function ToolbarButton({
  active = false,
  disabled = false,
  icon,
  label,
  onClick,
}: ToolbarButtonProps) {
  return (
    <HoverTooltip label={label}>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={label}
        aria-pressed={active || undefined}
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-transparent text-[var(--label-tertiary)] transition-colors hover:bg-transparent hover:text-[var(--accent-primary)] data-[hovered=true]:bg-transparent data-[hovered=true]:text-[var(--accent-primary)] ${
          disabled ? "cursor-default opacity-40" : ""
        }`.trim()}
      >
        <span className="inline-flex items-center justify-center">{icon}</span>
      </button>
    </HoverTooltip>
  );
}

export function TopicEditor({
  content,
  enableHeadings = false,
  errorMessage = "Добавьте текст темы, чтобы людям было на что откликнуться.",
  invalid = false,
  minHeightClassName = "min-h-[112px]",
  onBlur,
  onChange,
  placeholder,
  scrollStorageKey,
  shouldRestoreScroll = false,
}: TopicEditorProps) {
  const isEditorEmpty = !hasTopicBodyContent(content);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);
  const hasRestoredContentScrollRef = useRef(false);
  const pendingPasteScrollPositionRef = useRef<{
    x: number;
    y: number;
  } | null>(null);

  function restorePasteScrollPosition() {
    const savedPosition = pendingPasteScrollPositionRef.current;

    if (!savedPosition) {
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo(savedPosition.x, savedPosition.y);
        pendingPasteScrollPositionRef.current = null;
      });
    });
  }

  const editor = useEditor(
    {
      content: normalizeVisibleHtmlEntities(content),
      immediatelyRender: false,
      editorProps: {
        attributes: {
          class: `${minHeightClassName} px-4 pb-5 pt-2 type-body`,
        },
        transformPastedHTML: (html) => normalizePastedHtml(html, {
          allowHeadings: enableHeadings,
        }),
        handleDOMEvents: {
          paste: () => {
            pendingPasteScrollPositionRef.current = {
              x: window.scrollX,
              y: window.scrollY,
            };

            return false;
          },
        },
        handleScrollToSelection: () => {
          if (!pendingPasteScrollPositionRef.current) {
            return false;
          }

          restorePasteScrollPosition();
          return true;
        },
      },
      extensions: [
        StarterKit.configure({
          code: false,
          codeBlock: false,
          dropcursor: false,
          gapcursor: false,
          heading: enableHeadings ? { levels: [1, 2, 3] } : false,
          horizontalRule: false,
          strike: false,
        }),
        Link.configure({
          autolink: false,
          defaultProtocol: "https",
          openOnClick: false,
        }),
        Image,
        CaptionMark,
        EmbeddedMedia,
      ],
      onBlur() {
        onBlur?.();
      },
      onUpdate({ editor: currentEditor }) {
        onChange(currentEditor.getHTML());

        if (pendingPasteScrollPositionRef.current) {
          restorePasteScrollPosition();
        }
      },
    },
    [enableHeadings, minHeightClassName, placeholder],
  );

  useEffect(() => {
    if (!editor) {
      return;
    }

    const normalizedContent = normalizeVisibleHtmlEntities(content);

    if (editor.getHTML() !== normalizedContent) {
      editor.commands.setContent(normalizedContent || "", { emitUpdate: false });
    }
  }, [content, editor]);

  useLayoutEffect(() => {
    if (
      !shouldRestoreScroll
      || !scrollStorageKey
      || hasRestoredContentScrollRef.current
      || typeof window === "undefined"
    ) {
      return;
    }

    const rawScrollTop = window.sessionStorage.getItem(scrollStorageKey);
    const savedScrollTop = rawScrollTop ? Number.parseInt(rawScrollTop, 10) : 0;

    if (!Number.isFinite(savedScrollTop) || savedScrollTop <= 0) {
      hasRestoredContentScrollRef.current = true;
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const scrollElement = contentScrollRef.current;

        if (!scrollElement) {
          return;
        }

        scrollElement.scrollTop = Math.min(
          savedScrollTop,
          Math.max(scrollElement.scrollHeight - scrollElement.clientHeight, 0),
        );
        hasRestoredContentScrollRef.current = true;
      });
    });
  }, [content, scrollStorageKey, shouldRestoreScroll]);

  useEffect(() => {
    if (!scrollStorageKey || typeof window === "undefined") {
      return;
    }

    const scrollElement = contentScrollRef.current;

    if (!scrollElement) {
      return;
    }

    function saveScrollPosition() {
      window.sessionStorage.setItem(
        scrollStorageKey as string,
        String(scrollElement?.scrollTop ?? 0),
      );
    }

    scrollElement.addEventListener("scroll", saveScrollPosition, { passive: true });
    window.addEventListener("beforeunload", saveScrollPosition);

    return () => {
      saveScrollPosition();
      scrollElement.removeEventListener("scroll", saveScrollPosition);
      window.removeEventListener("beforeunload", saveScrollPosition);
    };
  }, [scrollStorageKey]);

  function handleLink() {
    if (!editor) {
      return;
    }

    const previousUrl = editor.getAttributes("link").href as string | undefined;
    const requestedUrl = window.prompt(
      "Введите ссылку. Пустое значение удалит текущую ссылку.",
      previousUrl ?? "https://",
    );

    if (requestedUrl === null) {
      return;
    }

    if (!requestedUrl.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: normalizeUrl(requestedUrl.trim()) })
      .run();
  }

  function handleImage() {
    if (!editor) {
      return;
    }

    const requestedUrl = window.prompt(
      "Вставьте прямую ссылку на изображение.",
      "https://",
    );

    if (!requestedUrl?.trim()) {
      return;
    }

    editor.chain().focus().setImage({ src: normalizeUrl(requestedUrl.trim()) }).run();
  }

  function handleVideo() {
    if (!editor) {
      return;
    }

    const requestedUrl = window.prompt(
      "Вставьте embed-ссылку или iframe-код.",
      "https://",
    );

    if (!requestedUrl?.trim()) {
      return;
    }

    const wasInserted = editor
      .chain()
      .focus()
      .setEmbeddedMedia(requestedUrl.trim())
      .run();

    if (!wasInserted) {
      window.alert(
        "Не удалось встроить этот embed. Проверьте ссылку или iframe-код.",
      );
    }
  }

  return (
    <div className="space-y-3">
      <div
        className="topic-editor-shell relative overflow-visible rounded-[16px]"
        data-invalid={invalid || undefined}
      >
        <ScrollShadow
          orientation="horizontal"
          hideScrollBar
          size={48}
          className="topic-editor-toolbar px-2 py-2"
        >
          <div className="flex w-max min-w-full flex-nowrap items-center gap-0 min-[480px]:w-auto min-[480px]:min-w-0 min-[480px]:flex-wrap">
            <ToolbarButton
              label="Жирный"
              icon={<TopicEditorBoldIcon />}
              disabled={!editor || !editor.can().chain().focus().toggleBold().run()}
              active={editor?.isActive("bold")}
              onClick={() => editor?.chain().focus().toggleBold().run()}
            />
            <ToolbarButton
              label="Caption"
              icon={<TopicEditorCaptionIcon />}
              disabled={!editor}
              active={editor?.isActive("caption")}
              onClick={() => editor?.chain().focus().toggleCaption().run()}
            />
            {enableHeadings ? (
              <>
                <ToolbarButton
                  label="Заголовок"
                  icon={<TopicEditorHeadingIcon />}
                  disabled={!editor}
                  active={editor?.isActive("heading", { level: 1 })}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                />
                <ToolbarButton
                  label="Подзаголовок"
                  icon={<TopicEditorSubheadingIcon />}
                  disabled={!editor}
                  active={editor?.isActive("heading", { level: 2 })}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                />
                <ToolbarButton
                  label="Заголовок 3"
                  icon={<TopicEditorThirdLevelHeadingIcon />}
                  disabled={!editor}
                  active={editor?.isActive("heading", { level: 3 })}
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                />
              </>
            ) : null}
            <ToolbarButton
              label="Цитата"
              icon={<TopicEditorQuoteIcon />}
              disabled={!editor}
              active={editor?.isActive("blockquote")}
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            />
            <ToolbarButton
              label="Ссылка"
              icon={<TopicEditorLinkIcon />}
              disabled={!editor}
              active={editor?.isActive("link")}
              onClick={handleLink}
            />
            <ToolbarButton
              label="Изображение"
              icon={<TopicEditorImageIcon />}
              disabled={!editor}
              onClick={handleImage}
            />
            <ToolbarButton
              label="Видео"
              icon={<TopicEditorVideoIcon />}
              disabled={!editor}
              onClick={handleVideo}
            />
            <ToolbarButton
              label="Нумерованный список"
              icon={<TopicEditorOrderedListIcon />}
              disabled={!editor}
              active={editor?.isActive("orderedList")}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            />
            <ToolbarButton
              label="Маркированный список"
              icon={<TopicEditorBulletListIcon />}
              disabled={!editor}
              active={editor?.isActive("bulletList")}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            />
          </div>
        </ScrollShadow>

        <div
          ref={contentScrollRef}
          data-allow-native-wheel="true"
          className="topic-editor-content relative max-h-[480px] overflow-y-auto overscroll-contain"
        >
          {isEditorEmpty ? (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute left-4 top-2 select-none type-body text-[var(--label-quaternary)]"
            >
              {placeholder}
            </p>
          ) : null}
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            <div
              aria-hidden="true"
              className={`ProseMirror ${minHeightClassName} px-4 pb-5 pt-2 type-body`}
            >
              {content ? (
                <div dangerouslySetInnerHTML={{ __html: content }} />
              ) : null}
            </div>
          )}
        </div>
      </div>

      {invalid ? <FieldError>{errorMessage}</FieldError> : null}
      </div>
  );
}
