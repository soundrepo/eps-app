import "server-only";

/**
 * CSRF guard for mutating route handlers. The app listens on localhost, so any web page open in
 * the learner's browser could otherwise POST to it. Server Actions get this check from Next.js;
 * route handlers must call it themselves.
 *
 * Accepts a request when the browser says it is same-origin (Sec-Fetch-Site) or when the Origin
 * header's host matches the Host header. Requests with neither signal are rejected.
 */
export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin") return true;
  if (site && site !== "none") return false;
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function forbidden(): Response {
  return Response.json({ error: "forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
}
