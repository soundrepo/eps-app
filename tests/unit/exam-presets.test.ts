import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXAM_PRESET_KEY,
  EXAM_PRESETS,
  QUESTION_FAMILIES,
  examPresetSchema,
  getExamPreset,
  presetTotals,
  type ExamPreset,
} from "@/config/exam-presets";

const ubt = getExamPreset(DEFAULT_EXAM_PRESET_KEY);

describe("default EPS-TOPIK UBT preset (HRDK guide)", () => {
  it("has 40 questions, 100 marks (10000 hundredths) and 50 minutes in total", () => {
    expect(presetTotals(ubt)).toEqual({ questions: 40, points: 10_000, durationSec: 50 * 60 });
  });

  it("runs Reading first, then Listening", () => {
    expect(ubt.sections.map((s) => s.section)).toEqual(["reading", "listening"]);
  });

  it.each(["reading", "listening"] as const)("%s: 20 questions, 25 minutes, 50 marks, 2.5 per question", (key) => {
    const s = ubt.sections.find((x) => x.section === key)!;
    expect(s.questionCount).toBe(20);
    expect(s.durationSec).toBe(25 * 60);
    expect(s.pointsPerQuestion).toBe(250);
    expect(s.questionCount * s.pointsPerQuestion).toBe(5_000);
  });

  it("uses four-option questions and UBT presentation", () => {
    expect(ubt.optionsPerQuestion).toBe(4);
    expect(ubt.presentation).toBe("ubt");
  });

  it("family quotas fill each section exactly with that section's families", () => {
    for (const s of ubt.sections) {
      const quotas = s.familyQuotas ?? {};
      expect(Object.values(quotas).reduce((a, b) => a + b, 0)).toBe(s.questionCount);
      for (const family of Object.keys(quotas)) {
        expect(QUESTION_FAMILIES[s.section] as readonly string[]).toContain(family);
      }
    }
  });

  it("never autoplays: listening audio has a play limit but starts on demand (limit is a count)", () => {
    expect(ubt.rules.listeningPlayLimit).toBeGreaterThan(0);
    expect(ubt.rules.allowSectionReturn).toBe(false);
  });

  it("records where and when the format was verified", () => {
    expect(ubt.verification.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(ubt.verification.sources[0]).toMatch(/^https:\/\/epstopik\.hrdkorea\.or\.kr\//);
  });
});

describe("section-only presets", () => {
  it.each([
    ["reading_only", "reading"],
    ["listening_only", "listening"],
  ])("%s contains only %s: 20 questions / 25 minutes", (key, section) => {
    const p = getExamPreset(key);
    expect(p.sections.map((s) => s.section)).toEqual([section]);
    expect(presetTotals(p)).toEqual({ questions: 20, points: 5_000, durationSec: 25 * 60 });
  });

  it("throws on an unknown preset key", () => {
    expect(() => getExamPreset("nope")).toThrow(/Unknown exam preset/);
  });

  it("all preset keys are unique", () => {
    const keys = EXAM_PRESETS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("preset validation rejects broken configurations", () => {
  const clone = (): ExamPreset => structuredClone(ubt);

  it("rejects anything other than four options", () => {
    const bad = { ...clone(), optionsPerQuestion: 3 };
    expect(examPresetSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects duplicate sections", () => {
    const p = clone();
    p.sections = [p.sections[0], p.sections[0]];
    expect(examPresetSchema.safeParse(p).success).toBe(false);
  });

  it("rejects quotas larger than the section", () => {
    const p = clone();
    p.sections[0].familyQuotas = { picture_description: 21 };
    expect(examPresetSchema.safeParse(p).success).toBe(false);
  });

  it("rejects a family that belongs to the other section", () => {
    const p = clone();
    p.sections[0].familyQuotas = { conversation: 2 };
    expect(examPresetSchema.safeParse(p).success).toBe(false);
  });

  it("rejects fractional marks (marks must be integer hundredths)", () => {
    const p = clone();
    p.sections[0].pointsPerQuestion = 2.5;
    expect(examPresetSchema.safeParse(p).success).toBe(false);
  });
});
