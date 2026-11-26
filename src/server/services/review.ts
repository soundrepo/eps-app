import "server-only";
import { and, asc, count, eq, gte, inArray, lte } from "drizzle-orm";
import { REVISION } from "@/config/revision";
import { CARD_STATE, newCardState, previewRatings, rateCard, type CardState, type ReviewRating } from "@/domain/revision/scheduler";
import { kathmanduLocalDate } from "@/lib/dates";
import type { Clock } from "../clock";
import type { AppDatabase, DbHandle } from "../db/client";
import { contentSourceRefs, questionOptions, questions, reviewCards, reviewLogs, sourceDocuments, studySessions, vocabularyEntries } from "../db/schema";
import { uuidv7 } from "../ids";
import { claimClientEvent, pruneClientEvents } from "./client-events";

/**
 * Spaced-repetition review. Cards are per learner, per item and direction; the scheduler decides
 * when each is due. Only PUBLISHED items are ever shown. New vocabulary is introduced at most
 * `REVISION.newCardsPerDay` per Kathmandu day, Korean→Nepali first; the Nepali→Korean card joins
 * once the Korean→Nepali card has graduated to review. Questions answered wrongly in an exam
 * become review cards too (see `ensureMistakeCard`).
 */

export class ReviewError extends Error {
  constructor(readonly code: "not_found" | "invalid", message: string) {
    super(message);
    this.name = "ReviewError";
  }
}

/** Study time credited per review: the measured response time, capped so an idle tab can't inflate it. */
export const REVIEW_MAX_MS = 60_000;
const REVIEW_DEFAULT_MS = 8_000;

const startOfKathmanduDay = (now: number) => Date.parse(`${kathmanduLocalDate(now)}T00:00:00+05:45`);

type CardRow = typeof reviewCards.$inferSelect;
const stateOf = (r: CardRow): CardState => ({
  due: r.due,
  stability: r.stability,
  difficulty: r.difficulty,
  elapsedDays: r.elapsedDays,
  scheduledDays: r.scheduledDays,
  learningSteps: r.learningSteps,
  reps: r.reps,
  lapses: r.lapses,
  state: r.state,
  lastReview: r.lastReview,
});

/** Create a card if the learner doesn't have it yet (idempotent). Returns the card id. */
export function ensureCard(
  db: AppDatabase,
  input: { profileId: string; itemType: "vocabulary" | "question"; itemId: string; direction: "ko_ne" | "ne_ko" | "none"; createdFrom: "lesson" | "mistake" | "manual" },
  now: number,
): string {
  const existing = db
    .select({ id: reviewCards.id, suspended: reviewCards.suspended })
    .from(reviewCards)
    .where(and(eq(reviewCards.profileId, input.profileId), eq(reviewCards.itemType, input.itemType), eq(reviewCards.itemId, input.itemId), eq(reviewCards.direction, input.direction)))
    .get();
  if (existing) {
    if (existing.suspended) db.update(reviewCards).set({ suspended: false }).where(eq(reviewCards.id, existing.id)).run();
    return existing.id;
  }
  const id = uuidv7(now);
  db.insert(reviewCards).values({ id, ...input, ...newCardState(now), createdAt: now }).run();
  return id;
}

/** A question answered wrongly becomes (or is reactivated as) a review card. */
export function ensureMistakeCard(db: AppDatabase, profileId: string, questionId: string, now: number): string {
  return ensureCard(db, { profileId, itemType: "question", itemId: questionId, direction: "none", createdFrom: "mistake" }, now);
}

/** How many new vocabulary cards can still be introduced today, and how many words are waiting. */
export function newCardAllowance(handle: DbHandle, profileId: string, clock: Clock): { remaining: number; waiting: number } {
  const { db } = handle;
  const now = clock.now();
  const introduced =
    db
      .select({ n: count() })
      .from(reviewCards)
      .where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.itemType, "vocabulary"), eq(reviewCards.createdFrom, "lesson"), gte(reviewCards.createdAt, startOfKathmanduDay(now))))
      .get()?.n ?? 0;
  const remaining = Math.max(0, REVISION.newCardsPerDay - introduced);
  return { remaining, waiting: candidateNewCards(db, profileId, 1000).length };
}

/** Published words that still need a card: Korean→Nepali first, then Nepali→Korean after graduation. */
function candidateNewCards(db: AppDatabase, profileId: string, limit: number): { itemId: string; direction: "ko_ne" | "ne_ko" }[] {
  if (limit <= 0) return [];
  const cards = db
    .select({ itemId: reviewCards.itemId, direction: reviewCards.direction, state: reviewCards.state })
    .from(reviewCards)
    .where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.itemType, "vocabulary")))
    .all();
  const koNe = new Map(cards.filter((c) => c.direction === "ko_ne").map((c) => [c.itemId, c.state]));
  const neKo = new Set(cards.filter((c) => c.direction === "ne_ko").map((c) => c.itemId));
  const words = db
    .select({ id: vocabularyEntries.id })
    .from(vocabularyEntries)
    .where(eq(vocabularyEntries.status, "published"))
    .orderBy(asc(vocabularyEntries.sortOrder), asc(vocabularyEntries.id))
    .all();
  const out: { itemId: string; direction: "ko_ne" | "ne_ko" }[] = [];
  for (const w of words) {
    if (!koNe.has(w.id)) out.push({ itemId: w.id, direction: "ko_ne" });
    else if (koNe.get(w.id) === CARD_STATE.review && !neKo.has(w.id)) out.push({ itemId: w.id, direction: "ne_ko" });
    if (out.length >= limit) break;
  }
  return out;
}

