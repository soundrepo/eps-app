import "server-only";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { and, asc, eq, inArray, ne as notEq, or } from "drizzle-orm";
import { AUTHORING_RULES } from "@/config/authoring";
import {
  AUTHORING_PACKAGE_FORMAT,
  CONTENT_PACKAGE_FORMAT,
  contentPackageSchema,
  packageItemSchema,
  type PackageItem,
} from "@/domain/schemas/content-package";
import type { Clock } from "../clock";
import type { AppDatabase, DbHandle } from "../db/client";
import {
  chapters,
  contentRevisions,
  contentSourceRefs,
  dialogueLines,
  dialogues,
  grammarExamples,
  grammarPatterns,
  importBatches,
  infoTopics,
  lessons,
  mediaAssets,
  questionOptions,
  questions,
  sourceDocuments,
  sourcePages,
  vocabularyEntries,
} from "../db/schema";
import { uuidv7 } from "../ids";
import { resolveInside } from "../storage/paths";

/* ─────────────────────────────── authoring package (export) ─────────────────────────────── */

/**
 * Everything an author needs for one lesson: the lesson's pages (exact extracted text with page
 * numbers and quality), the drafts already made from them, and the authoring rules. The package
 * stays on this computer; it is downloaded by the user, never sent anywhere by the app.
 */
export function buildAuthoringPackage(handle: DbHandle, lessonId: string) {
  const { db } = handle;
  const lesson = db
    .select({ id: lessons.id, number: lessons.number, titleKo: lessons.titleKo, titleNe: lessons.titleNe, pageFrom: lessons.pageFrom, pageTo: lessons.pageTo, documentId: chapters.documentId })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(eq(lessons.id, lessonId))
    .get();
  if (!lesson?.documentId || lesson.pageFrom === null || lesson.pageTo === null) return null;
  const doc = db.select().from(sourceDocuments).where(eq(sourceDocuments.id, lesson.documentId)).get();
  if (!doc) return null;
  const pages = db
    .select({ pageNumber: sourcePages.pageNumber, printedLabel: sourcePages.printedLabel, quality: sourcePages.quality, kind: sourcePages.pageKind, text: sourcePages.normalizedText, manualText: sourcePages.manualText, audioTracks: sourcePages.audioTracks })
    .from(sourcePages)
    .where(and(eq(sourcePages.documentId, doc.id), inArray(sourcePages.pageNumber, range(lesson.pageFrom, lesson.pageTo))))
    .orderBy(asc(sourcePages.pageNumber))
    .all()
    .map((p) => ({ ...p, text: p.manualText ?? p.text ?? "", manualText: undefined, textIsManual: !!p.manualText }));

  const refsOf = (entityType: string, ids: string[]) =>
    ids.length
      ? db
          .select({ id: contentSourceRefs.entityId, documentId: contentSourceRefs.documentId, pageFrom: contentSourceRefs.pageFrom, pageTo: contentSourceRefs.pageTo })
          .from(contentSourceRefs)
          .where(and(eq(contentSourceRefs.entityType, entityType as "vocabulary"), inArray(contentSourceRefs.entityId, ids), or(notEq(contentSourceRefs.note, "vocab_index"), eq(contentSourceRefs.note, "taught"))))
          .all()
      : [];
  const group = (rows: { id: string; documentId: string; pageFrom: number; pageTo: number | null }[]) => {
    const m = new Map<string, { documentId: string; pageFrom: number; pageTo: number | null }[]>();
    for (const r of rows) m.set(r.id, [...(m.get(r.id) ?? []), { documentId: r.documentId, pageFrom: r.pageFrom, pageTo: r.pageTo }]);
    return m;
  };

  const vocab = db.select().from(vocabularyEntries).where(eq(vocabularyEntries.lessonId, lessonId)).orderBy(asc(vocabularyEntries.sortOrder)).all();
  const grammar = db.select().from(grammarPatterns).where(eq(grammarPatterns.lessonId, lessonId)).orderBy(asc(grammarPatterns.sortOrder)).all();
  const dias = db.select().from(dialogues).where(eq(dialogues.lessonId, lessonId)).orderBy(asc(dialogues.sortOrder)).all();
  const infos = db.select().from(infoTopics).where(eq(infoTopics.lessonId, lessonId)).orderBy(asc(infoTopics.sortOrder)).all();
  const vRefs = group(refsOf("vocabulary", vocab.map((v) => v.id)));
  const gRefs = group(refsOf("grammar", grammar.map((g) => g.id)));
  const dRefs = group(refsOf("dialogue", dias.map((d) => d.id)));
  const iRefs = group(refsOf("info", infos.map((i) => i.id)));
  const key = (row: { externalKey: string | null; id: string }) => row.externalKey ?? row.id;

  return {
    format: AUTHORING_PACKAGE_FORMAT,
    schemaVersion: 1,
    returnFormat: { format: CONTENT_PACKAGE_FORMAT, schemaVersion: 1 },
    document: { id: doc.id, title: doc.title, edition: doc.edition, permissionStatus: doc.permissionStatus, licenceNote: doc.licenceNote },
    lesson: { id: lesson.id, number: lesson.number, titleKo: lesson.titleKo, titleNe: lesson.titleNe, pageFrom: lesson.pageFrom, pageTo: lesson.pageTo },
    rules: AUTHORING_RULES,
    pages,
    /** Current items, already in content-package shape: fill the Nepali fields and send them back. */
    items: [
      ...vocab.filter((v) => v.status === "draft").map((v) => ({ type: "vocabulary", id: v.id, externalKey: key(v), lessonId, sourceRefs: vRefs.get(v.id) ?? [], hangul: v.hangul, glossEn: v.glossEn, meaningNe: v.meaningNe, partOfSpeech: v.partOfSpeech, exampleKo: v.exampleKo, exampleNe: v.exampleNe, notesNe: v.notesNe })),
      ...grammar.filter((g) => g.status === "draft").map((g) => ({ type: "grammar", id: g.id, externalKey: key(g), lessonId, sourceRefs: gRefs.get(g.id) ?? [], pattern: g.pattern, titleNe: g.titleNe, meaningNe: g.meaningNe, explanationNe: g.explanationNe, level: g.level, examples: [] as unknown[] })),
      ...dias.filter((d) => d.status === "draft").map((d) => ({ type: "dialogue", id: d.id, externalKey: key(d), lessonId, sourceRefs: dRefs.get(d.id) ?? [], titleKo: d.titleKo, titleNe: d.titleNe, contextNe: d.contextNe, lines: [] as unknown[] })),
      ...infos.filter((i) => i.status === "draft").map((i) => ({ type: "info", id: i.id, externalKey: key(i), lessonId, sourceRefs: iRefs.get(i.id) ?? [], titleKo: i.titleKo, titleNe: i.titleNe, bodyNe: i.bodyNe, category: i.category })),
    ],
    alreadyReviewed: {
      vocabulary: vocab.filter((v) => v.status !== "draft").map((v) => v.hangul),
      grammar: grammar.filter((g) => g.status !== "draft").map((g) => g.pattern),
    },
  };
}

