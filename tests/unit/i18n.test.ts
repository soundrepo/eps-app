import { describe, expect, it } from "vitest";
import { fill, ne } from "@/i18n";
import { formatHundredthsNe, formatNumberNe, toDevanagariDigits } from "@/lib/numbers";

describe("Devanagari digits", () => {
  it("converts ASCII digits and leaves other text alone", () => {
    expect(toDevanagariDigits("0123456789")).toBe("०१२३४५६७८९");
    expect(toDevanagariDigits("पृ. 45 (PDF 47)")).toBe("पृ. ४५ (PDF ४७)");
    expect(toDevanagariDigits(2083)).toBe("२०८३");
  });

  it("formats numbers with Nepali (lakh) grouping", () => {
    expect(formatNumberNe(40)).toBe("४०");
    expect(formatNumberNe(1234567.5)).toBe("१२,३४,५६७.५");
  });

  it("formats integer hundredths (marks) without float drift", () => {
    expect(formatHundredthsNe(250)).toBe("२.५");
    expect(formatHundredthsNe(10000)).toBe("१००");
    expect(formatHundredthsNe(7250)).toBe("७२.५");
  });
});

describe("fill()", () => {
  it("fills numeric placeholders with Devanagari digits", () => {
    expect(fill(ne.exam.totals, { questions: 40, marks: 100, minutes: 50 })).toBe("४० प्रश्न · १०० अङ्क · ५० मिनेट");
  });

  it("inserts string values unchanged (Korean stays Korean)", () => {
    expect(fill("{word} भनेको {meaning}", { word: "학생", meaning: "विद्यार्थी" })).toBe("학생 भनेको विद्यार्थी");
  });

  it("throws on a missing placeholder outside production", () => {
    // @ts-expect-error — deliberately missing `n` to exercise the runtime guard
    expect(() => fill(ne.common.comingInPhase, {})).toThrow(/missing value for placeholder "n"/);
  });
});

describe("Nepali dictionary", () => {
  const strings: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") strings.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(ne);

  it("has well-formed placeholders only", () => {
    for (const s of strings) {
      const withoutPlaceholders = s.replace(/\{\w+\}/g, "");
      expect(withoutPlaceholders, s).not.toMatch(/[{}]/);
    }
  });

  it("uses the eyelash-ra (RA + VIRAMA + ZWJ) in दोहोर्‍याइ", () => {
    expect(ne.nav.revision).toContain("र्‍य");
  });

  it("contains Devanagari in every user-facing string except brand/technical tokens", () => {
    const technical = new Set(["%s · EPS-TOPIK कोरियाली", ne.about.ownerHrdk]);
    for (const s of strings) {
      if (technical.has(s)) continue;
      // Pure format templates such as "{bs} ({ad})" contain no words to translate.
      if (!/\p{L}/u.test(s.replace(/\{\w+\}/g, ""))) continue;
      expect(s, s).toMatch(/[ऀ-ॿ]/);
    }
  });
});
