import "server-only";
import { recommend } from "@/domain/progress/motivation";
import { auditContentIntegrity } from "../services/integrity";
import { motivationSummary } from "../services/motivation";
import { reviewStats } from "../services/review";
import { bookmarkedIds } from "../services/collections";
import { count, eq } from "drizzle-orm";
import { buildDemoDashboard, buildDemoProgress } from "@/demo/learner";
import { buildDemoStudio } from "@/demo/studio";
import type { ContentOrigin, QuestionFamily, Section } from "@/domain/model/enums";
import type {
  Collection,
  DataOrigin,
  DialogueView,
  GrammarPatternView,
  LearningPartKey,
  LearningPartView,
  LessonView,
  SourceRefView,
  TopicView,
  VocabItemView,
} from "@/domain/views/content";
import type { ExamCentreView } from "@/domain/views/exam";
import type { DashboardView, FamilyAccuracy, ProgressView, RevisionView } from "@/domain/views/learner";
import type { StudioView } from "@/domain/views/studio";
import { kathmanduLocalDate } from "@/lib/dates";
import { systemClock, type Clock } from "../clock";
import { getDb, type DbHandle } from "../db/client";
import { vocabularyEntries } from "../db/schema";
import * as content from "../repositories/content";
import { countPublishedQuestions } from "../repositories/exam-config";
import * as stats from "../repositories/learner-stats";
import { META, getMeta } from "../repositories/meta";
import { getOrCreateActiveProfile } from "../repositories/profile";
import * as studio from "../repositories/studio";

/**
 * View loaders: the only place pages get screen data from. They read the database through the
 * repositories and map rows to the typed view models the screens render.
 *
 * Callers must have opted out of prerendering first (`await connection()` inside <Suspense>),
 * because better-sqlite3 queries are synchronous.
 */

export type ViewMode = "live" | "demo";

/** Parse the `?preview=demo` switch used by the dashboard, progress and studio pages. */
export function viewModeFrom(preview: string | string[] | undefined): ViewMode {
  return preview === "demo" ? "demo" : "live";
}

const DAY = 24 * 60 * 60 * 1000;

interface Deps {
  handle?: DbHandle;
  clock?: Clock;
}
const deps = (d: Deps = {}) => ({ db: (d.handle ?? getDb()).db, clock: d.clock ?? systemClock });

/** "demo" when everything shown is demo content; otherwise "live". */
function collectionOrigin(origins: readonly ContentOrigin[]): DataOrigin {
  return origins.length > 0 && origins.every((o) => o === "demo") ? "demo" : "live";
}

function firstRef(refs: readonly content.SourceRefRow[], id: string): SourceRefView | null {
  const r = refs.find((x) => x.entityId === id);
  return r ? { documentId: r.documentId, documentTitle: r.documentTitle, pageFrom: r.pageFrom, pageTo: r.pageTo ?? undefined } : null;
}

export interface SettingsView {
  profile: { displayName: string; dailyGoalMinutes: number; examDate: string; targetSector: string };
  studyPreferences: { translationDefault: boolean; romanization: boolean };
  demoCounts: { vocabulary: number; grammar: number; dialogues: number; lessons: number; questions: number };
  lastBackupAt: number | null;
}

export function getSettingsView(d?: Deps): SettingsView {
  const { db, clock } = deps(d);
  const profile = getOrCreateActiveProfile(db, clock);
  const demo = content.countByOrigin(db, "demo");
  const lastBackup = getMeta(db, META.lastBackupAt);
  return {
    profile: {
      displayName: profile.displayName ?? "",
      dailyGoalMinutes: profile.dailyGoalMinutes,
      examDate: profile.examDate ?? "",
      targetSector: profile.targetSector ?? "",
    },
    studyPreferences: profile.studyPreferences,
    demoCounts: {
      vocabulary: demo.vocabulary,
      grammar: demo.grammar,
      dialogues: demo.dialogues,
      lessons: demo.lessons,
      questions: demo.questions,
    },
    lastBackupAt: lastBackup ? Number(lastBackup) : null,
  };
}

/** The learner's study defaults (translation visible, romanization) for study screens. */
export function getStudyPreferences(d?: Deps): { translationDefault: boolean; romanization: boolean } {
  const { db, clock } = deps(d);
  return getOrCreateActiveProfile(db, clock).studyPreferences;
}

/* ───────────────────────────────── content ───────────────────────────────── */

function toVocabViews(db: DbHandle["db"], rows: readonly content.VocabularyRow[]): VocabItemView[] {
  const refs = content.listSourceRefs(db, "vocabulary", rows.map((r) => r.id));
  return rows.map((r) => ({
    id: r.id,
    hangul: r.hangul,
    meaningNe: r.meaningNe,
    partOfSpeech: r.partOfSpeech,
    topicId: r.topicId ?? "",
    exampleKo: r.exampleKo ?? undefined,
    exampleNe: r.exampleNe ?? undefined,
    source: firstRef(refs, r.id),
    origin: r.origin,
  }));
}

