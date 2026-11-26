import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { once } from "node:events";
import path from "node:path";
import { Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { z } from "zod";
import packageJson from "../../../package.json" with { type: "json" };
import type { Clock } from "../clock";
import type { DbHandle } from "../db/client";
import { META, getMeta, setMeta } from "../repositories/meta";
import { resolveInside } from "../storage/paths";
import { ensureBaseData } from "./seed";

/**
 * Backups.
 *
 * JSON backup (portable): every database table as rows. Restoring is validated by performing the
 * complete restore inside a transaction — SQLite's own NOT NULL / CHECK / UNIQUE constraints and a
 * foreign-key check judge the data — and, for a dry run, rolling it back. Applying does the same
 * and commits, after first snapshotting the current database to data/backups.
 *
 * Full backup (ZIP): a consistent SQLite snapshot plus the PDF/audio files under data/, with a
 * manifest of SHA-256 checksums. Restored from the command line (`npm run backup:restore`) while
 * the app is stopped, because it replaces the database file itself.
 */

export const BACKUP_FORMAT = "eps-topik-nepali-backup";
export const BACKUP_VERSION = 1;
export const FULL_BACKUP_FORMAT = "eps-topik-nepali-full-backup";

/** All app tables in foreign-key-safe insert order (parents before children). */
export const BACKUP_TABLES = [
  "learner_profiles",
  "source_documents",
  "source_pages",
  "extraction_jobs",
  "import_batches",
  "media_assets",
  "topics",
  "chapters",
  "lessons",
  "lesson_topics",
  "vocabulary_entries",
  "grammar_patterns",
  "grammar_examples",
  "expressions",
  "dialogues",
  "dialogue_lines",
  "pronunciation_notes",
  "info_topics",
  "questions",
  "question_options",
  "tags",
  "content_tags",
  "content_source_refs",
  "content_revisions",
  "exam_templates",
  "exam_template_sections",
  "test_attempts",
  "attempt_sections",
  "attempt_items",
  "lesson_progress",
  "study_sessions",
  "review_cards",
  "review_logs",
  "mistakes",
  "bookmarks",
  "word_lists",
  "word_list_items",
  "daily_goals",
  "xp_events",
  "profile_achievements",
  "client_events",
  "useful_links",
  "app_meta",
] as const;

const VOLATILE_META = new Set<string>([META.lastHealthCheckAt]);

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  createdAt: z.number().int(),
  appVersion: z.string(),
  migrations: z.number().int().nonnegative(),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});
export type BackupDocument = z.infer<typeof backupSchema>;

export type RestoreErrorCode = "invalid" | "too_new";

export class RestoreError extends Error {
  constructor(
    readonly code: RestoreErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RestoreError";
  }
}

export interface RestoreSummary {
  createdAt: number;
  appVersion: string;
  tables: Record<string, number>;
  totalRows: number;
}

const migrationCount = (h: DbHandle) =>
  (h.sqlite.prepare("select count(*) as n from __drizzle_migrations").get() as { n: number }).n;

export function exportJsonBackup(handle: DbHandle, clock: Clock): BackupDocument {
  const tables: Record<string, Record<string, unknown>[]> = {};
  handle.sqlite.transaction(() => {
    for (const table of BACKUP_TABLES) {
      // Table names are code constants (never user input).
      let rows = handle.sqlite.prepare(`select * from "${table}"`).all() as Record<string, unknown>[];
      if (table === "app_meta") rows = rows.filter((r) => !VOLATILE_META.has(String(r.key)));
      tables[table] = rows;
    }
  })();
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: clock.now(),
    appVersion: packageJson.version,
    migrations: migrationCount(handle),
    tables,
  };
}

export function recordBackup(handle: DbHandle, clock: Clock): void {
  setMeta(handle.db, META.lastBackupAt, String(clock.now()), clock.now());
}

/** Parse and structurally validate a JSON backup. Throws RestoreError("invalid"). */
export function parseBackup(raw: string): BackupDocument {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new RestoreError("invalid", "not JSON");
  }
  const result = backupSchema.safeParse(json);
  if (!result.success) throw new RestoreError("invalid", "not a backup of this app");
  return result.data;
}

const ROLLBACK = Symbol("dry-run rollback");

function toSqlValue(v: unknown): unknown {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v !== null && typeof v === "object") return JSON.stringify(v);
  return v;
}

/**
 * Replace all app data with the backup's. With `dryRun` the whole restore runs and is rolled back,
 * so the summary is only returned if every row is accepted by the database.
 */