/* ─────────────────────────────────────── queue ─────────────────────────────────────── */

export interface ReviewCardView {
  cardId: string;
  itemType: "vocabulary" | "question";
  direction: "ko_ne" | "ne_ko" | "none";
  isNew: boolean;
  fromMistake: boolean;
  /** When the card would be due again for each rating (epoch ms). */
  next: Record<ReviewRating, number>;
  vocabulary: { hangul: string; meaningNe: string; exampleKo: string | null; exampleNe: string | null; source: { documentId: string; pageFrom: number } | null } | null;
  question: {
    section: "reading" | "listening";
    stemKo: string;
    passageKo: string | null;
    transcriptKo: string | null;
    stemNe: string | null;
    options: { position: number; textKo: string | null; textNe: string | null }[];
    correctOption: number;
    explanationNe: string;
  } | null;
}

export interface ReviewQueue {
  cards: ReviewCardView[];
  dueTotal: number;
  introducedNow: number;
  serverNow: number;
}

function dueCards(db: AppDatabase, profileId: string, now: number, limit: number): CardRow[] {
  return db
    .select()
    .from(reviewCards)
    .where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.suspended, false), lte(reviewCards.due, now)))
    .orderBy(asc(reviewCards.due))
    .limit(limit)
    .all();
}

function toViews(db: AppDatabase, rows: readonly CardRow[], now: number): ReviewCardView[] {
  const vocabIds = rows.filter((r) => r.itemType === "vocabulary").map((r) => r.itemId);
  const questionIds = rows.filter((r) => r.itemType === "question").map((r) => r.itemId);
  const vocab = new Map(
    (vocabIds.length ? db.select().from(vocabularyEntries).where(and(inArray(vocabularyEntries.id, vocabIds), eq(vocabularyEntries.status, "published"))).all() : []).map((v) => [v.id, v]),
  );
  const refs = new Map<string, { documentId: string; pageFrom: number }>();
  if (vocabIds.length) {
    for (const r of db
      .select({ id: contentSourceRefs.entityId, documentId: contentSourceRefs.documentId, pageFrom: contentSourceRefs.pageFrom, note: contentSourceRefs.note })
      .from(contentSourceRefs)
      .innerJoin(sourceDocuments, eq(sourceDocuments.id, contentSourceRefs.documentId))
      .where(and(eq(contentSourceRefs.entityType, "vocabulary"), inArray(contentSourceRefs.entityId, vocabIds)))
      .all()) {
      if (r.note !== "vocab_index" && !refs.has(r.id)) refs.set(r.id, { documentId: r.documentId, pageFrom: r.pageFrom });
    }
  }
  const qs = new Map(
    (questionIds.length ? db.select().from(questions).where(and(inArray(questions.id, questionIds), eq(questions.status, "published"))).all() : []).map((q) => [q.id, q]),
  );
  const opts = questionIds.length ? db.select().from(questionOptions).where(inArray(questionOptions.questionId, questionIds)).all() : [];

  const out: ReviewCardView[] = [];
  for (const r of rows) {
    const base = {
      cardId: r.id,
      itemType: r.itemType as "vocabulary" | "question",
      direction: r.direction,
      isNew: r.state === CARD_STATE.new,
      fromMistake: r.createdFrom === "mistake",
      next: previewRatings(stateOf(r), now),
    };
    if (r.itemType === "vocabulary") {
      const v = vocab.get(r.itemId);
      if (!v) continue; // unpublished since the card was made: skip silently
      out.push({ ...base, vocabulary: { hangul: v.hangul, meaningNe: v.meaningNe, exampleKo: v.exampleKo, exampleNe: v.exampleNe, source: refs.get(v.id) ?? null }, question: null });
    } else if (r.itemType === "question") {
      const q = qs.get(r.itemId);
      if (!q) continue;
      out.push({
        ...base,
        vocabulary: null,
        question: {
          section: q.section,
          stemKo: q.stemKo,
          passageKo: q.passageKo,
          transcriptKo: q.transcriptKo,
          stemNe: q.stemNe,
          options: opts.filter((o) => o.questionId === q.id).sort((a, b) => a.position - b.position).map((o) => ({ position: o.position, textKo: o.textKo, textNe: o.textNe })),
          correctOption: q.correctOption,
          explanationNe: q.explanationNe,
        },
      });
    }
  }
  return out;
}

