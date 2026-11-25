import "server-only";
import { and, asc, count, desc, eq, inArray, like, or } from "drizzle-orm";
import type { Clock } from "../clock";
import type { AppDatabase, DbHandle } from "../db/client";
import { bookmarks, questions, reviewCards, vocabularyEntries, wordListItems, wordLists } from "../db/schema";
import { uuidv7 } from "../ids";
import { ensureCard } from "./review";

/**
 * Learner collections: bookmarks (words and questions) and personal word lists. A list can be
 * sent into spaced-repetition review as manual cards. Only published content can be added, and
 * only published content is ever listed back to the learner.
 */

export class CollectionError extends Error {
  constructor(readonly code: "not_found" | "invalid" | "duplicate", message: string) {
    super(message);
    this.name = "CollectionError";
  }
}

export type BookmarkType = "vocabulary" | "question";

function isPublished(db: AppDatabase, type: BookmarkType, id: string): boolean {
  const table = type === "vocabulary" ? vocabularyEntries : questions;
  return !!db.select({ id: table.id }).from(table).where(and(eq(table.id, id), eq(table.status, "published"))).get();
}

/** Toggle a bookmark; returns whether the item is now bookmarked. */
export function toggleBookmark(handle: DbHandle, profileId: string, type: BookmarkType, entityId: string, clock: Clock): boolean {
  const { db } = handle;
  const existing = db
    .select({ id: bookmarks.id })
    .from(bookmarks)
    .where(and(eq(bookmarks.profileId, profileId), eq(bookmarks.entityType, type), eq(bookmarks.entityId, entityId)))
    .get();
  if (existing) {
    db.delete(bookmarks).where(eq(bookmarks.id, existing.id)).run();
    return false;
  }
  if (!isPublished(db, type, entityId)) throw new CollectionError("not_found", "item not available");
  db.insert(bookmarks).values({ id: uuidv7(clock.now()), profileId, entityType: type, entityId, createdAt: clock.now() }).run();
  return true;
}

/** Ids the learner has bookmarked, for showing the toggle state. */
export function bookmarkedIds(db: AppDatabase, profileId: string, type: BookmarkType): Set<string> {
  return new Set(
    db
      .select({ id: bookmarks.entityId })
      .from(bookmarks)
      .where(and(eq(bookmarks.profileId, profileId), eq(bookmarks.entityType, type)))
      .all()
      .map((b) => b.id),
  );
}

export interface CollectionsView {
  words: { id: string; hangul: string; meaningNe: string }[];
  questions: { id: string; stemKo: string; passageKo: string | null; section: "reading" | "listening" }[];
  lists: { id: string; name: string; words: { id: string; hangul: string; meaningNe: string }[] }[];
}

export function getCollections(handle: DbHandle, profileId: string): CollectionsView {
  const { db } = handle;
  const marks = db.select().from(bookmarks).where(eq(bookmarks.profileId, profileId)).orderBy(desc(bookmarks.createdAt)).all();
  const wordIds = marks.filter((m) => m.entityType === "vocabulary").map((m) => m.entityId);
  const questionIds = marks.filter((m) => m.entityType === "question").map((m) => m.entityId);
  const words = wordIds.length
    ? db.select({ id: vocabularyEntries.id, hangul: vocabularyEntries.hangul, meaningNe: vocabularyEntries.meaningNe }).from(vocabularyEntries).where(and(inArray(vocabularyEntries.id, wordIds), eq(vocabularyEntries.status, "published"))).all()
    : [];
  const qs = questionIds.length
    ? db.select({ id: questions.id, stemKo: questions.stemKo, passageKo: questions.passageKo, section: questions.section }).from(questions).where(and(inArray(questions.id, questionIds), eq(questions.status, "published"))).all()
    : [];
  const order = (ids: string[]) => <T extends { id: string }>(a: T, b: T) => ids.indexOf(a.id) - ids.indexOf(b.id);
  const lists = db.select().from(wordLists).where(eq(wordLists.profileId, profileId)).orderBy(asc(wordLists.createdAt)).all();
  const items = lists.length
    ? db
        .select({ listId: wordListItems.listId, id: vocabularyEntries.id, hangul: vocabularyEntries.hangul, meaningNe: vocabularyEntries.meaningNe })
        .from(wordListItems)
        .innerJoin(vocabularyEntries, eq(vocabularyEntries.id, wordListItems.vocabularyId))
        .where(and(inArray(wordListItems.listId, lists.map((l) => l.id)), eq(vocabularyEntries.status, "published")))
        .orderBy(asc(wordListItems.addedAt))
        .all()
    : [];
  return {
    words: words.sort(order(wordIds)),
    questions: qs.sort(order(questionIds)),
    lists: lists.map((l) => ({ id: l.id, name: l.name, words: items.filter((i) => i.listId === l.id).map(({ id, hangul, meaningNe }) => ({ id, hangul, meaningNe })) })),
  };
}

