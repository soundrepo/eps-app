import "server-only";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { getExamPreset, type ExamPreset } from "@/config/exam-presets";
import { composeSection, type PoolQuestion } from "@/domain/exam/composition";
import { scoreAttempt } from "@/domain/exam/scoring";
import { canAnswer, nextAttemptStatus, nextSectionStatus } from "@/domain/exam/state-machine";
import { canAcceptAnswer, sectionDeadline } from "@/domain/exam/timer";
import type { AttemptKind, AttemptMode, QuestionFamily, Section, SubmitReason } from "@/domain/model/enums";
import { questionSnapshotSchema, toPublicQuestion, type PublicQuestion, type QuestionSnapshot } from "@/domain/schemas/question";
import { shuffled, seededRandom } from "@/domain/random";
import { kathmanduLocalDate } from "@/lib/dates";
import type { Clock } from "../clock";
import type { AppDatabase, DbHandle } from "../db/client";
import { attemptItems, attemptSections, contentSourceRefs, mistakes, questionOptions, questions, sourceDocuments, studySessions, testAttempts } from "../db/schema";
import { uuidv7 } from "../ids";
import { ensureMistakeCard } from "./review";

/**
 * The exam engine. The server owns the clock: section deadlines are stored, answers are accepted
 * only while a section is active (plus a short grace), expired sections are closed when the
 * attempt is next read, and submission is idempotent. Correct answers, explanations and
 * transcripts stay in server-only snapshots until the attempt is submitted (practice mode reveals
 * them one question at a time, after that question is answered).
 */

export class ExamError extends Error {
  constructor(
    readonly code: "not_found" | "not_ready" | "closed" | "invalid",
    message: string,
    readonly shortfalls?: { section: Section; have: number; need: number }[],
  ) {
    super(message);
    this.name = "ExamError";
  }
}

/** Kinds of attempt the learner can start. */
export type StartKind = "full_mock" | "reading" | "listening" | "random" | "topic" | "mistakes";

export interface StartInput {
  kind: StartKind;
  profileId: string;
  /** topic: a lesson id; random/topic/mistakes: question count. */
  lessonId?: string;
  count?: number;
}

const PRESET_FOR: Partial<Record<StartKind, string>> = { full_mock: "eps_ubt_nepal", reading: "reading_only", listening: "listening_only" };
const PRACTICE_SECONDS_PER_QUESTION = 90;
const POINTS_PER_QUESTION = 250;

interface TemplateSnapshot {
  presetKey: string;
  nameNe: string;
  rules: ExamPreset["rules"];
  sections: { section: Section; questionCount: number; durationSec: number; pointsPerQuestion: number }[];
}

/* ─────────────────────────────── question pool and snapshots ─────────────────────────────── */

function publishedPool(db: AppDatabase): (PoolQuestion & { lessonId: string | null })[] {
  return db
    .select({ id: questions.id, section: questions.section, family: questions.family, lessonId: questions.lessonId })
    .from(questions)
    .where(eq(questions.status, "published"))
    .all();
}

function snapshots(db: AppDatabase, ids: readonly string[]): Map<string, QuestionSnapshot> {
  if (!ids.length) return new Map();
  const rows = db.select().from(questions).where(inArray(questions.id, [...ids])).all();
  const opts = db.select().from(questionOptions).where(inArray(questionOptions.questionId, [...ids])).all();
  const refs = db
    .select({ id: contentSourceRefs.entityId, documentTitle: sourceDocuments.title, pageFrom: contentSourceRefs.pageFrom, pageTo: contentSourceRefs.pageTo })
    .from(contentSourceRefs)
    .innerJoin(sourceDocuments, eq(sourceDocuments.id, contentSourceRefs.documentId))
    .where(and(eq(contentSourceRefs.entityType, "question"), inArray(contentSourceRefs.entityId, [...ids])))
    .all();
  const out = new Map<string, QuestionSnapshot>();
  for (const q of rows) {
    out.set(
      q.id,
      questionSnapshotSchema.parse({
        id: q.id,
        version: q.version,
        section: q.section,
        family: q.family,
        stemKo: q.stemKo,
        passageKo: q.passageKo,
        transcriptKo: q.transcriptKo,
        stemNe: q.stemNe,
        imageAssetId: q.imageAssetId,
        audioAssetId: q.audioAssetId,
        audioStartMs: q.audioStartMs,
        audioEndMs: q.audioEndMs,
        options: opts
          .filter((o) => o.questionId === q.id)
          .sort((a, b) => a.position - b.position)
          .map((o) => ({ position: o.position, textKo: o.textKo, textNe: o.textNe, imageAssetId: o.imageAssetId })),
        correctOption: q.correctOption,
        explanationNe: q.explanationNe,
        skillNoteNe: q.skillNoteNe,
        sourceRefs: refs.filter((r) => r.id === q.id).map((r) => ({ documentTitle: r.documentTitle, pageFrom: r.pageFrom, pageTo: r.pageTo })),
      }),
    );
  }
  return out;
}

