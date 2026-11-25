import { z } from "zod";
import { INFO_CATEGORIES, PARTS_OF_SPEECH, QUESTION_FAMILIES, SECTIONS } from "@/domain/model/enums";

/**
 * Content package v1 — what an author (for example Claude Code, working outside the app from an
 * exported authoring package) hands back. Every item is imported as a DRAFT whatever the file
 * says; reviewed or published items are never overwritten; items are matched by `id` (a draft
 * exported from this app) or by `externalKey` (stable key chosen by the author).
 */

export const CONTENT_PACKAGE_FORMAT = "eps-content-package";
export const AUTHORING_PACKAGE_FORMAT = "eps-authoring-package";

const ko = z.string().trim().min(1).max(500);
const neText = (max: number) => z.string().trim().max(max);

const sourceRef = z.object({
  documentId: z.string().min(1).max(64),
  pageFrom: z.number().int().positive(),
  pageTo: z.number().int().positive().nullish(),
});

const base = {
  /** Id of an existing draft in this app (present in exported packages). */
  id: z.string().max(64).optional(),
  externalKey: z.string().trim().min(1).max(200).regex(/^[\w.:/-]+$/, "externalKey: letters, digits and . : / - _ only"),
  lessonId: z.string().max(64).nullish(),
  sourceRefs: z.array(sourceRef).max(20).default([]),
};

export const packageItemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("vocabulary"),
    ...base,
    hangul: ko.max(100),
    meaningNe: neText(300),
    glossEn: z.string().trim().max(300).nullish(),
    partOfSpeech: z.enum(PARTS_OF_SPEECH).default("other"),
    exampleKo: z.string().trim().max(500).nullish(),
    exampleNe: z.string().trim().max(500).nullish(),
    notesNe: z.string().trim().max(2000).nullish(),
  }),
  z.object({
    type: z.literal("grammar"),
    ...base,
    pattern: ko.max(120),
    titleNe: neText(200),
    meaningNe: neText(500),
    explanationNe: neText(5000),
    level: z.number().int().min(1).max(3).default(1),
    examples: z.array(z.object({ korean: ko, nepali: neText(500) })).max(12).default([]),
  }),
  z.object({
    type: z.literal("dialogue"),
    ...base,
    titleKo: ko.max(200),
    titleNe: neText(200),
    contextNe: z.string().trim().max(1000).nullish(),
    lines: z.array(z.object({ speakerLabel: z.string().trim().min(1).max(30), textKo: ko, textNe: neText(500) })).max(40).default([]),
  }),
  z.object({
    type: z.literal("info"),
    ...base,
    titleKo: z.string().trim().max(200).nullish(),
    titleNe: neText(200),
    bodyNe: neText(8000),
    category: z.enum(INFO_CATEGORIES).default("culture"),
  }),
  z.object({
    type: z.literal("question"),
    ...base,
    section: z.enum(SECTIONS),
    family: z.enum(QUESTION_FAMILIES),
    stemKo: ko.max(1000),
    passageKo: z.string().trim().max(3000).nullish(),
    transcriptKo: z.string().trim().max(3000).nullish(),
    stemNe: z.string().trim().max(1000).nullish(),
    options: z.array(z.object({ textKo: ko.max(300), textNe: z.string().trim().max(300).nullish() })).length(4),
    correctOption: z.number().int().min(1).max(4),
    explanationNe: neText(3000),
    skillNoteNe: z.string().trim().max(300).nullish(),
    difficulty: z.number().int().min(1).max(5).default(2),
    /** Must be an audio file already imported into this app (listening questions). */
    audioAssetId: z.string().max(64).nullish(),
  }),
]);

export const contentPackageSchema = z.object({
  format: z.literal(CONTENT_PACKAGE_FORMAT),
  schemaVersion: z.literal(1),
  /** Free text: who/what produced the package (shown in the import report). */
  generator: z.string().max(200).optional(),
  items: z.array(z.unknown()).max(5000),
});

export type PackageItem = z.output<typeof packageItemSchema>;
export type ContentPackage = z.output<typeof contentPackageSchema>;
