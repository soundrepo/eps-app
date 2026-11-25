import type { SectionKey } from "@/config/exam-presets";
import type { BadgeKey, Recommendation } from "@/domain/progress/motivation";
import type { DataOrigin } from "./content";

/** View models for learner-data screens (dashboard, progress, revision). */

export type QuestionFamily =
  | "picture_description"
  | "vocab_grammar"
  | "practical_info"
  | "comprehension"
  | "sound_number"
  | "visual_prompt"
  | "conversation"
  | "short_story";

export interface DailyMinutes {
  /** Kathmandu calendar day, YYYY-MM-DD */
  localDate: string;
  minutes: number;
}

export interface ScorePoint {
  attemptId: string;
  takenAt: number;
  /** integer hundredths */
  scorePoints: number;
  maxPoints: number;
}

export interface AccuracyRow {
  key: string;
  correct: number;
  total: number;
}

export interface FamilyAccuracy extends AccuracyRow {
  key: QuestionFamily;
  section: SectionKey;
}

export interface PlanItem {
  key: "reviews" | "lesson" | "minutes";
  done: number;
  target: number;
}

export interface DashboardView {
  origin: DataOrigin;
  learnerName: string | null;
  continueLesson: { lessonId: string; titleKo: string; titleNe: string; progressPercent: number } | null;
  plan: readonly PlanItem[];
  streakDays: number;
  reviewsDue: number;
  wordsMastered: number;
  /** Last 7 Kathmandu days, oldest first, today last. */
  weeklyActivity: readonly DailyMinutes[];
  recentScores: readonly ScorePoint[];
  weakAreas: readonly FamilyAccuracy[];
  /** "YYYY-MM-DD" exam day if the learner set one. */
  examDate: string | null;
  motivation: MotivationView;
  recommendations: readonly Recommendation[];
}

export interface MotivationView {
  xp: number;
  level: number;
  /** XP at the start of this level and needed for the next one. */
  levelStart: number;
  levelNext: number;
  levelPercent: number;
  longestStreak: number;
  badges: readonly { key: BadgeKey; earnedAt: number }[];
}

export interface WeeklyMinutes {
  /** Kathmandu calendar day the week starts on, YYYY-MM-DD */
  weekStart: string;
  minutes: number;
}

export interface ProgressView {
  origin: DataOrigin;
  totals: { minutes: number; activeDays: number; reviewsDone: number; mocksTaken: number };
  weeklyMinutes: readonly WeeklyMinutes[];
  scoreHistory: readonly ScorePoint[];
  sectionAccuracy: readonly (AccuracyRow & { key: SectionKey })[];
  familyAccuracy: readonly FamilyAccuracy[];
  vocabulary: { new: number; learning: number; mastered: number };
}

export interface RevisionView {
  origin: DataOrigin;
  dueToday: number;
  mistakes: number;
  bookmarks: number;
}

/** True when a learner view has no recorded activity at all. */
export function isDashboardEmpty(view: DashboardView): boolean {
  return (
    view.continueLesson === null &&
    view.recentScores.length === 0 &&
    view.streakDays === 0 &&
    view.weeklyActivity.every((d) => d.minutes === 0)
  );
}

export function isProgressEmpty(view: ProgressView): boolean {
  const { minutes, activeDays, reviewsDone, mocksTaken } = view.totals;
  return minutes + activeDays + reviewsDone + mocksTaken === 0;
}
