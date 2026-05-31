"use client";

import { useMemo, useState } from "react";
import { ContentPlaceholder } from "@/components/ui/content-placeholder";
import { SpecialistCard } from "@/features/specialists/components/specialist-card";
import { SpecialistsToolbar } from "@/features/specialists/components/specialists-toolbar";
import type {
  SpecialistApproachFilter,
  SpecialistDirectoryProfile,
  SpecialistExperienceFilter,
  SpecialistGenderFilter,
} from "@/features/specialists/types";

type SpecialistsDirectoryProps = {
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

export function SpecialistsDirectory({ specialists }: SpecialistsDirectoryProps) {
  const [approach, setApproach] = useState<SpecialistApproachFilter>("all");
  const [experience, setExperience] = useState<SpecialistExperienceFilter>("all");
  const [gender, setGender] = useState<SpecialistGenderFilter>("all");
  const filteredSpecialists = useMemo(
    () => specialists.filter((specialist) => (
      (approach === "all" || specialist.approaches.includes(approach))
      && (gender === "all" || specialist.gender === gender)
      && matchesExperience(specialist.experienceYears, experience)
    )),
    [approach, experience, gender, specialists],
  );

  return (
    <section className="mx-auto w-full min-w-0 max-w-[672px]">
      <SpecialistsToolbar
        approach={approach}
        experience={experience}
        gender={gender}
        onApproachChange={setApproach}
        onExperienceChange={setExperience}
        onGenderChange={setGender}
      />

      <div className="px-0 pb-12 min-[480px]:pb-24">
        {filteredSpecialists.length > 0 ? (
          <div className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2 min-[480px]:gap-3">
            {filteredSpecialists.map((specialist) => (
              <SpecialistCard key={specialist.id} specialist={specialist} />
            ))}
          </div>
        ) : (
          <ContentPlaceholder
            title={specialists.length > 0 ? "Подходящих психологов нет" : "Психологи скоро появятся"}
            description={
              specialists.length > 0
                ? "Попробуйте изменить фильтры."
                : "Здесь будет каталог специалистов, которым можно доверить свои вопросы и состояния."
            }
          />
        )}
      </div>
    </section>
  );
}
