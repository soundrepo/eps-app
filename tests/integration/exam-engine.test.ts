import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { attemptItems, mistakes, testAttempts } from "@/server/db/schema";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import {
  ExamError,
  MISTAKE_RESOLVE_STREAK,
  finishSection,
  getAttemptResult,
  getAttemptView,
  recordAudio,
  saveAnswer,
  startAttempt,
  submitAttempt,
} from "@/server/services/exam-engine";
import { ensureBaseData, removeDemoContent } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

/** Uses the original demo question bank (20 reading + 20 listening). */
const MIN = 60_000;
let t: ReturnType<typeof makeTestDb>;
let clock: ReturnType<typeof fixedClock>;
let profileId: string;

beforeEach(() => {
  t = makeTestDb();
  clock = fixedClock(Date.UTC(2026, 10, 25, 3));
  ensureBaseData(t.db, clock);
  profileId = getOrCreateActiveProfile(t.db, clock).id;
});
afterEach(() => t.close());

const view = (id: string) => getAttemptView(t, id, profileId, clock);
const correctOf = (attemptId: string, itemId: string) =>
  (t.db.select().from(attemptItems).where(eq(attemptItems.id, itemId)).get()!.snapshot as { correctOption: number }).correctOption;
void correctOf;

describe("full mock composition and timing", () => {
  it("is exactly 20 reading / 25 min then 20 listening / 25 min, reading first", () => {
    const id = startAttempt(t, { kind: "full_mock", profileId }, clock);
    const v = view(id);
    expect(v.sections.map((s) => [s.section, s.durationSec, s.status])).toEqual([
      ["reading", 25 * 60, "active"],
      ["listening", 25 * 60, "pending"],
    ]);
    expect(v.items).toHaveLength(40);
    expect(v.items.filter((i) => i.question.section === "reading")).toHaveLength(20);
    expect(v.items.filter((i) => i.question.section === "listening")).toHaveLength(20);
    expect(v.items.slice(0, 20).every((i) => i.question.section === "reading")).toBe(true);
    expect(v.sections[0].deadlineAt).toBe(clock.now() + 25 * MIN);
    expect(t.db.select().from(testAttempts).get()!.maxPoints).toBe(10_000); // 100 marks
  });

  it("never sends answers, explanations or transcripts while the exam runs", () => {
    const id = startAttempt(t, { kind: "full_mock", profileId }, clock);
    const json = JSON.stringify(view(id));
    for (const secret of ["correctOption", "explanationNe", "transcriptKo", "stemNe", "skillNoteNe", "sourceRefs"]) expect(json).not.toContain(secret);
    expect(view(id).items.every((i) => i.feedback === null)).toBe(true);
  });

  it("resumes the same full mock with the stored deadline after leaving", () => {
    const id = startAttempt(t, { kind: "full_mock", profileId }, clock);
    const deadline = view(id).sections[0].deadlineAt;
    clock.advance(10 * MIN);
    expect(startAttempt(t, { kind: "full_mock", profileId }, clock)).toBe(id);
    const v = view(id);
    expect(v.sections[0].deadlineAt).toBe(deadline);
    expect(v.sections[0].deadlineAt! - v.serverNow).toBe(15 * MIN);
  });

  it("closes an expired section, starts the next one on return, and auto-submits at the end", () => {
    const id = startAttempt(t, { kind: "full_mock", profileId }, clock);
    clock.advance(26 * MIN);
    let v = view(id);
    expect(v.sections.map((s) => s.status)).toEqual(["expired", "active"]);
    expect(v.sections[1].deadlineAt).toBe(clock.now() + 25 * MIN); // listening gets its full time
    clock.advance(26 * MIN);
    v = view(id);
    expect(v.status).toBe("submitted");
    expect(t.db.select().from(testAttempts).get()!.submitReason).toBe("timeout");
  });

  it("refuses to start when the bank is too small, naming each short section", () => {
    removeDemoContent(t.db, clock);
    expect(() => startAttempt(t, { kind: "full_mock", profileId }, clock)).toThrow(ExamError);
    try {
      startAttempt(t, { kind: "full_mock", profileId }, clock);
    } catch (err) {
      expect((err as ExamError).shortfalls).toEqual([
        { section: "reading", have: 0, need: 20 },
        { section: "listening", have: 0, need: 20 },
      ]);
    }
  });
});

