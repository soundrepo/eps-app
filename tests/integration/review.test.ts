import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { REVISION } from "@/config/revision";
import { CARD_STATE } from "@/domain/revision/scheduler";
import { fixedClock } from "@/server/clock";
import { openDatabase } from "@/server/db/client";
import { attemptItems, reviewCards, reviewLogs, vocabularyEntries } from "@/server/db/schema";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import { getAttemptView, saveAnswer, startAttempt, submitAttempt } from "@/server/services/exam-engine";
import { ReviewError, newCardAllowance, rateReview, reviewStats, startReviewSession } from "@/server/services/review";
import { ensureBaseData } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

/** Uses the original demo content (22 published words, 40 questions). */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
let t: ReturnType<typeof makeTestDb>;
let clock: ReturnType<typeof fixedClock>;
let profileId: string;

beforeEach(() => {
  t = makeTestDb();
  // 09:00 in Kathmandu (03:15 UTC), so "today" is unambiguous.
  clock = fixedClock(Date.UTC(2026, 10, 26, 3, 15));
  ensureBaseData(t.db, clock);
  profileId = getOrCreateActiveProfile(t.db, clock).id;
});
afterEach(() => t.close());

describe("review queue", () => {
  it("introduces at most the daily allowance of new words, Korean→Nepali first", () => {
    expect(newCardAllowance(t, profileId, clock)).toEqual({ remaining: REVISION.newCardsPerDay, waiting: 22 });
    const q = startReviewSession(t, profileId, clock);
    expect(q.introducedNow).toBe(REVISION.newCardsPerDay);
    expect(q.cards).toHaveLength(REVISION.newCardsPerDay);
    expect(q.cards.every((c) => c.itemType === "vocabulary" && c.direction === "ko_ne" && c.isNew)).toBe(true);
    // Starting again the same day adds nothing new.
    expect(startReviewSession(t, profileId, clock).introducedNow).toBe(0);
    expect(newCardAllowance(t, profileId, clock).remaining).toBe(0);
    // The next Kathmandu day brings a fresh allowance.
    clock.advance(DAY);
    expect(newCardAllowance(t, profileId, clock).remaining).toBe(REVISION.newCardsPerDay);
  });

  it("rates cards with the scheduler, logs every review, and Again comes back sooner than Easy", () => {
    const q = startReviewSession(t, profileId, clock);
    const [a, b] = q.cards;
    expect(a.next[1]).toBeLessThan(a.next[4]);
    const again = rateReview(t, profileId, a.cardId, 1, 4_000, clock);
    const easy = rateReview(t, profileId, b.cardId, 4, 2_000, clock);
    expect(again.due).toBeLessThan(easy.due);
    expect(again.due).toBe(a.next[1]);
    const logs = t.db.select().from(reviewLogs).all();
    expect(logs.map((l) => [l.rating, l.stateBefore, l.responseMs])).toEqual([
      [1, CARD_STATE.new, 4_000],
      [4, CARD_STATE.new, 2_000],
    ]);
    expect(() => rateReview(t, profileId, "nope", 3, null, clock)).toThrow(ReviewError);
    expect(reviewStats(t, profileId, clock)).toMatchObject({ total: 10, reviewedToday: 2 });
  });

  it("adds the Nepali→Korean card only after the Korean→Nepali card has graduated", () => {
    let q = startReviewSession(t, profileId, clock);
    const first = q.cards[0];
    let due = rateReview(t, profileId, first.cardId, 3, null, clock).due;
    // Keep answering Good on time until it reaches the review stage.
    for (let i = 0; i < 6; i++) {
      const row = t.db.select().from(reviewCards).where(eq(reviewCards.id, first.cardId)).get()!;
      if (row.state === CARD_STATE.review) break;
      clock.set(due);
      due = rateReview(t, profileId, first.cardId, 3, null, clock).due;
    }
    clock.advance(DAY); // fresh allowance
    q = startReviewSession(t, profileId, clock);
    const itemId = t.db.select().from(reviewCards).where(eq(reviewCards.id, first.cardId)).get()!.itemId;
    const reverse = t.db.select().from(reviewCards).where(and(eq(reviewCards.itemId, itemId), eq(reviewCards.direction, "ne_ko"))).get();
    expect(reverse).toBeTruthy();
    expect(q.cards.some((c) => c.cardId === reverse!.id)).toBe(true);
  });

  it("never shows an item that is no longer published", () => {
    const q = startReviewSession(t, profileId, clock);
    const hidden = t.db.select().from(reviewCards).where(eq(reviewCards.id, q.cards[0].cardId)).get()!;
    t.db.update(vocabularyEntries).set({ status: "archived" }).where(eq(vocabularyEntries.id, hidden.itemId)).run();
    expect(startReviewSession(t, profileId, clock).cards.some((c) => c.cardId === hidden.id)).toBe(false);
  });

  it("keeps due dates after the app is closed and reopened", () => {
    const q = startReviewSession(t, profileId, clock);
    const { due } = rateReview(t, profileId, q.cards[0].cardId, 3, null, clock);
    t.sqlite.close();
    const reopened = openDatabase({ dataDir: t.dir });
    try {
      expect(reopened.db.select().from(reviewCards).where(eq(reviewCards.id, q.cards[0].cardId)).get()!.due).toBe(due);
    } finally {
      reopened.sqlite.close();
    }
  });
});

describe("exam mistakes feed revision", () => {
  it("a wrong exam answer becomes a due review card with its answer and explanation", () => {
    const id = startAttempt(t, { kind: "reading", profileId }, clock);
    const item = getAttemptView(t, id, profileId, clock).items[0];
    const snap = t.db.select().from(attemptItems).where(eq(attemptItems.id, item.id)).get()!.snapshot as { correctOption: number };
    saveAnswer(t, id, profileId, { itemId: item.id, selectedOption: (snap.correctOption % 4) + 1, seq: 1 }, clock);
    submitAttempt(t, id, profileId, "user", clock);

    const q = startReviewSession(t, profileId, clock, { includeNew: false });
    expect(q.cards).toHaveLength(1);
    expect(q.cards[0]).toMatchObject({ itemType: "question", direction: "none", fromMistake: true });
    expect(q.cards[0].question!.correctOption).toBe(snap.correctOption);
    expect(q.cards[0].question!.explanationNe.length).toBeGreaterThan(0);
  });
});
