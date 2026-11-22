import { connection } from "next/server";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { logger } from "@/server/logger";
import { RestoreError, parseBackup, restoreBackup } from "@/server/services/backup";
import { stageBackup } from "@/server/services/restore-staging";

/** Largest JSON backup accepted through the browser (full backups go through the CLI). */
const MAX_BYTES = 200 * 1024 * 1024;

/**
 * POST /api/backup/restore/check (multipart: file) — validate a JSON backup by running the full
 * restore in a transaction and rolling it back. Nothing changes. Returns a token for /apply.
 */
export async function POST(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return Response.json({ error: "too_large" }, { status: 413 });

  let raw: string;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "invalid" }, { status: 400 });
    if (file.size > MAX_BYTES) return Response.json({ error: "too_large" }, { status: 413 });
    raw = await file.text();
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  try {
    const doc = parseBackup(raw);
    const summary = restoreBackup(getDb(), doc, { dryRun: true, clock: systemClock });
    const token = stageBackup(env().dataDir, raw);
    return Response.json({ token, summary }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof RestoreError) {
      logger.warn("backup check rejected", { code: err.code, reason: err.message });
      return Response.json({ error: err.code }, { status: 422 });
    }
    logger.error("backup check failed", { err });
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
