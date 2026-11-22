import type { PageKind } from "@/domain/model/enums";

/**
 * Book profiles: STRUCTURAL facts about a known textbook edition (page ranges, the per-chapter
 * page template, generic section labels, identifiers) used to propose a chapter/lesson/page-kind
 * mapping after import. No textbook wording lives here: chapter and unit titles are read from the
 * imported PDF's own text when a proposal is built. Proposals are applied only after review.
 */

export interface PageRangeKind {
  from: number;
  to: number;
  kind: PageKind;
}

export interface BookProfile {
  key: string;
  labelNe: string;
  /** How a document is recognised: page count + an identifier found in the first pages' text. */
  match: { pageCount: number; identifier: string; identifierPages: readonly [number, number] };
  /** Preliminary (Hangul & greetings) units: first page of each unit, and the range they cover. */
  preliminary: { range: readonly [number, number]; unitStarts: readonly number[] };
  /** Regular chapters: `count` chapters of `pagesPerChapter` pages from `firstPage`. */
  chapters: { count: number; firstPage: number; pagesPerChapter: number; template: readonly PageKind[] };
  /** Fixed ranges outside the chapters (front matter, appendices). */
  fixedRanges: readonly PageRangeKind[];
  /** Generic section labels printed on pages, used to cross-check the template. */
  headingLabels: Partial<Record<PageKind, string>>;
  /** Page kinds whose printed numbers are audio-track markers. */
  trackPageKinds: readonly PageKind[];
}

export const BOOK_PROFILES: readonly BookProfile[] = [
  {
    key: "eps-topik-new-1-2024",
    labelNe: "EPS-TOPIK NEW मानक पाठ्यपुस्तक भाग १ (HRD Korea, २०२४)",
    match: { pageCount: 388, identifier: "979-11-5799-622-3", identifierPages: [1, 4] },
    preliminary: { range: [16, 49], unitStarts: [16, 29, 39, 48] },
    chapters: {
      count: 30,
      firstPage: 50,
      pagesPerChapter: 10,
      template: [
        "chapter_opener",
        "vocabulary",
        "grammar",
        "conversation",
        "vocabulary",
        "grammar",
        "conversation",
        "culture",
        "reading_practice",
        "listening_practice",
      ],
    },
    fixedRanges: [
      { from: 1, to: 15, kind: "front_matter" },
      { from: 351, to: 351, kind: "front_matter" },
      { from: 352, to: 366, kind: "answers" },
      { from: 367, to: 370, kind: "scripts" },
      { from: 371, to: 384, kind: "vocab_index" },
      { from: 386, to: 387, kind: "exam_info" },
    ],
    headingLabels: {
      chapter_opener: "CHAPTER",
      vocabulary: "VOCABULARY",
      grammar: "GRAMMAR",
      conversation: "CONVERSATION",
      culture: "CULTURE",
      reading_practice: "READING",
      listening_practice: "LISTENING",
    },
    trackPageKinds: ["hangul", "conversation", "listening_practice"],
  },
];

export function getBookProfile(key: string): BookProfile | undefined {
  return BOOK_PROFILES.find((p) => p.key === key);
}
