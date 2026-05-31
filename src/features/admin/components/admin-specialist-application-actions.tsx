"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeActionCopy = activeAction ? ACTION_COPY[activeAction] : null;

  async function submitAction(action: ApplicationAction) {
    const actionCopy = ACTION_COPY[action];
    const response = await fetch(`/api/admin/applications/${applicationId}`, {
      method: actionCopy.method,
      headers: actionCopy.method === "PATCH"
        ? { "Content-Type": "application/json" }
        : undefined,
      body: actionCopy.method === "PATCH"
        ? JSON.stringify({ action })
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

  return (
    <>
      <div className="mx-auto flex w-full max-w-[640px] flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="quaternary"
          size="md"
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

      {activeActionCopy ? (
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
