"use client";

import { Drawer, Dropdown, Header, Label, Separator, Tabs } from "@heroui/react";
import type { Key, ReactNode } from "react";
import { useState } from "react";
import {
  DEFAULT_POST_SUBTOPIC,
  POST_TOPIC_OPTIONS,
  POST_TOPIC_SUBTOPICS,
} from "@/constants/post-taxonomy";
import {
  FEED_SCOPE_OPTIONS,
  FEED_SORT_OPTIONS,
  FEED_VIEW_OPTIONS,
} from "@/features/feed/constants/feed";
import {
  CardModeIcon,
  CheckIndicatorIcon,
  ChevronDownIcon,
  CompactModeIcon,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { buttonClassName } from "@/components/ui/button-styles";
import { DropdownPopover } from "@/components/ui/dropdown-popover";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { ResponsiveSelectionMenu } from "@/components/ui/responsive-selection-menu";
import { useMobileViewport } from "@/hooks/use-mobile-viewport";
import type {
  FeedScope,
  FeedSortMode,
  FeedTopicFilter,
  ViewMode,
} from "@/features/feed/types";

type FeedToolbarProps = {
  activeTopic: FeedTopicFilter;
  feedScope: FeedScope;
  sortMode: FeedSortMode;
  viewMode: ViewMode;
  onFeedScopeChange: (scope: FeedScope) => void;
  onTopicChange: (topic: FeedTopicFilter) => void;
  onSortModeChange: (sortMode: FeedSortMode) => void;
  onViewModeChange: (viewMode: ViewMode) => void;
};

type FeedTopicOption = {
  label: string;
  value: FeedTopicFilter;
};

type FeedTopicGroup = {
  label: string;
  options: ReadonlyArray<FeedTopicOption>;
};

const ALL_TOPICS_OPTION: FeedTopicOption = {
  label: "Все темы",
  value: "all",
};

const FEED_TOPIC_GROUPS: ReadonlyArray<FeedTopicGroup> =
  POST_TOPIC_OPTIONS.map((topic) => ({
    label: topic.label,
    options: (POST_TOPIC_SUBTOPICS[topic.value] ?? [])
      .filter((subtopic) => subtopic !== DEFAULT_POST_SUBTOPIC)
      .map((subtopic) => ({
        label: subtopic,
        value: `subtopic:${subtopic}` as FeedTopicFilter,
      })),
  })).filter((group) => group.options.length > 0);

const FEED_TOPIC_OPTIONS = [
  ALL_TOPICS_OPTION,
  ...FEED_TOPIC_GROUPS.flatMap((group) => group.options),
] as const;

function cropFilterLabel(label: string, maxLength = 15) {
  return label.length > maxLength ? `${label.slice(0, maxLength).trimEnd()}…` : label;
}

function buildSortOptions() {
  return FEED_SORT_OPTIONS.map((option) => ({
    label: option,
    value: option,
  }));
}

function getFeedTopicLabel(value: FeedTopicFilter) {
  return FEED_TOPIC_OPTIONS.find((option) => option.value === value)?.label ?? "Все темы";
}

type FeedTopicSelectionMenuProps = {
  ariaLabel: string;
  onChange: (value: FeedTopicFilter) => void;
  popoverClassName?: string;
  trigger: ReactNode;
  triggerClassName?: string;
  value: FeedTopicFilter;
};

function FeedTopicSelectionMenu({
  ariaLabel,
  onChange,
  popoverClassName = "w-80",
  trigger,
  triggerClassName,
  value,
}: FeedTopicSelectionMenuProps) {
  const isMobileViewport = useMobileViewport();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  function handleSelect(nextValue: FeedTopicFilter) {
    onChange(nextValue);
    setIsDrawerOpen(false);
    setIsDropdownOpen(false);
  }

  function renderTopicOption(option: FeedTopicOption) {
    const isSelected = option.value === value;

    return (
      <button
        key={option.value}
        type="button"
        role="menuitemradio"
        aria-checked={isSelected}
        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-[16px] px-3 py-3 text-left font-normal transition-colors active:bg-[var(--surface-secondary)] ${
          isSelected
            ? "bg-[var(--fill-secondary)] text-[var(--label-primary)]"
            : "text-[var(--label-primary)]"
        }`}
        onClick={() => handleSelect(option.value)}
      >
        <span className="min-w-0 flex-1">{option.label}</span>
        <span className="flex h-5 w-5 flex-none items-center justify-center text-[var(--accent-primary)]">
          {isSelected ? <CheckIndicatorIcon /> : null}
        </span>
      </button>
    );
  }

  if (isMobileViewport) {
    return (
      <>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isDrawerOpen}
          className={triggerClassName}
          onClick={() => setIsDrawerOpen(true)}
        >
          {trigger}
        </button>
        <MobileBottomSheet isOpen={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <Drawer.Header className="px-1 pb-2 pt-1">
            <Drawer.Heading className="type-h3 font-semibold text-[var(--label-primary)]">
              Темы
            </Drawer.Heading>
          </Drawer.Header>
          <Drawer.Body className="m-0 max-h-[min(400px,55vh)] overflow-y-auto p-0 type-body text-[var(--label-primary)]">
            <div role="menu" aria-label={ariaLabel} className="flex flex-col gap-1">
              <div className="grid gap-1">
                {renderTopicOption(ALL_TOPICS_OPTION)}
              </div>
              {FEED_TOPIC_GROUPS.map((group) => (
                <div key={group.label} className="grid gap-1">
                  <div className="my-1 h-px bg-[var(--separator-primary)]" />
                  <p className="px-3 pt-2 type-caption text-[var(--label-tertiary)]">
                    {group.label}
                  </p>
                  {group.options.map(renderTopicOption)}
                </div>
              ))}
            </div>
          </Drawer.Body>
          <Drawer.Footer className="!mt-0 pt-4">
            <Button
              className="w-full"
              size="md"
              variant="secondary"
              onPress={() => setIsDrawerOpen(false)}
            >
              Отмена
            </Button>
          </Drawer.Footer>
        </MobileBottomSheet>
      </>
    );
  }

  return (
    <Dropdown.Root isOpen={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
      <Dropdown.Trigger className={triggerClassName}>{trigger}</Dropdown.Trigger>
      <DropdownPopover
        placement="bottom start"
        className={`${popoverClassName} overflow-hidden p-0`.trim()}
      >
        <Dropdown.Menu
          className="dropdown-menu-default max-h-[400px] overflow-y-auto"
          selectionMode="single"
          shouldCloseOnSelect
          selectedKeys={new Set([value])}
          onAction={(key: Key) => handleSelect(String(key) as FeedTopicFilter)}
        >
          <Dropdown.Item
            key={ALL_TOPICS_OPTION.value}
            id={ALL_TOPICS_OPTION.value}
            className="px-3"
            textValue={ALL_TOPICS_OPTION.label}
          >
            <Label className="min-w-0 truncate font-normal">
              {ALL_TOPICS_OPTION.label}
            </Label>
          </Dropdown.Item>
          {FEED_TOPIC_GROUPS.map((group) => (
            <Dropdown.Section
              key={group.label}
              aria-label={group.label}
            >
              <Separator />
              <Header className="px-4 py-2 type-caption text-[var(--label-tertiary)]">
                {group.label}
              </Header>
              {group.options.map((option) => (
                <Dropdown.Item
                  key={option.value}
                  id={option.value}
                  className="px-3"
                  textValue={option.label}
                >
                  <Label className="min-w-0 truncate font-normal">
                    {option.label}
                  </Label>
                </Dropdown.Item>
              ))}
            </Dropdown.Section>
          ))}
        </Dropdown.Menu>
      </DropdownPopover>
    </Dropdown.Root>
  );
}

export function FeedToolbar({
  activeTopic,
  feedScope,
  onFeedScopeChange,
  onTopicChange,
  sortMode,
  viewMode,
  onSortModeChange,
  onViewModeChange,
}: FeedToolbarProps) {
  const activeTopicLabel = getFeedTopicLabel(activeTopic);
  const activeTopicTriggerLabel = cropFilterLabel(activeTopicLabel);
  const hasActiveTopicFilter = activeTopic !== "all";
  const chevronClassName = "flex h-3 w-3 flex-none items-center justify-center";
  const selectorButtonClassName = buttonClassName({
    className:
      "inline-flex h-10 items-center justify-center rounded-full px-3 text-[var(--label-secondary)]",
    size: "sm",
    variant: "quaternary",
  });
  const topicMobileButtonClassName = buttonClassName({
    className: `inline-flex h-10 items-center justify-center rounded-full px-3 ${
      hasActiveTopicFilter
        ? ""
        : "text-[var(--label-secondary)]"
    }`.trim(),
    size: "sm",
    variant: hasActiveTopicFilter ? "secondary" : "quaternary",
  });
  const sortOptions = buildSortOptions();

  return (
    <div className="app-feed-toolbar surface-primary border-separator relative z-30 px-0 pb-3 pt-4 min-[480px]:pb-6 min-[480px]:pt-6">
      <div className="relative z-40 flex flex-wrap items-center justify-between gap-2 text-sm">
        <Tabs
          selectedKey={feedScope}
          onSelectionChange={(key) => onFeedScopeChange(String(key) as FeedScope)}
          className="w-fit gap-0"
        >
          <Tabs.ListContainer>
            <Tabs.List
              aria-label="Режим ленты"
              className="h-9 !w-fit gap-0 bg-[var(--fill-quaternary)]"
            >
              {FEED_SCOPE_OPTIONS.map((option) => (
                <Tabs.Tab
                  key={option.value}
                  id={option.value}
                  className="h-7 !w-auto flex-none px-4 type-caption-medium text-[var(--label-secondary)] data-[selected=true]:text-[var(--label-primary)]"
                >
                  {option.label}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>

        <div className="ml-auto flex items-center justify-end gap-2">
          <span className="min-[480px]:hidden">
            <FeedTopicSelectionMenu
              ariaLabel="Фильтр по теме"
              value={activeTopic}
              onChange={(nextTopic) => onTopicChange(nextTopic)}
              triggerClassName={topicMobileButtonClassName}
              trigger={(
                <span className="inline-flex items-center leading-none">
                  <span>Темы</span>
                  <span className={`ml-1.5 ${chevronClassName}`}>
                    <ChevronDownIcon />
                  </span>
                </span>
              )}
            />
          </span>

          <span className="hidden min-[480px]:inline-flex">
            <FeedTopicSelectionMenu
              ariaLabel="Фильтр по теме"
              value={activeTopic}
              onChange={(nextTopic) => onTopicChange(nextTopic)}
              popoverClassName="min-w-56"
              triggerClassName={selectorButtonClassName}
              trigger={(
                <span className="inline-flex items-center leading-none">
                  <span>{activeTopicTriggerLabel}</span>
                  <span className={`ml-1.5 ${chevronClassName}`}>
                    <ChevronDownIcon />
                  </span>
                </span>
              )}
            />
          </span>

          <ResponsiveSelectionMenu
            ariaLabel="Сортировка ленты"
            value={sortMode}
            onChange={(nextSortMode) => onSortModeChange(nextSortMode)}
            options={sortOptions}
            popoverPlacement="bottom start"
            popoverClassName="min-w-44"
            triggerClassName={selectorButtonClassName}
            trigger={(
              <span className="inline-flex items-center leading-none">
                <span>{sortMode}</span>
                <span className={`ml-1.5 ${chevronClassName}`}>
                  <ChevronDownIcon />
                </span>
              </span>
            )}
          />

          <span className="hidden min-[480px]:inline-flex">
            <ResponsiveSelectionMenu
              ariaLabel="Вид ленты"
              value={viewMode}
              onChange={(nextViewMode) => onViewModeChange(nextViewMode)}
              options={FEED_VIEW_OPTIONS}
              popoverPlacement="bottom start"
              popoverClassName="min-w-44"
              triggerClassName={buttonClassName({
                className:
                  "inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-[var(--label-secondary)]",
                size: "sm",
                variant: "quaternary",
              })}
              renderOption={(option) => (
                <span className="flex items-center gap-2">
                  {option.value === "card" ? (
                    <CardModeIcon filled={option.value === viewMode} />
                  ) : (
                    <CompactModeIcon filled={option.value === viewMode} />
                  )}
                  <span>{option.label}</span>
                </span>
              )}
              trigger={(
                <span className="inline-flex items-center leading-none">
                  <span className="flex h-5 w-5 flex-none items-center justify-center">
                    {viewMode === "card" ? <CardModeIcon /> : <CompactModeIcon />}
                  </span>
                  <span className={`ml-1 ${chevronClassName}`}>
                    <ChevronDownIcon />
                  </span>
                </span>
              )}
            />
          </span>
        </div>
      </div>
    </div>
  );
}
