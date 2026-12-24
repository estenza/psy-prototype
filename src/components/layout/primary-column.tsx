import type { ReactNode } from "react";

type PrimaryColumnProps = {
  children: ReactNode;
  className?: string;
};

export function PrimaryColumn({
  children,
  className = "",
}: PrimaryColumnProps) {
  return (
    <div
      data-testid="primaryColumn"
      className={`app-primary-column min-w-0 px-4 min-[480px]:shrink-0 ${className}`.trim()}
    >
      {children}
    </div>
  );
}
