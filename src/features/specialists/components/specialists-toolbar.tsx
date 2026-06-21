"use client";

import { Drawer, Dropdown, Header, Label, Separator } from "@heroui/react";
import type { Key, Selection } from "@react-types/shared";
import type { ReactNode } from "react";
import { useState } from "react";
import { CheckIndicatorIcon, ChevronDownIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-styles";
import { DropdownPopover } from "@/components/ui/dropdown-popover";
import { THERAPEUTIC_APPROACH_OPTIONS } from "@/features/specialists/lib/therapeutic-approaches";
import { SPECIALIST_WORK_TOPIC_GROUPS } from "@/features/specialists/lib/specialist-work-topics";
import { useMobileViewport } from "@/hooks/use-mobile-viewport";
import type {
  SpecialistApproachFilters,
  SpecialistExperienceFilter,
  SpecialistExperienceFilters,
  SpecialistGenderFilters,
  SpecialistGenderFilter,
  SpecialistTopicFilters,
} from "@/features/specialists/types";

type MultiSelectionOption<TValue extends string> = {
  label: string;
  value: TValue;
};

type MultiSelectionGroup<TValue extends string> = {
  label?: string;
  options: ReadonlyArray<MultiSelectionOption<TValue>>;
};

const EXPERIENCE_OPTIONS: ReadonlyArray<{
  label: string;
  value: Exclude<SpecialistExperienceFilter, "all">;
}> = [
  { label: "До 3 лет", value: "up-to-3" },
  { label: "3-5 лет", value: "3-5" },
  { label: "5-10 лет", value: "5-10" },
  { label: "10+ лет", value: "10-plus" },
];

const GENDER_OPTIONS: ReadonlyArray<{
  label: string;
  value: Exclude<SpecialistGenderFilter, "all">;
}> = [
  { label: "Женщины", value: "female" },
  { label: "Мужчины", value: "male" },
];

const APPROACH_OPTIONS: ReadonlyArray<{
  label: string;
  value: string;
}> = [
  ...THERAPEUTIC_APPROACH_OPTIONS.map((approach) => ({
    label: approach,
    value: approach,
  })),
];

const TOPIC_GROUPS: ReadonlyArray<MultiSelectionGroup<string>> =
  SPECIALIST_WORK_TOPIC_GROUPS.map((topicGroup) => ({
    label: topicGroup.label,
    options: topicGroup.subtopics.map((topic) => ({
      label: topic,
      value: topic,
    })),
  }));

const APPROACH_GROUPS: ReadonlyArray<MultiSelectionGroup<string>> = [
  { options: APPROACH_OPTIONS },
];

const EXPERIENCE_GROUPS: ReadonlyArray<
  MultiSelectionGroup<Exclude<SpecialistExperienceFilter, "all">>
> = [
  { options: EXPERIENCE_OPTIONS },
];

const GENDER_GROUPS: ReadonlyArray<
  MultiSelectionGroup<Exclude<SpecialistGenderFilter, "all">>
> = [
  { options: GENDER_OPTIONS },
];

type SpecialistsToolbarProps = {
  approaches: SpecialistApproachFilters;
  experience: SpecialistExperienceFilters;
  gender: SpecialistGenderFilters;
  topics: SpecialistTopicFilters;
  onApproachesChange: (approaches: SpecialistApproachFilters) => void;
  onExperienceChange: (experience: SpecialistExperienceFilters) => void;
  onGenderChange: (gender: SpecialistGenderFilters) => void;
  onTopicsChange: (topics: SpecialistTopicFilters) => void;
};

function getAllowedValues<TValue extends string>(
  groups: ReadonlyArray<MultiSelectionGroup<TValue>>,
) {
  return new Set(groups.flatMap((group) => group.options.map((option) => option.value)));
}

function selectionToValues<TValue extends string>(
  selection: Selection,
  groups: ReadonlyArray<MultiSelectionGroup<TValue>>,
) {
  const allowedValues = getAllowedValues(groups);

  if (selection === "all") {
    return Array.from(allowedValues);
  }

  return Array.from(selection)
    .map(String)
    .filter((value): value is TValue => allowedValues.has(value as TValue));
}

function FilterCheckboxIndicator({ isSelected }: { isSelected: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-5 w-5 flex-none items-center justify-center rounded-[6px] border transition-colors ${
        isSelected
          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
          : "border-[var(--separator-strong)] bg-transparent text-transparent"
      }`}
    >
      {isSelected ? <CheckIndicatorIcon /> : null}
    </span>
  );
}

type MultiSelectionMenuProps<TValue extends string> = {
  ariaLabel: string;
  drawerTitle: string;
  groups: ReadonlyArray<MultiSelectionGroup<TValue>>;
  menuClassName?: string;
  onChange: (values: TValue[]) => void;
  popoverPlacement?: "bottom start" | "bottom end" | "top start" | "top end";
  popoverClassName?: string;
  selectedValues: TValue[];
  trigger: ReactNode;
  triggerClassName?: string;
};

function MultiSelectionMenu<TValue extends string>({
  ariaLabel,
  drawerTitle,
  groups,
  menuClassName = "",
  onChange,
  popoverPlacement = "bottom start",
  popoverClassName = "w-80",
  selectedValues,
  trigger,
  triggerClassName,
}: MultiSelectionMenuProps<TValue>) {
  const isMobileViewport = useMobileViewport();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [draftValues, setDraftValues] = useState<TValue[]>(selectedValues);
  const selectedValueSet = new Set<Key>(draftValues);

  function handleDrawerOpenChange(isOpen: boolean) {
    if (isOpen) {
      setDraftValues(selectedValues);
    }

    setIsDrawerOpen(isOpen);
  }

  function handleDropdownOpenChange(isOpen: boolean) {
    if (isOpen) {
      setDraftValues(selectedValues);
    }

    setIsDropdownOpen(isOpen);
  }

  function applyDraftValues() {
    onChange(draftValues);
    setIsDrawerOpen(false);
    setIsDropdownOpen(false);
  }

  function toggleValue(value: TValue) {
    const nextValues = draftValues.includes(value)
      ? draftValues.filter((draftValue) => draftValue !== value)
      : [...draftValues, value];

    setDraftValues(nextValues);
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
        <Drawer.Root isOpen={isDrawerOpen} onOpenChange={handleDrawerOpenChange}>
          <Drawer.Backdrop variant="opaque">
            <Drawer.Content placement="bottom">
              <Drawer.Dialog className="rounded-t-[28px] p-4 pb-[calc(16px+env(safe-area-inset-bottom))] max-[480px]:rounded-t-[16px]">
                <Drawer.Handle />
                <Drawer.Header className="px-1 pb-2 pt-1">
                  <Drawer.Heading className="type-h3 font-semibold text-[var(--label-primary)]">
                    {drawerTitle}
                  </Drawer.Heading>
                </Drawer.Header>
                <Drawer.Body className="m-0 max-h-[55vh] overflow-y-auto p-0 type-body text-[var(--label-primary)]">
                  <div role="menu" aria-label={ariaLabel} className="flex flex-col gap-1">
                    {groups.map((group, groupIndex) => (
                      <div key={group.label ?? groupIndex} className="grid gap-1">
                        {groupIndex > 0 ? (
                          <div className="my-1 h-px bg-[var(--separator-primary)]" />
                        ) : null}
                        {group.label ? (
                          <p className="px-4 pt-2 type-caption text-[var(--label-tertiary)]">
                            {group.label}
                          </p>
                        ) : null}
                        {group.options.map((option) => {
                          const isSelected = draftValues.includes(option.value);

                          return (
                            <button
                              key={option.value}
                              type="button"
                              role="menuitemcheckbox"
                              aria-checked={isSelected}
                              className="flex min-h-12 w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left font-normal text-[var(--label-primary)] transition-colors active:bg-[var(--surface-secondary)]"
                              onClick={() => toggleValue(option.value)}
                            >
                              <FilterCheckboxIndicator isSelected={isSelected} />
                              <span className="min-w-0 flex-1">{option.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </Drawer.Body>
                <Drawer.Footer className="!mt-0 pt-4">
                  <Button
                    className="w-full"
                    size="md"
                    variant="primary"
                    onPress={applyDraftValues}
                  >
                    Показать
                  </Button>
                </Drawer.Footer>
              </Drawer.Dialog>
            </Drawer.Content>
          </Drawer.Backdrop>
        </Drawer.Root>
      </>
    );
  }

  return (
    <Dropdown.Root isOpen={isDropdownOpen} onOpenChange={handleDropdownOpenChange}>
      <Dropdown.Trigger className={triggerClassName}>{trigger}</Dropdown.Trigger>
      <DropdownPopover placement={popoverPlacement} className={`${popoverClassName} overflow-hidden p-0`.trim()}>
        <div className="grid">
          <Dropdown.Menu
            className={`dropdown-menu-default ${menuClassName}`.trim()}
            selectionMode="multiple"
            shouldCloseOnSelect={false}
            selectedKeys={selectedValueSet}
            onSelectionChange={(selection) => setDraftValues(selectionToValues(selection, groups))}
          >
            {groups.map((group, groupIndex) => (
              <Dropdown.Section
                key={group.label ?? groupIndex}
                aria-label={group.label ?? drawerTitle}
              >
                {groupIndex > 0 ? <Separator /> : null}
                {group.label ? (
                  <Header className="px-4 py-2 type-caption text-[var(--label-tertiary)]">
                    {group.label}
                  </Header>
                ) : null}
                {group.options.map((option) => (
                  <Dropdown.Item
                    key={option.value}
                    id={option.value}
                    textValue={option.label}
                    className="grid grid-cols-[20px_minmax(0,1fr)] items-center gap-3 !pl-4"
                  >
                    <Dropdown.ItemIndicator className="!static !translate-y-0">
                      {({ isSelected }) => (
                        <FilterCheckboxIndicator isSelected={isSelected} />
                      )}
                    </Dropdown.ItemIndicator>
                    <Label className="min-w-0 truncate font-normal">{option.label}</Label>
                  </Dropdown.Item>
                ))}
              </Dropdown.Section>
            ))}
          </Dropdown.Menu>
          <div className="bg-[var(--background-elevated)] p-2">
            <Button
              className="w-full"
              size="s"
              variant="primary"
              onPress={applyDraftValues}
            >
              Показать
            </Button>
          </div>
        </div>
      </DropdownPopover>
    </Dropdown.Root>
  );
}

export function SpecialistsToolbar({
  approaches,
  experience,
  gender,
  topics,
  onApproachesChange,
  onExperienceChange,
  onGenderChange,
  onTopicsChange,
}: SpecialistsToolbarProps) {
  const chevronClassName = "flex h-3 w-3 flex-none items-center justify-center";

  function getSelectorButtonClassName(isActive = false) {
    return buttonClassName({
      className:
        "inline-flex h-10 items-center justify-center rounded-full px-3 text-[var(--label-secondary)]",
      size: "sm",
      variant: isActive ? "secondary" : "quaternary",
    });
  }

  return (
    <div className="app-feed-toolbar surface-elevated relative z-30 mb-3 rounded-[28px] px-4 py-3 min-[480px]:mb-6">
      <div className="relative z-40 flex flex-wrap items-center justify-start gap-2 text-sm">
        <MultiSelectionMenu
          ariaLabel="Фильтр по темам"
          drawerTitle="Темы"
          groups={TOPIC_GROUPS}
          menuClassName="max-h-[400px] overflow-y-auto"
          selectedValues={topics}
          onChange={onTopicsChange}
          popoverPlacement="bottom start"
          popoverClassName="w-80"
          triggerClassName={getSelectorButtonClassName(topics.length > 0)}
          trigger={(
            <span className="inline-flex min-w-0 items-center leading-none">
              <span className="max-w-[180px] truncate">Темы</span>
              <span className={`ml-1.5 ${chevronClassName}`}>
                <ChevronDownIcon />
              </span>
            </span>
          )}
        />

        <MultiSelectionMenu
          ariaLabel="Фильтр по направлению"
          drawerTitle="Подход"
          groups={APPROACH_GROUPS}
          selectedValues={approaches}
          onChange={onApproachesChange}
          popoverPlacement="bottom start"
          popoverClassName="min-w-72"
          menuClassName="max-h-[400px] overflow-y-auto"
          triggerClassName={getSelectorButtonClassName(approaches.length > 0)}
          trigger={(
            <span className="inline-flex min-w-0 items-center leading-none">
              <span className="max-w-[180px] truncate">Подход</span>
              <span className={`ml-1.5 ${chevronClassName}`}>
                <ChevronDownIcon />
              </span>
            </span>
          )}
        />

        <MultiSelectionMenu
          ariaLabel="Фильтр по опыту"
          drawerTitle="Опыт"
          groups={EXPERIENCE_GROUPS}
          selectedValues={experience}
          onChange={onExperienceChange}
          popoverPlacement="bottom start"
          popoverClassName="min-w-44"
          triggerClassName={getSelectorButtonClassName(experience.length > 0)}
          trigger={(
            <span className="inline-flex items-center leading-none">
              <span>Опыт</span>
              <span className={`ml-1.5 ${chevronClassName}`}>
                <ChevronDownIcon />
              </span>
            </span>
          )}
        />

        <MultiSelectionMenu
          ariaLabel="Фильтр по полу"
          drawerTitle="Пол"
          groups={GENDER_GROUPS}
          selectedValues={gender}
          onChange={onGenderChange}
          popoverPlacement="bottom start"
          popoverClassName="min-w-44"
          triggerClassName={getSelectorButtonClassName(gender.length > 0)}
          trigger={(
            <span className="inline-flex items-center leading-none">
              <span>Пол</span>
              <span className={`ml-1.5 ${chevronClassName}`}>
                <ChevronDownIcon />
              </span>
            </span>
          )}
        />
      </div>
    </div>
  );
}
