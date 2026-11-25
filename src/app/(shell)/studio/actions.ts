"use server";

import { refresh } from "next/cache";
import type { Route } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PAGE_REVIEW_STATUSES } from "@/domain/model/enums";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logger";
import { getDocument, getPage, setPageReview } from "@/server/repositories/sources";
import { DraftError, generateSectionDrafts, generateVocabularyDrafts, type SectionDraftReport, type VocabularyDraftReport } from "@/server/services/drafts";
import { applyStructure, buildProposal, findProfileFor } from "@/server/services/structure";
import { AudioImportError, confirmAudioMapping, proposeAudioMapping } from "@/server/services/audio-import";
import { ContentError, createQuestionDraft, reviseItem, saveItem, transitionItem } from "@/server/services/content-editor";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import {
  CONTENT_EDIT_TYPES,
  dialogueEditSchema,
  grammarEditSchema,
  infoEditSchema,
  lessonEditSchema,
  questionEditSchema,
  transitionSchema,
  vocabularyEditSchema,
  type ContentEditType,
} from "@/domain/schemas/content";

/** Content Studio Server Actions (Next.js checks Origin vs Host; inputs validated here). */

const reviewSchema = z
  .object({
    documentId: z.string().min(1).max(64),
    pageNumber: z.int().positive(),
    status: z.enum(PAGE_REVIEW_STATUSES),
    manualText: z.string().max(20_000).optional(),
  })
  .refine((v) => v.status !== "manual_text" || (v.manualText ?? "").trim().length > 0, { message: "manual_required" });

export type ReviewResult = { ok: true } | { ok: false; error: "invalid" | "manual_required" | "not_found" | "failed" };

export async function reviewPageAction(input: z.input<typeof reviewSchema>): Promise<ReviewResult> {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.some((i) => i.message === "manual_required") ? "manual_required" : "invalid" };
  }
  const { documentId, pageNumber, status, manualText } = parsed.data;
  try {
    const { db } = getDb();
    if (!getPage(db, documentId, pageNumber)) return { ok: false, error: "not_found" };
    setPageReview(db, documentId, pageNumber, { status, manualText: manualText?.normalize("NFC").trim() ?? null }, systemClock.now());
  } catch (err) {
    logger.error("page review failed", { err });
    return { ok: false, error: "failed" };
  }
  refresh();
  return { ok: true };
}

export type ApplyResult = { ok: true; lessons: number; pages: number } | { ok: false; error: "not_found" | "no_profile" | "failed" };

export async function applyStructureAction(documentId: string): Promise<ApplyResult> {
  if (typeof documentId !== "string" || documentId.length > 64) return { ok: false, error: "not_found" };
  try {
    const handle = getDb();
    if (!getDocument(handle.db, documentId)) return { ok: false, error: "not_found" };
    const profile = findProfileFor(handle, documentId);
    if (!profile) return { ok: false, error: "no_profile" };
    const applied = applyStructure(handle, documentId, buildProposal(handle, documentId, profile), systemClock);
    refresh();
    return { ok: true, lessons: applied.lessons, pages: applied.pageKinds };
  } catch (err) {
    logger.error("applying structure failed", { err });
    return { ok: false, error: "failed" };
  }
}

export type DraftsResult =
  | { ok: true; report: VocabularyDraftReport }
  | { ok: false; error: "not_found" | "not_extracted" | "no_index" | "failed" };

/** Create/refresh vocabulary drafts from the document's index pages (drafts only, never published). */
export async function generateVocabularyDraftsAction(documentId: string): Promise<DraftsResult> {
  if (typeof documentId !== "string" || documentId.length > 64) return { ok: false, error: "not_found" };
  try {
    const report = generateVocabularyDrafts(getDb(), documentId, systemClock);
    refresh();
    return { ok: true, report };
  } catch (err) {
    if (err instanceof DraftError) return { ok: false, error: err.code };
    logger.error("vocabulary draft generation failed", { err });
    return { ok: false, error: "failed" };
  }
}

export type SectionDraftsResult =
  | { ok: true; report: SectionDraftReport }
  | { ok: false; error: "not_found" | "not_extracted" | "no_index" | "failed" };

/** Grammar, dialogue and culture drafts from the mapped section pages (drafts only). */
export async function generateSectionDraftsAction(documentId: string): Promise<SectionDraftsResult> {
  if (typeof documentId !== "string" || documentId.length > 64) return { ok: false, error: "not_found" };
  try {
    const report = generateSectionDrafts(getDb(), documentId, systemClock);
    refresh();
    return { ok: true, report };
  } catch (err) {
    if (err instanceof DraftError) return { ok: false, error: err.code };
    logger.error("section draft generation failed", { err });
    return { ok: false, error: "failed" };
  }
}

