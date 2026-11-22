"use server";

import { refresh } from "next/cache";
import { parseProfileForm, parseStudyPreferences, type ProfileFieldErrors } from "@/domain/schemas/profile";
import { kathmanduLocalDate } from "@/lib/dates";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logger";
import { getOrCreateActiveProfile, updateProfile } from "@/server/repositories/profile";
import { removeDemoContent, seedDemoContent } from "@/server/services/seed";

/**
 * Settings Server Actions. Next.js checks Origin vs Host for every action (CSRF); inputs are
 * validated with Zod on the server regardless of what the browser sent.
 */

export type FormState =
  | { status: "idle" }
  | { status: "saved"; at: number }
  | { status: "invalid"; errors: ProfileFieldErrors }
  | { status: "failed" };

export async function saveProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const now = systemClock.now();
  const parsed = parseProfileForm(Object.fromEntries(formData), kathmanduLocalDate(now));
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors };
  try {
    const { db } = getDb();
    const profile = getOrCreateActiveProfile(db, systemClock);
    updateProfile(db, profile.id, parsed.values, systemClock);
  } catch (err) {
    logger.error("saving profile failed", { err });
    return { status: "failed" };
  }
  refresh();
  return { status: "saved", at: now };
}

export async function saveStudyPreferencesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const studyPreferences = parseStudyPreferences(Object.fromEntries(formData));
  try {
    const { db } = getDb();
    const profile = getOrCreateActiveProfile(db, systemClock);
    updateProfile(db, profile.id, { studyPreferences }, systemClock);
  } catch (err) {
    logger.error("saving study preferences failed", { err });
    return { status: "failed" };
  }
  refresh();
  return { status: "saved", at: systemClock.now() };
}

export type DemoActionResult = { ok: true } | { ok: false };

export async function removeDemoAction(): Promise<DemoActionResult> {
  try {
    removeDemoContent(getDb().db, systemClock);
  } catch (err) {
    logger.error("removing demo content failed", { err });
    return { ok: false };
  }
  refresh();
  return { ok: true };
}

export async function restoreDemoAction(): Promise<DemoActionResult> {
  try {
    seedDemoContent(getDb().db, systemClock);
  } catch (err) {
    logger.error("restoring demo content failed", { err });
    return { ok: false };
  }
  refresh();
  return { ok: true };
}
