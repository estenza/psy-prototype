import Link from "next/link";
import type { ReactNode } from "react";
import {
  fieldControlLabelClassName,
  fieldControlNativeDisabledInputClassName,
} from "@/components/ui/field-control-styles";
import { AdminSpecialistApplicationActions } from "@/features/admin/components/admin-specialist-application-actions";
import { AdminSpecialistApplicationFieldReviewControls } from "@/features/admin/components/admin-specialist-application-field-review-controls";
import { SpecialistDocumentPreview } from "@/features/specialists/components/specialist-document-preview";
import type { SpecialistApplicationStatus } from "@/features/auth/types";
import type {
  SpecialistApplicationDetails,
  SpecialistApplicationFieldReview,
} from "@/features/specialists/types";

type JsonRecord = Record<string, unknown>;
type ReadonlyFieldItem = {
  fieldKey: string;
  label: string;
  multiline?: boolean;
  value: unknown;
};

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeZone: "Europe/Moscow",
  timeStyle: "short",
});

const APPLICATION_STATUS_COPY: Record<
  SpecialistApplicationStatus,
  {
    className: string;
    label: string;
  }
> = {
  changes_requested: {
    className: "bg-[var(--color-warning-soft)] text-[var(--warning)]",
    label: "Нужны правки",
  },
  draft: {
    className: "surface-primary text-[var(--label-secondary)]",
    label: "Черновик",
  },
  pending_changes: {
    className: "bg-[var(--color-accent-soft)] text-[var(--accent-primary)]",
    label: "Правки на проверке",
  },
  pending_review: {
    className: "bg-[var(--color-accent-soft)] text-[var(--accent-primary)]",
    label: "На проверке",
  },
  published: {
    className: "bg-[var(--color-success-soft)] text-[var(--success)]",
    label: "Подтверждена",
  },
  rejected: {
    className: "bg-[var(--color-danger-soft)] text-[var(--danger)]",
    label: "Отклонена",
  },
};

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : null;
}

function readFieldReview(value: unknown): SpecialistApplicationFieldReview | null {
  const record = readRecord(value);

  if (!record) {
    return null;
  }

  const status = record.status === "approved" || record.status === "rejected"
    ? record.status
    : null;
  const reviewedAt = readString(record.reviewedAt);
  const reviewedByUserId = readString(record.reviewedByUserId);

  if (!status || !reviewedAt || !reviewedByUserId) {
    return null;
  }

  return {
    comment: readString(record.comment) || null,
    reviewedAt,
    reviewedByUserId,
    status,
  };
}

function getFieldReviews(review: JsonRecord) {
  return readRecord(review.fieldReviews) ?? {};
}

function getFieldReview(
  fieldReviews: JsonRecord,
  fieldKey: string,
): SpecialistApplicationFieldReview | null {
  return readFieldReview(fieldReviews[fieldKey]);
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function readPreferredContactKey(value: unknown) {
  return value === "email" || value === "telegram" || value === "whatsapp"
    ? value
    : null;
}

function readBooleanLabel(value: unknown) {
  if (typeof value !== "boolean") {
    return "";
  }

  return value ? "Да" : "Нет";
}

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value.map(readString).filter(Boolean)
    : [];
}

function formatDate(value: unknown) {
  const dateValue = readString(value);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    return dateValue;
  }

  const [year, month, day] = dateValue.split("-");

  return `${day}.${month}.${year}`;
}

function formatGender(value: unknown) {
  const gender = readString(value);

  if (gender === "male") {
    return "Мужской";
  }

  if (gender === "female") {
    return "Женский";
  }

  return gender;
}

function getDraft(payload: JsonRecord) {
  const application = readRecord(payload.specialistApplication);

  return application ? readRecord(application.draft) : null;
}

function getNestedRecord(record: JsonRecord | null, key: string) {
  return record ? readRecord(record[key]) : null;
}

function getField(payload: JsonRecord, draft: JsonRecord | null, key: string) {
  const draftValue = draft?.[key];

  return draftValue === undefined || draftValue === null || draftValue === ""
    ? payload[key]
    : draftValue;
}

function formatValue(value: unknown): string {
  const booleanLabel = readBooleanLabel(value);

  if (booleanLabel) {
    return booleanLabel;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (Array.isArray(value)) {
    const values: string[] = value.map(formatValue).filter(Boolean);

    return values.join(", ");
  }

  return "";
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date);
}

function FormSection({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="grid gap-5">
      <h2 className="type-h3 mb-5 font-semibold text-[var(--label-primary)]">
        {title}
      </h2>
      {children}
    </section>
  );
}

const readonlyFieldLabelClassName =
  `${fieldControlLabelClassName} min-[720px]:text-left`;

