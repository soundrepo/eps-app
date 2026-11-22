import "server-only";
import path from "node:path";
import { classifyPage } from "@/domain/pdf/quality";
import { normalizeText, pageStats, readingOrderText, trackNumberCandidates, type TextItem } from "@/domain/pdf/text";
import { systemClock, type Clock } from "../clock";
import { getDb, type DbHandle } from "../db/client";
import { env } from "../env";
import { uuidv7 } from "../ids";
import { logger } from "../logger";
import * as sources from "../repositories/sources";
import { resolveInside } from "../storage/paths";

/** Bump when extraction output changes, so re-extraction can be targeted later. */
export const EXTRACTOR_VERSION = "1";

/** A running job with no heartbeat for this long belongs to a process that is gone. */
export const STALE_JOB_MS = 2 * 60 * 1000;

const workerPath = () => path.join(process.cwd(), "src", "server", "jobs", "pdf-extract-worker.mjs");
const pdfjsRoot = () => path.join(process.cwd(), "node_modules", "pdfjs-dist");

type WorkerMessage =
  | { type: "info"; pageCount: number; meta: Record<string, unknown> }
  | { type: "page"; page: number; width: number; height: number; items: TextItem[]; imageOps: number }
  | { type: "page_error"; page: number; message: string }
  | { type: "done" }
  | { type: "fatal"; message: string };

export interface RunOptions {
  handle: DbHandle;
  dataDir: string;
  clock?: Clock;
  onProgress?: (processed: number, total: number) => void;
}

/**
 * Extract every page of a job's document (resuming after `lastPage`). Each page is written in its
 * own transaction together with the job's progress, so an interrupted job resumes exactly.
 */
export async function runExtractionJob(jobId: string, opts: RunOptions): Promise<sources.ExtractionJobRow> {
  const { db } = opts.handle;
  const clock = opts.clock ?? systemClock;
  const job = sources.getJob(db, jobId);
  if (!job) throw new Error(`job ${jobId} not found`);
  const doc = sources.getDocument(db, job.documentId);
  if (!doc) throw new Error(`document ${job.documentId} not found`);

  const startPage = (job.lastPage ?? 0) + 1;
  sources.updateJob(db, jobId, { status: "running", startedAt: job.startedAt ?? clock.now(), heartbeatAt: clock.now(), error: null });
  sources.updateDocument(db, doc.id, { extractionStatus: "running" });

  let total = job.total;
  // Loaded at runtime on purpose: Turbopack rewrites `new Worker(...)` in server bundles and
  // rejects a computed worker path ("expression is too dynamic"). The worker is a plain .mjs file
  // run by Node directly, never bundled.
  const { Worker } = await import(/* turbopackIgnore: true */ "node:worker_threads");
  const worker = new Worker(workerPath(), {
    workerData: { pdfPath: resolveInside(opts.dataDir, doc.storageKey), pdfjsRoot: pdfjsRoot(), startPage },
  });

  const writePage = (pageNumber: number, values: Omit<sources.PageUpsert, "id" | "documentId" | "pageNumber">) => {
    db.transaction((tx) => {
      const t = tx as unknown as typeof db;
      sources.upsertPage(t, { id: uuidv7(clock.now()), documentId: doc.id, pageNumber, ...values });
      sources.updateJob(t, jobId, { processed: pageNumber, lastPage: pageNumber, heartbeatAt: clock.now() });
    });
    opts.onProgress?.(pageNumber, total);
  };

  const printed = (n: number) => {
    const label = n - doc.pageLabelOffset;
    return label >= 1 ? String(label) : null;
  };

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      worker.on("message", (msg: WorkerMessage) => {
        try {
          if (msg.type === "info") {
            total = msg.pageCount;
            sources.updateDocument(db, doc.id, { pageCount: msg.pageCount, pdfMeta: msg.meta });
            sources.updateJob(db, jobId, { total: msg.pageCount });
          } else if (msg.type === "page") {
            const raw = readingOrderText(msg.items, msg.width);
            const text = normalizeText(raw);
            const stats = pageStats(text);
            const { quality, reasons } = classifyPage({ text, stats, imageOps: msg.imageOps });
            writePage(msg.page, {
              printedLabel: printed(msg.page),
              rawText: raw,
              normalizedText: text,
              textItems: msg.items,
              audioTracks: trackNumberCandidates(msg.items, msg.height),
              charCount: stats.charCount,
              hangulCount: stats.hangulCount,
              devanagariCount: stats.devanagariCount,
              latinCount: stats.latinCount,
              replacementCount: stats.replacementCount,
              puaCount: stats.puaCount,
              imageOps: msg.imageOps,
              quality,
              qualityReasons: reasons,
              extractionError: null,
              extractorVersion: EXTRACTOR_VERSION,
            });
          } else if (msg.type === "page_error") {
            writePage(msg.page, {
              printedLabel: printed(msg.page),
              quality: "error",
              qualityReasons: [],
              extractionError: msg.message,
              extractorVersion: EXTRACTOR_VERSION,
            });
          } else if (msg.type === "done") {
            settled = true;
            resolve();
          } else if (msg.type === "fatal") {
            settled = true;
            reject(new Error(msg.message));
          }
        } catch (err) {
          settled = true;
          reject(err);
        }
      });
      worker.on("error", (err) => {
        if (!settled) reject(err);
      });
      worker.on("exit", (code) => {
        if (!settled) reject(new Error(`extraction worker exited with code ${code}`));
      });
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    sources.updateJob(db, jobId, { status: "failed", error: message.slice(0, 500), finishedAt: clock.now() });
    sources.updateDocument(db, doc.id, { extractionStatus: "failed" });
    logger.error("PDF extraction failed", { documentId: doc.id, err });
    await worker.terminate();
    return sources.getJob(db, jobId)!;
  }

  await worker.terminate();
  const errors = sources.qualityCounts(db, doc.id).error ?? 0;
  sources.updateJob(db, jobId, { status: "completed", finishedAt: clock.now(), heartbeatAt: clock.now() });
  sources.updateDocument(db, doc.id, { extractionStatus: errors > 0 ? "partial" : "completed" });
  logger.info("PDF extraction finished", { documentId: doc.id, pages: total, errors });
  return sources.getJob(db, jobId)!;
}

/* ───────────────────────── background runner (app process) ───────────────────────── */

const g = globalThis as typeof globalThis & { __epsRunner?: { running: boolean; checkedStale: boolean } };

/**
 * Start processing queued/interrupted jobs in the background (one at a time). Safe to call often:
 * it returns immediately when the runner is already busy. On the first call it marks jobs that
 * were "running" in a previous process as interrupted, so they resume.
 */
export function kickExtractionRunner(): void {
  const state = (g.__epsRunner ??= { running: false, checkedStale: false });
  if (state.running) return;
  state.running = true;
  void (async () => {
    try {
      const handle = getDb();
      if (!state.checkedStale) {
        sources.markStaleJobsInterrupted(handle.db, systemClock.now() - STALE_JOB_MS);
        state.checkedStale = true;
      }
      for (let job = sources.nextRunnableJob(handle.db); job; job = sources.nextRunnableJob(handle.db)) {
        await runExtractionJob(job.id, { handle, dataDir: env().dataDir });
      }
    } catch (err) {
      logger.error("extraction runner stopped", { err });
    } finally {
      state.running = false;
    }
  })();
}
