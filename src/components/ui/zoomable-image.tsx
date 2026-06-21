/* eslint-disable @next/next/no-img-element */

"use client";

import type {
  ImgHTMLAttributes,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/ui/icons";

type ZoomableImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  trigger?: ReactNode;
  triggerClassName?: string;
  wrapperClassName?: string;
  zoomSrc?: string;
};

type Point = {
  x: number;
  y: number;
};

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const SCALE_STEP = 0.5;

function ZoomInIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M9 5.75V12.25M5.75 9H12.25"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
      <path
        d="M8.75 15.5C12.4779 15.5 15.5 12.4779 15.5 8.75C15.5 5.02208 12.4779 2 8.75 2C5.02208 2 2 5.02208 2 8.75C2 12.4779 5.02208 15.5 8.75 15.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M13.75 13.75L18 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function ZoomOutIcon() {
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" aria-hidden="true">
      <path
        d="M5.75 9H12.25"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
      <path
        d="M8.75 15.5C12.4779 15.5 15.5 12.4779 15.5 8.75C15.5 5.02208 12.4779 2 8.75 2C5.02208 2 2 5.02208 2 8.75C2 12.4779 5.02208 15.5 8.75 15.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M13.75 13.75L18 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function clampScale(value: number) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

function ViewerButton({
  children,
  disabled = false,
  label,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className="grid size-10 place-items-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70 disabled:pointer-events-none disabled:opacity-40"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function ZoomableImage({
  alt = "",
  className,
  src,
  trigger,
  triggerClassName,
  wrapperClassName,
  zoomSrc,
  ...imageProps
}: ZoomableImageProps) {
  const viewerSrc = zoomSrc || (typeof src === "string" ? src : undefined);
  const [isOpen, setIsOpen] = useState(false);
  const [scale, setScale] = useState(MIN_SCALE);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [zoomOrigin, setZoomOrigin] = useState<Point>({ x: 50, y: 50 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<Point>({ x: 0, y: 0 });
  const dragOffsetRef = useRef<Point>({ x: 0, y: 0 });
  const hasDraggedRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const originalBodyOverflow = document.body.style.overflow;
    const originalDocumentOverflow = document.documentElement.style.overflow;
    const scrollPosition = { x: window.scrollX, y: window.scrollY };

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalDocumentOverflow;
      requestAnimationFrame(() => {
        window.scrollTo(scrollPosition.x, scrollPosition.y);
      });
    };
  }, [isOpen]);

  function openViewer() {
    if (!viewerSrc) {
      return;
    }

    setScale(MIN_SCALE);
    setOffset({ x: 0, y: 0 });
    setZoomOrigin({ x: 50, y: 50 });
    setIsDragging(false);
    setIsOpen(true);
  }

  function closeViewer() {
    setIsOpen(false);
    setScale(MIN_SCALE);
    setOffset({ x: 0, y: 0 });
    setZoomOrigin({ x: 50, y: 50 });
    setIsDragging(false);
  }

  function updateScale(nextScale: number) {
    const normalizedScale = clampScale(nextScale);

    setScale(normalizedScale);

    if (normalizedScale === MIN_SCALE) {
      setOffset({ x: 0, y: 0 });
      setZoomOrigin({ x: 50, y: 50 });
    }
  }

  function handlePreviewClick() {
    openViewer();
  }

  function handleImageClick(event: ReactMouseEvent<HTMLImageElement>) {
    if (hasDraggedRef.current) {
      hasDraggedRef.current = false;
      return;
    }

    if (scale >= 2) {
      updateScale(MIN_SCALE);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();

    setZoomOrigin({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    });
    updateScale(2);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLImageElement>) {
    if (scale <= MIN_SCALE) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartRef.current = { x: event.clientX, y: event.clientY };
    dragOffsetRef.current = offset;
    hasDraggedRef.current = false;
    setIsDragging(true);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLImageElement>) {
    if (!isDragging || scale <= MIN_SCALE) {
      return;
    }

    const nextOffset = {
      x: dragOffsetRef.current.x + event.clientX - dragStartRef.current.x,
      y: dragOffsetRef.current.y + event.clientY - dragStartRef.current.y,
    };

    if (
      Math.abs(nextOffset.x - dragOffsetRef.current.x) > 3
      || Math.abs(nextOffset.y - dragOffsetRef.current.y) > 3
    ) {
      hasDraggedRef.current = true;
    }

    setOffset(nextOffset);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLImageElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    setIsDragging(false);
  }

  const viewer = isOpen && viewerSrc && typeof document !== "undefined"
    ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={alt ? `Просмотр изображения: ${alt}` : "Просмотр изображения"}
          className="fixed inset-0 z-[420] bg-white"
          onWheel={(event) => {
            event.preventDefault();
            updateScale(scale + (event.deltaY < 0 ? SCALE_STEP : -SCALE_STEP));
          }}
        >
          <div className="absolute right-4 top-4 z-[1] flex items-center gap-2">
            <ViewerButton
              label="Уменьшить изображение"
              disabled={scale <= MIN_SCALE}
              onClick={() => updateScale(scale - SCALE_STEP)}
            >
              <ZoomOutIcon />
            </ViewerButton>
            <ViewerButton
              label="Увеличить изображение"
              disabled={scale >= MAX_SCALE}
              onClick={() => updateScale(scale + SCALE_STEP)}
            >
              <ZoomInIcon />
            </ViewerButton>
            <ViewerButton label="Закрыть изображение" onClick={closeViewer}>
              <CloseIcon />
            </ViewerButton>
          </div>
          <div className="flex h-full w-full items-center justify-center overflow-hidden p-6">
            <img
              src={viewerSrc}
              alt={alt}
              draggable={false}
              className={[
                "max-h-full max-w-full select-none object-contain transition-transform duration-100 ease-out",
                scale > MIN_SCALE
                  ? isDragging ? "cursor-grabbing" : "cursor-grab"
                  : "cursor-zoom-in",
              ].join(" ")}
              style={{
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
              }}
              onClick={handleImageClick}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <span
      className={["zoomable-image-preview", wrapperClassName]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        aria-label={alt ? `Открыть изображение: ${alt}` : "Открыть изображение"}
        className={
          trigger
            ? triggerClassName
            : "block size-full cursor-zoom-in border-0 bg-transparent p-0"
        }
        onClick={handlePreviewClick}
      >
        {trigger ?? <img {...imageProps} src={src} alt={alt} className={className} />}
      </button>
      {viewer}
    </span>
  );
}
