import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { Unzip, UnzipInflate } from "fflate";
import { z } from "zod";
import type { Clock } from "../clock";
import { DB_RELATIVE_PATH, openDatabase } from "../db/client";
import { resolveInside } from "../storage/paths";
import { FULL_BACKUP_DIRS, FULL_BACKUP_FORMAT } from "./backup";
import { ensureBaseData } from "./seed";

/**
 * Restore a full ZIP backup (database file + PDFs/audio). Runs from the CLI while the app is
 * stopped. Steps: extract to data/tmp with an entry allow-list, verify every SHA-256 from the
 * manifest, snapshot the current database, move current files aside, then swap everything in.
 */

const manifestSchema = z.object({
  format: z.literal(FULL_BACKUP_FORMAT),
  version: z.literal(1),
  createdAt: z.number().int(),
  appVersion: z.string(),
  files: z.array(z.object({ path: z.string(), size: z.number().int().nonnegative(), sha256: z.string().regex(/^[0-9a-f]{64}$/) })),
});
export type FullManifest = z.infer<typeof manifestSchema>;

export class FullRestoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FullRestoreError";
  }
}

/** Only these entry names may appear in a full backup. */
export function isAllowedEntry(name: string): boolean {
  if (name.includes("\\") || name.split("/").some((part) => part === ".." || part === "")) return false;
  if (name === "manifest.json" || name === "db/app.sqlite") return true;
  return FULL_BACKUP_DIRS.some((dir) => name.startsWith(`files/${dir}/`));
}

export interface ExtractedBackup {
  dir: string;
  manifest: FullManifest;
}

export async function extractFullBackup(zipPath: string, dataDir: string, clock: Clock): Promise<ExtractedBackup> {
  const dir = resolveInside(dataDir, path.join("tmp", `full-restore-${clock.now()}`));
  fs.mkdirSync(dir, { recursive: true });
  const writes: Promise<void>[] = [];
  let failure: Error | null = null;

  const unzip = new Unzip((file) => {
    if (!isAllowedEntry(file.name)) {
      failure ??= new FullRestoreError(`unexpected entry in backup: ${file.name}`);
      return;
    }
    const target = resolveInside(dir, file.name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const out = fs.createWriteStream(target);
    writes.push(
      new Promise((resolve, reject) => {
        out.on("finish", () => resolve());
        out.on("error", reject);
      }),
    );
    file.ondata = (err, chunk, final) => {
      if (err) {
        failure ??= err;
        out.destroy();
        return;
      }
      out.write(chunk);
      if (final) out.end();
    };
    file.start();
  });
  unzip.register(UnzipInflate);

  for await (const chunk of fs.createReadStream(zipPath)) {
    const bytes = chunk as Buffer;
    unzip.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  }
  unzip.push(new Uint8Array(0), true);
  await Promise.all(writes);
  if (failure) {
    fs.rmSync(dir, { recursive: true, force: true });
    throw failure;
  }

  const manifestFile = path.join(dir, "manifest.json");
  if (!fs.existsSync(manifestFile)) throw new FullRestoreError("manifest.json missing");
  const parsed = manifestSchema.safeParse(JSON.parse(fs.readFileSync(manifestFile, "utf8")));
  if (!parsed.success) throw new FullRestoreError("manifest is not a full backup of this app");

  for (const entry of parsed.data.files) {
    if (!isAllowedEntry(entry.path)) throw new FullRestoreError(`unexpected manifest path: ${entry.path}`);
    const file = resolveInside(dir, entry.path);
    if (!fs.existsSync(file)) throw new FullRestoreError(`missing file: ${entry.path}`);
    const hash = createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    if (hash !== entry.sha256 || fs.statSync(file).size !== entry.size) throw new FullRestoreError(`checksum mismatch: ${entry.path}`);
  }
  if (!parsed.data.files.some((f) => f.path === "db/app.sqlite")) throw new FullRestoreError("database missing from backup");
  return { dir, manifest: parsed.data };
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);

/**
 * Swap the extracted backup into DATA_DIR. The current database is snapshotted and current
 * sources/media folders are moved to data/backups/pre-restore-<stamp>/ (nothing is deleted).
 */
export async function applyFullBackup(extracted: ExtractedBackup, dataDir: string, clock: Clock): Promise<{ safetyDir: string }> {
  const safetyDir = resolveInside(dataDir, path.join("backups", `pre-restore-${stamp(clock.now())}`));
  fs.mkdirSync(safetyDir, { recursive: true });

  const dbFile = path.join(dataDir, DB_RELATIVE_PATH);
  if (fs.existsSync(dbFile)) {
    const current = new Database(dbFile);
    await current.backup(path.join(safetyDir, "app.sqlite"));
    current.close();
    for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(`${dbFile}${suffix}`, { force: true });
  }
  for (const dir of FULL_BACKUP_DIRS) {
    const live = path.join(dataDir, dir);
    if (fs.existsSync(live)) fs.renameSync(live, path.join(safetyDir, dir));
  }

  fs.mkdirSync(path.dirname(dbFile), { recursive: true });
  fs.copyFileSync(path.join(extracted.dir, "db", "app.sqlite"), dbFile);
  for (const dir of FULL_BACKUP_DIRS) {
    const from = path.join(extracted.dir, "files", dir);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(dataDir, dir), { recursive: true });
  }
  fs.rmSync(extracted.dir, { recursive: true, force: true });

  // Bring the restored database up to the current schema and base data.
  const handle = openDatabase({ dataDir });
  ensureBaseData(handle.db, clock);
  handle.sqlite.close();
  return { safetyDir };
}
