import "server-only";
import { createHash } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getBookProfile } from "@/config/book-profiles";
import { largestHangulLines } from "@/domain/content/headings";
import { parseVocabularyIndexPage } from "@/domain/content/vocab-index";
import type { TextItem } from "@/domain/pdf/text";
import type { Clock } from "../clock";
import type { DbHandle } from "../db/client";
import { chapters, contentRevisions, contentSourceRefs, dialogues, grammarPatterns, infoTopics, lessons, sourcePages, vocabularyEntries } from "../db/schema";
import { uuidv7 } from "../ids";
import { getDocument } from "../repositories/sources";

/**
 * Draft generation from an imported textbook. Everything created here is a DRAFT with an empty
 * Nepali meaning and exact page references; nothing reaches learners until a person writes the
 * Nepali, reviews and publishes it. Items a reviewer has already moved past "draft" are never
 * overwritten, so generation can be re-run safely.
 */

export interface VocabularyDraftReport {
  indexPages: number[];
  entries: number;
  created: number;
  updated: number;
  /** Already in review/published (or edited) — left untouched. */
  kept: number;
  /** Referenced page is outside every mapped lesson (structure not applied, or front matter). */
  withoutLesson: number;
  /** Referenced page outside the document. */
  invalidPages: number;
  unparsedRows: number;
}

export class DraftError extends Error {
  constructor(
    readonly code: "not_found" | "not_extracted" | "no_index",
    message: string,
  ) {
    super(message);
    this.name = "DraftError";
  }
}

const shortHash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 16);

/** Pages that hold the vocabulary index: confirmed page kinds first, else the book profile. */
export function vocabularyIndexPages(handle: DbHandle, documentId: string, profileKey: string | null): number[] {
  const confirmed = handle.db
    .select({ n: sourcePages.pageNumber })
    .from(sourcePages)
    .where(and(eq(sourcePages.documentId, documentId), eq(sourcePages.pageKind, "vocab_index")))
    .orderBy(asc(sourcePages.pageNumber))
    .all()
    .map((r) => r.n);
  if (confirmed.length) return confirmed;
  const profile = profileKey ? getBookProfile(profileKey) : undefined;
  const range = profile?.fixedRanges.find((r) => r.kind === "vocab_index");
  return range ? Array.from({ length: range.to - range.from + 1 }, (_, i) => range.from + i) : [];
}

/** Vocabulary items drafted from a document's index (distinct items with an index reference). */
export function countIndexedVocabulary(handle: DbHandle, documentId: string): number {
  return (
    handle.db
      .select({ n: sql<number>`count(distinct ${contentSourceRefs.entityId})` })
      .from(contentSourceRefs)
      .where(and(eq(contentSourceRefs.entityType, "vocabulary"), eq(contentSourceRefs.documentId, documentId), eq(contentSourceRefs.note, "vocab_index")))
      .get()?.n ?? 0
  );
}

/** Lessons mapped from this document, as page ranges. */
function lessonRanges(handle: DbHandle, documentId: string) {
  return handle.db
    .select({ id: lessons.id, pageFrom: lessons.pageFrom, pageTo: lessons.pageTo })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(eq(chapters.documentId, documentId))
    .all()
    .filter((l): l is { id: string; pageFrom: number; pageTo: number } => l.pageFrom !== null && l.pageTo !== null);
}

