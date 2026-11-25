import "server-only";
import { asc, desc, eq, isNull } from "drizzle-orm";
import type { PermissionStatus } from "@/domain/model/enums";
import { getDb, type DbHandle } from "../db/client";
import { mediaAssets, sourceDocuments } from "../db/schema";
import { previewAudioMapping } from "../services/audio-import";

/** View model for Studio → Media (audio files and their page mapping). */

export interface MediaAssetRow {
  id: string;
  fileName: string;
  track: number | null;
  durationMs: number | null;
  mappingStatus: "none" | "proposed" | "confirmed";
  mappedPages: number[];
  origin: string;
  permission: PermissionStatus;
}

export interface MediaView {
  documents: { id: string; title: string }[];
  document: { id: string; title: string; permission: PermissionStatus; licenceNote: string | null } | null;
  assets: MediaAssetRow[];
  counts: { none: number; proposed: number; confirmed: number };
  missingTracks: number[];
  unmatchedFiles: number;
  unnumberedFiles: number;
  duplicateTracks: number[];
}

export function getMediaView(documentId: string | null, handle: DbHandle = getDb()): MediaView {
  const { db } = handle;
  const documents = db.select({ id: sourceDocuments.id, title: sourceDocuments.title }).from(sourceDocuments).orderBy(desc(sourceDocuments.importedAt)).all();
  const docRow = documentId
    ? db.select().from(sourceDocuments).where(eq(sourceDocuments.id, documentId)).get()
    : documents[0]
      ? db.select().from(sourceDocuments).where(eq(sourceDocuments.id, documents[0].id)).get()
      : undefined;
  const assets = db
    .select()
    .from(mediaAssets)
    .where(docRow ? eq(mediaAssets.documentId, docRow.id) : isNull(mediaAssets.documentId))
    .orderBy(asc(mediaAssets.trackNumber), asc(mediaAssets.originalFilename))
    .all()
    .filter((a) => a.kind === "audio");
  const preview = docRow ? previewAudioMapping(handle, docRow.id) : null;
  const counts = { none: 0, proposed: 0, confirmed: 0 };
  for (const a of assets) counts[a.mappingStatus]++;
  return {
    documents,
    document: docRow ? { id: docRow.id, title: docRow.title, permission: docRow.permissionStatus, licenceNote: docRow.licenceNote } : null,
    assets: assets.map((a) => ({
      id: a.id,
      fileName: a.originalFilename ?? a.id,
      track: a.trackNumber,
      durationMs: a.durationMs,
      mappingStatus: a.mappingStatus,
      mappedPages: a.mappedPages,
      origin: a.origin,
      permission: a.permissionStatus,
    })),
    counts,
    missingTracks: preview?.missingTracks ?? [],
    unmatchedFiles: preview?.unmatchedFiles.length ?? 0,
    unnumberedFiles: preview?.unnumberedFiles.length ?? 0,
    duplicateTracks: preview?.duplicateTracks ?? [],
  };
}
