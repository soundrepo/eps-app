import { connection } from "next/server";
import { getDb } from "@/server/db/client";
import { kickExtractionRunner } from "@/server/jobs/runner";
import { getDocument, latestJobFor, qualityCounts } from "@/server/repositories/sources";

/** GET /api/sources/<id>/status — extraction progress for polling (also resumes pending jobs). */
export async function GET(_request: Request, ctx: RouteContext<"/api/sources/[id]/status">) {
  await connection();
  const { id } = await ctx.params;
  const { db } = getDb();
  const doc = getDocument(db, id);
  if (!doc) return Response.json({ error: "not_found" }, { status: 404 });
  const job = latestJobFor(db, id);
  if (job && (job.status === "queued" || job.status === "interrupted")) kickExtractionRunner();
  return Response.json(
    {
      extractionStatus: doc.extractionStatus,
      pageCount: doc.pageCount,
      job: job ? { status: job.status, processed: job.processed, total: job.total, error: job.error } : null,
      quality: qualityCounts(db, id),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
