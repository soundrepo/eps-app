import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  validateDialogue,
  validateGrammar,
  validateInfo,
  validateLesson,
  validateQuestion,
  validateVocabulary,
  type SourceRefInput,
  type ValidationContext,
  type ValidationIssue,
} from "@/domain/content/validation";
import { applyTransition, type ApprovalChecklist, type WorkflowAction } from "@/domain/content/workflow";
import type { ContentOrigin, ContentStatus } from "@/domain/model/enums";
import type { ContentEditType, DialogueEdit, GrammarEdit, InfoEdit, LessonEdit, QuestionEdit, VocabularyEdit } from "@/domain/schemas/content";
import type { Clock } from "../clock";
import type { AppDatabase, DbHandle } from "../db/client";
import {
  contentRevisions,
  contentSourceRefs,
  dialogueLines,
  dialogues,
  grammarExamples,
  grammarPatterns,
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

/**
 * Editing and review workflow for Content Studio. Every save bumps the version and stores a
 * revision snapshot; every workflow step re-runs validation on the server (never trusting the
 * client); published rows are never edited in place — "revise" makes a new draft that replaces
 * the published version only when it is approved.
 */

type Entity = "vocabulary" | "grammar" | "dialogue" | "info" | "lesson" | "question";
const ENTITY: Record<ContentEditType, Entity> = { vocabulary: "vocabulary", grammar: "grammar", dialogue: "dialogue", info: "info", lesson: "lesson", question: "question" };
const TABLE = { vocabulary: vocabularyEntries, grammar: grammarPatterns, dialogue: dialogues, info: infoTopics, lesson: lessons, question: questions } as const;
type AnyTable = typeof vocabularyEntries;
const table = (type: ContentEditType) => TABLE[type] as unknown as AnyTable;

export class ContentError extends Error {
  constructor(
    readonly code: "not_found" | "not_editable" | "transition_refused",
    message: string,
    readonly reason?: string,
  ) {
    super(message);
    this.name = "ContentError";
  }
}

interface Common {
  id: string;
  status: ContentStatus;
  origin: ContentOrigin;
  version: number;
  revisionOfId: string | null;
  lessonId: string | null;
  updatedAt: number;
}

export interface SourceRefView {
  documentId: string;
  documentTitle: string;
  pageFrom: number;
  pageTo: number | null;
  note: string | null;
}

export interface LoadedItem {
  type: ContentEditType;
  common: Common;
  /** Current editable fields (shape depends on type). */
  fields: VocabularyEdit | GrammarEdit | DialogueEdit | InfoEdit | LessonEdit | QuestionEdit;
  sourceRefs: SourceRefView[];
  issues: ValidationIssue[];
}

function refsFor(db: AppDatabase, type: ContentEditType, id: string): SourceRefView[] {
  return db
    .select({
      documentId: contentSourceRefs.documentId,
      documentTitle: sourceDocuments.title,
      pageFrom: contentSourceRefs.pageFrom,
      pageTo: contentSourceRefs.pageTo,
      note: contentSourceRefs.note,
    })
    .from(contentSourceRefs)
    .innerJoin(sourceDocuments, eq(sourceDocuments.id, contentSourceRefs.documentId))
    .where(and(eq(contentSourceRefs.entityType, ENTITY[type]), eq(contentSourceRefs.entityId, id)))
    .orderBy(asc(contentSourceRefs.pageFrom))
    .all();
}

/** Validation context from the database: page counts and the referenced pages' text. */
function contextFor(db: AppDatabase, refs: readonly SourceRefView[]): ValidationContext {
  const docIds = [...new Set(refs.map((r) => r.documentId))];
  const docs = docIds.length
    ? db.select({ id: sourceDocuments.id, pageCount: sourceDocuments.pageCount }).from(sourceDocuments).where(inArray(sourceDocuments.id, docIds)).all()
    : [];
  const sourceTexts: string[] = [];
  for (const r of refs.filter((x) => x.note !== "vocab_index")) {
    const rows = db
      .select({ text: sourcePages.normalizedText })
      .from(sourcePages)
      .where(and(eq(sourcePages.documentId, r.documentId), eq(sourcePages.pageNumber, r.pageFrom)))
      .all();
    for (const row of rows) if (row.text) sourceTexts.push(row.text);
  }
  return { documentPageCounts: new Map(docs.map((d) => [d.id, d.pageCount])), sourceTexts };
}

const refInputs = (refs: readonly SourceRefView[]): SourceRefInput[] => refs.map((r) => ({ documentId: r.documentId, pageFrom: r.pageFrom, pageTo: r.pageTo }));

export function loadItem(handle: DbHandle, type: ContentEditType, id: string): LoadedItem | null {
  const { db } = handle;
  const refs = refsFor(db, type, id);
  const ctx = contextFor(db, refs);
  const pick = <T extends Common>(row: T): Common => ({
    id: row.id,
    status: row.status,
    origin: row.origin,
    version: row.version,
    revisionOfId: row.revisionOfId,
    lessonId: row.lessonId,
    updatedAt: row.updatedAt,
  });

  if (type === "vocabulary") {
    const v = db.select().from(vocabularyEntries).where(eq(vocabularyEntries.id, id)).get();
    if (!v) return null;
    const fields: VocabularyEdit = { hangul: v.hangul, meaningNe: v.meaningNe, glossEn: v.glossEn, partOfSpeech: v.partOfSpeech, exampleKo: v.exampleKo, exampleNe: v.exampleNe, notesNe: v.notesNe };
    const issues = validateVocabulary({ ...fields, origin: v.origin, sourceRefs: refInputs(refs), audioAssetId: v.audioAssetId, imageAssetId: v.imageAssetId }, ctx);
    return { type, common: pick(v), fields, sourceRefs: refs, issues };
  }
  if (type === "grammar") {
    const g = db.select().from(grammarPatterns).where(eq(grammarPatterns.id, id)).get();
    if (!g) return null;
    const examples = db
      .select({ korean: grammarExamples.korean, nepali: grammarExamples.nepali })
      .from(grammarExamples)
      .where(eq(grammarExamples.patternId, id))
      .orderBy(asc(grammarExamples.position))
      .all();
    const fields: GrammarEdit = { pattern: g.pattern, titleNe: g.titleNe, meaningNe: g.meaningNe, explanationNe: g.explanationNe, level: g.level, examples };
    const issues = validateGrammar({ ...fields, origin: g.origin, sourceRefs: refInputs(refs) }, ctx);
    return { type, common: pick(g), fields, sourceRefs: refs, issues };
  }
  if (type === "dialogue") {
    const d = db.select().from(dialogues).where(eq(dialogues.id, id)).get();
    if (!d) return null;
    const lines = db
      .select({ speakerLabel: dialogueLines.speakerLabel, textKo: dialogueLines.textKo, textNe: dialogueLines.textNe })
      .from(dialogueLines)
      .where(eq(dialogueLines.dialogueId, id))
      .orderBy(asc(dialogueLines.position))
      .all();
    const fields: DialogueEdit = { titleKo: d.titleKo, titleNe: d.titleNe, contextNe: d.contextNe, lines };
    const issues = validateDialogue({ ...fields, origin: d.origin, sourceRefs: refInputs(refs), audioAssetId: d.audioAssetId }, ctx);
    return { type, common: pick(d), fields, sourceRefs: refs, issues };
  }
  if (type === "question") {
    const q = db.select().from(questions).where(eq(questions.id, id)).get();
    if (!q) return null;
    const opts = db.select().from(questionOptions).where(eq(questionOptions.questionId, id)).orderBy(asc(questionOptions.position)).all();
    const fields: QuestionEdit = {
      section: q.section,
      family: q.family,
      stemKo: q.stemKo,
      passageKo: q.passageKo,
      transcriptKo: q.transcriptKo,
      stemNe: q.stemNe,
      options: [1, 2, 3, 4].map((p) => {
        const o = opts.find((x) => x.position === p);
        return { textKo: o?.textKo ?? "", textNe: o?.textNe ?? null };
      }),
      correctOption: q.correctOption,
      explanationNe: q.explanationNe,
      skillNoteNe: q.skillNoteNe,
      difficulty: q.difficulty,
      audioAssetId: q.audioAssetId,
      lessonId: q.lessonId,
    };
    const media = q.audioAssetId ? db.select({ id: mediaAssets.id, kind: mediaAssets.kind }).from(mediaAssets).where(eq(mediaAssets.id, q.audioAssetId)).all() : [];
    const issues = validateQuestion(
      {
        ...fields,
        imageAssetId: q.imageAssetId,
        options: fields.options.map((o, i) => ({ position: i + 1, textKo: o.textKo, textNe: o.textNe, imageAssetId: opts[i]?.imageAssetId ?? null })),
        origin: q.origin,
        sourceRefs: refInputs(refs),
      },
      { ...ctx, mediaKinds: new Map(media.map((m) => [m.id, m.kind])) },
    );
    return { type, common: pick(q), fields, sourceRefs: refs, issues };
  }
  if (type === "lesson") {
    const l = db.select().from(lessons).where(eq(lessons.id, id)).get();
    if (!l) return null;
    const fields: LessonEdit = { titleKo: l.titleKo, titleNe: l.titleNe, summaryNe: l.summaryNe, objectivesNe: l.objectivesNe };
    const issues = validateLesson({ ...fields, origin: l.origin, sourceRefs: refInputs(refs) }, ctx);
    return { type, common: { ...pick({ ...l, lessonId: null }), lessonId: l.id }, fields, sourceRefs: refs, issues };
  }
  const t = db.select().from(infoTopics).where(eq(infoTopics.id, id)).get();
  if (!t) return null;
  const fields: InfoEdit = { titleKo: t.titleKo, titleNe: t.titleNe, bodyNe: t.bodyNe, category: t.category };
  const issues = validateInfo({ ...fields, origin: t.origin, sourceRefs: refInputs(refs) }, ctx);
  return { type, common: pick(t), fields, sourceRefs: refs, issues };
}

function revision(db: AppDatabase, type: ContentEditType, id: string, version: number, action: (typeof contentRevisions.$inferInsert)["action"], snapshot: Record<string, unknown>, actorName: string | null, note: string | null, now: number) {
  db.insert(contentRevisions).values({ id: uuidv7(now), entityType: ENTITY[type], entityId: id, version, action, snapshot, actorName, note, createdAt: now }).run();
}

/** Save editor fields. Allowed while the item is a draft (published items are revised instead). */
export function saveItem(handle: DbHandle, type: ContentEditType, id: string, fields: VocabularyEdit | GrammarEdit | DialogueEdit | InfoEdit | LessonEdit | QuestionEdit, clock: Clock, actorName: string | null): LoadedItem {
  const { db } = handle;
  const current = loadItem(handle, type, id);
  if (!current) throw new ContentError("not_found", "item not found");
  if (current.common.status !== "draft") throw new ContentError("not_editable", `cannot edit an item in status ${current.common.status}`);
  const now = clock.now();
  const version = current.common.version + 1;

  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    if (type === "vocabulary") {
      const f = fields as VocabularyEdit;
      t.update(vocabularyEntries).set({ ...f, hangulSearch: f.hangul.replace(/\s+/g, ""), version, updatedAt: now }).where(eq(vocabularyEntries.id, id)).run();
    } else if (type === "grammar") {
      const { examples, ...f } = fields as GrammarEdit;
      t.update(grammarPatterns).set({ ...f, version, updatedAt: now }).where(eq(grammarPatterns.id, id)).run();
      t.delete(grammarExamples).where(eq(grammarExamples.patternId, id)).run();
      examples.forEach((ex, i) => t.insert(grammarExamples).values({ id: uuidv7(now), patternId: id, position: i + 1, ...ex }).run());
    } else if (type === "dialogue") {
      const { lines, ...f } = fields as DialogueEdit;
      t.update(dialogues).set({ ...f, version, updatedAt: now }).where(eq(dialogues.id, id)).run();
      t.delete(dialogueLines).where(eq(dialogueLines.dialogueId, id)).run();
      lines.forEach((l, i) => t.insert(dialogueLines).values({ id: uuidv7(now), dialogueId: id, position: i + 1, ...l }).run());
    } else if (type === "question") {
      const { options, ...f } = fields as QuestionEdit;
      t.update(questions).set({ ...f, version, updatedAt: now }).where(eq(questions.id, id)).run();
      options.forEach((o, i) => {
        t.update(questionOptions).set({ textKo: o.textKo, textNe: o.textNe }).where(and(eq(questionOptions.questionId, id), eq(questionOptions.position, i + 1))).run();
      });
    } else if (type === "lesson") {
      t.update(lessons).set({ ...(fields as LessonEdit), version, updatedAt: now }).where(eq(lessons.id, id)).run();
    } else {
      t.update(infoTopics).set({ ...(fields as InfoEdit), version, updatedAt: now }).where(eq(infoTopics.id, id)).run();
    }
    revision(t, type, id, version, "edited", fields as unknown as Record<string, unknown>, actorName, null, now);
  });
  return loadItem(handle, type, id)!;
}

