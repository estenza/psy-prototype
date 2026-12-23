export function normalizeApplicantDocumentReviewFields() {
  return {
    status: "pending_review" as const,
  };
}