/** Questions seen in the learner's last few submitted attempts (avoided when the pool allows). */
function recentlySeen(db: AppDatabase, profileId: string): Set<string> {
  const recent = db
    .select({ id: testAttempts.id })
    .from(testAttempts)
    .where(and(eq(testAttempts.profileId, profileId), eq(testAttempts.status, "submitted")))
    .orderBy(desc(testAttempts.submittedAt))
    .limit(3)
    .all()
    .map((a) => a.id);
  if (!recent.length) return new Set();
  return new Set(
    db
      .select({ q: attemptItems.questionId })
      .from(attemptItems)
      .where(inArray(attemptItems.attemptId, recent))
      .all()
      .map((r) => r.q)
      .filter((q): q is string => !!q),
  );
}

/* ─────────────────────────────────────── start ─────────────────────────────────────── */

export function startAttempt(handle: DbHandle, input: StartInput, clock: Clock): string {
  const { db } = handle;
  const now = clock.now();

  if (input.kind === "full_mock") {
    const active = db
      .select({ id: testAttempts.id })
      .from(testAttempts)
      .where(and(eq(testAttempts.profileId, input.profileId), eq(testAttempts.kind, "full_mock"), eq(testAttempts.status, "in_progress")))
      .get();
    if (active) return active.id; // one full mock at a time: resume it
  }

  const seed = (now % 2_147_483_647) ^ 0x5bd1e995;
  const pool = publishedPool(db);
  let template: TemplateSnapshot;
  let chosen: { section: Section; ids: string[] }[];
  let mode: AttemptMode;
  let kind: AttemptKind;

  const presetKey = PRESET_FOR[input.kind];
  if (presetKey) {
    const preset = getExamPreset(presetKey);
    const recent = recentlySeen(db, input.profileId);
    const shortfalls: { section: Section; have: number; need: number }[] = [];
    chosen = [];
    for (const s of preset.sections) {
      const res = composeSection(pool, { section: s.section, questionCount: s.questionCount, familyQuotas: s.familyQuotas as Partial<Record<QuestionFamily, number>> }, { seed, recentlySeen: recent, strictQuotas: preset.rules.strictQuotas });
      if (res.ok) chosen.push({ section: s.section, ids: res.questionIds });
      else shortfalls.push({ section: s.section, have: res.have, need: res.need });
    }
    if (shortfalls.length) throw new ExamError("not_ready", "not enough published questions", shortfalls);
    template = {
      presetKey: preset.key,
      nameNe: preset.nameNe,
      rules: preset.rules,
      sections: preset.sections.map((s) => ({ section: s.section, questionCount: s.questionCount, durationSec: s.durationSec, pointsPerQuestion: s.pointsPerQuestion })),
    };
    mode = "exam";
    kind = input.kind === "full_mock" ? "full_mock" : input.kind;
  } else {
    // Practice: random / lesson topic / open mistakes. Immediate feedback, generous time.
    let candidates = pool;
    if (input.kind === "topic") candidates = pool.filter((q) => q.lessonId === input.lessonId);
    if (input.kind === "mistakes") {
      const open = new Set(
        db.select({ q: mistakes.questionId }).from(mistakes).where(and(eq(mistakes.profileId, input.profileId), isNull(mistakes.resolvedAt))).all().map((m) => m.q),
      );
      candidates = pool.filter((q) => open.has(q.id));
    }
    const count = Math.min(Math.max(1, input.count ?? 10), 40);
    const picked = shuffled(candidates, seededRandom(seed)).slice(0, count);
    if (!picked.length) throw new ExamError("not_ready", "no questions for this practice", [{ section: "reading", have: 0, need: 1 }]);
    const order: Section[] = ["reading", "listening"];
    chosen = order.map((section) => ({ section, ids: picked.filter((q) => q.section === section).map((q) => q.id) })).filter((c) => c.ids.length);
    template = {
      presetKey: `practice_${input.kind}`,
      nameNe: input.kind,
      rules: { ...getExamPreset("eps_ubt_nepal").rules, allowSectionReturn: true, autoSubmitOnExpiry: false, listeningPlayLimit: 0 },
      sections: chosen.map((c) => ({ section: c.section, questionCount: c.ids.length, durationSec: c.ids.length * PRACTICE_SECONDS_PER_QUESTION, pointsPerQuestion: POINTS_PER_QUESTION })),
    };
    mode = "practice";
    kind = input.kind;
  }

  const snaps = snapshots(db, chosen.flatMap((c) => c.ids));
  const attemptId = uuidv7(now);
  const maxPoints = template.sections.reduce((a, s) => a + s.questionCount * s.pointsPerQuestion, 0);
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    t.insert(testAttempts)
      .values({ id: attemptId, profileId: input.profileId, templateSnapshot: template as unknown as Record<string, unknown>, kind, mode, seed, filters: { lessonId: input.lessonId ?? null, count: input.count ?? null }, startedAt: now, maxPoints })
      .run();
    let position = 0;
    chosen.forEach((c, i) => {
      const spec = template.sections.find((s) => s.section === c.section)!;
      const sectionId = uuidv7(now);
      const first = i === 0;
      t.insert(attemptSections)
        .values({
          id: sectionId,
          attemptId,
          section: c.section,
          sortOrder: i,
          status: first ? nextSectionStatus("pending", "start") : "pending",
          durationSec: spec.durationSec,
          startedAt: first ? now : null,
          deadlineAt: first ? sectionDeadline(now, spec.durationSec) : null,
        })
        .run();
      for (const qid of c.ids) {
        const snap = snaps.get(qid)!;
        position++;
        t.insert(attemptItems)
          .values({ id: uuidv7(now), attemptId, sectionId, position, questionId: qid, questionVersion: snap.version, snapshot: snap as unknown as Record<string, unknown> })
          .run();
      }
    });
  });
  return attemptId;
}

