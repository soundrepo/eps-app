import "server-only";
import { and, asc, count, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import type { ContentEntityType, ContentOrigin } from "@/domain/model/enums";
import type { AppDatabase } from "../db/client";
import {
  chapters,
  contentSourceRefs,
  dialogueLines,
  dialogues,
  expressions,
  grammarExamples,
  grammarPatterns,
  infoTopics,
  lessons,
  pronunciationNotes,
  questionOptions,
  questions,
  sourceDocuments,
  topics,
  vocabularyEntries,
} from "../db/schema";

/**
 * Learner-facing content queries. Everything here returns PUBLISHED content only — drafts and
 * in-review items never reach learner screens (the Content Studio has its own queries).
 */

export type VocabularyRow = typeof vocabularyEntries.$inferSelect;
export type GrammarRow = typeof grammarPatterns.$inferSelect & { examples: { korean: string; nepali: string }[] };
export type DialogueRow = typeof dialogues.$inferSelect & { lines: (typeof dialogueLines.$inferSelect)[] };
export type ExpressionRow = typeof expressions.$inferSelect;
export type InfoRow = typeof infoTopics.$inferSelect;
export type TopicRow = typeof topics.$inferSelect;
export type ChapterRow = typeof chapters.$inferSelect;
export type LessonRow = typeof lessons.$inferSelect;

export interface SourceRefRow {
  entityId: string;
  documentId: string;
  documentTitle: string;
  pageFrom: number;
  pageTo: number | null;
}

/** Learner screens only ever see published rows. */
const isPublished = (status: AnySQLiteColumn) => eq(status, "published");

export function listPublishedVocabulary(db: AppDatabase, lessonId?: string): VocabularyRow[] {
  return db
    .select()
    .from(vocabularyEntries)
    .where(and(isPublished(vocabularyEntries.status), lessonId ? eq(vocabularyEntries.lessonId, lessonId) : undefined))
    .orderBy(asc(vocabularyEntries.sortOrder), asc(vocabularyEntries.hangul))
    .all();
}

export function listTopics(db: AppDatabase): TopicRow[] {
  return db.select().from(topics).orderBy(asc(topics.sortOrder), asc(topics.nameNe)).all();
}

export function listPublishedGrammar(db: AppDatabase, lessonId?: string): GrammarRow[] {
  const patterns = db
    .select()
    .from(grammarPatterns)
    .where(and(isPublished(grammarPatterns.status), lessonId ? eq(grammarPatterns.lessonId, lessonId) : undefined))
    .orderBy(asc(grammarPatterns.sortOrder))
    .all();
  if (!patterns.length) return [];
  const examples = db
    .select()
    .from(grammarExamples)
    .where(inArray(grammarExamples.patternId, patterns.map((p) => p.id)))
    .orderBy(asc(grammarExamples.position))
    .all();
  return patterns.map((p) => ({
    ...p,
    examples: examples.filter((e) => e.patternId === p.id).map((e) => ({ korean: e.korean, nepali: e.nepali })),
  }));
}

export function listPublishedDialogues(db: AppDatabase, lessonId?: string): DialogueRow[] {
  const rows = db
    .select()
    .from(dialogues)
    .where(and(isPublished(dialogues.status), lessonId ? eq(dialogues.lessonId, lessonId) : undefined))
    .orderBy(asc(dialogues.sortOrder))
    .all();
  if (!rows.length) return [];
  const lines = db
    .select()
    .from(dialogueLines)
    .where(inArray(dialogueLines.dialogueId, rows.map((d) => d.id)))
    .orderBy(asc(dialogueLines.position))
    .all();
  return rows.map((d) => ({ ...d, lines: lines.filter((l) => l.dialogueId === d.id) }));
}

export function listPublishedExpressions(db: AppDatabase, lessonId: string): ExpressionRow[] {
  return db
    .select()
    .from(expressions)
    .where(and(isPublished(expressions.status), eq(expressions.lessonId, lessonId)))
    .orderBy(asc(expressions.sortOrder))
    .all();
}

export function listPublishedInfo(db: AppDatabase, lessonId: string): InfoRow[] {
  return db
    .select()
    .from(infoTopics)
    .where(and(isPublished(infoTopics.status), eq(infoTopics.lessonId, lessonId)))
    .orderBy(asc(infoTopics.sortOrder))
    .all();
}

export function listChapters(db: AppDatabase): ChapterRow[] {
  return db.select().from(chapters).orderBy(asc(chapters.sortOrder)).all();
}

/** Published lessons, each with whether it has any published learning content yet. */
export function listPublishedLessons(db: AppDatabase): (LessonRow & { hasContent: boolean })[] {
  const rows = db.select().from(lessons).where(isPublished(lessons.status)).orderBy(asc(lessons.sortOrder), asc(lessons.number)).all();
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const withContent = new Set<string>();
  for (const table of [vocabularyEntries, grammarPatterns, dialogues, expressions, infoTopics]) {
    const t = table as typeof vocabularyEntries;
    db.selectDistinct({ lessonId: t.lessonId })
      .from(t)
      .where(and(eq(t.status, "published"), isNotNull(t.lessonId), inArray(t.lessonId, ids)))
      .all()
      .forEach((r) => r.lessonId && withContent.add(r.lessonId));
  }
  return rows.map((r) => ({ ...r, hasContent: withContent.has(r.id) }));
}

export function getPublishedLesson(db: AppDatabase, id: string): LessonRow | null {
  return db.select().from(lessons).where(and(eq(lessons.id, id), isPublished(lessons.status))).get() ?? null;
}

/** Source references for a set of content items, with the document title for display. */
export function listSourceRefs(db: AppDatabase, entityType: ContentEntityType, entityIds: readonly string[]): SourceRefRow[] {
  if (!entityIds.length) return [];
  return db
    .select({
      entityId: contentSourceRefs.entityId,
      documentId: contentSourceRefs.documentId,
      documentTitle: sourceDocuments.title,
      pageFrom: contentSourceRefs.pageFrom,
      pageTo: contentSourceRefs.pageTo,
    })
    .from(contentSourceRefs)
    .innerJoin(sourceDocuments, eq(sourceDocuments.id, contentSourceRefs.documentId))
    // The vocabulary-index page is a reviewer aid; learners are pointed at the page that teaches the item.
    .where(and(eq(contentSourceRefs.entityType, entityType), inArray(contentSourceRefs.entityId, [...entityIds]), sql`coalesce(${contentSourceRefs.note}, '') <> 'vocab_index'`))
    .orderBy(asc(contentSourceRefs.pageFrom))
    .all();
}

/* ───────────────────────── origin-wide maintenance (demo content) ───────────────────────── */

const ORIGIN_TABLES = [
  ["questions", questions],
  ["vocabulary", vocabularyEntries],
  ["grammar", grammarPatterns],
  ["dialogues", dialogues],
  ["expressions", expressions],
  ["pronunciation", pronunciationNotes],
  ["info", infoTopics],
  ["lessons", lessons],
  ["chapters", chapters],
  ["topics", topics],
] as const;

export type OriginCounts = Record<(typeof ORIGIN_TABLES)[number][0], number>;

export function countByOrigin(db: AppDatabase, origin: ContentOrigin): OriginCounts {
  const out = {} as OriginCounts;
  for (const [name, table] of ORIGIN_TABLES) {
    const t = table as unknown as typeof vocabularyEntries;
    out[name] = db.select({ n: count() }).from(t).where(eq(t.origin, origin)).get()?.n ?? 0;
  }
  return out;
}

/**
 * Delete all content of one origin (used to remove demo content). Child rows (examples, lines,
 * options) cascade. Runs in one transaction; dependent learner data referencing questions
 * (mistakes) cascades too, and attempt items keep their own snapshots.
 */
export function deleteByOrigin(db: AppDatabase, origin: ContentOrigin): OriginCounts {
  const counts = countByOrigin(db, origin);
  db.transaction((tx) => {
    for (const [, table] of ORIGIN_TABLES) {
      const t = table as unknown as typeof vocabularyEntries;
      tx.delete(t).where(eq(t.origin, origin)).run();
    }
  });
  return counts;
}

/** Number of options per question (integrity check helper for tests). */
export function optionCounts(db: AppDatabase): { questionId: string; n: number }[] {
  return db
    .select({ questionId: questionOptions.questionId, n: count() })
    .from(questionOptions)
    .groupBy(questionOptions.questionId)
    .all();
}

