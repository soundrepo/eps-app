import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { learnerProfiles, questions, reviewCards, vocabularyEntries } from "@/server/db/schema";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import {
  CollectionError,
  addWordToList,
  createList,
  deleteList,
  getCollections,
  removeWordFromList,
  searchPublishedWords,
  sendListToReview,
  toggleBookmark,
} from "@/server/services/collections";
import { ensureBaseData } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

/** Uses the original demo words and questions. */
const clock = fixedClock(Date.UTC(2026, 10, 26, 3, 15));
let t: ReturnType<typeof makeTestDb>;
let profileId: string;
let words: { id: string; hangul: string }[];

beforeEach(() => {
  t = makeTestDb();
  ensureBaseData(t.db, clock);
  profileId = getOrCreateActiveProfile(t.db, clock).id;
  words = t.db.select({ id: vocabularyEntries.id, hangul: vocabularyEntries.hangul }).from(vocabularyEntries).where(eq(vocabularyEntries.status, "published")).all();
});
afterEach(() => t.close());

describe("bookmarks", () => {
  it("toggles published words and questions, newest first", () => {
    const q = t.db.select({ id: questions.id }).from(questions).get()!;
    expect(toggleBookmark(t, profileId, "vocabulary", words[0].id, clock)).toBe(true);
    clock.advance(1000);
    expect(toggleBookmark(t, profileId, "vocabulary", words[1].id, clock)).toBe(true);
    expect(toggleBookmark(t, profileId, "question", q.id, clock)).toBe(true);
    const view = getCollections(t, profileId);
    expect(view.words.map((w) => w.id)).toEqual([words[1].id, words[0].id]);
    expect(view.questions.map((x) => x.id)).toEqual([q.id]);
    expect(toggleBookmark(t, profileId, "vocabulary", words[0].id, clock)).toBe(false);
    expect(getCollections(t, profileId).words).toHaveLength(1);
  });

  it("refuses unknown or unpublished items, and hides items that stop being published", () => {
    expect(() => toggleBookmark(t, profileId, "vocabulary", "nope", clock)).toThrow(CollectionError);
    toggleBookmark(t, profileId, "vocabulary", words[0].id, clock);
    t.db.update(vocabularyEntries).set({ status: "archived" }).where(eq(vocabularyEntries.id, words[0].id)).run();
    expect(getCollections(t, profileId).words).toEqual([]);
  });
});

describe("word lists", () => {
  it("creates lists, refuses duplicates, adds and removes words", () => {
    const id = createList(t, profileId, "  कारखाना  ", clock);
    expect(() => createList(t, profileId, "कारखाना", clock)).toThrow(expect.objectContaining({ code: "duplicate" }));
    expect(() => createList(t, profileId, "   ", clock)).toThrow(expect.objectContaining({ code: "invalid" }));
    addWordToList(t, profileId, id, words[0].id, clock);
    addWordToList(t, profileId, id, words[0].id, clock); // idempotent
    addWordToList(t, profileId, id, words[1].id, clock);
    expect(getCollections(t, profileId).lists).toEqual([{ id, name: "कारखाना", words: expect.arrayContaining([expect.objectContaining({ id: words[0].id }), expect.objectContaining({ id: words[1].id })]) }]);
    removeWordFromList(t, profileId, id, words[0].id);
    expect(getCollections(t, profileId).lists[0].words.map((w) => w.id)).toEqual([words[1].id]);
    deleteList(t, profileId, id);
    expect(getCollections(t, profileId).lists).toEqual([]);
  });

  it("belongs to its owner only", () => {
    const id = createList(t, profileId, "मेरो", clock);
    t.db.insert(learnerProfiles).values({ id: "other", displayName: "", createdAt: clock.now(), updatedAt: clock.now() }).run();
    expect(() => addWordToList(t, "other", id, words[0].id, clock)).toThrow(expect.objectContaining({ code: "not_found" }));
    expect(() => deleteList(t, "other", id)).toThrow(CollectionError);
  });

  it("sends a list to review, counting only cards that are new", () => {
    const id = createList(t, profileId, "दोहोर्‍याउने", clock);
    for (const w of words.slice(0, 3)) addWordToList(t, profileId, id, w.id, clock);
    expect(sendListToReview(t, profileId, id, clock)).toBe(3);
    expect(sendListToReview(t, profileId, id, clock)).toBe(0);
    const cards = t.db.select().from(reviewCards).where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.createdFrom, "manual"))).all();
    expect(cards.map((c) => c.direction)).toEqual(["ko_ne", "ko_ne", "ko_ne"]);
  });

  it("finds published words by Hangul (spaces ignored) or Nepali meaning", () => {
    const target = t.db.select().from(vocabularyEntries).where(eq(vocabularyEntries.id, words[0].id)).get()!;
    expect(searchPublishedWords(t, target.hangul).map((w) => w.id)).toContain(target.id);
    expect(searchPublishedWords(t, target.meaningNe.slice(0, 3)).map((w) => w.id)).toContain(target.id);
    expect(searchPublishedWords(t, "   ")).toEqual([]);
  });
});
