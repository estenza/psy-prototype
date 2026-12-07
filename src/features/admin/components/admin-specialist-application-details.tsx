import Link from "next/link";
import type { ReactNode } from "react";
import {
  fieldControlLabelClassName,
  fieldControlNativeDisabledInputClassName,
} from "@/components/ui/field-control-styles";
import { AdminSpecialistApplicationActions } from "@/features/admin/components/admin-specialist-application-actions";
import { AdminSpecialistApplicationViewedMarker } from "@/features/admin/components/admin-specialist-application-viewed-marker";
import { SpecialistDocumentPreview } from "@/features/specialists/components/specialist-document-preview";
import type { SpecialistApplicationStatus } from "@/features/auth/types";
import type { SpecialistApplicationDetails } from "@/features/specialists/types";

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
    className: "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]",
    label: "Правки на проверке",
  },
  pending_review: {
    className: "bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]",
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

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function capitalizeFirstLetter(value: string) {
  if (!value) {
    return "";
  }

  return value[0]?.toLocaleUpperCase("ru-RU") + value.slice(1);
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
  if (!Array.isArray(value)) {
    return [];
  }

  const seenValues = new Set<string>();

  return value
    .map(readString)
    .filter((item) => {
      if (!item || seenValues.has(item.toLowerCase())) {
        return false;
      }

      seenValues.add(item.toLowerCase());
      return true;
    })
    .map(capitalizeFirstLetter);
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

function formatSessionPrice(value: unknown) {
  const price = readString(value);

  return price ? `${price} ₽` : "";
}

function formatSessionDuration(value: unknown) {
  const duration = readString(value);

  return duration ? `${duration} мин` : "";
}

const ENUM_VALUE_LABELS: Record<string, string> = {
  as_needed: "По необходимости",
  current: "Проходит сейчас",
  hybrid: "Очно и онлайн",
  monthly: "Раз в месяц",
  none: "Нет",
  offline: "Очно",
  online: "Онлайн",
  periodic: "Да, периодически",
  prefer_not: "Предпочитает не указывать",
  previous: "Проходил(а) ранее",
  regular: "Да, регулярно",
  two_weeks: "Раз в две недели",
  weekly: "Раз в неделю",
};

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
    const trimmedValue = value.trim();

    return ENUM_VALUE_LABELS[trimmedValue] ?? trimmedValue;
  }

  if (Array.isArray(value)) {
    const seenValues = new Set<string>();
    const values: string[] = value
      .map(formatValue)
      .filter((item) => {
        if (!item || seenValues.has(item.toLowerCase())) {
          return false;
        }

        seenValues.add(item.toLowerCase());
        return true;
      })
      .map(capitalizeFirstLetter);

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
  label,
  multiline = false,
  value,
}: {
  label: string;
  multiline?: boolean;
  value: unknown;
}) {
  const formattedValue = formatValue(value) || "—";

  return (
    <div className="grid min-w-0 gap-2 min-[720px]:grid-cols-[120px_minmax(0,1fr)] min-[720px]:items-start min-[720px]:gap-4">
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
    </div>
  );
}

function ReadonlyFieldsGrid({
  items,
}: {
  items: ReadonlyFieldItem[];
}) {
  return (
    <div className="grid gap-5">
      {items.map((item) => (
        <ReadonlyField
          key={item.fieldKey}
          label={item.label}
          multiline={item.multiline}
          value={item.value}
        />
      ))}
    </div>
  );
}

