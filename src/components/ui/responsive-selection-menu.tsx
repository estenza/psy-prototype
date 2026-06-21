"use client";

import { Dropdown, Label } from "@heroui/react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckIndicatorIcon } from "@/components/ui/icons";
import {
  MobileSelectionDrawer,
  type MobileSelectionDrawerOption,
} from "@/components/ui/mobile-selection-drawer";
import { DropdownPopover } from "@/components/ui/dropdown-popover";
import { useMobileViewport } from "@/hooks/use-mobile-viewport";

type ResponsiveSelectionMenuProps<TValue extends string> = {
  ariaLabel: string;
  applyLabel?: string;
  drawerTitle?: string;
  menuClassName?: string;
  onChange: (value: TValue) => void;
  options: ReadonlyArray<MobileSelectionDrawerOption<TValue>>;
  popoverClassName?: string;
  popoverPlacement?: "bottom start" | "bottom end" | "top start" | "top end";
  renderOption?: (option: MobileSelectionDrawerOption<TValue>) => ReactNode;
  trigger: ReactNode;
  triggerClassName?: string;
  value: TValue;
};

export function ResponsiveSelectionMenu<TValue extends string>({
  ariaLabel,
  applyLabel,
  drawerTitle,
  menuClassName,
  onChange,
  options,
  popoverClassName,
  popoverPlacement = "bottom start",
  renderOption,
  trigger,
  triggerClassName,
  value,
}: ResponsiveSelectionMenuProps<TValue>) {
  const isMobileViewport = useMobileViewport();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [draftValue, setDraftValue] = useState<TValue>(value);
  const isDeferred = Boolean(applyLabel);

  function handleOpenChange(isOpen: boolean) {
    if (isOpen) {
      setDraftValue(value);
    }

    setIsDropdownOpen(isOpen);
  }

  function handleDrawerOpenChange(isOpen: boolean) {
    if (isOpen) {
      setDraftValue(value);
    }

    setIsDrawerOpen(isOpen);
  }

  function applyDraftValue() {
    onChange(draftValue);
    setIsDrawerOpen(false);
    setIsDropdownOpen(false);
  }

  function handleSelect(nextValue: TValue) {
    if (isDeferred) {
      setDraftValue(nextValue);
      return;
    }

    onChange(nextValue);
    setIsDropdownOpen(false);
  }

  if (isMobileViewport) {
    return (
      <>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isDrawerOpen}
          className={triggerClassName}
          onClick={() => handleDrawerOpenChange(true)}
        >
          {trigger}
        </button>
        <MobileSelectionDrawer
          ariaLabel={ariaLabel}
          closeOnChange={!isDeferred}
          footerLabel={applyLabel}
          isOpen={isDrawerOpen}
          onChange={handleSelect}
          onFooterPress={isDeferred ? applyDraftValue : undefined}
          onOpenChange={handleDrawerOpenChange}
          options={options}
          renderOption={renderOption}
          title={drawerTitle}
          value={isDeferred ? draftValue : value}
        />
      </>
    );
  }

  return (
    <Dropdown.Root isOpen={isDropdownOpen} onOpenChange={handleOpenChange}>
      <Dropdown.Trigger className={triggerClassName}>{trigger}</Dropdown.Trigger>
      <DropdownPopover
        placement={popoverPlacement}
        className={`${isDeferred ? "overflow-hidden p-0" : ""} ${popoverClassName ?? ""}`.trim()}
      >
        <div className={isDeferred ? "grid overflow-hidden" : undefined}>
          <Dropdown.Menu
            className={`dropdown-menu-default ${menuClassName ?? ""}`.trim()}
            selectionMode="single"
            shouldCloseOnSelect={!isDeferred}
            selectedKeys={new Set([isDeferred ? draftValue : value])}
            onAction={(key) => handleSelect(String(key) as TValue)}
          >
            {options.map((option) => (
              <Dropdown.Item
                key={option.value}
                id={option.value}
                textValue={option.label}
                className="grid grid-cols-[20px_minmax(0,1fr)] items-center gap-2 !pl-[10px]"
              >
                <Dropdown.ItemIndicator className="!static !translate-y-0 flex h-5 w-5 items-center justify-center text-[var(--accent-primary)]">
                  {({ isSelected }) => (isSelected ? <CheckIndicatorIcon /> : null)}
                </Dropdown.ItemIndicator>
                <Label className="min-w-0">{renderOption ? renderOption(option) : option.label}</Label>
              </Dropdown.Item>
            ))}
          </Dropdown.Menu>
          {isDeferred ? (
            <div className="bg-[var(--background-elevated)] p-2">
              <Button
                className="w-full"
                size="s"
                variant="primary"
                onPress={applyDraftValue}
              >
                {applyLabel}
              </Button>
            </div>
          ) : null}
        </div>
      </DropdownPopover>
    </Dropdown.Root>
  );
}