/* ─────────────────────────────── loading and settling ─────────────────────────────── */

function loadAttempt(db: AppDatabase, attemptId: string, profileId: string) {
  const attempt = db.select().from(testAttempts).where(and(eq(testAttempts.id, attemptId), eq(testAttempts.profileId, profileId))).get();
  if (!attempt) throw new ExamError("not_found", "attempt not found");
  const sections = db.select().from(attemptSections).where(eq(attemptSections.attemptId, attemptId)).orderBy(asc(attemptSections.sortOrder)).all();
  return { attempt, sections, template: attempt.templateSnapshot as unknown as TemplateSnapshot };
}

/**
 * Close sections whose deadline has passed. The next section starts when the learner is next
 * here (so time away from an expired section isn't taken from the following one). When the last
 * section expires the attempt is submitted ("timeout") if the preset says so.
 */
function settle(handle: DbHandle, attemptId: string, profileId: string, clock: Clock) {
  const { db } = handle;
  const now = clock.now();
  const { attempt, sections, template } = loadAttempt(db, attemptId, profileId);
  if (attempt.status !== "in_progress") return;
  const active = sections.find((s) => s.status === "active");
  // Keep the section open through the save grace window so answers clicked at the last
  // second (and delayed by the network) still count; it ends at the deadline itself.
  if (!active || active.deadlineAt === null || canAcceptAnswer(active.deadlineAt, now, template.rules.saveGraceSec)) return;
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    t.update(attemptSections).set({ status: nextSectionStatus("active", "deadline"), endedAt: active.deadlineAt }).where(eq(attemptSections.id, active.id)).run();
    const next = sections.find((s) => s.sortOrder > active.sortOrder && s.status === "pending");
    if (next) {
      t.update(attemptSections).set({ status: "active", startedAt: now, deadlineAt: sectionDeadline(now, next.durationSec) }).where(eq(attemptSections.id, next.id)).run();
    }
  });
  const stillActive = db.select({ id: attemptSections.id }).from(attemptSections).where(and(eq(attemptSections.attemptId, attemptId), eq(attemptSections.status, "active"))).get();
  if (!stillActive && template.rules.autoSubmitOnExpiry) submitAttempt(handle, attemptId, profileId, "timeout", clock);
}

