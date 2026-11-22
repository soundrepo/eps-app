import { connection } from "next/server";
import { z } from "zod";
import { safeFilename, sourceMetadataSchema } from "@/domain/schemas/source";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { kickExtractionRunner } from "@/server/jobs/runner";
import { logger } from "@/server/logger";
import { ImportError, registerStagedPdf } from "@/server/services/source-import";

const bodySchema = z.object({
  token: z.string().max(64),
  metadata: sourceMetadataSchema.omit({ originalFilename: true }).extend({ originalFilename: z.string().max(260) }),
});

/**
 * POST /api/sources ({ token, metadata }) — register a staged upload as a source document and
 * queue text extraction (runs in the background; poll /api/sources/<id>/status).
 */
export async function POST(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.at(-1);
    return Response.json({ error: "invalid", field: typeof field === "string" ? field : null }, { status: 400 });
  }
  const { token, metadata } = parsed.data;
  try {
    const result = registerStagedPdf(
      getDb(),
      env().dataDir,
      token,
      { ...metadata, originalFilename: safeFilename(metadata.originalFilename) },
      systemClock,
    );
    if (result.status === "imported") kickExtractionRunner();
    return Response.json(result, { status: result.status === "imported" ? 201 : 200 });
  } catch (err) {
    if (err instanceof ImportError) return Response.json({ error: err.code }, { status: 422 });
    logger.error("registering PDF failed", { err });
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
