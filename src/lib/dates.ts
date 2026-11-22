import NepaliDate from "nepali-date-converter";
import { toDevanagariDigits } from "@/lib/numbers";

/** All learner-facing dates use Nepal time. Storage stays UTC epoch ms. */
export const APP_TIME_ZONE = "Asia/Kathmandu";

export interface CalendarDate {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
}

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar date (AD) of an instant, as seen in Asia/Kathmandu. */
export function kathmanduDate(instant: Date | number): CalendarDate {
  const parts = partsFormatter.formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** "YYYY-MM-DD" Kathmandu calendar day — the key used for streaks and daily goals. */
export function kathmanduLocalDate(instant: Date | number): string {
  const { year, month, day } = kathmanduDate(instant);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Month names come from ICU's Nepali locale data rather than a hand-typed list.
const adMonthFormatter = new Intl.DateTimeFormat("ne-NP", { timeZone: APP_TIME_ZONE, month: "long" });

/** AD date in Nepali, e.g. "२२ नोभेम्बर २०२६". */
export function formatAdNe(instant: Date | number): string {
  const { year, day } = kathmanduDate(instant);
  const monthName = adMonthFormatter.format(new Date(instant));
  return `${toDevanagariDigits(day)} ${monthName} ${toDevanagariDigits(year)}`;
}

export interface BsDate extends CalendarDate {
  /** Nepali month name, e.g. "मंसिर" */
  monthName: string;
}

/**
 * Bikram Sambat date for the Kathmandu calendar day of `instant`, or `null` when the day is
 * outside the converter's supported range (BS 2000–2090, roughly AD 1943–2034).
 * Display-only: never store BS dates.
 */
export function toBikramSambat(instant: Date | number): BsDate | null {
  const { year, month, day } = kathmanduDate(instant);
  try {
    // The converter works on calendar days; a local-time Date with these components is unambiguous.
    const bs = NepaliDate.fromAD(new Date(year, month - 1, day));
    const { year: bsYear, month: bsMonthIndex, date } = bs.getBS();
    return { year: bsYear, month: bsMonthIndex + 1, day: date, monthName: bs.format("MMMM", "np") };
  } catch {
    return null;
  }
}

/** BS date in Nepali, e.g. "२०८३ मंसिर ६", or null outside the supported range. */
export function formatBsNe(instant: Date | number): string | null {
  const bs = toBikramSambat(instant);
  if (!bs) return null;
  return `${toDevanagariDigits(bs.year)} ${bs.monthName} ${toDevanagariDigits(bs.day)}`;
}

/** BS alongside AD: "२०८३ मंसिर ६ (२२ नोभेम्बर २०२६)". Falls back to AD only. */
export function formatDualDateNe(instant: Date | number): string {
  const ad = formatAdNe(instant);
  const bs = formatBsNe(instant);
  return bs ? `${bs} (${ad})` : ad;
}

/** A Kathmandu calendar day ("YYYY-MM-DD") as an instant at local noon — never shifts a day. */
export function localDateToInstant(localDate: string): Date {
  return new Date(`${localDate}T12:00:00+05:45`);
}

/** Whole days from Kathmandu day `from` to day `to` ("YYYY-MM-DD"); negative if `to` is earlier. */
export function daysBetweenLocalDates(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / (24 * 60 * 60 * 1000));
}

const weekdayShortFormatter = new Intl.DateTimeFormat("ne-NP", { timeZone: APP_TIME_ZONE, weekday: "short" });
const weekdayLongFormatter = new Intl.DateTimeFormat("ne-NP", { timeZone: APP_TIME_ZONE, weekday: "long" });

/** Short Nepali weekday for a Kathmandu day, e.g. "आइत". */
export function formatWeekdayShortNe(localDate: string): string {
  return weekdayShortFormatter.format(localDateToInstant(localDate));
}

// ICU's "narrow" Nepali month names, except February, which ICU emits with a doubled vowel sign.
const AD_MONTHS_SHORT_NE = ["जन", "फेब", "मार्च", "अप्र", "मे", "जुन", "जुल", "अग", "सेप", "अक्टो", "नोभे", "डिसे"] as const;

/** Compact day + month for chart axes, e.g. "२२ नोभे". */
export function formatDayMonthShortNe(localDate: string): string {
  const [, month, day] = localDate.split("-").map(Number);
  return `${toDevanagariDigits(day)} ${AD_MONTHS_SHORT_NE[month - 1]}`;
}

/** Weekday + BS/AD date for a Kathmandu day, e.g. "आइतबार, २०८३ मंसिर ६ (२२ नोभेम्बर २०२६)". */
export function formatLocalDateLongNe(localDate: string): string {
  const instant = localDateToInstant(localDate);
  return `${weekdayLongFormatter.format(instant)}, ${formatDualDateNe(instant)}`;
}

const timeFormatter = new Intl.DateTimeFormat("ne-NP", {
  timeZone: APP_TIME_ZONE,
  hour: "numeric",
  minute: "2-digit",
});

/** Time of day in Nepal time with Devanagari digits, e.g. "११:४५". */
export function formatTimeNe(instant: Date | number): string {
  return toDevanagariDigits(timeFormatter.format(new Date(instant)));
}
