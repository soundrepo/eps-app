import { createHash } from "node:crypto";
import { connection } from "next/server";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { logger } from "@/server/logger";
import { PackageError, importContentPackage, stagePackage } from "@/server/services/content-package";

const MAX_BYTES = 20 * 1024 * 1024;

/**
 * POST /api/content/import/check (multipart: file) — dry-run a content package: the full import
 * runs inside a transaction that is rolled back, so the report is exactly what "apply" would do.
 * Returns a token for /apply; the file is staged under DATA_DIR/tmp for one hour.
 */
export async function POST(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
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
    const report = importContentPackage(getDb(), raw, { dryRun: true, clock: systemClock });
    const token = stagePackage(env().dataDir, raw);
    return Response.json({ token, report, sha256: createHash("sha256").update(raw).digest("hex") }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof PackageError) return Response.json({ error: err.code }, { status: 422 });
    logger.error("content package check failed", { err });
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
