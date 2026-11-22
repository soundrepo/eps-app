import { z } from "zod";
import { QUESTION_FAMILIES, SECTIONS } from "@/domain/model/enums";

/**
 * The question snapshot stored with every attempt item (full data, server-only while the attempt
 * is active) and the public shape that is allowed to reach the browser during an exam.
 */

export const questionOptionSnapshotSchema = z.object({
  position: z.int().min(1).max(4),
  textKo: z.string().nullable(),
  textNe: z.string().nullable(),
  imageAssetId: z.string().nullable(),
});

export const questionSnapshotSchema = z.object({
  id: z.string(),
  version: z.int().positive(),
  section: z.enum(SECTIONS),
  family: z.enum(QUESTION_FAMILIES),
  stemKo: z.string(),
  passageKo: z.string().nullable(),
  transcriptKo: z.string().nullable(),
  stemNe: z.string().nullable(),
  imageAssetId: z.string().nullable(),
  audioAssetId: z.string().nullable(),
  audioStartMs: z.int().nullable(),
  audioEndMs: z.int().nullable(),
  options: z.array(questionOptionSnapshotSchema).length(4),
  correctOption: z.int().min(1).max(4),
  explanationNe: z.string(),
  skillNoteNe: z.string().nullable(),
  sourceRefs: z.array(z.object({ documentTitle: z.string(), pageFrom: z.int(), pageTo: z.int().nullable() })),
});
export type QuestionSnapshot = z.infer<typeof questionSnapshotSchema>;

/** Everything a learner may see while an exam is running: Korean only, no answers or hints. */
export const publicQuestionSchema = z
  .object({
    id: z.string(),
    section: z.enum(SECTIONS),
    family: z.enum(QUESTION_FAMILIES),
    stemKo: z.string(),
    passageKo: z.string().nullable(),
    imageAssetId: z.string().nullable(),
    audioAssetId: z.string().nullable(),
    audioStartMs: z.int().nullable(),
    audioEndMs: z.int().nullable(),
    options: z.array(z.object({ position: z.int(), textKo: z.string().nullable(), imageAssetId: z.string().nullable() }).strict()),
  })
  .strict();
export type PublicQuestion = z.infer<typeof publicQuestionSchema>;

/** Fields that must never leave the server before submission. */
export const SECRET_QUESTION_FIELDS = ["correctOption", "explanationNe", "transcriptKo", "stemNe", "skillNoteNe", "sourceRefs"] as const;

/**
 * Strip a snapshot down to the exam-safe public shape. Built field-by-field (allow-list), then
 * validated with a strict schema, so a new secret field can never leak by accident.
 */
export function toPublicQuestion(snapshot: QuestionSnapshot): PublicQuestion {
  return publicQuestionSchema.parse({
    id: snapshot.id,
    section: snapshot.section,
    family: snapshot.family,
    stemKo: snapshot.stemKo,
    passageKo: snapshot.passageKo,
    imageAssetId: snapshot.imageAssetId,
    audioAssetId: snapshot.audioAssetId,
    audioStartMs: snapshot.audioStartMs,
    audioEndMs: snapshot.audioEndMs,
    options: snapshot.options.map((o) => ({ position: o.position, textKo: o.textKo, imageAssetId: o.imageAssetId })),
  });
}