/* ─────────────────────────────────────── views ─────────────────────────────────────── */

export interface ItemFeedback {
  correctOption: number;
  isCorrect: boolean;
  explanationNe: string;
  stemNe: string | null;
  transcriptKo: string | null;
}

export interface AttemptItemView {
  id: string;
  position: number;
  sectionId: string;
  question: PublicQuestion;
  selectedOption: number | null;
  marked: boolean;
  audioPlays: number;
  /** Practice mode only, after the item is answered. */
  feedback: ItemFeedback | null;
}

export interface AttemptView {
  id: string;
  kind: AttemptKind;
  mode: AttemptMode;
  status: "in_progress" | "submitted" | "abandoned";
  nameNe: string;
  rules: { allowBackNav: boolean; allowSectionReturn: boolean; showPalette: boolean; listeningPlayLimit: number };
  sections: { id: string; section: Section; status: string; deadlineAt: number | null; durationSec: number }[];
  activeSectionId: string | null;
  items: AttemptItemView[];
  serverNow: number;
}

function feedbackOf(snap: QuestionSnapshot, selected: number | null): ItemFeedback {
  return { correctOption: snap.correctOption, isCorrect: selected === snap.correctOption, explanationNe: snap.explanationNe, stemNe: snap.stemNe, transcriptKo: snap.transcriptKo };
}

/** The exam-safe view of an attempt (settles expired sections first). */
export function getAttemptView(handle: DbHandle, attemptId: string, profileId: string, clock: Clock): AttemptView {
  settle(handle, attemptId, profileId, clock);
  const { db } = handle;
  const { attempt, sections, template } = loadAttempt(db, attemptId, profileId);
  const items = db.select().from(attemptItems).where(eq(attemptItems.attemptId, attemptId)).orderBy(asc(attemptItems.position)).all();
  const practice = attempt.mode === "practice";
  return {
    id: attempt.id,
    kind: attempt.kind,
    mode: attempt.mode,
    status: attempt.status,
    nameNe: template.nameNe,
    rules: {
      allowBackNav: template.rules.allowBackNav,
      allowSectionReturn: template.rules.allowSectionReturn,
      showPalette: template.rules.showPalette,
      listeningPlayLimit: template.rules.listeningPlayLimit,
    },
    sections: sections.map((s) => ({ id: s.id, section: s.section, status: s.status, deadlineAt: s.deadlineAt, durationSec: s.durationSec })),
    activeSectionId: sections.find((s) => s.status === "active")?.id ?? null,
    items: items.map((it) => {
      const snap = it.snapshot as unknown as QuestionSnapshot;
      return {
        id: it.id,
        position: it.position,
        sectionId: it.sectionId,
        question: toPublicQuestion(snap),
        selectedOption: it.selectedOption,
        marked: it.marked,
        audioPlays: it.audioPlays,
        feedback: practice && it.selectedOption !== null ? feedbackOf(snap, it.selectedOption) : null,
      };
    }),
    serverNow: clock.now(),
  };
}

/* ─────────────────────────────────────── answering ─────────────────────────────────────── */

export interface SaveInput {
  itemId: string;
  selectedOption?: number | null;
  marked?: boolean;
  /** Client sequence number: older saves arriving late are ignored. */
  seq: number;
  /** Time spent on the item since the last save (ms, capped). */
  spentMs?: number;
}

export type SaveResult = { accepted: true; feedback: ItemFeedback | null } | { accepted: false; reason: "stale" | "closed" | "locked" };

