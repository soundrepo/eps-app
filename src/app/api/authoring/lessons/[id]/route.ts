import { connection } from "next/server";
import { getDb } from "@/server/db/client";
import { buildAuthoringPackage } from "@/server/services/content-package";

/**
 * GET /api/authoring/lessons/<id> — download the authoring package for one lesson (its pages,
 * drafts and the authoring rules) as a JSON file. Nothing is sent anywhere by the app: the file
 * goes to the user's own computer for offline authoring.
 */
export async function GET(_request: Request, ctx: RouteContext<"/api/authoring/lessons/[id]">) {
  await connection();
  const { id } = await ctx.params;
  if (id.length > 64) return new Response("not found", { status: 404 });
  const pkg = buildAuthoringPackage(getDb(), id);
  if (!pkg) return Response.json({ error: "not_found" }, { status: 404 });
  const safe = id.replace(/[^\w-]/g, "_");
  return new Response(JSON.stringify(pkg, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="authoring-${safe}.json"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
