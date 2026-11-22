"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { PAGE_REVIEW_STATUSES } from "@/domain/model/enums";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logger";
import { getDocument, getPage, setPageReview } from "@/server/repositories/sources";
import { applyStructure, buildProposal, findProfileFor } from "@/server/services/structure";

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
