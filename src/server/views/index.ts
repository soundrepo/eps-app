import "server-only";
import {
  DEMO_DIALOGUES,
  DEMO_GRAMMAR,
  DEMO_LEARNING_PATH,
  DEMO_LESSONS,
  DEMO_TOPICS,
  DEMO_VOCABULARY,
} from "@/demo/content";
import { buildDemoDashboard, buildDemoProgress } from "@/demo/learner";
import { buildDemoStudio } from "@/demo/studio";
import type {
  Collection,
  DialogueView,
  GrammarPatternView,
  LearningPartView,
  LessonView,
  TopicView,
  VocabItemView,
} from "@/domain/views/content";
import type { ExamCentreView } from "@/domain/views/exam";
import type { DashboardView, ProgressView, RevisionView } from "@/domain/views/learner";
import type { StudioView } from "@/domain/views/studio";
import { kathmanduLocalDate } from "@/lib/dates";
import { systemClock, type Clock } from "../clock";

/**
 * View loaders: the only place pages get screen data from.
 *
 * Phase 2 status — no content or learner tables exist yet (they arrive in Phase 3), so:
 *  - learning content returns the clearly labelled DEMO fixtures (origin: "demo");
 *  - learner/exam/studio views return the honest empty "live" state, plus a demo variant that
 *    pages show only under an explicit "डेमो पूर्वावलोकन" switch.
 * When the repositories land, these functions switch to real queries without the screens changing.
 */

export type ViewMode = "live" | "demo";

/** Parse the `?preview=demo` switch used by the dashboard, progress and studio pages. */
export function viewModeFrom(preview: string | string[] | undefined): ViewMode {
  return preview === "demo" ? "demo" : "live";
}

const DAY = 24 * 60 * 60 * 1000;

function emptyWeek(now: number) {
  return Array.from({ length: 7 }, (_, i) => ({ localDate: kathmanduLocalDate(now - (6 - i) * DAY), minutes: 0 }));
}

export function getDashboardView(mode: ViewMode, clock: Clock = systemClock): DashboardView {
  const now = clock.now();
  if (mode === "demo") return buildDemoDashboard(now);
  return {
    origin: "live",
    learnerName: null,
    continueLesson: null,
    plan: [],
    streakDays: 0,
    reviewsDue: 0,
    wordsMastered: 0,
    weeklyActivity: emptyWeek(now),
    recentScores: [],
    weakAreas: [],
    examDate: null,
  };
}

export function getProgressView(mode: ViewMode, clock: Clock = systemClock): ProgressView {
  if (mode === "demo") return buildDemoProgress(clock.now());
  return {
    origin: "live",
    totals: { minutes: 0, activeDays: 0, reviewsDone: 0, mocksTaken: 0 },
    weeklyMinutes: [],
    scoreHistory: [],
    sectionAccuracy: [],
    familyAccuracy: [],
    vocabulary: { new: 0, learning: 0, mastered: 0 },
  };
}

export function getStudioView(mode: ViewMode, clock: Clock = systemClock): StudioView {
  if (mode === "demo") return buildDemoStudio(clock.now());
  return { origin: "live", documents: [], reviewQueue: [] };
}

export function getRevisionView(): RevisionView {
  return { origin: "live", dueToday: 0, mistakes: 0, bookmarks: 0 };
}

export function getExamCentreView(): ExamCentreView {
  return { bank: { reading: 0, listening: 0, mistakes: 0 }, history: [] };
}

export function getLearningPath(): Collection<LearningPartView> {
  return { origin: "demo", items: DEMO_LEARNING_PATH };
}

export function getLesson(lessonId: string): (LessonView & { origin: "demo" }) | null {
  const lesson = DEMO_LESSONS.find((l) => l.id === lessonId && l.available);
  return lesson ? { ...lesson, origin: "demo" } : null;
}

export function listLessonIds(): string[] {
  return DEMO_LESSONS.filter((l) => l.available).map((l) => l.id);
}

export function getVocabulary(): Collection<VocabItemView> & { topics: readonly TopicView[] } {
  return { origin: "demo", items: DEMO_VOCABULARY, topics: DEMO_TOPICS };
}

export function getGrammar(): Collection<GrammarPatternView> {
  return { origin: "demo", items: DEMO_GRAMMAR };
}

export function getDialogues(): Collection<DialogueView> {
  return { origin: "demo", items: DEMO_DIALOGUES };
}
