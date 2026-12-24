"use client";

import {
  ErrorMessage,
  Input,
  ListBox,
  Select,
  TextArea,
  TextField,
  cn,
} from "@heroui/react";
import {
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEventHandler,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import {
  fieldControlDisabledClassName,
  fieldControlInputClassName,
  fieldControlLabelClassName,
  fieldControlSelectItemClassName,
  fieldControlSelectItemIndicatorClassName,
  fieldControlSelectTriggerClassName,
  fieldControlTextareaClassName,
} from "@/components/ui/field-control-styles";
import { CheckIndicatorIcon } from "@/components/ui/icons";

export {
  fieldControlDateTriggerClassName,
  fieldControlInputClassName,
  fieldControlLabelClassName,
  fieldControlSelectButtonClassName,
  fieldControlSelectItemClassName,
  fieldControlSelectItemIndicatorClassName,
  fieldControlSelectTriggerClassName,
} from "@/components/ui/field-control-styles";

type TextInputFieldProps = {
  autoCapitalize?: "characters" | "none" | "off" | "on" | "sentences" | "words";
  autoComplete?: string;
  autoCorrect?: "off" | "on";
  counter?: ReactNode;
  disablePasswordManagerHints?: boolean;
  disabled?: boolean;
  error?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  label: string;
  maxLength?: number;
  name?: string;
  onBlur?: (value: string) => void;
  onChange: (value: string) => void;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  onMouseDown?: MouseEventHandler<HTMLInputElement>;
  placeholder: string;
  prefix?: ReactNode;
  spellCheck?: boolean;
  type?: "date" | "email" | "number" | "tel" | "text" | "url";
  value: string;
};

type TextareaFieldProps = {
  autoResize?: boolean;
  disabled?: boolean;
  error?: string;
  helper?: ReactNode;
  label?: string;
  maxLength?: number;
  minHeightClassName?: string;
  name?: string;
  onChange: (value: string) => void;
  placeholder: string;
  resize?: "none" | "vertical";
  rows?: number;
  value: string;
};

type SelectFieldProps = {
  disabled?: boolean;
  error?: string;
  label: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
  placeholder: string;
  value: string;
};

function FieldControlError({ children }: { children?: ReactNode }) {
  return children ? (
    <ErrorMessage className="mt-0.5 type-caption text-[var(--danger)]">
      {children}
    </ErrorMessage>
  ) : null;
}

export function FieldControlLabel({ children }: { children: ReactNode }) {
  return (
    <span className={fieldControlLabelClassName}>
      {children}
    </span>
  );
}

function getScrollableAncestors(element: HTMLElement) {
  const scrollableAncestors: HTMLElement[] = [];
  let parent = element.parentElement;

  while (parent) {
    const style = window.getComputedStyle(parent);
    const canScrollY =
      /(auto|scroll|overlay)/.test(style.overflowY)
      && parent.scrollHeight > parent.clientHeight;

    if (canScrollY) {
      scrollableAncestors.push(parent);
    }

    parent = parent.parentElement;
  }

  return scrollableAncestors;
}

function resizeTextareaWithoutScrollJump(textarea: HTMLTextAreaElement) {
  const scrollableAncestors = getScrollableAncestors(textarea);
  const ancestorScrollPositions = scrollableAncestors.map((ancestor) => ({
    element: ancestor,
    scrollTop: ancestor.scrollTop,
  }));
  const windowScrollX = window.scrollX;
  const windowScrollY = window.scrollY;

  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;

  ancestorScrollPositions.forEach(({ element, scrollTop }) => {
    element.scrollTop = scrollTop;
  });
  window.scrollTo(windowScrollX, windowScrollY);
}

export function TextInputField({
  autoCapitalize = "sentences",
  autoComplete = "on",
  autoCorrect = "on",
  counter,
  disablePasswordManagerHints = false,
  disabled = false,
  error,
  inputMode,
  label,
  maxLength,
  name,
  onBlur,
  onChange,
  onKeyDown,
  onMouseDown,
  placeholder,
  prefix,
  spellCheck = true,
  type = "text",
  value,
}: TextInputFieldProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <TextField isInvalid={Boolean(error)} className="grid gap-2 text-sm">
      <FieldControlLabel>{label}</FieldControlLabel>
      <div className="relative">
        {counter && isFocused ? (
          <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 pl-2 type-caption-small-medium text-[var(--label-tertiary)]">
            {counter}
          </span>
        ) : null}
        {prefix ? (
          <span className="pointer-events-none absolute left-4 top-1/2 z-10 w-[1ch] -translate-y-1/2 text-center type-body text-[var(--label-secondary)]">
            {prefix}
          </span>
        ) : null}
        <Input
          autoCapitalize={autoCapitalize}
          autoComplete={disablePasswordManagerHints ? "off" : autoComplete}
          autoCorrect={autoCorrect}
          data-1p-ignore={disablePasswordManagerHints ? "true" : undefined}
          data-bwignore={disablePasswordManagerHints ? "true" : undefined}
          data-form-type={disablePasswordManagerHints ? "other" : undefined}
          data-lpignore={disablePasswordManagerHints ? "true" : undefined}
          disabled={disabled}
          inputMode={inputMode}
          maxLength={maxLength}
          name={name}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event.target.value);
          }}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => setIsFocused(true)}
          onKeyDown={onKeyDown}
          onMouseDown={onMouseDown}
          placeholder={placeholder}
          spellCheck={spellCheck}
          type={type}
          value={value}
          className={cn(
            fieldControlInputClassName,
            "w-full",
            prefix ? "pl-8" : "",
            counter && isFocused ? "pr-12" : "",
            disabled ? fieldControlDisabledClassName : "",
          )}
        />
      </div>
      <FieldControlError>{error}</FieldControlError>
    </TextField>
  );
}