function toGrammarViews(db: DbHandle["db"], rows: readonly content.GrammarRow[]): GrammarPatternView[] {
  const refs = content.listSourceRefs(db, "grammar", rows.map((r) => r.id));
  return rows.map((g) => ({
    id: g.id,
    pattern: g.pattern,
    titleNe: g.titleNe,
    meaningNe: g.meaningNe,
    formNe: g.formNe,
    explanationNe: g.explanationNe,
    examples: g.examples.map((e) => ({ ko: e.korean, ne: e.nepali })),
    mistakes: g.mistakes,
    level: Math.min(3, Math.max(1, g.level)) as 1 | 2 | 3,
    source: firstRef(refs, g.id),
    origin: g.origin,
  }));
}

function toDialogueViews(db: DbHandle["db"], rows: readonly content.DialogueRow[]): DialogueView[] {
  const refs = content.listSourceRefs(db, "dialogue", rows.map((r) => r.id));
  return rows.map((d) => ({
    id: d.id,
    titleKo: d.titleKo,
    titleNe: d.titleNe,
    contextNe: d.contextNe ?? "",
    lines: d.lines.map((l) => ({ id: l.id, speaker: l.speakerLabel, ko: l.textKo, ne: l.textNe })),
    audioId: d.audioAssetId,
    source: firstRef(refs, d.id),
    origin: d.origin,
  }));
}

export function getVocabulary(d?: Deps): Collection<VocabItemView> & { topics: readonly TopicView[] } {
  const { db } = deps(d);
  const marks = bookmarkedIds(db, getOrCreateActiveProfile(db, deps(d).clock).id, "vocabulary");
  const items = toVocabViews(db, content.listPublishedVocabulary(db)).map((v) => ({ ...v, bookmarked: marks.has(v.id) }));
  const used = new Set(items.map((i) => i.topicId));
  const topics = content
    .listTopics(db)
    .filter((t) => used.has(t.id))
    .map((t) => ({ id: t.id, labelNe: t.nameNe }));
  return { origin: collectionOrigin(items.map((i) => i.origin)), items, topics };
}

export function getGrammar(d?: Deps): Collection<GrammarPatternView> {
  const { db } = deps(d);
  const items = toGrammarViews(db, content.listPublishedGrammar(db));
  return { origin: collectionOrigin(items.map((i) => i.origin)), items };
}

export function getDialogues(d?: Deps): Collection<DialogueView> {
  const { db } = deps(d);
  const items = toDialogueViews(db, content.listPublishedDialogues(db));
  return { origin: collectionOrigin(items.map((i) => i.origin)), items };
}

const PART_ORDER: LearningPartKey[] = ["basics", "daily", "workplace"];

export function getLearningPath(d?: Deps): Collection<LearningPartView> {
  const { db, clock } = deps(d);
  const profile = getOrCreateActiveProfile(db, clock);
  const progress = stats.lessonProgressMap(db, profile.id);
  const chapterPart = new Map(content.listChapters(db).map((c) => [c.id, c.part]));
  const lessons = content.listPublishedLessons(db);
  const items: LearningPartView[] = PART_ORDER.map((key) => ({
    key,
    lessons: lessons
      .filter((l) => chapterPart.get(l.chapterId) === key)
      .map((l) => {
        const p = progress.get(l.id);
        return {
          id: l.id,
          number: l.number,
          part: key,
          titleKo: l.titleKo,
          titleNe: l.titleNe,
          status: (p?.status ?? "not_started") as LessonView["status"],
          progressPercent: p?.percent ?? 0,
          available: l.hasContent,
        };
      }),
  }));
  return { origin: collectionOrigin(lessons.map((l) => l.origin)), items };
}

