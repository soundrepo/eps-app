import { describe, expect, it } from "vitest";
import { getExamPreset } from "@/config/exam-presets";
import { composeSection, type PoolQuestion } from "@/domain/exam/composition";
import { isCorrect, scoreAttempt, type ScorableItem } from "@/domain/exam/scoring";
import {
  IllegalTransitionError,
  canAnswer,
  canNavigateToSection,
  nextAttemptStatus,
  nextSectionStatus,
} from "@/domain/exam/state-machine";
import {
  canAcceptAnswer,
  clockOffset,
  displayRemainingMs,
  formatCountdown,
  remainingMs,
  sectionDeadline,
} from "@/domain/exam/timer";
import type { QuestionFamily, Section } from "@/domain/model/enums";
import { seededRandom, shuffled } from "@/domain/random";

describe("scoring (integer hundredths)", () => {
  const item = (section: Section, correct: number, selected: number | null): ScorableItem => ({
    section,
    correctOption: correct,
    selectedOption: selected,
    pointsPerQuestion: 250,
  });

  it("scores a perfect 40-question mock as exactly 100 marks", () => {
    const items = [
      ...Array.from({ length: 20 }, () => item("reading", 2, 2)),
      ...Array.from({ length: 20 }, () => item("listening", 3, 3)),
    ];
    const s = scoreAttempt(items);
    expect(s.scorePoints).toBe(10_000);
    expect(s.maxPoints).toBe(10_000);
    expect(s.sections.map((x) => x.scorePoints)).toEqual([5_000, 5_000]);
  });

  it("separates correct, incorrect and unanswered without negative marking", () => {
    const s = scoreAttempt([item("reading", 1, 1), item("reading", 1, 4), item("reading", 1, null), item("listening", 2, 2)]);
    expect(s).toMatchObject({ correct: 2, incorrect: 1, unanswered: 1, scorePoints: 500, maxPoints: 1_000 });
    expect(s.sections.find((x) => x.section === "reading")).toMatchObject({ correct: 1, incorrect: 1, unanswered: 1, scorePoints: 250 });
  });

  it("29 correct out of 40 is 72.5 marks with no float drift", () => {
    const items = Array.from({ length: 40 }, (_, i) => item(i < 20 ? "reading" : "listening", 1, i < 29 ? 1 : 2));
    expect(scoreAttempt(items).scorePoints).toBe(7_250);
  });

  it("rejects fractional points", () => {
    expect(() => scoreAttempt([{ ...item("reading", 1, 1), pointsPerQuestion: 2.5 }])).toThrow(/hundredths/);
  });

  it("an unanswered question is never correct", () => {
    expect(isCorrect({ correctOption: 1, selectedOption: null })).toBe(false);
  });
});

describe("timer", () => {
  const start = Date.UTC(2026, 10, 22, 4, 0, 0);
  const deadline = sectionDeadline(start, 25 * 60);

  it("puts the deadline exactly 25 minutes after the section starts", () => {
    expect(deadline - start).toBe(1_500_000);
  });

  it("never reports negative time", () => {
    expect(remainingMs(deadline, deadline + 5_000)).toBe(0);
    expect(remainingMs(deadline, deadline - 61_000)).toBe(61_000);
  });

  it("accepts answers until the grace window closes", () => {
    expect(canAcceptAnswer(deadline, deadline, 5)).toBe(true);
    expect(canAcceptAnswer(deadline, deadline + 5_000, 5)).toBe(true);
    expect(canAcceptAnswer(deadline, deadline + 5_001, 5)).toBe(false);
  });

  it("corrects a wrong client clock with the server offset", () => {
    const serverNow = start + 60_000;
    const clientNow = serverNow - 3 * 60_000; // client clock 3 minutes slow
    const offset = clockOffset(serverNow, clientNow);
    expect(displayRemainingMs(deadline, clientNow, offset)).toBe(deadline - serverNow);
  });

  it("formats mm:ss, rounding up so 00:00 means the time is really over", () => {
    expect(formatCountdown(25 * 60 * 1000)).toBe("25:00");
    expect(formatCountdown(61_001)).toBe("01:02");
    expect(formatCountdown(1)).toBe("00:01");
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(-500)).toBe("00:00");
  });
});

