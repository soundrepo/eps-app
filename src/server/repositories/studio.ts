import "server-only";
import { and, count, desc, eq, inArray, min } from "drizzle-orm";
import type { ContentEntityType, PageQuality } from "@/domain/model/enums";
import type { AppDatabase } from "../db/client";
import {
  chapters,
  contentSourceRefs,
  dialogues,
  grammarPatterns,
  infoTopics,
  questions,
  sourceDocuments,
  sourcePages,
  vocabularyEntries,
} from "../db/schema";

export type SourceDocumentRow = typeof sourceDocuments.$inferSelect;

export interface DocumentWithQuality extends SourceDocumentRow {
  quality: Partial<Record<PageQuality, number>>;
  mappedChapters: number;
}

export function listDocumentsWithQuality(db: AppDatabase): DocumentWithQuality[] {
  const docs = db.select().from(sourceDocuments).orderBy(desc(sourceDocuments.importedAt)).all();
  return docs.map((doc) => {
    const quality: Partial<Record<PageQuality, number>> = {};
    db.select({ quality: sourcePages.quality, n: count() })
      .from(sourcePages)
      .where(eq(sourcePages.documentId, doc.id))
      .groupBy(sourcePages.quality)
      .all()
      .forEach((r) => (quality[r.quality] = r.n));
    const mappedChapters = db.select({ n: count() }).from(chapters).where(eq(chapters.documentId, doc.id)).get()?.n ?? 0;
    return { ...doc, quality, mappedChapters };
  });
}

export interface ReviewQueueRow {
  id: string;
  type: "vocabulary" | "grammar" | "dialogue" | "question" | "culture";
  titleKo: string;
  titleNe: string | null;
  status: "draft" | "in_review" | "rejected";
  updatedAt: number;
}

const QUEUE_STATUSES = ["draft", "in_review", "rejected"] as const;

/** Items waiting for a person: drafts, items in review and rejected items (newest first). */
export function listReviewQueue(db: AppDatabase, limit = 200): ReviewQueueRow[] {
  const rows: ReviewQueueRow[] = [
    ...db
      .select({ id: vocabularyEntries.id, titleKo: vocabularyEntries.hangul, titleNe: vocabularyEntries.meaningNe, status: vocabularyEntries.status, updatedAt: vocabularyEntries.updatedAt })
      .from(vocabularyEntries)
      .where(inArray(vocabularyEntries.status, [...QUEUE_STATUSES]))
      .all()
      .map((r) => ({ ...r, type: "vocabulary" as const })),
    ...db
      .select({ id: grammarPatterns.id, titleKo: grammarPatterns.pattern, titleNe: grammarPatterns.titleNe, status: grammarPatterns.status, updatedAt: grammarPatterns.updatedAt })
      .from(grammarPatterns)
      .where(inArray(grammarPatterns.status, [...QUEUE_STATUSES]))
      .all()
      .map((r) => ({ ...r, type: "grammar" as const })),
    ...db
      .select({ id: dialogues.id, titleKo: dialogues.titleKo, titleNe: dialogues.titleNe, status: dialogues.status, updatedAt: dialogues.updatedAt })
      .from(dialogues)
      .where(inArray(dialogues.status, [...QUEUE_STATUSES]))
      .all()
      .map((r) => ({ ...r, type: "dialogue" as const })),
    ...db
      .select({ id: questions.id, titleKo: questions.stemKo, titleNe: questions.stemNe, status: questions.status, updatedAt: questions.updatedAt })
      .from(questions)
      .where(inArray(questions.status, [...QUEUE_STATUSES]))
      .all()
      .map((r) => ({ ...r, type: "question" as const })),
    ...db
      .select({ id: infoTopics.id, titleKo: infoTopics.titleKo, titleNe: infoTopics.titleNe, status: infoTopics.status, updatedAt: infoTopics.updatedAt })
      .from(infoTopics)
      .where(inArray(infoTopics.status, [...QUEUE_STATUSES]))
      .all()
      .map((r) => ({ ...r, titleKo: r.titleKo ?? r.titleNe, type: "culture" as const })),
  ].map((r) => ({ ...r, status: r.status as ReviewQueueRow["status"], titleNe: r.titleNe || null }));
  return rows.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
}

/** First cited page per item, for the queue's "source page" column. */
export function firstSourcePages(db: AppDatabase, entityType: ContentEntityType, ids: readonly string[]): Map<string, number> {
  if (!ids.length) return new Map();
  const rows = db
    .select({ entityId: contentSourceRefs.entityId, page: min(contentSourceRefs.pageFrom) })
    .from(contentSourceRefs)
    .where(and(eq(contentSourceRefs.entityType, entityType), inArray(contentSourceRefs.entityId, [...ids])))
    .groupBy(contentSourceRefs.entityId)
    .all();
  return new Map(rows.filter((r) => r.page !== null).map((r) => [r.entityId, r.page as number]));
}
