import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getBookProfile } from "@/config/book-profiles";
import {
  AUDIO_MIME,
  mp3DurationMs,
  parseTrackNumber,
  proposeTrackMapping,
  sniffAudio,
  wavDurationMs,
  type AudioFormat,
  type TrackMappingProposal,
} from "@/domain/media/audio";
import type { PermissionStatus } from "@/domain/model/enums";
import type { Clock } from "../clock";
import type { DbHandle } from "../db/client";
import { contentSourceRefs, dialogues, mediaAssets, sourcePages } from "../db/schema";
import { uuidv7 } from "../ids";
import { getDocument } from "../repositories/sources";
import { resolveInside } from "../storage/paths";

/**
 * Audio import (official HRDK textbook MP3s, or recordings the user makes). Files are recognised
 * by their bytes, hashed for de-duplication, copied to data/media/audio/<id>.<ext> and their
 * duration read. Track numbers come from file names and are matched to the pages that print them;
 * mappings are only PROPOSED until a person confirms them, and only confirmed audio is attached
 * to dialogue drafts. Nothing plays automatically anywhere.
 */

export const MAX_AUDIO_BYTES = 200 * 1024 * 1024;
const AUDIO_EXTENSIONS = /\.(mp3|m4a|ogg|wav)$/i;

export class AudioImportError extends Error {
  constructor(
    readonly code: "not_audio" | "too_large" | "empty" | "unreadable" | "not_found",
    message: string,
  ) {
    super(message);
    this.name = "AudioImportError";
  }
}

export interface AudioImportOptions {
  documentId: string | null;
  origin: "official_textbook" | "user_recorded" | "app_created";
  permissionStatus: PermissionStatus;
  licenceNote: string | null;
  attribution: string | null;
  trackPattern?: RegExp;
}

export type AudioImportResult =
  | { status: "imported"; assetId: string; track: number | null; durationMs: number | null; trackConflict: boolean }
  | { status: "duplicate"; assetId: string };

async function readAll(chunks: AsyncIterable<Uint8Array>, max: number): Promise<Buffer> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const c of chunks) {
    size += c.byteLength;
    if (size > max) throw new AudioImportError("too_large", "audio file is larger than the import limit");
    parts.push(Buffer.from(c.buffer, c.byteOffset, c.byteLength));
  }
  return Buffer.concat(parts);
}

function durationOf(format: AudioFormat, bytes: Buffer): number | null {
  if (format === "mp3") return mp3DurationMs(bytes);
  if (format === "wav") return wavDurationMs(bytes);
  return null; // m4a/ogg: duration is read by the browser when played
}

export async function importAudio(
  handle: DbHandle,
  dataDir: string,
  source: { name: string; chunks: AsyncIterable<Uint8Array> },
  options: AudioImportOptions,
  clock: Clock,
): Promise<AudioImportResult> {
  const bytes = await readAll(source.chunks, MAX_AUDIO_BYTES);
  if (!bytes.length) throw new AudioImportError("empty", "empty file");
  const format = sniffAudio(bytes.subarray(0, 64));
  if (!format) throw new AudioImportError("not_audio", "not an MP3, M4A, OGG or WAV file");
  const durationMs = durationOf(format, bytes);
  if (format === "mp3" && durationMs === null) throw new AudioImportError("unreadable", "no readable MPEG audio frames");

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { db } = handle;
  const existing = db.select({ id: mediaAssets.id }).from(mediaAssets).where(eq(mediaAssets.sha256, sha256)).get();
  if (existing) return { status: "duplicate", assetId: existing.id };

  const now = clock.now();
  const id = uuidv7(now);
  const storageKey = `media/audio/${id}.${format}`;
  const target = resolveInside(dataDir, storageKey);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);

  let track = parseTrackNumber(source.name, options.trackPattern);
  // One file per (document, track): a second file with the same number is kept but unnumbered.
  const trackConflict =
    track !== null && options.documentId !== null &&
    !!db.select({ id: mediaAssets.id }).from(mediaAssets).where(and(eq(mediaAssets.documentId, options.documentId), eq(mediaAssets.trackNumber, track))).get();
  if (trackConflict) track = null;

  try {
    db.insert(mediaAssets)
      .values({
        id,
        kind: "audio",
        storageKey,
        mime: AUDIO_MIME[format],
        byteSize: bytes.length,
        sha256,
        durationMs,
        originalFilename: source.name.split(/[\\/]/).pop()!.slice(0, 260),
        documentId: options.documentId,
        trackNumber: options.documentId ? track : null,
        origin: options.origin,
        permissionStatus: options.permissionStatus,
        licenceNote: options.licenceNote,
        attribution: options.attribution,
        createdAt: now,
      })
      .run();
  } catch (err) {
    fs.rmSync(target, { force: true });
    throw err;
  }
  return { status: "imported", assetId: id, track: options.documentId ? track : null, durationMs, trackConflict };
}

export interface FolderImportReport {
  files: number;
  imported: number;
  duplicates: number;
  trackConflicts: number;
  rejected: { file: string; reason: AudioImportError["code"] }[];
}