export function saveAnswer(handle: DbHandle, attemptId: string, profileId: string, input: SaveInput, clock: Clock): SaveResult {
  settle(handle, attemptId, profileId, clock);
  const { db } = handle;
  const now = clock.now();
  const { attempt, sections, template } = loadAttempt(db, attemptId, profileId);
  const item = db.select().from(attemptItems).where(and(eq(attemptItems.id, input.itemId), eq(attemptItems.attemptId, attemptId))).get();
  if (!item) throw new ExamError("not_found", "item not found");
  const section = sections.find((s) => s.id === item.sectionId)!;
  if (!canAnswer(attempt.status, section.status) || section.deadlineAt === null || !canAcceptAnswer(section.deadlineAt, now, template.rules.saveGraceSec)) {
    return { accepted: false, reason: "closed" };
  }
  if (input.seq <= item.clientSeq) return { accepted: false, reason: "stale" };
  if (input.selectedOption !== undefined && input.selectedOption !== null && (!Number.isInteger(input.selectedOption) || input.selectedOption < 1 || input.selectedOption > 4)) {
    throw new ExamError("invalid", "selectedOption must be 1–4");
  }
  // Practice shows the answer right after answering, so the choice is final there.
  if (attempt.mode === "practice" && item.selectedOption !== null && input.selectedOption !== undefined && input.selectedOption !== item.selectedOption) {
    return { accepted: false, reason: "locked" };
  }
  const patch: Partial<typeof attemptItems.$inferInsert> = { clientSeq: input.seq, timeSpentMs: item.timeSpentMs + Math.min(Math.max(0, input.spentMs ?? 0), 10 * 60 * 1000) };
  if (input.selectedOption !== undefined) {
    patch.selectedOption = input.selectedOption;
    patch.answeredAt = input.selectedOption === null ? null : now;
  }
  if (input.marked !== undefined) patch.marked = input.marked;
  if (item.firstSeenAt === null) patch.firstSeenAt = now;
  db.update(attemptItems).set(patch).where(eq(attemptItems.id, item.id)).run();
  const selected = input.selectedOption !== undefined ? input.selectedOption : item.selectedOption;
  const feedback = attempt.mode === "practice" && selected !== null ? feedbackOf(item.snapshot as unknown as QuestionSnapshot, selected) : null;
  return { accepted: true, feedback };
}

/** Listening plays are counted on the server; a failed play (audio error) is refunded. */
export function recordAudio(handle: DbHandle, attemptId: string, profileId: string, itemId: string, event: "play" | "error", clock: Clock): { allowed: boolean; plays: number; limit: number } {
  settle(handle, attemptId, profileId, clock);
  const { db } = handle;
  const { attempt, sections, template } = loadAttempt(db, attemptId, profileId);
  const item = db.select().from(attemptItems).where(and(eq(attemptItems.id, itemId), eq(attemptItems.attemptId, attemptId))).get();
  if (!item) throw new ExamError("not_found", "item not found");
  const limit = template.rules.listeningPlayLimit;
  const section = sections.find((s) => s.id === item.sectionId)!;
  if (!canAnswer(attempt.status, section.status)) return { allowed: false, plays: item.audioPlays, limit };
  if (event === "error") {
    const plays = Math.max(0, item.audioPlays - 1);
    db.update(attemptItems).set({ audioPlays: plays, audioErrors: item.audioErrors + 1 }).where(eq(attemptItems.id, itemId)).run();
    return { allowed: true, plays, limit };
  }
  if (limit > 0 && item.audioPlays >= limit) return { allowed: false, plays: item.audioPlays, limit };
  db.update(attemptItems).set({ audioPlays: item.audioPlays + 1 }).where(eq(attemptItems.id, itemId)).run();
  return { allowed: true, plays: item.audioPlays + 1, limit };
}

/** Finish the active section early; the next one starts now, or the attempt is submitted. */
export function finishSection(handle: DbHandle, attemptId: string, profileId: string, sectionId: string, clock: Clock): void {
  settle(handle, attemptId, profileId, clock);
  const { db } = handle;
  const now = clock.now();
  const { attempt, sections } = loadAttempt(db, attemptId, profileId);
  if (attempt.status !== "in_progress") throw new ExamError("closed", "attempt already submitted");
  const section = sections.find((s) => s.id === sectionId);
  if (!section || section.status !== "active") throw new ExamError("closed", "section is not active");
  const next = sections.find((s) => s.sortOrder > section.sortOrder && s.status === "pending");
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    t.update(attemptSections).set({ status: nextSectionStatus("active", "finish"), endedAt: now }).where(eq(attemptSections.id, section.id)).run();
    if (next) t.update(attemptSections).set({ status: "active", startedAt: now, deadlineAt: sectionDeadline(now, next.durationSec) }).where(eq(attemptSections.id, next.id)).run();
  });
  if (!next) submitAttempt(handle, attemptId, profileId, "user", clock);
}

/* ─────────────────────────────────────── submit ─────────────────────────────────────── */

