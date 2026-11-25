import { z } from "zod";
import { INFO_CATEGORIES, PARTS_OF_SPEECH, QUESTION_FAMILIES, SECTIONS } from "@/domain/model/enums";
import { WORKFLOW_ACTIONS } from "@/domain/content/workflow";

/**
 * Editor inputs for Content Studio. Structural limits only — content rules (Hangul in Korean
 * fields, Devanagari in Nepali fields, page references…) live in `validation.ts`, so a draft can
 * be saved half-finished and the validation panel explains what is still missing.
 */

const text = (max: number) => z.string().max(max).transform((v) => v.normalize("NFC").trim());
const optionalText = (max: number) =>
  z
    .string()
    .max(max)
    .nullish()
    .transform((v) => (v ? v.normalize("NFC").trim() || null : null));

export const CONTENT_EDIT_TYPES = ["vocabulary", "grammar", "dialogue", "info", "lesson", "question"] as const;
export type ContentEditType = (typeof CONTENT_EDIT_TYPES)[number];

export const vocabularyEditSchema = z.object({
  hangul: text(100).pipe(z.string().min(1)),
  meaningNe: text(300),
  glossEn: optionalText(300),
  partOfSpeech: z.enum(PARTS_OF_SPEECH),
  exampleKo: optionalText(500),
  exampleNe: optionalText(500),
  notesNe: optionalText(2000),
});

export const grammarEditSchema = z.object({
  pattern: text(120).pipe(z.string().min(1)),
  titleNe: text(200),
  meaningNe: text(500),
  explanationNe: text(5000),
  level: z.coerce.number().int().min(1).max(3),
  examples: z.array(z.object({ korean: text(500), nepali: text(500) })).max(12),
});

export const dialogueEditSchema = z.object({
  titleKo: text(200).pipe(z.string().min(1)),
  titleNe: text(200),
  contextNe: optionalText(1000),
  lines: z.array(z.object({ speakerLabel: text(30), textKo: text(500), textNe: text(500) })).max(40),
});

export const infoEditSchema = z.object({
  titleKo: optionalText(200),
  titleNe: text(200),
  bodyNe: text(8000),
  category: z.enum(INFO_CATEGORIES),
});

export const lessonEditSchema = z.object({
  titleKo: text(200).pipe(z.string().min(1)),
  titleNe: text(200),
  summaryNe: optionalText(1000),
  objectivesNe: z.array(text(300)).max(8).transform((list) => list.filter(Boolean)),
});

export const questionEditSchema = z.object({
  section: z.enum(SECTIONS),
  family: z.enum(QUESTION_FAMILIES),
  stemKo: text(1000),
  passageKo: optionalText(3000),
  transcriptKo: optionalText(3000),
  stemNe: optionalText(1000),
  options: z.array(z.object({ textKo: text(300), textNe: optionalText(300) })).length(4),
  correctOption: z.coerce.number().int().min(1).max(4),
  explanationNe: text(3000),
  skillNoteNe: optionalText(300),
  difficulty: z.coerce.number().int().min(1).max(5),
  audioAssetId: z.string().max(64).nullish().transform((v) => v || null),
  lessonId: z.string().max(64).nullish().transform((v) => v || null),
});

export const transitionSchema = z.object({
  type: z.enum(CONTENT_EDIT_TYPES),
  id: z.string().min(1).max(64),
  action: z.enum(WORKFLOW_ACTIONS),
  note: optionalText(1000),
  checklist: z
    .object({ naturalNepali: z.boolean(), noUnsupportedFacts: z.boolean(), answerUnambiguous: z.boolean() })
    .optional(),
  warningsAcknowledged: z.boolean().optional(),
});

export type VocabularyEdit = z.output<typeof vocabularyEditSchema>;
export type GrammarEdit = z.output<typeof grammarEditSchema>;
export type DialogueEdit = z.output<typeof dialogueEditSchema>;
export type InfoEdit = z.output<typeof infoEditSchema>;
export type LessonEdit = z.output<typeof lessonEditSchema>;
export type QuestionEdit = z.output<typeof questionEditSchema>;