/**
 * Start a review session: introduce today's new cards (within the daily allowance), then return
 * every due card, oldest first. Reading the revision overview never creates cards; only this does.
 */
export function startReviewSession(handle: DbHandle, profileId: string, clock: Clock, options: { includeNew?: boolean } = {}): ReviewQueue {
  const { db } = handle;
  const now = clock.now();
  let introducedNow = 0;
  if (options.includeNew !== false) {
    const { remaining } = newCardAllowance(handle, profileId, clock);
    const fresh = candidateNewCards(db, profileId, remaining);
    db.transaction((tx) => {
      const t = tx as unknown as AppDatabase;
      for (const c of fresh) {
        ensureCard(t, { profileId, itemType: "vocabulary", itemId: c.itemId, direction: c.direction, createdFrom: "lesson" }, now);
        introducedNow++;
      }
    });
  }
  const rows = dueCards(db, profileId, now, REVISION.sessionSize);
  const dueTotal = db.select({ n: count() }).from(reviewCards).where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.suspended, false), lte(reviewCards.due, now))).get()?.n ?? 0;
  return { cards: toViews(db, rows, now), dueTotal, introducedNow, serverNow: now };
}

/** Record a rating: reschedule the card and log the review. */
/**
 * Rate a card. `eventId` (a once-only key from the browser) makes a resent rating harmless: the
 * second copy changes nothing and reports `duplicate`. A queued rating is scheduled from the time
 * it reaches the app (the server owns time).
 */
export function rateReview(
  handle: DbHandle,
  profileId: string,
  cardId: string,
  rating: ReviewRating,
  responseMs: number | null,
  clock: Clock,
  opts: { eventId?: string } = {},
): { due: number; next: Record<ReviewRating, number>; duplicate: boolean } {
  const { db } = handle;
  if (![1, 2, 3, 4].includes(rating)) throw new ReviewError("invalid", "rating must be 1–4");
  const now = clock.now();
  const row = db.select().from(reviewCards).where(and(eq(reviewCards.id, cardId), eq(reviewCards.profileId, profileId))).get();
  if (!row) throw new ReviewError("not_found", "card not found");
  const next = rateCard(stateOf(row), rating, now);
  const spent = responseMs === null ? REVIEW_DEFAULT_MS : Math.min(Math.max(0, Math.round(responseMs)), REVIEW_MAX_MS);
  const localDate = kathmanduLocalDate(now);
  const applied = db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    if (!claimClientEvent(t, profileId, opts.eventId, "review_rating", now)) return false;
    pruneClientEvents(t, now);
    t.update(reviewCards).set(next).where(eq(reviewCards.id, cardId)).run();
    // One "review" study session per Kathmandu day collects the time spent reviewing.
    const session = t
      .select({ id: studySessions.id, activeMs: studySessions.activeMs })
      .from(studySessions)
      .where(and(eq(studySessions.profileId, profileId), eq(studySessions.activity, "review"), eq(studySessions.localDate, localDate)))
      .get();
    if (session) t.update(studySessions).set({ activeMs: session.activeMs + spent, endedAt: now }).where(eq(studySessions.id, session.id)).run();
    else t.insert(studySessions).values({ id: uuidv7(now), profileId, activity: "review", startedAt: now - spent, endedAt: now, activeMs: spent, localDate }).run();
    t.insert(reviewLogs)
      .values({ id: uuidv7(now), cardId, rating, stateBefore: row.state, dueBefore: row.due, reviewedAt: now, responseMs: responseMs === null ? null : Math.min(Math.max(0, Math.round(responseMs)), 10 * 60_000), source: "srs" })
      .run();
    return true;
  });
  if (!applied) return { due: row.due, next: previewRatings(stateOf(row), now), duplicate: true };
  return { due: next.due, next: previewRatings(next, now), duplicate: false };
}

/** Review statistics for the revision overview and dashboard. */
export function reviewStats(handle: DbHandle, profileId: string, clock: Clock) {
  const { db } = handle;
  const now = clock.now();
  const rows = db.select({ state: reviewCards.state, stability: reviewCards.stability, due: reviewCards.due, suspended: reviewCards.suspended }).from(reviewCards).where(eq(reviewCards.profileId, profileId)).all();
  const active = rows.filter((r) => !r.suspended);
  const reviewedToday =
    db
      .select({ n: count() })
      .from(reviewLogs)
      .innerJoin(reviewCards, eq(reviewCards.id, reviewLogs.cardId))
      .where(and(eq(reviewCards.profileId, profileId), gte(reviewLogs.reviewedAt, startOfKathmanduDay(now))))
      .get()?.n ?? 0;
  return {
    due: active.filter((r) => r.due <= now).length,
    total: active.length,
    learning: active.filter((r) => r.state === CARD_STATE.learning || r.state === CARD_STATE.relearning).length,
    mastered: active.filter((r) => r.state === CARD_STATE.review && r.stability >= 21).length,
    reviewedToday,
    ...newCardAllowance(handle, profileId, clock),
  };
}
