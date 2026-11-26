import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import { exportJsonBackup } from "@/server/services/backup";
import { getAttemptResult, getAttemptView, saveAnswer, startAttempt, submitAttempt } from "@/server/services/exam-engine";
import { ensureBaseData } from "@/server/services/seed";
import { getDashboardView, getExamCentreView, getProgressView, getStudioView } from "@/server/views";
import { getContentList } from "@/server/views/content-studio";
import { getExamStartView } from "@/server/views/exam";
import { insertSyntheticBank } from "../helpers/synthetic-bank";
import { makeTestDb } from "../helpers/test-db";

/**
 * Performance with a large bank: 10,000 published questions (+ 2,000 drafts awaiting review).
 * Budgets are generous (a slow laptop must pass) but catch anything that grows badly with the
 * bank: every learner and Studio screen must stay well under a second.
 */
const BANK = 10_000;
const DRAFTS = 2_000;
let t: ReturnType<typeof makeTestDb>;
let clock: ReturnType<typeof fixedClock>;
let profileId: string;
const timings: Record<string, number> = {};

function timed<T>(label: string, budgetMs: number, run: () => T): T {
  const start = performance.now();
  const out = run();
  const ms = performance.now() - start;
  timings[label] = Math.round(ms);
  expect(ms, `${label} took ${Math.round(ms)} ms (budget ${budgetMs} ms)`).toBeLessThan(budgetMs);
  return out;
}

beforeAll(() => {
  t = makeTestDb();
  clock = fixedClock(Date.UTC(2026, 10, 26, 3, 15));
  ensureBaseData(t.db, clock);
  profileId = getOrCreateActiveProfile(t.db, clock).id;
  insertSyntheticBank(t, { count: BANK, now: clock.now() });
  insertSyntheticBank(t, { count: DRAFTS, status: "draft", prefix: "draft", now: clock.now() });
}, 120_000);

afterAll(() => {
  t.close();
  console.info("performance (ms):", timings);
});

describe(`with ${BANK.toLocaleString("en")} published questions`, () => {
  it("full mock exams start, save, submit and score quickly, several times over", () => {
    for (let round = 0; round < 5; round++) {
      const id = timed(`startAttempt#${round}`, 1_000, () => startAttempt(t, { kind: "full_mock", profileId }, clock));
      const view = timed(`getAttemptView#${round}`, 500, () => getAttemptView(t, id, profileId, clock));
      expect(view.items).toHaveLength(40);
      for (const item of view.items.slice(0, 10)) saveAnswer(t, id, profileId, { itemId: item.id, selectedOption: 1, seq: clock.now() }, clock);
      clock.advance(60_000);
      timed(`submitAttempt#${round}`, 1_000, () => submitAttempt(t, id, profileId, "user", clock));
      const result = timed(`getAttemptResult#${round}`, 500, () => getAttemptResult(t, id, profileId));
      expect(result?.items).toHaveLength(40);
      clock.advance(60_000);
    }
  });

  it("learner screens stay fast", () => {
    const d = { handle: t, clock };
    const { bank } = timed("getExamCentreView", 500, () => getExamCentreView(d));
    expect(bank.reading + bank.listening).toBeGreaterThanOrEqual(BANK);
    timed("getExamStartView", 500, () => getExamStartView(t, clock));
    timed("getDashboardView", 1_000, () => getDashboardView("live", d));
    timed("getProgressView", 1_000, () => getProgressView("live", d));
  });

  it("Studio lists page through the bank and search it", () => {
    const first = timed("contentList p1", 500, () => getContentList({ type: "question" }, t));
    expect(first.total).toBe(BANK + DRAFTS);
    expect(first.rows).toHaveLength(50);
    timed("contentList last page", 500, () => getContentList({ type: "question", page: first.pageCount }, t));
    const drafts = timed("contentList drafts", 500, () => getContentList({ type: "question", status: "draft" }, t));
    expect(drafts.total).toBe(DRAFTS);
    const found = timed("contentList search", 500, () => getContentList({ type: "question", q: "합성 문제 9999" }, t));
    expect(found.total).toBe(1);
    // Korean typed or pasted in decomposed form (NFD, e.g. from macOS) finds the same item.
    expect(getContentList({ type: "question", q: "합성 문제 9999".normalize("NFD") }, t).total).toBe(1);
    timed("getStudioView", 1_000, () => getStudioView("live", { handle: t, clock }));
  });

  it("a full backup of the whole bank is exported in seconds", () => {
    const doc = timed("exportJsonBackup", 10_000, () => exportJsonBackup(t, clock));
    expect(doc.tables.questions.length).toBeGreaterThanOrEqual(BANK + DRAFTS);
  });
});
