import { connection } from "next/server";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { logger } from "@/server/logger";
import { createFullBackup } from "@/server/services/backup";

/** POST /api/backup/full — create a full ZIP backup in data/backups and return its file name. */
export async function POST(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  try {
    const result = await createFullBackup(getDb(), env().dataDir, systemClock);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    logger.error("full backup failed", { err });
    return Response.json({ error: "backup_failed" }, { status: 500 });
  }
}
