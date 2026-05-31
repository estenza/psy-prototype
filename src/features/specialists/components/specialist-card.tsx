"use client";

import Image from "next/image";
import Link from "next/link";
import { UserAvatar } from "@/features/auth/components/user-avatar";
import { getRussianPluralLabel } from "@/lib/russian-plural";
import type { SpecialistDirectoryProfile } from "@/features/specialists/types";

type SpecialistCardProps = {
  specialist: SpecialistDirectoryProfile;
};

function formatExperience(years: number | null) {
  if (years === null) {
    return "Опыт не указан";
  }

  if (years === 0) {
    return "Меньше года опыта";
  }

  return `${years} ${getRussianPluralLabel(years, {
    one: "год",
    few: "года",
    many: "лет",
  })} опыта`;
}

export function SpecialistCard({ specialist }: SpecialistCardProps) {
  const approach = specialist.primaryApproach ?? "Направление не указано";

  return (
    <Link
      href={specialist.profileHref}
      className="surface-elevated feed-card-surface group grid min-h-full overflow-hidden rounded-[28px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      aria-label={specialist.displayName}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--fill-secondary)]">
        {specialist.photoUrl ? (
          <Image
            src={specialist.photoUrl}
            alt={specialist.displayName}
            fill
            sizes="(max-width: 720px) 100vw, 336px"
            unoptimized
            className="object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <UserAvatar
              avatarUrl={null}
              avatarSeed={specialist.id}
              name={specialist.displayName}
              size="profile-xl"
            />
          </div>
        )}
      </div>

      <div className="grid gap-3 p-4 min-[480px]:p-5">
        <div className="grid gap-1">
          <h3 className="type-h3 font-semibold text-[var(--label-primary)]">
            {specialist.displayName}
          </h3>
          <p className="type-caption text-[var(--label-secondary)]">
            {formatExperience(specialist.experienceYears)}
          </p>
        </div>

        <p className="type-body-medium text-[var(--label-primary)]">
          {approach}
        </p>
      </div>
    </Link>
  );
}