const REVISION_ACTION: Record<WorkflowAction, (typeof contentRevisions.$inferInsert)["action"]> = {
  submit: "submitted",
  approve: "published",
  reject: "rejected",
  send_back: "edited",
  rework: "edited",
  archive: "archived",
  restore: "restored",
};

export interface TransitionOptions {
  checklist?: ApprovalChecklist;
  warningsAcknowledged?: boolean;
  note?: string | null;
  actorName?: string | null;
}

/** Run a workflow step after re-validating on the server. Approving a revision retires the old version. */
export function transitionItem(handle: DbHandle, type: ContentEditType, id: string, action: WorkflowAction, options: TransitionOptions, clock: Clock): LoadedItem {
  const { db } = handle;
  const item = loadItem(handle, type, id);
  if (!item) throw new ContentError("not_found", "item not found");
  const result = applyTransition({
    from: item.common.status,
    action,
    issues: item.issues,
    checklist: options.checklist,
    warningsAcknowledged: options.warningsAcknowledged,
    isQuestion: type === "question",
  });
  if (!result.ok) throw new ContentError("transition_refused", `cannot ${action}`, result.reason);
  if (action === "reject" && !options.note?.trim()) throw new ContentError("transition_refused", "a reason is required", "reason_required");

  const now = clock.now();
  const tbl = table(type);
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    t.update(tbl)
      .set({ status: result.to, updatedAt: now, ...(result.to === "published" ? { publishedAt: now } : {}) })
      .where(eq(tbl.id, id))
      .run();
    if (result.to === "published" && item.common.revisionOfId) {
      t.update(tbl).set({ status: "archived", updatedAt: now }).where(eq(tbl.id, item.common.revisionOfId)).run();
    }
    revision(t, type, id, item.common.version, REVISION_ACTION[action], { status: result.to }, options.actorName ?? null, options.note ?? null, now);
  });
  return loadItem(handle, type, id)!;
}

