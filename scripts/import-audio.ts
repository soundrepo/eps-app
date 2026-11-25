// Import a folder of audio files (e.g. the official HRDK textbook MP3s) and propose which page
// each track belongs to. Mappings stay "proposed" until you confirm them in Studio → Media.
//
//   npm run import:audio -- "D:\path\to\mp3-folder" --document <documentId> ^
//     --permission permitted --licence-note "HRDK textbook audio, personal study" [--track-pattern "^Track(\d+)"]
//
// Files are recognised by their bytes, de-duplicated by SHA-256, and copied into DATA_DIR/media/audio.
import { PERMISSION_STATUSES, type PermissionStatus } from "../src/domain/model/enums";
import { systemClock } from "../src/server/clock";
import { openDatabase } from "../src/server/db/client";
import { env } from "../src/server/env";
import { getDocument } from "../src/server/repositories/sources";
import { importAudioFolder, proposeAudioMapping } from "../src/server/services/audio-import";
import { ensureBaseData } from "../src/server/services/seed";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const folder = process.argv.slice(2).find((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
  if (!folder) {
    console.error('Usage: npm run import:audio -- "<folder>" --document <id> [--permission permitted] [--licence-note N] [--origin official_textbook|user_recorded] [--track-pattern REGEX]');
    process.exit(2);
  }
  const permission = (arg("permission") ?? "unknown") as PermissionStatus;
  if (!(PERMISSION_STATUSES as readonly string[]).includes(permission)) {
    console.error(`--permission must be one of: ${PERMISSION_STATUSES.join(", ")}`);
    process.exit(2);
  }
  const origin = (arg("origin") ?? "official_textbook") as "official_textbook" | "user_recorded";
  if (origin !== "official_textbook" && origin !== "user_recorded") {
    console.error("--origin must be official_textbook or user_recorded");
    process.exit(2);
  }
  let trackPattern: RegExp | undefined;
  const rawPattern = arg("track-pattern");
  if (rawPattern) {
    try {
      trackPattern = new RegExp(rawPattern, "i");
    } catch {
      console.error("--track-pattern is not a valid regular expression");
      process.exit(2);
    }
  }

  const { dataDir } = env();
  const handle = openDatabase({ dataDir });
  ensureBaseData(handle.db, systemClock);
  try {
    const documentId = arg("document") ?? null;
    if (documentId && !getDocument(handle.db, documentId)) {
      console.error(`No imported PDF with id ${documentId}. See Studio → the document page URL.`);
      process.exitCode = 2;
      return;
    }
    const report = await importAudioFolder(
      handle,
      dataDir,
      folder,
      { documentId, origin, permissionStatus: permission, licenceNote: arg("licence-note") ?? null, attribution: arg("attribution") ?? null, trackPattern },
      systemClock,
    );
    console.log(`Files: ${report.files} · imported: ${report.imported} · already imported: ${report.duplicates} · same track twice: ${report.trackConflicts}`);
    for (const r of report.rejected) console.log(`  ✗ ${r.file}: ${r.reason}`);
    if (documentId) {
      const p = proposeAudioMapping(handle, documentId);
      console.log(`Proposed mappings: ${p.mapped.length} · files with no matching page: ${p.unmatchedFiles.length} · files without a track number: ${p.unnumberedFiles.length}`);
      if (p.missingTracks.length) console.log(`  Tracks printed in the book with no file: ${p.missingTracks.join(", ")}`);
      if (p.duplicateTracks.length) console.log(`  Track numbers used by several files: ${p.duplicateTracks.join(", ")}`);
      console.log("Confirm the mappings in Studio → Media.");
    }
  } finally {
    handle.sqlite.close();
  }
}

main().catch((err) => {
  console.error(`✗ Audio import failed: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
