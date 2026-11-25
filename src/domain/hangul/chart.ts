/**
 * The Hangul alphabet for the chart and the syllable builder. Sound hints are APPROXIMATE
 * Devanagari equivalents written for Nepali speakers; like romanization they are optional and
 * off by default, so learners read Hangul directly.
 */

export interface Jamo {
  char: string;
  /** Approximate sound in Devanagari. */
  hintNe: string;
}

export const BASIC_CONSONANTS: readonly Jamo[] = [
  { char: "ㄱ", hintNe: "क/ग" },
  { char: "ㄴ", hintNe: "न" },
  { char: "ㄷ", hintNe: "त/द" },
  { char: "ㄹ", hintNe: "र/ल" },
  { char: "ㅁ", hintNe: "म" },
  { char: "ㅂ", hintNe: "प/ब" },
  { char: "ㅅ", hintNe: "स" },
  { char: "ㅇ", hintNe: "सुरुमा मौन, अन्त्यमा ङ" },
  { char: "ㅈ", hintNe: "ज/च" },
  { char: "ㅊ", hintNe: "छ" },
  { char: "ㅋ", hintNe: "ख" },
  { char: "ㅌ", hintNe: "थ" },
  { char: "ㅍ", hintNe: "फ" },
  { char: "ㅎ", hintNe: "ह" },
];

export const DOUBLE_CONSONANTS: readonly Jamo[] = [
  { char: "ㄲ", hintNe: "कडा क (क्क)" },
  { char: "ㄸ", hintNe: "कडा त (त्त)" },
  { char: "ㅃ", hintNe: "कडा प (प्प)" },
  { char: "ㅆ", hintNe: "कडा स (स्स)" },
  { char: "ㅉ", hintNe: "कडा च (च्च)" },
];

export const BASIC_VOWELS: readonly Jamo[] = [
  { char: "ㅏ", hintNe: "आ" },
  { char: "ㅑ", hintNe: "या" },
  { char: "ㅓ", hintNe: "अ (खुला ओ जस्तो)" },
  { char: "ㅕ", hintNe: "यअ" },
  { char: "ㅗ", hintNe: "ओ" },
  { char: "ㅛ", hintNe: "यो" },
  { char: "ㅜ", hintNe: "उ" },
  { char: "ㅠ", hintNe: "यु" },
  { char: "ㅡ", hintNe: "उ (ओठ नगोल्याई)" },
  { char: "ㅣ", hintNe: "इ" },
];

export const COMPOUND_VOWELS: readonly Jamo[] = [
  { char: "ㅐ", hintNe: "ए" },
  { char: "ㅒ", hintNe: "ये" },
  { char: "ㅔ", hintNe: "ए" },
  { char: "ㅖ", hintNe: "ये" },
  { char: "ㅘ", hintNe: "वा" },
  { char: "ㅙ", hintNe: "वे" },
  { char: "ㅚ", hintNe: "वे" },
  { char: "ㅝ", hintNe: "वअ" },
  { char: "ㅞ", hintNe: "वे" },
  { char: "ㅟ", hintNe: "वि" },
  { char: "ㅢ", hintNe: "उइ" },
];

/** Final consonants (받침) and the seven sounds they are pronounced as at the end of a syllable. */
export const FINAL_SOUNDS: readonly { sound: string; finals: string }[] = [
  { sound: "ㄱ", finals: "ㄱ ㄲ ㅋ" },
  { sound: "ㄴ", finals: "ㄴ" },
  { sound: "ㄷ", finals: "ㄷ ㅅ ㅆ ㅈ ㅊ ㅌ ㅎ" },
  { sound: "ㄹ", finals: "ㄹ" },
  { sound: "ㅁ", finals: "ㅁ" },
  { sound: "ㅂ", finals: "ㅂ ㅍ" },
  { sound: "ㅇ", finals: "ㅇ" },
];

/** Initial consonants (19), medial vowels (21) and final consonants (27 + none) for the builder. */
export const INITIALS = ["ㄱ", "ㄲ", "ㄴ", "ㄷ", "ㄸ", "ㄹ", "ㅁ", "ㅂ", "ㅃ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅉ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"] as const;
export const MEDIALS = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅘ", "ㅙ", "ㅚ", "ㅛ", "ㅜ", "ㅝ", "ㅞ", "ㅟ", "ㅠ", "ㅡ", "ㅢ", "ㅣ"] as const;
export const FINALS = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"] as const;

/** Compose one syllable from Unicode indices (no library needed; exact by definition). */
export function composeSyllable(initial: string, medial: string, final = ""): string {
  const i = INITIALS.indexOf(initial as (typeof INITIALS)[number]);
  const m = MEDIALS.indexOf(medial as (typeof MEDIALS)[number]);
  const f = FINALS.indexOf(final as (typeof FINALS)[number]);
  if (i < 0 || m < 0 || f < 0) throw new Error("not a valid jamo combination");
  return String.fromCharCode(0xac00 + (i * 21 + m) * 28 + f);
}
