"use client";

import type { ElementType, ReactNode } from "react";
import { BackNavigationButton } from "@/features/topic-creation/components/back-navigation-button";

type PageHeaderProps = {
  action?: ReactNode;
  backButtonClassName?: string;
  backLabel?: string;
  className?: string;
  hideBackOnMobile?: boolean;
  onBack?: () => void;
  title?: ReactNode;
  titleAs?: ElementType;
  titleClassName?: string;
};

const defaultTitleClassName =
  "type-h3 min-w-0 font-semibold text-label-primary";

export function PageHeader({
  action,
  backButtonClassName,
  backLabel,
  className = "",
  hideBackOnMobile = false,
  onBack,
  title,
  titleAs: TitleTag = "h3",
  titleClassName = defaultTitleClassName,
}: PageHeaderProps) {
  return (
    <div
      className={`surface-primary border-separator relative z-30 pb-3 pt-4 min-[480px]:pb-6 min-[480px]:pt-6 ${className}`.trim()}
    >
      <div className="relative z-40 flex items-center justify-between gap-4 text-sm">
        <div className="flex min-w-0 items-center gap-4">
          {onBack ? (
            <BackNavigationButton
              className={`${hideBackOnMobile ? "max-[480px]:hidden" : ""} ${backButtonClassName ?? ""}`.trim()}
              label={backLabel}
              onClick={onBack}
            />
          ) : null}

          {title ? (
            <TitleTag className={titleClassName}>{title}</TitleTag>
          ) : null}
        </div>

        {action ? action : null}
      </div>
    </div>
  );
}
