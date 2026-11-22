import "server-only";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { SourceMetadata } from "@/domain/schemas/source";
import type { Clock } from "../clock";
import type { DbHandle } from "../db/client";
import { uuidv7 } from "../ids";
import * as sources from "../repositories/sources";
import { resolveInside } from "../storage/paths";

/**
 * Importing a PDF: stream it to data/tmp while hashing (never fully in memory), check the bytes
 * really are a PDF, detect duplicates by SHA-256, then move it to data/sources/<id>.pdf under a
 * generated name and queue text extraction.
 */

export const MAX_PDF_BYTES = 1024 * 1024 * 1024; // 1 GB
const TOKEN = /^[0-9a-f-]{36}$/;

export class ImportError extends Error {
  constructor(
    readonly code: "not_pdf" | "too_large" | "empty" | "invalid_token",
    message: string,
  ) {
    super(message);
    this.name = "ImportError";
  }
}

export interface StagedPdf {
  token: string;
  sha256: string;
  byteSize: number;
}

const stagedPath = (dataDir: string, token: string) => resolveInside(dataDir, path.join("tmp", `upload-${token}.pdf`));
/** Server-side record of what was staged — the client never supplies the hash or size. */
const sidecarPath = (dataDir: string, token: string) => resolveInside(dataDir, path.join("tmp", `upload-${token}.json`));

/**
 * Stream bytes to a staging file, hashing as they arrive. Rejects non-PDFs and oversized files.
 * Writes go through an awaited file handle, so a rejected upload is fully closed before its
 * partial file is removed (no stray files, no late stream errors).
 */
export async function stagePdf(chunks: AsyncIterable<Uint8Array>, dataDir: string, maxBytes = MAX_PDF_BYTES): Promise<StagedPdf> {
  const token = randomUUID();
  const file = stagedPath(dataDir, token);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const out = await fs.promises.open(file, "w");
  const hash = createHash("sha256");
  let size = 0;
  let head = Buffer.alloc(0);
  try {
    for await (const chunk of chunks) {
      const bytes = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
      if (head.length < 5) head = Buffer.concat([head, bytes.subarray(0, 5 - head.length)]);
      if (head.length >= 5 && head.toString("latin1") !== "%PDF-") throw new ImportError("not_pdf", "file does not start with %PDF-");
      size += bytes.length;
      if (size > maxBytes) throw new ImportError("too_large", "file is larger than the import limit");
      hash.update(bytes);
      await out.write(bytes);
    }
    if (size === 0) throw new ImportError("empty", "empty file");
    if (head.toString("latin1") !== "%PDF-") throw new ImportError("not_pdf", "file does not start with %PDF-");
    await out.close();
  } catch (err) {
    await out.close().catch(() => {});
    fs.rmSync(file, { force: true });
    throw err;
  }
  const staged = { token, sha256: hash.digest("hex"), byteSize: size };
  fs.writeFileSync(sidecarPath(dataDir, token), JSON.stringify(staged));
  return staged;
}

/** The staged upload for a token, as recorded by the server, or null. */
export function readStagedPdf(dataDir: string, token: string): StagedPdf | null {
  if (!TOKEN.test(token)) return null;
  const sidecar = sidecarPath(dataDir, token);
  if (!fs.existsSync(sidecar) || !fs.existsSync(stagedPath(dataDir, token))) return null;
  const data = JSON.parse(fs.readFileSync(sidecar, "utf8")) as StagedPdf;
  return data.token === token ? data : null;
}

export function discardStagedPdf(dataDir: string, token: string): void {
  if (!TOKEN.test(token)) return;
  fs.rmSync(stagedPath(dataDir, token), { force: true });
  fs.rmSync(sidecarPath(dataDir, token), { force: true });
}

export type RegisterResult =
  | { status: "duplicate"; documentId: string }
  | { status: "imported"; documentId: string; jobId: string };

/** Turn a staged upload into a source document with a queued extraction job. */
export function registerStagedPdf(handle: DbHandle, dataDir: string, token: string, metadata: SourceMetadata, clock: Clock): RegisterResult {
  const staged = readStagedPdf(dataDir, token);
  if (!staged) throw new ImportError("invalid_token", "staged upload not found");
  const file = stagedPath(dataDir, token);

  const existing = sources.findDocumentBySha(handle.db, staged.sha256);
  if (existing) {
    discardStagedPdf(dataDir, token);
    return { status: "duplicate", documentId: existing.id };
  }

  const now = clock.now();
  const id = uuidv7(now);
  const storageKey = `sources/${id}.pdf`;
  const target = resolveInside(dataDir, storageKey);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.renameSync(file, target);
  fs.rmSync(sidecarPath(dataDir, token), { force: true });

  try {
    let jobId = "";
    handle.db.transaction((tx) => {
      const t = tx as unknown as typeof handle.db;
      sources.insertDocument(t, {
        id,
        title: metadata.title,
        edition: metadata.edition,
        volumeLabel: metadata.volumeLabel,
        publisher: metadata.publisher,
        permissionStatus: metadata.permissionStatus,
        licenceNote: metadata.licenceNote,
        attribution: metadata.attribution,
        originalFilename: metadata.originalFilename,
        storageKey,
        sha256: staged.sha256,
        byteSize: staged.byteSize,
        importedAt: now,
      });
      jobId = sources.createJob(t, { id: uuidv7(now), documentId: id, kind: "extract_text", status: "queued", createdAt: now }).id;
    });
    return { status: "imported", documentId: id, jobId };
  } catch (err) {
    fs.rmSync(target, { force: true });
    throw err;
  }
}

/** Convenience for the CLI: stage a PDF from a local path. */
export function stagePdfFromPath(filePath: string, dataDir: string): Promise<StagedPdf> {
  return stagePdf(fs.createReadStream(filePath) as AsyncIterable<Uint8Array>, dataDir);
}

/** Queue a fresh extraction (re-extract) for an existing document. */
export function queueExtraction(handle: DbHandle, documentId: string, clock: Clock): string {
  const now = clock.now();
  return sources.createJob(handle.db, { id: uuidv7(now), documentId, kind: "extract_text", status: "queued", createdAt: now }).id;
}
