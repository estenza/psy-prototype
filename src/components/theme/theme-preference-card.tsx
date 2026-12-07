"use client";

import { useAppTheme } from "@/components/theme/app-theme-provider";
import type { AppThemePreference } from "@/components/theme/app-theme-provider";
import { SelectField } from "@/components/ui/field-control";

const THEME_OPTIONS: Array<{
  label: string;
  value: AppThemePreference;
}> = [
  { label: "Светлая", value: "light" },
  { label: "Темная", value: "dark" },
  { label: "Системная", value: "system" },
];

type ThemePreferenceCardProps = {
  className?: string;
  embedded?: boolean;
  title?: string;
};

export function ThemePreferenceCard({
  className = "",
  embedded = false,
  title,
}: ThemePreferenceCardProps) {
  const { setTheme, themePreference } = useAppTheme();

  return (
    <section className={`${embedded ? "p-6" : "surface-elevated rounded-[28px] p-6"} ${className}`.trim()}>
      {title && !embedded ? (
        <h4 className="type-h4 mb-5 font-semibold text-[var(--label-primary)]">
          {title}
        </h4>
      ) : null}

      <div className="w-full max-w-[420px]">
        <SelectField
          label="Тема"
          options={THEME_OPTIONS}
          placeholder="Выберите тему"
          value={themePreference}
          onChange={(nextTheme) => setTheme(nextTheme as AppThemePreference)}
        />
      </div>
    </section>
  );
}
