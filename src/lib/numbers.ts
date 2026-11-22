const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"] as const;

const nepaliNumber = new Intl.NumberFormat("ne-NP", { maximumFractionDigits: 2 });

/** Replace ASCII digits 0–9 with Devanagari digits, leaving everything else untouched. */
export function toDevanagariDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

/**
 * Format a number for Nepali display: Devanagari digits with Nepali (lakh) grouping,
 * e.g. 1234567.5 → "१२,३४,५६७.५".
 */
export function formatNumberNe(value: number): string {
  if (!Number.isFinite(value)) return toDevanagariDigits(String(value));
  // ICU's ne-NP locale already emits Devanagari digits; the replace is a safety net for
  // runtimes built without full ICU data.
  return toDevanagariDigits(nepaliNumber.format(value));
}

/** Format a value stored as integer hundredths (e.g. marks: 250 → "२.५"). */
export function formatHundredthsNe(hundredths: number): string {
  return formatNumberNe(hundredths / 100);
}