/** Import every audio file directly inside a folder (sorted by name, not recursive). */
export async function importAudioFolder(handle: DbHandle, dataDir: string, folder: string, options: AudioImportOptions, clock: Clock): Promise<FolderImportReport> {
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) throw new AudioImportError("not_found", "folder not found");
  const names = fs.readdirSync(folder).filter((n) => AUDIO_EXTENSIONS.test(n)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const report: FolderImportReport = { files: names.length, imported: 0, duplicates: 0, trackConflicts: 0, rejected: [] };
  for (const name of names) {
    try {
      const res = await importAudio(handle, dataDir, { name, chunks: fs.createReadStream(path.join(folder, name)) as AsyncIterable<Uint8Array> }, options, clock);
      if (res.status === "duplicate") report.duplicates++;
      else {
        report.imported++;
        if (res.trackConflict) report.trackConflicts++;
      }
    } catch (err) {
      if (err instanceof AudioImportError) report.rejected.push({ file: name, reason: err.code });
      else throw err;
    }
  }
  return report;
}

/** Pages that print track numbers, limited to the book profile's track-bearing page kinds. */
function trackPages(handle: DbHandle, documentId: string, profileKey: string | null) {
  const kinds = profileKey ? getBookProfile(profileKey)?.trackPageKinds : undefined;
  return handle.db
    .select({ pageNumber: sourcePages.pageNumber, tracks: sourcePages.audioTracks, kind: sourcePages.pageKind })
    .from(sourcePages)
    .where(eq(sourcePages.documentId, documentId))
    .all()
    .filter((p) => p.tracks.length > 0 && (!kinds || (p.kind !== null && kinds.includes(p.kind))));
}

/** Match a document's audio files to pages and store the proposal (unconfirmed files only). */
export function proposeAudioMapping(handle: DbHandle, documentId: string): TrackMappingProposal {
  const doc = getDocument(handle.db, documentId);
  if (!doc) throw new AudioImportError("not_found", "document not found");
  const assets = handle.db
    .select({ id: mediaAssets.id, track: mediaAssets.trackNumber, status: mediaAssets.mappingStatus })
    .from(mediaAssets)
    .where(and(eq(mediaAssets.documentId, documentId), eq(mediaAssets.kind, "audio")))
    .all();
  const proposal = proposeTrackMapping(
    assets.map((a) => ({ assetId: a.id, track: a.track })),
    trackPages(handle, documentId, doc.bookProfileKey),
  );
  const mapped = new Map(proposal.mapped.map((m) => [m.assetId, m.pages]));
  handle.db.transaction((tx) => {
    const t = tx as unknown as typeof handle.db;
    for (const a of assets) {
      if (a.status === "confirmed") continue;
      const pages = mapped.get(a.id);
      t.update(mediaAssets)
        .set(pages ? { mappedPages: pages, mappingStatus: "proposed" } : { mappedPages: [], mappingStatus: "none" })
        .where(eq(mediaAssets.id, a.id))
        .run();
    }
  });
  return proposal;
}

export interface ConfirmReport {
  confirmed: number;
  dialoguesLinked: number;
}

/** Confirm every proposed mapping and attach the audio to dialogue drafts on those pages. */
export function confirmAudioMapping(handle: DbHandle, documentId: string): ConfirmReport {
  const { db } = handle;
  const report: ConfirmReport = { confirmed: 0, dialoguesLinked: 0 };
  db.transaction((tx) => {
    const t = tx as unknown as typeof db;
    const proposed = t
      .select({ id: mediaAssets.id, pages: mediaAssets.mappedPages, track: mediaAssets.trackNumber })
      .from(mediaAssets)
      .where(and(eq(mediaAssets.documentId, documentId), eq(mediaAssets.mappingStatus, "proposed")))
      .all()
      .sort((a, b) => (a.track ?? 0) - (b.track ?? 0));
    for (const asset of proposed) {
      t.update(mediaAssets).set({ mappingStatus: "confirmed" }).where(eq(mediaAssets.id, asset.id)).run();
      report.confirmed++;
      if (!asset.pages.length) continue;
      const onPages = t
        .select({ id: contentSourceRefs.entityId })
        .from(contentSourceRefs)
        .where(and(eq(contentSourceRefs.entityType, "dialogue"), eq(contentSourceRefs.documentId, documentId), inArray(contentSourceRefs.pageFrom, asset.pages)))
        .all()
        .map((r) => r.id);
      if (!onPages.length) continue;
      // The first (lowest-numbered) track on a page becomes the dialogue's audio; later ones stay
      // available in Studio → Media for listening questions.
      const res = t.update(dialogues).set({ audioAssetId: asset.id }).where(and(inArray(dialogues.id, onPages), isNull(dialogues.audioAssetId), eq(dialogues.status, "draft"))).run();
      report.dialoguesLinked += res.changes;
    }
  });
  return report;
}

/** The same matching as proposeAudioMapping, without saving anything (for the Media screen). */
export function previewAudioMapping(handle: DbHandle, documentId: string): TrackMappingProposal | null {
  const doc = getDocument(handle.db, documentId);
  if (!doc) return null;
  const assets = handle.db
    .select({ id: mediaAssets.id, track: mediaAssets.trackNumber })
    .from(mediaAssets)
    .where(and(eq(mediaAssets.documentId, documentId), eq(mediaAssets.kind, "audio")))
    .all();
  return proposeTrackMapping(assets.map((a) => ({ assetId: a.id, track: a.track })), trackPages(handle, documentId, doc.bookProfileKey));
}
