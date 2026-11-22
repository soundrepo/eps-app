import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { connection } from "next/server";
import { env } from "@/server/env";
import { FULL_BACKUP_NAME } from "@/server/services/backup";
import { resolveInside } from "@/server/storage/paths";

/** GET /api/backup/files/<name> — download a full backup ZIP created by /api/backup/full. */
export async function GET(_request: Request, ctx: RouteContext<"/api/backup/files/[name]">) {
  await connection();
  const { name } = await ctx.params;
  // Only the generated backup file names are servable — nothing else under data/.
  if (!FULL_BACKUP_NAME.test(name)) return new Response("not found", { status: 404 });
  const file = resolveInside(env().dataDir, path.join("backups", name));
  if (!fs.existsSync(file)) return new Response("not found", { status: 404 });
  const { size } = fs.statSync(file);
  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new Response(stream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Length": String(size),
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
