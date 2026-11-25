import { connection } from "next/server";
import { z } from "zod";
import { PERMISSION_STATUSES } from "@/domain/model/enums";
import { systemClock } from "@/server/clock";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { forbidden, isSameOrigin } from "@/server/http/same-origin";
import { logger } from "@/server/logger";
import { getDocument } from "@/server/repositories/sources";
import { AudioImportError, MAX_AUDIO_BYTES, importAudio } from "@/server/services/audio-import";

const query = z.object({
  name: z.string().min(1).max(260),
  document: z.string().max(64).optional(),
  origin: z.enum(["official_textbook", "user_recorded"]).default("official_textbook"),
  permission: z.enum(PERMISSION_STATUSES).default("unknown"),
  licence: z.string().max(2000).optional(),
});

/**
 * PUT /api/media/upload?name=…&document=…&origin=…&permission=…&licence=… — one audio file as the
 * raw request body. The file is recognised by its bytes; the name only supplies the track number.
 */
export async function PUT(request: Request) {
  await connection();
  if (!isSameOrigin(request)) return forbidden();
  const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_AUDIO_BYTES) return Response.json({ error: "too_large" }, { status: 413 });
  if (!request.body) return Response.json({ error: "empty" }, { status: 400 });
  const q = parsed.data;
  const handle = getDb();
  if (q.document && !getDocument(handle.db, q.document)) return Response.json({ error: "not_found" }, { status: 404 });
  try {
    const result = await importAudio(
      handle,
      env().dataDir,
      { name: q.name, chunks: request.body as unknown as AsyncIterable<Uint8Array> },
      { documentId: q.document ?? null, origin: q.origin, permissionStatus: q.permission, licenceNote: q.licence?.trim() || null, attribution: null },
      systemClock,
    );
    return Response.json(result, { status: result.status === "imported" ? 201 : 200, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AudioImportError) return Response.json({ error: err.code }, { status: err.code === "too_large" ? 413 : 422 });
    logger.error("audio upload failed", { err });
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