function ReadonlyDocumentField({
  document,
  fieldKey,
  label,
}: {
  document: JsonRecord;
  fieldKey: string;
  label: string;
}) {
  const name = readString(document.name) || label;
  const mimeType = readString(document.mimeType);
  const previewUrl = readString(document.previewUrl);
  const url = readString(document.url);

  return (
    <div className="grid min-w-0 gap-2 min-[720px]:grid-cols-[120px_minmax(0,1fr)] min-[720px]:items-start min-[720px]:gap-4">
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
  ];
  const publicContactFieldKeys = [
    [emailContact, "contacts.email"],
    [telegramContact, "contacts.telegram"],
    [whatsappContact, "contacts.whatsapp"],
  ]
    .filter(([contact]) => readRecord(contact)?.isPublic === true)
    .map(([, fieldKey]) => fieldKey);

  if (publicContactFieldKeys.length > 0) {
    return contactItems.filter((item) => publicContactFieldKeys.includes(item.fieldKey));
  }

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

function readDraftArray(draft: JsonRecord | null, key: string) {
  return Array.isArray(draft?.[key])
    ? draft[key].map(readRecord).filter((item): item is JsonRecord => Boolean(item))
    : [];
}

function getFallbackEducationItemsByKind(
  educationItems: JsonRecord[],
  kind: "additional_education" | "education" | "training",
) {
  return educationItems.filter((item) => readString(item.kind) === kind);
}

function getMainEducationItems(draft: JsonRecord | null, educationItems: JsonRecord[]) {
  const draftItems = readDraftArray(draft, "mainEducation");

  return draftItems.length > 0
    ? draftItems
    : getFallbackEducationItemsByKind(educationItems, "education");
}

function getAdditionalEducationItems(draft: JsonRecord | null, educationItems: JsonRecord[]) {
  const draftItems = readDraftArray(draft, "additionalEducation");

  return draftItems.length > 0
    ? draftItems
    : getFallbackEducationItemsByKind(educationItems, "additional_education");
}

function getTrainingItems(draft: JsonRecord | null, educationItems: JsonRecord[]): JsonRecord[] {
  const draftItems = readDraftArray(draft, "trainings");
  const fallbackItems = getFallbackEducationItemsByKind(educationItems, "training");

  if (draftItems.length === 0) {
    return fallbackItems;
  }

  return draftItems.map((draftItem, index) => {
    const draftItemId = readString(draftItem.id);
    const fallbackItem = fallbackItems.find((item) => (
      draftItemId && readString(item.id) === draftItemId
    )) ?? fallbackItems[index] ?? {};
    const draftDocuments = Array.isArray(draftItem.documents) ? draftItem.documents : [];
    const fallbackDocuments = Array.isArray(fallbackItem?.documents)
      ? fallbackItem.documents
      : [];

    return {
      ...fallbackItem,
      ...draftItem,
      documents: draftDocuments.length > 0 ? draftDocuments : fallbackDocuments,
    };
  });
}

function getAdditionalEducationTypeLabel(value: unknown) {
  const type = readString(value);

  if (type === "professional_retraining") {
    return "Профессиональная переподготовка";
  }

  if (type === "advanced_training") {
    return "Повышение квалификации";
  }

  if (type === "certification_program") {
    return "Сертификационная программа";
  }

  if (type === "none") {
    return "Нет";
  }

  return type;
}

function getMainEducationFieldItems(item: JsonRecord, baseFieldKey: string): ReadonlyFieldItem[] {
  const startYear = readString(item.startYear);
  const completionYear = readString(item.completionYear);

  return [
    { fieldKey: `${baseFieldKey}.institution`, label: "ВУЗ", multiline: true, value: item.institution },
    { fieldKey: `${baseFieldKey}.program`, label: "Специальность", value: item.program },
    ...(startYear || completionYear
      ? [
          { fieldKey: `${baseFieldKey}.startYear`, label: "Год начала", value: startYear },
          { fieldKey: `${baseFieldKey}.completionYear`, label: "Год окончания", value: completionYear },
        ]
      : [{ fieldKey: `${baseFieldKey}.year`, label: "Годы обучения", value: item.year }]),
  ];
}

function getAdditionalEducationFieldItems({
  baseFieldKey,
  fallbackType,
  item,
}: {
  baseFieldKey: string;
  fallbackType: unknown;
  item: JsonRecord;
}): ReadonlyFieldItem[] {
  return [
    {
      fieldKey: `${baseFieldKey}.type`,
      label: "Тип",
      value: getAdditionalEducationTypeLabel(item.type || fallbackType),
    },
    { fieldKey: `${baseFieldKey}.program`, label: "Название программы", value: item.program },
    { fieldKey: `${baseFieldKey}.institution`, label: "Учебное заведение", value: item.institution },
    { fieldKey: `${baseFieldKey}.completionYear`, label: "Год окончания", value: item.completionYear ?? item.year },
    { fieldKey: `${baseFieldKey}.academicHours`, label: "Часы", value: item.academicHours },
  ];
}

function getTrainingFieldItems(item: JsonRecord, baseFieldKey: string): ReadonlyFieldItem[] {
  const status = readString(item.status);
  const isInProgress = status === "in_progress";
  const startYear = readString(item.startYear);
  const endYear = readString(item.endYear);

  return [
    { fieldKey: `${baseFieldKey}.institution`, label: "Учебное заведение", value: item.institution },
    { fieldKey: `${baseFieldKey}.approach`, label: "Подход", value: item.approach },
    ...(startYear || endYear
      ? [
          { fieldKey: `${baseFieldKey}.startYear`, label: "Год начала", value: startYear },
          { fieldKey: `${baseFieldKey}.endYear`, label: "Год окончания", value: isInProgress ? "По настоящий момент" : endYear },
        ]
      : [{ fieldKey: `${baseFieldKey}.year`, label: "Годы обучения", value: item.year }]),
    ...(!isInProgress && formatValue(item.academicHours)
      ? [{
          fieldKey: `${baseFieldKey}.academicHours`,
          label: "Часы курса",
          value: item.academicHours,
        }]
      : []),
  ];
}

function renderDocumentFields({
  baseFieldKey,
  documentLabel = "Документ",
  value,
}: {
  baseFieldKey: string;
  documentLabel?: string;
  value: unknown;
}) {
  const documents = Array.isArray(value)
    ? value.map(readRecord).filter((document): document is JsonRecord => Boolean(document))
    : [];

  if (documents.length === 0) {
    return (
      <ReadonlyField
        label={documentLabel}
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
              document={document}
              fieldKey={`${baseFieldKey}.documents.${index}`}
              label={documents.length === 1 ? documentLabel : `${documentLabel} ${index + 1}`}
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
  const rejectionComment = application.status === "rejected"
    ? readString(application.review.comment)
    : "";
  const avatarUrl = readString(payload.avatarCardUrl)
    || readString(payload.avatarUrl)
    || readString(payload.avatarSourceUrl);
  const audiences = readStringArray(getField(payload, draft, "audiences"));
  const educationItems = getEducationItems(payload, draft);
  const mainEducationItems = getMainEducationItems(draft, educationItems);
  const additionalEducationItems = getAdditionalEducationItems(draft, educationItems);
  const trainingItems = getTrainingItems(draft, educationItems);
  const additionalEducationType = getField(payload, draft, "additionalEducationType");
  const supervisionFrequency = getField(payload, draft, "supervisionFrequency");
  const workFormat = getField(payload, draft, "workFormat");
  const shouldShowCity = readString(workFormat) === "offline"
    || readString(workFormat) === "hybrid"
    || Boolean(formatValue(getField(payload, draft, "city")));

  return (
    <div className="space-y-6">
      <AdminSpecialistApplicationViewedMarker
        applicationId={application.id}
        isViewed={Boolean(application.viewedAt)}
      />

      <div className="flex flex-wrap items-center gap-4">
        <Link
          href="/admin/applications"
          className="inline-flex items-center gap-2 text-[16px] font-medium text-[var(--accent-primary)] no-underline"
        >
          ← К заявкам
        </Link>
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
            <span
              className={`mt-3 inline-flex h-8 items-center rounded-full px-3 text-[14px] font-medium ${statusCopy.className}`}
            >
              {statusCopy.label}
            </span>
            {rejectionComment ? (
              <div className="mt-4 rounded-[16px] bg-[var(--background-secondary)] p-4">
                <p className={fieldControlLabelClassName}>
                  Причина отклонения
                </p>
                <p className="mt-2 whitespace-pre-wrap type-body text-[var(--label-primary)]">
                  {rejectionComment}
                </p>
              </div>
            ) : null}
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
                <dt className="type-caption text-[var(--label-tertiary)]">
                  {application.status === "rejected" ? "Отклонена" : "Обновлена"}
                </dt>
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
        <FormSection title="Анкета">
          <ReadonlyFieldsGrid
            items={[
              { fieldKey: "lastName", label: "Фамилия", value: getField(payload, draft, "lastName") },
              { fieldKey: "firstName", label: "Имя", value: getField(payload, draft, "firstName") },
              { fieldKey: "patronymic", label: "Отчество", value: getField(payload, draft, "patronymic") },
              { fieldKey: "specialistGender", label: "Пол", value: formatGender(getField(payload, draft, "specialistGender")) },
              { fieldKey: "specialistBirthDate", label: "Дата рождения", value: formatDate(getField(payload, draft, "specialistBirthDate")) },
              { fieldKey: "email", label: "Email", value: getField(payload, draft, "email") },
            ]}
          />
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Высшее образование">
          {mainEducationItems.length > 0 ? (
            <div className="grid gap-6">
              {mainEducationItems.map((item, index) => {
                const itemKey = readString(item.id) || String(index);
                const baseFieldKey = `mainEducation.${itemKey}`;

                return (
                  <div
                    key={itemKey}
                    className={index > 0 ? "border-separator border-t pt-6" : ""}
                  >
                    {mainEducationItems.length > 1 ? (
                      <p className="mb-5 type-caption-medium text-[var(--label-secondary)]">
                        Образование {index + 1}
                      </p>
                    ) : null}
                    <ReadonlyFieldsGrid
                      items={getMainEducationFieldItems(item, baseFieldKey)}
                    />
                    {renderDocumentFields({
                      baseFieldKey,
                      documentLabel: "Фото диплома",
                      value: item.documents,
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            <ReadonlyField
              label="Высшее образование"
              value=""
            />
          )}
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Доп. образование">
          {readString(additionalEducationType) === "none" ? (
            <ReadonlyField
              label="Дополнительное образование"
              value="Нет"
            />
          ) : additionalEducationItems.length > 0 ? (
            <div className="grid gap-5">
              {additionalEducationItems.map((item, index) => {
                const itemKey = readString(item.id) || String(index);
                const baseFieldKey = `additionalEducation.${itemKey}`;

                return (
                  <fieldset
                    key={itemKey}
                    className="border-separator rounded-2xl border p-4"
                  >
                    <legend className="px-2 type-caption-medium text-[var(--label-secondary)]">
                      Дополнительное образование {index + 1}
                    </legend>
                    <ReadonlyFieldsGrid
                      items={getAdditionalEducationFieldItems({
                        baseFieldKey,
                        fallbackType: additionalEducationType,
                        item,
                      })}
                    />
                    {renderDocumentFields({
                      baseFieldKey,
                      documentLabel: "Документ",
                      value: item.documents,
                    })}
                  </fieldset>
                );
              })}
            </div>
          ) : (
            <ReadonlyField
              label="Дополнительное образование"
              value={getAdditionalEducationTypeLabel(additionalEducationType)}
            />
          )}
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Подход">
          {trainingItems.length > 0 ? (
            <div className="grid gap-6">
              {trainingItems.map((item, index) => {
                const itemKey = readString(item.id) || String(index);
                const baseFieldKey = `trainings.${itemKey}`;

                return (
                  <div
                    key={itemKey}
                    className={index > 0 ? "border-separator border-t pt-6" : ""}
                  >
                    {trainingItems.length > 1 ? (
                      <p className="mb-5 type-caption-medium text-[var(--label-secondary)]">
                        Подход {index + 1}
                      </p>
                    ) : null}
                    <ReadonlyFieldsGrid
                      items={getTrainingFieldItems(item, baseFieldKey)}
                    />
                    {readString(item.status) !== "in_progress" ? renderDocumentFields({
                      baseFieldKey,
                      documentLabel: "Фото документа",
                      value: item.documents,
                    }) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <ReadonlyField
              label="Подход"
              value=""
            />
          )}
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Практика">
          <ReadonlyFieldsGrid
            items={[
              { fieldKey: "consultSinceYear", label: "Год начала практики", value: getField(payload, draft, "consultSinceYear") },
              { fieldKey: "workFormat", label: "Формат работы", value: workFormat },
              ...(shouldShowCity
                ? [{ fieldKey: "city", label: "Город", value: getField(payload, draft, "city") }]
                : []),
              { fieldKey: "price", label: "Стоимость", value: formatSessionPrice(getField(payload, draft, "price")) },
              { fieldKey: "duration", label: "Длительность", value: formatSessionDuration(getField(payload, draft, "duration")) },
              { fieldKey: "audiences", label: "С кем работает", multiline: true, value: audiences },
            ]}
          />
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="Супервизия">
          <ReadonlyFieldsGrid
            items={[
              { fieldKey: "supervisionStatus", label: "Супервизия", value: getField(payload, draft, "supervisionStatus") },
              ...(formatValue(supervisionFrequency)
                ? [{
                    fieldKey: "supervisionFrequency",
                    label: "Частота супервизии",
                    value: supervisionFrequency,
                  }]
                : []),
              { fieldKey: "personalTherapyStatus", label: "Личная терапия", value: getField(payload, draft, "personalTherapyStatus") },
            ]}
          />
        </FormSection>

        <div className="border-separator border-t" />

        <FormSection title="О вас">
          {avatarUrl ? (
            <ReadonlyDocumentField
              document={{
                id: "photoUrl",
                mimeType: "image/*",
                name: "Фото",
                previewUrl: avatarUrl,
                url: avatarUrl,
              }}
              fieldKey="photoUrl"
              label="Фото"
            />
          ) : (
            <ReadonlyField
              label="Фото"
              value=""
            />
          )}
          <ReadonlyFieldsGrid
            items={getContacts(payload, draft)}
          />
        </FormSection>
      </form>

      <div className="mx-auto w-full max-w-[640px] border-separator border-t" />

      <AdminSpecialistApplicationActions
        applicationId={application.id}
        status={application.status}
      />
    </div>
  );
}
