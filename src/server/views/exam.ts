import "server-only";
import { asc, eq } from "drizzle-orm";
import { systemClock, type Clock } from "../clock";
import { getDb, type DbHandle } from "../db/client";
import { chapters, lessons, questions } from "../db/schema";
import { getOrCreateActiveProfile } from "../repositories/profile";
import { activeAttempts, getAttemptResult, getAttemptView, type AttemptResult, type AttemptView } from "../services/exam-engine";

/** View loaders for the exam screen, results and the practice choices on the exam centre. */

export function getAttemptScreen(attemptId: string, handle: DbHandle = getDb(), clock: Clock = systemClock): AttemptView | null {
  try {
    return getAttemptView(handle, attemptId, getOrCreateActiveProfile(handle.db, clock).id, clock);
  } catch {
    return null;
  }
}

export function getResultScreen(attemptId: string, handle: DbHandle = getDb(), clock: Clock = systemClock): AttemptResult | null {
  return getAttemptResult(handle, attemptId, getOrCreateActiveProfile(handle.db, clock).id);
}

export interface ExamStartView {
  active: { id: string; kind: string; mode: string; startedAt: number }[];
  /** Published lessons that have published questions (for lesson practice). */
  lessonsWithQuestions: { id: string; titleKo: string; titleNe: string; questions: number }[];
}

export function getExamStartView(handle: DbHandle = getDb(), clock: Clock = systemClock): ExamStartView {
  const { db } = handle;
  const profileId = getOrCreateActiveProfile(db, clock).id;
  const counts = new Map<string, number>();
  for (const q of db.select({ lessonId: questions.lessonId }).from(questions).where(eq(questions.status, "published")).all()) {
    if (q.lessonId) counts.set(q.lessonId, (counts.get(q.lessonId) ?? 0) + 1);
  }
  const published = db
    .select({ id: lessons.id, titleKo: lessons.titleKo, titleNe: lessons.titleNe })
    .from(lessons)
    .innerJoin(chapters, eq(chapters.id, lessons.chapterId))
    .where(eq(lessons.status, "published"))
    .orderBy(asc(chapters.sortOrder), asc(lessons.sortOrder))
    .all();
  return {
    active: activeAttempts(handle, profileId),
    lessonsWithQuestions: published.filter((l) => counts.has(l.id)).map((l) => ({ ...l, questions: counts.get(l.id)! })),
  };
}
