"use client";

import { Popover } from "@heroui/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-styles";
import { ExpandableContentToggle } from "@/components/ui/expandable-content-toggle";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { ZoomableImage } from "@/components/ui/zoomable-image";
import {
  QuestionButtonIcon,
  questionButtonClassName,
} from "@/components/ui/question-button";
import { createPdfDocumentPreviewUrl } from "@/features/specialists/lib/document-preview";
import { getTherapeuticApproachDescription } from "@/features/specialists/lib/therapeutic-approaches";
import type {
  AuthUser,
  SpecialistAttachedDocument,
  SpecialistEducationItem,
} from "@/features/auth/types";
import { useMobileViewport } from "@/hooks/use-mobile-viewport";

export function ProfileAboutSection({ description }: { description: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const shouldClamp = description.length > 320;

  return (
    <section className="surface-elevated rounded-[28px] px-4 py-3 min-[480px]:px-6 min-[480px]:py-5">
      <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
        О психологе
      </h4>
      <p
        className="mt-5 whitespace-pre-wrap type-body text-[var(--label-primary)]"
        style={
          shouldClamp && !isExpanded
            ? {
                display: "-webkit-box",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: 4,
                overflow: "hidden",
              }
            : undefined
        }
      >
        {description}
      </p>
      {shouldClamp ? (
        <div className="mt-4">
          <ExpandableContentToggle
            expanded={isExpanded}
            onToggle={() => setIsExpanded((currentValue) => !currentValue)}
          />
        </div>
      ) : null}
    </section>
  );
}

function getEducationTitle(item: SpecialistEducationItem) {
  return getUniqueEducationParts([
    item.institution,
    item.program,
    item.approach,
  ]).join(" · ");
}

function normalizeComparableEducationPart(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru-RU");
}

function getUniqueEducationParts(parts: Array<string | undefined>) {
  const seenParts = new Set<string>();

  return parts.flatMap((part) => {
    const value = part?.trim();

    if (!value) {
      return [];
    }

    const normalizedValue = normalizeComparableEducationPart(value);

    if (seenParts.has(normalizedValue)) {
      return [];
    }

    seenParts.add(normalizedValue);

    return [value];
  });
}

function formatEducationYearRange(year: string) {
  const normalizedYear = year.trim();
  const yearRangeMatch = normalizedYear.match(/^(\d{4})\s*[–—-]\s*(.+)$/u);

  if (!yearRangeMatch) {
    return normalizedYear;
  }

  return `${yearRangeMatch[1]} – ${yearRangeMatch[2].trim()}`;
}

function getEducationStartYear(year: string) {
  return year.trim().match(/^(\d{4})/u)?.[1] ?? "";
}

function getEducationYearLabel(item: SpecialistEducationItem) {
  if (item.status !== "in_progress") {
    return formatEducationYearRange(item.year);
  }

  const startYear = getEducationStartYear(item.year);

  return startYear ? `${startYear} – Обучается` : "Обучается";
}

function getTrainingStatusLabel(item: SpecialistEducationItem) {
  if (item.kind !== "training") {
    return "";
  }

  if (item.status === "completed") {
    return "завершено";
  }

  return "";
}

function getEducationMeta(item: SpecialistEducationItem) {
  return getUniqueEducationParts([
    item.program,
    item.qualification,
    item.approach,
    item.academicHours ? `${item.academicHours} ч` : "",
    getTrainingStatusLabel(item),
  ]).join(" · ");
}

function appendSentencePart(baseText: string, nextText: string) {
  const trimmedBaseText = baseText.trim();
  const trimmedNextText = nextText.trim();

  if (!trimmedBaseText) {
    return trimmedNextText;
  }

  if (!trimmedNextText) {
    return trimmedBaseText;
  }

  return `${trimmedBaseText}${/[.!?…:;»"]$/u.test(trimmedBaseText) ? "" : "."} ${trimmedNextText}`;
}

function quoteEducationMeta(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return "";
  }

  return /^«.*»$/u.test(trimmedValue) ? trimmedValue : `«${trimmedValue}»`;
}

