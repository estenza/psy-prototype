"use client";

import { Chip, EmptyState, Table } from "@heroui/react";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/button-styles";
import { EyeIcon } from "@/components/ui/icons";
import type { SpecialistApplicationListItem } from "@/features/specialists/types";

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeZone: "Europe/Moscow",
  timeStyle: "short",
});

const APPLICATION_STATUS_COPY: Record<
  SpecialistApplicationListItem["status"],
  {
    color: "accent" | "danger" | "default" | "success" | "warning";
    label: string;
  }
> = {
  changes_requested: {
    color: "warning",
    label: "Нужны правки",
  },
  draft: {
    color: "default",
    label: "Черновик",
  },
  pending_changes: {
    color: "accent",
    label: "Правки на проверке",
  },
  pending_review: {
    color: "accent",
    label: "На проверке",
  },
  published: {
    color: "success",
    label: "Подтверждена",
  },
  rejected: {
    color: "danger",
    label: "Отклонена",
  },
};

const statusChipLabelStyle = {
  fontSize: 12,
  lineHeight: "16px",
};

function EmptyApplicationsStateIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-8 w-8 text-[var(--label-tertiary)]"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7 4.75H17C18.24 4.75 19.25 5.76 19.25 7V17C19.25 18.24 18.24 19.25 17 19.25H7C5.76 19.25 4.75 18.24 4.75 17V7C4.75 5.76 5.76 4.75 7 4.75Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M8.5 9H15.5M8.5 12H15.5M8.5 15H12.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function AdminSpecialistApplicationsTable({
  applications,
}: {
  applications: SpecialistApplicationListItem[];
}) {
  return (
    <Table className="admin-accounts-table">
      <Table.ScrollContainer>
        <Table.Content
          className="admin-accounts-table__content"
          aria-label="Заявки специалистов"
        >
          <Table.Header>
            <Table.Column id="applicant" isRowHeader>
              Специалист
            </Table.Column>
            <Table.Column id="submittedAt">Отправлена</Table.Column>
            <Table.Column id="email">Email</Table.Column>
            <Table.Column id="specialty">Направление</Table.Column>
            <Table.Column id="status">Статус</Table.Column>
            <Table.Column id="actions">Действия</Table.Column>
          </Table.Header>

          <Table.Body
            renderEmptyState={() => (
              <EmptyState className="py-16">
                <div className="flex flex-col items-center justify-center gap-4 text-center text-[var(--label-secondary)]">
                  <EmptyApplicationsStateIcon />
                  <div className="type-body">Пока нет заявок от специалистов</div>
                </div>
              </EmptyState>
            )}
          >
            {applications.map((application) => {
              const statusCopy = APPLICATION_STATUS_COPY[application.status];

              return (
                <Table.Row key={application.id} id={application.id}>
                  <Table.Cell>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--label-primary)]">
                        {application.applicantName}
                      </div>
                      <div className="truncate type-caption text-[var(--label-tertiary)]">
                        {application.displayId}
                      </div>
                    </div>
                  </Table.Cell>
                  <Table.Cell>{dateFormatter.format(new Date(application.submittedAt))}</Table.Cell>
                  <Table.Cell>{application.email}</Table.Cell>
                  <Table.Cell>{application.primarySpecialty ?? "—"}</Table.Cell>
                  <Table.Cell>
                    <Chip color={statusCopy.color} variant="soft" className="admin-status-chip">
                      <Chip.Label style={statusChipLabelStyle}>
                        {statusCopy.label}
                      </Chip.Label>
                    </Chip>
                  </Table.Cell>
                  <Table.Cell>
                    <Link
                      href={`/admin/applications/${application.id}`}
                      prefetch={false}
                      className={buttonClassName({
                        className: "inline-flex w-fit items-center gap-2 no-underline",
                        size: "sm",
                        variant: "secondary",
                      })}
                    >
                      <EyeIcon />
                      Открыть
                    </Link>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  );
}
