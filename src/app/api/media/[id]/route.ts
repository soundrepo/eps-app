import fs from "node:fs";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/server/db/client";
import { mediaAssets } from "@/server/db/schema";
import { env } from "@/server/env";
import { parseRange } from "@/server/http/range";
import { resolveInside } from "@/server/storage/paths";

/**
 * GET /api/media/<id> — a stored audio/image file, by id only (never by path), with HTTP Range
 * support so audio players can seek. Files live outside public/ under DATA_DIR/media.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/media/[id]">) {
  await connection();
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("not found", { status: 404 });
  const asset = getDb().db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).get();
  if (!asset) return new Response("not found", { status: 404 });
  const file = resolveInside(env().dataDir, asset.storageKey);
  if (!fs.existsSync(file)) return new Response("not found", { status: 404 });
  const size = fs.statSync(file).size;
  const headers: Record<string, string> = {
    "Content-Type": asset.mime,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };
  const range = parseRange(request.headers.get("range"), size);
  if (range === "invalid") return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
  const { start, end } = range ?? { start: 0, end: size - 1 };
  const body = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: range ? 206 : 200,
    headers: { ...headers, "Content-Length": String(end - start + 1), ...(range ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}) },
  });
}
