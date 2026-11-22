import type { PageQuality } from "@/domain/model/enums";
import type { PageStats } from "./text";

/**
 * Page quality classifier. Flags pages that need a person — it never repairs or invents text.
 *
 *   blank     no text and no images, or only a filler word such as "MEMO"
 *   no_text   (almost) no text but images present → probably scanned; needs OCR or manual text
 *   garbled   replacement / private-use characters, decomposed jamo or Latin-1 mojibake
 *   low_text  some text, but very little (cover pages, picture pages) — informational
 *   ok        none of the above
 *
 * Thresholds were calibrated against the supplied 388-page textbook (0 garbled pages, three
 * blank/MEMO pages) and synthetic fixtures for each failure mode.
 */

export const QUALITY_THRESHOLDS = {
  /** Letters below which an image page counts as image-only. */
  imageOnlyLetters: 10,
  /** Letters at or below which a "MEMO" page counts as filler. */
  fillerLetters: 20,
  /** Letters below which a text page is flagged as low-text. */
  lowTextLetters: 40,
  /** U+FFFD + private-use characters that mark broken font encodings. */
  brokenChars: 5,
  /** Standalone jamo needed before checking the jamo/syllable ratio. */
  jamoMin: 40,
  /** Jamo-to-syllable ratio above which Hangul looks decomposed. */
  jamoRatio: 3,
  /** Latin-1 mojibake sequences (e.g. "Ã©", "ì•") that mark mis-decoded UTF-8. */
  mojibakeMin: 3,
} as const;

export type QualityReason =
  | "empty"
  | "filler_memo"
  | "image_only"
  | "replacement_chars"
  | "private_use_chars"
  | "decomposed_jamo"
  | "mojibake"
  | "little_text";

export interface QualityInput {
  text: string;
  stats: PageStats;
  imageOps: number;
}

export interface QualityResult {
  quality: Exclude<PageQuality, "pending" | "error">;
  reasons: QualityReason[];
}

const MOJIBAKE = /[ÃÂ][\u0080-¿]|[ìíëê][\u0080-¿†-›]/g;

export function classifyPage({ text, stats, imageOps }: QualityInput): QualityResult {
  const t = QUALITY_THRESHOLDS;
  const letters = stats.letterCount;

  if (letters === 0 && imageOps === 0) return { quality: "blank", reasons: ["empty"] };
  if (letters <= t.fillerLetters && /\bmemo\b/i.test(text)) return { quality: "blank", reasons: ["filler_memo"] };
  if (letters < t.imageOnlyLetters && imageOps > 0) return { quality: "no_text", reasons: ["image_only"] };

  const garbled: QualityReason[] = [];
  if (stats.replacementCount >= t.brokenChars) garbled.push("replacement_chars");
  if (stats.puaCount >= t.brokenChars) garbled.push("private_use_chars");
  if (stats.replacementCount + stats.puaCount >= t.brokenChars && garbled.length === 0) garbled.push("replacement_chars");
  if (stats.jamoCount >= t.jamoMin && stats.jamoCount > t.jamoRatio * stats.hangulCount) garbled.push("decomposed_jamo");
  if ((text.match(MOJIBAKE)?.length ?? 0) >= t.mojibakeMin) garbled.push("mojibake");
  if (garbled.length) return { quality: "garbled", reasons: garbled };

  if (letters < t.lowTextLetters) return { quality: "low_text", reasons: ["little_text"] };
  return { quality: "ok", reasons: [] };
}

/** Pages a reviewer should look at (everything except ok, and blank pages already ignored). */
export function needsAttention(quality: PageQuality): boolean {
  return quality === "no_text" || quality === "garbled" || quality === "error";
}
