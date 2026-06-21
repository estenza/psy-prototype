"use client";

import { cn } from "@heroui/react";
import { useState } from "react";
import { useDropzone } from "react-dropzone";
import type { SpecialistAttachedDocument } from "@/features/auth/types";
import { ImageCropModal } from "@/features/media/components/image-crop-modal";
import {
  buildCroppedImageDataUrl,
  DEFAULT_IMAGE_CROP_VALUE,
  type ImageCropValue,
} from "@/features/media/lib/image-upload";
import { SpecialistDocumentPreview } from "@/features/specialists/components/specialist-document-preview";
import { createPdfDocumentPreviewUrl } from "@/features/specialists/lib/document-preview";

type CompactUploadFieldProps = {
  accept?: Record<string, string[]>;
  aspectRatioErrorMessage?: string;
  aspectRatioTolerance?: number;
  cropAspectRatio?: `${number}:${number}`;
  cropImage?: boolean;
  cropOutputHeight?: number;
  cropOutputWidth?: number;
  documents: SpecialistAttachedDocument[];
  emptyTitle?: string;
  helperText?: string;
  id: string;
  multiple?: boolean;
  onChange: (documents: SpecialistAttachedDocument[]) => void;
  requiredAspectRatio?: number;
  tileAspectRatio?: number;
};

function createId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const value = typeof reader.result === "string" ? reader.result : null;

      if (!value) {
        reject(new Error("Не удалось прочитать файл."));
        return;
      }

      resolve(value);
    };

    reader.onerror = () => reject(new Error("Не удалось прочитать файл."));
    reader.readAsDataURL(file);
  });
}

function readImageDimensions(source: string) {
  return new Promise<{ height: number; width: number }>((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      resolve({
        height: image.naturalHeight,
        width: image.naturalWidth,
      });
    };
    image.onerror = () => reject(new Error("Не удалось проверить изображение."));
    image.src = source;
  });
}

async function assertImageAspectRatio({
  errorMessage,
  file,
  requiredAspectRatio,
  tolerance,
  url,
}: {
  errorMessage: string;
  file: File;
  requiredAspectRatio?: number;
  tolerance: number;
  url: string;
}) {
  if (!requiredAspectRatio || !file.type.startsWith("image/")) {
    return;
  }

  const dimensions = await readImageDimensions(url);
  const imageAspectRatio = dimensions.width / dimensions.height;
  const relativeDifference = Math.abs(imageAspectRatio - requiredAspectRatio) / requiredAspectRatio;

  if (relativeDifference > tolerance) {
    throw new Error(errorMessage);
  }
}

async function createDocumentPreviewUrl(file: File, url: string, previewAspectRatio = 1) {
  if (file.type === "application/pdf") {
    return createPdfDocumentPreviewUrl(file.name);
  }

  if (!file.type.startsWith("image/")) {
    return undefined;
  }

  try {
    const image = new Image();

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Не удалось подготовить превью."));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    const previewSize = 640;
    const imageAspectRatio = image.naturalWidth / image.naturalHeight;
    const shouldCropWidth = imageAspectRatio > previewAspectRatio;
    const sourceWidth = shouldCropWidth
      ? Math.round(image.naturalHeight * previewAspectRatio)
      : image.naturalWidth;
    const sourceHeight = shouldCropWidth
      ? image.naturalHeight
      : Math.round(image.naturalWidth / previewAspectRatio);
    const sourceX = Math.max(0, Math.round((image.naturalWidth - sourceWidth) / 2));
    const sourceY = Math.max(0, Math.round((image.naturalHeight - sourceHeight) / 2));
    const context = canvas.getContext("2d");

    if (!context || !sourceWidth || !sourceHeight) {
      return undefined;
    }

    canvas.width = Math.round(previewSize * previewAspectRatio);
    canvas.height = previewSize;
    context.drawImage(
      image,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      canvas.width,
      previewSize,
    );

    return canvas.toDataURL("image/png");
  } catch {
    return undefined;
  }
}

