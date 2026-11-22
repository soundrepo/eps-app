import { connection } from "next/server";
import { getSystemHealth } from "@/server/services/health";

/** GET /api/health — liveness + database/storage status. No paths or secrets in the body. */
export async function GET() {
  // Synchronous SQLite queries would otherwise run during prerendering.
  await connection();
  const report = getSystemHealth();
  return Response.json(report, {
    status: report.ok ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
