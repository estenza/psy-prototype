"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DeleteOutlineIcon,
  EditOutlineIcon,
  FlagIcon,
  IgnoreAuthorIcon,
} from "@/components/ui/icons";
import { MoreMenuButton } from "@/components/ui/more-menu-button";
import { ResponsiveActionMenu } from "@/components/ui/responsive-action-menu";
import { useAuthClient } from "@/features/auth/components/auth-required-provider";
import { ContentReportDialog } from "@/features/reports/components/content-report-dialog";
import type { CreateContentReportPayload } from "@/features/reports/types";

type CommentMoreMenuProps = {
  canReport: boolean;
  canEdit: boolean;
  canDelete: boolean;
  isViewerAuthenticated: boolean;
  viewerOwnsComment: boolean;
  actionRow?: boolean;
  onDelete: () => Promise<void> | void;
  onEdit: () => void;
  onBlock: () => void;
  onReport: (payload: Pick<CreateContentReportPayload, "details" | "reason">) => Promise<void> | void;
};

type CommentMenuItem = {
  disabled: boolean;
  icon: ReactNode;
  id: string;
  label: string;
  onSelect: () => void;
};

export function CommentMoreMenu({
  canReport,
  canEdit,
  canDelete,
  isViewerAuthenticated,
  viewerOwnsComment,
  onDelete,
  onEdit,
  onBlock,
  onReport,
}: CommentMoreMenuProps) {
  const { openAuthModal } = useAuthClient();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleteSubmitting, setIsDeleteSubmitting] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState<string | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [isReportSubmitting, setIsReportSubmitting] = useState(false);
  const [reportErrorMessage, setReportErrorMessage] = useState<string | null>(null);

  const items: CommentMenuItem[] =
    isViewerAuthenticated && viewerOwnsComment
      ? [
          {
            id: "edit",
            label: "Редактировать",
            icon: <EditOutlineIcon />,
            disabled: !canEdit,
            onSelect: onEdit,
          },
          {
            id: "delete",
            label: "Удалить",
            icon: <DeleteOutlineIcon />,
            disabled: !canDelete,
            onSelect: () => {
              setDeleteErrorMessage(null);
              setIsDeleteDialogOpen(true);
            },
          },
        ]
      : [
          {
            id: "report",
            label: "Пожаловаться",
            icon: <FlagIcon />,
            disabled: isViewerAuthenticated ? !canReport : false,
            onSelect: () => {
              if (!isViewerAuthenticated) {
                openAuthModal({
                  methodTitle: "Войдите, чтобы отправить жалобу",
                });
                return;
              }

              setReportErrorMessage(null);
              setIsReportDialogOpen(true);
            },
          },
          {
            id: "block",
            label: "Заблокировать",
            icon: <IgnoreAuthorIcon />,
            disabled: false,
            onSelect: onBlock,
          },
        ];

  return (
    <>
      <ResponsiveActionMenu
        ariaLabel="Меню комментария"
        isOpen={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        items={items.map((item) => ({
          id: item.id,
          icon: item.icon,
          isDisabled: item.disabled,
          label: item.label,
          onSelect: item.onSelect,
        }))}
        popoverClassName="min-w-[188px]"
        renderTrigger={({ isOpen, isMobile, open }) => (
          <MoreMenuButton
            ariaLabel="Открыть меню действий"
            aria-expanded={isOpen}
            isTooltipDisabled={isOpen}
            onPress={isMobile ? open : undefined}
          />
        )}
      />

      {isDeleteDialogOpen ? (
        <ConfirmDialog
          title="Удалить комментарий?"
          description="Восстановить уже не получится"
          actionLabel="Удалить"
          errorMessage={deleteErrorMessage}
          isLoading={isDeleteSubmitting}
          onClose={() => {
            if (!isDeleteSubmitting) {
              setIsDeleteDialogOpen(false);
              setDeleteErrorMessage(null);
            }
          }}
          onConfirm={() => {
            setIsDeleteSubmitting(true);
            setDeleteErrorMessage(null);

            Promise.resolve(onDelete())
              .then(() => {
                setIsDeleteDialogOpen(false);
              })
              .catch((error: unknown) => {
                setDeleteErrorMessage(
                  error instanceof Error
                    ? error.message
                    : "Не удалось удалить комментарий.",
                );
              })
              .finally(() => {
                setIsDeleteSubmitting(false);
              });
          }}
        />
      ) : null}

      {isReportDialogOpen ? (
        <ContentReportDialog
          ariaLabel="Пожаловаться на комментарий"
          errorMessage={reportErrorMessage}
          isSubmitting={isReportSubmitting}
          onClose={() => {
            setIsReportDialogOpen(false);
            setReportErrorMessage(null);
          }}
          onSubmit={(payload) => {
            setIsReportSubmitting(true);
            setReportErrorMessage(null);

            Promise.resolve(onReport(payload))
              .then(() => {
                setIsReportDialogOpen(false);
              })
              .catch((error: unknown) => {
                setReportErrorMessage(
                  error instanceof Error
                    ? error.message
                    : "Не удалось отправить жалобу.",
                );
              })
              .finally(() => {
                setIsReportSubmitting(false);
              });
          }}
        />
      ) : null}
    </>
  );
}
