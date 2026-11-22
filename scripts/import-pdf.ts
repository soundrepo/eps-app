// Import a PDF from a local path and extract its text (no browser upload needed for big files).
//
//   npm run import:pdf -- "D:\Study\EPS-TOPIK new book.pdf" --title "EPS-TOPIK NEW 표준교재 1" ^
//     --edition 2024 --permission permitted --licence-note "Permission confirmed by the owner"
//
// The original file is copied into DATA_DIR/sources under a generated name; it is never modified.
// Running the import again with the same file is detected (SHA-256) and skipped.
import path from "node:path";
import { PERMISSION_STATUSES } from "../src/domain/model/enums";
import { safeFilename, sourceMetadataSchema } from "../src/domain/schemas/source";
import { systemClock } from "../src/server/clock";
import { openDatabase } from "../src/server/db/client";
import { env } from "../src/server/env";
import { runExtractionJob } from "../src/server/jobs/runner";
import { qualityCounts } from "../src/server/repositories/sources";
import { ensureBaseData } from "../src/server/services/seed";
import { registerStagedPdf, stagePdfFromPath } from "../src/server/services/source-import";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const file = process.argv.slice(2).find((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
  if (!file) {
    console.error('Usage: npm run import:pdf -- "<file.pdf>" [--title T] [--edition E] [--permission permitted] [--licence-note N]');
    process.exit(2);
  }
  const permission = arg("permission") ?? "unknown";
  if (!(PERMISSION_STATUSES as readonly string[]).includes(permission)) {
    console.error(`--permission must be one of: ${PERMISSION_STATUSES.join(", ")}`);
    process.exit(2);
  }
  const metadata = sourceMetadataSchema.parse({
    title: arg("title") ?? path.basename(file, path.extname(file)),
    edition: arg("edition"),
    publisher: arg("publisher"),
    permissionStatus: permission,
    licenceNote: arg("licence-note"),
    attribution: arg("attribution"),
    originalFilename: safeFilename(file),
  });

  const { dataDir } = env();
  const handle = openDatabase({ dataDir });
  ensureBaseData(handle.db, systemClock);
  try {
    console.log(`Copying and hashing ${path.basename(file)} …`);
    const staged = await stagePdfFromPath(file, dataDir);
    const result = registerStagedPdf(handle, dataDir, staged.token, metadata, systemClock);
    if (result.status === "duplicate") {
      console.log(`Already imported (same SHA-256) as document ${result.documentId}. Nothing to do.`);
      return;
    }
    console.log(`Imported as document ${result.documentId}. Extracting text …`);
    const started = Date.now();
    let lastShown = 0;
    const job = await runExtractionJob(result.jobId, {
      handle,
      dataDir,
      onProgress: (n, total) => {
        if (n - lastShown >= 25 || n === total) {
          lastShown = n;
          process.stdout.write(`  page ${n}/${total}\n`);
        }
      },
    });
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(`Extraction ${job.status} in ${seconds}s. Page quality: ${JSON.stringify(qualityCounts(handle.db, result.documentId))}`);
    if (job.status !== "completed") process.exitCode = 1;
  } finally {
    handle.sqlite.close();
  }
}

main().catch((err) => {
  console.error(`✗ Import failed: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
