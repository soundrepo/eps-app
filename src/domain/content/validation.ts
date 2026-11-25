import { SOURCE_BASED_ORIGINS, type ContentOrigin, type QuestionFamily, type Section } from "@/domain/model/enums";
import {
  hasDevanagari,
  hasHangul,
  hasPlaceholder,
  latinLetterRatio,
  longestSharedRun,
  normalizeOption,
} from "./text-checks";

/**
 * Content validation shared by the editor, JSON import and the publish action.
 * "error" issues block publishing; "warning" issues must be acknowledged by the reviewer.
 * Issue codes map to Nepali messages in the UI (Phase 5); fields point at the offending input.
 */

export type Severity = "error" | "warning";

export interface ValidationIssue {
  code: string;
  severity: Severity;
  field: string;
}

export interface SourceRefInput {
  documentId: string;
  pageFrom: number;
  pageTo?: number | null;
}

export interface ValidationContext {
  /** Known media assets and their kind. */
  mediaKinds?: ReadonlyMap<string, "audio" | "image">;
  /** Page count per source document (null = not yet extracted). */
  documentPageCounts?: ReadonlyMap<string, number | null>;
  /** Text of the referenced source pages, for the verbatim-copy warning. */
  sourceTexts?: readonly string[];
}

/** Words in a row identical to the source before we warn about copying. */
export const VERBATIM_RUN_LIMIT = 12;
/** Minimum Korean characters for a reading stem/passage to give enough context. */
export const MIN_READING_CONTEXT = 8;

const issue = (code: string, severity: Severity, field: string): ValidationIssue => ({ code, severity, field });

function checkNepali(value: string | null | undefined, field: string, required: boolean, out: ValidationIssue[]) {
  const v = value?.trim() ?? "";
  if (!v) {
    if (required) out.push(issue("nepali_missing", "error", field));
    return;
  }
  if (!hasDevanagari(v)) out.push(issue("nepali_not_devanagari", "error", field));
  else if (latinLetterRatio(v) > 0.5) out.push(issue("nepali_mostly_latin", "warning", field));
  if (hasPlaceholder(v)) out.push(issue("placeholder_left", "error", field));
}

function checkKorean(value: string | null | undefined, field: string, required: boolean, out: ValidationIssue[]) {
  const v = value?.trim() ?? "";
  if (!v) {
    if (required) out.push(issue("korean_missing", "error", field));
    return;
  }
  if (!hasHangul(v)) out.push(issue("korean_not_hangul", "error", field));
  if (hasPlaceholder(v)) out.push(issue("placeholder_left", "error", field));
}

function checkSources(origin: ContentOrigin, refs: readonly SourceRefInput[], ctx: ValidationContext, out: ValidationIssue[]) {
  if (SOURCE_BASED_ORIGINS.includes(origin) && refs.length === 0) out.push(issue("source_ref_missing", "error", "sourceRefs"));
  refs.forEach((ref, i) => {
    const field = `sourceRefs.${i}`;
    if (ref.pageTo != null && ref.pageTo < ref.pageFrom) out.push(issue("source_pages_reversed", "error", field));
    const pageCount = ctx.documentPageCounts?.get(ref.documentId);
    if (ctx.documentPageCounts && pageCount === undefined) out.push(issue("source_document_unknown", "error", field));
    if (pageCount != null && (ref.pageFrom < 1 || (ref.pageTo ?? ref.pageFrom) > pageCount)) {
      out.push(issue("source_page_out_of_range", "error", field));
    }
  });
}

function checkVerbatim(texts: readonly (string | null | undefined)[], ctx: ValidationContext, field: string, out: ValidationIssue[]) {
  if (!ctx.sourceTexts?.length) return;
  const joined = texts.filter(Boolean).join(" ");
  if (!joined) return;
  const longest = Math.max(...ctx.sourceTexts.map((s) => longestSharedRun(joined, s)));
  if (longest >= VERBATIM_RUN_LIMIT) out.push(issue("verbatim_copy", "warning", field));
}

function checkMedia(id: string | null | undefined, kind: "audio" | "image", field: string, ctx: ValidationContext, out: ValidationIssue[]) {
  if (!id || !ctx.mediaKinds) return;
  const actual = ctx.mediaKinds.get(id);
  if (!actual) out.push(issue("media_missing", "error", field));
  else if (actual !== kind) out.push(issue("media_wrong_kind", "error", field));
}

