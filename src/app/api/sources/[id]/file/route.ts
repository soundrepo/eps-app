import fs from "node:fs";
import { Readable } from "node:stream";
import { connection } from "next/server";
import { getDb } from "@/server/db/client";
import { env } from "@/server/env";
import { parseRange } from "@/server/http/range";
import { getDocument } from "@/server/repositories/sources";
import { resolveInside } from "@/server/storage/paths";

/**
 * GET /api/sources/<id>/file — the stored PDF, served by id only (never by path), with HTTP Range
 * support so the viewer fetches just the pages it shows instead of the whole 300 MB file.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/sources/[id]/file">) {
  await connection();
  const { id } = await ctx.params;
  const doc = getDocument(getDb().db, id);
  if (!doc) return new Response("not found", { status: 404 });
  const file = resolveInside(env().dataDir, doc.storageKey);
  if (!fs.existsSync(file)) return new Response("not found", { status: 404 });
  const size = fs.statSync(file).size;

  const headers: Record<string, string> = {
    "Content-Type": "application/pdf",
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };
  const range = parseRange(request.headers.get("range"), size);
  if (range === "invalid") return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });

  const { start, end } = range ?? { start: 0, end: size - 1 };
  const body = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: range ? 206 : 200,
    headers: {
      ...headers,
      "Content-Length": String(end - start + 1),
      ...(range ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
    },
  });
}
