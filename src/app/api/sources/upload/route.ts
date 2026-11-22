import { connection } from "next/server";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { logger } from "@/server/logger";
import { findDocumentBySha } from "@/server/repositories/sources";
import { ImportError, MAX_PDF_BYTES, stagePdf } from "@/server/services/source-import";

/**
 * PUT /api/sources/upload — the raw PDF as the request body (Content-Type: application/pdf).
 * Streamed to data/tmp while hashing; never buffered whole. Returns a staging token and whether
 * the same file was imported before. Registration with metadata is a separate POST /api/sources.
 */
export async function PUT(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_PDF_BYTES) return Response.json({ error: "too_large" }, { status: 413 });
  if (!request.body) return Response.json({ error: "empty" }, { status: 400 });

  try {
    const staged = await stagePdf(request.body as unknown as AsyncIterable<Uint8Array>, env().dataDir);
    const duplicate = findDocumentBySha(getDb().db, staged.sha256);
    return Response.json(
      { token: staged.token, byteSize: staged.byteSize, duplicateOf: duplicate?.id ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof ImportError) return Response.json({ error: err.code }, { status: err.code === "too_large" ? 413 : 422 });
    logger.error("PDF upload failed", { err });
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
