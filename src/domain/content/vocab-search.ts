import { getChoseong } from "es-hangul";
import type { PartOfSpeech, VocabItemView } from "@/domain/views/content";

/** Hangul compatibility consonants ㄱ–ㅎ (what learners type for initial-consonant search). */
const CHOSEONG_ONLY = /^[ㄱ-ㅎ]+$/;

export interface VocabFilter {
  query: string;
  topicId: string | "all";
  partOfSpeech: PartOfSpeech | "all";
}

/** Normalise for comparison: NFC (composed Hangul), trimmed, lower-case, no inner spaces. */
export function normalizeQuery(input: string): string {
  return input.normalize("NFC").trim().toLowerCase().replace(/\s+/g, "");
}

/**
 * Whether a vocabulary item matches a search query. Matches:
 *  - Hangul substring (학생 ← "학"),
 *  - Nepali meaning substring (विद्यार्थी ← "विद्या"),
 *  - initial consonants when the query is only consonants (학생 ← "ㅎㅅ").
 */
export function matchesQuery(item: VocabItemView, rawQuery: string): boolean {
  const q = normalizeQuery(rawQuery);
  if (!q) return true;
  const hangul = normalizeQuery(item.hangul);
  if (hangul.includes(q)) return true;
  if (normalizeQuery(item.meaningNe).includes(q)) return true;
  if (CHOSEONG_ONLY.test(q) && getChoseong(hangul).includes(q)) return true;
  return false;
}

export function filterVocabulary(items: readonly VocabItemView[], filter: VocabFilter): VocabItemView[] {
  return items.filter(
    (item) =>
      (filter.topicId === "all" || item.topicId === filter.topicId) &&
      (filter.partOfSpeech === "all" || item.partOfSpeech === filter.partOfSpeech) &&
      matchesQuery(item, filter.query),
  );
}