describe("answering", () => {
  it("saves answers in order, ignores stale saves and rejects answers after the deadline + grace", () => {
    const id = startAttempt(t, { kind: "reading", profileId }, clock);
    const item = view(id).items[0];
    expect(saveAnswer(t, id, profileId, { itemId: item.id, selectedOption: 2, seq: 2 }, clock)).toEqual({ accepted: true, feedback: null });
    expect(saveAnswer(t, id, profileId, { itemId: item.id, selectedOption: 3, seq: 1 }, clock)).toEqual({ accepted: false, reason: "stale" });
    expect(view(id).items[0].selectedOption).toBe(2);
    expect(saveAnswer(t, id, profileId, { itemId: item.id, marked: true, seq: 3 }, clock).accepted).toBe(true);
    expect(view(id).items[0]).toMatchObject({ selectedOption: 2, marked: true });

    clock.advance(25 * MIN + 4_000); // within the 5 s grace
    expect(saveAnswer(t, id, profileId, { itemId: item.id, selectedOption: 4, seq: 4 }, clock).accepted).toBe(true);
    clock.advance(2_000); // now past deadline + grace → section closes, attempt auto-submits
    expect(saveAnswer(t, id, profileId, { itemId: item.id, selectedOption: 1, seq: 5 }, clock)).toEqual({ accepted: false, reason: "closed" });
    expect(() => saveAnswer(t, id, profileId, { itemId: "nope", selectedOption: 1, seq: 6 }, clock)).toThrow(ExamError);
  });

  it("limits listening plays on the server and refunds a play that failed to load", () => {
    const id = startAttempt(t, { kind: "listening", profileId }, clock);
    const item = view(id).items[0];
    expect(recordAudio(t, id, profileId, item.id, "play", clock)).toEqual({ allowed: true, plays: 1, limit: 2 });
    expect(recordAudio(t, id, profileId, item.id, "error", clock)).toEqual({ allowed: true, plays: 0, limit: 2 });
    recordAudio(t, id, profileId, item.id, "play", clock);
    expect(recordAudio(t, id, profileId, item.id, "play", clock)).toEqual({ allowed: true, plays: 2, limit: 2 });
    expect(recordAudio(t, id, profileId, item.id, "play", clock)).toEqual({ allowed: false, plays: 2, limit: 2 });
    expect(t.db.select().from(attemptItems).where(eq(attemptItems.id, item.id)).get()!.audioErrors).toBe(1);
  });

  it("finishing reading early starts listening at once; finishing listening submits", () => {
    const id = startAttempt(t, { kind: "full_mock", profileId }, clock);
    clock.advance(5 * MIN);
    finishSection(t, id, profileId, view(id).sections[0].id, clock);
    let v = view(id);
    expect(v.sections.map((s) => s.status)).toEqual(["completed", "active"]);
    expect(v.sections[1].deadlineAt).toBe(clock.now() + 25 * MIN);
    // Reading answers are now closed for good (allowSectionReturn = false).
    expect(saveAnswer(t, id, profileId, { itemId: v.items[0].id, selectedOption: 1, seq: 1 }, clock)).toEqual({ accepted: false, reason: "closed" });
    finishSection(t, id, profileId, v.sections[1].id, clock);
    v = view(id);
    expect(v.status).toBe("submitted");
  });
});

describe("submission, results and mistakes", () => {
  function answerAll(id: string, pick: (correct: number, i: number) => number | null) {
    view(id).items.forEach((it, i) => {
      const snap = t.db.select().from(attemptItems).where(eq(attemptItems.id, it.id)).get()!.snapshot as { correctOption: number };
      const choice = pick(snap.correctOption, i);
      if (choice !== null) saveAnswer(t, id, profileId, { itemId: it.id, selectedOption: choice, seq: 1 }, clock);
    });
  }

  it("scores in hundredths, is idempotent, and reveals answers only after submission", () => {
    const id = startAttempt(t, { kind: "reading", profileId }, clock);
    expect(getAttemptResult(t, id, profileId)).toBeNull();
    // 15 correct, 3 wrong, 2 unanswered.
    answerAll(id, (c, i) => (i < 15 ? c : i < 18 ? (c % 4) + 1 : null));
    submitAttempt(t, id, profileId, "user", clock);
    submitAttempt(t, id, profileId, "user", clock); // double submit: no change
    const r = getAttemptResult(t, id, profileId)!;
    expect(r).toMatchObject({ scorePoints: 15 * 250, maxPoints: 20 * 250, correct: 15, incorrect: 3, unanswered: 2, submitReason: "user" });
    expect(r.items[0].snapshot.explanationNe.length).toBeGreaterThan(0);
    expect(r.families.reduce((a, f) => a + f.total, 0)).toBe(20);
    expect(t.db.select().from(mistakes).all()).toHaveLength(3); // unanswered are not mistakes
  });

  it("resolves a mistake after two correct answers in a row", () => {
    const first = startAttempt(t, { kind: "reading", profileId }, clock);
    answerAll(first, (c, i) => (i === 0 ? (c % 4) + 1 : c));
    submitAttempt(t, first, profileId, "user", clock);
    const m = t.db.select().from(mistakes).get()!;
    expect(m).toMatchObject({ timesWrong: 1, resolvedAt: null });

    for (let round = 0; round < MISTAKE_RESOLVE_STREAK; round++) {
      clock.advance(MIN);
      const practice = startAttempt(t, { kind: "mistakes", profileId }, clock);
      const v = view(practice);
      expect(v.mode).toBe("practice");
      expect(v.items.map((i) => i.question.id)).toEqual([m.questionId]);
      const snap = t.db.select().from(attemptItems).where(eq(attemptItems.id, v.items[0].id)).get()!.snapshot as { correctOption: number };
      const res = saveAnswer(t, practice, profileId, { itemId: v.items[0].id, selectedOption: snap.correctOption, seq: 1 }, clock);
      expect(res).toMatchObject({ accepted: true, feedback: { isCorrect: true, correctOption: snap.correctOption } });
      // Practice answers are final once feedback is shown.
      expect(saveAnswer(t, practice, profileId, { itemId: v.items[0].id, selectedOption: (snap.correctOption % 4) + 1, seq: 2 }, clock)).toEqual({ accepted: false, reason: "locked" });
      submitAttempt(t, practice, profileId, "user", clock);
    }
    expect(t.db.select().from(mistakes).get()!.resolvedAt).not.toBeNull();
    expect(() => startAttempt(t, { kind: "mistakes", profileId }, clock)).toThrow(ExamError);
  });
});
