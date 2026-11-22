import "server-only";
import { and, asc, count, desc, eq, gte, inArray, like, lte, or, sql } from "drizzle-orm";
import type { PageKind, PageQuality, PageReviewStatus } from "@/domain/model/enums";
import type { AppDatabase } from "../db/client";
import { extractionJobs, sourceDocuments, sourcePages } from "../db/schema";

export type SourceDocumentRow = typeof sourceDocuments.$inferSelect;
export type SourcePageRow = typeof sourcePages.$inferSelect;
export type ExtractionJobRow = typeof extractionJobs.$inferSelect;

/* ─────────────────────────────── documents ─────────────────────────────── */

export function findDocumentBySha(db: AppDatabase, sha256: string): SourceDocumentRow | null {
  return db.select().from(sourceDocuments).where(eq(sourceDocuments.sha256, sha256)).get() ?? null;
}

export function getDocument(db: AppDatabase, id: string): SourceDocumentRow | null {
  return db.select().from(sourceDocuments).where(eq(sourceDocuments.id, id)).get() ?? null;
}

export function listDocuments(db: AppDatabase): SourceDocumentRow[] {
  return db.select().from(sourceDocuments).orderBy(desc(sourceDocuments.importedAt)).all();
}

export function insertDocument(db: AppDatabase, values: typeof sourceDocuments.$inferInsert): SourceDocumentRow {
  return db.insert(sourceDocuments).values(values).returning().get();
}

export function updateDocument(db: AppDatabase, id: string, patch: Partial<typeof sourceDocuments.$inferInsert>): void {
  db.update(sourceDocuments).set(patch).where(eq(sourceDocuments.id, id)).run();
}

/* ───────────────────────────────── pages ───────────────────────────────── */

export type PageUpsert = Omit<typeof sourcePages.$inferInsert, "reviewStatus" | "manualText" | "reviewedAt" | "pageKind" | "pageKindConfirmed">;

/**
 * Insert or refresh an extracted page. Re-extraction never overwrites the reviewer's decisions
 * (review status, manual text, confirmed page kind).
 */
export function upsertPage(db: AppDatabase, page: PageUpsert): void {
  const extracted: Partial<PageUpsert> = { ...page };
  delete extracted.id;
  delete extracted.documentId;
  delete extracted.pageNumber;
  db.insert(sourcePages)
    .values(page)
    .onConflictDoUpdate({ target: [sourcePages.documentId, sourcePages.pageNumber], set: extracted })
    .run();
}

export function getPage(db: AppDatabase, documentId: string, pageNumber: number): SourcePageRow | null {
  return (
    db
      .select()
      .from(sourcePages)
      .where(and(eq(sourcePages.documentId, documentId), eq(sourcePages.pageNumber, pageNumber)))
      .get() ?? null
  );
}

export interface PageListFilter {
  qualities?: readonly PageQuality[];
  reviewStatuses?: readonly PageReviewStatus[];
  from?: number;
  to?: number;
}

/** Page summaries (no text) for lists and reports. */
export function listPageSummaries(db: AppDatabase, documentId: string, filter: PageListFilter = {}) {
  return db
    .select({
      pageNumber: sourcePages.pageNumber,
      printedLabel: sourcePages.printedLabel,
      quality: sourcePages.quality,
      qualityReasons: sourcePages.qualityReasons,
      reviewStatus: sourcePages.reviewStatus,
      pageKind: sourcePages.pageKind,
      pageKindConfirmed: sourcePages.pageKindConfirmed,
      charCount: sourcePages.charCount,
      hangulCount: sourcePages.hangulCount,
      imageOps: sourcePages.imageOps,
      audioTracks: sourcePages.audioTracks,
    })
    .from(sourcePages)
    .where(
      and(
        eq(sourcePages.documentId, documentId),
        filter.qualities?.length ? inArray(sourcePages.quality, [...filter.qualities]) : undefined,
        filter.reviewStatuses?.length ? inArray(sourcePages.reviewStatus, [...filter.reviewStatuses]) : undefined,
        filter.from ? gte(sourcePages.pageNumber, filter.from) : undefined,
        filter.to ? lte(sourcePages.pageNumber, filter.to) : undefined,
      ),
    )
    .orderBy(asc(sourcePages.pageNumber))
    .all();
}

