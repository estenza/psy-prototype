/* eslint-disable @next/next/no-img-element */

"use client";

import { cn } from "@heroui/react";
import { useEffect, useState } from "react";
import { ZoomableImage } from "@/components/ui/zoomable-image";
import { CloseIcon } from "@/components/ui/icons";
import type { SpecialistAttachedDocument } from "@/features/auth/types";
import { createPdfDocumentPreviewUrl } from "@/features/specialists/lib/document-preview";

type SpecialistDocumentPreviewProps = {
  className?: string;
  document: Pick<
    SpecialistAttachedDocument,
    "id" | "mimeType" | "name" | "previewUrl" | "url"
  >;
  onRemove?: () => void;
};

function DocumentIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-8 w-8" fill="none" aria-hidden="true">
      <path
        d="M5.75 2.25h5.42c.4 0 .78.16 1.06.44l2.58 2.58c.28.28.44.66.44 1.06v7.92A3.5 3.5 0 0 1 11.75 17.75h-6A3.5 3.5 0 0 1 2.25 14.25v-8.5A3.5 3.5 0 0 1 5.75 2.25Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M11.25 2.5v3.25c0 .55.45 1 1 1h3"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
      <path
        d="M6 10.25h6M6 13.25h4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function PdfPreviewImage({
  name,
}: {
  name: string;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setPreviewUrl(createPdfDocumentPreviewUrl(name) ?? null);
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [name]);

  if (!previewUrl) {
    return (
      <span className="grid size-full place-items-center text-[var(--accent-primary)] [&_svg]:size-8">
        <DocumentIcon />
      </span>
    );
  }

  return (
    <img
      src={previewUrl}
      alt={name}
      className="block size-full object-cover object-top"
    />
  );
}

export function SpecialistDocumentPreview({
  className,
  document,
  onRemove,
}: SpecialistDocumentPreviewProps) {
  const isImage = document.mimeType.startsWith("image/");
  const isPdf = document.mimeType === "application/pdf";
  const previewUrl = isImage
    ? document.url || document.previewUrl
    : document.previewUrl;

  return (
    <div
      className={cn(
        "group relative size-[112px] overflow-hidden rounded-[18px] border border-[var(--color-field-border)] bg-[var(--field-background)]",
        className,
      )}
      title={document.name}
    >
      {previewUrl ? (
        <ZoomableImage
          src={previewUrl}
          alt={document.name}
          className="block size-full object-cover object-top"
        />
      ) : isPdf ? (
        <PdfPreviewImage name={document.name} />
      ) : (
        <span className="grid size-full place-items-center text-[var(--accent-primary)] [&_svg]:size-8">
          <DocumentIcon />
        </span>
      )}
      {onRemove ? (
        <button
          type="button"
          className="absolute right-2 top-2 z-[1] grid size-7 place-items-center rounded-full bg-black/50 text-white opacity-0 transition-[background-color,opacity] hover:bg-black/70 focus-visible:opacity-100 group-hover:opacity-100 [&_svg]:!size-4"
          aria-label={`Удалить ${document.name}`}
          onClick={onRemove}
        >
          <CloseIcon />
        </button>
      ) : null}
    </div>
  );
}
