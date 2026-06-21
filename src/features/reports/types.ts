export type ContentReportObjectType =
  | "comment"
  | "expert_post"
  | "post"
  | "specialist_article"
  | "specialist_profile";

export type ContentReportReason =
  | "abuse_threats"
  | "dangerous_advice"
  | "misleading"
  | "other"
  | "privacy"
  | "self_harm_violence"
  | "spam_fraud"
  | "unsafe_communication";

export type ContentReportStatus =
  | "accepted"
  | "closed"
  | "in_review"
  | "new"
  | "rejected";

export type ContentReportPriority = "high" | "normal";

export type AdminReportsFilters = {
  objectType: ContentReportObjectType | "all";
  priority: ContentReportPriority | "all";
  reason: ContentReportReason | "all";
  search: string;
  status: ContentReportStatus | "all";
};

export type AdminReportsUncheckedCounts = {
  comment: number;
  post: number;
  total: number;
};

export type AdminReportAction =
  | "accept-report"
  | "ban-author"
  | "close-report"
  | "delete-content"
  | "hide-content"
  | "reject-report"
  | "restore-content"
  | "start-review";

export type AdminReportItem = {
  id: string;
  createdAt: string;
  updatedAt: string;
  objectType: ContentReportObjectType;
  objectId: string;
  postId: string | null;
  commentId: string | null;
  reason: ContentReportReason;
  details: string | null;
  status: ContentReportStatus;
  priority: ContentReportPriority;
  contentStatus: string | null;
  contentFragment: string;
  targetSnapshotTitle: string | null;
  targetSnapshotText: string | null;
  targetSnapshotMetadata: Record<string, unknown> | null;
  adminNote: string | null;
  sameTargetReportsCount: number;
  reporterReportsCount: number;
  reporter: {
    id: string;
    name: string;
    handle: string;
  };
  contentAuthor: {
    id: string;
    name: string;
    handle: string;
  };
};

export type CreateContentReportPayload = {
  targetId?: string | null;
  targetType?: ContentReportObjectType | null;
  reason?: ContentReportReason | null;
  details?: string | null;
};

export type ContentReportResponse = {
  duplicate?: boolean;
  ok: true;
};

export type AdminReportsResponse = {
  filters: AdminReportsFilters;
  reports: AdminReportItem[];
};
