"use client";

import { ChevronDownIcon } from "@/components/ui/icons";
import { buttonClassName } from "@/components/ui/button-styles";
import { ResponsiveSelectionMenu } from "@/components/ui/responsive-selection-menu";
import { THERAPEUTIC_APPROACH_OPTIONS } from "@/features/specialists/lib/therapeutic-approaches";
import type {
  SpecialistApproachFilter,
  SpecialistExperienceFilter,
  SpecialistGenderFilter,
} from "@/features/specialists/types";

const EXPERIENCE_OPTIONS: ReadonlyArray<{
  label: string;
  value: SpecialistExperienceFilter;
}> = [
  { label: "Любой опыт", value: "all" },
  { label: "До 3 лет", value: "up-to-3" },
  { label: "3-5 лет", value: "3-5" },
  { label: "5-10 лет", value: "5-10" },
  { label: "10+ лет", value: "10-plus" },
];

const GENDER_OPTIONS: ReadonlyArray<{
  label: string;
  value: SpecialistGenderFilter;
}> = [
  { label: "Любой пол", value: "all" },
  { label: "Женщины", value: "female" },
  { label: "Мужчины", value: "male" },
];

const APPROACH_OPTIONS: ReadonlyArray<{
  label: string;
  value: SpecialistApproachFilter;
}> = [
  { label: "Все направления", value: "all" },
  ...THERAPEUTIC_APPROACH_OPTIONS.map((approach) => ({
    label: approach,
    value: approach,
  })),
];

type SpecialistsToolbarProps = {
  approach: SpecialistApproachFilter;
  experience: SpecialistExperienceFilter;
  gender: SpecialistGenderFilter;
  onApproachChange: (approach: SpecialistApproachFilter) => void;
  onExperienceChange: (experience: SpecialistExperienceFilter) => void;
  onGenderChange: (gender: SpecialistGenderFilter) => void;
};

function getOptionLabel<TValue extends string>(
  options: ReadonlyArray<{ label: string; value: TValue }>,
  value: TValue,
  fallback: string,
) {
  return options.find((option) => option.value === value)?.label ?? fallback;
}

export function SpecialistsToolbar({
  approach,
  experience,
  gender,
  onApproachChange,
  onExperienceChange,
  onGenderChange,
}: SpecialistsToolbarProps) {
  const chevronClassName = "flex h-3 w-3 flex-none items-center justify-center";
  const selectorButtonClassName = buttonClassName({
    className:
      "inline-flex h-10 items-center justify-center rounded-full px-3 text-[var(--label-secondary)]",
    size: "sm",
    variant: "quaternary",
  });

  return (
    <div className="app-feed-toolbar surface-primary border-separator relative z-30 px-0 pb-3 min-[480px]:pb-6">
      <div className="relative z-40 flex flex-wrap items-center justify-start gap-0 text-sm">
        <ResponsiveSelectionMenu
          ariaLabel="Фильтр по направлению"
          drawerTitle="Направление"
          value={approach}
          onChange={onApproachChange}
          options={APPROACH_OPTIONS}
          popoverPlacement="bottom start"
          popoverClassName="max-h-[min(560px,calc(100dvh-160px))] min-w-72 overflow-y-auto"
          triggerClassName={selectorButtonClassName}
          trigger={(
            <span className="inline-flex min-w-0 items-center leading-none">
              <span className="max-w-[180px] truncate">
                {getOptionLabel(APPROACH_OPTIONS, approach, "Все направления")}
              </span>
              <span className={`ml-1.5 ${chevronClassName}`}>
                <ChevronDownIcon />
              </span>
            </span>
          )}
        />

        <ResponsiveSelectionMenu
          ariaLabel="Фильтр по опыту"
          drawerTitle="Опыт"
          value={experience}
          onChange={onExperienceChange}
          options={EXPERIENCE_OPTIONS}
          popoverPlacement="bottom start"
          popoverClassName="min-w-44"
          triggerClassName={selectorButtonClassName}
          trigger={(
            <span className="inline-flex items-center leading-none">
              <span>{getOptionLabel(EXPERIENCE_OPTIONS, experience, "Любой опыт")}</span>
              <span className={`ml-1.5 ${chevronClassName}`}>
                <ChevronDownIcon />
              </span>
            </span>
          )}
        />

        <ResponsiveSelectionMenu
          ariaLabel="Фильтр по полу"
          drawerTitle="Пол"
          value={gender}
          onChange={onGenderChange}
          options={GENDER_OPTIONS}
          popoverPlacement="bottom start"
          popoverClassName="min-w-44"
          triggerClassName={selectorButtonClassName}
          trigger={(
            <span className="inline-flex items-center leading-none">
              <span>{getOptionLabel(GENDER_OPTIONS, gender, "Любой пол")}</span>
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