export function TextareaField({
  autoResize = true,
  disabled = false,
  error,
  helper,
  label,
  maxLength,
  minHeightClassName = "min-h-[112px]",
  name,
  onChange,
  placeholder,
  resize = "none",
  rows = 3,
  value,
}: TextareaFieldProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;

    if (!textarea || !autoResize) {
      return;
    }

    resizeTextareaWithoutScrollJump(textarea);
  }, [autoResize, value]);

  return (
    <TextField isInvalid={Boolean(error)} className="grid w-full gap-2 text-sm">
      {label || helper ? (
        <span className="flex items-center justify-between gap-3">
          {label ? <FieldControlLabel>{label}</FieldControlLabel> : null}
          {helper}
        </span>
      ) : null}
      <TextArea
        ref={textareaRef}
        rows={rows}
        maxLength={maxLength}
        name={name}
        disabled={disabled}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);

          if (!autoResize) {
            return;
          }

          resizeTextareaWithoutScrollJump(event.currentTarget);
        }}
        placeholder={placeholder}
        className={cn(
          fieldControlTextareaClassName,
          resize === "vertical" ? "resize-y" : "resize-none",
          minHeightClassName,
          disabled ? fieldControlDisabledClassName : "",
        )}
      />
      <FieldControlError>{error}</FieldControlError>
    </TextField>
  );
}

export function SelectField({
  disabled = false,
  error,
  label,
  onChange,
  options,
  placeholder,
  value,
}: SelectFieldProps) {
  const selectedLabel =
    options.find((option) => option.value === value)?.label ?? "";

  return (
    <TextField isInvalid={Boolean(error)} className="grid gap-2 text-sm">
      <FieldControlLabel>{label}</FieldControlLabel>
      <Select
        isDisabled={disabled}
        selectedKey={value || undefined}
        onSelectionChange={(nextKey) => {
          if (typeof nextKey === "string") {
            onChange(nextKey);
          }
        }}
        className="w-full"
      >
        <Select.Trigger
          data-invalid={error ? "true" : undefined}
          className={cn(
            fieldControlSelectTriggerClassName,
            disabled ? fieldControlDisabledClassName : "",
          )}
        >
          <Select.Value className="min-w-0 type-body">
            <span
              className={selectedLabel
                ? "min-w-0 truncate text-[var(--label-primary)]"
                : "min-w-0 truncate text-[var(--label-quaternary)]"}
            >
              {selectedLabel || placeholder}
            </span>
          </Select.Value>
          <Select.Indicator className="right-4 text-[var(--label-quaternary)]" />
        </Select.Trigger>
        <Select.Popover className="dropdown-popover" placement="bottom start">
          <ListBox
            aria-label={label}
            className="dropdown-menu-default max-h-[320px] overflow-y-auto type-body"
          >
            <ListBox.Section>
              {options.map((option) => (
                <ListBox.Item
                  key={option.value}
                  id={option.value}
                  textValue={option.label}
                  className={fieldControlSelectItemClassName}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="min-w-0 flex-1 truncate font-normal">
                      {option.label}
                    </span>
                    <ListBox.ItemIndicator className={fieldControlSelectItemIndicatorClassName}>
                      {({ isSelected }) => (
                        isSelected ? <CheckIndicatorIcon /> : null
                      )}
                    </ListBox.ItemIndicator>
                  </span>
                </ListBox.Item>
              ))}
            </ListBox.Section>
          </ListBox>
        </Select.Popover>
      </Select>
      <FieldControlError>{error}</FieldControlError>
    </TextField>
  );
}