/**
 * Start a revision of a published item: a new draft copy (with its examples/lines and source
 * references) linked by revision_of_id. The published version stays live until the copy is approved.
 */
export function reviseItem(handle: DbHandle, type: ContentEditType, id: string, clock: Clock, actorName: string | null): string {
  const { db } = handle;
  const tbl = table(type);
  const row = db.select().from(tbl).where(eq(tbl.id, id)).get() as (Record<string, unknown> & { status: ContentStatus; version: number }) | undefined;
  if (!row) throw new ContentError("not_found", "item not found");
  if (row.status !== "published") throw new ContentError("not_editable", "only published items are revised");
  const open = db.select({ id: tbl.id }).from(tbl).where(and(eq(tbl.revisionOfId, id), inArray(tbl.status, ["draft", "in_review"]))).get();
  if (open) return open.id;

  const now = clock.now();
  const copyId = uuidv7(now);
  db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    const copy = { ...row, id: copyId, status: "draft", version: row.version + 1, revisionOfId: id, externalKey: null, publishedAt: null, createdAt: now, updatedAt: now };
    t.insert(tbl).values(copy as typeof vocabularyEntries.$inferInsert).run();
    if (type === "grammar") {
      for (const ex of t.select().from(grammarExamples).where(eq(grammarExamples.patternId, id)).all()) {
        t.insert(grammarExamples).values({ ...ex, id: uuidv7(now), patternId: copyId }).run();
      }
    }
    if (type === "dialogue") {
      for (const l of t.select().from(dialogueLines).where(eq(dialogueLines.dialogueId, id)).all()) {
        t.insert(dialogueLines).values({ ...l, id: uuidv7(now), dialogueId: copyId }).run();
      }
    }
    for (const ref of t.select().from(contentSourceRefs).where(and(eq(contentSourceRefs.entityType, ENTITY[type]), eq(contentSourceRefs.entityId, id))).all()) {
      t.insert(contentSourceRefs).values({ ...ref, id: uuidv7(now), entityId: copyId }).run();
    }
    revision(t, type, copyId, row.version + 1, "created", { revisionOf: id }, actorName, null, now);
  });
  return copyId;
}

