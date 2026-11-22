/**
 * Language tag for user-supplied text whose language isn't known in advance (e.g. a PDF title).
 * Any Hangul → "ko", so screen readers switch voice and Korean typography applies.
 */
export function langOf(text: string | null | undefined): "ko" | undefined {
  return text && /[가-힣ᄀ-ᇿ㄰-㆏]/.test(text) ? "ko" : undefined;
}
