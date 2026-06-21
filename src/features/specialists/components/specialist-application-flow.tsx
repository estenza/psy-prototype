"use client";

import {
  ErrorMessage,
  Input,
  InputOTP,
  REGEXP_ONLY_DIGITS,
  ScrollShadow,
  cn,
} from "@heroui/react";
import { Drawer } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type {
  FormEvent,
  InputHTMLAttributes,
  RefObject,
  ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  SelectField,
  fieldControlInputClassName,
  fieldControlLabelClassName,
} from "@/components/ui/field-control";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIndicatorIcon,
  ChevronDownIcon,
  CloseIcon,
} from "@/components/ui/icons";
import { EMAIL_PATTERN } from "@/features/auth/constants";
import type { AdminManagedUserErrorResponse } from "@/features/admin/types";
import type {
  SpecialistApplicationStatus,
  SpecialistAttachedDocument,
  SpecialistEducationItem,
  SpecialistGender,
} from "@/features/auth/types";
import {
  DEFAULT_SPECIALIST_PHONE_COUNTRY,
  type SpecialistPhoneCountryCode,
} from "@/features/specialists/lib/specialist-phone";
import { CompactUploadField } from "@/features/specialists/components/compact-upload-field";
import { SpecialistApplicationSuccessCard } from "@/features/specialists/components/specialist-application-success-card";
import {
  PhotoUploadField,
  buildCroppedPhotoDataUrl,
  normalizePhotoCropRect,
  type PhotoCropRect,
} from "@/features/specialists/components/photo-upload-field";
import {
  SPECIALIST_GENDER_OPTIONS,
  formatBirthDateDisplayValue,
  formatBirthDateInputValue,
  parseBirthDateInputValue,
  replaceBirthDateSegmentOnKeyDown,
  selectBirthDateSegmentOnMouseDown,
} from "@/features/specialists/lib/specialist-application-personal-fields";
import { THERAPEUTIC_APPROACH_OPTIONS } from "@/features/specialists/lib/therapeutic-approaches";

type FlowScreen =
  | "contact"
  | ApplicationStepId
  | "success";

type ApplicationStepId =
  | "questionnaire"
  | "education-school"
  | "additional-education-type"
  | "additional-education-details"
  | "methods-choice"
  | "practice-start"
  | "practice-format"
  | "practice-price"
  | "practice-audiences"
  | "supervision-status"
  | "supervision-frequency"
  | "personal-therapy"
  | "profile-photo"
  | "profile-contact";

type FlowCategoryId =
  | "questionnaire"
  | "education"
  | "additional-education"
  | "methods"
  | "practice"
  | "supervision"
  | "profile";

type EducationDraft = {
  completionYear: string;
  documents: SpecialistAttachedDocument[];
  id: string;
  institution: string;
  program: string;
  qualification: string;
  startYear: string;
};

type TrainingDraft = {
  academicHours: string;
  approach: string;
  documents: SpecialistAttachedDocument[];
  endYear: string;
  id: string;
  institution: string;
  startYear: string;
  status: NonNullable<SpecialistEducationItem["status"]> | "";
};

type AdditionalEducationType =
  | "professional_retraining"
  | "advanced_training"
  | "certification_program";

type AdditionalEducationChoice = AdditionalEducationType | "none";

type AdditionalEducationDraft = {
  academicHours: string;
  completionYear: string;
  documents: SpecialistAttachedDocument[];
  id: string;
  institution: string;
  program: string;
  type: AdditionalEducationType | "";
};

type PersonalTherapyStatus = "" | "current" | "previous" | "none" | "prefer_not";

type ContactKey = "email" | "social" | "telegram" | "website" | "whatsapp";
type PreferredContactKey = "email" | "telegram" | "whatsapp";

type ContactDraft = {
  isPublic: boolean;
  value: string;
};

export type SpecialistApplicationDraft = {
  aboutSpecialist: string;
  agreements: {
    communityRules: boolean;
    documentsPublic: boolean;
    truthfulData: boolean;
  };
  applicationStatus: SpecialistApplicationStatus;
  audiences: string[];
  city: string;
  clientAvailability: "" | "yes" | "no" | "waitlist";
  consultSinceYear: string;
  contactVerified: boolean;
  contactVerificationToken: string;
  contacts: Record<ContactKey, ContactDraft>;
  duration: string;
  email: string;
  excludedRequests: string;
  firstMeeting: string;
  firstName: string;
  languages: string;
  lastName: string;
  additionalEducation: AdditionalEducationDraft[];
  additionalEducationType: AdditionalEducationChoice | "";
  mainEducation: EducationDraft[];
  methods: string[];
  moderatorComment: string | null;
  patronymic: string;
  personalTherapyStatus: PersonalTherapyStatus;
  photoCropRect: PhotoCropRect | null;
  photoUrl: string | null;
  price: string;
  profileExcludedRequests: string;
  selectedPublicContact: ContactKey;
  shortDescription: string;
  specialistBirthDate: string;
  specialistGender: SpecialistGender | "";
  specialistPhoneCountry: SpecialistPhoneCountryCode;
  specialistPhoneNumber: string;
  specializations: string[];
  supervisionDocuments: SpecialistAttachedDocument[];
  supervisionFormat: "" | "group" | "individual" | "intervision";
  supervisionFrequency: "" | "as_needed" | "monthly" | "weekly" | "two_weeks";
  supervisionStatus: "" | "regular" | "periodic" | "none";
  timezone: string;
  trainings: TrainingDraft[];
  workFormat: "" | "hybrid" | "offline" | "online";
  workTopics: string[];
};

type StoredSpecialistApplicationState = {
  draft: SpecialistApplicationDraft;
  savedAt: number;
  screen: FlowScreen | null;
};

type RawStoredSpecialistApplicationState = {
  draft?: Partial<SpecialistApplicationDraft>;
  savedAt?: number;
  screen?: unknown;
};

const STORAGE_KEY = "vnutri:specialist-application-draft:v1";
const LARGE_DRAFT_DATABASE_NAME = "vnutri-specialist-application";
const LARGE_DRAFT_DATABASE_VERSION = 1;
const LARGE_DRAFT_STORE_NAME = "drafts";
const LARGE_DRAFT_STORE_KEY = "current";
const RESEND_COOLDOWN_SECONDS = 60;
const CONTACT_VERIFICATION_SUCCESS_DELAY_MS = 650;
const CONTACT_EMAIL_FORMAT_ERROR = "Введите корректный Email.";
const REQUIRED_STEP_ERROR = "Заполните этот шаг, чтобы продолжить.";

const FLOW_CATEGORIES: Array<{
  id: FlowCategoryId;
  label: string;
}> = [
  { id: "questionnaire", label: "Анкета" },
  { id: "education", label: "Высшее образование" },
  { id: "additional-education", label: "Доп. образование" },
  { id: "methods", label: "Методы" },
  { id: "practice", label: "Практика" },
  { id: "supervision", label: "Супервизия" },
  { id: "profile", label: "О вас" },
];

const APPLICATION_STEPS: Array<{
  category: FlowCategoryId;
  id: ApplicationStepId;
}> = [
  { id: "questionnaire", category: "questionnaire" },
  { id: "education-school", category: "education" },
  { id: "additional-education-type", category: "additional-education" },
  { id: "additional-education-details", category: "additional-education" },
  { id: "methods-choice", category: "methods" },
  { id: "practice-start", category: "practice" },
  { id: "practice-format", category: "practice" },
  { id: "practice-price", category: "practice" },
  { id: "practice-audiences", category: "practice" },
  { id: "supervision-status", category: "supervision" },
  { id: "supervision-frequency", category: "supervision" },
  { id: "personal-therapy", category: "supervision" },
  { id: "profile-photo", category: "profile" },
  { id: "profile-contact", category: "profile" },
];

const LEGACY_SCREEN_MAP: Partial<Record<string, FlowScreen>> = {
  "additional-education": "additional-education-type",
  "education-document": "education-school",
  "education-years": "education-school",
  "methods-details": "methods-choice",
  qualification: "education-school",
  practice: "practice-start",
  profile: "profile-photo",
  review: "profile-contact",
  specialization: "questionnaire",
};

const METHOD_OPTIONS = THERAPEUTIC_APPROACH_OPTIONS.slice(0, 8);
const METHOD_SELECT_OPTIONS = METHOD_OPTIONS.map((method) => ({
  label: method,
  value: method,
}));

const PRACTICE_AUDIENCE_OPTIONS = [
  "Взрослые",
  "Подростки",
  "Дети",
  "Пары",
  "Семьи",
  "Родители",
];

const CONTACT_PREFERENCE_OPTIONS: ReadonlyArray<{
  key: PreferredContactKey;
  label: string;
  placeholder: string;
  type?: InputHTMLAttributes<HTMLInputElement>["type"];
}> = [
  { key: "telegram", label: "Telegram", placeholder: "Ваш ник в Telegram" },
  { key: "whatsapp", label: "WhatsApp", placeholder: "+7 999 123-45-67" },
  { key: "email", label: "Email", placeholder: "Введите Email", type: "email" },
];

const ADDITIONAL_EDUCATION_TYPE_OPTIONS: ReadonlyArray<{
  label: string;
  value: AdditionalEducationChoice;
}> = [
  { label: "Профессиональная переподготовка", value: "professional_retraining" },
  { label: "Повышение квалификации", value: "advanced_training" },
  { label: "Сертификационная программа", value: "certification_program" },
  { label: "Без доп. образования", value: "none" },
];

const WORK_FORMAT_OPTIONS = [
  { label: "Онлайн", value: "online" },
  { label: "Очно", value: "offline" },
  { label: "Онлайн и очно", value: "hybrid" },
] as const;

const SUPERVISION_STATUS_OPTIONS = [
  { label: "Не прохожу", value: "none" },
  { label: "Да, периодически", value: "periodic" },
  { label: "Да, регулярно", value: "regular" },
] as const;

const SUPERVISION_FREQUENCY_OPTIONS = [
  { label: "Раз в неделю", value: "weekly" },
  { label: "Раз в две недели", value: "two_weeks" },
  { label: "Раз в месяц", value: "monthly" },
  { label: "По необходимости", value: "as_needed" },
] as const;

function getPersonalTherapyOptions(gender: SpecialistGender | "") {
  const previousLabel = gender === "female"
    ? "Проходила ранее"
    : gender === "male"
      ? "Проходил ранее"
      : "Проходил(а) ранее";
  const noneLabel = gender === "female"
    ? "Не проходила"
    : gender === "male"
      ? "Не проходил"
      : "Не проходил(а)";

  return [
    { label: "Прохожу сейчас", value: "current" },
    { label: previousLabel, value: "previous" },
    { label: noneLabel, value: "none" },
    { label: "Предпочитаю не указывать", value: "prefer_not" },
  ] satisfies ReadonlyArray<{ label: string; value: PersonalTherapyStatus }>;
}

