import { formatNumberNe } from "@/lib/numbers";

/** Extracts `{name}` placeholders from a string literal type. */
export type Placeholders<S extends string> = S extends `${string}{${infer Key}}${infer Rest}`
  ? Key | Placeholders<Rest>
  : never;

export type FillParams<S extends string> = [Placeholders<S>] extends [never]
  ? Record<string, never>
  : Record<Placeholders<S>, string | number>;

/**
 * Fill `{name}` placeholders in a UI string. Numbers are formatted with Devanagari digits
 * and Nepali grouping; strings are inserted unchanged (so Korean text stays Korean).
 *
 * fill(ne.exam.format, { questions: 40, marks: 100, minutes: 50 })
 *   → "४० प्रश्न · १०० अङ्क · ५० मिनेट"
 */
export function fill<S extends string>(template: S, params: FillParams<S>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = (params as Record<string, string | number | undefined>)[key];
    if (value === undefined) {
      if (process.env.NODE_ENV !== "production") {
        throw new Error(`fill(): missing value for placeholder "${key}" in "${template}"`);
      }
      return match;
    }
    return typeof value === "number" ? formatNumberNe(value) : value;
  });
}
