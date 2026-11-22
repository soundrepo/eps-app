import "server-only";
import { eq } from "drizzle-orm";
import type { Clock } from "../clock";
import type { AppDatabase } from "../db/client";
import { learnerProfiles, type StudyPreferences } from "../db/schema";
import { uuidv7 } from "../ids";
import { META, getMeta, setMeta } from "./meta";

export type LearnerProfileRow = typeof learnerProfiles.$inferSelect;

/**
 * The single local learner. Every learner table carries profile_id so multi-user accounts can be
 * added later without reshaping data; for now one profile is created on first access.
 */
export function getOrCreateActiveProfile(db: AppDatabase, clock: Clock): LearnerProfileRow {
  const id = getMeta(db, META.activeProfileId);
  if (id) {
    const existing = db.select().from(learnerProfiles).where(eq(learnerProfiles.id, id)).get();
    if (existing) return existing;
  }
  // Recover gracefully if the pointer is missing but a profile exists (e.g. after a restore).
  const first = db.select().from(learnerProfiles).limit(1).get();
  if (first) {
    setMeta(db, META.activeProfileId, first.id, clock.now());
    return first;
  }
  const now = clock.now();
  const created = db
    .insert(learnerProfiles)
    .values({ id: uuidv7(now), createdAt: now, updatedAt: now })
    .returning()
    .get();
  setMeta(db, META.activeProfileId, created.id, now);
  return created;
}

export interface ProfilePatch {
  displayName?: string | null;
  examDate?: string | null;
  targetSector?: LearnerProfileRow["targetSector"];
  dailyGoalMinutes?: number;
  studyPreferences?: StudyPreferences;
}

export function updateProfile(db: AppDatabase, id: string, patch: ProfilePatch, clock: Clock): LearnerProfileRow {
  const updated = db
    .update(learnerProfiles)
    .set({ ...patch, updatedAt: clock.now() })
    .where(eq(learnerProfiles.id, id))
    .returning()
    .get();
  if (!updated) throw new Error(`profile ${id} not found`);
  return updated;
}
