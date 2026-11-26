import "server-only";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";
import * as E from "@/domain/model/enums";

/**
 * Database schema (see docs/DEVELOPMENT_PLAN.md §3).
 *
 * Portability conventions (SQLite now, PostgreSQL later):
 * - text primary keys holding UUIDv7; integer epoch-ms timestamps (UTC);
 * - enums as text + CHECK constraints generated from src/domain/model/enums.ts;
 * - JSON as text (mode "json"), always parsed with Zod at the repository boundary;
 * - marks as integer hundredths (2.5 marks = 250);
 * - "local_date" columns hold the Asia/Kathmandu calendar day as YYYY-MM-DD.
 *
 * After editing this file run `npm run db:generate`; migrations apply automatically on first DB access.
 */

const inList = (column: string, values: readonly string[]) => sql.raw(`${column} IN (${E.sqlInList(values)})`);
const now = () => sql`(cast(unixepoch('subsec') * 1000 as integer))`;

/* ───────────────────────── app & learner profile ───────────────────────── */

/** Key/value application metadata (schema info, seed flags, last health check). */
export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export interface StudyPreferences {
  /** Show Nepali translations in study mode by default. */
  translationDefault: boolean;
  /** Show romanization by default (recommended off). */
  romanization: boolean;
}

export const learnerProfiles = sqliteTable(
  "learner_profiles",
  {
    id: text("id").primaryKey(),
    displayName: text("display_name"),
    timezone: text("timezone").notNull().default("Asia/Kathmandu"),
    examDate: text("exam_date"),
    targetSector: text("target_sector", { enum: E.SECTORS }),
    dailyGoalMinutes: integer("daily_goal_minutes").notNull().default(20),
    studyPreferences: text("study_preferences", { mode: "json" })
      .$type<StudyPreferences>()
      .notNull()
      .default(sql`'{"translationDefault":true,"romanization":false}'`),
    onboardingCompletedAt: integer("onboarding_completed_at"),
    createdAt: integer("created_at").notNull().default(now()),
    updatedAt: integer("updated_at").notNull().default(now()),
  },
  (t) => [
    check("learner_profiles_sector_ck", sql`${t.targetSector} IS NULL OR ${inList("target_sector", E.SECTORS)}`),
    check("learner_profiles_goal_ck", sql`${t.dailyGoalMinutes} BETWEEN 5 AND 600`),
    check("learner_profiles_exam_date_ck", sql`${t.examDate} IS NULL OR ${t.examDate} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`),
  ],
);

/* ───────────────────────────── source domain ───────────────────────────── */

export const sourceDocuments = sqliteTable(
  "source_documents",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    edition: text("edition"),
    volumeLabel: text("volume_label"),
    publisher: text("publisher"),
    languages: text("languages", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    licenceNote: text("licence_note"),
    permissionStatus: text("permission_status", { enum: E.PERMISSION_STATUSES }).notNull().default("unknown"),
    attribution: text("attribution"),
    originalFilename: text("original_filename").notNull(),
    storageKey: text("storage_key").notNull(),
    sha256: text("sha256").notNull(),
    byteSize: integer("byte_size").notNull(),
    pageCount: integer("page_count"),
    pdfMeta: text("pdf_meta", { mode: "json" }).$type<Record<string, unknown>>(),
    pageLabelOffset: integer("page_label_offset").notNull().default(0),
    bookProfileKey: text("book_profile_key"),
    extractionStatus: text("extraction_status", { enum: E.EXTRACTION_STATUSES }).notNull().default("pending"),
    notes: text("notes"),
    importedAt: integer("imported_at").notNull().default(now()),
  },
  (t) => [
    uniqueIndex("source_documents_sha256_uq").on(t.sha256),
    check("source_documents_permission_ck", inList("permission_status", E.PERMISSION_STATUSES)),
    check("source_documents_extraction_ck", inList("extraction_status", E.EXTRACTION_STATUSES)),
  ],
);

