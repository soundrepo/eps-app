import "server-only";
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import type { Clock } from "../clock";
import { systemClock } from "../clock";
import { getDb, type DbHandle } from "../db/client";
import { appMeta } from "../db/schema";
import { env } from "../env";
import { logger } from "../logger";
import { isInSyncedFolder } from "../storage/paths";
import type { HealthReport } from "@/domain/system/health";

export type { HealthReport };

function checkDatabase(handle: DbHandle, now: number): HealthReport["database"] {
  const { sqlite, db } = handle;
  const sqliteVersion = (sqlite.prepare("select sqlite_version() as v").get() as { v: string }).v;
  const walMode = String(sqlite.pragma("journal_mode", { simple: true })).toLowerCase() === "wal";
  const foreignKeys = Number(sqlite.pragma("foreign_keys", { simple: true })) === 1;
  const fts5 =
    (sqlite.prepare("select sqlite_compileoption_used('ENABLE_FTS5') as f").get() as { f: number }).f === 1;
  const migrationsApplied = (
    sqlite.prepare("select count(*) as n from __drizzle_migrations").get() as { n: number }
  ).n;

  // Round-trip write proves the database is writable, not just readable.
  db.insert(appMeta)
    .values({ key: "last_health_check_at", value: String(now), updatedAt: now })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: String(now), updatedAt: now } })
    .run();
  db.get(sql`select 1`);

  return {
    ok: walMode && foreignKeys && migrationsApplied > 0,
    sqliteVersion,
    walMode,
    foreignKeys,
    fts5,
    migrationsApplied,
    error: null,
  };
}

function checkStorage(dataDir: string): HealthReport["storage"] {
  let writable = false;
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const probe = path.join(dataDir, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, "ok");
    fs.rmSync(probe, { force: true });
    writable = true;
  } catch {
    writable = false;
  }
  const inSyncedFolder = isInSyncedFolder(dataDir);
  return { ok: writable && !inSyncedFolder, writable, inSyncedFolder };
}

export function getSystemHealth(clock: Clock = systemClock, handle?: DbHandle): HealthReport {
  const now = clock.now();
  const storage = checkStorage(env().dataDir);

  let database: HealthReport["database"];
  try {
    database = checkDatabase(handle ?? getDb(), now);
  } catch (err) {
    logger.error("health check: database failed", { err });
    database = {
      ok: false,
      sqliteVersion: null,
      walMode: false,
      foreignKeys: false,
      fts5: false,
      migrationsApplied: 0,
      error: "database_unavailable",
    };
  }

  return { ok: database.ok && storage.writable, checkedAt: now, database, storage };
}
