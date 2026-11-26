import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { clientEvents, reviewCards, reviewLogs, studySessions, vocabularyEntries } from "@/server/db/schema";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import { CLIENT_EVENT_KEEP_MS } from "@/server/services/client-events";
import { recordGameResults } from "@/server/services/games";
import { rateReview, startReviewSession } from "@/server/services/review";
import { ensureBaseData } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

/** A result resent after a lost connection (same once-only key) is applied exactly once. */
let t: ReturnType<typeof makeTestDb>;
let clock: ReturnType<typeof fixedClock>;
let profileId: string;
const E1 = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";
const E2 = "1c2d3e4f-5061-4b72-9c83-a4b5c6d7e8f9";

beforeEach(() => {
  t = makeTestDb();
  clock = fixedClock(Date.UTC(2026, 10, 26, 3, 15)); // 09:00 in Kathmandu
  ensureBaseData(t.db, clock);
  profileId = getOrCreateActiveProfile(t.db, clock).id;
});
afterEach(() => t.close());

describe("once-only review ratings", () => {
  it("a resent rating changes nothing the second time", () => {
    const card = startReviewSession(t, profileId, clock).cards[0];
    const first = rateReview(t, profileId, card.cardId, 3, 5_000, clock, { eventId: E1 });
    const afterFirst = t.db.select().from(reviewCards).where(eq(reviewCards.id, card.cardId)).get()!;
    clock.advance(60_000);
    const again = rateReview(t, profileId, card.cardId, 3, 5_000, clock, { eventId: E1 });

    expect(first.duplicate).toBe(false);
    expect(again.duplicate).toBe(true);
    expect(again.due).toBe(first.due);
    expect(t.db.select().from(reviewCards).where(eq(reviewCards.id, card.cardId)).get()).toEqual(afterFirst);
    expect(t.db.select().from(reviewLogs).where(eq(reviewLogs.cardId, card.cardId)).all()).toHaveLength(1);
    const session = t.db.select().from(studySessions).where(eq(studySessions.activity, "review")).get()!;
    expect(session.activeMs).toBe(5_000);
  });

  it("different keys (or no key) are separate ratings", () => {
    const card = startReviewSession(t, profileId, clock).cards[0];
    rateReview(t, profileId, card.cardId, 1, 1_000, clock, { eventId: E1 });
    rateReview(t, profileId, card.cardId, 3, 1_000, clock, { eventId: E2 });
    rateReview(t, profileId, card.cardId, 3, 1_000, clock);
    expect(t.db.select().from(reviewLogs).where(eq(reviewLogs.cardId, card.cardId)).all()).toHaveLength(3);
    expect(t.db.select().from(clientEvents).all().map((e) => e.kind)).toEqual(["review_rating", "review_rating"]);
  });
});

describe("once-only game results", () => {
  it("a resent game result is ignored", () => {
    const word = t.db.select({ id: vocabularyEntries.id }).from(vocabularyEntries).where(eq(vocabularyEntries.status, "published")).get()!;
    const input = { kind: "meaning" as const, activeMs: 30_000, results: [{ wordId: word.id, correct: false }], eventId: E1 };
    expect(recordGameResults(t, profileId, input, clock)).toMatchObject({ cardsAdded: 1, duplicate: false });
    expect(recordGameResults(t, profileId, input, clock)).toEqual({ logged: 0, cardsAdded: 0, duplicate: true });
    expect(t.db.select().from(studySessions).where(eq(studySessions.activity, "game")).all()).toHaveLength(1);
  });
});

describe("key housekeeping", () => {
  it("old keys are pruned long after the browser stops resending (7 days)", () => {
    const card = startReviewSession(t, profileId, clock).cards[0];
    rateReview(t, profileId, card.cardId, 3, null, clock, { eventId: E1 });
    clock.advance(CLIENT_EVENT_KEEP_MS + 1);
    rateReview(t, profileId, card.cardId, 3, null, clock, { eventId: E2 });
    expect(t.db.select({ id: clientEvents.id }).from(clientEvents).all()).toEqual([{ id: E2 }]);
  });
});