export const sourcePages = sqliteTable(
  "source_pages",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => sourceDocuments.id, { onDelete: "cascade" }),
    pageNumber: integer("page_number").notNull(),
    printedLabel: text("printed_label"),
    pageKind: text("page_kind", { enum: E.PAGE_KINDS }),
    pageKindConfirmed: integer("page_kind_confirmed", { mode: "boolean" }).notNull().default(false),
    audioTracks: text("audio_tracks", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`),
    rawText: text("raw_text"),
    normalizedText: text("normalized_text"),
    textItems: text("text_items", { mode: "json" }).$type<unknown[]>(),
    charCount: integer("char_count").notNull().default(0),
    hangulCount: integer("hangul_count").notNull().default(0),
    devanagariCount: integer("devanagari_count").notNull().default(0),
    latinCount: integer("latin_count").notNull().default(0),
    replacementCount: integer("replacement_count").notNull().default(0),
    puaCount: integer("pua_count").notNull().default(0),
    imageOps: integer("image_ops").notNull().default(0),
    quality: text("quality", { enum: E.PAGE_QUALITIES }).notNull().default("pending"),
    qualityReasons: text("quality_reasons", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    extractionError: text("extraction_error"),
    extractorVersion: text("extractor_version"),
    reviewStatus: text("review_status", { enum: E.PAGE_REVIEW_STATUSES }).notNull().default("unreviewed"),
    manualText: text("manual_text"),
    reviewedAt: integer("reviewed_at"),
  },
  (t) => [
    uniqueIndex("source_pages_doc_page_uq").on(t.documentId, t.pageNumber),
    index("source_pages_doc_quality_ix").on(t.documentId, t.quality),
    index("source_pages_doc_review_ix").on(t.documentId, t.reviewStatus),
    check("source_pages_page_ck", sql`${t.pageNumber} >= 1`),
    check("source_pages_kind_ck", sql`${t.pageKind} IS NULL OR ${inList("page_kind", E.PAGE_KINDS)}`),
    check("source_pages_quality_ck", inList("quality", E.PAGE_QUALITIES)),
    check("source_pages_review_ck", inList("review_status", E.PAGE_REVIEW_STATUSES)),
  ],
);

export const extractionJobs = sqliteTable(
  "extraction_jobs",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => sourceDocuments.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: E.JOB_KINDS }).notNull(),
    status: text("status", { enum: E.JOB_STATUSES }).notNull().default("queued"),
    total: integer("total").notNull().default(0),
    processed: integer("processed").notNull().default(0),
    lastPage: integer("last_page"),
    heartbeatAt: integer("heartbeat_at"),
    error: text("error"),
    createdAt: integer("created_at").notNull().default(now()),
    startedAt: integer("started_at"),
    finishedAt: integer("finished_at"),
  },
  (t) => [
    index("extraction_jobs_status_ix").on(t.status),
    check("extraction_jobs_kind_ck", inList("kind", E.JOB_KINDS)),
    check("extraction_jobs_status_ck", inList("status", E.JOB_STATUSES)),
  ],
);

/* ─────────────────────────────── curriculum ─────────────────────────────── */

export const chapters = sqliteTable(
  "chapters",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id").references(() => sourceDocuments.id, { onDelete: "set null" }),
    part: text("part", { enum: E.LEARNING_PARTS }).notNull(),
    volume: text("volume"),
    number: integer("number"),
    titleKo: text("title_ko").notNull(),
    titleNe: text("title_ne").notNull(),
    pageFrom: integer("page_from"),
    pageTo: integer("page_to"),
    sortOrder: integer("sort_order").notNull().default(0),
    origin: text("origin", { enum: E.CONTENT_ORIGINS }).notNull(),
    createdAt: integer("created_at").notNull().default(now()),
    updatedAt: integer("updated_at").notNull().default(now()),
  },
  (t) => [
    index("chapters_part_ix").on(t.part, t.sortOrder),
    check("chapters_part_ck", inList("part", E.LEARNING_PARTS)),
    check("chapters_origin_ck", inList("origin", E.CONTENT_ORIGINS)),
    check("chapters_pages_ck", sql`${t.pageFrom} IS NULL OR ${t.pageTo} IS NULL OR ${t.pageFrom} <= ${t.pageTo}`),
  ],
);

/** Columns every reviewable content table shares (status workflow, provenance, versioning). */
function contentColumns() {
  return {
    status: text("status", { enum: E.CONTENT_STATUSES }).notNull().default("draft"),
    origin: text("origin", { enum: E.CONTENT_ORIGINS }).notNull(),
    version: integer("version").notNull().default(1),
    externalKey: text("external_key"),
    importBatchId: text("import_batch_id").references(() => importBatches.id, { onDelete: "set null" }),
    /** Published row this draft revises (null for originals). */
    revisionOfId: text("revision_of_id"),
    createdAt: integer("created_at").notNull().default(now()),
    updatedAt: integer("updated_at").notNull().default(now()),
    publishedAt: integer("published_at"),
  };
}

const contentChecks = (name: string, t: { status: AnySQLiteColumn; version: AnySQLiteColumn }) => [
  check(`${name}_status_ck`, inList("status", E.CONTENT_STATUSES)),
  check(`${name}_origin_ck`, inList("origin", E.CONTENT_ORIGINS)),
  check(`${name}_version_ck`, sql`${t.version} >= 1`),
];

export const lessons = sqliteTable(
  "lessons",
  {
    id: text("id").primaryKey(),
    chapterId: text("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    titleKo: text("title_ko").notNull(),
    titleNe: text("title_ne").notNull(),
    summaryNe: text("summary_ne"),
    objectivesNe: text("objectives_ne", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    pageFrom: integer("page_from"),
    pageTo: integer("page_to"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...contentColumns(),
  },
  (t) => [
    index("lessons_chapter_ix").on(t.chapterId, t.sortOrder),
    index("lessons_status_ix").on(t.status),
    uniqueIndex("lessons_external_key_uq").on(t.externalKey),
    ...contentChecks("lessons", t),
  ],
);

export const topics = sqliteTable(
  "topics",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    nameNe: text("name_ne").notNull(),
    nameKo: text("name_ko"),
    category: text("category", { enum: E.TOPIC_CATEGORIES }).notNull(),
    sector: text("sector", { enum: E.SECTORS }),
    origin: text("origin", { enum: E.CONTENT_ORIGINS }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    uniqueIndex("topics_slug_uq").on(t.slug),
    check("topics_category_ck", inList("category", E.TOPIC_CATEGORIES)),
    check("topics_origin_ck", inList("origin", E.CONTENT_ORIGINS)),
  ],
);

export const lessonTopics = sqliteTable(
  "lesson_topics",
  {
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.lessonId, t.topicId] })],
);

/* ─────────────────────────────── media & imports ─────────────────────────────── */

export const importBatches = sqliteTable(
  "import_batches",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: E.IMPORT_BATCH_KINDS }).notNull(),
    fileSha256: text("file_sha256"),
    schemaVersion: integer("schema_version").notNull(),
    summary: text("summary", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    createdAt: integer("created_at").notNull().default(now()),
  },
  () => [check("import_batches_kind_ck", inList("kind", E.IMPORT_BATCH_KINDS))],
);

export const mediaAssets = sqliteTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: E.MEDIA_KINDS }).notNull(),
    storageKey: text("storage_key").notNull(),
    mime: text("mime").notNull(),
    byteSize: integer("byte_size").notNull(),
    sha256: text("sha256").notNull(),
    durationMs: integer("duration_ms"),
    width: integer("width"),
    height: integer("height"),
    originalFilename: text("original_filename"),
    documentId: text("document_id").references(() => sourceDocuments.id, { onDelete: "set null" }),
    trackNumber: integer("track_number"),
    mappedPages: text("mapped_pages", { mode: "json" }).$type<number[]>().notNull().default(sql`'[]'`),
    mappingStatus: text("mapping_status", { enum: E.TRACK_MAPPING_STATUSES }).notNull().default("none"),
    origin: text("origin", { enum: E.MEDIA_ORIGINS }).notNull(),
    attribution: text("attribution"),
    licenceNote: text("licence_note"),
    permissionStatus: text("permission_status", { enum: E.PERMISSION_STATUSES }).notNull().default("unknown"),
    createdAt: integer("created_at").notNull().default(now()),
  },
  (t) => [
    uniqueIndex("media_assets_sha256_uq").on(t.sha256),
    uniqueIndex("media_assets_doc_track_uq").on(t.documentId, t.trackNumber),
    check("media_assets_kind_ck", inList("kind", E.MEDIA_KINDS)),
    check("media_assets_mapping_ck", inList("mapping_status", E.TRACK_MAPPING_STATUSES)),
    check("media_assets_origin_ck", inList("origin", E.MEDIA_ORIGINS)),
    check("media_assets_permission_ck", inList("permission_status", E.PERMISSION_STATUSES)),
  ],
);

/* ─────────────────────────────────── content ─────────────────────────────────── */

export const vocabularyEntries = sqliteTable(
  "vocabulary_entries",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    topicId: text("topic_id").references(() => topics.id, { onDelete: "set null" }),
    hangul: text("hangul").notNull(),
    /** NFC, spaces removed — for exact/prefix matching alongside FTS. */
    hangulSearch: text("hangul_search").notNull(),
    meaningNe: text("meaning_ne").notNull().default(""),
    /** English gloss as printed in the source; a reviewer aid, never shown as Nepali. */
    glossEn: text("gloss_en"),
    partOfSpeech: text("part_of_speech", { enum: E.PARTS_OF_SPEECH }).notNull().default("other"),
    vocabGroup: text("vocab_group"),
    exampleKo: text("example_ko"),
    exampleNe: text("example_ne"),
    notesNe: text("notes_ne"),
    audioAssetId: text("audio_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    imageAssetId: text("image_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    sortOrder: integer("sort_order").notNull().default(0),
    ...contentColumns(),
  },
  (t) => [
    index("vocabulary_status_ix").on(t.status),
    index("vocabulary_lesson_ix").on(t.lessonId),
    index("vocabulary_search_ix").on(t.hangulSearch),
    uniqueIndex("vocabulary_external_key_uq").on(t.externalKey),
    check("vocabulary_pos_ck", inList("part_of_speech", E.PARTS_OF_SPEECH)),
    ...contentChecks("vocabulary", t),
  ],
);

export interface GrammarMistake {
  wrongKo: string;
  rightKo: string;
  noteNe: string;
}

export const grammarPatterns = sqliteTable(
  "grammar_patterns",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    pattern: text("pattern").notNull(),
    titleNe: text("title_ne").notNull().default(""),
    meaningNe: text("meaning_ne").notNull().default(""),
    formNe: text("form_ne", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    explanationNe: text("explanation_ne").notNull().default(""),
    mistakes: text("mistakes", { mode: "json" }).$type<GrammarMistake[]>().notNull().default(sql`'[]'`),
    level: integer("level").notNull().default(1),
    sortOrder: integer("sort_order").notNull().default(0),
    ...contentColumns(),
  },
  (t) => [
    index("grammar_status_ix").on(t.status),
    index("grammar_lesson_ix").on(t.lessonId),
    uniqueIndex("grammar_external_key_uq").on(t.externalKey),
    check("grammar_level_ck", sql`${t.level} BETWEEN 1 AND 3`),
    ...contentChecks("grammar", t),
  ],
);

export const grammarExamples = sqliteTable(
  "grammar_examples",
  {
    id: text("id").primaryKey(),
    patternId: text("pattern_id")
      .notNull()
      .references(() => grammarPatterns.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    korean: text("korean").notNull(),
    nepali: text("nepali").notNull(),
  },
  (t) => [uniqueIndex("grammar_examples_pos_uq").on(t.patternId, t.position)],
);

export const expressions = sqliteTable(
  "expressions",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    korean: text("korean").notNull(),
    nepali: text("nepali").notNull().default(""),
    situationNe: text("situation_ne"),
    audioAssetId: text("audio_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    sortOrder: integer("sort_order").notNull().default(0),
    ...contentColumns(),
  },
  (t) => [
    index("expressions_status_ix").on(t.status),
    index("expressions_lesson_ix").on(t.lessonId),
    uniqueIndex("expressions_external_key_uq").on(t.externalKey),
    ...contentChecks("expressions", t),
  ],
);

export const dialogues = sqliteTable(
  "dialogues",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    titleKo: text("title_ko").notNull(),
    titleNe: text("title_ne").notNull().default(""),
    contextNe: text("context_ne"),
    audioAssetId: text("audio_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    sortOrder: integer("sort_order").notNull().default(0),
    ...contentColumns(),
  },
  (t) => [
    index("dialogues_status_ix").on(t.status),
    index("dialogues_lesson_ix").on(t.lessonId),
    uniqueIndex("dialogues_external_key_uq").on(t.externalKey),
    ...contentChecks("dialogues", t),
  ],
);

export const dialogueLines = sqliteTable(
  "dialogue_lines",
  {
    id: text("id").primaryKey(),
    dialogueId: text("dialogue_id")
      .notNull()
      .references(() => dialogues.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    speakerLabel: text("speaker_label").notNull(),
    textKo: text("text_ko").notNull(),
    textNe: text("text_ne").notNull().default(""),
    startMs: integer("start_ms"),
    endMs: integer("end_ms"),
  },
  (t) => [uniqueIndex("dialogue_lines_pos_uq").on(t.dialogueId, t.position)],
);

export const pronunciationNotes = sqliteTable(
  "pronunciation_notes",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    ruleKey: text("rule_key").notNull(),
    titleNe: text("title_ne").notNull(),
    explanationNe: text("explanation_ne").notNull().default(""),
    examples: text("examples", { mode: "json" }).$type<{ ko: string; ne?: string }[]>().notNull().default(sql`'[]'`),
    audioAssetId: text("audio_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    ...contentColumns(),
  },
  (t) => [
    index("pronunciation_status_ix").on(t.status),
    uniqueIndex("pronunciation_external_key_uq").on(t.externalKey),
    ...contentChecks("pronunciation", t),
  ],
);

export const infoTopics = sqliteTable(
  "info_topics",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    titleKo: text("title_ko"),
    titleNe: text("title_ne").notNull(),
    bodyNe: text("body_ne").notNull().default(""),
    category: text("category", { enum: E.INFO_CATEGORIES }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    ...contentColumns(),
  },
  (t) => [
    index("info_status_ix").on(t.status),
    index("info_lesson_ix").on(t.lessonId),
    uniqueIndex("info_external_key_uq").on(t.externalKey),
    check("info_category_ck", inList("category", E.INFO_CATEGORIES)),
    ...contentChecks("info", t),
  ],
);

export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    topicId: text("topic_id").references(() => topics.id, { onDelete: "set null" }),
    section: text("section", { enum: E.SECTIONS }).notNull(),
    family: text("family", { enum: E.QUESTION_FAMILIES }).notNull(),
    stemKo: text("stem_ko").notNull(),
    passageKo: text("passage_ko"),
    /** Listening transcript — revealed only in review. */
    transcriptKo: text("transcript_ko"),
    /** Nepali translation of the stem — study/review mode only. */
    stemNe: text("stem_ne"),
    imageAssetId: text("image_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    audioAssetId: text("audio_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    audioStartMs: integer("audio_start_ms"),
    audioEndMs: integer("audio_end_ms"),
    /** 1–4. Server-only during an active attempt. */
    correctOption: integer("correct_option").notNull(),
    explanationNe: text("explanation_ne").notNull().default(""),
    skillNoteNe: text("skill_note_ne"),
    difficulty: integer("difficulty").notNull().default(2),
    sector: text("sector", { enum: E.SECTORS }),
    ...contentColumns(),
  },
  (t) => [
    index("questions_pick_ix").on(t.section, t.family, t.status),
    index("questions_lesson_ix").on(t.lessonId),
    uniqueIndex("questions_external_key_uq").on(t.externalKey),
    check("questions_section_ck", inList("section", E.SECTIONS)),
    check("questions_family_ck", inList("family", E.QUESTION_FAMILIES)),
    check("questions_correct_ck", sql`${t.correctOption} BETWEEN 1 AND 4`),
    check("questions_difficulty_ck", sql`${t.difficulty} BETWEEN 1 AND 5`),
    check(
      "questions_audio_clip_ck",
      sql`${t.audioStartMs} IS NULL OR ${t.audioEndMs} IS NULL OR ${t.audioStartMs} < ${t.audioEndMs}`,
    ),
    ...contentChecks("questions", t),
  ],
);

export const questionOptions = sqliteTable(
  "question_options",
  {
    id: text("id").primaryKey(),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    textKo: text("text_ko"),
    textNe: text("text_ne"),
    imageAssetId: text("image_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("question_options_pos_uq").on(t.questionId, t.position),
    check("question_options_pos_ck", sql`${t.position} BETWEEN 1 AND 4`),
    check("question_options_content_ck", sql`${t.textKo} IS NOT NULL OR ${t.imageAssetId} IS NOT NULL`),
  ],
);

export const tags = sqliteTable(
  "tags",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    labelNe: text("label_ne").notNull(),
    kind: text("kind").notNull().default("general"),
  },
  (t) => [uniqueIndex("tags_slug_uq").on(t.slug)],
);

export const contentTags = sqliteTable(
  "content_tags",
  {
    entityType: text("entity_type", { enum: E.CONTENT_ENTITY_TYPES }).notNull(),
    entityId: text("entity_id").notNull(),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.entityType, t.entityId, t.tagId] }),
    check("content_tags_entity_ck", inList("entity_type", E.CONTENT_ENTITY_TYPES)),
  ],
);

/**
 * Source references (polymorphic over content entities). The entity_id FK is enforced by the
 * repositories and an integrity test; document and lesson FKs are enforced by SQLite.
 */
export const contentSourceRefs = sqliteTable(
  "content_source_refs",
  {
    id: text("id").primaryKey(),
    entityType: text("entity_type", { enum: E.CONTENT_ENTITY_TYPES }).notNull(),
    entityId: text("entity_id").notNull(),
    documentId: text("document_id")
      .notNull()
      .references(() => sourceDocuments.id, { onDelete: "cascade" }),
    pageFrom: integer("page_from").notNull(),
    pageTo: integer("page_to"),
    lessonId: text("lesson_id").references(() => lessons.id, { onDelete: "set null" }),
    note: text("note"),
  },
  (t) => [
    index("content_source_refs_entity_ix").on(t.entityType, t.entityId),
    index("content_source_refs_doc_page_ix").on(t.documentId, t.pageFrom),
    check("content_source_refs_entity_ck", inList("entity_type", E.CONTENT_ENTITY_TYPES)),
    check("content_source_refs_pages_ck", sql`${t.pageFrom} >= 1 AND (${t.pageTo} IS NULL OR ${t.pageTo} >= ${t.pageFrom})`),
  ],
);

export const contentRevisions = sqliteTable(
  "content_revisions",
  {
    id: text("id").primaryKey(),
    entityType: text("entity_type", { enum: E.CONTENT_ENTITY_TYPES }).notNull(),
    entityId: text("entity_id").notNull(),
    version: integer("version").notNull(),
    action: text("action", { enum: E.REVISION_ACTIONS }).notNull(),
    snapshot: text("snapshot", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    actorName: text("actor_name"),
    note: text("note"),
    createdAt: integer("created_at").notNull().default(now()),
  },
  (t) => [
    index("content_revisions_entity_ix").on(t.entityType, t.entityId, t.version),
    check("content_revisions_entity_ck", inList("entity_type", E.CONTENT_ENTITY_TYPES)),
    check("content_revisions_action_ck", inList("action", E.REVISION_ACTIONS)),
  ],
);

/* ───────────────────────────────────── exams ───────────────────────────────────── */

export const examTemplates = sqliteTable(
  "exam_templates",
  {
    id: text("id").primaryKey(),
    key: text("key").notNull(),
    nameNe: text("name_ne").notNull(),
    presentation: text("presentation", { enum: E.PRESENTATIONS }).notNull(),
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
    optionsPerQuestion: integer("options_per_question").notNull().default(4),
    rules: text("rules", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    verification: text("verification", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    createdAt: integer("created_at").notNull().default(now()),
    updatedAt: integer("updated_at").notNull().default(now()),
  },
  (t) => [
    uniqueIndex("exam_templates_key_uq").on(t.key),
    check("exam_templates_presentation_ck", inList("presentation", E.PRESENTATIONS)),
    check("exam_templates_options_ck", sql`${t.optionsPerQuestion} = 4`),
  ],
);

export const examTemplateSections = sqliteTable(
  "exam_template_sections",
  {
    id: text("id").primaryKey(),
    templateId: text("template_id")
      .notNull()
      .references(() => examTemplates.id, { onDelete: "cascade" }),
    section: text("section", { enum: E.SECTIONS }).notNull(),
    sortOrder: integer("sort_order").notNull(),
    questionCount: integer("question_count").notNull(),
    durationSec: integer("duration_sec").notNull(),
    pointsPerQuestion: integer("points_per_question").notNull(),
    familyQuotas: text("family_quotas", { mode: "json" }).$type<Record<string, number>>(),
  },
  (t) => [
    uniqueIndex("exam_template_sections_uq").on(t.templateId, t.section),
    check("exam_template_sections_section_ck", inList("section", E.SECTIONS)),
    check("exam_template_sections_positive_ck", sql`${t.questionCount} > 0 AND ${t.durationSec} > 0 AND ${t.pointsPerQuestion} > 0`),
  ],
);

export const testAttempts = sqliteTable(
  "test_attempts",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    templateId: text("template_id").references(() => examTemplates.id, { onDelete: "set null" }),
    templateSnapshot: text("template_snapshot", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    kind: text("kind", { enum: E.ATTEMPT_KINDS }).notNull(),
    mode: text("mode", { enum: E.ATTEMPT_MODES }).notNull(),
    status: text("status", { enum: E.ATTEMPT_STATUSES }).notNull().default("in_progress"),
    submitReason: text("submit_reason", { enum: E.SUBMIT_REASONS }),
    seed: integer("seed").notNull(),
    filters: text("filters", { mode: "json" }).$type<Record<string, unknown>>().notNull().default(sql`'{}'`),
    startedAt: integer("started_at").notNull(),
    submittedAt: integer("submitted_at"),
    scorePoints: integer("score_points"),
    maxPoints: integer("max_points").notNull(),
    correctCount: integer("correct_count"),
    incorrectCount: integer("incorrect_count"),
    unansweredCount: integer("unanswered_count"),
    timeUsedMs: integer("time_used_ms"),
  },
  (t) => [
    index("test_attempts_profile_ix").on(t.profileId, t.status, t.startedAt),
    uniqueIndex("test_attempts_one_active_mock_uq")
      .on(t.profileId)
      .where(sql`status = 'in_progress' AND kind = 'full_mock'`),
    check("test_attempts_kind_ck", inList("kind", E.ATTEMPT_KINDS)),
    check("test_attempts_mode_ck", inList("mode", E.ATTEMPT_MODES)),
    check("test_attempts_status_ck", inList("status", E.ATTEMPT_STATUSES)),
    check("test_attempts_reason_ck", sql`${t.submitReason} IS NULL OR ${inList("submit_reason", E.SUBMIT_REASONS)}`),
    check("test_attempts_submitted_ck", sql`(${t.status} = 'submitted') = (${t.submittedAt} IS NOT NULL)`),
  ],
);

export const attemptSections = sqliteTable(
  "attempt_sections",
  {
    id: text("id").primaryKey(),
    attemptId: text("attempt_id")
      .notNull()
      .references(() => testAttempts.id, { onDelete: "cascade" }),
    section: text("section", { enum: E.SECTIONS }).notNull(),
    sortOrder: integer("sort_order").notNull(),
    status: text("status", { enum: E.SECTION_STATUSES }).notNull().default("pending"),
    durationSec: integer("duration_sec").notNull(),
    startedAt: integer("started_at"),
    deadlineAt: integer("deadline_at"),
    endedAt: integer("ended_at"),
    scorePoints: integer("score_points"),
    correctCount: integer("correct_count"),
  },
  (t) => [
    uniqueIndex("attempt_sections_order_uq").on(t.attemptId, t.sortOrder),
    check("attempt_sections_section_ck", inList("section", E.SECTIONS)),
    check("attempt_sections_status_ck", inList("status", E.SECTION_STATUSES)),
  ],
);

export const attemptItems = sqliteTable(
  "attempt_items",
  {
    id: text("id").primaryKey(),
    attemptId: text("attempt_id")
      .notNull()
      .references(() => testAttempts.id, { onDelete: "cascade" }),
    sectionId: text("section_id")
      .notNull()
      .references(() => attemptSections.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    questionId: text("question_id").references(() => questions.id, { onDelete: "set null" }),
    questionVersion: integer("question_version").notNull(),
    /** Full question incl. answer + explanation. Server-only while the attempt is active. */
    snapshot: text("snapshot", { mode: "json" }).$type<Record<string, unknown>>().notNull(),
    selectedOption: integer("selected_option"),
    clientSeq: integer("client_seq").notNull().default(0),
    isCorrect: integer("is_correct", { mode: "boolean" }),
    marked: integer("marked", { mode: "boolean" }).notNull().default(false),
    firstSeenAt: integer("first_seen_at"),
    answeredAt: integer("answered_at"),
    timeSpentMs: integer("time_spent_ms").notNull().default(0),
    audioPlays: integer("audio_plays").notNull().default(0),
    audioErrors: integer("audio_errors").notNull().default(0),
  },
  (t) => [
    uniqueIndex("attempt_items_pos_uq").on(t.attemptId, t.position),
    index("attempt_items_question_ix").on(t.questionId),
    check("attempt_items_selected_ck", sql`${t.selectedOption} IS NULL OR ${t.selectedOption} BETWEEN 1 AND 4`),
  ],
);

/* ──────────────────────────────── learner activity ──────────────────────────────── */

export const lessonProgress = sqliteTable(
  "lesson_progress",
  {
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    status: text("status", { enum: E.LESSON_PROGRESS_STATUSES }).notNull().default("not_started"),
    percent: integer("percent").notNull().default(0),
    lastPosition: text("last_position", { mode: "json" }).$type<Record<string, unknown>>(),
    updatedAt: integer("updated_at").notNull().default(now()),
  },
  (t) => [
    primaryKey({ columns: [t.profileId, t.lessonId] }),
    check("lesson_progress_status_ck", inList("status", E.LESSON_PROGRESS_STATUSES)),
    check("lesson_progress_percent_ck", sql`${t.percent} BETWEEN 0 AND 100`),
  ],
);

export const studySessions = sqliteTable(
  "study_sessions",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    activity: text("activity", { enum: E.STUDY_ACTIVITIES }).notNull(),
    refType: text("ref_type"),
    refId: text("ref_id"),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at"),
    activeMs: integer("active_ms").notNull().default(0),
    localDate: text("local_date").notNull(),
  },
  (t) => [
    index("study_sessions_day_ix").on(t.profileId, t.localDate),
    check("study_sessions_activity_ck", inList("activity", E.STUDY_ACTIVITIES)),
  ],
);

export const reviewCards = sqliteTable(
  "review_cards",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    itemType: text("item_type", { enum: E.REVIEW_ITEM_TYPES }).notNull(),
    itemId: text("item_id").notNull(),
    direction: text("direction", { enum: E.REVIEW_DIRECTIONS }).notNull().default("none"),
    due: integer("due").notNull(),
    stability: real("stability").notNull().default(0),
    difficulty: real("difficulty").notNull().default(0),
    elapsedDays: integer("elapsed_days").notNull().default(0),
    scheduledDays: integer("scheduled_days").notNull().default(0),
    learningSteps: integer("learning_steps").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    state: integer("state").notNull().default(0),
    lastReview: integer("last_review"),
    suspended: integer("suspended", { mode: "boolean" }).notNull().default(false),
    createdFrom: text("created_from", { enum: E.CARD_ORIGINS }).notNull().default("lesson"),
    createdAt: integer("created_at").notNull().default(now()),
  },
  (t) => [
    uniqueIndex("review_cards_item_uq").on(t.profileId, t.itemType, t.itemId, t.direction),
    index("review_cards_due_ix").on(t.profileId, t.due),
    check("review_cards_type_ck", inList("item_type", E.REVIEW_ITEM_TYPES)),
    check("review_cards_direction_ck", inList("direction", E.REVIEW_DIRECTIONS)),
    check("review_cards_origin_ck", inList("created_from", E.CARD_ORIGINS)),
  ],
);

export const reviewLogs = sqliteTable(
  "review_logs",
  {
    id: text("id").primaryKey(),
    cardId: text("card_id")
      .notNull()
      .references(() => reviewCards.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    stateBefore: integer("state_before").notNull(),
    dueBefore: integer("due_before").notNull(),
    reviewedAt: integer("reviewed_at").notNull(),
    responseMs: integer("response_ms"),
    source: text("source", { enum: E.REVIEW_SOURCES }).notNull().default("srs"),
  },
  (t) => [
    index("review_logs_card_ix").on(t.cardId, t.reviewedAt),
    check("review_logs_rating_ck", sql`${t.rating} BETWEEN 1 AND 4`),
    check("review_logs_source_ck", inList("source", E.REVIEW_SOURCES)),
  ],
);

export const mistakes = sqliteTable(
  "mistakes",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    questionId: text("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    lastAttemptItemId: text("last_attempt_item_id").references(() => attemptItems.id, { onDelete: "set null" }),
    timesWrong: integer("times_wrong").notNull().default(1),
    consecutiveCorrect: integer("consecutive_correct").notNull().default(0),
    firstWrongAt: integer("first_wrong_at").notNull(),
    lastWrongAt: integer("last_wrong_at").notNull(),
    resolvedAt: integer("resolved_at"),
  },
  (t) => [uniqueIndex("mistakes_question_uq").on(t.profileId, t.questionId)],
);

export const bookmarks = sqliteTable(
  "bookmarks",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    entityType: text("entity_type", { enum: E.CONTENT_ENTITY_TYPES }).notNull(),
    entityId: text("entity_id").notNull(),
    note: text("note"),
    createdAt: integer("created_at").notNull().default(now()),
  },
  (t) => [
    uniqueIndex("bookmarks_uq").on(t.profileId, t.entityType, t.entityId),
    check("bookmarks_entity_ck", inList("entity_type", E.CONTENT_ENTITY_TYPES)),
  ],
);

export const wordLists = sqliteTable("word_lists", {
  id: text("id").primaryKey(),
  profileId: text("profile_id")
    .notNull()
    .references(() => learnerProfiles.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: integer("created_at").notNull().default(now()),
});

export const wordListItems = sqliteTable(
  "word_list_items",
  {
    listId: text("list_id")
      .notNull()
      .references(() => wordLists.id, { onDelete: "cascade" }),
    vocabularyId: text("vocabulary_id")
      .notNull()
      .references(() => vocabularyEntries.id, { onDelete: "cascade" }),
    addedAt: integer("added_at").notNull().default(now()),
  },
  (t) => [primaryKey({ columns: [t.listId, t.vocabularyId] })],
);

export const dailyGoals = sqliteTable(
  "daily_goals",
  {
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    localDate: text("local_date").notNull(),
    targetMinutes: integer("target_minutes").notNull(),
    targetReviews: integer("target_reviews").notNull().default(0),
    achievedMinutes: integer("achieved_minutes").notNull().default(0),
    achievedReviews: integer("achieved_reviews").notNull().default(0),
    completedAt: integer("completed_at"),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.localDate] })],
);

export const xpEvents = sqliteTable(
  "xp_events",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    points: integer("points").notNull(),
    /** Idempotency key: the same learning act never earns XP twice. */
    refKey: text("ref_key").notNull(),
    localDate: text("local_date").notNull(),
    createdAt: integer("created_at").notNull().default(now()),
  },
  (t) => [uniqueIndex("xp_events_ref_uq").on(t.refKey), index("xp_events_day_ix").on(t.profileId, t.localDate)],
);

export const profileAchievements = sqliteTable(
  "profile_achievements",
  {
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    achievementKey: text("achievement_key").notNull(),
    earnedAt: integer("earned_at").notNull(),
    context: text("context", { mode: "json" }).$type<Record<string, unknown>>(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.achievementKey] })],
);

/**
 * Once-only keys for writes the browser may send again after a lost connection (a queued review
 * rating or game result). A repeated key is ignored, so a write is never applied twice.
 */
export const clientEvents = sqliteTable(
  "client_events",
  {
    id: text("id").primaryKey(),
    profileId: text("profile_id")
      .notNull()
      .references(() => learnerProfiles.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: E.CLIENT_EVENT_KINDS }).notNull(),
    receivedAt: integer("received_at").notNull(),
  },
  (t) => [index("client_events_received_ix").on(t.receivedAt), check("client_events_kind_ck", inList("kind", E.CLIENT_EVENT_KINDS))],
);

export const usefulLinks = sqliteTable(
  "useful_links",
  {
    id: text("id").primaryKey(),
    owner: text("owner", { enum: E.LINK_OWNERS }).notNull(),
    labelNe: text("label_ne").notNull(),
    descriptionNe: text("description_ne").notNull(),
    url: text("url").notNull(),
    lastCheckedOn: text("last_checked_on"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [check("useful_links_owner_ck", inList("owner", E.LINK_OWNERS)), check("useful_links_https_ck", sql`${t.url} LIKE 'https://%'`)],
);