function ReadonlyField({
  applicationId,
  fieldKey,
  fieldReview,
  label,
  multiline = false,
  value,
}: {
  applicationId: string;
  fieldKey: string;
  fieldReview: SpecialistApplicationFieldReview | null;
  label: string;
  multiline?: boolean;
  value: unknown;
}) {
  const formattedValue = formatValue(value) || "—";

  return (
    <div className="grid min-w-0 gap-2 min-[720px]:grid-cols-[120px_minmax(0,1fr)_auto] min-[720px]:items-start min-[720px]:gap-4">
      <span
        className={`${readonlyFieldLabelClassName} ${multiline ? "min-[720px]:pt-[14px]" : "min-[720px]:self-center"}`}
      >
        {label}
      </span>
      {multiline ? (
        <textarea
          aria-label={label}
          className={`${fieldControlNativeDisabledInputClassName} min-h-[112px] resize-none`}
          disabled
          readOnly
          rows={4}
          value={formattedValue}
        />
      ) : (
        <input
          aria-label={label}
          className={`${fieldControlNativeDisabledInputClassName} h-12 min-h-12 truncate`}
          disabled
          readOnly
          value={formattedValue}
        />
      )}
      <AdminSpecialistApplicationFieldReviewControls
        applicationId={applicationId}
        fieldKey={fieldKey}
        initialReview={fieldReview}
      />
    </div>
  );
}

function ReadonlyFieldsGrid({
  applicationId,
  fieldReviews,
  items,
}: {
  applicationId: string;
  fieldReviews: JsonRecord;
  items: ReadonlyFieldItem[];
}) {
  return (
    <div className="grid gap-5">
      {items.map((item) => (
        <ReadonlyField
          key={item.fieldKey}
          applicationId={applicationId}
          fieldKey={item.fieldKey}
          fieldReview={getFieldReview(fieldReviews, item.fieldKey)}
          label={item.label}
          multiline={item.multiline}
          value={item.value}
        />
      ))}
    </div>
  );
}

function ReadonlyDocumentField({
  applicationId,
  document,
  fieldKey,
  fieldReview,
  label,
}: {
  applicationId: string;
  document: JsonRecord;
  fieldKey: string;
  fieldReview: SpecialistApplicationFieldReview | null;
  label: string;
}) {
  const name = readString(document.name) || label;
  const mimeType = readString(document.mimeType);
  const previewUrl = readString(document.previewUrl);
  const url = readString(document.url);

  return (
    <div className="grid min-w-0 gap-2 min-[720px]:grid-cols-[120px_minmax(0,1fr)_auto] min-[720px]:items-start min-[720px]:gap-4">
      <span className={`${readonlyFieldLabelClassName} min-[720px]:pt-[14px]`}>
        {label}
      </span>
      <div className="flex min-w-0 flex-wrap gap-3">
        <SpecialistDocumentPreview
          document={{
            id: readString(document.id) || fieldKey,
            mimeType,
            name,
            previewUrl: previewUrl || undefined,
            url,
          }}
        />
      </div>
      <AdminSpecialistApplicationFieldReviewControls
        applicationId={applicationId}
        fieldKey={fieldKey}
        initialReview={fieldReview}
      />
    </div>
  );
}

function getContacts(payload: JsonRecord, draft: JsonRecord | null) {
  const contacts = getNestedRecord(draft, "contacts");
  const emailContact = getNestedRecord(contacts, "email");
  const telegramContact = getNestedRecord(contacts, "telegram");
  const whatsappContact = getNestedRecord(contacts, "whatsapp");
  const selectedPublicContact = readPreferredContactKey(draft?.selectedPublicContact);
  const contactItems = [
    { fieldKey: "contacts.email", label: "Email", value: readString(emailContact?.value) || payload.email },
    { fieldKey: "contacts.telegram", label: "Telegram", value: readString(telegramContact?.value) || payload.specialistTelegramUrl },
    { fieldKey: "contacts.whatsapp", label: "WhatsApp", value: readString(whatsappContact?.value) || payload.specialistWhatsappUrl },
    { fieldKey: "contacts.max", label: "MAX", value: payload.specialistMaxUrl },
    { fieldKey: "contacts.phone", label: "Телефон", value: [payload.specialistPhoneCountry, payload.specialistPhoneNumber].filter(Boolean).join(" ") },
  ];

  if (selectedPublicContact) {
    return contactItems.filter((item) => item.fieldKey === `contacts.${selectedPublicContact}`);
  }

  const filledContactItems = contactItems.filter((item) => Boolean(formatValue(item.value)));

  return filledContactItems.length > 0 ? filledContactItems : contactItems;
}