const MAX_LISTS = 50;
const MAX_LIST_WORDS = 500;

function ownList(db: AppDatabase, profileId: string, listId: string) {
  const list = db.select().from(wordLists).where(and(eq(wordLists.id, listId), eq(wordLists.profileId, profileId))).get();
  if (!list) throw new CollectionError("not_found", "list not found");
  return list;
}

export function createList(handle: DbHandle, profileId: string, name: string, clock: Clock): string {
  const clean = name.normalize("NFC").trim().slice(0, 60);
  if (!clean) throw new CollectionError("invalid", "name required");
  const { db } = handle;
  const n = db.select({ n: count() }).from(wordLists).where(eq(wordLists.profileId, profileId)).get()?.n ?? 0;
  if (n >= MAX_LISTS) throw new CollectionError("invalid", "too many lists");
  if (db.select({ id: wordLists.id }).from(wordLists).where(and(eq(wordLists.profileId, profileId), eq(wordLists.name, clean))).get()) {
    throw new CollectionError("duplicate", "a list with this name exists");
  }
  const id = uuidv7(clock.now());
  db.insert(wordLists).values({ id, profileId, name: clean, createdAt: clock.now() }).run();
  return id;
}

export function deleteList(handle: DbHandle, profileId: string, listId: string): void {
  ownList(handle.db, profileId, listId);
  handle.db.delete(wordLists).where(eq(wordLists.id, listId)).run();
}

export function addWordToList(handle: DbHandle, profileId: string, listId: string, vocabularyId: string, clock: Clock): void {
  const { db } = handle;
  ownList(db, profileId, listId);
  if (!isPublished(db, "vocabulary", vocabularyId)) throw new CollectionError("not_found", "word not available");
  const n = db.select({ n: count() }).from(wordListItems).where(eq(wordListItems.listId, listId)).get()?.n ?? 0;
  if (n >= MAX_LIST_WORDS) throw new CollectionError("invalid", "list is full");
  db.insert(wordListItems).values({ listId, vocabularyId, addedAt: clock.now() }).onConflictDoNothing().run();
}

export function removeWordFromList(handle: DbHandle, profileId: string, listId: string, vocabularyId: string): void {
  ownList(handle.db, profileId, listId);
  handle.db.delete(wordListItems).where(and(eq(wordListItems.listId, listId), eq(wordListItems.vocabularyId, vocabularyId))).run();
}

/** Put every word of a list into review (manual cards, Korean→Nepali). Returns cards added. */
export function sendListToReview(handle: DbHandle, profileId: string, listId: string, clock: Clock): number {
  const { db } = handle;
  ownList(db, profileId, listId);
  const now = clock.now();
  const words = db
    .select({ id: vocabularyEntries.id })
    .from(wordListItems)
    .innerJoin(vocabularyEntries, eq(vocabularyEntries.id, wordListItems.vocabularyId))
    .where(and(eq(wordListItems.listId, listId), eq(vocabularyEntries.status, "published")))
    .all();
  const existing = new Set(
    words.length
      ? db
          .select({ itemId: reviewCards.itemId })
          .from(reviewCards)
          .where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.itemType, "vocabulary"), eq(reviewCards.direction, "ko_ne"), inArray(reviewCards.itemId, words.map((w) => w.id))))
          .all()
          .map((c) => c.itemId)
      : [],
  );
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    for (const w of words) ensureCard(t, { profileId, itemType: "vocabulary", itemId: w.id, direction: "ko_ne", createdFrom: "manual" }, now);
  });
  return words.filter((w) => !existing.has(w.id)).length;
}

/** Published words matching a Hangul or Nepali query (for adding to lists). */
export function searchPublishedWords(handle: DbHandle, query: string, limit = 12) {
  const q = query.normalize("NFC").trim().slice(0, 40);
  if (!q) return [];
  return handle.db
    .select({ id: vocabularyEntries.id, hangul: vocabularyEntries.hangul, meaningNe: vocabularyEntries.meaningNe })
    .from(vocabularyEntries)
    .where(and(eq(vocabularyEntries.status, "published"), or(like(vocabularyEntries.hangulSearch, `%${q.replace(/\s+/g, "")}%`), like(vocabularyEntries.meaningNe, `%${q}%`))))
    .orderBy(asc(vocabularyEntries.hangulSearch))
    .limit(limit)
    .all();
}
