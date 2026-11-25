import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BookProfile } from "@/config/book-profiles";
import { fixedClock } from "@/server/clock";
import { dialogues, mediaAssets } from "@/server/db/schema";
import { runExtractionJob } from "@/server/jobs/runner";
import { confirmAudioMapping, importAudio, importAudioFolder, proposeAudioMapping, type AudioImportOptions } from "@/server/services/audio-import";
import { generateSectionDrafts } from "@/server/services/drafts";
import { registerStagedPdf, stagePdf } from "@/server/services/source-import";
import { applyStructure, buildProposal } from "@/server/services/structure";
import { makeMp3, makeWav, mp3Ms } from "../helpers/make-audio";
import { makePdf } from "../helpers/make-pdf";
import { makeTempDir } from "../helpers/temp-dir";
import { makeTestDb } from "../helpers/test-db";

/** Synthetic silent audio and original fixture text only. */
const clock = fixedClock(Date.UTC(2026, 10, 23, 6));
let t: ReturnType<typeof makeTestDb>;
let folder: ReturnType<typeof makeTempDir>;
beforeEach(() => {
  t = makeTestDb();
  folder = makeTempDir("eps-audio-");
});
afterEach(() => {
  t.close();
  folder.cleanup();
});

const profile: BookProfile = {
  key: "fixture-audio",
  labelNe: "परीक्षण",
  match: { pageCount: 2, identifier: "none", identifierPages: [1, 1] },
  preliminary: { range: [1, 0], unitStarts: [] },
  chapters: { count: 1, firstPage: 1, pagesPerChapter: 2, template: ["conversation", "listening_practice"] },
  fixedRanges: [],
  headingLabels: {},
  trackPageKinds: ["conversation", "listening_practice"],
};

async function bookWithTracks() {
  async function* once(b: Buffer) {
    yield new Uint8Array(b);
  }
  const pdf = makePdf([
    { kind: "korean", title: "시장에서", lines: ["가: 시험용 대화입니다", "나: 네"], track: 12 },
    { kind: "korean", title: "듣기 연습", lines: ["시험용 듣기 문제입니다"], track: 13 },
  ]);
  const staged = await stagePdf(once(pdf), t.dir);
  const reg = registerStagedPdf(t, t.dir, staged.token, { title: "a", edition: null, volumeLabel: null, publisher: null, permissionStatus: "permitted", licenceNote: null, attribution: null, originalFilename: "a.pdf" }, clock);
  if (reg.status !== "imported") throw new Error("dup");
  await runExtractionJob(reg.jobId, { handle: t, dataDir: t.dir, clock });
  applyStructure(t, reg.documentId, buildProposal(t, reg.documentId, profile), clock);
  generateSectionDrafts(t, reg.documentId, clock);
  return reg.documentId;
}

const opts = (documentId: string | null): AudioImportOptions => ({ documentId, origin: "official_textbook", permissionStatus: "permitted", licenceNote: "HRDK", attribution: null });

describe("audio import", () => {
  it("imports a folder: sniffs, hashes, reads duration, parses tracks, refuses non-audio and duplicates", { timeout: 60_000 }, async () => {
    const docId = await bookWithTracks();
    fs.writeFileSync(path.join(folder.dir, "Track 12.mp3"), makeMp3(38, { id3: true, seed: 1 }));
    fs.writeFileSync(path.join(folder.dir, "Track 13.mp3"), makeMp3(20, { seed: 2 }));
    fs.writeFileSync(path.join(folder.dir, "Track 14.wav"), makeWav(500));
    fs.writeFileSync(path.join(folder.dir, "copy of 12.mp3"), makeMp3(38, { id3: true, seed: 1 })); // same bytes
    fs.writeFileSync(path.join(folder.dir, "notes.mp3"), Buffer.from("not audio at all"));
    fs.writeFileSync(path.join(folder.dir, "readme.txt"), "ignored");

    const report = await importAudioFolder(t, t.dir, folder.dir, opts(docId), clock);
    expect(report).toEqual({ files: 5, imported: 3, duplicates: 1, trackConflicts: 0, rejected: [{ file: "notes.mp3", reason: "not_audio" }] });

    const rows = t.db.select().from(mediaAssets).all();
    const t12 = rows.find((r) => r.trackNumber === 12)!;
    expect(t12).toMatchObject({ kind: "audio", mime: "audio/mpeg", durationMs: mp3Ms(38), origin: "official_textbook", licenceNote: "HRDK", mappingStatus: "none" });
    expect(fs.existsSync(path.join(t.dir, t12.storageKey))).toBe(true);
    expect(t12.storageKey).toMatch(/^media\/audio\/[0-9a-f-]+\.mp3$/);
    expect(rows.find((r) => r.trackNumber === 14)!.durationMs).toBe(500);
  });

  it("keeps a second file with the same track number but leaves it unnumbered", { timeout: 60_000 }, async () => {
    const docId = await bookWithTracks();
    const one = async (name: string, seed: number) => {
      async function* c() {
        yield new Uint8Array(makeMp3(10, { seed }));
      }
      return importAudio(t, t.dir, { name, chunks: c() }, opts(docId), clock);
    };
    expect(await one("12.mp3", 1)).toMatchObject({ status: "imported", track: 12, trackConflict: false });
    expect(await one("Track_12.mp3", 2)).toMatchObject({ status: "imported", track: null, trackConflict: true });
  });

  it("proposes page mappings, and only confirmed audio is attached to dialogue drafts", { timeout: 60_000 }, async () => {
    const docId = await bookWithTracks();
    fs.writeFileSync(path.join(folder.dir, "12.mp3"), makeMp3(10, { seed: 1 }));
    fs.writeFileSync(path.join(folder.dir, "99.mp3"), makeMp3(10, { seed: 2 }));
    await importAudioFolder(t, t.dir, folder.dir, opts(docId), clock);

    const proposal = proposeAudioMapping(t, docId);
    expect(proposal.mapped.map((m) => [m.track, m.pages])).toEqual([[12, [1]]]);
    expect(proposal.missingTracks).toEqual([13]);
    expect(proposal.unmatchedFiles).toHaveLength(1);
    expect(t.db.select().from(dialogues).get()!.audioAssetId).toBeNull(); // proposal alone attaches nothing

    expect(confirmAudioMapping(t, docId)).toEqual({ confirmed: 1, dialoguesLinked: 1 });
    const asset = t.db.select().from(mediaAssets).where(eq(mediaAssets.trackNumber, 12)).get()!;
    expect(asset).toMatchObject({ mappingStatus: "confirmed", mappedPages: [1] });
    expect(t.db.select().from(dialogues).get()!.audioAssetId).toBe(asset.id);
    // Re-proposing never undoes a confirmation.
    proposeAudioMapping(t, docId);
    expect(t.db.select().from(mediaAssets).where(eq(mediaAssets.id, asset.id)).get()!.mappingStatus).toBe("confirmed");
  });
});
