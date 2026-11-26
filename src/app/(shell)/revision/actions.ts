"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logger";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import {
  CollectionError,
  addWordToList,
  createList,
  deleteList,
  removeWordFromList,
  searchPublishedWords,
  sendListToReview,
  toggleBookmark,
} from "@/server/services/collections";
import { ReviewError, rateReview, startReviewSession, type ReviewQueue } from "@/server/services/review";

/** Revision Server Actions (Next checks Origin vs Host). */

const profileId = () => getOrCreateActiveProfile(getDb().db, systemClock).id;

/** Start a session: introduces today's new words (within the daily allowance) and returns due cards. */
export async function startReviewAction(input: unknown): Promise<ReviewQueue | null> {
  const parsed = z.object({ includeNew: z.boolean().optional() }).safeParse(input ?? {});
  try {
    return startReviewSession(getDb(), profileId(), systemClock, { includeNew: parsed.success ? parsed.data.includeNew : true });
  } catch (err) {
    logger.error("starting a review session failed", { err });
    return null;
  }
}

const rateSchema = z.object({
  cardId: z.string().min(1).max(64),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  responseMs: z.int().min(0).nullable(),
  /** Once-only key, so a rating resent after a lost connection is applied once. */
  eventId: z.uuid().optional(),
});

export async function rateReviewAction(input: unknown): Promise<{ ok: true; due: number; next: Record<1 | 2 | 3 | 4, number>; duplicate: boolean } | { ok: false; retry?: true }> {
  const parsed = rateSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    const { cardId, rating, responseMs, eventId } = parsed.data;
    return { ok: true, ...rateReview(getDb(), profileId(), cardId, rating, responseMs, systemClock, { eventId }) };
  } catch (err) {
    if (err instanceof ReviewError) return { ok: false };
    logger.error("rating a review failed", { err });
    return { ok: false, retry: true }; // unexpected (e.g. database busy): the browser may try again
  }
}

/* ─────────────────────────────── bookmarks and word lists ─────────────────────────────── */

const entityId = z.string().min(1).max(64);

export async function toggleBookmarkAction(input: unknown): Promise<{ ok: true; bookmarked: boolean } | { ok: false }> {
  const parsed = z.object({ type: z.enum(["vocabulary", "question"]), id: entityId }).safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    return { ok: true, bookmarked: toggleBookmark(getDb(), profileId(), parsed.data.type, parsed.data.id, systemClock) };
  } catch (err) {
    if (!(err instanceof CollectionError)) logger.error("toggling a bookmark failed", { err });
    return { ok: false };
  }
}

type ListResult = { ok: true; added?: number } | { ok: false; error: "invalid" | "duplicate" | "not_found" | "failed" };

async function listAction(run: () => number | void): Promise<ListResult> {
  try {
    const n = run();
    refresh();
    return { ok: true, ...(typeof n === "number" ? { added: n } : {}) };
  } catch (err) {
    if (err instanceof CollectionError) return { ok: false, error: err.code };
    logger.error("word list action failed", { err });
    return { ok: false, error: "failed" };
  }
}

export async function createListAction(name: unknown): Promise<ListResult> {
  const parsed = z.string().max(200).safeParse(name);
  if (!parsed.success) return { ok: false, error: "invalid" };
  return listAction(() => void createList(getDb(), profileId(), parsed.data, systemClock));
}

export async function deleteListAction(listId: unknown): Promise<ListResult> {
  const parsed = entityId.safeParse(listId);
  if (!parsed.success) return { ok: false, error: "invalid" };
  return listAction(() => deleteList(getDb(), profileId(), parsed.data));
}

export async function addWordToListAction(input: unknown): Promise<ListResult> {
  const parsed = z.object({ listId: entityId, wordId: entityId }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  return listAction(() => addWordToList(getDb(), profileId(), parsed.data.listId, parsed.data.wordId, systemClock));
}

export async function removeWordFromListAction(input: unknown): Promise<ListResult> {
  const parsed = z.object({ listId: entityId, wordId: entityId }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  return listAction(() => removeWordFromList(getDb(), profileId(), parsed.data.listId, parsed.data.wordId));
}

export async function sendListToReviewAction(listId: unknown): Promise<ListResult> {
  const parsed = entityId.safeParse(listId);
  if (!parsed.success) return { ok: false, error: "invalid" };
  return listAction(() => sendListToReview(getDb(), profileId(), parsed.data, systemClock));
}

export async function searchWordsAction(query: unknown): Promise<{ id: string; hangul: string; meaningNe: string }[]> {
  const parsed = z.string().max(100).safeParse(query);
  return parsed.success ? searchPublishedWords(getDb(), parsed.data) : [];
}