function getEducationDescription(item: SpecialistEducationItem) {
  return appendSentencePart(item.institution, quoteEducationMeta(getEducationMeta(item)));
}

function ProfileEducationDocumentButton({
  document,
  educationTitle,
}: {
  document: SpecialistAttachedDocument;
  educationTitle: string;
}) {
  const isImage = document.mimeType.startsWith("image/");
  const isPdf = document.mimeType === "application/pdf";
  const [generatedPdfPreviewUrl, setGeneratedPdfPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isPdf || document.previewUrl) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setGeneratedPdfPreviewUrl(createPdfDocumentPreviewUrl(document.name) ?? null);
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [document.name, document.previewUrl, isPdf]);

  const previewUrl = isImage
    ? document.previewUrl || document.url
    : document.previewUrl || generatedPdfPreviewUrl;
  const zoomUrl = isImage ? document.url || previewUrl : previewUrl;
  const buttonContent = <span>Смотреть диплом</span>;
  const buttonClassNameValue = "app-link-underline inline-flex w-fit rounded-none p-0 type-caption-medium text-[var(--accent-primary)]";

  if (!previewUrl || !zoomUrl) {
    return (
      <a
        href={document.url}
        target="_blank"
        rel="noreferrer"
        className={buttonClassNameValue}
      >
        {buttonContent}
      </a>
    );
  }

  return (
    <ZoomableImage
      alt={`${document.name}. ${educationTitle}`}
      src={previewUrl}
      trigger={buttonContent}
      triggerClassName={buttonClassNameValue}
      wrapperClassName="contents"
      zoomSrc={zoomUrl}
    />
  );
}