/** A new, empty original question (draft) for the Studio editor. */
export function createQuestionDraft(handle: DbHandle, section: "reading" | "listening", clock: Clock, actorName: string | null): string {
  const now = clock.now();
  const id = uuidv7(now);
  handle.db.transaction((tx) => {
    const t = tx as unknown as AppDatabase;
    t.insert(questions)
      .values({ id, section, family: section === "reading" ? "vocab_grammar" : "conversation", stemKo: "", correctOption: 1, status: "draft", origin: "manual_original", createdAt: now, updatedAt: now })
      .run();
    for (let p = 1; p <= 4; p++) t.insert(questionOptions).values({ id: uuidv7(now), questionId: id, position: p, textKo: "" }).run();
    revision(t, "question", id, 1, "created", { section }, actorName, null, now);
  });
  return id;
}

/** Audio files that can be attached to listening questions. */
export function listAudioChoices(handle: DbHandle): { id: string; label: string }[] {
  return handle.db
    .select({ id: mediaAssets.id, file: mediaAssets.originalFilename, track: mediaAssets.trackNumber })
    .from(mediaAssets)
    .where(eq(mediaAssets.kind, "audio"))
    .orderBy(asc(mediaAssets.trackNumber), asc(mediaAssets.originalFilename))
    .all()
    .map((m) => ({ id: m.id, label: `${m.track !== null ? `#${m.track} · ` : ""}${m.file ?? m.id}` }));
}

export interface RevisionView {
  version: number;
  action: string;
  actorName: string | null;
  note: string | null;
  createdAt: number;
  snapshot: Record<string, unknown>;
}

export function listRevisions(handle: DbHandle, type: ContentEditType, id: string): RevisionView[] {
  return handle.db
    .select({ version: contentRevisions.version, action: contentRevisions.action, actorName: contentRevisions.actorName, note: contentRevisions.note, createdAt: contentRevisions.createdAt, snapshot: contentRevisions.snapshot })
    .from(contentRevisions)
    .where(and(eq(contentRevisions.entityType, ENTITY[type]), eq(contentRevisions.entityId, id)))
    .orderBy(asc(contentRevisions.createdAt), asc(contentRevisions.version))
    .all();
}