export function generateVocabularyDrafts(handle: DbHandle, documentId: string, clock: Clock, options: { profileKey?: string } = {}): VocabularyDraftReport {
  const { db } = handle;
  const doc = getDocument(db, documentId);
  if (!doc) throw new DraftError("not_found", "document not found");
  if (doc.extractionStatus !== "completed" && doc.extractionStatus !== "partial") throw new DraftError("not_extracted", "text not extracted yet");
  const pages = vocabularyIndexPages(handle, documentId, options.profileKey ?? doc.bookProfileKey);
  if (!pages.length) throw new DraftError("no_index", "no vocabulary index pages known for this document");

  const report: VocabularyDraftReport = { indexPages: pages, entries: 0, created: 0, updated: 0, kept: 0, withoutLesson: 0, invalidPages: 0, unparsedRows: 0 };
  const ranges = lessonRanges(handle, documentId);
  const lessonFor = (pdfPage: number) => ranges.find((l) => pdfPage >= l.pageFrom && pdfPage <= l.pageTo)?.id ?? null;
  const pageCount = doc.pageCount ?? 0;
  const now = clock.now();

  const rows = db
    .select({ pageNumber: sourcePages.pageNumber, items: sourcePages.textItems })
    .from(sourcePages)
    .where(and(eq(sourcePages.documentId, documentId), inArray(sourcePages.pageNumber, pages)))
    .orderBy(asc(sourcePages.pageNumber))
    .all();

  db.transaction((tx) => {
    const t = tx as unknown as typeof db;
    let sort = 0;
    for (const page of rows) {
      // Page geometry isn't stored; A4/B5 textbooks share these proportions closely enough for
      // the header/footer band and the column gutter search.
      const items = (page.items as TextItem[] | null) ?? [];
      const width = Math.max(595, ...items.map((i) => i.x + i.w));
      const height = Math.max(842, ...items.map((i) => i.y + i.h));
      const parsed = parseVocabularyIndexPage(items, width, height);
      report.unparsedRows += parsed.unparsedRows;

      for (const entry of parsed.entries) {
        report.entries++;
        sort++;
        const pdfPages = entry.pages.map((p) => p + doc.pageLabelOffset).filter((p) => p >= 1 && p <= pageCount);
        if (pdfPages.length !== entry.pages.length) report.invalidPages++;
        const taught = pdfPages[0] ?? null;
        const lessonId = taught ? lessonFor(taught) : null;
        if (!lessonId) report.withoutLesson++;

        const externalKey = `src-${documentId}-v-${shortHash(`${entry.hangul}|${entry.pages.join(",")}|${entry.glossEn ?? ""}`)}`;
        const existing = t
          .select({ id: vocabularyEntries.id, status: vocabularyEntries.status, version: vocabularyEntries.version })
          .from(vocabularyEntries)
          .where(eq(vocabularyEntries.externalKey, externalKey))
          .get();
        if (existing && (existing.status !== "draft" || existing.version > 1)) {
          report.kept++;
          continue;
        }

        const values = {
          lessonId,
          hangul: entry.hangul,
          hangulSearch: entry.hangul.normalize("NFC").replace(/\s+/g, ""),
          glossEn: entry.glossEn,
          sortOrder: 10_000 + sort,
          updatedAt: now,
        };
        let id: string;
        if (existing) {
          id = existing.id;
          t.update(vocabularyEntries).set(values).where(eq(vocabularyEntries.id, id)).run();
          report.updated++;
        } else {
          id = uuidv7(now);
          t.insert(vocabularyEntries)
            .values({ id, ...values, meaningNe: "", status: "draft", origin: "source_extracted", externalKey, createdAt: now })
            .run();
          t.insert(contentRevisions)
            .values({ id: uuidv7(now), entityType: "vocabulary", entityId: id, version: 1, action: "created", snapshot: { ...values, from: "vocab_index" }, note: `index p.${page.pageNumber}`, createdAt: now })
            .run();
          report.created++;
        }

        // Source references: the page where the word is taught, plus the index page itself.
        t.delete(contentSourceRefs).where(and(eq(contentSourceRefs.entityType, "vocabulary"), eq(contentSourceRefs.entityId, id))).run();
        for (const p of pdfPages) {
          t.insert(contentSourceRefs)
            .values({ id: uuidv7(now), entityType: "vocabulary", entityId: id, documentId, pageFrom: p, pageTo: p, lessonId: lessonFor(p), note: "taught" })
            .run();
        }
        t.insert(contentSourceRefs)
          .values({ id: uuidv7(now), entityType: "vocabulary", entityId: id, documentId, pageFrom: page.pageNumber, pageTo: page.pageNumber, lessonId: null, note: "vocab_index" })
          .run();
      }
    }
  });
  return report;
}

/* ───────────── grammar, dialogue and culture drafts from section pages ───────────── */

export interface SectionDraftReport {
  grammar: { created: number; kept: number };
  dialogues: { created: number; kept: number };
  culture: { created: number; kept: number };
  /** Section pages where no heading could be read (listed for review). */
  pagesWithoutHeading: number[];
}

type SectionTable = typeof grammarPatterns | typeof dialogues | typeof infoTopics;

/**
 * One grammar draft per heading on grammar pages, one dialogue draft per conversation page (title
 * + page + its audio-track numbers; the lines are written by the author, never guessed), and one
 * culture-topic draft per culture page. Needs confirmed page kinds (apply the structure first).
 */
