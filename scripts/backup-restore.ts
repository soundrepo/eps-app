// Restore a backup from the command line. Stop the app first (Ctrl+C in its terminal).
//
//   npm run backup:restore -- "D:\Backups\eps-backup-2026-11-22.json"          (check only)
//   npm run backup:restore -- "D:\Backups\eps-backup-2026-11-22.json" --yes    (restore)
//   npm run backup:restore -- "data\backups\eps-backup-20261122-101500.zip" --yes
//
// Without --yes the backup is fully checked and nothing changes.
import fs from "node:fs";
import path from "node:path";
import { systemClock } from "../src/server/clock";
import { openDatabase } from "../src/server/db/client";
import { env } from "../src/server/env";
import { parseBackup, restoreBackup, snapshotDatabase } from "../src/server/services/backup";
import { applyFullBackup, extractFullBackup } from "../src/server/services/full-restore";

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  const confirmed = args.includes("--yes");
  if (!file || !fs.existsSync(file)) {
    console.error("Usage: npm run backup:restore -- <backup.json|backup.zip> [--yes]");
    process.exit(2);
  }
  const { dataDir } = env();

  if (file.toLowerCase().endsWith(".zip")) {
    const extracted = await extractFullBackup(path.resolve(file), dataDir, systemClock);
    console.log(`✓ Full backup verified: ${extracted.manifest.files.length} file(s), all checksums match.`);
    if (!confirmed) {
      fs.rmSync(extracted.dir, { recursive: true, force: true });
      console.log("Nothing changed. Re-run with --yes to restore (stop the app first).");
      return;
    }
    const { safetyDir } = await applyFullBackup(extracted, dataDir, systemClock);
    console.log(`✓ Restored. Previous database and files were moved to ${path.relative(process.cwd(), safetyDir)}`);
    return;
  }

  const handle = openDatabase({ dataDir });
  try {
    const doc = parseBackup(fs.readFileSync(file, "utf8"));
    const summary = restoreBackup(handle, doc, { dryRun: true, clock: systemClock });
    console.log(`✓ JSON backup verified: ${summary.totalRows} row(s), created ${new Date(summary.createdAt).toISOString()}.`);
    if (!confirmed) {
      console.log("Nothing changed. Re-run with --yes to restore (stop the app first).");
      return;
    }
    const safety = await snapshotDatabase(handle, dataDir, "auto-before-restore", systemClock);
    restoreBackup(handle, doc, { dryRun: false, clock: systemClock });
    console.log(`✓ Restored. Safety snapshot: ${path.relative(process.cwd(), safety)}`);
  } finally {
    handle.sqlite.close();
  }
}

main().catch((err) => {
  console.error(`✗ Restore failed — nothing was changed: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
