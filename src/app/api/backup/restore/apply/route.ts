import { connection } from "next/server";
import { z } from "zod";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { logger } from "@/server/logger";
import { RestoreError, parseBackup, restoreBackup, snapshotDatabase } from "@/server/services/backup";
import { discardStagedBackup, readStagedBackup } from "@/server/services/restore-staging";

const bodySchema = z.object({ token: z.string().max(64) });

/**
 * POST /api/backup/restore/apply ({ token }) — restore the backup that /check validated.
 * The current database is snapshotted to data/backups first; the restore is one transaction.
 */
export async function POST(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "invalid" }, { status: 400 });

  const { dataDir } = env();
  const staged = readStagedBackup(dataDir, body.data.token, systemClock.now());
  if (!staged.ok) return Response.json({ error: staged.reason === "expired" ? "expired" : "invalid" }, { status: 410 });

  const handle = getDb();
  try {
    const doc = parseBackup(staged.raw);
    const safety = await snapshotDatabase(handle, dataDir, "auto-before-restore", systemClock);
    const summary = restoreBackup(handle, doc, { dryRun: false, clock: systemClock });
    discardStagedBackup(dataDir, body.data.token);
    logger.info("backup restored", { rows: summary.totalRows, safetySnapshot: safety.split(/[\\/]/).pop() });
    return Response.json({ restoredRows: summary.totalRows }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof RestoreError) return Response.json({ error: err.code }, { status: 422 });
    logger.error("restore failed", { err });
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