/** Mistakes are resolved after this many correct answers in a row. */
export const MISTAKE_RESOLVE_STREAK = 2;

/** Score and close the attempt. Idempotent: a second call returns without changing anything. */
export function submitAttempt(handle: DbHandle, attemptId: string, profileId: string, reason: SubmitReason, clock: Clock): void {
  const { db } = handle;
  const now = clock.now();
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    const attempt = t.select().from(testAttempts).where(and(eq(testAttempts.id, attemptId), eq(testAttempts.profileId, profileId))).get();
    if (!attempt) throw new ExamError("not_found", "attempt not found");
    if (attempt.status !== "in_progress") return; // already submitted: nothing to do
    const template = attempt.templateSnapshot as unknown as TemplateSnapshot;
    const sections = t.select().from(attemptSections).where(eq(attemptSections.attemptId, attemptId)).all();
    const items = t.select().from(attemptItems).where(eq(attemptItems.attemptId, attemptId)).all();
    const sectionOf = new Map(sections.map((s) => [s.id, s]));
    const points = (section: Section) => template.sections.find((s) => s.section === section)?.pointsPerQuestion ?? POINTS_PER_QUESTION;

    const scorable = items.map((it) => {
      const snap = it.snapshot as unknown as QuestionSnapshot;
      return { item: it, snap, section: snap.section, correctOption: snap.correctOption, selectedOption: it.selectedOption, pointsPerQuestion: points(snap.section) };
    });
    const score = scoreAttempt(scorable);

    for (const s of scorable) {
      t.update(attemptItems).set({ isCorrect: s.selectedOption !== null && s.selectedOption === s.correctOption }).where(eq(attemptItems.id, s.item.id)).run();
    }
    for (const s of sections) {
      const endedAt = s.status === "active" ? now : (s.endedAt ?? (s.startedAt ? now : null));
      const sec = score.sections.find((x) => x.section === s.section);
      t.update(attemptSections)
        .set({
          status: s.status === "active" ? "completed" : s.status === "pending" ? "pending" : s.status,
          endedAt,
          scorePoints: sec?.scorePoints ?? 0,
          correctCount: sec?.correct ?? 0,
        })
        .where(eq(attemptSections.id, s.id))
        .run();
    }
    const timeUsedMs = sections.reduce((a, s) => {
      if (!s.startedAt) return a;
      const end = s.status === "active" ? now : (s.endedAt ?? now);
      return a + Math.max(0, Math.min(end, s.deadlineAt ?? end) - s.startedAt);
    }, 0);
    t.update(testAttempts)
      .set({
        status: nextAttemptStatus("in_progress", { type: "submit", reason }),
        submitReason: reason,
        submittedAt: now,
        scorePoints: score.scorePoints,
        maxPoints: score.maxPoints,
        correctCount: score.correct,
        incorrectCount: score.incorrect,
        unansweredCount: score.unanswered,
        timeUsedMs,
      })
      .where(eq(testAttempts.id, attemptId))
      .run();

    // Study time and active day for progress, streaks and XP (Kathmandu calendar day).
    t.insert(studySessions)
      .values({ id: uuidv7(now), profileId, activity: "exam", refType: attempt.kind, refId: attemptId, startedAt: attempt.startedAt, endedAt: now, activeMs: timeUsedMs, localDate: kathmanduLocalDate(now) })
      .run();

    // Mistakes notebook: wrong answers open/refresh a mistake; correct answers count towards
    // resolving an open one. Unanswered questions are left out (no evidence either way).
    for (const s of scorable) {
      const qid = s.item.questionId;
      if (!qid || s.selectedOption === null) continue;
      const existing = t.select().from(mistakes).where(and(eq(mistakes.profileId, profileId), eq(mistakes.questionId, qid))).get();
      const correct = s.selectedOption === s.correctOption;
      if (!correct) {
        if (existing) {
          t.update(mistakes).set({ timesWrong: existing.timesWrong + 1, consecutiveCorrect: 0, lastWrongAt: now, resolvedAt: null, lastAttemptItemId: s.item.id }).where(eq(mistakes.id, existing.id)).run();
        } else {
          t.insert(mistakes).values({ id: uuidv7(now), profileId, questionId: qid, lastAttemptItemId: s.item.id, firstWrongAt: now, lastWrongAt: now }).run();
        }
        // Wrong answers also enter spaced-repetition review.
        ensureMistakeCard(t, profileId, qid, now);
      } else if (existing && existing.resolvedAt === null) {
        const streak = existing.consecutiveCorrect + 1;
        t.update(mistakes)
          .set({ consecutiveCorrect: streak, resolvedAt: streak >= MISTAKE_RESOLVE_STREAK ? now : null, lastAttemptItemId: s.item.id })
          .where(eq(mistakes.id, existing.id))
          .run();
      }
    }
    void sectionOf;
  });
}

