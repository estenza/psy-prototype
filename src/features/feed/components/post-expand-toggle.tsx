"use client";

import { ExpandableContentToggle } from "@/components/ui/expandable-content-toggle";

type PostExpandToggleProps = {
  isExpanded: boolean;
  onToggle: () => void;
};

export function PostExpandToggle({
  isExpanded,
  onToggle,
}: PostExpandToggleProps) {
  return (
    <ExpandableContentToggle
      className="-ml-0.5 px-0.5"
      expanded={isExpanded}
      stopPropagation
      onToggle={onToggle}
    />
  );
}
