import "server-only";
import { and, count, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import {
  attemptItems,
  bookmarks,
  lessonProgress,
  lessons,
  mistakes,
  reviewCards,
  reviewLogs,
  studySessions,
  testAttempts,
} from "../db/schema";

/**
 * Read-only learner statistics for dashboard / revision / exam views. Every number comes from
 * recorded rows — when nothing is recorded the answer is 0 or empty, never an estimate.
 */

/** Stability (days) above which a card counts as "mastered" (see METRICS definitions). */
export const MASTERED_STABILITY_DAYS = 21;

export function countReviewsDue(db: AppDatabase, profileId: string, now: number): number {
  return (
    db
      .select({ n: count() })
      .from(reviewCards)
      .where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.suspended, false), lte(reviewCards.due, now)))
      .get()?.n ?? 0
  );
}

export function countMasteredWords(db: AppDatabase, profileId: string): number {
  return (
    db
      .select({ n: count() })
      .from(reviewCards)
      .where(
        and(
          eq(reviewCards.profileId, profileId),
          eq(reviewCards.itemType, "vocabulary"),
          // One card per word (Korean→Nepali), so a word is never counted twice.
          eq(reviewCards.direction, "ko_ne"),
          gte(reviewCards.stability, MASTERED_STABILITY_DAYS),
        ),
      )
      .get()?.n ?? 0
  );
}

export function countOpenMistakes(db: AppDatabase, profileId: string): number {
  return (
    db
      .select({ n: count() })
      .from(mistakes)
      .where(and(eq(mistakes.profileId, profileId), isNull(mistakes.resolvedAt)))
      .get()?.n ?? 0
  );
}

export function countBookmarks(db: AppDatabase, profileId: string): number {
  return db.select({ n: count() }).from(bookmarks).where(eq(bookmarks.profileId, profileId)).get()?.n ?? 0;
}

export function recentSubmittedAttempts(db: AppDatabase, profileId: string, limit: number) {
  return db
    .select({
      attemptId: testAttempts.id,
      takenAt: testAttempts.submittedAt,
      scorePoints: testAttempts.scorePoints,
      maxPoints: testAttempts.maxPoints,
    })
    .from(testAttempts)
    .where(and(eq(testAttempts.profileId, profileId), eq(testAttempts.status, "submitted")))
    .orderBy(desc(testAttempts.submittedAt))
    .limit(limit)
    .all()
    .reverse();
}

/** Active study minutes per Kathmandu day from `fromDate` (inclusive). */
export function minutesByDay(db: AppDatabase, profileId: string, fromDate: string): Map<string, number> {
  const rows = db
    .select({ day: studySessions.localDate, ms: sql<number>`sum(${studySessions.activeMs})` })
    .from(studySessions)
    .where(and(eq(studySessions.profileId, profileId), gte(studySessions.localDate, fromDate)))
    .groupBy(studySessions.localDate)
    .all();
  return new Map(rows.map((r) => [r.day, Math.round((r.ms ?? 0) / 60_000)]));
}

export function activeDays(db: AppDatabase, profileId: string): string[] {
  return db
    .selectDistinct({ day: studySessions.localDate })
    .from(studySessions)
    .where(eq(studySessions.profileId, profileId))
    .all()
    .map((r) => r.day);
}

/** The most recently touched unfinished lesson, for "continue where you left off". */
export function lastLessonInProgress(db: AppDatabase, profileId: string) {
  return (
    db
      .select({
        lessonId: lessons.id,
        titleKo: lessons.titleKo,
        titleNe: lessons.titleNe,
        percent: lessonProgress.percent,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(and(eq(lessonProgress.profileId, profileId), eq(lessonProgress.status, "in_progress"), eq(lessons.status, "published")))
      .orderBy(desc(lessonProgress.updatedAt))
      .limit(1)
      .get() ?? null
  );
}

export function progressTotals(db: AppDatabase, profileId: string) {
  const minutes = Math.round(
    (db.select({ ms: sql<number>`coalesce(sum(${studySessions.activeMs}), 0)` }).from(studySessions).where(eq(studySessions.profileId, profileId)).get()?.ms ?? 0) /
      60_000,
  );
  const reviewsDone =
    db
      .select({ n: count() })
      .from(reviewLogs)
      .innerJoin(reviewCards, eq(reviewCards.id, reviewLogs.cardId))
      .where(eq(reviewCards.profileId, profileId))
      .get()?.n ?? 0;
  const mocksTaken =
    db
      .select({ n: count() })
      .from(testAttempts)
      .where(and(eq(testAttempts.profileId, profileId), eq(testAttempts.status, "submitted"), eq(testAttempts.kind, "full_mock")))
      .get()?.n ?? 0;
  return { minutes, activeDays: activeDays(db, profileId).length, reviewsDone, mocksTaken };
}

/** Correct/total per section and per question family across submitted attempts. */
export function accuracyBreakdown(db: AppDatabase, profileId: string) {
  const rows = db
    .select({
      section: sql<string>`json_extract(${attemptItems.snapshot}, '$.section')`,
      family: sql<string>`json_extract(${attemptItems.snapshot}, '$.family')`,
      correct: sql<number>`sum(case when ${attemptItems.isCorrect} = 1 then 1 else 0 end)`,
      total: count(),
    })
    .from(attemptItems)
    .innerJoin(testAttempts, eq(testAttempts.id, attemptItems.attemptId))
    .where(and(eq(testAttempts.profileId, profileId), eq(testAttempts.status, "submitted")))
    .groupBy(sql`1, 2`)
    .all();
  return rows;
}

/** Vocabulary cards by learning state (mastered = stability ≥ MASTERED_STABILITY_DAYS). */
export function vocabularyStates(db: AppDatabase, profileId: string, publishedVocabulary: number) {
  const cards = db
    .select({
      learning: sql<number>`coalesce(sum(case when ${reviewCards.stability} < ${MASTERED_STABILITY_DAYS} then 1 else 0 end), 0)`,
      mastered: sql<number>`coalesce(sum(case when ${reviewCards.stability} >= ${MASTERED_STABILITY_DAYS} then 1 else 0 end), 0)`,
    })
    .from(reviewCards)
    .where(and(eq(reviewCards.profileId, profileId), eq(reviewCards.itemType, "vocabulary"), eq(reviewCards.direction, "ko_ne")))
    .get();
  const learning = cards?.learning ?? 0;
  const mastered = cards?.mastered ?? 0;
  return { new: Math.max(0, publishedVocabulary - learning - mastered), learning, mastered };
}

export function lessonProgressMap(db: AppDatabase, profileId: string): Map<string, { status: string; percent: number }> {
  const rows = db
    .select({ lessonId: lessonProgress.lessonId, status: lessonProgress.status, percent: lessonProgress.percent })
    .from(lessonProgress)
    .where(eq(lessonProgress.profileId, profileId))
    .all();
  return new Map(rows.map((r) => [r.lessonId, { status: r.status, percent: r.percent }]));
}