describe("attempt state machine", () => {
  it("submits or abandons only an in-progress attempt", () => {
    expect(nextAttemptStatus("in_progress", { type: "submit", reason: "user" })).toBe("submitted");
    expect(nextAttemptStatus("in_progress", { type: "abandon" })).toBe("abandoned");
    expect(() => nextAttemptStatus("submitted", { type: "submit", reason: "user" })).toThrow(IllegalTransitionError);
  });

  it("moves sections pending → active → completed/expired, never backwards", () => {
    expect(nextSectionStatus("pending", "start")).toBe("active");
    expect(nextSectionStatus("active", "finish")).toBe("completed");
    expect(nextSectionStatus("active", "deadline")).toBe("expired");
    expect(() => nextSectionStatus("completed", "start")).toThrow(IllegalTransitionError);
    expect(() => nextSectionStatus("pending", "finish")).toThrow(IllegalTransitionError);
  });

  it("allows answers only in the active section of an in-progress attempt", () => {
    expect(canAnswer("in_progress", "active")).toBe(true);
    expect(canAnswer("in_progress", "completed")).toBe(false);
    expect(canAnswer("submitted", "active")).toBe(false);
  });

  it("keeps finished sections closed in the UBT preset", () => {
    expect(canNavigateToSection("completed", false)).toBe(false);
    expect(canNavigateToSection("completed", true)).toBe(true);
    expect(canNavigateToSection("pending", true)).toBe(false);
  });
});

describe("question composition", () => {
  const reading = getExamPreset("eps_ubt_nepal").sections[0];
  const families: QuestionFamily[] = ["picture_description", "vocab_grammar", "practical_info", "comprehension"];
  const pool = (perFamily: number): PoolQuestion[] =>
    families.flatMap((family) =>
      Array.from({ length: perFamily }, (_, i) => ({ id: `${family}-${i}`, section: "reading" as const, family })),
    );

  it("fills the preset quotas exactly and keeps families together", () => {
    const r = composeSection(pool(10), reading, { seed: 1 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.questionIds).toHaveLength(20);
    expect(new Set(r.questionIds).size).toBe(20);
    const famOf = (id: string) => id.replace(/-\d+$/, "");
    const counts = Object.fromEntries(families.map((f) => [f, r.questionIds.filter((id) => famOf(id) === f).length]));
    expect(counts).toEqual(reading.familyQuotas);
    // Families appear in quota order.
    const order = r.questionIds.map(famOf);
    expect(order).toEqual([...order].sort((a, b) => families.indexOf(a as QuestionFamily) - families.indexOf(b as QuestionFamily)));
  });

  it("is deterministic for a seed and varies across seeds", () => {
    const a = composeSection(pool(10), reading, { seed: 42 });
    const b = composeSection(pool(10), reading, { seed: 42 });
    const c = composeSection(pool(10), reading, { seed: 43 });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("prefers questions not seen recently", () => {
    const p = pool(12);
    const recent = new Set(p.filter((q) => q.family === "comprehension").slice(0, 6).map((q) => q.id));
    const r = composeSection(p, reading, { seed: 7, recentlySeen: recent });
    expect(r.ok && r.questionIds.filter((id) => recent.has(id))).toEqual([]);
  });

  it("tops up from other families when a quota can't be met (non-strict)", () => {
    const p = pool(10).filter((q) => q.family !== "practical_info" || q.id.endsWith("-0"));
    const r = composeSection(p, reading, { seed: 3 });
    expect(r.ok && r.questionIds).toHaveLength(20);
  });

  it("reports the shortfall in strict mode or when the section pool is too small", () => {
    const p = pool(10).filter((q) => q.family !== "practical_info");
    expect(composeSection(p, reading, { seed: 3, strictQuotas: true })).toMatchObject({
      ok: false,
      familyShortfalls: { practical_info: 4 },
    });
    expect(composeSection(pool(2), reading, { seed: 3 })).toMatchObject({ ok: false, have: 8, need: 20 });
  });
});

describe("seeded random", () => {
  it("reproduces sequences and shuffles without losing items", () => {
    const a = seededRandom(9);
    const b = seededRandom(9);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    const items = Array.from({ length: 50 }, (_, i) => i);
    const s = shuffled(items, seededRandom(1));
    expect([...s].sort((x, y) => x - y)).toEqual(items);
    expect(s).not.toEqual(items);
  });
});