export function getLesson(lessonId: string, d?: Deps): LessonView | null {
  const { db, clock } = deps(d);
  const lesson = content.getPublishedLesson(db, lessonId);
  if (!lesson) return null;
  const lessonMarks = bookmarkedIds(db, getOrCreateActiveProfile(db, clock).id, "vocabulary");
  const vocabulary = toVocabViews(db, content.listPublishedVocabulary(db, lessonId)).map((v) => ({ ...v, bookmarked: lessonMarks.has(v.id) }));
  const grammar = toGrammarViews(db, content.listPublishedGrammar(db, lessonId));
  const dialogues = toDialogueViews(db, content.listPublishedDialogues(db, lessonId));
  if (!vocabulary.length && !grammar.length && !dialogues.length) return null; // listed but not ready
  const chapterPart = content.listChapters(db).find((c) => c.id === lesson.chapterId)?.part;
  const progress = stats.lessonProgressMap(db, getOrCreateActiveProfile(db, clock).id).get(lessonId);
  const refs = content.listSourceRefs(db, "lesson", [lessonId]);
  return {
    id: lesson.id,
    number: lesson.number,
    part: (chapterPart === "daily" || chapterPart === "workplace" ? chapterPart : "basics") as LearningPartKey,
    titleKo: lesson.titleKo,
    titleNe: lesson.titleNe,
    status: (progress?.status ?? "not_started") as LessonView["status"],
    progressPercent: progress?.percent ?? 0,
    available: true,
    objectivesNe: lesson.objectivesNe,
    vocabulary,
    grammar,
    dialogues,
    expressions: content
      .listPublishedExpressions(db, lessonId)
      .map((e) => ({ id: e.id, ko: e.korean, ne: e.nepali, situationNe: e.situationNe ?? "" })),
    info: content.listPublishedInfo(db, lessonId).map((n) => ({ titleNe: n.titleNe, bodyNe: n.bodyNe })),
    source: firstRef(refs, lessonId),
    origin: lesson.origin,
  };
}

/* ─────────────────────────────── learner data ─────────────────────────────── */

function familyAccuracy(rows: ReturnType<typeof stats.accuracyBreakdown>): FamilyAccuracy[] {
  return rows
    .filter((r) => r.family && r.section)
    .map((r) => ({ key: r.family as QuestionFamily, section: r.section as Section, correct: r.correct, total: r.total }));
}

export function getDashboardView(mode: ViewMode, d?: Deps): DashboardView {
  const { db, clock } = deps(d);
  const now = clock.now();
  if (mode === "demo") return buildDemoDashboard(now);

  const profile = getOrCreateActiveProfile(db, clock);
  const today = kathmanduLocalDate(now);
  const weekStart = kathmanduLocalDate(now - 6 * DAY);
  const minutes = stats.minutesByDay(db, profile.id, weekStart);
  const weeklyActivity = Array.from({ length: 7 }, (_, i) => {
    const localDate = kathmanduLocalDate(now - (6 - i) * DAY);
    return { localDate, minutes: minutes.get(localDate) ?? 0 };
  });
  const due = stats.countReviewsDue(db, profile.id, now);
  const cont = stats.lastLessonInProgress(db, profile.id);
  const motivation = motivationSummary(d?.handle ?? getDb(), profile.id, clock);
  const reviewedToday = reviewStats(d?.handle ?? getDb(), profile.id, clock).reviewedToday;
  const families = familyAccuracy(stats.accuracyBreakdown(db, profile.id));
  const weakAreas = families
    .filter((f) => f.total >= 5)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
    .slice(0, 3);

  return {
    origin: "live",
    learnerName: profile.displayName,
    continueLesson: cont ? { lessonId: cont.lessonId, titleKo: cont.titleKo, titleNe: cont.titleNe, progressPercent: cont.percent } : null,
    plan: [
      { key: "minutes", done: minutes.get(today) ?? 0, target: profile.dailyGoalMinutes },
      ...(due + reviewedToday > 0 ? [{ key: "reviews" as const, done: reviewedToday, target: due + reviewedToday }] : []),
    ],
    streakDays: motivation.streak,
    reviewsDue: due,
    wordsMastered: stats.countMasteredWords(db, profile.id),
    weeklyActivity,
    recentScores: stats
      .recentSubmittedAttempts(db, profile.id, 3)
      .map((a) => ({ attemptId: a.attemptId, takenAt: a.takenAt ?? now, scorePoints: a.scorePoints ?? 0, maxPoints: a.maxPoints })),
    weakAreas,
    examDate: profile.examDate,
    motivation: {
      xp: motivation.xp,
      level: motivation.level.level,
      levelStart: motivation.level.current,
      levelNext: motivation.level.next,
      levelPercent: motivation.level.percent,
      longestStreak: motivation.longestStreak,
      badges: motivation.badges,
    },
    recommendations: recommend({
      reviewsDue: due,
      openMistakes: stats.countOpenMistakes(db, profile.id),
      fullMocks: stats.progressTotals(db, profile.id).mocksTaken,
      minutesToday: minutes.get(today) ?? 0,
      dailyGoalMinutes: profile.dailyGoalMinutes,
      hasPublishedQuestions: countPublishedQuestions(db).reading + countPublishedQuestions(db).listening > 0,
      weakFamilies: families
        .filter((f) => f.total > 0)
        .map((f) => ({ family: f.key, section: f.section, accuracy: f.correct / f.total, total: f.total }))
        .sort((a, b) => a.accuracy - b.accuracy),
      continueLessonId: cont?.lessonId ?? null,
    }),
  };
}

