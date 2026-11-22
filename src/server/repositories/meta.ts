import "server-only";
import { eq } from "drizzle-orm";
import type { AppDatabase } from "../db/client";
import { appMeta } from "../db/schema";

/** Well-known app_meta keys. */
export const META = {
  activeProfileId: "active_profile_id",
  demoSeedVersion: "demo_seed_version",
  demoRemoved: "demo_removed",
  lastHealthCheckAt: "last_health_check_at",
  lastBackupAt: "last_backup_at",
  lastRestoreAt: "last_restore_at",
} as const;

export function getMeta(db: AppDatabase, key: string): string | null {
  return db.select({ value: appMeta.value }).from(appMeta).where(eq(appMeta.key, key)).get()?.value ?? null;
}

export function setMeta(db: AppDatabase, key: string, value: string, now: number): void {
  db.insert(appMeta)
    .values({ key, value, updatedAt: now })
    .onConflictDoUpdate({ target: appMeta.key, set: { value, updatedAt: now } })
    .run();
}

export function deleteMeta(db: AppDatabase, key: string): void {
  db.delete(appMeta).where(eq(appMeta.key, key)).run();
}
