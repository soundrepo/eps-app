import { connection } from "next/server";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { kickExtractionRunner } from "@/server/jobs/runner";
import { getDocument, latestJobFor } from "@/server/repositories/sources";
import { queueExtraction } from "@/server/services/source-import";

/**
 * POST /api/sources/<id>/extract — (re)run text extraction. Reviewer decisions on pages
 * (confirmed, needs OCR, manual text, ignored) are kept.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/sources/[id]/extract">) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  const { id } = await ctx.params;
  const handle = getDb();
  if (!getDocument(handle.db, id)) return Response.json({ error: "not_found" }, { status: 404 });
  const latest = latestJobFor(handle.db, id);
  if (latest && (latest.status === "running" || latest.status === "queued")) {
    return Response.json({ jobId: latest.id, status: latest.status });
  }
  const jobId = queueExtraction(handle, id, systemClock);
  kickExtractionRunner();
  return Response.json({ jobId, status: "queued" }, { status: 202 });
}
