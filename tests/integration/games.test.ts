import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { reviewCards, reviewLogs, studySessions, vocabularyEntries } from "@/server/db/schema";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import { buildGame, dailyChallengeDone, gameAvailability, gameWords, recordGameResults } from "@/server/services/games";
import { startReviewSession } from "@/server/services/review";
import { ensureBaseData, removeDemoContent } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

/** Uses the original demo content. */
const clock = fixedClock(Date.UTC(2026, 10, 26, 3, 15));
let t: ReturnType<typeof makeTestDb>;
let profileId: string;
beforeEach(() => {
  t = makeTestDb();
  ensureBaseData(t.db, clock);
  profileId = getOrCreateActiveProfile(t.db, clock).id;
});
afterEach(() => t.close());

describe("games use published content only", () => {
  it("builds rounds from published words and never from drafts", () => {
    const draft = t.db.select().from(vocabularyEntries).get()!;
    t.db.update(vocabularyEntries).set({ status: "draft" }).where(eq(vocabularyEntries.id, draft.id)).run();
    expect(gameWords(t.db).some((w) => w.id === draft.id)).toBe(false);
    const meaning = buildGame(t, "meaning", 3, clock);
    expect(meaning?.kind).toBe("meaning");
    if (meaning?.kind === "meaning") expect(meaning.items.every((i) => i.wordId !== draft.id)).toBe(true);
    const matching = buildGame(t, "matching", 3, clock);
    if (matching?.kind === "matching") expect(matching.round.pairs.every((p) => p.wordId !== draft.id)).toBe(true);
  });

  it("reports games as unavailable when nothing is published", () => {
    expect(gameAvailability(t, clock).matching).toBe(true);
    removeDemoContent(t.db, clock);
    expect(Object.values(gameAvailability(t, clock)).some(Boolean)).toBe(false);
    expect(buildGame(t, "ordering", 1, clock)).toBeNull();
  });
});

describe("game results feed revision", () => {
  it("logs game reviews for words with cards (schedule unchanged) and adds cards for misses", () => {
    const session = startReviewSession(t, profileId, clock); // introduces 10 Korean→Nepali cards
    const withCard = t.db.select().from(reviewCards).where(eq(reviewCards.id, session.cards[0].cardId)).get()!;
    const words = gameWords(t.db);
    const noCard = words.find((w) => !t.db.select().from(reviewCards).where(and(eq(reviewCards.itemId, w.id), eq(reviewCards.profileId, profileId))).get())!;

    const res = recordGameResults(
      t,
      profileId,
      { kind: "matching", activeMs: 45_000, results: [{ wordId: withCard.itemId, correct: true }, { wordId: noCard.id, correct: false }, { wordId: "unknown", correct: false }, { wordId: null, correct: true }] },
      clock,
    );
    expect(res).toEqual({ logged: 1, cardsAdded: 1, duplicate: false });
    expect(t.db.select().from(reviewLogs).where(eq(reviewLogs.source, "game")).all().map((l) => [l.cardId, l.rating])).toEqual([[withCard.id, 3]]);
    expect(t.db.select().from(reviewCards).where(eq(reviewCards.id, withCard.id)).get()!.due).toBe(withCard.due); // not rescheduled
    expect(t.db.select().from(reviewCards).where(and(eq(reviewCards.itemId, noCard.id), eq(reviewCards.createdFrom, "mistake"))).get()).toBeTruthy();
    expect(t.db.select().from(studySessions).get()).toMatchObject({ activity: "game", refType: "matching", activeMs: 45_000, localDate: "2026-11-26" });
  });

  it("the daily challenge is the same all day and is marked done once played", () => {
    const a = buildGame(t, "daily", 1, clock);
    clock.advance(3 * 3_600_000);
    const b = buildGame(t, "daily", 999, clock);
    expect(a).toEqual(b);
    expect(dailyChallengeDone(t, profileId, clock)).toBe(false);
    recordGameResults(t, profileId, { kind: "daily", activeMs: 60_000, results: [] }, clock);
    expect(dailyChallengeDone(t, profileId, clock)).toBe(true);
    clock.advance(24 * 3_600_000);
    expect(dailyChallengeDone(t, profileId, clock)).toBe(false);
  });
});
