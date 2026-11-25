import { createHash } from "node:crypto";
import { connection } from "next/server";
import { z } from "zod";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { logger } from "@/server/logger";
import { PackageError, discardStagedPackage, importContentPackage, readStagedPackage } from "@/server/services/content-package";

const body = z.object({ token: z.string().max(64) });

/** POST /api/content/import/apply ({ token }) — import a checked package. Everything becomes a draft. */
export async function POST(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const { dataDir } = env();
  try {
    const raw = readStagedPackage(dataDir, parsed.data.token, systemClock.now());
    const report = importContentPackage(getDb(), raw, { dryRun: false, clock: systemClock, fileSha256: createHash("sha256").update(raw).digest("hex") });
    discardStagedPackage(dataDir, parsed.data.token);
    return Response.json({ report }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof PackageError) return Response.json({ error: err.code }, { status: 422 });
    logger.error("content package import failed", { err });
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
