"use client";

import { useCallback, useEffect, useState } from "react";
import type { RefObject } from "react";
import { buttonClassName } from "@/components/ui/button-styles";
import { ChevronDownIcon } from "@/components/ui/icons";

type BackToTopButtonProps = {
  desktopPosition?: "shell" | "viewport";
  mobileBottomClassName?: string;
  scrollContainerRef?: RefObject<HTMLElement | null>;
  showIntermediateButton?: boolean;
};

export function BackToTopButton({
  desktopPosition = "shell",
  mobileBottomClassName = "bottom-[calc(var(--app-mobile-tabbar-height)+24px)]",
  scrollContainerRef,
  showIntermediateButton = false,
}: BackToTopButtonProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let animationFrameId = 0;

    function syncVisibility() {
      animationFrameId = 0;

      const scrollContainer = scrollContainerRef?.current ?? null;
      const scrollMetrics = scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight
        ? {
            clientHeight: scrollContainer.clientHeight,
            scrollHeight: scrollContainer.scrollHeight,
            scrollTop: scrollContainer.scrollTop,
          }
        : {
            clientHeight: window.innerHeight,
            scrollHeight: document.documentElement.scrollHeight,
            scrollTop: window.scrollY,
          };
      const { clientHeight, scrollHeight, scrollTop } = scrollMetrics;
      const maxScrollTop = Math.max(scrollHeight - clientHeight, 0);
      const nextIsVisible = maxScrollTop > 0 && scrollTop >= maxScrollTop * 0.15;

      setIsVisible((currentIsVisible) => (
        currentIsVisible === nextIsVisible ? currentIsVisible : nextIsVisible
      ));
    }

    function scheduleSyncVisibility() {
      if (animationFrameId !== 0) {
        return;
      }

      animationFrameId = window.requestAnimationFrame(syncVisibility);
    }

    const scrollContainer = scrollContainerRef?.current ?? null;
    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(scheduleSyncVisibility);

    scrollContainer?.addEventListener("scroll", scheduleSyncVisibility, { passive: true });
    window.addEventListener("scroll", scheduleSyncVisibility, { passive: true });
    window.addEventListener("resize", scheduleSyncVisibility);

    if (scrollContainer && resizeObserver) {
      resizeObserver.observe(scrollContainer);
      Array.from(scrollContainer.children).forEach((child) => {
        resizeObserver.observe(child);
      });
    }

    syncVisibility();

    return () => {
      if (animationFrameId !== 0) {
        window.cancelAnimationFrame(animationFrameId);
      }

      scrollContainer?.removeEventListener("scroll", scheduleSyncVisibility);
      window.removeEventListener("scroll", scheduleSyncVisibility);
      window.removeEventListener("resize", scheduleSyncVisibility);
      resizeObserver?.disconnect();
    };
  }, [scrollContainerRef]);

  const handleClick = useCallback(() => {
    const scrollContainer = scrollContainerRef?.current ?? null;

    if (scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight) {
      scrollContainer.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }, [scrollContainerRef]);

  if (!isVisible) {
    return null;
  }

  const desktopWrapperClassName = desktopPosition === "viewport"
    ? "pointer-events-none fixed bottom-6 right-6 z-30 hidden min-[1140px]:block"
    : "pointer-events-none fixed bottom-12 z-30 hidden min-[1140px]:block";
  const desktopWrapperStyle = desktopPosition === "viewport"
    ? undefined
    : {
        left: "min(calc(50vw + var(--app-shell-primary-column-half-width) + var(--app-shell-column-gap)), calc(100vw - 148px))",
      };

  return (
    <>
      <button
        type="button"
        aria-label="Наверх"
        className={buttonClassName({
          className: `fixed right-4 z-30 shadow-none min-[480px]:hidden ${mobileBottomClassName}`.trim(),
          isIconOnly: true,
          size: "s",
          variant: "tertiary",
        })}
        onClick={handleClick}
      >
        <ChevronDownIcon className="h-4 w-4 rotate-180" />
      </button>

      {showIntermediateButton ? (
        <button
          type="button"
          className={buttonClassName({
            className: "fixed bottom-6 right-6 z-30 hidden gap-2 px-4 shadow-none min-[480px]:flex min-[1140px]:hidden",
            size: "s",
            variant: "tertiary",
          })}
          onClick={handleClick}
        >
          <ChevronDownIcon className="h-3 w-3 rotate-180" />
          <span>Наверх</span>
        </button>
      ) : null}

      <div
        className={desktopWrapperClassName}
        style={desktopWrapperStyle}
      >
        <button
          type="button"
          className={buttonClassName({
            className: "pointer-events-auto gap-2 px-4 shadow-none",
            size: "s",
            variant: "tertiary",
          })}
          onClick={handleClick}
        >
          <ChevronDownIcon className="h-3 w-3 rotate-180" />
          <span>Наверх</span>
        </button>
      </div>
    </>
  );
}