/* ───────────────────────────── content editor ───────────────────────────── */

const editSchemas = { vocabulary: vocabularyEditSchema, grammar: grammarEditSchema, dialogue: dialogueEditSchema, info: infoEditSchema, lesson: lessonEditSchema, question: questionEditSchema } as const;

function actorName(): string | null {
  try {
    return getOrCreateActiveProfile(getDb().db, systemClock).displayName || null;
  } catch {
    return null;
  }
}

export type SaveContentResult = { ok: true } | { ok: false; error: "invalid" | "not_found" | "not_editable" | "failed"; field?: string };

export async function saveContentAction(type: ContentEditType, id: string, fields: unknown): Promise<SaveContentResult> {
  if (!(CONTENT_EDIT_TYPES as readonly string[]).includes(type) || typeof id !== "string" || id.length > 64) return { ok: false, error: "invalid" };
  const parsed = editSchemas[type].safeParse(fields);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".");
    return { ok: false, error: "invalid", field };
  }
  try {
    saveItem(getDb(), type, id, parsed.data, systemClock, actorName());
  } catch (err) {
    if (err instanceof ContentError) return { ok: false, error: err.code === "not_found" ? "not_found" : "not_editable" };
    logger.error("saving content failed", { err });
    return { ok: false, error: "failed" };
  }
  refresh();
  return { ok: true };
}

export type TransitionContentResult = { ok: true; status: string } | { ok: false; error: string };

export async function transitionContentAction(input: unknown): Promise<TransitionContentResult> {
  const parsed = transitionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "failed" };
  const { type, id, action, note, checklist, warningsAcknowledged } = parsed.data;
  try {
    const item = transitionItem(getDb(), type, id, action, { note, checklist, warningsAcknowledged, actorName: actorName() }, systemClock);
    refresh();
    return { ok: true, status: item.common.status };
  } catch (err) {
    if (err instanceof ContentError) return { ok: false, error: err.reason ?? err.code };
    logger.error("content transition failed", { err });
    return { ok: false, error: "failed" };
  }
}

export type ReviseContentResult = { ok: true; id: string } | { ok: false; error: string };

export async function reviseContentAction(type: ContentEditType, id: string): Promise<ReviseContentResult> {
  if (!(CONTENT_EDIT_TYPES as readonly string[]).includes(type) || typeof id !== "string" || id.length > 64) return { ok: false, error: "failed" };
  try {
    const copy = reviseItem(getDb(), type, id, systemClock, actorName());
    refresh();
    return { ok: true, id: copy };
  } catch (err) {
    if (err instanceof ContentError) return { ok: false, error: err.code };
    logger.error("starting a revision failed", { err });
    return { ok: false, error: "failed" };
  }
}

/* ─────────────────────────────── audio mapping ─────────────────────────────── */

export type AudioMappingResult = { ok: true; mapped: number; confirmed: number; linked: number } | { ok: false; error: "not_found" | "failed" };

export async function proposeAudioAction(documentId: string): Promise<AudioMappingResult> {
  if (typeof documentId !== "string" || documentId.length > 64) return { ok: false, error: "not_found" };
  try {
    const p = proposeAudioMapping(getDb(), documentId);
    refresh();
    return { ok: true, mapped: p.mapped.length, confirmed: 0, linked: 0 };
  } catch (err) {
    if (err instanceof AudioImportError) return { ok: false, error: "not_found" };
    logger.error("proposing audio mapping failed", { err });
    return { ok: false, error: "failed" };
  }
}

export async function confirmAudioAction(documentId: string): Promise<AudioMappingResult> {
  if (typeof documentId !== "string" || documentId.length > 64) return { ok: false, error: "not_found" };
  try {
    const r = confirmAudioMapping(getDb(), documentId);
    refresh();
    return { ok: true, mapped: 0, confirmed: r.confirmed, linked: r.dialoguesLinked };
  } catch (err) {
    logger.error("confirming audio mapping failed", { err });
    return { ok: false, error: "failed" };
  }
}

/** Create an empty original question draft and open it in the editor. */
export async function createQuestionAction(section: "reading" | "listening"): Promise<void> {
  const id = createQuestionDraft(getDb(), section === "listening" ? "listening" : "reading", systemClock, actorName());
  redirect(`/studio/content/question/${id}` as Route);
}
