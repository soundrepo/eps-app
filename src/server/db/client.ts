import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { systemClock } from "../clock";
import { env } from "../env";
import { logger } from "../logger";
import { ensureBaseData } from "../services/seed";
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
const globalForDb = globalThis as typeof globalThis & { __epsDb?: DbHandle; __epsDbMigrations?: number };

const MIGRATIONS_FOLDER = () => path.join(process.cwd(), "drizzle");

/** Number of migrations in the Drizzle journal (read from disk). */
function journalLength(): number {
  try {
    const journal = JSON.parse(fs.readFileSync(path.join(MIGRATIONS_FOLDER(), "meta", "_journal.json"), "utf8"));
    return Array.isArray(journal.entries) ? journal.entries.length : 0;
  } catch {
    return 0;
  }
}

/**
 * The app database. On first access it opens, migrates, and ensures base data (exam templates,
 * official links, the local learner profile, and — unless removed — demo content).
 *
 * In development the connection survives hot reloads, so new migration files written while the
 * dev server runs would otherwise never apply; there we re-check the journal on each access.
 * (Production processes restart on update and migrate at startup.)
 */
export function getDb(): DbHandle {
  const existing = globalForDb.__epsDb;
  if (existing) {
    if (process.env.NODE_ENV !== "production") {
      const latest = journalLength();
      if (latest !== globalForDb.__epsDbMigrations) {
        migrate(existing.db, { migrationsFolder: MIGRATIONS_FOLDER() });
        ensureBaseData(existing.db, systemClock);
        globalForDb.__epsDbMigrations = latest;
        logger.info("dev: applied new migrations to the open database", { migrations: latest });
      }
    }
    return existing;
  }
  const handle = openDatabase({ dataDir: env().dataDir });
  ensureBaseData(handle.db, systemClock);
  logger.info("database ready", { file: path.relative(process.cwd(), handle.file) });
  globalForDb.__epsDb = handle;
  globalForDb.__epsDbMigrations = journalLength();
  return handle;
}

/** Close and forget the shared connection (used by restore, which replaces the database file). */
export function closeDb(): void {
  const handle = globalForDb.__epsDb;
  if (handle?.sqlite.open) handle.sqlite.close();
  delete globalForDb.__epsDb;
}
