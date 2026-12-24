"use client";

import { Drawer } from "@heroui/react";
import { cn } from "@heroui/styles";
import type { ReactNode } from "react";

type MobileBottomSheetProps = {
  ariaLabel?: string;
  ariaLabelledBy?: string;
  backdropClassName?: string;
  children: ReactNode;
  className?: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  showHandle?: boolean;
};

export function MobileBottomSheet({
  ariaLabel,
  ariaLabelledBy,
  backdropClassName,
  children,
  className,
  isOpen,
  onOpenChange,
  showHandle = true,
}: MobileBottomSheetProps) {
  return (
    <Drawer.Root isOpen={isOpen} onOpenChange={onOpenChange}>
      <Drawer.Backdrop
        variant="opaque"
        className={backdropClassName}
      >
        <Drawer.Content placement="bottom">
          <Drawer.Dialog
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            className={cn(
              "rounded-t-[24px] !rounded-b-none p-4 pb-[calc(16px+env(safe-area-inset-bottom))]",
              className,
            )}
          >
            {showHandle ? <Drawer.Handle /> : null}
            {children}
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer.Root>
  );
}
