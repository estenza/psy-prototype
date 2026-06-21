/* eslint-disable @next/next/no-img-element */

"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-styles";
import {
  fieldControlLabelClassName,
} from "@/components/ui/field-control";
import { ZoomableImage } from "@/components/ui/zoomable-image";

export type PhotoCropRect = {
  size: number;
  x: number;
  y: number;
};

type CropHandle = "e" | "n" | "ne" | "nw" | "s" | "se" | "sw" | "w";

const PHOTO_ACCEPT = ".jpg,.jpeg,.png";
const DEFAULT_PHOTO_OUTPUT_WIDTH = 512;
const DEFAULT_PHOTO_OUTPUT_HEIGHT = 512;
const DEFAULT_PHOTO_CROP_RECT: PhotoCropRect = {
  size: 70,
  x: 15,
  y: 15,
};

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

    reader.onerror = () => {
      reject(new Error("Не удалось прочитать файл."));
    };

    reader.readAsDataURL(file);
  });
}

function getPhotoImageBounds(aspectRatio: number) {
  return aspectRatio >= 1
    ? {
        height: 100 / aspectRatio,
        width: 100,
        x: 0,
        y: (100 - (100 / aspectRatio)) / 2,
      }
    : {
        height: 100,
        width: aspectRatio * 100,
        x: (100 - (aspectRatio * 100)) / 2,
        y: 0,
      };
}

function getCropHeight(size: number, targetAspectRatio: number) {
  return size / targetAspectRatio;
}

function getInitialPhotoCropRect(
  imageAspectRatio: number,
  targetAspectRatio: number,
) {
  const imageBounds = getPhotoImageBounds(imageAspectRatio);
  const width = Math.min(
    imageBounds.width,
    imageBounds.height * targetAspectRatio,
  ) * 0.78;
  const height = getCropHeight(width, targetAspectRatio);

  return {
    size: width,
    x: imageBounds.x + (imageBounds.width - width) / 2,
    y: imageBounds.y + (imageBounds.height - height) / 2,
  };
}

function clampPhotoCropRect(
  nextRect: PhotoCropRect,
  imageBounds: ReturnType<typeof getPhotoImageBounds>,
  targetAspectRatio: number,
) {
  const minSize = Math.min(24, imageBounds.width, imageBounds.height * targetAspectRatio);
  const maxSize = Math.min(imageBounds.width, imageBounds.height * targetAspectRatio);
  const size = Math.max(minSize, Math.min(maxSize, nextRect.size));
  const height = getCropHeight(size, targetAspectRatio);
  const x = Math.max(
    imageBounds.x,
    Math.min(imageBounds.x + imageBounds.width - size, nextRect.x),
  );
  const y = Math.max(
    imageBounds.y,
    Math.min(imageBounds.y + imageBounds.height - height, nextRect.y),
  );

  return { size, x, y };
}

function loadPhotoImage(sourceImage: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Не удалось обработать фото."));
    image.src = sourceImage;
  });
}

export function normalizePhotoCropRect(
  value: Partial<PhotoCropRect> | null | undefined,
) {
  const size = value?.size;
  const x = value?.x;
  const y = value?.y;

  if (
    !Number.isFinite(size)
    || !Number.isFinite(x)
    || !Number.isFinite(y)
  ) {
    return null;
  }

  return {
    size: size as number,
    x: x as number,
    y: y as number,
  };
}

export async function buildCroppedPhotoDataUrl({
  aspectRatio = 1,
  cropRect,
  outputHeight = DEFAULT_PHOTO_OUTPUT_HEIGHT,
  outputWidth = DEFAULT_PHOTO_OUTPUT_WIDTH,
  sourceImage,
}: {
  aspectRatio?: number;
  cropRect: PhotoCropRect | null;
  outputHeight?: number;
  outputWidth?: number;
  sourceImage: string | null;
}) {
  if (!sourceImage) {
    return null;
  }

  const image = await loadPhotoImage(sourceImage);
  const imageAspectRatio = image.naturalWidth / image.naturalHeight;
  const imageBounds = getPhotoImageBounds(imageAspectRatio);
  const resolvedCropRect = clampPhotoCropRect(
    cropRect ?? getInitialPhotoCropRect(imageAspectRatio, aspectRatio),
    imageBounds,
    aspectRatio,
  );
  const cropHeight = getCropHeight(resolvedCropRect.size, aspectRatio);
  const sourceX = Math.max(
    0,
    Math.round(((resolvedCropRect.x - imageBounds.x) / imageBounds.width) * image.naturalWidth),
  );
  const sourceY = Math.max(
    0,
    Math.round(((resolvedCropRect.y - imageBounds.y) / imageBounds.height) * image.naturalHeight),
  );
  const sourceWidth = Math.min(
    image.naturalWidth - sourceX,
    Math.round((resolvedCropRect.size / imageBounds.width) * image.naturalWidth),
  );
  const sourceHeight = Math.min(
    image.naturalHeight - sourceY,
    Math.round((cropHeight / imageBounds.height) * image.naturalHeight),
  );
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  canvas.width = outputWidth;
  canvas.height = outputHeight;

  if (!context) {
    throw new Error("Не удалось подготовить фото.");
  }

  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    outputWidth,
    outputHeight,
  );

  return canvas.toDataURL("image/jpeg", 0.86);
}

