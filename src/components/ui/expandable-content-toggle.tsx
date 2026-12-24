"use client";

import { ChevronDownIcon } from "@/components/ui/icons";

type ExpandableContentToggleProps = {
  className?: string;
  collapsedLabel?: string;
  expanded: boolean;
  expandedLabel?: string;
  onToggle: () => void;
  stopPropagation?: boolean;
};

export function ExpandableContentToggle({
  className = "",
  collapsedLabel = "Показать полностью",
  expanded,
  expandedLabel = "Свернуть",
  onToggle,
  stopPropagation = false,
}: ExpandableContentToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={(event) => {
        if (stopPropagation) {
          event.preventDefault();
          event.stopPropagation();
        }

        onToggle();
      }}
      className={`app-link-underline pointer-events-auto inline-flex w-fit items-center gap-1.5 rounded-none border-0 bg-transparent p-0 type-caption-medium text-[var(--accent-primary)] transition-none hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus data-[hovered=true]:bg-transparent data-[pressed=true]:bg-transparent ${className}`.trim()}
    >
      <span>{expanded ? expandedLabel : collapsedLabel}</span>
      <span className="flex h-3 w-3 flex-none items-center justify-center">
        <ChevronDownIcon
          className={`h-3 w-3 transition-transform ${expanded ? "rotate-180" : ""}`.trim()}
        />
      </span>
    </button>
  );
}
