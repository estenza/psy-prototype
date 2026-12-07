import type { ElementType, ReactNode } from "react";

type ContentPlaceholderProps = {
  action?: ReactNode;
  className?: string;
  description: ReactNode;
  mobilePageCentered?: boolean;
  title: ReactNode;
  titleAs?: ElementType;
  titleClassName?: string;
};

export function ContentPlaceholder({
  action,
  className = "",
  description,
  mobilePageCentered = false,
  title,
  titleAs: TitleTag = "h2",
  titleClassName = "type-h4 font-semibold text-[var(--label-primary)]",
}: ContentPlaceholderProps) {
  return (
    <div
      data-typography-system
      className={`content-placeholder surface-elevated rounded-[28px] px-6 py-12 text-center ${
        mobilePageCentered ? "content-placeholder--mobile-page-centered" : ""
      } ${className}`.trim()}
    >
      <TitleTag className={`mx-auto max-w-[400px] ${titleClassName}`.trim()}>
        {title}
      </TitleTag>
      <p className="mx-auto mt-3 max-w-[400px] type-body text-[var(--label-tertiary)]">
        {description}
      </p>
      {action ? (
        <div className="mt-6 flex justify-center">
          {action}
        </div>
      ) : null}
    </div>
  );
}