async function createDocumentFromFile({
  file,
  previewAspectRatio,
  url,
}: {
  file: File;
  previewAspectRatio?: number;
  url: string;
}) {
  const previewUrl = await createDocumentPreviewUrl(file, url, previewAspectRatio);

  return {
    id: createId("document"),
    mimeType: file.type || "application/octet-stream",
    name: file.name,
    previewUrl,
    size: file.size,
    status: "pending_review",
    url,
  } satisfies SpecialistAttachedDocument;
}

async function readDocumentFiles({
  aspectRatioErrorMessage,
  aspectRatioTolerance,
  files,
  previewAspectRatio,
  requiredAspectRatio,
}: {
  aspectRatioErrorMessage: string;
  aspectRatioTolerance: number;
  files: File[] | FileList | null;
  previewAspectRatio?: number;
  requiredAspectRatio?: number;
}) {
  const selectedFiles = Array.isArray(files) ? files : Array.from(files ?? []);
  const documents: SpecialistAttachedDocument[] = [];

  for (const file of selectedFiles) {
    const url = await readFileAsDataUrl(file);

    await assertImageAspectRatio({
      errorMessage: aspectRatioErrorMessage,
      file,
      requiredAspectRatio,
      tolerance: aspectRatioTolerance,
      url,
    });

    documents.push(await createDocumentFromFile({ file, previewAspectRatio, url }));
  }

  return documents;
}

function FlowPlusIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      className="size-5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 2L10 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
      <path
        d="M2 10H18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
      <path
        d="M10 1.25C10.4142 1.25 10.75 1.58579 10.75 2V9.25H18C18.4142 9.25 18.75 9.58579 18.75 10C18.75 10.4142 18.4142 10.75 18 10.75H10.75V18C10.75 18.4142 10.4142 18.75 10 18.75C9.58579 18.75 9.25 18.4142 9.25 18V10.75H2C1.58579 10.75 1.25 10.4142 1.25 10C1.25 9.58579 1.58579 9.25 2 9.25H9.25V2C9.25 1.58579 9.58579 1.25 10 1.25Z"
        fill="currentColor"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CompactUploadField({
  accept,
  aspectRatioErrorMessage = "Загрузите изображение в нужном соотношении сторон.",
  aspectRatioTolerance = 0.02,
  cropAspectRatio = "1:1",
  cropImage = false,
  cropOutputHeight = 800,
  cropOutputWidth = 800,
  documents,
  emptyTitle = "Добавить файл",
  helperText = "PDF, JPG или PNG",
  id,
  multiple = true,
  onChange,
  requiredAspectRatio,
  tileAspectRatio,
}: CompactUploadFieldProps) {
  const [uploadError, setUploadError] = useState("");
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [pendingCropSource, setPendingCropSource] = useState<string | null>(null);
  const [pendingCropValue, setPendingCropValue] = useState<ImageCropValue>(
    DEFAULT_IMAGE_CROP_VALUE,
  );
  const maxDocuments = multiple ? 5 : 1;
  const remainingDocumentSlots = Math.max(maxDocuments - documents.length, 0);
  const canUploadMore = remainingDocumentSlots > 0;
  const tileClassName = tileAspectRatio
    ? "h-[112px] w-[168px]"
    : "size-[112px]";
  const previewAspectRatio = tileAspectRatio ?? 1;

  const { getInputProps, getRootProps, isDragActive, open } = useDropzone({
    accept: accept ?? {
      "application/pdf": [".pdf"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
    },
    disabled: !canUploadMore,
    maxFiles: Math.max(1, remainingDocumentSlots),
    multiple,
    noClick: true,
    onDropAccepted: async (acceptedFiles) => {
      setUploadError("");

      try {
        const selectedFiles = acceptedFiles.slice(0, remainingDocumentSlots);
        const firstFile = selectedFiles[0];

        if (cropImage && firstFile?.type.startsWith("image/")) {
          const nextImage = await readFileAsDataUrl(firstFile);

          setPendingCropFile(firstFile);
          setPendingCropSource(nextImage);
          setPendingCropValue(DEFAULT_IMAGE_CROP_VALUE);
          return;
        }

        const nextDocuments = await readDocumentFiles({
          aspectRatioErrorMessage,
          aspectRatioTolerance,
          files: selectedFiles,
          previewAspectRatio,
          requiredAspectRatio,
        });

        onChange(
          multiple
            ? [...documents, ...nextDocuments].slice(0, maxDocuments)
            : nextDocuments.slice(0, 1),
        );
      } catch (error) {
        setUploadError(error instanceof Error ? error.message : "Не удалось загрузить файл.");
      }
    },
    onDropRejected: (fileRejections) => {
      setUploadError(
        documents.length >= maxDocuments || fileRejections.length > remainingDocumentSlots
          ? `Можно загрузить до ${maxDocuments} файлов.`
          : "Загрузите файл подходящего формата.",
      );
    },
  });

  return (
    <div className="grid gap-2">
      <div
        {...getRootProps()}
        className="flex flex-wrap items-start gap-3"
      >
        <input {...getInputProps({ id })} />

        {documents.map((document) => (
          <SpecialistDocumentPreview
            key={document.id}
            className={tileClassName}
            document={document}
            onRemove={() => onChange(documents.filter((item) => item.id !== document.id))}
          />
        ))}

        {canUploadMore ? (
          <div
            role="button"
            tabIndex={0}
            aria-label={isDragActive ? "Отпустите файл" : emptyTitle}
            className={cn(
              "grid cursor-pointer place-items-center rounded-[18px] border border-dashed text-[var(--accent-primary)] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--field-focus-border)]",
              tileClassName,
              isDragActive
                ? "border-[var(--field-focus-border)] bg-[var(--accent-primary-soft)]"
                : "border-[var(--color-field-border)] bg-[var(--field-background)] hover:border-[var(--color-field-border-hover)] hover:bg-[var(--color-field-hover)]",
            )}
            onClick={(event) => {
              event.stopPropagation();
              open();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                open();
              }
            }}
          >
            <FlowPlusIcon />
            <span className="sr-only">
              {helperText}
            </span>
          </div>
        ) : null}
      </div>

      {uploadError ? (
        <p className="type-caption text-[var(--danger)]">
          {uploadError}
        </p>
      ) : null}

      {pendingCropSource ? (
        <ImageCropModal
          aspectRatio={cropAspectRatio}
          helperText={helperText}
          imageSrc={pendingCropSource}
          isOpen={Boolean(pendingCropSource)}
          label={emptyTitle}
          value={pendingCropValue}
          onApply={async (nextValue) => {
            if (!pendingCropFile) {
              return;
            }

            try {
              const nextUrl = await buildCroppedImageDataUrl({
                crop: nextValue,
                outputHeight: cropOutputHeight,
                outputWidth: cropOutputWidth,
                sourceImage: pendingCropSource,
              });

              if (!nextUrl) {
                throw new Error("Не удалось подготовить изображение.");
              }

              const nextDocument = await createDocumentFromFile({
                file: pendingCropFile,
                previewAspectRatio,
                url: nextUrl,
              });

              onChange(
                multiple
                  ? [...documents, nextDocument].slice(0, maxDocuments)
                  : [nextDocument],
              );
              setPendingCropFile(null);
              setPendingCropSource(null);
              setPendingCropValue(DEFAULT_IMAGE_CROP_VALUE);
            } catch (error) {
              setUploadError(
                error instanceof Error ? error.message : "Не удалось загрузить файл.",
              );
            }
          }}
          onClose={() => {
            setPendingCropFile(null);
            setPendingCropSource(null);
            setPendingCropValue(DEFAULT_IMAGE_CROP_VALUE);
          }}
        />
      ) : null}
    </div>
  );
}
