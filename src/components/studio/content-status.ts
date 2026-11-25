import type { ContentStatus } from "@/domain/model/enums";

/** Badge tone per content status (shared by the content list and editor). */
export const CONTENT_STATUS_TONE: Record<ContentStatus, "neutral" | "warning" | "success" | "danger"> = {
  draft: "neutral",
  in_review: "warning",
  published: "success",
  rejected: "danger",
  archived: "neutral",
};
