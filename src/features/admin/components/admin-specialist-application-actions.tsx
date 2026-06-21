"use client";

import { Modal } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextareaField } from "@/components/ui/field-control";
import type { SpecialistApplicationStatus } from "@/features/auth/types";

type ApplicationAction = "approve" | "delete" | "reject";

type AdminSpecialistApplicationActionsProps = {
  applicationId: string;
  status: SpecialistApplicationStatus;
};

const ACTION_COPY: Record<
  ApplicationAction,
  {
    actionLabel: string;
    description: string;
    method: "DELETE" | "PATCH";
    successMessage: string;
    title: string;
  }
> = {
  approve: {
    actionLabel: "Одобрить",
    description: "Специалист пройдет верификацию и получит статус подтвержденного специалиста.",
    method: "PATCH",
    successMessage: "Заявка одобрена.",
    title: "Одобрить заявку?",
  },
  delete: {
    actionLabel: "Удалить",
    description: "Заявка исчезнет из списка насовсем. Это действие нельзя отменить.",
    method: "DELETE",
    successMessage: "Заявка удалена.",
    title: "Удалить заявку?",
  },
  reject: {
    actionLabel: "Отклонить",
    description: "Заявка останется в списке и будет помечена как отклоненная.",
    method: "PATCH",
    successMessage: "Заявка отклонена.",
    title: "Отклонить заявку?",
  },
};

export function AdminSpecialistApplicationActions({
  applicationId,
  status,
}: AdminSpecialistApplicationActionsProps) {
  const router = useRouter();
  const [activeAction, setActiveAction] = useState<ApplicationAction | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [rejectionComment, setRejectionComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeActionCopy = activeAction ? ACTION_COPY[activeAction] : null;

  async function submitAction(action: ApplicationAction, comment?: string) {
    const actionCopy = ACTION_COPY[action];
    const response = await fetch(`/api/admin/applications/${applicationId}`, {
      method: actionCopy.method,
      headers: actionCopy.method === "PATCH"
        ? { "Content-Type": "application/json" }
        : undefined,
      body: actionCopy.method === "PATCH"
        ? JSON.stringify({ action, comment })
        : undefined,
    });
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;

    if (!response.ok) {
      throw new Error(payload?.error || "Не удалось выполнить действие с заявкой.");
    }
  }

  async function handleConfirm() {
    if (!activeAction) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await submitAction(activeAction);
      toast.success(ACTION_COPY[activeAction].successMessage);
      setActiveAction(null);

      if (activeAction === "delete") {
        router.push("/admin/applications");
        router.refresh();
        return;
      }

      router.refresh();
    } catch (error) {
      const resolvedErrorMessage =
        error instanceof Error ? error.message : "Не удалось выполнить действие с заявкой.";

      setErrorMessage(resolvedErrorMessage);
      toast.danger(resolvedErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRejectConfirm() {
    const normalizedComment = rejectionComment.trim();

    if (!normalizedComment) {
      setErrorMessage("Укажите причину отклонения.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await submitAction("reject", normalizedComment);
      toast.success(ACTION_COPY.reject.successMessage);
      setActiveAction(null);
      setRejectionComment("");
      router.push("/admin/applications");
      router.refresh();
    } catch (error) {
      const resolvedErrorMessage =
        error instanceof Error ? error.message : "Не удалось отклонить заявку.";

      setErrorMessage(resolvedErrorMessage);
      toast.danger(resolvedErrorMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <div className="mx-auto flex w-full max-w-[640px] flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="quaternary"
          size="md"
          className="-ml-5"
          disabled={isSubmitting}
          onPress={() => {
            setErrorMessage(null);
            setActiveAction("delete");
          }}
        >
          Удалить
        </Button>
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            size="md"
            className="[--button-bg-pressed:var(--color-danger-soft-hover)] [--button-bg-hover:var(--color-danger-soft-hover)] [--button-bg:var(--color-danger-soft)] [--button-fg:var(--danger)]"
            disabled={isSubmitting || status === "rejected"}
            onPress={() => {
              setErrorMessage(null);
              setRejectionComment("");
              setActiveAction("reject");
            }}
          >
            Отклонить
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="md"
            className="!text-[var(--accent-primary)]"
            disabled={isSubmitting || status === "published"}
            onPress={() => {
              setErrorMessage(null);
              setActiveAction("approve");
            }}
          >
            Одобрить
          </Button>
        </div>
      </div>

      {activeAction === "reject" ? (
        <Modal.Backdrop
          isOpen
          variant="opaque"
          isDismissable={!isSubmitting}
          onClick={(event) => {
            const target = event.target instanceof HTMLElement ? event.target : null;
            if (target?.closest('[data-slot="modal-dialog"]')) return;
            if (!isSubmitting) {
              setActiveAction(null);
              setErrorMessage(null);
              setRejectionComment("");
            }
          }}
          className="fixed inset-0 z-[320]"
        >
          <Modal.Container scroll="outside" className="!p-4">
            <Modal.Dialog
              aria-label="Отклонить заявку"
              className="modal-surface w-full max-w-[460px] p-5"
            >
              <Modal.Body className="p-0">
                <h3 className="type-h3 font-bold text-[var(--label-primary)]">
                  Отклонить заявку
                </h3>
                <div className="mt-4">
                  <TextareaField
                    autoResize={false}
                    disabled={isSubmitting}
                    error={errorMessage ?? undefined}
                    minHeightClassName="min-h-[128px]"
                    rows={5}
                    value={rejectionComment}
                    placeholder="Укажите причину"
                    onChange={(value) => {
                      setRejectionComment(value);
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
                      setActiveAction(null);
                      setErrorMessage(null);
                      setRejectionComment("");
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
                      void handleRejectConfirm();
                    }}
                  >
                    Отклонить
                  </Button>
                </div>
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      ) : null}

      {activeActionCopy && activeAction !== "reject" ? (
        <ConfirmDialog
          actionLabel={activeActionCopy.actionLabel}
          description={activeActionCopy.description}
          errorMessage={errorMessage}
          isLoading={isSubmitting}
          title={activeActionCopy.title}
          onClose={() => {
            if (!isSubmitting) {
              setActiveAction(null);
              setErrorMessage(null);
            }
          }}
          onConfirm={() => {
            void handleConfirm();
          }}
        />
      ) : null}
    </>
  );
}
