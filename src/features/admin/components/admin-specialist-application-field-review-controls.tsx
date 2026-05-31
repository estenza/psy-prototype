"use client";

import { Modal, cn } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/ui/field-control";
import { IconButton } from "@/components/ui/icon-button";
import {
  ChatIcon,
  CheckIndicatorIcon,
  CrossSmallIcon,
} from "@/components/ui/icons";
import type {
  SpecialistApplicationFieldReview,
  SpecialistApplicationFieldReviewStatus,
} from "@/features/specialists/types";

type AdminSpecialistApplicationFieldReviewControlsProps = {
  applicationId: string;
  fieldKey: string;
  initialReview: SpecialistApplicationFieldReview | null;
};

type FieldReviewResponse = {
  error?: string;
  fieldReview?: SpecialistApplicationFieldReview;
};

const APPROVED_BUTTON_CLASS_NAME =
  "[--button-bg-pressed:var(--color-success-soft)] [--button-bg-hover:var(--color-success-soft)] [--button-bg:var(--color-success-soft)] [--button-fg:var(--success)]";
const REJECTED_BUTTON_CLASS_NAME =
  "[--button-bg-pressed:var(--color-danger-soft-hover)] [--button-bg-hover:var(--color-danger-soft-hover)] [--button-bg:var(--color-danger-soft)] [--button-fg:var(--danger)]";

async function submitFieldReview({
  applicationId,
  comment,
  fieldKey,
  status,
}: {
  applicationId: string;
  comment?: string | null;
  fieldKey: string;
  status: SpecialistApplicationFieldReviewStatus;
}) {
  const response = await fetch(`/api/admin/applications/${applicationId}/field-review`, {
    body: JSON.stringify({
      comment,
      fieldKey,
      status,
    }),
    headers: {
      "Content-Type": "application/json",
    },
    method: "PATCH",
  });
  const payload = (await response.json().catch(() => null)) as FieldReviewResponse | null;

  if (!response.ok || !payload?.fieldReview) {
    throw new Error(payload?.error || "Не удалось сохранить проверку поля.");
  }

  return payload.fieldReview;
}

export function AdminSpecialistApplicationFieldReviewControls({
  applicationId,
  fieldKey,
  initialReview,
}: AdminSpecialistApplicationFieldReviewControlsProps) {
  const router = useRouter();
  const [fieldReview, setFieldReview] =
    useState<SpecialistApplicationFieldReview | null>(initialReview);
  const [isCommentDialogOpen, setIsCommentDialogOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState(initialReview?.comment ?? "");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isApproved = fieldReview?.status === "approved";
  const isRejected = fieldReview?.status === "rejected";

  async function handleApprove() {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const nextReview = await submitFieldReview({
        applicationId,
        fieldKey,
        status: "approved",
      });

      setFieldReview(nextReview);
      setCommentDraft("");
      toast.success("Поле одобрено.");
      router.refresh();
    } catch (error) {
      const resolvedErrorMessage =
        error instanceof Error ? error.message : "Не удалось сохранить проверку поля.";

      setErrorMessage(resolvedErrorMessage);
      toast.danger(resolvedErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRejectSubmit() {
    const normalizedComment = commentDraft.trim();

    if (!normalizedComment) {
      setErrorMessage("Добавьте комментарий к отклонению.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const nextReview = await submitFieldReview({
        applicationId,
        comment: normalizedComment,
        fieldKey,
        status: "rejected",
      });

      setFieldReview(nextReview);
      setCommentDraft(nextReview.comment ?? normalizedComment);
      setIsCommentDialogOpen(false);
      toast.success("Комментарий сохранен.");
      router.refresh();
    } catch (error) {
      const resolvedErrorMessage =
        error instanceof Error ? error.message : "Не удалось сохранить комментарий.";

      setErrorMessage(resolvedErrorMessage);
      toast.danger(resolvedErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  function openCommentDialog() {
    setCommentDraft(fieldReview?.comment ?? "");
    setErrorMessage(null);
    setIsCommentDialogOpen(true);
  }

  return (
    <>
      <div className="grid grid-cols-3 justify-end gap-1 min-[720px]:w-[116px] min-[720px]:pt-1.5">
        <IconButton
          label="Одобрить поле"
          size="s"
          variant="tertiary"
          disabled={isSubmitting}
          className={cn(isApproved ? APPROVED_BUTTON_CLASS_NAME : "")}
          icon={<CheckIndicatorIcon />}
          onPress={() => {
            void handleApprove();
          }}
        />
        <IconButton
          label="Отклонить поле"
          size="s"
          variant="tertiary"
          disabled={isSubmitting}
          className={cn(isRejected ? REJECTED_BUTTON_CLASS_NAME : "")}
          icon={<CrossSmallIcon />}
          onPress={openCommentDialog}
        />
        {isRejected && fieldReview.comment ? (
          <IconButton
            label="Комментарий"
            size="s"
            variant="quaternary"
            disabled={isSubmitting}
            icon={<ChatIcon />}
            onPress={openCommentDialog}
          />
        ) : (
          <span aria-hidden="true" className="size-9" />
        )}
      </div>

      {isCommentDialogOpen ? (
        <Modal.Backdrop
          isOpen
          variant="opaque"
          isDismissable={!isSubmitting}
          onClick={(event) => {
            const target = event.target instanceof HTMLElement ? event.target : null;

            if (target?.closest('[data-slot="modal-dialog"]')) return;
            if (!isSubmitting) setIsCommentDialogOpen(false);
          }}
          className="fixed inset-0 z-[320]"
        >
          <Modal.Container scroll="outside" className="!p-4">
            <Modal.Dialog
              aria-label="Комментарий к отклонению поля"
              className="modal-surface w-full max-w-[460px] p-5"
            >
              <Modal.Body className="p-0">
                <h3 className="type-h3 font-bold text-[var(--label-primary)]">
                  Комментарий
                </h3>
                <p className="mt-2 type-caption text-[var(--label-secondary)]">
                  Укажите, что нужно исправить в этом поле.
                </p>
                <div className="mt-4">
                  <TextareaField
                    autoResize={false}
                    disabled={isSubmitting}
                    error={errorMessage ?? undefined}
                    label="Причина отклонения"
                    minHeightClassName="min-h-[128px]"
                    rows={5}
                    value={commentDraft}
                    placeholder="Например: Не смогли найти информацию о данном образовательном учреждении."
                    onChange={(value) => {
                      setCommentDraft(value);
                      if (errorMessage) {
                        setErrorMessage(null);
                      }
                    }}
                  />
                </div>
                <div className="mt-6 flex w-full gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="!w-full !justify-center !text-[var(--label-primary)]"
                    disabled={isSubmitting}
                    onPress={() => {
                      setIsCommentDialogOpen(false);
                      setErrorMessage(null);
                    }}
                  >
                    Отменить
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    className="!w-full !justify-center"
                    disabled={isSubmitting}
                    isLoading={isSubmitting}
                    onPress={() => {
                      void handleRejectSubmit();
                    }}
                  >
                    Сохранить
                  </Button>
                </div>
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      ) : null}
    </>
  );
}
