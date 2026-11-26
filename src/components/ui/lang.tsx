import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * Language-tagged text. Every piece of Korean must be wrapped in <Ko> (lang="ko") so screen
 * readers switch voice and the Korean font, line-height and word-keeping rules apply.
 */
export function Ko({ className, ...props }: ComponentProps<"span">) {
  return <span lang="ko" className={cn("font-medium", className)} {...props} />;
}

/** Large Korean learning text (prompts, vocabulary headwords). */
export function KoreanDisplay({ className, ...props }: ComponentProps<"p">) {
  return <p lang="ko" className={cn("text-2xl font-semibold tracking-tight sm:text-3xl", className)} {...props} />;
}

/** English text inside Nepali UI (e.g. source glosses), tagged for correct pronunciation. */
export function En({ className, ...props }: ComponentProps<"span">) {
  return <span lang="en" className={className} {...props} />;
}

/** Hangul syllables and jamo, with spaces or "~" joining words inside one Korean run. */
const HANGUL_RUN = /([ᄀ-ᇿ㄰-㆏가-힣]+(?:[ ~]+[ᄀ-ᇿ㄰-㆏가-힣]+)*)/;

/**
 * Nepali text that may contain Korean words ("받침 पछि …"): each Korean run is wrapped in
 * lang="ko" so it gets the Korean font, line breaking and screen-reader voice.
 */
export function MixedText({ text }: { text: string | null | undefined }) {
  if (!text) return null;
  const parts = text.split(HANGUL_RUN);
  if (parts.length === 1) return <>{text}</>;
  // split() with one capture group alternates: plain, Korean, plain, Korean, …
  return <>{parts.map((part, i) => (i % 2 === 1 ? <span key={i} lang="ko">{part}</span> : part))}</>;
}