function range(a: number, b: number): number[] {
  return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
}

/* ─────────────────────────────── content package (import) ─────────────────────────────── */

export interface PackageReport {
  items: number;
  created: number;
  updated: number;
  conflicts: { index: number; externalKey: string; reason: "reviewed" | "type_mismatch" }[];
  invalid: { index: number; message: string }[];
  batchId: string | null;
}

export class PackageError extends Error {
  constructor(
    readonly code: "invalid_json" | "invalid_package" | "invalid_token",
    message: string,
  ) {
    super(message);
    this.name = "PackageError";
  }
}

const TABLES = { vocabulary: vocabularyEntries, grammar: grammarPatterns, dialogue: dialogues, info: infoTopics, question: questions } as const;
type AnyTable = typeof vocabularyEntries;

const ROLLBACK = Symbol("dry-run rollback");

/** Validate (dryRun) or import a content package. Everything lands as a draft. */
export function importContentPackage(handle: DbHandle, raw: string, options: { dryRun: boolean; clock: Clock; fileSha256?: string }): PackageReport {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new PackageError("invalid_json", "not JSON");
  }
  const pkg = contentPackageSchema.safeParse(json);
  if (!pkg.success) throw new PackageError("invalid_package", pkg.error.issues[0]?.message ?? "not a content package");

  const { db } = handle;
  const now = options.clock.now();
  const rawItems = pkg.data.items;
  const report: PackageReport = { items: rawItems.length, created: 0, updated: 0, conflicts: [], invalid: [], batchId: null };
  const pageCounts = new Map(db.select({ id: sourceDocuments.id, n: sourceDocuments.pageCount }).from(sourceDocuments).all().map((d) => [d.id, d.n]));
  const lessonIds = new Set(db.select({ id: lessons.id }).from(lessons).all().map((l) => l.id));
  const audioIds = new Set(db.select({ id: mediaAssets.id, kind: mediaAssets.kind }).from(mediaAssets).all().filter((m) => m.kind === "audio").map((m) => m.id));

  try {
    importInTransaction();
  } catch (err) {
    // A dry run builds the full report, then rolls everything back (batch row included).
    if (err !== ROLLBACK) throw err;
    report.batchId = null;
  }
  return report;

  function importInTransaction() {
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    const batchId = uuidv7(now);
    t.insert(importBatches).values({ id: batchId, kind: "content_package", fileSha256: options.fileSha256 ?? null, schemaVersion: 1, summary: {}, createdAt: now }).run();
    report.batchId = batchId;

    rawItems.forEach((rawItem, index) => {
      const parsed = packageItemSchema.safeParse(rawItem);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        report.invalid.push({ index, message: `${issue?.path.join(".") || "item"}: ${issue?.message ?? "invalid"}` });
        return;
      }
      const item = parsed.data;
      const badRef = item.sourceRefs.find((r) => {
        const n = pageCounts.get(r.documentId);
        return n === undefined || (n !== null && (r.pageFrom > n || (r.pageTo ?? r.pageFrom) > n)) || (r.pageTo != null && r.pageTo < r.pageFrom);
      });
      if (badRef) return void report.invalid.push({ index, message: `sourceRefs: page ${badRef.pageFrom} is not in document ${badRef.documentId}` });
      if (item.lessonId && !lessonIds.has(item.lessonId)) return void report.invalid.push({ index, message: `lessonId: unknown lesson ${item.lessonId}` });
      if (item.type === "question" && item.audioAssetId && !audioIds.has(item.audioAssetId)) {
        return void report.invalid.push({ index, message: `audioAssetId: no imported audio file ${item.audioAssetId}` });
      }

      const table = TABLES[item.type] as unknown as AnyTable;
      const existing = item.id
        ? t.select({ id: table.id, status: table.status, version: table.version }).from(table).where(eq(table.id, item.id)).get()
        : t.select({ id: table.id, status: table.status, version: table.version }).from(table).where(eq(table.externalKey, item.externalKey)).get();
      if (item.id && !existing) {
        // An id that isn't in this table: wrong type or from another database.
        return void report.conflicts.push({ index, externalKey: item.externalKey, reason: "type_mismatch" });
      }
      if (existing && existing.status !== "draft") return void report.conflicts.push({ index, externalKey: item.externalKey, reason: "reviewed" });

      const id = existing?.id ?? uuidv7(now);
      const version = existing ? existing.version + 1 : 1;
      writeItem(t, item, id, !existing, version, batchId, now);
      if (item.sourceRefs.length) {
        const entityType = item.type === "info" ? "info" : item.type;
        t.delete(contentSourceRefs).where(and(eq(contentSourceRefs.entityType, entityType), eq(contentSourceRefs.entityId, id), or(notEq(contentSourceRefs.note, "vocab_index"), eq(contentSourceRefs.note, "taught")))).run();
        for (const r of item.sourceRefs) {
          t.insert(contentSourceRefs).values({ id: uuidv7(now), entityType, entityId: id, documentId: r.documentId, pageFrom: r.pageFrom, pageTo: r.pageTo ?? r.pageFrom, lessonId: item.lessonId ?? null, note: "authored" }).run();
        }
      }
      t.insert(contentRevisions).values({ id: uuidv7(now), entityType: item.type, entityId: id, version, action: "imported", snapshot: { ...item }, note: `batch ${batchId}`, createdAt: now }).run();
      if (existing) report.updated++;
      else report.created++;
    });

    t.update(importBatches).set({ summary: { created: report.created, updated: report.updated, conflicts: report.conflicts.length, invalid: report.invalid.length } }).where(eq(importBatches.id, batchId)).run();
    if (options.dryRun) throw ROLLBACK;
  });
  }
}

