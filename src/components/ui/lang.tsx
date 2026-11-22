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
