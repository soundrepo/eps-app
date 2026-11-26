"use server";

import { z } from "zod";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logger";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import { GAME_KINDS, recordGameResults } from "@/server/services/games";

/** Game Server Actions (Next checks Origin vs Host). */

const resultSchema = z.object({
  kind: z.enum(GAME_KINDS),
  activeMs: z.int().min(0).max(24 * 3_600_000),
  results: z.array(z.object({ wordId: z.string().max(64).nullable(), correct: z.boolean() })).max(100),
  eventId: z.uuid().optional(),
});

export async function recordGameAction(input: unknown): Promise<{ ok: true; logged: number; cardsAdded: number; duplicate: boolean } | { ok: false; retry?: true }> {
  const parsed = resultSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    const profileId = getOrCreateActiveProfile(getDb().db, systemClock).id;
    return { ok: true, ...recordGameResults(getDb(), profileId, parsed.data, systemClock) };
  } catch (err) {
    logger.error("recording game results failed", { err });
    return { ok: false, retry: true }; // unexpected: the browser may try again
  }
}
