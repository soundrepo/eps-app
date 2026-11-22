/** Script and text checks shared by validation rules. */

export const HANGUL = /[가-힣ᄀ-ᇿ㄰-㆏]/;
export const DEVANAGARI = /[ऀ-ॿ]/;
const LETTER = /\p{L}/u;

export const hasHangul = (s: string | null | undefined): boolean => !!s && HANGUL.test(s);
export const hasDevanagari = (s: string | null | undefined): boolean => !!s && DEVANAGARI.test(s);

/** Leftover authoring placeholders such as TODO, {meaning}, ??? or [[...]]. */
export function hasPlaceholder(s: string): boolean {
  return /\bTODO\b|\bTBD\b|\{[^}]*\}|\[\[|\]\]|\?\?\?|XXX/i.test(s);
}

/** Share of letters that are Latin (0–1). A "Nepali" field that is mostly Latin is suspect. */
export function latinLetterRatio(s: string): number {
  let letters = 0;
  let latin = 0;
  for (const ch of s) {
    if (!LETTER.test(ch)) continue;
    letters += 1;
    if (/[A-Za-z]/.test(ch)) latin += 1;
  }
  return letters === 0 ? 0 : latin / letters;
}

/** Normalise an answer option for duplicate detection: NFC, case, whitespace and punctuation. */
export function normalizeOption(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

/**
 * Longest run of consecutive identical "words" (whitespace-separated) between `text` and `source`.
 * Used to warn when a draft copies the textbook verbatim instead of writing original material.
 */
export function longestSharedRun(text: string, source: string): number {
  const a = text.normalize("NFC").split(/\s+/).filter(Boolean);
  const b = source.normalize("NFC").split(/\s+/).filter(Boolean);
  if (!a.length || !b.length) return 0;
  let best = 0;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        cur[j] = prev[j - 1] + 1;
        if (cur[j] > best) best = cur[j];
      }
    }
    prev = cur;
  }
  return best;
}