/* ─────────────────────────────── questions ─────────────────────────────── */

export interface QuestionOptionInput {
  position: number;
  textKo?: string | null;
  textNe?: string | null;
  imageAssetId?: string | null;
}

export interface QuestionInput {
  section: Section;
  family: QuestionFamily;
  stemKo: string;
  passageKo?: string | null;
  transcriptKo?: string | null;
  stemNe?: string | null;
  imageAssetId?: string | null;
  audioAssetId?: string | null;
  options: readonly QuestionOptionInput[];
  correctOption: number;
  explanationNe: string;
  origin: ContentOrigin;
  sourceRefs: readonly SourceRefInput[];
}

export function validateQuestion(q: QuestionInput, ctx: ValidationContext = {}): ValidationIssue[] {
  const out: ValidationIssue[] = [];

  checkKorean(q.stemKo, "stemKo", true, out);
  if (q.passageKo) checkKorean(q.passageKo, "passageKo", false, out);
  if (q.stemNe) checkNepali(q.stemNe, "stemNe", false, out);
  checkNepali(q.explanationNe, "explanationNe", true, out);

  // Exactly four options, positions 1–4, each with text or an image.
  const positions = q.options.map((o) => o.position).sort();
  if (q.options.length !== 4 || positions.join(",") !== "1,2,3,4") out.push(issue("options_not_four", "error", "options"));
  q.options.forEach((o, i) => {
    const field = `options.${i}`;
    if (!o.textKo?.trim() && !o.imageAssetId) out.push(issue("option_empty", "error", field));
    if (o.textNe) checkNepali(o.textNe, `${field}.textNe`, false, out);
    checkMedia(o.imageAssetId, "image", `${field}.imageAssetId`, ctx, out);
  });

  // No duplicate options (normalised text; image options compared by asset).
  const keys = q.options.map((o) => (o.textKo?.trim() ? `t:${normalizeOption(o.textKo)}` : `i:${o.imageAssetId ?? ""}`));
  if (new Set(keys).size !== keys.length) out.push(issue("options_duplicate", "error", "options"));

  // Exactly one correct answer, pointing at an existing option.
  if (!Number.isInteger(q.correctOption) || q.correctOption < 1 || q.correctOption > 4) {
    out.push(issue("correct_option_invalid", "error", "correctOption"));
  } else if (!q.options.some((o) => o.position === q.correctOption)) {
    out.push(issue("correct_option_missing", "error", "correctOption"));
  }

  // Listening questions need audio; reading questions need enough context.
  if (q.section === "listening") {
    if (!q.audioAssetId) out.push(issue("listening_audio_missing", "error", "audioAssetId"));
    if (!q.transcriptKo?.trim()) out.push(issue("listening_transcript_missing", "warning", "transcriptKo"));
  } else {
    const contextLength = `${q.stemKo}${q.passageKo ?? ""}`.replace(/\s/g, "").length;
    if (contextLength < MIN_READING_CONTEXT && !q.imageAssetId) out.push(issue("context_too_short", "warning", "stemKo"));
  }
  checkMedia(q.audioAssetId, "audio", "audioAssetId", ctx, out);
  checkMedia(q.imageAssetId, "image", "imageAssetId", ctx, out);

  // Options that give the answer away by length.
  const lengths = q.options.map((o) => o.textKo?.trim().length ?? 0).filter((n) => n > 0);
  if (lengths.length === 4 && Math.max(...lengths) > 3 * Math.min(...lengths) && Math.max(...lengths) - Math.min(...lengths) > 10) {
    out.push(issue("option_length_giveaway", "warning", "options"));
  }

  checkSources(q.origin, q.sourceRefs, ctx, out);
  checkVerbatim([q.stemKo, q.passageKo], ctx, "stemKo", out);
  return out;
}

/* ─────────────────────────────── vocabulary ─────────────────────────────── */

export interface VocabularyInput {
  hangul: string;
  meaningNe: string;
  exampleKo?: string | null;
  exampleNe?: string | null;
  origin: ContentOrigin;
  sourceRefs: readonly SourceRefInput[];
  audioAssetId?: string | null;
  imageAssetId?: string | null;
}

