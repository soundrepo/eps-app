import type { ContentEditType } from "@/domain/schemas/content";

/**
 * Content integrity audit: problems in PUBLISHED content that the workflow checks should have
 * stopped, but that can arrive another way (an old backup, a package edited by hand, a source
 * document re-imported with fewer pages). Each finding links to the item's editor.
 */
export const INTEGRITY_KINDS = [
  /** Book-based (source_extracted / source_authored) but no page reference at all. */
  "untraceable",
  /** A page reference outside the source document's pages. */
  "page_out_of_range",
  /** A question without exactly four options at positions 1–4, or whose answer isn't one of them. */
  "options_invalid",
  /** A listening question with no audio attached. */
  "listening_no_audio",
] as const;
export type IntegrityKind = (typeof INTEGRITY_KINDS)[number];

export interface IntegrityFinding {
  kind: IntegrityKind;
  type: ContentEditType;
  id: string;
  titleKo: string;
}

export interface IntegrityReport {
  /** Published items checked, by type. */
  checked: number;
  counts: Record<IntegrityKind, number>;
  /** The first findings (the counts are complete). */
  findings: readonly IntegrityFinding[];
}

export const INTEGRITY_LIST_LIMIT = 50;

export function emptyIntegrityCounts(): Record<IntegrityKind, number> {
  return Object.fromEntries(INTEGRITY_KINDS.map((k) => [k, 0])) as Record<IntegrityKind, number>;
}

export function integrityIssueTotal(report: IntegrityReport): number {
  return Object.values(report.counts).reduce((a, b) => a + b, 0);
}