export function getProgressView(mode: ViewMode, d?: Deps): ProgressView {
  const { db, clock } = deps(d);
  const now = clock.now();
  if (mode === "demo") return buildDemoProgress(now);

  const profile = getOrCreateActiveProfile(db, clock);
  const totals = stats.progressTotals(db, profile.id);
  const firstWeekStart = kathmanduLocalDate(now - (8 * 7 - 1) * DAY);
  const byDay = stats.minutesByDay(db, profile.id, firstWeekStart);
  const weeklyMinutes = Array.from({ length: 8 }, (_, w) => {
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += byDay.get(kathmanduLocalDate(now - ((7 - w) * 7 + (6 - i)) * DAY)) ?? 0;
    return { weekStart: kathmanduLocalDate(now - ((7 - w) * 7 + 6) * DAY), minutes: sum };
  });
  const families = familyAccuracy(stats.accuracyBreakdown(db, profile.id));
  const sectionAccuracy = (["reading", "listening"] as const)
    .map((key) => {
      const fs = families.filter((f) => f.section === key);
      return { key, correct: fs.reduce((a, f) => a + f.correct, 0), total: fs.reduce((a, f) => a + f.total, 0) };
    })
    .filter((s) => s.total > 0);
  const publishedVocab = db.select({ n: count() }).from(vocabularyEntries).where(eq(vocabularyEntries.status, "published")).get()?.n ?? 0;

  return {
    origin: "live",
    totals,
    weeklyMinutes: totals.minutes > 0 ? weeklyMinutes : [],
    scoreHistory: stats
      .recentSubmittedAttempts(db, profile.id, 20)
      .map((a) => ({ attemptId: a.attemptId, takenAt: a.takenAt ?? now, scorePoints: a.scorePoints ?? 0, maxPoints: a.maxPoints })),
    sectionAccuracy,
    familyAccuracy: families,
    vocabulary: stats.vocabularyStates(db, profile.id, publishedVocab),
  };
}

export function getRevisionView(d?: Deps): RevisionView {
  const { db, clock } = deps(d);
  const profile = getOrCreateActiveProfile(db, clock);
  return {
    origin: "live",
    dueToday: stats.countReviewsDue(db, profile.id, clock.now()),
    mistakes: stats.countOpenMistakes(db, profile.id),
    bookmarks: stats.countBookmarks(db, profile.id),
  };
}

export function getExamCentreView(d?: Deps): ExamCentreView {
  const { db, clock } = deps(d);
  const profile = getOrCreateActiveProfile(db, clock);
  const bank = countPublishedQuestions(db);
  return {
    bank: { ...bank, mistakes: stats.countOpenMistakes(db, profile.id) },
    history: stats
      .recentSubmittedAttempts(db, profile.id, 20)
      .map((a) => ({ attemptId: a.attemptId, takenAt: a.takenAt ?? 0, scorePoints: a.scorePoints ?? 0, maxPoints: a.maxPoints })),
  };
}

export function getStudioView(mode: ViewMode, d?: Deps): StudioView {
  const { db, clock } = deps(d);
  if (mode === "demo") return buildDemoStudio(clock.now());
  const queue = studio.listReviewQueue(db);
  const pagesFor = (type: "vocabulary" | "grammar" | "dialogue" | "question" | "info") =>
    studio.firstSourcePages(
      db,
      type,
      queue.filter((q) => q.type === (type === "info" ? "culture" : type)).map((q) => q.id),
    );
  const pages = new Map([
    ...pagesFor("vocabulary"),
    ...pagesFor("grammar"),
    ...pagesFor("dialogue"),
    ...pagesFor("question"),
    ...pagesFor("info"),
  ]);
  return {
    origin: "live",
    integrity: auditContentIntegrity(d?.handle ?? getDb()),
    documents: studio.listDocumentsWithQuality(db).map((doc) => ({
      id: doc.id,
      title: doc.title,
      edition: doc.edition ?? "",
      pageCount: doc.pageCount ?? 0,
      importedAt: doc.importedAt,
      permission: doc.permissionStatus,
      extractionStatus: doc.extractionStatus,
      quality: {
        ok: doc.quality.ok ?? 0,
        blank: doc.quality.blank ?? 0,
        low_text: doc.quality.low_text ?? 0,
        no_text: doc.quality.no_text ?? 0,
        garbled: doc.quality.garbled ?? 0,
        error: doc.quality.error ?? 0,
      },
      mappedChapters: doc.mappedChapters,
    })),
    reviewQueue: queue.map((q) => ({
      id: q.id,
      type: q.type,
      titleKo: q.titleKo,
      titleNe: q.titleNe,
      status: q.status,
      sourcePage: pages.get(q.id) ?? null,
      issues: 0,
    })),
  };
}
