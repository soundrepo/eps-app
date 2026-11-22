import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { env } from "../env";
import { logger } from "../logger";
import { isInSyncedFolder } from "../storage/paths";
import * as schema from "./schema";

export type AppDatabase = BetterSQLite3Database<typeof schema>;

export interface DbHandle {
  db: AppDatabase;
  /** Raw connection for pragmas and FTS; prefer `db` (Drizzle) everywhere else. */
  sqlite: Database.Database;
  file: string;
}

export interface OpenDatabaseOptions {
  /** Absolute data directory; the database lives at `<dataDir>/db/app.sqlite`. */
  dataDir: string;
  /** Folder with Drizzle SQL migrations (defaults to `<cwd>/drizzle`). */
  migrationsFolder?: string;
}

export const DB_RELATIVE_PATH = path.join("db", "app.sqlite");

/** Open (creating if needed) the SQLite database, apply pragmas, and run pending migrations. */
export function openDatabase({ dataDir, migrationsFolder }: OpenDatabaseOptions): DbHandle {
  const file = path.join(dataDir, DB_RELATIVE_PATH);
  fs.mkdirSync(path.dirname(file), { recursive: true });

  if (isInSyncedFolder(file)) {
    logger.warn("DATA_DIR is inside a cloud-synced folder; SQLite files can be corrupted there", {
      setting: "DATA_DIR",
    });
  }

  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("synchronous = NORMAL");

  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: migrationsFolder ?? path.join(process.cwd(), "drizzle") });

  return { db, sqlite, file };
}

// One connection per server process. Kept on globalThis so dev hot-reload doesn't open a new
// connection on every edit.
const globalForDb = globalThis as typeof globalThis & { __epsDb?: DbHandle };

/** The app database. Opens and migrates on first access. */
export function getDb(): DbHandle {
  if (!globalForDb.__epsDb) {
    const handle = openDatabase({ dataDir: env().dataDir });
    logger.info("database ready", { file: path.relative(process.cwd(), handle.file) });
    globalForDb.__epsDb = handle;
  }
  return globalForDb.__epsDb;
}
