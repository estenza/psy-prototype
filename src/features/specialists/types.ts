import type {
  SpecialistApplicationStatus,
  SpecialistGender,
} from "@/features/auth/types";

export type SpecialistDirectoryProfile = {
  id: string;
  displayName: string;
  firstName: string | null;
  lastName: string | null;
  photoUrl: string | null;
  profileDescription: string | null;
  profileHref: string;
  primaryApproach: string | null;
  approaches: string[];
  experienceYears: number | null;
  gender: SpecialistGender | null;
  hasSupervision: boolean;
  hasVerifiedDiploma: boolean;
  reviewsCount: number | null;
  workFormatLabel: string | null;
  workTopics: string[];
};

export type SpecialistApproachFilter = "all" | string;
export type SpecialistExperienceFilter = "all" | "up-to-3" | "3-5" | "5-10" | "10-plus";
export type SpecialistGenderFilter = "all" | SpecialistGender;
export type SpecialistTopicFilter = "all" | string;
export type SpecialistApproachFilters = string[];
export type SpecialistExperienceFilters = Exclude<SpecialistExperienceFilter, "all">[];
export type SpecialistGenderFilters = SpecialistGender[];
export type SpecialistTopicFilters = string[];

export type SpecialistApplicationListItem = {
  id: string;
  displayId: string;
  userId: string | null;
  email: string;
  status: SpecialistApplicationStatus;
  applicantName: string;
  primarySpecialty: string | null;
  submittedAt: string;
  updatedAt: string;
  viewedAt: string | null;
  viewedByUserId: string | null;
};

export type SpecialistApplicationDetails = SpecialistApplicationListItem & {
  payload: Record<string, unknown>;
  review: Record<string, unknown>;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
};

export type SpecialistApplicationFieldReviewStatus = "approved" | "rejected";

export type SpecialistApplicationFieldReview = {
  comment: string | null;
  reviewedAt: string;
  reviewedByUserId: string;
  status: SpecialistApplicationFieldReviewStatus;
};
