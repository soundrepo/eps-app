import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { earnedBadges, levelFor, longestStreak, totalXp, type Activity, type BadgeKey } from "@/domain/progress/motivation";
import { streakDays } from "@/domain/progress/streak";
import { kathmanduLocalDate } from "@/lib/dates";
import type { Clock } from "../clock";
import type { AppDatabase, DbHandle } from "../db/client";
import { lessonProgress, profileAchievements, reviewCards, reviewLogs, studySessions, testAttempts } from "../db/schema";
import { activeDays, countMasteredWords } from "../repositories/learner-stats";

/**
 * Motivation figures derived from the learner's real history (nothing is typed in by hand):
 * XP from learning acts with daily caps, the level, streaks and badges. Badges are stored once
 * earned (with the date), so a word that later slips below "mastered" doesn't take one away.
 */

/** Every learning act, dated by its Kathmandu calendar day. */
export function activityLedger(db: AppDatabase, profileId: string): Activity[] {
  const reviews = db
    .select({ at: reviewLogs.reviewedAt })
    .from(reviewLogs)
    .innerJoin(reviewCards, eq(reviewCards.id, reviewLogs.cardId))
    .where(and(eq(reviewCards.profileId, profileId), eq(reviewLogs.source, "srs")))
    .all()
    .map((r) => ({ kind: "review" as const, localDate: kathmanduLocalDate(r.at) }));
  const games = db
    .select({ localDate: studySessions.localDate })
    .from(studySessions)
    .where(and(eq(studySessions.profileId, profileId), eq(studySessions.activity, "game")))
    .all()
    .map((g) => ({ kind: "game" as const, localDate: g.localDate }));
  const attempts = db
    .select({ kind: testAttempts.kind, at: testAttempts.submittedAt })
    .from(testAttempts)
    .where(and(eq(testAttempts.profileId, profileId), eq(testAttempts.status, "submitted")))
    .all()
    .map((a) => ({ kind: a.kind === "full_mock" ? ("full_mock" as const) : ("practice" as const), localDate: kathmanduLocalDate(a.at ?? 0) }));
  const lessons = db
    .select({ at: lessonProgress.updatedAt })
    .from(lessonProgress)
    .where(and(eq(lessonProgress.profileId, profileId), eq(lessonProgress.status, "done")))
    .all()
    .map((l) => ({ kind: "lesson" as const, localDate: kathmanduLocalDate(l.at) }));
  return [...reviews, ...games, ...attempts, ...lessons];
}

export interface MotivationSummary {
  xp: number;
  level: { level: number; current: number; next: number; percent: number };
  streak: number;
  longestStreak: number;
  badges: { key: BadgeKey; earnedAt: number }[];
}

export function motivationSummary(handle: DbHandle, profileId: string, clock: Clock): MotivationSummary {
  const { db } = handle;
  const now = clock.now();
  const ledger = activityLedger(db, profileId);
  const xp = totalXp(ledger);
  const days = activeDays(db, profileId);
  const reviewsDone = ledger.filter((a) => a.kind === "review").length;
  const mockScores = db
    .select({ score: testAttempts.scorePoints })
    .from(testAttempts)
    .where(and(eq(testAttempts.profileId, profileId), eq(testAttempts.status, "submitted"), eq(testAttempts.kind, "full_mock")))
    .orderBy(asc(testAttempts.submittedAt))
    .all()
    .map((a) => a.score ?? 0);
  const facts = { reviewsDone, fullMocks: mockScores.length, longestStreak: longestStreak(days), wordsMastered: countMasteredWords(db, profileId), mockScores };

  // Keep each badge once it is earned (idempotent: the primary key is profile + badge).
  for (const key of earnedBadges(facts)) {
    db.insert(profileAchievements).values({ profileId, achievementKey: key, earnedAt: now, context: { ...facts, mockScores: undefined } }).onConflictDoNothing().run();
  }
  const badges = db
    .select({ key: profileAchievements.achievementKey, earnedAt: profileAchievements.earnedAt })
    .from(profileAchievements)
    .where(eq(profileAchievements.profileId, profileId))
    .orderBy(asc(profileAchievements.earnedAt), sql`1`)
    .all() as { key: BadgeKey; earnedAt: number }[];

  return { xp, level: levelFor(xp), streak: streakDays(days, kathmanduLocalDate(now)), longestStreak: facts.longestStreak, badges };
}
