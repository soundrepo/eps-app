/**
 * DEMO LEARNER DATA — invented numbers that show how the dashboard and progress screens look
 * once a learner has history. Only ever rendered under an explicit "डेमो पूर्वावलोकन" switch with
 * a banner saying it is not the learner's real progress. Never stored.
 */
import type { DashboardView, ProgressView } from "@/domain/views/learner";
import { kathmanduLocalDate } from "@/lib/dates";
import { DEMO_LESSONS } from "./content";

const DAY = 24 * 60 * 60 * 1000;

function lastDays(now: number, minutes: readonly number[]) {
  return minutes.map((m, i) => ({
    localDate: kathmanduLocalDate(now - (minutes.length - 1 - i) * DAY),
    minutes: m,
  }));
}

export function buildDemoDashboard(now: number): DashboardView {
  const lesson = DEMO_LESSONS[0];
  return {
    origin: "demo",
    learnerName: null,
    continueLesson: {
      lessonId: lesson.id,
      titleKo: lesson.titleKo,
      titleNe: lesson.titleNe,
      progressPercent: lesson.progressPercent,
    },
    plan: [
      { key: "reviews", done: 12, target: 20 },
      { key: "lesson", done: 0, target: 1 },
      { key: "minutes", done: 18, target: 30 },
    ],
    streakDays: 6,
    reviewsDue: 20,
    wordsMastered: 124,
    weeklyActivity: lastDays(now, [25, 40, 0, 15, 35, 30, 18]),
    recentScores: [
      { attemptId: "demo-a3", takenAt: now - 16 * DAY, scorePoints: 6250, maxPoints: 10_000 },
      { attemptId: "demo-a4", takenAt: now - 9 * DAY, scorePoints: 7000, maxPoints: 10_000 },
      { attemptId: "demo-a5", takenAt: now - 2 * DAY, scorePoints: 7750, maxPoints: 10_000 },
    ],
    weakAreas: [
      { key: "sound_number", section: "listening", correct: 9, total: 20 },
      { key: "short_story", section: "listening", correct: 11, total: 20 },
      { key: "practical_info", section: "reading", correct: 13, total: 20 },
    ],
    examDate: kathmanduLocalDate(now + 42 * DAY),
    motivation: {
      xp: 1240,
      level: 5,
      levelStart: 1000,
      levelNext: 1500,
      levelPercent: 48,
      longestStreak: 9,
      badges: [
        { key: "first_review", earnedAt: now - 30 * DAY },
        { key: "first_mock", earnedAt: now - 16 * DAY },
        { key: "streak_7", earnedAt: now - 8 * DAY },
        { key: "words_25", earnedAt: now - 12 * DAY },
        { key: "words_100", earnedAt: now - 3 * DAY },
        { key: "mock_improved", earnedAt: now - 2 * DAY },
      ],
    },
    recommendations: [
      { key: "reviews_due", href: "/revision/flashcards" },
      { key: "weak_family", family: "sound_number", section: "listening", href: "/exam" },
      { key: "start_lesson", href: `/study/lessons/${lesson.id}` },
    ],
  };
}

export function buildDemoProgress(now: number): ProgressView {
  const weekly = [95, 140, 120, 60, 180, 210, 165, 163];
  return {
    origin: "demo",
    totals: { minutes: 1133, activeDays: 31, reviewsDone: 842, mocksTaken: 5 },
    weeklyMinutes: weekly.map((minutes, i) => ({
      weekStart: kathmanduLocalDate(now - (weekly.length - 1 - i) * 7 * DAY - 6 * DAY),
      minutes,
    })),
    scoreHistory: [5500, 6250, 6000, 7000, 7750].map((scorePoints, i) => ({
      attemptId: `demo-a${i + 1}`,
      takenAt: now - (4 - i) * 7 * DAY - 2 * DAY,
      scorePoints,
      maxPoints: 10_000,
    })),
    sectionAccuracy: [
      { key: "reading", correct: 74, total: 100 },
      { key: "listening", correct: 61, total: 100 },
    ],
    familyAccuracy: [
      { key: "picture_description", section: "reading", correct: 18, total: 20 },
      { key: "vocab_grammar", section: "reading", correct: 22, total: 30 },
      { key: "practical_info", section: "reading", correct: 13, total: 20 },
      { key: "comprehension", section: "reading", correct: 21, total: 30 },
      { key: "sound_number", section: "listening", correct: 9, total: 20 },
      { key: "visual_prompt", section: "listening", correct: 22, total: 30 },
      { key: "conversation", section: "listening", correct: 19, total: 30 },
      { key: "short_story", section: "listening", correct: 11, total: 20 },
    ],
    vocabulary: { new: 310, learning: 186, mastered: 124 },
  };
}
