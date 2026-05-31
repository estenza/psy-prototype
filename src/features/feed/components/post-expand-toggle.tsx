"use client";

import { ChevronDownIcon } from "@/components/ui/icons";

type PostExpandToggleProps = {
  isExpanded: boolean;
  onToggle: () => void;
};

export function PostExpandToggle({
  isExpanded,
  onToggle,
}: PostExpandToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={isExpanded}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
      className="pointer-events-auto -ml-0.5 inline-flex h-5 min-h-5 w-fit items-center gap-1.5 rounded-none border-0 bg-transparent p-0 type-caption-medium text-[var(--accent-primary)] transition-colors hover:bg-transparent hover:text-[color-mix(in_oklab,var(--accent-primary)_68%,white)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus data-[hovered=true]:bg-transparent data-[pressed=true]:bg-transparent"
    >
      <span>{isExpanded ? "Свернуть" : "Развернуть"}</span>
      <span className="flex h-3 w-3 flex-none items-center justify-center">
        <ChevronDownIcon
          className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-180" : ""}`.trim()}
        />
      </span>
    </button>
  );
}