/* ─────────────────────────────────────── results ─────────────────────────────────────── */

export interface ResultItem {
  position: number;
  section: Section;
  family: QuestionFamily;
  questionId: string | null;
  snapshot: QuestionSnapshot;
  selectedOption: number | null;
  isCorrect: boolean;
  marked: boolean;
  audioPlays: number;
}

export interface AttemptResult {
  id: string;
  kind: AttemptKind;
  mode: AttemptMode;
  nameNe: string;
  submittedAt: number;
  submitReason: SubmitReason | null;
  scorePoints: number;
  maxPoints: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  timeUsedMs: number;
  sections: { section: Section; scorePoints: number; maxPoints: number; correct: number; total: number; durationSec: number }[];
  families: { family: QuestionFamily; section: Section; correct: number; total: number }[];
  items: ResultItem[];
}

/** Full results with answers and explanations — only for a submitted attempt. */
export function getAttemptResult(handle: DbHandle, attemptId: string, profileId: string): AttemptResult | null {
  const { db } = handle;
  const attempt = db.select().from(testAttempts).where(and(eq(testAttempts.id, attemptId), eq(testAttempts.profileId, profileId))).get();
  if (!attempt || attempt.status !== "submitted") return null;
  const template = attempt.templateSnapshot as unknown as TemplateSnapshot;
  const sections = db.select().from(attemptSections).where(eq(attemptSections.attemptId, attemptId)).orderBy(asc(attemptSections.sortOrder)).all();
  const items = db.select().from(attemptItems).where(eq(attemptItems.attemptId, attemptId)).orderBy(asc(attemptItems.position)).all();
  const resultItems: ResultItem[] = items.map((it) => {
    const snap = it.snapshot as unknown as QuestionSnapshot;
    return { position: it.position, section: snap.section, family: snap.family, questionId: it.questionId, snapshot: snap, selectedOption: it.selectedOption, isCorrect: !!it.isCorrect, marked: it.marked, audioPlays: it.audioPlays };
  });
  const families = new Map<string, { family: QuestionFamily; section: Section; correct: number; total: number }>();
  for (const it of resultItems) {
    const f = families.get(it.family) ?? { family: it.family, section: it.section, correct: 0, total: 0 };
    f.total++;
    if (it.isCorrect) f.correct++;
    families.set(it.family, f);
  }
  return {
    id: attempt.id,
    kind: attempt.kind,
    mode: attempt.mode,
    nameNe: template.nameNe,
    submittedAt: attempt.submittedAt!,
    submitReason: attempt.submitReason,
    scorePoints: attempt.scorePoints ?? 0,
    maxPoints: attempt.maxPoints,
    correct: attempt.correctCount ?? 0,
    incorrect: attempt.incorrectCount ?? 0,
    unanswered: attempt.unansweredCount ?? 0,
    timeUsedMs: attempt.timeUsedMs ?? 0,
    sections: sections.map((s) => {
      const spec = template.sections.find((x) => x.section === s.section);
      const total = resultItems.filter((i) => i.section === s.section).length;
      return { section: s.section, scorePoints: s.scorePoints ?? 0, maxPoints: total * (spec?.pointsPerQuestion ?? POINTS_PER_QUESTION), correct: s.correctCount ?? 0, total, durationSec: s.durationSec };
    }),
    families: [...families.values()],
    items: resultItems,
  };
}

/** The learner's in-progress attempts (newest first), for "continue" links. */
export function activeAttempts(handle: DbHandle, profileId: string) {
  return handle.db
    .select({ id: testAttempts.id, kind: testAttempts.kind, mode: testAttempts.mode, startedAt: testAttempts.startedAt })
    .from(testAttempts)
    .where(and(eq(testAttempts.profileId, profileId), eq(testAttempts.status, "in_progress")))
    .orderBy(desc(testAttempts.startedAt))
    .all();
}
