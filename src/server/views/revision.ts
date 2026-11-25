import "server-only";
import { systemClock, type Clock } from "../clock";
import { getDb, type DbHandle } from "../db/client";
import { countOpenMistakes } from "../repositories/learner-stats";
import { getOrCreateActiveProfile } from "../repositories/profile";
import { bookmarkedIds, getCollections } from "../services/collections";
import { reviewStats } from "../services/review";

/** View loader for the revision overview and the review session's start screen. */
export function getReviewOverview(handle: DbHandle = getDb(), clock: Clock = systemClock) {
  const profileId = getOrCreateActiveProfile(handle.db, clock).id;
  return { stats: reviewStats(handle, profileId, clock), mistakes: countOpenMistakes(handle.db, profileId) };
}

/** Bookmarks and word lists for the Lists page. */
export function getCollectionsView(handle: DbHandle = getDb(), clock: Clock = systemClock) {
  return getCollections(handle, getOrCreateActiveProfile(handle.db, clock).id);
}

/** Bookmarked ids of one type, for toggles on study and results screens. */
export function getBookmarkedIds(type: "vocabulary" | "question", handle: DbHandle = getDb(), clock: Clock = systemClock): Set<string> {
  return bookmarkedIds(handle.db, getOrCreateActiveProfile(handle.db, clock).id, type);
}