function writeItem(t: AppDatabase, item: PackageItem, id: string, isNew: boolean, version: number, batchId: string, now: number) {
  const origin = item.sourceRefs.length ? ("source_authored" as const) : ("manual_original" as const);
  const common = { lessonId: item.lessonId ?? null, version, importBatchId: batchId, updatedAt: now };
  const fresh = { id, status: "draft" as const, origin, externalKey: item.externalKey, createdAt: now };
  if (item.type === "vocabulary") {
    const v = { hangul: item.hangul, hangulSearch: item.hangul.normalize("NFC").replace(/\s+/g, ""), meaningNe: item.meaningNe, glossEn: item.glossEn ?? null, partOfSpeech: item.partOfSpeech, exampleKo: item.exampleKo ?? null, exampleNe: item.exampleNe ?? null, notesNe: item.notesNe ?? null, ...common };
    if (isNew) t.insert(vocabularyEntries).values({ ...v, ...fresh }).run();
    else t.update(vocabularyEntries).set(v).where(eq(vocabularyEntries.id, id)).run();
  } else if (item.type === "grammar") {
    const g = { pattern: item.pattern, titleNe: item.titleNe, meaningNe: item.meaningNe, explanationNe: item.explanationNe, level: item.level, ...common };
    if (isNew) t.insert(grammarPatterns).values({ ...g, ...fresh }).run();
    else t.update(grammarPatterns).set(g).where(eq(grammarPatterns.id, id)).run();
    t.delete(grammarExamples).where(eq(grammarExamples.patternId, id)).run();
    item.examples.forEach((ex, i) => t.insert(grammarExamples).values({ id: uuidv7(now), patternId: id, position: i + 1, korean: ex.korean, nepali: ex.nepali }).run());
  } else if (item.type === "dialogue") {
    const d = { titleKo: item.titleKo, titleNe: item.titleNe, contextNe: item.contextNe ?? null, ...common };
    if (isNew) t.insert(dialogues).values({ ...d, ...fresh }).run();
    else t.update(dialogues).set(d).where(eq(dialogues.id, id)).run();
    t.delete(dialogueLines).where(eq(dialogueLines.dialogueId, id)).run();
    item.lines.forEach((l, i) => t.insert(dialogueLines).values({ id: uuidv7(now), dialogueId: id, position: i + 1, ...l }).run());
  } else if (item.type === "question") {
    const q = {
      section: item.section,
      family: item.family,
      stemKo: item.stemKo,
      passageKo: item.passageKo ?? null,
      transcriptKo: item.transcriptKo ?? null,
      stemNe: item.stemNe ?? null,
      correctOption: item.correctOption,
      explanationNe: item.explanationNe,
      skillNoteNe: item.skillNoteNe ?? null,
      difficulty: item.difficulty,
      audioAssetId: item.audioAssetId ?? null,
      ...common,
    };
    if (isNew) t.insert(questions).values({ ...q, ...fresh }).run();
    else t.update(questions).set(q).where(eq(questions.id, id)).run();
    t.delete(questionOptions).where(eq(questionOptions.questionId, id)).run();
    item.options.forEach((o, i) => t.insert(questionOptions).values({ id: uuidv7(now), questionId: id, position: i + 1, textKo: o.textKo, textNe: o.textNe ?? null }).run());
  } else {
    const n = { titleKo: item.titleKo ?? null, titleNe: item.titleNe, bodyNe: item.bodyNe, category: item.category, ...common };
    if (isNew) t.insert(infoTopics).values({ ...n, ...fresh }).run();
    else t.update(infoTopics).set(n).where(eq(infoTopics.id, id)).run();
  }
}

/* ─────────────────────────────── staging (check → apply) ─────────────────────────────── */

export const PACKAGE_STAGING_TTL_MS = 60 * 60 * 1000;
const stagedPath = (dataDir: string, token: string) => resolveInside(dataDir, path.join("tmp", `content-${token}.json`));

export function stagePackage(dataDir: string, raw: string): string {
  const token = randomUUID();
  const file = stagedPath(dataDir, token);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, raw, "utf8");
  return token;
}

export function readStagedPackage(dataDir: string, token: string, now: number): string {
  if (!/^[0-9a-f-]{36}$/.test(token)) throw new PackageError("invalid_token", "bad token");
  const file = stagedPath(dataDir, token);
  if (!fs.existsSync(file) || now - fs.statSync(file).mtimeMs > PACKAGE_STAGING_TTL_MS) throw new PackageError("invalid_token", "staged package not found");
  return fs.readFileSync(file, "utf8");
}

export function discardStagedPackage(dataDir: string, token: string): void {
  if (/^[0-9a-f-]{36}$/.test(token)) fs.rmSync(stagedPath(dataDir, token), { force: true });
}
