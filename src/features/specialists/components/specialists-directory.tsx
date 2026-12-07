"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ContentPlaceholder } from "@/components/ui/content-placeholder";
import { SpecialistCard } from "@/features/specialists/components/specialist-card";
import { SpecialistsToolbar } from "@/features/specialists/components/specialists-toolbar";
import type {
  SpecialistApproachFilters,
  SpecialistDirectoryProfile,
  SpecialistExperienceFilter,
  SpecialistExperienceFilters,
  SpecialistGenderFilters,
  SpecialistTopicFilters,
} from "@/features/specialists/types";

type SpecialistsDirectoryProps = {
  serverError?: boolean;
  specialists: SpecialistDirectoryProfile[];
};

function matchesExperience(
  years: number | null,
  filter: SpecialistExperienceFilter,
) {
  if (filter === "all") {
    return true;
  }

  if (years === null) {
    return false;
  }

  if (filter === "up-to-3") {
    return years < 3;
  }

  if (filter === "3-5") {
    return years >= 3 && years <= 5;
  }

  if (filter === "5-10") {
    return years > 5 && years <= 10;
  }

  return years > 10;
}

export function SpecialistsDirectory({
  serverError = false,
  specialists,
}: SpecialistsDirectoryProps) {
  const router = useRouter();
  const [topics, setTopics] = useState<SpecialistTopicFilters>([]);
  const [approaches, setApproaches] = useState<SpecialistApproachFilters>([]);
  const [experience, setExperience] = useState<SpecialistExperienceFilters>([]);
  const [gender, setGender] = useState<SpecialistGenderFilters>([]);
  const filteredSpecialists = useMemo(
    () => specialists.filter((specialist) => (
      (topics.length === 0 || topics.some((topic) => specialist.workTopics.includes(topic)))
      && (approaches.length === 0 || approaches.some((approach) => specialist.approaches.includes(approach)))
      && (gender.length === 0 || (specialist.gender !== null && gender.includes(specialist.gender)))
      && (experience.length === 0 || experience.some((experienceFilter) => matchesExperience(specialist.experienceYears, experienceFilter)))
    )),
    [approaches, experience, gender, specialists, topics],
  );

  return (
    <section className="mx-auto w-full min-w-0 max-w-[var(--app-shell-primary-column-width)]">
      <SpecialistsToolbar
        approaches={approaches}
        experience={experience}
        gender={gender}
        topics={topics}
        onApproachesChange={setApproaches}
        onExperienceChange={setExperience}
        onGenderChange={setGender}
        onTopicsChange={setTopics}
      />

      <div className="px-0 pb-12">
        {serverError ? (
          <ContentPlaceholder
            title="Не получилось загрузить специалистов"
            description="Попробуйте ещё раз"
            action={(
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => router.refresh()}
                className="type-caption-medium px-6"
              >
                Попробовать снова
              </Button>
            )}
          />
        ) : filteredSpecialists.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 min-[480px]:gap-3">
            {filteredSpecialists.map((specialist) => (
              <SpecialistCard key={specialist.id} specialist={specialist} />
            ))}
          </div>
        ) : (
          <ContentPlaceholder
            title={specialists.length > 0 ? "Подходящих психологов нет" : "Психологи скоро появятся"}
            description={
              specialists.length > 0
                ? "Попробуйте изменить фильтры"
                : "Здесь будет каталог специалистов, которым можно доверить свои вопросы и состояния"
            }
            mobilePageCentered
          />
        )}
      </div>
    </section>
  );
}
