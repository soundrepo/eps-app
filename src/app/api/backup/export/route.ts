import { connection } from "next/server";
import { kathmanduLocalDate } from "@/lib/dates";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { logger } from "@/server/logger";
import { exportJsonBackup, recordBackup } from "@/server/services/backup";

/** GET /api/backup/export — download the whole database as a portable JSON backup. */
export async function GET() {
  await connection();
  try {
    const handle = getDb();
    const doc = exportJsonBackup(handle, systemClock);
    recordBackup(handle, systemClock);
    const name = `eps-backup-${kathmanduLocalDate(doc.createdAt)}.json`;
    return new Response(JSON.stringify(doc), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    logger.error("JSON backup export failed", { err });
    return Response.json({ error: "export_failed" }, { status: 500 });
  }
}