export function PhotoUploadField({
  aspectRatio = 1,
  cropRect,
  editLabel = "Редактирование",
  emptyTitle = "Загрузить фото",
  id,
  onChange,
  onCropChange,
  previewLabel = "Превью",
  value,
}: {
  aspectRatio?: number;
  cropRect: PhotoCropRect | null;
  editLabel?: string;
  emptyTitle?: string;
  id: string;
  onChange: (value: string | null) => void;
  onCropChange: (value: PhotoCropRect | null) => void;
  previewLabel?: string;
  value: string | null;
}) {
  const [uploadError, setUploadError] = useState("");
  const [imageAspectRatio, setImageAspectRatio] = useState(1);
  const resolvedCropRect = cropRect ?? DEFAULT_PHOTO_CROP_RECT;
  const dragStartRef = useRef<{
    action: "move" | "resize";
    handle?: CropHandle;
    pointerX: number;
    pointerY: number;
    rect: PhotoCropRect;
  } | null>(null);
  const imageBounds = getPhotoImageBounds(imageAspectRatio);
  const cropHeight = getCropHeight(resolvedCropRect.size, aspectRatio);
  const imageStyle = {
    height: `${imageBounds.height}%`,
    left: `${imageBounds.x}%`,
    top: `${imageBounds.y}%`,
    width: `${imageBounds.width}%`,
  };
  const previewImageStyle = {
    height: `${(imageBounds.height / cropHeight) * 100}%`,
    left: `${((imageBounds.x - resolvedCropRect.x) / resolvedCropRect.size) * 100}%`,
    top: `${((imageBounds.y - resolvedCropRect.y) / cropHeight) * 100}%`,
    width: `${(imageBounds.width / resolvedCropRect.size) * 100}%`,
  };

  function updateCropRect(nextRect: PhotoCropRect) {
    onCropChange(clampPhotoCropRect(nextRect, imageBounds, aspectRatio));
  }

  function handleCropPointerDown(event: PointerEvent<HTMLElement>, handle?: CropHandle) {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartRef.current = {
      action: handle ? "resize" : "move",
      handle,
      pointerX: event.clientX,
      pointerY: event.clientY,
      rect: resolvedCropRect,
    };
  }

  function handleCropPointerMove(event: PointerEvent<HTMLDivElement>) {
    const dragStart = dragStartRef.current;

    if (!dragStart) {
      return;
    }

    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const deltaX = ((event.clientX - dragStart.pointerX) / rect.width) * 100;
    const deltaY = ((event.clientY - dragStart.pointerY) / rect.height) * 100;

    if (dragStart.action === "move") {
      updateCropRect({
        ...dragStart.rect,
        x: dragStart.rect.x + deltaX,
        y: dragStart.rect.y + deltaY,
      });
      return;
    }

    const handle = dragStart.handle ?? "se";
    const sizeCandidates: number[] = [];

    if (handle.includes("e")) sizeCandidates.push(dragStart.rect.size + deltaX);
    if (handle.includes("s")) sizeCandidates.push(dragStart.rect.size + (deltaY * aspectRatio));
    if (handle.includes("w")) sizeCandidates.push(dragStart.rect.size - deltaX);
    if (handle.includes("n")) sizeCandidates.push(dragStart.rect.size - (deltaY * aspectRatio));

    const nextSize = sizeCandidates.reduce((selectedSize, candidateSize) => (
      Math.abs(candidateSize - dragStart.rect.size) > Math.abs(selectedSize - dragStart.rect.size)
        ? candidateSize
        : selectedSize
    ), dragStart.rect.size);
    const previousHeight = getCropHeight(dragStart.rect.size, aspectRatio);
    const nextHeight = getCropHeight(nextSize, aspectRatio);
    let nextX = dragStart.rect.x;
    let nextY = dragStart.rect.y;

    if (handle.includes("w")) {
      nextX = dragStart.rect.x + dragStart.rect.size - nextSize;
    } else if (!handle.includes("e")) {
      nextX = dragStart.rect.x + (dragStart.rect.size - nextSize) / 2;
    }

    if (handle.includes("n")) {
      nextY = dragStart.rect.y + previousHeight - nextHeight;
    } else if (!handle.includes("s")) {
      nextY = dragStart.rect.y + (previousHeight - nextHeight) / 2;
    }

    updateCropRect({
      size: nextSize,
      x: nextX,
      y: nextY,
    });
  }

  function handleCropPointerUp(event: PointerEvent<HTMLDivElement>) {
    dragStartRef.current = null;
    const target = event.target instanceof HTMLElement ? event.target : null;

    if (target?.hasPointerCapture(event.pointerId)) {
      target.releasePointerCapture(event.pointerId);
    } else if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setUploadError("");
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    try {
      onCropChange(null);
      onChange(await readFileAsDataUrl(file));
      event.target.value = "";
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Не удалось загрузить фото.");
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <input
          id={id}
          type="file"
          accept={PHOTO_ACCEPT}
          className="sr-only"
          onChange={handleFileChange}
        />
        <label
          htmlFor={id}
          className={buttonClassName({
            className: "w-fit cursor-pointer",
            size: "md",
            variant: "secondary",
          })}
        >
          {value ? "Заменить фото" : emptyTitle}
        </label>
        {value ? (
          <Button
            type="button"
            variant="quaternary-accent"
            size="md"
            onPress={() => {
              onCropChange(null);
              onChange(null);
            }}
          >
            Удалить
          </Button>
        ) : null}
      </div>

      {value ? (
        <div className="grid gap-8 min-[640px]:grid-cols-[minmax(0,320px)_180px]">
          <div className="grid gap-3">
            <p className={fieldControlLabelClassName}>{editLabel}</p>
            <div
              className="relative aspect-square w-full max-w-[320px] touch-none select-none overflow-hidden rounded-[16px] bg-black"
              onPointerDown={(event) => handleCropPointerDown(event)}
              onPointerMove={handleCropPointerMove}
              onPointerUp={handleCropPointerUp}
              onPointerCancel={handleCropPointerUp}
            >
              <img
                src={value}
                alt=""
                draggable={false}
                className="pointer-events-none absolute max-w-none select-none"
                onLoad={(event) => {
                  const image = event.currentTarget;
                  const nextAspectRatio = image.naturalWidth / image.naturalHeight;

                  if (Number.isFinite(nextAspectRatio) && nextAspectRatio > 0) {
                    const nextImageBounds = getPhotoImageBounds(nextAspectRatio);

                    setImageAspectRatio(nextAspectRatio);
                    onCropChange(
                      cropRect
                        ? clampPhotoCropRect(cropRect, nextImageBounds, aspectRatio)
                        : getInitialPhotoCropRect(nextAspectRatio, aspectRatio),
                    );
                  }
                }}
                style={imageStyle}
              />
              <div
                className="pointer-events-none absolute bg-black/45"
                style={{
                  height: `${resolvedCropRect.y}%`,
                  left: 0,
                  top: 0,
                  width: "100%",
                }}
              />
              <div
                className="pointer-events-none absolute bg-black/45"
                style={{
                  height: `${100 - resolvedCropRect.y - cropHeight}%`,
                  left: 0,
                  top: `${resolvedCropRect.y + cropHeight}%`,
                  width: "100%",
                }}
              />
              <div
                className="pointer-events-none absolute bg-black/45"
                style={{
                  height: `${cropHeight}%`,
                  left: 0,
                  top: `${resolvedCropRect.y}%`,
                  width: `${resolvedCropRect.x}%`,
                }}
              />
              <div
                className="pointer-events-none absolute bg-black/45"
                style={{
                  height: `${cropHeight}%`,
                  left: `${resolvedCropRect.x + resolvedCropRect.size}%`,
                  top: `${resolvedCropRect.y}%`,
                  width: `${100 - resolvedCropRect.x - resolvedCropRect.size}%`,
                }}
              />
              <div
                className="absolute cursor-move border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.18)]"
                style={{
                  height: `${cropHeight}%`,
                  left: `${resolvedCropRect.x}%`,
                  top: `${resolvedCropRect.y}%`,
                  width: `${resolvedCropRect.size}%`,
                }}
                onPointerDown={(event) => handleCropPointerDown(event)}
              >
                {([
                  ["nw", "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize"],
                  ["n", "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize"],
                  ["ne", "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize"],
                  ["e", "right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize"],
                  ["se", "bottom-0 right-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize"],
                  ["s", "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 cursor-ns-resize"],
                  ["sw", "bottom-0 left-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize"],
                  ["w", "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize"],
                ] as Array<[CropHandle, string]>).map(([handle, className]) => (
                  <span
                    key={handle}
                    aria-hidden="true"
                    className={`absolute size-3 bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.18)] ${className}`}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      handleCropPointerDown(event, handle);
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="grid w-full content-start gap-3">
            <p className={`${fieldControlLabelClassName} text-center`}>{previewLabel}</p>
            <div
              className={`relative w-[180px] overflow-hidden bg-[var(--fill-primary)] ${
                aspectRatio === 1 ? "rounded-full" : "rounded-[16px]"
              }`}
              style={{
                aspectRatio,
              }}
            >
              <ZoomableImage
                src={value}
                alt=""
                draggable={false}
                className="absolute max-w-none select-none"
                style={previewImageStyle}
              />
            </div>
          </div>
        </div>
      ) : null}

      {uploadError ? (
        <p className="type-caption text-[var(--danger)]">{uploadError}</p>
      ) : null}
    </div>
  );
}
