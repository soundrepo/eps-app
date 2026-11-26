import type { IntegrityReport } from "@/domain/content/integrity";
import type { DataOrigin } from "./content";

/** View models for the Content Studio overview. */

export const PAGE_QUALITIES = ["ok", "blank", "low_text", "no_text", "garbled", "error"] as const;
export type PageQuality = (typeof PAGE_QUALITIES)[number];

export const CONTENT_STATUSES = ["draft", "in_review", "published", "rejected"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type ContentType = "vocabulary" | "grammar" | "dialogue" | "question" | "culture";

export interface SourceDocumentView {
  id: string;
  title: string;
  edition: string;
  pageCount: number;
  importedAt: number;
  permission: "permitted" | "personal_use" | "unknown" | "restricted";
  extractionStatus: "pending" | "running" | "completed" | "partial" | "failed";
  quality: Record<PageQuality, number>;
  mappedChapters: number;
}

export interface ReviewItemView {
  id: string;
  type: ContentType;
  titleKo: string;
  titleNe: string | null;
  status: ContentStatus;
  sourcePage: number | null;
  issues: number;
}

export interface StudioView {
  origin: DataOrigin;
  documents: readonly SourceDocumentView[];
  reviewQueue: readonly ReviewItemView[];
  /** Audit of published content (live only; the demo preview has none). */
  integrity: IntegrityReport | null;
}

export function countByStatus(items: readonly ReviewItemView[]): Record<ContentStatus, number> {
  const counts: Record<ContentStatus, number> = { draft: 0, in_review: 0, published: 0, rejected: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
}