export function generateSectionDrafts(handle: DbHandle, documentId: string, clock: Clock): SectionDraftReport {
  const { db } = handle;
  const doc = getDocument(db, documentId);
  if (!doc) throw new DraftError("not_found", "document not found");
  const pages = db
    .select({ n: sourcePages.pageNumber, kind: sourcePages.pageKind, items: sourcePages.textItems, tracks: sourcePages.audioTracks })
    .from(sourcePages)
    .where(and(eq(sourcePages.documentId, documentId), inArray(sourcePages.pageKind, ["grammar", "conversation", "culture"])))
    .orderBy(asc(sourcePages.pageNumber))
    .all();
  if (!pages.length) throw new DraftError("no_index", "no grammar/conversation/culture pages are mapped yet");

  const ranges = lessonRanges(handle, documentId);
  const lessonFor = (p: number) => ranges.find((l) => p >= l.pageFrom && p <= l.pageTo)?.id ?? null;
  const now = clock.now();
  const report: SectionDraftReport = { grammar: { created: 0, kept: 0 }, dialogues: { created: 0, kept: 0 }, culture: { created: 0, kept: 0 }, pagesWithoutHeading: [] };

  db.transaction((tx) => {
    const t = tx as unknown as typeof db;
    const exists = (table: SectionTable, externalKey: string) =>
      t.select({ id: table.id, status: table.status, version: table.version }).from(table).where(eq(table.externalKey, externalKey)).get();
    const addRefs = (entityType: "grammar" | "dialogue" | "info", entityId: string, page: number, note: string | null) => {
      t.delete(contentSourceRefs).where(and(eq(contentSourceRefs.entityType, entityType), eq(contentSourceRefs.entityId, entityId))).run();
      t.insert(contentSourceRefs).values({ id: uuidv7(now), entityType, entityId, documentId, pageFrom: page, pageTo: page, lessonId: lessonFor(page), note }).run();
    };
    const created = (entityType: "grammar" | "dialogue" | "info", entityId: string, snapshot: Record<string, unknown>, page: number) =>
      t.insert(contentRevisions).values({ id: uuidv7(now), entityType, entityId, version: 1, action: "created", snapshot, note: `p.${page}`, createdAt: now }).run();

    for (const page of pages) {
      const items = (page.items as TextItem[] | null) ?? [];
      const headings = largestHangulLines(items);
      if (!headings.length) {
        report.pagesWithoutHeading.push(page.n);
        continue;
      }
      const lessonId = lessonFor(page.n);

      if (page.kind === "grammar") {
        headings.forEach((pattern, i) => {
          const externalKey = `src-${documentId}-g-${page.n}-${i + 1}`;
          const found = exists(grammarPatterns, externalKey);
          if (found && (found.status !== "draft" || found.version > 1)) return void report.grammar.kept++;
          const id = found?.id ?? uuidv7(now);
          if (found) t.update(grammarPatterns).set({ pattern, lessonId, updatedAt: now }).where(eq(grammarPatterns.id, id)).run();
          else {
            t.insert(grammarPatterns).values({ id, lessonId, pattern, sortOrder: page.n * 10 + i, status: "draft", origin: "source_extracted", externalKey, createdAt: now, updatedAt: now }).run();
            created("grammar", id, { pattern, lessonId }, page.n);
            report.grammar.created++;
          }
          addRefs("grammar", id, page.n, null);
        });
      } else if (page.kind === "conversation") {
        const externalKey = `src-${documentId}-d-${page.n}`;
        const titleKo = headings[0];
        const found = exists(dialogues, externalKey);
        if (found && (found.status !== "draft" || found.version > 1)) {
          report.dialogues.kept++;
          continue;
        }
        const id = found?.id ?? uuidv7(now);
        if (found) t.update(dialogues).set({ titleKo, lessonId, updatedAt: now }).where(eq(dialogues.id, id)).run();
        else {
          t.insert(dialogues).values({ id, lessonId, titleKo, sortOrder: page.n, status: "draft", origin: "source_extracted", externalKey, createdAt: now, updatedAt: now }).run();
          created("dialogue", id, { titleKo, lessonId, tracks: page.tracks }, page.n);
          report.dialogues.created++;
        }
        addRefs("dialogue", id, page.n, page.tracks.length ? `tracks:${page.tracks.join(",")}` : null);
      } else {
        const externalKey = `src-${documentId}-i-${page.n}`;
        const titleKo = headings[0];
        const found = exists(infoTopics, externalKey);
        if (found && (found.status !== "draft" || found.version > 1)) {
          report.culture.kept++;
          continue;
        }
        const id = found?.id ?? uuidv7(now);
        if (found) t.update(infoTopics).set({ titleKo, lessonId, updatedAt: now }).where(eq(infoTopics.id, id)).run();
        else {
          t.insert(infoTopics).values({ id, lessonId, titleKo, titleNe: "", category: "culture", sortOrder: page.n, status: "draft", origin: "source_extracted", externalKey, createdAt: now, updatedAt: now }).run();
          created("info", id, { titleKo, lessonId }, page.n);
          report.culture.created++;
        }
        addRefs("info", id, page.n, null);
      }
    }
  });
  return report;
}