export function ProfileEducationSection({
  education,
}: {
  education: SpecialistEducationItem[];
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const shouldClamp = education.length > 2;
  const visibleEducation = shouldClamp && !isExpanded
    ? education.slice(0, 2)
    : education;

  return (
    <section className="surface-elevated rounded-[28px] px-4 py-3 min-[480px]:px-6 min-[480px]:py-5">
      <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
        Образование
      </h4>
      {visibleEducation.length > 0 ? (
        <div className="mt-5 grid gap-6 type-body text-[var(--label-primary)]">
          {visibleEducation.map((item, index) => {
            const educationDocuments = (item.documents ?? []).filter(
              (document) => Boolean(document.url),
            );
            const educationTitle = getEducationTitle(item) || item.institution;
            const educationDescription = getEducationDescription(item);

            return (
              <div key={`${item.year}-${index}`} className="grid gap-1">
                <div>{getEducationYearLabel(item)}</div>
                <div>{educationDescription}</div>
                {educationDocuments.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-3">
                    {educationDocuments.map((document) => (
                      <ProfileEducationDocumentButton
                        key={document.id}
                        document={document}
                        educationTitle={educationTitle}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {shouldClamp ? (
        <div className="mt-4">
          <ExpandableContentToggle
            expanded={isExpanded}
            onToggle={() => setIsExpanded((currentValue) => !currentValue)}
          />
        </div>
      ) : null}
    </section>
  );
}

export function ProfileContactsSection({
  specialistMaxUrl,
  specialistTelegramUrl,
  specialistWhatsappUrl,
  readOnly = false,
}: Pick<
  AuthUser,
  "specialistMaxUrl" | "specialistTelegramUrl" | "specialistWhatsappUrl"
> & { readOnly?: boolean }) {
  const contacts = [
    specialistTelegramUrl ? { href: specialistTelegramUrl, label: "Telegram" } : null,
    specialistMaxUrl ? { href: specialistMaxUrl, label: "Max" } : null,
    specialistWhatsappUrl ? { href: specialistWhatsappUrl, label: "WhatsApp" } : null,
  ].filter((contact): contact is { href: string; label: string } => Boolean(contact));

  if (contacts.length === 0) {
    return null;
  }

  return (
    <section
      id="specialist-contacts"
      className="surface-elevated scroll-mt-24 rounded-[28px] px-4 py-3 min-[480px]:px-6 min-[480px]:py-5"
    >
      <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
        Контакты
      </h4>
      <div className="mt-5 flex flex-wrap gap-2">
        {contacts.map((contact) => (
          readOnly ? (
            <span
              key={contact.label}
              className={buttonClassName({ className: "h-10 px-4 type-body", variant: "secondary" })}
              aria-disabled="true"
            >
              {contact.label} · недоступно в демо
            </span>
          ) : <a
            key={contact.label}
            href={contact.href}
            target="_blank"
            rel="noreferrer noopener nofollow"
            className={buttonClassName({
              className: "h-10 px-4 type-body",
              variant: "secondary",
            })}
          >
            {contact.label}
          </a>
        ))}
      </div>
    </section>
  );
}

function TherapyMethodItem({ specialty }: { specialty: string }) {
  const isMobileViewport = useMobileViewport();
  const [isInfoSheetOpen, setIsInfoSheetOpen] = useState(false);
  const description = getTherapeuticApproachDescription(specialty);

  if (isMobileViewport) {
    return (
      <span className="inline-flex items-center gap-2 type-body text-[var(--label-primary)]">
        <span>{specialty}</span>
        <button
          type="button"
          aria-label={`Что такое ${specialty}`}
          className={questionButtonClassName}
          onClick={() => setIsInfoSheetOpen(true)}
        >
          <QuestionButtonIcon />
        </button>
        <MobileBottomSheet
          isOpen={isInfoSheetOpen}
          onOpenChange={setIsInfoSheetOpen}
          ariaLabel={`Что такое ${specialty}`}
        >
          <div className="grid gap-5 px-1 pb-1 pt-1">
            <div className="grid gap-2">
              <h3 className="type-h3 font-semibold text-[var(--label-primary)]">
                {specialty}
              </h3>
              <p className="type-body text-[var(--label-primary)]">
                {description}
              </p>
            </div>
            <Button
              className="w-full"
              size="md"
              variant="secondary"
              onPress={() => setIsInfoSheetOpen(false)}
            >
              Понятно
            </Button>
          </div>
        </MobileBottomSheet>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 type-body text-[var(--label-primary)]">
      <span>{specialty}</span>
      <Popover.Root>
        <Popover.Trigger
          aria-label={`Что такое ${specialty}`}
          className={questionButtonClassName}
        >
          <QuestionButtonIcon />
        </Popover.Trigger>
        <Popover.Content placement="top" className="max-w-[280px]">
          <Popover.Dialog className="p-3 type-caption text-[var(--label-primary)] outline-none">
            {description}
          </Popover.Dialog>
          <Popover.Arrow />
        </Popover.Content>
      </Popover.Root>
    </span>
  );
}

export function ProfileTherapyMethodsSection({ specialties }: { specialties: string[] }) {
  return (
    <section className="surface-elevated grid gap-5 rounded-[28px] px-4 py-3 min-[480px]:px-6 min-[480px]:py-5">
      <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
        Подход
      </h4>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {specialties.map((specialty) => (
          <TherapyMethodItem key={specialty} specialty={specialty} />
        ))}
      </div>
    </section>
  );
}

export function ProfileWorkTopicsSection({ workTopics }: { workTopics: string[] }) {
  return (
    <section
      id="specialist-work-topics"
      className="surface-elevated grid scroll-mt-24 gap-5 rounded-[28px] px-4 py-3 min-[480px]:px-6 min-[480px]:py-5"
    >
      <h4 className="type-h4 font-semibold text-[var(--label-primary)]">
        Работает с темами
      </h4>
      {workTopics.length > 0 ? (
        <div className="flex flex-wrap gap-x-4 gap-y-2 type-body text-[var(--label-primary)]">
          {workTopics.map((workTopic) => (
            <span key={workTopic}>{workTopic}</span>
          ))}
        </div>
      ) : null}
    </section>
  );
}
