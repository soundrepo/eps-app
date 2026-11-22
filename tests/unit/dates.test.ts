import { describe, expect, it } from "vitest";
import {
  formatAdNe,
  formatBsNe,
  formatDualDateNe,
  kathmanduDate,
  kathmanduLocalDate,
  toBikramSambat,
} from "@/lib/dates";

/** Midday in Nepal (UTC+05:45) on a given AD calendar day. */
const nepalNoon = (iso: string) => new Date(`${iso}T12:00:00+05:45`);

describe("Asia/Kathmandu calendar day", () => {
  it("switches day at Nepal midnight (18:15 UTC), not UTC midnight", () => {
    expect(kathmanduLocalDate(new Date("2026-11-21T18:14:59Z"))).toBe("2026-11-21");
    expect(kathmanduLocalDate(new Date("2026-11-21T18:15:00Z"))).toBe("2026-11-22");
    expect(kathmanduLocalDate(new Date("2026-11-22T00:00:00Z"))).toBe("2026-11-22");
  });

  it("returns numeric parts", () => {
    expect(kathmanduDate(nepalNoon("2026-01-05"))).toEqual({ year: 2026, month: 1, day: 5 });
  });
});

describe("Bikram Sambat conversion", () => {
  // Nepali New Year (Baisakh 1) reference dates.
  it.each([
    ["2023-04-14", 2080],
    ["2024-04-13", 2081],
    ["2025-04-14", 2082],
  ])("%s AD is %i Baisakh 1 BS", (ad, bsYear) => {
    const bs = toBikramSambat(nepalNoon(ad));
    expect(bs).toMatchObject({ year: bsYear, month: 1, day: 1, monthName: "बैशाख" });
  });

  it("the day before New Year belongs to the previous BS year", () => {
    expect(toBikramSambat(nepalNoon("2025-04-13"))?.year).toBe(2081);
  });

  it("converts using the Nepal calendar day, even late at night UTC", () => {
    // 2025-04-13T18:30Z is already 14 April 00:15 in Kathmandu → 2082 Baisakh 1.
    expect(toBikramSambat(new Date("2025-04-13T18:30:00Z"))).toMatchObject({ year: 2082, month: 1, day: 1 });
  });

  it("returns null outside the supported range instead of guessing", () => {
    expect(toBikramSambat(nepalNoon("1900-01-15"))).toBeNull();
    expect(toBikramSambat(nepalNoon("2050-01-15"))).toBeNull();
  });
});

describe("Nepali date formatting", () => {
  it("formats AD dates with Nepali month names and digits", () => {
    expect(formatAdNe(nepalNoon("2025-04-14"))).toBe("१४ अप्रिल २०२५");
  });

  it("formats BS dates without zero padding", () => {
    expect(formatBsNe(nepalNoon("2025-04-14"))).toBe("२०८२ बैशाख १");
  });

  it("shows BS alongside AD", () => {
    expect(formatDualDateNe(nepalNoon("2025-04-14"))).toBe("२०८२ बैशाख १ (१४ अप्रिल २०२५)");
  });

  it("falls back to AD only outside the BS range", () => {
    expect(formatDualDateNe(nepalNoon("2050-06-01"))).toBe(formatAdNe(nepalNoon("2050-06-01")));
  });
});
