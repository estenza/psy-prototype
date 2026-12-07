"use client";

import { Modal, Radio, RadioGroup } from "@heroui/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextareaField } from "@/components/ui/field-control";
import { REPORT_REASONS } from "@/features/reports/lib/report-copy";
import type {
  ContentReportReason,
  CreateContentReportPayload,
} from "@/features/reports/types";

type ContentReportDialogProps = {
  ariaLabel: string;
  errorMessage?: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: Required<Pick<CreateContentReportPayload, "reason">> & {
    details: string | null;
  }) => Promise<void> | void;
};

const DEFAULT_REPORT_REASON: ContentReportReason = "abuse_threats";

export function ContentReportDialog({
  ariaLabel,
  errorMessage,
  isSubmitting,
  onClose,
  onSubmit,
}: ContentReportDialogProps) {
  const [reason, setReason] = useState<ContentReportReason>(DEFAULT_REPORT_REASON);
  const [details, setDetails] = useState("");
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const shouldShowDetails = reason === "other";

  function handleClose() {
    if (!isSubmitting) {
      onClose();
    }
  }

  async function handleSubmit() {
    const normalizedDetails = shouldShowDetails ? details.trim() : "";

    if (shouldShowDetails && !normalizedDetails) {
      setDetailsError("Коротко опишите, что не так.");
      return;
    }

    setDetailsError(null);
    await onSubmit({
      details: normalizedDetails || null,
      reason,
    });
  }

  return (
    <Modal.Backdrop
      isOpen
      variant="opaque"
      isDismissable={!isSubmitting}
      onClick={(event) => {
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (target?.closest('[data-slot="modal-dialog"]')) return;
        handleClose();
      }}
      className="fixed inset-0 z-[320]"
    >
      <Modal.Container scroll="outside" className="!p-4">
        <Modal.Dialog
          aria-label={ariaLabel}
          className="modal-surface w-full max-w-[520px] p-5"
        >
          <Modal.Body className="flex flex-col gap-5 p-0">
            <div>
              <h3 className="type-h3 font-bold text-[var(--label-primary)]">
                На что жалуетесь?
              </h3>
            </div>

            <RadioGroup
              aria-label="Причина жалобы"
              value={reason}
              onChange={(value) => {
                const nextReason = value as ContentReportReason;
                setReason(nextReason);

                if (nextReason !== "other") {
                  setDetailsError(null);
                }
              }}
              isDisabled={isSubmitting}
              orientation="horizontal"
              className="report-reason-radio-listbox"
            >
              {REPORT_REASONS.map((reportReason) => (
                <Radio
                  key={reportReason.value}
                  value={reportReason.value}
                  className="report-reason-radio-item interactive-list-item"
                >
                  <Radio.Control className="report-reason-radio-control">
                    <Radio.Indicator />
                  </Radio.Control>
                  <Radio.Content className="type-body text-[var(--label-primary)]">
                    {reportReason.label}
                  </Radio.Content>
                </Radio>
              ))}
            </RadioGroup>

            {shouldShowDetails ? (
              <TextareaField
                disabled={isSubmitting}
                error={detailsError ?? undefined}
                label="Комментарий"
                maxLength={1000}
                minHeightClassName="min-h-[96px]"
                onChange={(value) => {
                  setDetails(value);
                  if (detailsError) {
                    setDetailsError(null);
                  }
                }}
                placeholder="Можете коротко описать, что не так"
                value={details}
              />
            ) : null}

            {errorMessage ? (
              <p className="text-sm text-[var(--danger)]">
                {errorMessage}
              </p>
            ) : null}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="tertiary"
                disabled={isSubmitting}
                onClick={handleClose}
              >
                Отмена
              </Button>
              <Button
                type="button"
                variant="primary"
                className="min-w-[132px] !justify-center"
                disabled={isSubmitting}
                isLoading={isSubmitting}
                onClick={() => {
                  void handleSubmit();
                }}
              >
                Отправить
              </Button>
            </div>
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