function createId(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createEducationDraft(): EducationDraft {
  return {
    completionYear: "",
    documents: [],
    id: createId("education"),
    institution: "",
    program: "",
    qualification: "",
    startYear: "",
  };
}

function createAdditionalEducationDraft(): AdditionalEducationDraft {
  return {
    academicHours: "",
    completionYear: "",
    documents: [],
    id: createId("additional-education"),
    institution: "",
    program: "",
    type: "",
  };
}

function createTrainingDraft(): TrainingDraft {
  return {
    academicHours: "",
    approach: "",
    documents: [],
    endYear: "",
    id: createId("training"),
    institution: "",
    startYear: "",
    status: "",
  };
}

function createContactDraft(): ContactDraft {
  return {
    isPublic: false,
    value: "",
  };
}

function normalizeContactDraft(value: Partial<ContactDraft> | undefined): ContactDraft {
  return {
    isPublic: Boolean(value?.isPublic),
    value: value?.value ?? "",
  };
}

export function createInitialDraft(): SpecialistApplicationDraft {
  return {
    aboutSpecialist: "",
    agreements: {
      communityRules: false,
      documentsPublic: false,
      truthfulData: false,
    },
    applicationStatus: "draft",
    audiences: [],
    city: "",
    clientAvailability: "",
    consultSinceYear: "",
    contactVerified: false,
    contactVerificationToken: "",
    contacts: {
      email: createContactDraft(),
      social: createContactDraft(),
      telegram: createContactDraft(),
      website: createContactDraft(),
      whatsapp: createContactDraft(),
    },
    duration: "",
    email: "",
    excludedRequests: "",
    firstMeeting: "",
    firstName: "",
    languages: "Русский",
    lastName: "",
    additionalEducation: [createAdditionalEducationDraft()],
    additionalEducationType: "",
    mainEducation: [createEducationDraft()],
    methods: [],
    moderatorComment: null,
    patronymic: "",
    personalTherapyStatus: "",
    photoCropRect: null,
    photoUrl: null,
    price: "",
    profileExcludedRequests: "",
    selectedPublicContact: "email",
    shortDescription: "",
    specialistBirthDate: "",
    specialistGender: "",
    specialistPhoneCountry: DEFAULT_SPECIALIST_PHONE_COUNTRY,
    specialistPhoneNumber: "",
    specializations: [],
    supervisionDocuments: [],
    supervisionFormat: "",
    supervisionFrequency: "",
    supervisionStatus: "",
    timezone: "Europe/Moscow",
    trainings: [createTrainingDraft()],
    workFormat: "",
    workTopics: [],
  };
}

function isInlineFileUrl(value: string | null | undefined) {
  return Boolean(value?.startsWith("data:"));
}

function createStorageSafeDocuments(
  documents: SpecialistAttachedDocument[],
): SpecialistAttachedDocument[] {
  return documents
    .filter((document) => !isInlineFileUrl(document.url))
    .map((document) => ({
      ...document,
      previewUrl: isInlineFileUrl(document.previewUrl) ? undefined : document.previewUrl,
    }));
}

function createStorageSafeDraft(draft: SpecialistApplicationDraft): SpecialistApplicationDraft {
  const canStorePhoto = !isInlineFileUrl(draft.photoUrl);

  return {
    ...draft,
    additionalEducation: draft.additionalEducation.map((education) => ({
      ...education,
      documents: createStorageSafeDocuments(education.documents),
    })),
    mainEducation: draft.mainEducation.map((education) => ({
      ...education,
      documents: createStorageSafeDocuments(education.documents),
    })),
    photoCropRect: canStorePhoto ? draft.photoCropRect : null,
    photoUrl: canStorePhoto ? draft.photoUrl : null,
    supervisionDocuments: createStorageSafeDocuments(draft.supervisionDocuments),
    trainings: draft.trainings.map((training) => ({
      ...training,
      documents: createStorageSafeDocuments(training.documents),
    })),
  };
}

export function persistSpecialistApplicationDraft(
  draft: SpecialistApplicationDraft,
  screen: FlowScreen,
) {
  const storedState = { draft, savedAt: Date.now(), screen };

  void persistLargeSpecialistApplicationState(storedState);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storedState));
  } catch {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...storedState,
          draft: createStorageSafeDraft(draft),
        }),
      );
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    // Large attached files may exceed localStorage. The in-memory draft still remains.
  }
}

function openSpecialistApplicationDraftDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }

    const request = indexedDB.open(
      LARGE_DRAFT_DATABASE_NAME,
      LARGE_DRAFT_DATABASE_VERSION,
    );

    request.onupgradeneeded = () => {
      request.result.createObjectStore(LARGE_DRAFT_STORE_NAME);
    };
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB."));
    request.onsuccess = () => resolve(request.result);
  });
}