export function qualityCounts(db: AppDatabase, documentId: string): Partial<Record<PageQuality, number>> {
  const out: Partial<Record<PageQuality, number>> = {};
  db.select({ quality: sourcePages.quality, n: count() })
    .from(sourcePages)
    .where(eq(sourcePages.documentId, documentId))
    .groupBy(sourcePages.quality)
    .all()
    .forEach((r) => (out[r.quality] = r.n));
  return out;
}

export function setPageReview(
  db: AppDatabase,
  documentId: string,
  pageNumber: number,
  review: { status: PageReviewStatus; manualText?: string | null },
  now: number,
): void {
  db.update(sourcePages)
    .set({
      reviewStatus: review.status,
      manualText: review.status === "manual_text" ? (review.manualText ?? null) : null,
      reviewedAt: now,
    })
    .where(and(eq(sourcePages.documentId, documentId), eq(sourcePages.pageNumber, pageNumber)))
    .run();
}

export function setPageKinds(db: AppDatabase, documentId: string, kinds: ReadonlyMap<number, PageKind>): void {
  db.transaction((tx) => {
    for (const [pageNumber, kind] of kinds) {
      tx.update(sourcePages)
        .set({ pageKind: kind, pageKindConfirmed: true })
        .where(and(eq(sourcePages.documentId, documentId), eq(sourcePages.pageNumber, pageNumber)))
        .run();
    }
  });
}

/** Full-text page search: trigram FTS for ≥ 3 characters, LIKE for shorter queries. */
export function searchPages(db: AppDatabase, documentId: string, query: string, limit = 50): { pageNumber: number }[] {
  const q = query.normalize("NFC").trim();
  if (!q) return [];
  if ([...q].length >= 3) {
    const phrase = `"${q.replaceAll('"', '""')}"`;
    return db
      .select({ pageNumber: sourcePages.pageNumber })
      .from(sourcePages)
      .where(
        and(
          eq(sourcePages.documentId, documentId),
          sql`${sourcePages}.rowid IN (SELECT rowid FROM source_pages_fts WHERE source_pages_fts MATCH ${phrase})`,
        ),
      )
      .orderBy(asc(sourcePages.pageNumber))
      .limit(limit)
      .all();
  }
  const pattern = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
  return db
    .select({ pageNumber: sourcePages.pageNumber })
    .from(sourcePages)
    .where(
      and(
        eq(sourcePages.documentId, documentId),
        or(like(sourcePages.normalizedText, pattern), like(sourcePages.manualText, pattern)),
      ),
    )
    .orderBy(asc(sourcePages.pageNumber))
    .limit(limit)
    .all();
}

/* ────────────────────────────────── jobs ────────────────────────────────── */

export function createJob(db: AppDatabase, values: typeof extractionJobs.$inferInsert): ExtractionJobRow {
  return db.insert(extractionJobs).values(values).returning().get();
}

export function getJob(db: AppDatabase, id: string): ExtractionJobRow | null {
  return db.select().from(extractionJobs).where(eq(extractionJobs.id, id)).get() ?? null;
}

export function latestJobFor(db: AppDatabase, documentId: string): ExtractionJobRow | null {
  return (
    db.select().from(extractionJobs).where(eq(extractionJobs.documentId, documentId)).orderBy(desc(extractionJobs.createdAt)).limit(1).get() ??
    null
  );
}

/** Oldest job waiting to run (queued, or interrupted by a restart). */
export function nextRunnableJob(db: AppDatabase): ExtractionJobRow | null {
  return (
    db
      .select()
      .from(extractionJobs)
      .where(inArray(extractionJobs.status, ["queued", "interrupted"]))
      .orderBy(asc(extractionJobs.createdAt))
      .limit(1)
      .get() ?? null
  );
}

export function updateJob(db: AppDatabase, id: string, patch: Partial<typeof extractionJobs.$inferInsert>): void {
  db.update(extractionJobs).set(patch).where(eq(extractionJobs.id, id)).run();
}

/** Jobs left "running" by a process that is gone (no heartbeat) become resumable. */
export function markStaleJobsInterrupted(db: AppDatabase, staleBefore: number): number {
  const res = db
    .update(extractionJobs)
    .set({ status: "interrupted" })
    .where(and(eq(extractionJobs.status, "running"), or(lte(extractionJobs.heartbeatAt, staleBefore), sql`${extractionJobs.heartbeatAt} IS NULL`)))
    .run();
  return res.changes;
}