export function validateVocabulary(v: VocabularyInput, ctx: ValidationContext = {}): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  checkKorean(v.hangul, "hangul", true, out);
  checkNepali(v.meaningNe, "meaningNe", true, out);
  if (v.exampleKo) {
    checkKorean(v.exampleKo, "exampleKo", false, out);
    if (!v.exampleNe?.trim()) out.push(issue("example_translation_missing", "warning", "exampleNe"));
  }
  if (v.exampleNe) checkNepali(v.exampleNe, "exampleNe", false, out);
  checkMedia(v.audioAssetId, "audio", "audioAssetId", ctx, out);
  checkMedia(v.imageAssetId, "image", "imageAssetId", ctx, out);
  checkSources(v.origin, v.sourceRefs, ctx, out);
  return out;
}

/* ──────────────────────────────── grammar ──────────────────────────────── */

export interface GrammarInput {
  pattern: string;
  titleNe: string;
  meaningNe: string;
  explanationNe: string;
  examples: readonly { korean: string; nepali: string }[];
  origin: ContentOrigin;
  sourceRefs: readonly SourceRefInput[];
}

export function validateGrammar(g: GrammarInput, ctx: ValidationContext = {}): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  checkKorean(g.pattern, "pattern", true, out);
  checkNepali(g.titleNe, "titleNe", true, out);
  checkNepali(g.meaningNe, "meaningNe", true, out);
  checkNepali(g.explanationNe, "explanationNe", true, out);
  if (g.examples.length === 0) out.push(issue("examples_missing", "error", "examples"));
  g.examples.forEach((ex, i) => {
    checkKorean(ex.korean, `examples.${i}.korean`, true, out);
    checkNepali(ex.nepali, `examples.${i}.nepali`, true, out);
  });
  checkSources(g.origin, g.sourceRefs, ctx, out);
  checkVerbatim([g.explanationNe], ctx, "explanationNe", out);
  return out;
}

/* ─────────────────────────────── dialogues ─────────────────────────────── */

export interface DialogueInput {
  titleKo: string;
  titleNe: string;
  lines: readonly { speakerLabel: string; textKo: string; textNe: string }[];
  origin: ContentOrigin;
  sourceRefs: readonly SourceRefInput[];
  audioAssetId?: string | null;
}

export function validateDialogue(d: DialogueInput, ctx: ValidationContext = {}): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  checkKorean(d.titleKo, "titleKo", true, out);
  checkNepali(d.titleNe, "titleNe", true, out);
  if (d.lines.length < 2) out.push(issue("dialogue_too_short", "error", "lines"));
  d.lines.forEach((l, i) => {
    if (!l.speakerLabel.trim()) out.push(issue("speaker_missing", "error", `lines.${i}.speakerLabel`));
    checkKorean(l.textKo, `lines.${i}.textKo`, true, out);
    checkNepali(l.textNe, `lines.${i}.textNe`, true, out);
  });
  checkMedia(d.audioAssetId, "audio", "audioAssetId", ctx, out);
  checkSources(d.origin, d.sourceRefs, ctx, out);
  return out;
}

/* ──────────────────────── culture / information topics ──────────────────────── */

export interface InfoInput {
  titleKo?: string | null;
  titleNe: string;
  bodyNe: string;
  origin: ContentOrigin;
  sourceRefs: readonly SourceRefInput[];
}

export function validateInfo(t: InfoInput, ctx: ValidationContext = {}): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  if (t.titleKo) checkKorean(t.titleKo, "titleKo", false, out);
  checkNepali(t.titleNe, "titleNe", true, out);
  checkNepali(t.bodyNe, "bodyNe", true, out);
  checkSources(t.origin, t.sourceRefs, ctx, out);
  checkVerbatim([t.bodyNe], ctx, "bodyNe", out);
  return out;
}

/* ─────────────────────────────────── lessons ─────────────────────────────────── */

export interface LessonInput {
  titleKo: string;
  titleNe: string;
  objectivesNe: readonly string[];
  origin: ContentOrigin;
  sourceRefs: readonly SourceRefInput[];
}

export function validateLesson(l: LessonInput, ctx: ValidationContext = {}): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  checkKorean(l.titleKo, "titleKo", true, out);
  checkNepali(l.titleNe, "titleNe", true, out);
  l.objectivesNe.forEach((o, i) => checkNepali(o, `objectivesNe.${i}`, true, out));
  checkSources(l.origin, l.sourceRefs, ctx, out);
  return out;
}

export const hasErrors = (issues: readonly ValidationIssue[]): boolean => issues.some((i) => i.severity === "error");