async function persistLargeSpecialistApplicationState(
  state: RawStoredSpecialistApplicationState,
) {
  let database: IDBDatabase | null = null;

  try {
    database = await openSpecialistApplicationDraftDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database?.transaction(LARGE_DRAFT_STORE_NAME, "readwrite");
      const store = transaction?.objectStore(LARGE_DRAFT_STORE_NAME);

      if (!transaction || !store) {
        reject(new Error("Failed to open IndexedDB transaction."));
        return;
      }

      store.put(state, LARGE_DRAFT_STORE_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    // localStorage fallback below keeps the text draft available if IndexedDB is blocked.
  } finally {
    database?.close();
  }
}

async function readLargeSpecialistApplicationState() {
  let database: IDBDatabase | null = null;

  try {
    database = await openSpecialistApplicationDraftDatabase();
    const rawState = await new Promise<RawStoredSpecialistApplicationState | null>(
      (resolve, reject) => {
        const transaction = database?.transaction(LARGE_DRAFT_STORE_NAME, "readonly");
        const store = transaction?.objectStore(LARGE_DRAFT_STORE_NAME);

        if (!transaction || !store) {
          reject(new Error("Failed to open IndexedDB transaction."));
          return;
        }

        const request = store.get(LARGE_DRAFT_STORE_KEY);

        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(
          request.result && typeof request.result === "object"
            ? request.result as RawStoredSpecialistApplicationState
            : null,
        );
      },
    );

    return rawState ? normalizeSpecialistApplicationState(rawState) : null;
  } catch {
    return null;
  } finally {
    database?.close();
  }
}

async function clearLargeSpecialistApplicationState() {
  let database: IDBDatabase | null = null;

  try {
    database = await openSpecialistApplicationDraftDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database?.transaction(LARGE_DRAFT_STORE_NAME, "readwrite");
      const store = transaction?.objectStore(LARGE_DRAFT_STORE_NAME);

      if (!transaction || !store) {
        reject(new Error("Failed to open IndexedDB transaction."));
        return;
      }

      store.delete(LARGE_DRAFT_STORE_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    // The form can continue with a clean localStorage state if IndexedDB cleanup fails.
  } finally {
    database?.close();
  }
}

function normalizeSpecialistApplicationState(
  parsed: RawStoredSpecialistApplicationState,
): StoredSpecialistApplicationState {
  const initialDraft = createInitialDraft();
  const selectedContactKey = parsed.draft?.selectedPublicContact
    ? getPreferredContactKey(parsed.draft.selectedPublicContact)
    : initialDraft.selectedPublicContact;
  const storedContacts: Record<ContactKey, ContactDraft> = {
    email: normalizeContactDraft(parsed.draft?.contacts?.email),
    social: normalizeContactDraft(parsed.draft?.contacts?.social),
    telegram: normalizeContactDraft(parsed.draft?.contacts?.telegram),
    website: normalizeContactDraft(parsed.draft?.contacts?.website),
    whatsapp: normalizeContactDraft(parsed.draft?.contacts?.whatsapp),
  };

  const storedMethods = parsed.draft?.methods ?? initialDraft.methods;
  const storedTrainings = (parsed.draft?.trainings?.length
    ? parsed.draft.trainings
    : initialDraft.trainings
  ).map((training, index) => {
    const normalizedTraining = normalizeTrainingDraft(training);

    return {
      ...normalizedTraining,
      approach: normalizedTraining.approach || storedMethods[index] || "",
    };
  });
  const storedAdditionalEducation = (parsed.draft?.additionalEducation?.length
    ? parsed.draft.additionalEducation
    : initialDraft.additionalEducation
  ).map((education) => normalizeAdditionalEducationDraft(education));
  const storedAdditionalEducationType = normalizeAdditionalEducationChoice(
    parsed.draft?.additionalEducationType,
  )
    || storedAdditionalEducation.find((education) => education.type)?.type
    || initialDraft.additionalEducationType;
  const draft = parsed.draft
    ? {
        ...initialDraft,
        ...parsed.draft,
        agreements: {
          ...initialDraft.agreements,
          ...parsed.draft.agreements,
        },
        contacts: {
          ...initialDraft.contacts,
          ...storedContacts,
        },
        additionalEducation: storedAdditionalEducation,
        additionalEducationType: storedAdditionalEducationType,
        mainEducation: (parsed.draft.mainEducation?.length
          ? parsed.draft.mainEducation
          : initialDraft.mainEducation
        ).map((education) => normalizeEducationDraft(education)),
        methods: storedTrainings
          .map((training) => training.approach)
          .filter(Boolean),
        personalTherapyStatus: normalizePersonalTherapyStatus(
          parsed.draft.personalTherapyStatus,
        ),
        photoCropRect: normalizePhotoCropRect(parsed.draft.photoCropRect),
        selectedPublicContact:
          selectedContactKey,
        specializations: parsed.draft.specializations ?? initialDraft.specializations,
        trainings: storedTrainings,
      }
    : initialDraft;

  return {
    draft,
    savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    screen: normalizeStoredScreen(parsed.screen),
  };
}

export function readSpecialistApplicationState() {
  try {
    const storedValue = window.localStorage.getItem(STORAGE_KEY);

    if (!storedValue) {
      return null;
    }

    return normalizeSpecialistApplicationState(JSON.parse(storedValue));
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function clearSpecialistApplicationState() {
  void clearLargeSpecialistApplicationState();

  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The form can continue with a clean in-memory state if storage is unavailable.
  }
}

function normalizeEducationDraft(value: Partial<EducationDraft> | undefined): EducationDraft {
  return {
    completionYear: value?.completionYear ?? "",
    documents: value?.documents ?? [],
    id: value?.id ?? createId("education"),
    institution: value?.institution ?? "",
    program: value?.program ?? "",
    qualification: value?.qualification ?? "",
    startYear: value?.startYear ?? "",
  };
}

function normalizeAdditionalEducationChoice(value: unknown): AdditionalEducationChoice | "" {
  return ADDITIONAL_EDUCATION_TYPE_OPTIONS.some((option) => option.value === value)
    ? value as AdditionalEducationChoice
    : "";
}

function normalizeAdditionalEducationType(value: unknown): AdditionalEducationType | "" {
  return ADDITIONAL_EDUCATION_TYPE_OPTIONS.some((option) => (
    option.value !== "none" && option.value === value
  ))
    ? value as AdditionalEducationType
    : "";
}

function normalizeTrainingStatus(value: unknown): SpecialistEducationItem["status"] | "" {
  return value === "completed" || value === "in_progress" ? value : "";
}

function normalizePersonalTherapyStatus(value: unknown): PersonalTherapyStatus {
  if (value === "yes") {
    return "current";
  }

  if (value === "no") {
    return "none";
  }

  return value === "current"
    || value === "previous"
    || value === "none"
    || value === "prefer_not"
    ? value
    : "";
}

function normalizeAdditionalEducationDraft(
  value: Partial<AdditionalEducationDraft> | undefined,
): AdditionalEducationDraft {
  return {
    academicHours: value?.academicHours ?? "",
    completionYear: value?.completionYear ?? "",
    documents: value?.documents ?? [],
    id: value?.id ?? createId("additional-education"),
    institution: value?.institution ?? "",
    program: value?.program ?? "",
    type: normalizeAdditionalEducationType(value?.type),
  };
}

function normalizeTrainingDraft(value: Partial<TrainingDraft> | undefined): TrainingDraft {
  const normalizedStatus = normalizeTrainingStatus(value?.status)
    || (value?.endYear ? "completed" : "");

  return {
    academicHours: value?.academicHours ?? "",
    approach: value?.approach ?? "",
    documents: value?.documents ?? [],
    endYear: normalizedStatus === "in_progress" ? "" : value?.endYear ?? "",
    id: value?.id ?? createId("training"),
    institution: value?.institution ?? "",
    startYear: value?.startYear ?? "",
    status: normalizedStatus,
  };
}

function normalizeStoredScreen(value: unknown): FlowScreen | null {
  if (typeof value !== "string") {
    return null;
  }

  if (LEGACY_SCREEN_MAP[value]) {
    return LEGACY_SCREEN_MAP[value] ?? null;
  }

  if (value === "general") {
    return "contact";
  }

  if (
    value === "contact"
    || value === "success"
    || APPLICATION_STEPS.some((step) => step.id === value)
  ) {
    return value as FlowScreen;
  }

  return null;
}

function getApplicationStepIndex(screen: FlowScreen) {
  return APPLICATION_STEPS.findIndex((step) => step.id === screen);
}

function getCategoryStepRange(categoryId: FlowCategoryId) {
  const indices = APPLICATION_STEPS
    .map((step, index) => step.category === categoryId ? index : -1)
    .filter((index) => index >= 0);

  return {
    first: indices[0] ?? 0,
    last: indices[indices.length - 1] ?? 0,
  };
}

function getCategoryLabel(categoryId: FlowCategoryId) {
  return FLOW_CATEGORIES.find((category) => category.id === categoryId)?.label ?? "";
}

function getCurrentCategory(screen: FlowScreen) {
  const currentStep = APPLICATION_STEPS.find((step) => step.id === screen);
  return currentStep?.category ?? "education";
}

function isSupervisionPositive(status: SpecialistApplicationDraft["supervisionStatus"]) {
  return status === "regular" || status === "periodic";
}

function isApplicationStepVisible(
  screen: ApplicationStepId,
  draft: SpecialistApplicationDraft,
) {
  if (screen === "additional-education-details") {
    return Boolean(
      draft.additionalEducationType
      && draft.additionalEducationType !== "none",
    );
  }

  if (screen === "supervision-frequency") {
    return isSupervisionPositive(draft.supervisionStatus);
  }

  return true;
}

function getNextVisibleStep(
  currentIndex: number,
  draft: SpecialistApplicationDraft,
) {
  return APPLICATION_STEPS.slice(currentIndex + 1).find((step) => (
    isApplicationStepVisible(step.id, draft)
  ));
}

function getPreviousVisibleStep(
  currentIndex: number,
  draft: SpecialistApplicationDraft,
) {
  for (let index = currentIndex - 1; index >= 0; index -= 1) {
    const step = APPLICATION_STEPS[index];

    if (step && isApplicationStepVisible(step.id, draft)) {
      return step;
    }
  }

  return null;
}

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function normalizeTelegramUrl(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return `https://t.me/${trimmed.replace(/^@/, "")}`;
}

function normalizeWhatsappUrl(value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const digits = trimmed.replace(/\D/g, "");

  return digits ? `https://wa.me/${digits}` : null;
}

function buildProfileDescription(draft: SpecialistApplicationDraft) {
  return [
    draft.shortDescription,
    draft.aboutSpecialist,
    draft.firstMeeting ? `Как проходит первая встреча\n${draft.firstMeeting}` : "",
    draft.profileExcludedRequests
      ? `С чем не работаю\n${draft.profileExcludedRequests}`
      : "",
  ].filter((item) => item.trim()).join("\n\n");
}

function buildEducationPayload(draft: SpecialistApplicationDraft): SpecialistEducationItem[] {
  const educationItems: SpecialistEducationItem[] = draft.mainEducation
    .filter((education) => (
      education.institution.trim()
      || education.program.trim()
      || education.startYear.trim()
      || education.completionYear.trim()
      || education.documents.length > 0
    ))
    .map((education) => ({
      documents: education.documents,
      id: education.id,
      institution: education.institution.trim(),
      kind: "education",
      program: education.program.trim(),
      qualification: education.qualification.trim() || undefined,
      year: [education.startYear.trim(), education.completionYear.trim()]
        .filter(Boolean)
        .join("–"),
    }));

  const trainingItems = draft.trainings
    .filter((training) => (
      training.institution.trim()
      || training.approach.trim()
      || training.startYear.trim()
      || training.endYear.trim()
      || training.status
      || training.academicHours.trim()
      || training.documents.length > 0
    ))
    .map<SpecialistEducationItem>((training) => ({
      academicHours: training.status === "in_progress" ? "" : training.academicHours.trim(),
      approach: training.approach.trim(),
      documents: training.status === "in_progress" ? [] : training.documents,
      id: training.id,
      institution: training.institution.trim(),
      kind: "training",
      status: training.status === "in_progress" ? "in_progress" : "completed",
      year: [
        training.startYear.trim(),
        training.status === "in_progress" ? "" : training.endYear.trim(),
      ]
        .filter(Boolean)
        .join("–"),
    }));

  const additionalEducationItems = draft.additionalEducationType === "none"
    ? []
    : draft.additionalEducation
    .filter((education) => (
      education.program.trim()
      || education.institution.trim()
      || education.completionYear.trim()
      || education.academicHours.trim()
      || education.documents.length > 0
    ))
    .map<SpecialistEducationItem>((education) => ({
      academicHours: education.academicHours.trim(),
      documents: education.documents,
      id: education.id,
      institution: education.institution.trim(),
      kind: "additional_education",
      program: education.program.trim(),
      type: ADDITIONAL_EDUCATION_TYPE_OPTIONS
        .find((option) => option.value === (education.type || draft.additionalEducationType))
        ?.label,
      year: education.completionYear.trim(),
    }));

  const supervision = draft.supervisionDocuments.length > 0
    ? [{
        documents: draft.supervisionDocuments,
        id: createId("supervision"),
        institution: "Супервизия",
        kind: "supervision" as const,
        program: SUPERVISION_FREQUENCY_OPTIONS
          .find((item) => item.value === draft.supervisionFrequency)?.label ?? "",
        year: SUPERVISION_STATUS_OPTIONS
          .find((item) => item.value === draft.supervisionStatus)?.label ?? "",
      }]
    : [];

  return [...educationItems, ...additionalEducationItems, ...trainingItems, ...supervision];
}

function isEducationDraftComplete(education: EducationDraft | undefined) {
  if (!education) {
    return false;
  }

  return Boolean(
    education.institution.trim()
    && education.program.trim()
    && education.startYear.trim()
    && education.completionYear.trim()
    && education.documents.length > 0,
  );
}

function isAdditionalEducationDraftComplete(
  education: AdditionalEducationDraft | undefined,
) {
  if (!education) {
    return false;
  }

  return Boolean(
    education.program.trim()
    && education.institution.trim()
    && education.completionYear.trim()
    && education.academicHours.trim()
    && education.documents.length > 0,
  );
}

function isTrainingDraftComplete(training: TrainingDraft | undefined) {
  if (!training) {
    return false;
  }

  return Boolean(
    training.institution.trim()
    && training.approach.trim()
    && training.startYear.trim()
    && (training.status === "in_progress" || training.endYear.trim())
    && (
      training.status === "in_progress"
      || (training.academicHours.trim() && training.documents.length > 0)
    ),
  );
}

function getPreferredContactKey(value: ContactKey): PreferredContactKey {
  return value === "telegram" || value === "whatsapp" ? value : "email";
}

function getSelectedContactKeys(draft: SpecialistApplicationDraft) {
  return CONTACT_PREFERENCE_OPTIONS
    .map((option) => option.key)
    .filter((key) => draft.contacts[key].isPublic);
}

function getContactValue(draft: SpecialistApplicationDraft, key: ContactKey) {
  if (key === "email") {
    return draft.contacts.email.value.trim();
  }

  if (key === "whatsapp") {
    return draft.contacts.whatsapp.value.trim();
  }

  return draft.contacts[key].value.trim();
}

function isStepComplete(screen: ApplicationStepId, draft: SpecialistApplicationDraft) {
  if (!isApplicationStepVisible(screen, draft)) {
    return true;
  }

  switch (screen) {
    case "questionnaire":
      return Boolean(
        draft.contactVerified
        && draft.contactVerificationToken.trim()
        && draft.email.trim()
        && EMAIL_PATTERN.test(draft.email.trim())
        && draft.firstName.trim()
        && draft.lastName.trim()
        && draft.specialistGender
        && draft.specialistBirthDate.trim(),
      );
    case "education-school":
      return draft.mainEducation.length > 0
        && draft.mainEducation.every((education) => isEducationDraftComplete(education));
    case "additional-education-type":
      return Boolean(draft.additionalEducationType);
    case "additional-education-details":
      if (draft.additionalEducationType === "none") {
        return true;
      }

      return draft.additionalEducation.length > 0
        && draft.additionalEducation.every((education) => (
          isAdditionalEducationDraftComplete(education)
        ));
    case "methods-choice":
      return draft.trainings.length > 0
        && draft.trainings.every((training) => isTrainingDraftComplete(training));
    case "practice-start":
      return Boolean(draft.consultSinceYear.trim());
    case "practice-format":
      return Boolean(
        draft.workFormat
        && (draft.workFormat === "online" || draft.city.trim()),
      );
    case "practice-price":
      return Boolean(draft.price.trim() && draft.duration.trim());
    case "practice-audiences":
      return draft.audiences.length > 0;
    case "supervision-status":
      return Boolean(draft.supervisionStatus);
    case "supervision-frequency":
      return Boolean(draft.supervisionFrequency);
    case "personal-therapy":
      return Boolean(draft.personalTherapyStatus);
    case "profile-photo":
      return Boolean(draft.photoUrl);
    case "profile-contact":
      return getSelectedContactKeys(draft).length > 0
        && getSelectedContactKeys(draft).every((key) => Boolean(getContactValue(draft, key)));
  }
}

function getStepValidationError(screen: ApplicationStepId, draft: SpecialistApplicationDraft) {
  if (!isApplicationStepVisible(screen, draft)) {
    return "";
  }

  if (screen === "profile-contact") {
    const selectedContacts = getSelectedContactKeys(draft);

    if (selectedContacts.length === 0) {
      return REQUIRED_STEP_ERROR;
    }

    if (selectedContacts.some((key) => !getContactValue(draft, key))) {
      return REQUIRED_STEP_ERROR;
    }

    if (
      selectedContacts.includes("email")
      && !EMAIL_PATTERN.test(getContactValue(draft, "email"))
    ) {
      return CONTACT_EMAIL_FORMAT_ERROR;
    }

    return "";
  }

  return isStepComplete(screen, draft) ? "" : REQUIRED_STEP_ERROR;
}

function getReachableStepIndex(draft: SpecialistApplicationDraft) {
  let reachableIndex = 0;

  for (let index = 0; index < APPLICATION_STEPS.length - 1; index += 1) {
    const step = APPLICATION_STEPS[index];

    if (!step) {
      continue;
    }

    if (!isApplicationStepVisible(step.id, draft)) {
      reachableIndex = index + 1;
      continue;
    }

    if (!isStepComplete(step.id, draft)) {
      break;
    }

    reachableIndex = index + 1;
  }

  return reachableIndex;
}

export function getSpecialistApplicationResumeScreen(
  draft: SpecialistApplicationDraft,
  storedScreen: FlowScreen | null,
) {
  if (!draft.contactVerified || !draft.contactVerificationToken.trim()) {
    return "contact";
  }

  if (draft.applicationStatus === "pending_review") {
    return "success";
  }

  const firstIncompleteStepIndex = APPLICATION_STEPS.findIndex((step) => (
    isApplicationStepVisible(step.id, draft) && !isStepComplete(step.id, draft)
  ));
  const firstIncompleteStep = firstIncompleteStepIndex >= 0
    ? APPLICATION_STEPS[firstIncompleteStepIndex]
    : undefined;
  const storedStepIndex = storedScreen ? getApplicationStepIndex(storedScreen) : -1;
  const storedStep = storedStepIndex >= 0 ? APPLICATION_STEPS[storedStepIndex] : undefined;

  if (
    storedStep
    && isApplicationStepVisible(storedStep.id, draft)
    && (firstIncompleteStepIndex < 0 || storedStepIndex <= firstIncompleteStepIndex)
  ) {
    return storedStep.id;
  }

  if (firstIncompleteStep) {
    return firstIncompleteStep.id;
  }

  for (let index = APPLICATION_STEPS.length - 1; index >= 0; index -= 1) {
    const step = APPLICATION_STEPS[index];

    if (step && isApplicationStepVisible(step.id, draft)) {
      return step.id;
    }
  }

  return "questionnaire";
}

function FlowTextInput({
  label,
  suffix,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  suffix?: string;
}) {
  return (
    <label className="grid gap-2">
      <span className={fieldControlLabelClassName}>
        {label}
      </span>
      <span className="relative block">
        <Input
          {...props}
          className={cn(
            fieldControlInputClassName,
            "w-full",
            suffix ? "pr-16" : "",
            props.className,
          )}
        />
        {suffix ? (
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[16px] leading-5 text-[var(--label-tertiary)]">
            {suffix}
          </span>
        ) : null}
      </span>
    </label>
  );
}

function FlowBareInput({
  suffix,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  suffix?: string;
}) {
  return (
    <span className="relative block">
      <Input
        {...props}
        className={cn(
          fieldControlInputClassName,
          "w-full",
          suffix ? "pr-16" : "",
          props.className,
        )}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[16px] leading-5 text-[var(--label-tertiary)]">
          {suffix}
        </span>
      ) : null}
    </span>
  );
}

function FieldError({ children }: { children?: string }) {
  return children ? (
    <ErrorMessage className="type-caption text-[var(--danger)]">
      {children}
    </ErrorMessage>
  ) : null;
}

function RadioCards<TValue extends string>({
  name,
  onChange,
  options,
  value,
}: {
  name: string;
  onChange: (value: TValue) => void;
  options: ReadonlyArray<{ label: string; value: TValue }>;
  value: TValue | "";
}) {
  return (
    <fieldset className="grid gap-2">
      {options.map((option) => {
        const isSelected = value === option.value;

        return (
          <label
            key={option.value}
            className={cn(
              "group flex cursor-pointer items-center gap-4 py-2 pl-0.5 type-body transition-colors",
              isSelected
                ? "text-[var(--accent-primary)]"
                : "text-[var(--label-primary)]",
            )}
          >
            <input
              checked={isSelected}
              className="peer sr-only"
              name={name}
              type="radio"
              value={option.value}
              onChange={() => onChange(option.value)}
            />
            <span
              aria-hidden="true"
              className={cn(
                "grid size-5 flex-none place-items-center rounded-full border-2 transition-[background-color,border-color,box-shadow] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--field-focus-border)]",
                isSelected
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]"
                  : "border-[var(--color-field-border)] bg-transparent group-hover:border-[var(--accent-primary)] group-hover:shadow-[0_0_0_var(--field-focus-ring-width)_var(--accent-primary-soft)]",
              )}
            >
              {isSelected ? <span className="size-2 rounded-full bg-white" /> : null}
            </span>
            <span className="min-w-0 flex-1">{option.label}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

function CheckCards({
  onChange,
  options,
  value,
}: {
  onChange: (value: string[]) => void;
  options: readonly string[];
  value: string[];
}) {
  return (
    <div className="grid gap-2">
      {options.map((option) => {
        const isSelected = value.includes(option);

        return (
          <label
            key={option}
            className={cn(
              "group flex cursor-pointer items-center gap-4 py-2 pl-0.5 type-body transition-colors",
              isSelected
                ? "text-[var(--accent-primary)]"
                : "text-[var(--label-primary)]",
            )}
          >
            <input
              checked={isSelected}
              className="peer sr-only"
              type="checkbox"
              value={option}
              onChange={() => {
                onChange(
                  isSelected
                    ? value.filter((item) => item !== option)
                    : [...value, option],
                );
              }}
            />
            <span
              aria-hidden="true"
              className={cn(
                "grid size-5 flex-none place-items-center rounded-[6px] border-2 transition-[background-color,border-color,box-shadow] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--field-focus-border)]",
                isSelected
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                  : "border-[var(--color-field-border)] bg-transparent group-hover:border-[var(--accent-primary)] group-hover:shadow-[0_0_0_var(--field-focus-ring-width)_var(--accent-primary-soft)]",
              )}
            >
              {isSelected ? <CheckIndicatorIcon /> : null}
            </span>
            <span className="min-w-0 flex-1">{option}</span>
          </label>
        );
      })}
    </div>
  );
}

function FlowPlusCircleIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      className="size-5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M10 0.916016C15.0163 0.916279 19.0838 4.98373 19.084 10C19.0837 15.0162 15.0162 19.0837 10 19.084C4.98373 19.0838 0.916279 15.0163 0.916016 10C0.916191 4.98367 4.98367 0.916191 10 0.916016ZM10 2.41699C5.8121 2.41717 2.41717 5.8121 2.41699 10C2.41726 14.1878 5.81215 17.5838 10 17.584C14.1878 17.5837 17.5837 14.1878 17.584 10C17.5838 5.81215 14.1878 2.41726 10 2.41699ZM10 5.91699C10.4142 5.91699 10.75 6.25278 10.75 6.66699V9.25H13.334C13.7478 9.25044 14.084 9.58606 14.084 10C14.084 10.4139 13.7478 10.7496 13.334 10.75H10.75V13.334C10.7496 13.7478 10.4139 14.084 10 14.084C9.58606 14.084 9.25044 13.7478 9.25 13.334V10.75H6.66699C6.25278 10.75 5.91699 10.4142 5.91699 10C5.91699 9.58579 6.25278 9.25 6.66699 9.25H9.25V6.66699C9.25 6.25278 9.58579 5.91699 10 5.91699Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ContactPreferenceCards({
  draft,
  onEmailChange,
  onTelegramChange,
  onToggle,
  onWhatsappChange,
}: {
  draft: SpecialistApplicationDraft;
  onEmailChange: (value: string) => void;
  onTelegramChange: (value: string) => void;
  onToggle: (value: PreferredContactKey, isSelected: boolean) => void;
  onWhatsappChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-4">
      {CONTACT_PREFERENCE_OPTIONS.map((option) => {
        const isSelected = draft.contacts[option.key].isPublic;
        const value = getContactValue(draft, option.key);
        const onValueChange = option.key === "email"
          ? onEmailChange
          : option.key === "telegram"
            ? onTelegramChange
            : onWhatsappChange;

        return (
          <div
            key={option.key}
            className="grid gap-3"
          >
            <label
              className={cn(
                "group flex cursor-pointer items-center gap-4 py-2 pl-0.5 type-body transition-colors",
                isSelected
                  ? "text-[var(--accent-primary)]"
                  : "text-[var(--label-primary)]",
              )}
            >
              <input
                checked={isSelected}
                className="peer sr-only"
                type="checkbox"
                onChange={(event) => onToggle(option.key, event.target.checked)}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-5 flex-none place-items-center rounded-[6px] border-2 transition-[background-color,border-color,box-shadow] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--field-focus-border)]",
                  isSelected
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                    : "border-[var(--color-field-border)] bg-transparent group-hover:border-[var(--accent-primary)] group-hover:shadow-[0_0_0_var(--field-focus-ring-width)_var(--accent-primary-soft)]",
                )}
              >
                {isSelected ? <CheckIndicatorIcon /> : null}
              </span>
              <span className="min-w-0 flex-1">{option.label}</span>
            </label>

            {isSelected ? (
              <div className="pl-9">
                <FlowBareInput
                  aria-label={option.label}
                  placeholder={option.placeholder}
                  type={option.type}
                  value={value}
                  onChange={(event) => onValueChange(event.target.value)}
                />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function FlowSidebar({
  activeIndex,
  furthestIndex,
  onSelectCategory,
}: {
  activeIndex: number;
  furthestIndex: number;
  onSelectCategory: (categoryId: FlowCategoryId) => void;
}) {
  return (
    <nav aria-label="Шаги проверки" className="surface-elevated rounded-[28px] p-3">
      <ol className="grid gap-0">
        {FLOW_CATEGORIES.map((category) => {
          const range = getCategoryStepRange(category.id);
          const isCurrent = activeIndex >= range.first && activeIndex <= range.last;
          const isCompleted = furthestIndex > range.last;
          const isReachable = range.first <= furthestIndex;
          const isInProgress = !isCurrent && !isCompleted && isReachable;
          const canNavigate = isReachable && !isCurrent;

          return (
            <li key={category.id}>
              <button
                type="button"
                disabled={!canNavigate}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "type-body-medium flex min-h-[52px] w-full items-center gap-3 rounded-[14px] px-4 text-left transition-colors",
                  isCurrent
                    ? "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                    : "",
                  isCompleted && !isCurrent
                    ? "text-[var(--label-primary)] hover:bg-[var(--fill-quaternary)]"
                    : "",
                  isInProgress
                    ? "hover:bg-[var(--fill-quaternary)]"
                    : "",
                  !isCurrent && !isCompleted
                    ? "text-[var(--label-tertiary)]"
                    : "",
                  canNavigate
                    ? "cursor-pointer"
                    : "cursor-default disabled:pointer-events-none disabled:cursor-default",
                )}
                onClick={() => {
                  if (canNavigate) {
                    onSelectCategory(category.id);
                  }
                }}
              >
                <span className="grid size-5 flex-none place-items-center text-[14px]">
                  {isCompleted ? (
                    <CheckIndicatorIcon />
                  ) : isCurrent || isInProgress ? (
                    <span className="size-1.5 rounded-full bg-current" />
                  ) : (
                    <span aria-hidden="true" className="size-1.5" />
                  )}
                </span>
                <span>{category.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function MobileFlowNavigation({
  activeCategory,
  activeIndex,
  furthestIndex,
  isOpen,
  onClose,
  onOpenChange,
  onSelectCategory,
}: {
  activeCategory: FlowCategoryId;
  activeIndex: number;
  furthestIndex: number;
  isOpen: boolean;
  onClose: () => void;
  onOpenChange: (isOpen: boolean) => void;
  onSelectCategory: (categoryId: FlowCategoryId) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-[var(--separator-primary)] bg-[var(--background-primary)] px-5 py-4 min-[900px]:hidden">
        <span className="w-10" />
        <button
          type="button"
          className="inline-flex min-w-0 items-center gap-1 type-body font-semibold text-[var(--label-primary)]"
          onClick={() => onOpenChange(true)}
        >
          <span className="truncate">{getCategoryLabel(activeCategory)}</span>
          <ChevronDownIcon />
        </button>
        <button
          type="button"
          aria-label="Закрыть проверку"
          className="interactive-quaternary grid size-10 place-items-center rounded-full text-[var(--label-primary)]"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>

      <Drawer.Root isOpen={isOpen} onOpenChange={onOpenChange}>
        <Drawer.Backdrop variant="opaque">
          <Drawer.Content placement="bottom">
            <Drawer.Dialog className="rounded-t-[28px] p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
              <Drawer.Handle />
              <Drawer.Body className="m-0 p-0">
                <FlowSidebar
                  activeIndex={activeIndex}
                  furthestIndex={furthestIndex}
                  onSelectCategory={(categoryId) => {
                    onSelectCategory(categoryId);
                    onOpenChange(false);
                  }}
                />
              </Drawer.Body>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer.Root>
    </>
  );
}

function StepFrame({
  children,
  contentRef,
  description,
  error,
  isBackDisabled,
  isContinueDisabled,
  isSubmitting,
  nextIcon,
  nextLabel = "Продолжить",
  onBack,
  onNext,
  title,
}: {
  children: ReactNode;
  contentRef?: RefObject<HTMLDivElement | null>;
  description?: ReactNode;
  error?: string;
  isBackDisabled: boolean;
  isContinueDisabled: boolean;
  isSubmitting: boolean;
  nextIcon?: ReactNode;
  nextLabel?: string;
  onBack: () => void;
  onNext: () => void;
  title: string;
}) {
  return (
    <section className="surface-elevated flex h-full max-h-full min-h-0 flex-col overflow-hidden rounded-[28px] max-[900px]:rounded-none">
      <ScrollShadow
        ref={contentRef}
        data-allow-native-wheel="true"
        className="flex min-h-0 flex-1 flex-col overscroll-contain p-8"
        size={32}
        visibility="top"
      >
        <div className="grid max-w-[640px] gap-7">
          <div className="grid gap-3">
            <h2 className="type-h2 font-semibold text-[var(--label-primary)]">
              {title}
            </h2>
            {description ? (
              <div className="max-w-[560px] type-body text-[var(--label-primary)]">
                {description}
              </div>
            ) : null}
          </div>

          <div className="grid gap-6">
            {children}
            <FieldError>{error}</FieldError>
          </div>
        </div>
      </ScrollShadow>

      <div className="flex flex-none items-center justify-between gap-3 border-t border-[var(--separator-primary)] bg-[var(--background-elevated)] py-4 pl-4 pr-8 [border-top-color:color-mix(in_oklab,var(--separator-primary)_46%,transparent)]">
        <Button
          type="button"
          variant="quaternary-accent"
          size="md"
          className="min-w-[132px] !pl-0 !pr-2"
          disabled={isBackDisabled || isSubmitting}
          onPress={onBack}
        >
          <ArrowLeftIcon />
          Назад
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          className="min-w-[176px] !pl-2 !pr-0"
          disabled={isContinueDisabled || isSubmitting}
          isLoading={isSubmitting}
          onPress={onNext}
        >
          {nextLabel}
          {nextIcon ?? <ArrowRightIcon />}
        </Button>
      </div>
    </section>
  );
}

function ContactConfirmationStep({
  code,
  debugCode,
  email,
  error,
  isSubmitting,
  onCodeChange,
  onResend,
  resendCooldown,
}: {
  code: string;
  debugCode: string;
  email: string;
  error?: string;
  isSubmitting: boolean;
  onCodeChange: (code: string) => void;
  onResend: () => void;
  resendCooldown: number;
}) {
  return (
    <section className="surface-elevated mx-auto grid min-h-[560px] w-full max-w-[640px] content-start gap-6 rounded-[28px] p-6 min-[720px]:p-10">
      <div className="grid gap-3">
        <h2 className="type-h2 font-semibold text-[var(--label-primary)]">
          Подтвердите электронную почту
        </h2>
        <p className="text-[16px] leading-7 text-[var(--label-tertiary)]">
          Мы отправили код на {email}.
        </p>
      </div>

      <div className="grid gap-3">
        <InputOTP
          maxLength={6}
          pattern={REGEXP_ONLY_DIGITS}
          value={code}
          isInvalid={Boolean(error)}
          isDisabled={isSubmitting}
          onChange={onCodeChange}
          autoFocus
        >
          <InputOTP.Group>
            <InputOTP.Slot index={0} />
            <InputOTP.Slot index={1} />
            <InputOTP.Slot index={2} />
          </InputOTP.Group>
          <InputOTP.Separator />
          <InputOTP.Group>
            <InputOTP.Slot index={3} />
            <InputOTP.Slot index={4} />
            <InputOTP.Slot index={5} />
          </InputOTP.Group>
        </InputOTP>
        <FieldError>{error}</FieldError>
        {debugCode ? (
          <p className="rounded-[16px] bg-[var(--fill-secondary)] px-4 py-3 type-caption text-[var(--label-secondary)]">
            Локальный код:{" "}
            <span className="font-semibold text-[var(--label-primary)]">{debugCode}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-start gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={resendCooldown > 0 || isSubmitting}
          isLoading={isSubmitting}
          onPress={onResend}
        >
          {resendCooldown > 0
            ? `Повторить через ${resendCooldown} с`
            : "Отправить код снова"}
        </Button>
      </div>
    </section>
  );
}

export function SpecialistApplicationFlow() {
  const router = useRouter();
  const [draft, setDraft] = useState<SpecialistApplicationDraft>(createInitialDraft);
  const [screen, setScreen] = useState<FlowScreen>("contact");
  const [furthestStepIndex, setFurthestStepIndex] = useState(0);
  const [stepError, setStepError] = useState("");
  const [formError, setFormError] = useState("");
  const [contactCode, setContactCode] = useState("");
  const [contactCodeError, setContactCodeError] = useState("");
  const [debugContactCode, setDebugContactCode] = useState("");
  const [questionnaireBirthDateInput, setQuestionnaireBirthDateInput] = useState("");
  const [isContactSubmitting, setIsContactSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false);
  const cooldownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const draftRef = useRef(draft);
  const hasAutoSentContactCodeRef = useRef(false);
  const pendingScrollTargetRef = useRef<string | null>(null);
  const screenRef = useRef(screen);
  const stepContentRef = useRef<HTMLDivElement | null>(null);

  const activeStepIndex = Math.max(0, getApplicationStepIndex(screen));
  const activeCategory = getCurrentCategory(screen);
  const activeStep = APPLICATION_STEPS[activeStepIndex]?.id ?? "questionnaire";
  const sidebarFurthestStepIndex = Math.min(
    furthestStepIndex,
    getReachableStepIndex(draft),
  );
  const canContinue = screen !== "contact"
    && screen !== "success"
    && isStepComplete(activeStep, draft);

  function setDraftState(
    updater:
      | SpecialistApplicationDraft
      | ((currentDraft: SpecialistApplicationDraft) => SpecialistApplicationDraft),
    persistScreen: FlowScreen | null = screenRef.current,
  ) {
    setDraft((currentDraft) => {
      const nextDraft = typeof updater === "function" ? updater(currentDraft) : updater;

      draftRef.current = nextDraft;

      if (isReady && persistScreen && persistScreen !== "success") {
        persistSpecialistApplicationDraft(nextDraft, persistScreen);
      }

      return nextDraft;
    });
  }

  useEffect(() => {
    let isMounted = true;

    async function initializeDraft() {
      const localApplicationState = readSpecialistApplicationState();
      const largeApplicationState = await readLargeSpecialistApplicationState();
      const storedApplicationState =
        largeApplicationState
        && largeApplicationState.savedAt >= (localApplicationState?.savedAt ?? 0)
          ? largeApplicationState
          : localApplicationState;

      if (!isMounted) {
        return;
      }

      if (storedApplicationState) {
        draftRef.current = storedApplicationState.draft;
        setDraft(storedApplicationState.draft);
        setQuestionnaireBirthDateInput(formatBirthDateDisplayValue(
          storedApplicationState.draft.specialistBirthDate,
        ));

        if (storedApplicationState.draft.applicationStatus === "pending_review") {
          router.replace("/for-psychologists");
          setFurthestStepIndex(APPLICATION_STEPS.length - 1);
        } else {
          const nextScreen = getSpecialistApplicationResumeScreen(
            storedApplicationState.draft,
            storedApplicationState.screen,
          );
          const nextStepIndex = getApplicationStepIndex(nextScreen);

          screenRef.current = nextScreen;
          setScreen(nextScreen);
          setFurthestStepIndex(Math.max(
            0,
            nextStepIndex,
            getReachableStepIndex(storedApplicationState.draft),
          ));
        }

        setIsReady(true);
        return;
      }

      router.replace("/for-psychologists");
    }

    void initializeDraft();

    return () => {
      isMounted = false;
    };
  }, [router]);

  useEffect(() => {
    if (!isReady) {
      return;
    }

    const currentIndex = getApplicationStepIndex(screen);

    if (currentIndex < 0 || isApplicationStepVisible(activeStep, draft)) {
      return;
    }

    commitScreen(
      getNextVisibleStep(currentIndex, draft)?.id
      ?? getPreviousVisibleStep(currentIndex, draft)?.id
      ?? "questionnaire",
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStep, draft, isReady, screen]);

  useEffect(() => {
    if (!isReady || screen === "success") {
      return;
    }

    persistSpecialistApplicationDraft(draft, screen);
  }, [draft, isReady, screen]);

  useEffect(() => {
    window.requestAnimationFrame(() => {
      stepContentRef.current?.scrollTo({
        left: 0,
        top: 0,
      });
    });
  }, [screen]);

  useEffect(() => (
    () => {
      if (cooldownTimerRef.current) {
        clearInterval(cooldownTimerRef.current);
      }
    }
  ), []);

  useEffect(() => {
    if (screen === "contact" && contactCode.length === 6 && !isContactSubmitting) {
      void verifyContactCode(contactCode);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contactCode, screen]);

  useEffect(() => {
    if (
      !isReady
      || screen !== "contact"
      || draft.contactVerified
      || hasAutoSentContactCodeRef.current
      || !EMAIL_PATTERN.test(draft.email.trim())
    ) {
      return;
    }

    hasAutoSentContactCodeRef.current = true;
    void sendContactCode();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.contactVerified, draft.email, isReady, screen]);

  useEffect(() => {
    if (
      !isReady
      || screen !== "contact"
      || !draft.contactVerified
      || !draft.contactVerificationToken.trim()
    ) {
      return;
    }

    commitScreen("questionnaire");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.contactVerified, draft.contactVerificationToken, isReady, screen]);

  useEffect(() => {
    const targetId = pendingScrollTargetRef.current;

    if (!targetId) {
      return;
    }

    window.requestAnimationFrame(() => {
      const scrollContainer = stepContentRef.current;
      const targetElement = scrollContainer?.querySelector<HTMLElement>(
        `[data-flow-item-id="${targetId}"]`,
      );

      if (!scrollContainer || !targetElement) {
        pendingScrollTargetRef.current = null;
        return;
      }

      const containerRect = scrollContainer.getBoundingClientRect();
      const targetRect = targetElement.getBoundingClientRect();
      const targetTop = targetRect.top - containerRect.top + scrollContainer.scrollTop;

      scrollContainer.scrollTo({
        behavior: "smooth",
        top: targetTop,
      });
      pendingScrollTargetRef.current = null;
    });
  }, [draft.additionalEducation.length, draft.mainEducation.length, draft.trainings.length]);

  function updateDraft<K extends keyof SpecialistApplicationDraft>(
    key: K,
    value: SpecialistApplicationDraft[K],
  ) {
    setDraftState((currentDraft) => ({
      ...currentDraft,
      [key]: value,
    }));
    setStepError("");
    setFormError("");
  }

  function updateQuestionnaireBirthDate(value: string) {
    const nextValue = formatBirthDateInputValue(value);
    const parsedBirthDate = parseBirthDateInputValue(nextValue);

    setQuestionnaireBirthDateInput(nextValue);
    updateDraft("specialistBirthDate", parsedBirthDate.value ?? "");
  }

  function updatePhoto(value: string | null) {
    setDraftState((currentDraft) => ({
      ...currentDraft,
      photoCropRect: null,
      photoUrl: value,
    }));
    setStepError("");
    setFormError("");
  }

  function updatePhotoCropRect(value: PhotoCropRect | null) {
    setDraftState((currentDraft) => ({
      ...currentDraft,
      photoCropRect: value,
    }));
  }

  function commitScreen(nextScreen: FlowScreen) {
    screenRef.current = nextScreen;
    setScreen(nextScreen);
    setStepError("");
    setFormError("");

    if (isReady && nextScreen !== "success") {
      persistSpecialistApplicationDraft(draftRef.current, nextScreen);
    }

    const nextIndex = getApplicationStepIndex(nextScreen);

    if (nextIndex >= 0) {
      setFurthestStepIndex((currentIndex) => Math.max(currentIndex, nextIndex));
    }
  }

  function updateEducationItem(index: number, patch: Partial<EducationDraft>) {
    updateDraft("mainEducation", draftRef.current.mainEducation.map((item, itemIndex) => (
      itemIndex === index ? { ...item, ...patch } : item
    )));
  }

  function addEducationItem() {
    const nextEducationItem = createEducationDraft();

    pendingScrollTargetRef.current = nextEducationItem.id;
    updateDraft("mainEducation", [...draftRef.current.mainEducation, nextEducationItem]);
  }

  function removeEducationItem(index: number) {
    const nextEducationItems = draftRef.current.mainEducation.filter((_, itemIndex) => (
      itemIndex !== index
    ));

    updateDraft(
      "mainEducation",
      nextEducationItems.length > 0 ? nextEducationItems : [createEducationDraft()],
    );
  }

  function updateAdditionalEducationItem(
    index: number,
    patch: Partial<AdditionalEducationDraft>,
  ) {
    updateDraft("additionalEducation", draftRef.current.additionalEducation.map((item, itemIndex) => (
      itemIndex === index ? { ...item, ...patch } : item
    )));
  }

  function addAdditionalEducationItem() {
    const nextEducationItem = createAdditionalEducationDraft();

    pendingScrollTargetRef.current = nextEducationItem.id;
    updateDraft("additionalEducation", [...draftRef.current.additionalEducation, nextEducationItem]);
  }

  function removeAdditionalEducationItem(index: number) {
    const nextEducationItems = draftRef.current.additionalEducation.filter((_, itemIndex) => (
      itemIndex !== index
    ));

    updateDraft(
      "additionalEducation",
      nextEducationItems.length > 0
        ? nextEducationItems
        : [createAdditionalEducationDraft()],
    );
  }

  function setTrainings(nextTrainings: TrainingDraft[]) {
    setDraftState((currentDraft) => ({
      ...currentDraft,
      methods: nextTrainings
        .map((training) => training.approach)
        .filter(Boolean),
      trainings: nextTrainings,
    }));
    setStepError("");
    setFormError("");
  }

  function updateTrainingItem(index: number, patch: Partial<TrainingDraft>) {
    const currentDraft = draftRef.current;

    setTrainings(currentDraft.trainings.map((item, itemIndex) => (
      itemIndex === index ? { ...item, ...patch } : item
    )));
  }

  function addTrainingItem() {
    const nextTrainingItem = createTrainingDraft();
    const currentDraft = draftRef.current;

    pendingScrollTargetRef.current = nextTrainingItem.id;
    setTrainings([...currentDraft.trainings, nextTrainingItem]);
  }

  function removeTrainingItem(index: number) {
    const nextTrainings = draftRef.current.trainings.filter((_, itemIndex) => itemIndex !== index);

    setTrainings(nextTrainings.length > 0 ? nextTrainings : [createTrainingDraft()]);
  }

  function updateMessengerContact(key: "telegram" | "whatsapp", value: string) {
    setDraftState((currentDraft) => ({
      ...currentDraft,
      contacts: {
        ...currentDraft.contacts,
        [key]: {
          ...currentDraft.contacts[key],
          isPublic: true,
          value,
        },
      },
    }));
    setStepError("");
    setFormError("");
  }

  function updateEmailContact(value: string) {
    setDraftState((currentDraft) => ({
      ...currentDraft,
      contacts: {
        ...currentDraft.contacts,
        email: {
          ...currentDraft.contacts.email,
          isPublic: true,
          value,
        },
      },
    }));
    setStepError("");
    setFormError("");
  }

  function updateContactPreference(key: PreferredContactKey, isPublic: boolean) {
    setDraftState((currentDraft) => ({
      ...currentDraft,
      contacts: {
        ...currentDraft.contacts,
        [key]: {
          ...currentDraft.contacts[key],
          isPublic,
        },
      },
      selectedPublicContact: isPublic ? key : currentDraft.selectedPublicContact,
    }));
    setStepError("");
    setFormError("");
  }

  function startResendCooldown() {
    if (cooldownTimerRef.current) {
      clearInterval(cooldownTimerRef.current);
    }

    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    cooldownTimerRef.current = setInterval(() => {
      setResendCooldown((currentValue) => {
        if (currentValue <= 1) {
          if (cooldownTimerRef.current) {
            clearInterval(cooldownTimerRef.current);
          }

          return 0;
        }

        return currentValue - 1;
      });
    }, 1000);
  }

  async function sendContactCode() {
    setIsContactSubmitting(true);
    setContactCodeError("");

    try {
      const response = await fetch("/api/specialist-applications/contact-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: draftRef.current.email.trim() }),
      });
      const payload = (await response.json()) as AdminManagedUserErrorResponse & {
        debugOtpCode?: string;
      };

      if (!response.ok) {
        setContactCodeError(payload.fieldErrors?.email ?? payload.error ?? "Не удалось отправить код.");
        return false;
      }

      setDebugContactCode(payload.debugOtpCode ?? "");
      setContactCode("");
      startResendCooldown();
      return true;
    } catch {
      setContactCodeError("Не удалось отправить код. Попробуйте еще раз.");
      return false;
    } finally {
      setIsContactSubmitting(false);
    }
  }

  async function verifyContactCode(code: string) {
    setIsContactSubmitting(true);
    setContactCodeError("");

    try {
      const response = await fetch("/api/specialist-applications/contact-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          email: draftRef.current.email.trim(),
        }),
      });
      const payload = (await response.json()) as AdminManagedUserErrorResponse & {
        verificationToken?: string;
      };

      if (!response.ok) {
        setContactCodeError(payload.error ?? "Не удалось проверить код.");
        setContactCode("");
        return;
      }

      if (!payload.verificationToken?.trim()) {
        setContactCodeError("Не удалось подтвердить email. Запросите новый код.");
        setContactCode("");
        return;
      }

      const nextDraft = {
        ...draftRef.current,
        contactVerified: true,
        contactVerificationToken: payload.verificationToken,
      };

      await wait(CONTACT_VERIFICATION_SUCCESS_DELAY_MS);
      setDraftState(nextDraft, "questionnaire");
      commitScreen("questionnaire");
      setContactCode("");
    } catch {
      setContactCodeError("Не удалось проверить код. Попробуйте еще раз.");
      setContactCode("");
    } finally {
      setIsContactSubmitting(false);
    }
  }

  function handleBack() {
    const currentIndex = getApplicationStepIndex(screen);

    if (currentIndex <= 0) {
      return;
    }

    commitScreen(getPreviousVisibleStep(currentIndex, draftRef.current)?.id ?? "questionnaire");
  }

  function handleCategorySelect(categoryId: FlowCategoryId) {
    const range = getCategoryStepRange(categoryId);

    if (range.first <= sidebarFurthestStepIndex) {
      commitScreen(APPLICATION_STEPS[range.first]?.id ?? "questionnaire");
    }
  }

  function handleNext() {
    const currentDraft = draftRef.current;
    const currentIndex = getApplicationStepIndex(screen);

    if (currentIndex < 0) {
      return;
    }

    const currentStep = APPLICATION_STEPS[currentIndex];
    const stepValidationError = currentStep
      ? getStepValidationError(currentStep.id, currentDraft)
      : REQUIRED_STEP_ERROR;

    if (stepValidationError) {
      setStepError(stepValidationError);
      return;
    }

    const nextStep = getNextVisibleStep(currentIndex, currentDraft);

    if (nextStep) {
      commitScreen(nextStep.id);
      return;
    }

    void handleSubmit();
  }

  async function handleSubmit() {
    const currentDraft = draftRef.current;
    const firstInvalidStep = APPLICATION_STEPS.find((step) => (
      Boolean(getStepValidationError(step.id, currentDraft))
    ));

    if (firstInvalidStep) {
      commitScreen(firstInvalidStep.id);
      setStepError(getStepValidationError(firstInvalidStep.id, currentDraft));
      return;
    }

    setFormError("");
    setIsSubmitting(true);
    const selectedContacts = getSelectedContactKeys(currentDraft);
    const selectedPublicContact = selectedContacts[0]
      ?? getPreferredContactKey(currentDraft.selectedPublicContact);

    let avatarUrl: string | null = null;

    try {
      avatarUrl = await buildCroppedPhotoDataUrl({
        cropRect: currentDraft.photoCropRect,
        sourceImage: currentDraft.photoUrl,
      });
    } catch {
      setFormError("Не удалось подготовить фото. Попробуйте загрузить его еще раз.");
      setIsSubmitting(false);
      return;
    }

    const submittedDraft = {
      ...currentDraft,
      applicationStatus: "pending_review" as const,
      selectedPublicContact,
    };

    try {
      const response = await fetch("/api/specialist-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audiences: currentDraft.audiences,
          avatarCardUrl: null,
          avatarSourceUrl: currentDraft.photoUrl,
          avatarUrl,
          education: buildEducationPayload(currentDraft),
          email: currentDraft.email.trim(),
          emailVerificationToken: currentDraft.contactVerificationToken,
          firstName: currentDraft.firstName.trim(),
          lastName: currentDraft.lastName.trim(),
          patronymic: currentDraft.patronymic.trim(),
          profileDescription: buildProfileDescription(currentDraft),
          role: "specialist",
          specialties: currentDraft.trainings
            .map((training) => training.approach.trim())
            .filter(Boolean),
          specialistApplication: {
            status: "pending_review",
            submittedAt: new Date().toISOString(),
            version: 2,
            draft: submittedDraft,
          },
          specialistBirthDate: currentDraft.specialistBirthDate,
          specialistGender: currentDraft.specialistGender,
          specialistPhoneCountry: null,
          specialistPhoneNumber: null,
          specialistTelegramUrl: selectedContacts.includes("telegram")
            ? normalizeTelegramUrl(currentDraft.contacts.telegram.value)
            : null,
          specialistWhatsappUrl: selectedContacts.includes("whatsapp")
            ? normalizeWhatsappUrl(getContactValue(currentDraft, "whatsapp"))
            : null,
          workTopics: currentDraft.workTopics,
        }),
      });

      if (!response.ok) {
        const errorResponse = await response.json().catch(() => null) as { error?: string } | null;

        setFormError(errorResponse?.error || "Не удалось отправить заявку.");
        setIsSubmitting(false);
        return;
      }
    } catch {
      setFormError("Не удалось отправить заявку. Проверьте соединение и попробуйте еще раз.");
      setIsSubmitting(false);
      return;
    }

    draftRef.current = submittedDraft;
    setDraft(submittedDraft);
    persistSpecialistApplicationDraft(submittedDraft, "success");
    router.replace("/for-psychologists");
  }

  function handleStepSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  function renderStepContent() {
    switch (activeStep) {
      case "questionnaire":
        return {
          title: "Анкета",
          content: (
            <div className="grid gap-6">
              <FlowTextInput
                autoComplete="family-name"
                label="Фамилия"
                name="lastName"
                placeholder="Иванов"
                value={draft.lastName}
                onChange={(event) => updateDraft("lastName", event.target.value)}
              />

              <div className="grid items-start gap-x-6 gap-y-6 min-[560px]:grid-cols-2">
                <FlowTextInput
                  autoComplete="given-name"
                  label="Имя"
                  name="firstName"
                  placeholder="Иван"
                  value={draft.firstName}
                  onChange={(event) => updateDraft("firstName", event.target.value)}
                />

                <FlowTextInput
                  autoComplete="additional-name"
                  label="Отчество, если есть"
                  name="patronymic"
                  placeholder="Иванович"
                  value={draft.patronymic}
                  onChange={(event) => updateDraft("patronymic", event.target.value)}
                />
              </div>

              <div className="grid items-start gap-x-6 gap-y-6 min-[560px]:grid-cols-2">
                <SelectField
                  label="Ваш пол"
                  options={SPECIALIST_GENDER_OPTIONS}
                  placeholder="Выберите пол"
                  value={draft.specialistGender}
                  onChange={(value) => updateDraft("specialistGender", value as SpecialistGender)}
                />

                <FlowTextInput
                  autoComplete="bday"
                  autoCorrect="off"
                  inputMode="decimal"
                  label="Дата рождения"
                  maxLength={10}
                  placeholder="24.01.1977"
                  spellCheck={false}
                  value={questionnaireBirthDateInput}
                  onBlur={() => {
                    const parsedBirthDate = parseBirthDateInputValue(questionnaireBirthDateInput);

                    if (parsedBirthDate.error && questionnaireBirthDateInput) {
                      setStepError(parsedBirthDate.error);
                    }
                  }}
                  onKeyDown={(event) => replaceBirthDateSegmentOnKeyDown(
                    event,
                    updateQuestionnaireBirthDate,
                  )}
                  onMouseDown={selectBirthDateSegmentOnMouseDown}
                  onChange={(event) => updateQuestionnaireBirthDate(event.target.value)}
                />
              </div>

              <div className="grid items-start gap-x-6 gap-y-6 min-[560px]:grid-cols-2">
                <FlowTextInput
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect="off"
                  disabled
                  inputMode="email"
                  label="Адрес электронной почты"
                  name="email"
                  placeholder="Введите Email"
                  spellCheck={false}
                  type="email"
                  value={draft.email}
                  onChange={() => undefined}
                />
              </div>
            </div>
          ),
        };
      case "education-school":
        return {
          title: "Какое у вас высшее образование?",
          content: (
            <div className="grid gap-6">
              {draft.mainEducation.map((education, index) => (
                <div
                  key={education.id}
                  data-flow-item-id={education.id}
                  className={cn(
                    "grid gap-6",
                    index > 0
                      ? "border-t border-[var(--separator-primary)] pt-6"
                      : "",
                  )}
                >
                  {draft.mainEducation.length > 1 ? (
                    <div className="flex items-center justify-between gap-3">
                      <p className="type-body font-semibold text-[var(--label-primary)]">
                        Образование {index + 1}
                      </p>
                      {index > 0 ? (
                        <Button
                          type="button"
                          variant="quaternary-accent"
                          size="sm"
                          onPress={() => removeEducationItem(index)}
                        >
                          Удалить
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  <FlowTextInput
                    label="ВУЗ"
                    placeholder="Укажите название вуза"
                    value={education.institution}
                    onChange={(event) => updateEducationItem(index, {
                      institution: event.target.value,
                    })}
                  />
                  <FlowTextInput
                    label="Специальность"
                    placeholder="Укажите специальность по диплому"
                    value={education.program}
                    onChange={(event) => updateEducationItem(index, {
                      program: event.target.value,
                    })}
                  />
                  <div className="grid gap-6 min-[560px]:grid-cols-2">
                    <FlowTextInput
                      inputMode="numeric"
                      label="Год начала"
                      maxLength={4}
                      placeholder="2008"
                      value={education.startYear}
                      onChange={(event) => updateEducationItem(index, {
                        startYear: event.target.value.replace(/\D/g, ""),
                      })}
                    />
                    <FlowTextInput
                      inputMode="numeric"
                      label="Год окончания"
                      maxLength={4}
                      placeholder="2012"
                      value={education.completionYear}
                      onChange={(event) => updateEducationItem(index, {
                        completionYear: event.target.value.replace(/\D/g, ""),
                      })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <span className={fieldControlLabelClassName}>
                      Фото диплома
                    </span>
                    <CompactUploadField
                      documents={education.documents}
                      emptyTitle="Добавить диплом"
                      id={`education-document-upload-${education.id}`}
                      onChange={(documents) => updateEducationItem(index, { documents })}
                    />
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="secondary"
                size="md"
                className="w-full justify-center [&_svg]:!size-5"
                onPress={addEducationItem}
              >
                <FlowPlusCircleIcon />
                Добавить образование
              </Button>
            </div>
          ),
        };
      case "additional-education-type":
        return {
          title: "Какое дополнительное образование у вас есть?",
          content: (
            <RadioCards
              name="additional-education-type"
              options={ADDITIONAL_EDUCATION_TYPE_OPTIONS}
              value={draft.additionalEducationType}
              onChange={(value) => updateDraft("additionalEducationType", value)}
            />
          ),
        };
      case "additional-education-details":
        return {
          title: "Расскажите о дополнительном образовании",
          content: (
            <div className="grid gap-6">
              {draft.additionalEducation.map((education, index) => (
                <div
                  key={education.id}
                  data-flow-item-id={education.id}
                  className={cn(
                    "grid gap-6",
                    index > 0
                      ? "border-t border-[var(--separator-primary)] pt-6"
                      : "",
                  )}
                >
                  {draft.additionalEducation.length > 1 ? (
                    <div className="flex items-center justify-between gap-3">
                      <p className="type-body font-semibold text-[var(--label-primary)]">
                        Дополнительное образование {index + 1}
                      </p>
                      {index > 0 ? (
                        <Button
                          type="button"
                          variant="quaternary-accent"
                          size="sm"
                          onPress={() => removeAdditionalEducationItem(index)}
                        >
                          Удалить
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  <FlowTextInput
                    label="Название программы"
                    placeholder="Клиническая психология"
                    value={education.program}
                    onChange={(event) => updateAdditionalEducationItem(index, {
                      program: event.target.value,
                    })}
                  />
                  <FlowTextInput
                    label="Учебное заведение"
                    placeholder="Укажите название учебного заведения"
                    value={education.institution}
                    onChange={(event) => updateAdditionalEducationItem(index, {
                      institution: event.target.value,
                    })}
                  />
                  <div className="grid gap-6 min-[560px]:grid-cols-2">
                    <FlowTextInput
                      inputMode="numeric"
                      label="Год окончания"
                      maxLength={4}
                      placeholder="2022"
                      value={education.completionYear}
                      onChange={(event) => updateAdditionalEducationItem(index, {
                        completionYear: event.target.value.replace(/\D/g, ""),
                      })}
                    />
                    <FlowTextInput
                      inputMode="numeric"
                      label="Часы"
                      placeholder="1100"
                      suffix="ч"
                      value={education.academicHours}
                      onChange={(event) => updateAdditionalEducationItem(index, {
                        academicHours: event.target.value.replace(/\D/g, ""),
                      })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <span className={fieldControlLabelClassName}>
                      Документ
                    </span>
                    <CompactUploadField
                      documents={education.documents}
                      emptyTitle="Добавить документ"
                      id={`additional-education-document-upload-${education.id}`}
                      onChange={(documents) => updateAdditionalEducationItem(index, { documents })}
                    />
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="secondary"
                size="md"
                className="w-full justify-center [&_svg]:!size-5"
                onPress={addAdditionalEducationItem}
              >
                <FlowPlusCircleIcon />
                Добавить дополнительное образование
              </Button>
            </div>
          ),
        };
      case "methods-choice":
        return {
          title: "Какой психотерапевтический метод вы изучили?",
          content: (
            <div className="grid gap-6">
              {draft.trainings.map((training, index) => (
                <div
                  key={training.id}
                  data-flow-item-id={training.id}
                  className={cn(
                    "grid gap-6",
                    index > 0
                      ? "border-t border-[var(--separator-primary)] pt-6"
                      : "",
                  )}
                >
                  <div className="grid gap-10">
                    <div className="grid gap-6">
                      {draft.trainings.length > 1 ? (
                        <div className="flex items-center justify-between gap-3">
                          <p className="type-body font-semibold text-[var(--label-primary)]">
                            Метод {index + 1}
                          </p>
                          {index > 0 ? (
                            <Button
                              type="button"
                              variant="quaternary-accent"
                              size="sm"
                              onPress={() => removeTrainingItem(index)}
                            >
                              Удалить
                            </Button>
                          ) : null}
                        </div>
                      ) : null}

                      <FlowTextInput
                        label="Учебное заведение"
                        placeholder="Институт гештальта"
                        value={training.institution}
                        onChange={(event) => updateTrainingItem(index, {
                          institution: event.target.value,
                        })}
                      />
                      <SelectField
                        label="Метод"
                        placeholder="Выберите метод"
                        value={training.approach}
                        options={METHOD_SELECT_OPTIONS}
                        onChange={(value) => updateTrainingItem(index, { approach: value })}
                      />
                      <div className="grid gap-3">
                        <div className="grid gap-6 min-[560px]:grid-cols-2">
                          <FlowTextInput
                            inputMode="numeric"
                            label="Год начала"
                            maxLength={4}
                            placeholder="2020"
                            value={training.startYear}
                            onChange={(event) => updateTrainingItem(index, {
                              startYear: event.target.value.replace(/\D/g, ""),
                            })}
                          />
                          <FlowTextInput
                            disabled={training.status === "in_progress"}
                            inputMode="numeric"
                            label="Год окончания"
                            maxLength={4}
                            placeholder={training.status === "in_progress" ? "По настоящий момент" : "2022"}
                            value={training.endYear}
                            onChange={(event) => updateTrainingItem(index, {
                              endYear: event.target.value.replace(/\D/g, ""),
                              status: "completed",
                            })}
                          />
                        </div>
                        <label className="group flex w-fit cursor-pointer items-center gap-3 py-1 pl-0.5 type-body text-[var(--label-primary)] transition-colors">
                          <input
                            checked={training.status === "in_progress"}
                            className="peer sr-only"
                            type="checkbox"
                            onChange={(event) => updateTrainingItem(index, {
                              academicHours: event.target.checked ? "" : training.academicHours,
                              documents: event.target.checked ? [] : training.documents,
                              endYear: event.target.checked ? "" : training.endYear,
                              status: event.target.checked ? "in_progress" : "completed",
                            })}
                          />
                          <span
                            aria-hidden="true"
                            className={cn(
                              "grid size-5 flex-none place-items-center rounded-[6px] border-2 transition-[background-color,border-color,box-shadow] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--field-focus-border)]",
                              training.status === "in_progress"
                                ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                                : "border-[var(--color-field-border)] bg-transparent group-hover:border-[var(--accent-primary)] group-hover:shadow-[0_0_0_var(--field-focus-ring-width)_var(--accent-primary-soft)]",
                            )}
                          >
                            {training.status === "in_progress" ? <CheckIndicatorIcon /> : null}
                          </span>
                          <span>Обучаюсь в данный момент</span>
                        </label>
                      </div>
                    </div>

                    {training.status !== "in_progress" ? (
                      <>
                        <div className="grid gap-6">
                          <div className="grid gap-1">
                            <p className="type-h4 font-semibold text-[var(--label-primary)]">
                              Сколько часов курса вы прошли?
                            </p>
                            <p className="type-body text-[var(--label-primary)]">
                              Укажите объем обучения к настоящему времени (в академических часах)
                            </p>
                          </div>
                          <div className="grid gap-6 min-[560px]:grid-cols-2">
                            <FlowBareInput
                              aria-label="Количество часов курса"
                              inputMode="numeric"
                              placeholder="500"
                              suffix="ч"
                              value={training.academicHours}
                              onChange={(event) => updateTrainingItem(index, {
                                academicHours: event.target.value.replace(/\D/g, ""),
                              })}
                            />
                          </div>
                        </div>

                        <div className="grid gap-6">
                          <div className="grid gap-1">
                            <p className="type-h4 font-semibold text-[var(--label-primary)]">
                              Фото документа
                            </p>
                            <p className="type-body text-[var(--label-primary)]">
                              Сертификат, диплом или удостоверение
                            </p>
                          </div>
                          <CompactUploadField
                            documents={training.documents}
                            emptyTitle="Добавить документ"
                            id={`training-document-upload-${training.id}`}
                            onChange={(documents) => updateTrainingItem(index, { documents })}
                          />
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="secondary"
                size="md"
                className="w-full justify-center [&_svg]:!size-5"
                onPress={addTrainingItem}
              >
                <FlowPlusCircleIcon />
                Добавить метод
              </Button>
            </div>
          ),
        };
      case "practice-start":
        return {
          title: "С какого года вы консультируете?",
          content: (
            <FlowTextInput
              autoFocus
              inputMode="numeric"
              label="Год начала практики"
              maxLength={4}
              placeholder="2020"
              value={draft.consultSinceYear}
              onChange={(event) => updateDraft(
                "consultSinceYear",
                event.target.value.replace(/\D/g, ""),
              )}
            />
          ),
        };
      case "practice-format":
        return {
          title: "В каком формате вы работаете?",
          content: (
            <div className="grid gap-6">
              <RadioCards
                name="work-format"
                options={WORK_FORMAT_OPTIONS}
                value={draft.workFormat}
                onChange={(value) => updateDraft("workFormat", value)}
              />
              {draft.workFormat === "offline" || draft.workFormat === "hybrid" ? (
                <FlowTextInput
                  label="Город"
                  placeholder="Москва"
                  value={draft.city}
                  onChange={(event) => updateDraft("city", event.target.value)}
                />
              ) : null}
            </div>
          ),
        };
      case "practice-price":
        return {
          title: "Сколько вы берете за консультацию?",
          content: (
            <div className="grid gap-6 min-[560px]:grid-cols-2">
              <FlowTextInput
                inputMode="numeric"
                label="Стоимость"
                placeholder="4000"
                suffix="₽"
                value={draft.price}
                onChange={(event) => updateDraft(
                  "price",
                  event.target.value.replace(/[^\d\s]/g, ""),
                )}
              />
              <FlowTextInput
                label="Длительность"
                placeholder="60"
                suffix="мин"
                value={draft.duration}
                onChange={(event) => updateDraft("duration", event.target.value)}
              />
            </div>
          ),
        };
      case "practice-audiences":
        return {
          title: "С кем вы работаете?",
          content: (
            <CheckCards
              options={PRACTICE_AUDIENCE_OPTIONS}
              value={draft.audiences}
              onChange={(value) => updateDraft("audiences", value)}
            />
          ),
        };
      case "supervision-status":
        return {
          title: "Проходите ли вы сейчас супервизию?",
          description: "Индивидуально или в группе до 10 человек",
          content: (
            <RadioCards
              name="supervision-status"
              options={SUPERVISION_STATUS_OPTIONS}
              value={draft.supervisionStatus}
              onChange={(value) => updateDraft("supervisionStatus", value)}
            />
          ),
        };
      case "supervision-frequency":
        return {
          title: "Как часто вы проходите супервизии?",
          content: (
            <RadioCards
              name="supervision-frequency"
              options={SUPERVISION_FREQUENCY_OPTIONS}
              value={draft.supervisionFrequency}
              onChange={(value) => updateDraft("supervisionFrequency", value)}
            />
          ),
        };
      case "personal-therapy":
        return {
          title: "Есть ли у вас опыт личной терапии?",
          description: "Ответ не будет опубликован в профиле",
          content: (
            <RadioCards
              name="personal-therapy"
              options={getPersonalTherapyOptions(draft.specialistGender)}
              value={draft.personalTherapyStatus}
              onChange={(value) => updateDraft("personalTherapyStatus", value)}
            />
          ),
        };
      case "profile-photo":
        return {
          title: "Фото",
          description:
            "Подойдет цветное фото, с хорошим освещением и где хорошо видно ваше лицо. Это фото будет отображаться в вашей анкете на платформе.",
          content: (
            <PhotoUploadField
              cropRect={draft.photoCropRect}
              id="specialist-profile-photo"
              value={draft.photoUrl}
              onChange={updatePhoto}
              onCropChange={updatePhotoCropRect}
            />
          ),
        };
      case "profile-contact":
        return {
          title: "Предпочтительный способ связи",
          content: (
            <ContactPreferenceCards
              draft={draft}
              onEmailChange={updateEmailContact}
              onTelegramChange={(value) => updateMessengerContact("telegram", value)}
              onToggle={updateContactPreference}
              onWhatsappChange={(value) => updateMessengerContact("whatsapp", value)}
            />
          ),
        };
    }
  }

  if (!isReady) {
    return (
      <div className="mx-auto min-h-[680px] w-full max-w-[1120px] rounded-[24px] bg-[var(--background-primary)]" />
    );
  }

  if (screen === "success") {
    return <SpecialistApplicationSuccessCard />;
  }

  if (screen === "contact") {
    return (
      <ContactConfirmationStep
        code={contactCode}
        debugCode={debugContactCode}
        email={draft.email}
        error={contactCodeError}
        isSubmitting={isContactSubmitting}
        onCodeChange={(value) => {
          setContactCode(value);
          setContactCodeError("");
        }}
        onResend={() => {
          void sendContactCode();
        }}
        resendCooldown={resendCooldown}
      />
    );
  }

  const renderedStep = renderStepContent();

  return (
    <div className="mx-auto flex h-full w-full max-w-[936px] flex-col">
      <MobileFlowNavigation
        activeCategory={activeCategory}
        activeIndex={activeStepIndex}
        furthestIndex={sidebarFurthestStepIndex}
        isOpen={isMobileNavigationOpen}
        onClose={() => setIsMobileNavigationOpen(false)}
        onOpenChange={setIsMobileNavigationOpen}
        onSelectCategory={handleCategorySelect}
      />

      <div className="grid min-h-0 flex-1 gap-6 min-[900px]:grid-cols-[280px_640px]">
        <aside className="hidden min-[900px]:block">
          <div className="sticky top-0">
            <FlowSidebar
              activeIndex={activeStepIndex}
              furthestIndex={sidebarFurthestStepIndex}
              onSelectCategory={handleCategorySelect}
            />
          </div>
        </aside>

        <form
          onSubmit={handleStepSubmit}
          className="h-full min-h-0 min-w-0"
        >
          <StepFrame
            contentRef={stepContentRef}
            description={renderedStep.description}
            error={stepError || formError}
            isBackDisabled={activeStepIndex <= 0 || isSubmitting}
            isContinueDisabled={!canContinue}
            isSubmitting={isSubmitting}
            nextIcon={activeStepIndex === APPLICATION_STEPS.length - 1
              ? <CheckIndicatorIcon />
              : undefined}
            nextLabel={activeStepIndex === APPLICATION_STEPS.length - 1
              ? "Завершить"
              : "Продолжить"}
            title={renderedStep.title}
            onBack={handleBack}
            onNext={handleNext}
          >
            {renderedStep.content}
          </StepFrame>
        </form>
      </div>
    </div>
  );
}
