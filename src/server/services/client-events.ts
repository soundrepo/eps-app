import "server-only";
import { lt } from "drizzle-orm";
import type { ClientEventKind } from "@/domain/model/enums";
import type { AppDatabase } from "../db/client";
import { clientEvents } from "../db/schema";

/**
 * Once-only keys for writes a browser may send again (a review rating or game result queued while
 * the connection was down, or resent because the reply was lost). Call inside the same transaction
 * as the write: the key and the write are stored together or not at all.
 */

/** Keys are kept well beyond the browser's queue lifetime (7 days), then pruned. */
export const CLIENT_EVENT_KEEP_MS = 30 * 24 * 3_600_000;

/** Records the key; false = this write was already applied (skip it). No key = always apply. */
export function claimClientEvent(t: AppDatabase, profileId: string, eventId: string | undefined, kind: ClientEventKind, now: number): boolean {
  if (!eventId) return true;
  const res = t.insert(clientEvents).values({ id: eventId, profileId, kind, receivedAt: now }).onConflictDoNothing().run();
  return res.changes > 0;
}

export function pruneClientEvents(t: AppDatabase, now: number): number {
  return t.delete(clientEvents).where(lt(clientEvents.receivedAt, now - CLIENT_EVENT_KEEP_MS)).run().changes;
}
