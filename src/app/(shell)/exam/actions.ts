"use server";

import type { Route } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logger";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import {
  ExamError,
  finishSection,
  getAttemptView,
  recordAudio,
  saveAnswer,
  startAttempt,
  submitAttempt,
  type AttemptView,
  type SaveResult,
} from "@/server/services/exam-engine";

/** Exam Server Actions (Next checks Origin vs Host). Every input is validated here. */

const profileId = () => getOrCreateActiveProfile(getDb().db, systemClock).id;
const id = z.string().min(1).max(64);

const startSchema = z.object({
  kind: z.enum(["full_mock", "reading", "listening", "random", "topic", "mistakes"]),
  lessonId: id.optional(),
  count: z.coerce.number().int().min(1).max(40).optional(),
});

export type StartResult = { ok: false; error: "not_ready" | "invalid" | "failed" };

/** Start (or resume) an attempt and go to the exam screen. */
export async function startAttemptAction(input: unknown): Promise<StartResult> {
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  let attemptId: string;
  try {
    attemptId = startAttempt(getDb(), { ...parsed.data, profileId: profileId() }, systemClock);
  } catch (err) {
    if (err instanceof ExamError) return { ok: false, error: err.code === "not_ready" ? "not_ready" : "invalid" };
    logger.error("starting an attempt failed", { err });
    return { ok: false, error: "failed" };
  }
  redirect(`/exam/attempt/${attemptId}` as Route);
}

export async function attemptStateAction(attemptId: string): Promise<AttemptView | null> {
  if (!id.safeParse(attemptId).success) return null;
  try {
    return getAttemptView(getDb(), attemptId, profileId(), systemClock);
  } catch {
    return null;
  }
}

const saveSchema = z.object({
  attemptId: id,
  itemId: id,
  selectedOption: z.int().min(1).max(4).nullable().optional(),
  marked: z.boolean().optional(),
  seq: z.int().positive(),
  spentMs: z.int().min(0).optional(),
});

export async function saveAnswerAction(input: unknown): Promise<SaveResult | { accepted: false; reason: "invalid" }> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { accepted: false, reason: "invalid" };
  const { attemptId, ...rest } = parsed.data;
  try {
    return saveAnswer(getDb(), attemptId, profileId(), rest, systemClock);
  } catch (err) {
    if (err instanceof ExamError) return { accepted: false, reason: "invalid" };
    logger.error("saving an answer failed", { err });
    return { accepted: false, reason: "invalid" };
  }
}

const audioSchema = z.object({ attemptId: id, itemId: id, event: z.enum(["play", "error"]) });

export async function audioEventAction(input: unknown): Promise<{ allowed: boolean; plays: number; limit: number }> {
  const parsed = audioSchema.safeParse(input);
  if (!parsed.success) return { allowed: false, plays: 0, limit: 0 };
  try {
    return recordAudio(getDb(), parsed.data.attemptId, profileId(), parsed.data.itemId, parsed.data.event, systemClock);
  } catch {
    return { allowed: false, plays: 0, limit: 0 };
  }
}

export async function finishSectionAction(attemptId: string, sectionId: string): Promise<AttemptView | null> {
  if (!id.safeParse(attemptId).success || !id.safeParse(sectionId).success) return null;
  try {
    finishSection(getDb(), attemptId, profileId(), sectionId, systemClock);
  } catch (err) {
    if (!(err instanceof ExamError)) logger.error("finishing a section failed", { err });
  }
  return attemptStateAction(attemptId);
}

export async function submitAttemptAction(attemptId: string): Promise<{ ok: boolean }> {
  if (!id.safeParse(attemptId).success) return { ok: false };
  try {
    submitAttempt(getDb(), attemptId, profileId(), "user", systemClock);
    return { ok: true };
  } catch (err) {
    logger.error("submitting an attempt failed", { err });
    return { ok: false };
  }
}