export function restoreBackup(handle: DbHandle, doc: BackupDocument, options: { dryRun: boolean; clock: Clock }): RestoreSummary {
  const { sqlite } = handle;
  if (doc.migrations > migrationCount(handle)) throw new RestoreError("too_new", "backup is from a newer app version");

  const known = new Set<string>(BACKUP_TABLES);
  for (const name of Object.keys(doc.tables)) {
    if (!known.has(name)) throw new RestoreError("invalid", `unknown table ${name}`);
  }

  // "Last backup" is device history, not content: a backup made here still exists after a restore.
  const priorBackupAt = Number(getMeta(handle.db, META.lastBackupAt) ?? 0);

  const columns = new Map<string, Set<string>>();
  for (const table of BACKUP_TABLES) {
    const info = sqlite.prepare(`pragma table_info("${table}")`).all() as { name: string }[];
    columns.set(table, new Set(info.map((c) => c.name)));
  }

  const summary: RestoreSummary = { createdAt: doc.createdAt, appVersion: doc.appVersion, tables: {}, totalRows: 0 };

  const run = sqlite.transaction(() => {
    sqlite.pragma("defer_foreign_keys = ON");
    for (const table of [...BACKUP_TABLES].reverse()) sqlite.prepare(`delete from "${table}"`).run();

    for (const table of BACKUP_TABLES) {
      const rows = doc.tables[table] ?? [];
      const allowed = columns.get(table)!;
      const statements = new Map<string, ReturnType<typeof sqlite.prepare>>();
      for (const row of rows) {
        const keys = Object.keys(row);
        const unknown = keys.find((k) => !allowed.has(k));
        if (unknown) throw new RestoreError("invalid", `unknown column ${table}.${unknown}`);
        const signature = keys.join(",");
        let stmt = statements.get(signature);
        if (!stmt) {
          const cols = keys.map((k) => `"${k}"`).join(", ");
          stmt = sqlite.prepare(`insert into "${table}" (${cols}) values (${keys.map(() => "?").join(", ")})`);
          statements.set(signature, stmt);
        }
        stmt.run(keys.map((k) => toSqlValue(row[k]))); // array = anonymous parameters
      }
      summary.tables[table] = rows.length;
      summary.totalRows += rows.length;
    }

    const violations = sqlite.pragma("foreign_key_check") as unknown[];
    if (violations.length) throw new RestoreError("invalid", `${violations.length} broken references`);
    if (options.dryRun) throw ROLLBACK;
  });

  try {
    run();
  } catch (err) {
    if (err === ROLLBACK) return summary;
    if (err instanceof RestoreError) throw err;
    throw new RestoreError("invalid", err instanceof Error ? err.message : String(err));
  }

  // Committed: make sure base rows exist (templates, links, profile) and note the restore.
  ensureBaseData(handle.db, options.clock);
  if (priorBackupAt > Number(getMeta(handle.db, META.lastBackupAt) ?? 0)) {
    setMeta(handle.db, META.lastBackupAt, String(priorBackupAt), options.clock.now());
  }
  setMeta(handle.db, META.lastRestoreAt, String(options.clock.now()), options.clock.now());
  return summary;
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);

/** Consistent online snapshot of the database file (safe while the app runs). */
export async function snapshotDatabase(handle: DbHandle, dataDir: string, label: string, clock: Clock): Promise<string> {
  const target = resolveInside(dataDir, path.join("backups", `${label}-${stamp(clock.now())}.sqlite`));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  await handle.sqlite.backup(target);
  return target;
}

/* ─────────────────────────────── full ZIP backup ─────────────────────────────── */

export interface ManifestEntry {
  path: string;
  size: number;
  sha256: string;
}

export interface FullBackupManifest {
  format: typeof FULL_BACKUP_FORMAT;
  version: 1;
  createdAt: number;
  appVersion: string;
  files: ManifestEntry[];
}

/** Folders under DATA_DIR whose files belong in a full backup. */
export const FULL_BACKUP_DIRS = ["sources", "media"] as const;

function listFiles(root: string, sub: string): string[] {
  const dir = path.join(root, sub);
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) out.push(path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
  }
  return out.sort();
}

export const FULL_BACKUP_NAME = /^eps-backup-\d{8}-\d{6}\.zip$/;

/**
 * Write data/backups/eps-backup-<stamp>.zip: manifest.json, db/app.sqlite (snapshot) and
 * files/<sources|media>/…, streamed so large PDFs never sit in memory twice.
 */
export async function createFullBackup(
  handle: DbHandle,
  dataDir: string,
  clock: Clock,
): Promise<{ fileName: string; byteSize: number; files: number }> {
  const fileName = `eps-backup-${stamp(clock.now())}.zip`;
  const target = resolveInside(dataDir, path.join("backups", fileName));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const snapshot = await snapshotDatabase(handle, dataDir, "tmp-full-backup", clock);

  const out = fs.createWriteStream(target);
  const finished = new Promise<void>((resolve, reject) => {
    out.on("finish", resolve);
    out.on("error", reject);
  });
  let zipError: Error | null = null;
  const zip = new Zip((err, chunk, final) => {
    if (err) zipError = err;
    else out.write(chunk);
    if (final || err) out.end();
  });

  const manifestFiles: ManifestEntry[] = [];
  async function addFile(absolute: string, entryName: string, compress: boolean) {
    const entry = compress ? new ZipDeflate(entryName, { level: 6 }) : new ZipPassThrough(entryName);
    zip.add(entry);
    const hash = createHash("sha256");
    let size = 0;
    for await (const chunk of fs.createReadStream(absolute)) {
      const bytes = chunk as Buffer;
      hash.update(bytes);
      size += bytes.length;
      entry.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), false);
      if (out.writableNeedDrain) await once(out, "drain");
    }
    entry.push(new Uint8Array(0), true);
    manifestFiles.push({ path: entryName, size, sha256: hash.digest("hex") });
  }

  try {
    await addFile(snapshot, "db/app.sqlite", true);
    const files = FULL_BACKUP_DIRS.flatMap((d) => listFiles(dataDir, d));
    for (const rel of files) await addFile(resolveInside(dataDir, rel), `files/${rel}`, false);

    const manifest: FullBackupManifest = {
      format: FULL_BACKUP_FORMAT,
      version: 1,
      createdAt: clock.now(),
      appVersion: packageJson.version,
      files: manifestFiles,
    };
    const m = new ZipDeflate("manifest.json", { level: 6 });
    zip.add(m);
    m.push(new TextEncoder().encode(JSON.stringify(manifest, null, 2)), true);
    zip.end();
    await finished;
    if (zipError) throw zipError;
  } catch (err) {
    out.destroy();
    fs.rmSync(target, { force: true });
    throw err;
  } finally {
    fs.rmSync(snapshot, { force: true });
  }

  recordBackup(handle, clock);
  return { fileName, byteSize: fs.statSync(target).size, files: manifestFiles.length };
}