function getEducationItems(payload: JsonRecord, draft: JsonRecord | null) {
  const payloadEducation = Array.isArray(payload.education) ? payload.education : [];
  const draftEducation = Array.isArray(draft?.education) ? draft.education : [];
  const educationItems = payloadEducation.length > 0 ? payloadEducation : draftEducation;

  return educationItems
    .map(readRecord)
    .filter((item): item is JsonRecord => Boolean(item));
}

function renderDocumentFields({
  applicationId,
  baseFieldKey,
  fieldReviews,
  value,
}: {
  applicationId: string;
  baseFieldKey: string;
  fieldReviews: JsonRecord;
  value: unknown;
}) {
  const documents = Array.isArray(value)
    ? value.map(readRecord).filter((document): document is JsonRecord => Boolean(document))
    : [];

  if (documents.length === 0) {
    return (
      <ReadonlyField
        applicationId={applicationId}
        fieldKey={`${baseFieldKey}.documents`}
        fieldReview={getFieldReview(fieldReviews, `${baseFieldKey}.documents`)}
        label="Документы"
        value=""
      />
    );
  }

  return (
    <div className="mt-4 grid gap-3">
      {documents.map((document, index) => {
        const name = readString(document?.name) || `Документ ${index + 1}`;
        const url = readString(document?.url);

        return (
          <div key={`${name}-${index}`} className="grid gap-2">
            <ReadonlyDocumentField
              applicationId={applicationId}
              document={document}
              fieldKey={`${baseFieldKey}.documents.${index}`}
              fieldReview={getFieldReview(fieldReviews, `${baseFieldKey}.documents.${index}`)}
              label={`Документ ${index + 1}`}
            />
            {url && !url.startsWith("data:") ? (
              <a
                className="w-fit type-caption-medium text-[var(--accent-primary)] no-underline"
                href={url}
                rel="noreferrer"
                target="_blank"
              >
                Открыть документ
              </a>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function AdminSpecialistApplicationDetails({
  application,
}: {
  application: SpecialistApplicationDetails;
}) {
  const payload = application.payload;
  const draft = getDraft(payload);
  const statusCopy = APPLICATION_STATUS_COPY[application.status];
  const avatarUrl = readString(payload.avatarCardUrl)
    || readString(payload.avatarUrl)
    || readString(payload.avatarSourceUrl);
  const specialties = readStringArray(getField(payload, draft, "specialties"));
  const workTopics = readStringArray(getField(payload, draft, "workTopics"));
  const educationItems = getEducationItems(payload, draft);
  const fieldReviews = getFieldReviews(application.review);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/admin/applications"
          className="inline-flex items-center gap-2 text-[16px] font-medium text-[var(--accent-primary)] no-underline"
        >
          ← К заявкам
        </Link>
        <span
          className={`inline-flex h-8 items-center rounded-full px-3 text-[14px] font-medium ${statusCopy.className}`}
        >
          {statusCopy.label}
        </span>
      </div>

      <section className="mx-auto w-full max-w-[640px]">
        <div className="flex flex-wrap items-start gap-5">
          <div className="min-w-0 flex-1">
            <h2 className="type-h2 break-words font-semibold text-[var(--label-primary)]">
              {application.applicantName}
            </h2>
            <p className="mt-2 break-words type-body text-[var(--label-secondary)]">
              {application.email}
            </p>
            <dl className="mt-5 grid gap-4 md:grid-cols-3">
              <div>
                <dt className="type-caption text-[var(--label-tertiary)]">ID заявки</dt>
                <dd className="type-body text-[var(--label-primary)]">{application.displayId}</dd>
              </div>
              <div>
                <dt className="type-caption text-[var(--label-tertiary)]">Отправлена</dt>
                <dd className="type-body text-[var(--label-primary)]">
                  {formatDateTime(application.submittedAt)}
                </dd>
              </div>
              <div>
                <dt className="type-caption text-[var(--label-tertiary)]">Обновлена</dt>
                <dd className="type-body text-[var(--label-primary)]">
                  {formatDateTime(application.updatedAt)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[640px] border-separator border-t" />

      <form className="mx-auto grid w-full max-w-[640px] gap-8">
        <FormSection title="Профиль">
          {avatarUrl ? (
            <ReadonlyDocumentField
              applicationId={application.id}
              document={{
                id: "profile.photo",
                mimeType: "image/*",
                name: "Фото профиля",
                previewUrl: avatarUrl,
                url: avatarUrl,
              }}
              fieldKey="profile.photo"
              fieldReview={getFieldReview(fieldReviews, "profile.photo")}
              label="Фото"
            />
          ) : (
            <ReadonlyField
              applicationId={application.id}
              fieldKey="profile.photo"
              fieldReview={getFieldReview(fieldReviews, "profile.photo")}
              label="Фото"
              value=""
            />
          )}
          <ReadonlyFieldsGrid
            applicationId={application.id}
            fieldReviews={fieldReviews}
            items={[
              { fieldKey: "profile.lastName", label: "Фамилия", value: getField(payload, draft, "lastName") },
              { fieldKey: "profile.firstName", label: "Имя", value: getField(payload, draft, "firstName") },
              { fieldKey: "profile.patronymic", label: "Отчество", value: getField(payload, draft, "patronymic") },
              { fieldKey: "profile.gender", label: "Пол", value: formatGender(getField(payload, draft, "specialistGender")) },
              { fieldKey: "profile.birthDate", label: "Дата рождения", value: formatDate(getField(payload, draft, "specialistBirthDate")) },
              {
                fieldKey: "profile.description",
                label: "Описание профиля",
                multiline: true,
                value: getField(payload, draft, "profileDescription"),
              },
            ]}
          />
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Контакты">
          <ReadonlyFieldsGrid
            applicationId={application.id}
            fieldReviews={fieldReviews}
            items={getContacts(payload, draft)}
          />
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Направления">
          <ReadonlyFieldsGrid
            applicationId={application.id}
            fieldReviews={fieldReviews}
            items={[
              { fieldKey: "directions.specialties", label: "Подходы", multiline: true, value: specialties },
              { fieldKey: "directions.workTopics", label: "Темы", multiline: true, value: workTopics },
              { fieldKey: "directions.workFormat", label: "Формат работы", value: getField(payload, draft, "workFormat") },
              { fieldKey: "directions.workCity", label: "Город", value: getField(payload, draft, "workCity") },
              { fieldKey: "directions.sessionPrice", label: "Стоимость", value: getField(payload, draft, "sessionPrice") },
              { fieldKey: "directions.sessionDuration", label: "Длительность сессии", value: getField(payload, draft, "sessionDuration") },
            ]}
          />
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Практика">
          <ReadonlyFieldsGrid
            applicationId={application.id}
            fieldReviews={fieldReviews}
            items={[
              { fieldKey: "practice.consultSinceYear", label: "Консультирует с", value: getField(payload, draft, "consultSinceYear") },
              { fieldKey: "practice.supervisionStatus", label: "Супервизия", value: getField(payload, draft, "supervisionStatus") },
              { fieldKey: "practice.supervisionFrequency", label: "Частота супервизии", value: getField(payload, draft, "supervisionFrequency") },
              { fieldKey: "practice.personalTherapyStatus", label: "Личная терапия", value: getField(payload, draft, "personalTherapyStatus") },
              {
                fieldKey: "practice.firstMeeting",
                label: "Первая встреча",
                multiline: true,
                value: getField(payload, draft, "firstMeeting"),
              },
              {
                fieldKey: "practice.profileExcludedRequests",
                label: "С чем не работает",
                multiline: true,
                value: getField(payload, draft, "profileExcludedRequests"),
              },
            ]}
          />
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Образование и документы">
          {educationItems.length > 0 ? (
            <div className="grid gap-5">
              {educationItems.map((item, index) => {
                const itemKey = readString(item.id) || String(index);
                const baseFieldKey = `education.${itemKey}`;

                return (
                  <fieldset
                    key={itemKey}
                    className="border-separator rounded-2xl border p-4"
                  >
                    <legend className="px-2 type-caption-medium text-[var(--label-secondary)]">
                      {index + 1}. {readString(item.kind) === "training" ? "Обучение" : "Образование"}
                    </legend>
                    <ReadonlyFieldsGrid
                      applicationId={application.id}
                      fieldReviews={fieldReviews}
                      items={[
                        { fieldKey: `${baseFieldKey}.institution`, label: "Учреждение", value: item.institution },
                        { fieldKey: `${baseFieldKey}.program`, label: "Программа", value: item.program },
                        { fieldKey: `${baseFieldKey}.qualification`, label: "Квалификация", value: item.qualification },
                        { fieldKey: `${baseFieldKey}.approach`, label: "Направление", value: item.approach },
                        { fieldKey: `${baseFieldKey}.year`, label: "Год", value: item.year },
                        { fieldKey: `${baseFieldKey}.academicHours`, label: "Часы", value: item.academicHours },
                      ]}
                    />
                    {renderDocumentFields({
                      applicationId: application.id,
                      baseFieldKey,
                      fieldReviews,
                      value: item.documents,
                    })}
                  </fieldset>
                );
              })}
            </div>
          ) : (
            <ReadonlyField
              applicationId={application.id}
              fieldKey="education"
              fieldReview={getFieldReview(fieldReviews, "education")}
              label="Образование"
              value=""
            />
          )}
        </FormSection>
      </form>

      <AdminSpecialistApplicationActions
        applicationId={application.id}
        status={application.status}
      />
    </div>
  );
}
