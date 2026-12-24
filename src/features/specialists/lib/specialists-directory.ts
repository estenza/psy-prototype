import "server-only";

import { getDatabase } from "@/lib/db";
import { isPostgresAuthEnabled, queryAuthPostgres } from "@/lib/auth-postgres";
import { buildPublicProfilePath, sanitizeProfileText } from "@/features/auth/lib/profile";
import { parseSpecialistEducationJson } from "@/features/auth/lib/education";
import type { SpecialistEducationItem } from "@/features/auth/types";
import type { SpecialistGender } from "@/features/auth/types";
import { parseSpecialistWorkTopicsJson } from "@/features/specialists/lib/specialist-work-topics";
import { normalizeTherapeuticApproaches } from "@/features/specialists/lib/therapeutic-approaches";
import type { SpecialistDirectoryProfile } from "@/features/specialists/types";

type SpecialistDirectoryRow = {
  id: string;
  display_name: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  avatar_source_url: string | null;
  avatar_card_url: string | null;
  education_json: string | null;
  profile_description: string | null;
  specialties_json: string | null;
  specialist_gender: SpecialistGender | null;
  work_topics_json: string | null;
};

function parseSpecialties(value: string | null | undefined) {
  if (!value?.trim()) {
    return [] as string[];
  }

  try {
    const parsed = JSON.parse(value) as unknown;

    if (!Array.isArray(parsed)) {
      return [];
    }

    return normalizeTherapeuticApproaches(
      parsed.filter((item): item is string => typeof item === "string"),
    );
  } catch {
    return [];
  }
}

function readEducationYear(value: string) {
  const years = [...value.matchAll(/\b(19\d{2}|20\d{2})\b/g)]
    .map((match) => Number(match[1]))
    .filter((year) => Number.isFinite(year));

  if (years.length === 0) {
    return null;
  }

  return Math.min(...years);
}

function deriveExperienceYears(educationItems: SpecialistEducationItem[]) {
  const currentYear = new Date().getFullYear();
  const educationYears = educationItems
    .map((item) => readEducationYear(item.year))
    .filter((year): year is number => year !== null && year <= currentYear);

  if (educationYears.length === 0) {
    return null;
  }

  return Math.max(0, currentYear - Math.min(...educationYears));
}

function buildSpecialistName(row: SpecialistDirectoryRow) {
  return [row.first_name, row.last_name]
    .map((part) => sanitizeProfileText(part))
    .filter(Boolean)
    .join(" ") || row.display_name;
}

function hasVerifiedDiploma(educationItems: SpecialistEducationItem[]) {
  return educationItems.some((item) => (
    item.kind !== "supervision"
    && item.documents?.some((document) => document.status === "verified")
  ));
}

function hasSupervision(educationItems: SpecialistEducationItem[]) {
  return educationItems.some((item) => item.kind === "supervision");
}

function mapSpecialist(row: SpecialistDirectoryRow): SpecialistDirectoryProfile | null {
  const displayName = buildSpecialistName(row);
  const profileHref = buildPublicProfilePath({
    displayName,
    id: row.id,
  });

  if (!profileHref) {
    return null;
  }

  const approaches = parseSpecialties(row.specialties_json);
  const education = parseSpecialistEducationJson(row.education_json);

  return {
    id: row.id,
    displayName,
    firstName: row.first_name,
    lastName: row.last_name,
    photoUrl: row.avatar_card_url || row.avatar_url || row.avatar_source_url,
    profileDescription: sanitizeProfileText(row.profile_description),
    profileHref,
    primaryApproach: approaches[0] ?? null,
    approaches,
    experienceYears: deriveExperienceYears(education),
    gender: row.specialist_gender,
    hasSupervision: hasSupervision(education),
    hasVerifiedDiploma: hasVerifiedDiploma(education),
    reviewsCount: null,
    workFormatLabel: null,
    workTopics: parseSpecialistWorkTopicsJson(row.work_topics_json),
  };
}

export async function listVerifiedSpecialists() {
  if (isPostgresAuthEnabled()) {
    const rows = await queryAuthPostgres<SpecialistDirectoryRow>(
      `SELECT
        id,
        display_name,
        first_name,
        last_name,
        avatar_url,
        avatar_source_url,
        avatar_card_url,
        education_json,
        profile_description,
        specialties_json,
        specialist_gender,
        work_topics_json
      FROM users
      WHERE role = 'specialist'
        AND specialist_status = 'verified'
        AND is_banned = FALSE
      ORDER BY display_name ASC`,
    );

    return rows.rows
      .map(mapSpecialist)
      .filter((specialist): specialist is SpecialistDirectoryProfile => Boolean(specialist));
  }

  const rows = getDatabase()
    .prepare(
      `SELECT
        id,
        display_name,
        first_name,
        last_name,
        avatar_url,
        avatar_source_url,
        avatar_card_url,
        education_json,
        profile_description,
        specialties_json,
        specialist_gender,
        work_topics_json
      FROM users
      WHERE role = 'specialist'
        AND specialist_status = 'verified'
        AND is_banned = 0
      ORDER BY display_name ASC`,
    )
    .all() as SpecialistDirectoryRow[];

  return rows
    .map(mapSpecialist)
    .filter((specialist): specialist is SpecialistDirectoryProfile => Boolean(specialist));
}
