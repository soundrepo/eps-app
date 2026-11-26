/**
 * Enumerations shared by the database schema (CHECK constraints), Zod validation and the UI.
 * Pure data — safe to import anywhere. Adding a value here requires a migration (the CHECKs).
 */

export const CONTENT_STATUSES = ["draft", "in_review", "published", "rejected", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

/** Where a piece of content came from. Source-based origins require a source reference to publish. */
export const CONTENT_ORIGINS = ["source_extracted", "source_authored", "manual_original", "demo"] as const;
export type ContentOrigin = (typeof CONTENT_ORIGINS)[number];

export const SOURCE_BASED_ORIGINS: readonly ContentOrigin[] = ["source_extracted", "source_authored"];

export const CONTENT_ENTITY_TYPES = [
  "vocabulary",
  "grammar",
  "expression",
  "dialogue",
  "pronunciation",
  "info",
  "question",
  "lesson",
] as const;
export type ContentEntityType = (typeof CONTENT_ENTITY_TYPES)[number];

export const PERMISSION_STATUSES = ["unknown", "personal_use", "permitted", "restricted"] as const;
export type PermissionStatus = (typeof PERMISSION_STATUSES)[number];

export const PAGE_KINDS = [
  "front_matter",
  "hangul",
  "chapter_opener",
  "vocabulary",
  "grammar",
  "conversation",
  "culture",
  "reading_practice",
  "listening_practice",
  "answers",
  "scripts",
  "vocab_index",
  "exam_info",
  "blank",
  "other",
] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

export const PAGE_QUALITIES = ["pending", "ok", "blank", "low_text", "no_text", "garbled", "error"] as const;
export type PageQuality = (typeof PAGE_QUALITIES)[number];

export const PAGE_REVIEW_STATUSES = ["unreviewed", "confirmed", "needs_ocr", "manual_text", "ignored"] as const;
export type PageReviewStatus = (typeof PAGE_REVIEW_STATUSES)[number];

export const EXTRACTION_STATUSES = ["pending", "running", "completed", "partial", "failed"] as const;
export const JOB_KINDS = ["extract_text", "detect_candidates", "propose_structure"] as const;
export const JOB_STATUSES = ["queued", "running", "completed", "failed", "interrupted", "cancelled"] as const;

export const LEARNING_PARTS = ["basics", "daily", "workplace", "culture", "other"] as const;
export type LearningPart = (typeof LEARNING_PARTS)[number];

export const TOPIC_CATEGORIES = ["daily_life", "workplace", "safety", "culture", "sector"] as const;

export const PARTS_OF_SPEECH = ["noun", "verb", "adjective", "adverb", "expression", "particle", "number", "other"] as const;
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];

export const INFO_CATEGORIES = ["culture", "practical_life", "workplace", "safety"] as const;

export const SECTIONS = ["reading", "listening"] as const;
export type Section = (typeof SECTIONS)[number];

export const QUESTION_FAMILIES = [
  "picture_description",
  "vocab_grammar",
  "practical_info",
  "comprehension",
  "sound_number",
  "visual_prompt",
  "conversation",
  "short_story",
] as const;
export type QuestionFamily = (typeof QUESTION_FAMILIES)[number];

export const MEDIA_KINDS = ["audio", "image"] as const;
export const MEDIA_ORIGINS = ["official_textbook", "user_recorded", "app_created", "demo_synthetic"] as const;
export const TRACK_MAPPING_STATUSES = ["none", "proposed", "confirmed"] as const;

export const REVISION_ACTIONS = [
  "created",
  "edited",
  "submitted",
  "approved",
  "published",
  "rejected",
  "archived",
  "imported",
  "restored",
] as const;

export const IMPORT_BATCH_KINDS = ["content_package", "backup", "demo_seed"] as const;

export const PRESENTATIONS = ["ubt", "cbt"] as const;
export const ATTEMPT_KINDS = ["full_mock", "reading", "listening", "topic", "random", "bookmarked", "mistakes"] as const;
export type AttemptKind = (typeof ATTEMPT_KINDS)[number];
export const ATTEMPT_MODES = ["exam", "practice"] as const;
export type AttemptMode = (typeof ATTEMPT_MODES)[number];
export const ATTEMPT_STATUSES = ["in_progress", "submitted", "abandoned"] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];
export const SUBMIT_REASONS = ["user", "timeout", "recovered"] as const;
export type SubmitReason = (typeof SUBMIT_REASONS)[number];
export const SECTION_STATUSES = ["pending", "active", "completed", "expired"] as const;
export type SectionStatus = (typeof SECTION_STATUSES)[number];

export const LESSON_PROGRESS_STATUSES = ["not_started", "in_progress", "done"] as const;
export const STUDY_ACTIVITIES = ["lesson", "review", "game", "exam", "listening", "other"] as const;
export const REVIEW_ITEM_TYPES = ["vocabulary", "grammar", "expression", "question"] as const;
export const REVIEW_DIRECTIONS = ["ko_ne", "ne_ko", "none"] as const;
export const REVIEW_SOURCES = ["srs", "game", "exam"] as const;
/** Writes a browser may resend after a lost connection (each carries a once-only event id). */
export const CLIENT_EVENT_KINDS = ["review_rating", "game_result"] as const;
export type ClientEventKind = (typeof CLIENT_EVENT_KINDS)[number];
export const CARD_ORIGINS = ["lesson", "mistake", "manual"] as const;
export const SECTORS = ["manufacturing", "agriculture", "construction", "other"] as const;
export type Sector = (typeof SECTORS)[number];
export const LINK_OWNERS = ["nepal_eps", "hrdk"] as const;

/** SQL `IN (...)` list for CHECK constraints. Values are code constants, never user input. */
export function sqlInList(values: readonly string[]): string {
  return values.map((v) => `'${v.replaceAll("'", "''")}'`).join(", ");
}
