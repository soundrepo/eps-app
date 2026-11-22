import { expect, test } from "@playwright/test";

test("GET /api/health reports a healthy database without leaking paths", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  const body = await res.json();
  expect(body).toMatchObject({
    ok: true,
    database: { ok: true, walMode: true, foreignKeys: true, fts5: true },
    storage: { writable: true },
  });
  const text = JSON.stringify(body);
  expect(text).not.toMatch(/data-e2e|app\.sqlite|[A-Za-z]:\\\\/);
});

test("security headers are set", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("home shows today's date in BS alongside AD (Nepal time)", async ({ page }) => {
  await page.goto("/");
  const today = page.getByRole("region", { name: "आजको मिति" }).or(page.locator("section", { hasText: "आजको मिति" }));
  // BS years in this era start with २०८ (2080s); AD years with २०२. (\d is ASCII-only in JS.)
  await expect(today.first()).toContainText(/२०८[०-९]/);
  await expect(today.first()).toContainText(/२०२[०-९]/);
});

test("home and settings show system status as healthy", async ({ page }) => {
  for (const path of ["/", "/settings"]) {
    await page.goto(path);
    await expect(page.getByTestId("health-status")).toHaveAttribute("data-ok", "true");
  }
});

test("exam page shows the configured format: 40 questions, 100 marks, 50 minutes", async ({ page }) => {
  await page.goto("/exam");
  await expect(page.getByText("४० प्रश्न · १०० अङ्क · ५० मिनेट").first()).toBeVisible();
  await expect(page.getByText("२० प्रश्न · ५० अङ्क · २५ मिनेट")).toHaveCount(2);
  await expect(page.getByText(/नमुना अङ्कले उत्तीर्ण वा छनोटको ग्यारेन्टी गर्दैन/)).toBeVisible();
});

test("about page links to the official sources in a new tab", async ({ page }) => {
  await page.goto("/about");
  const eps = page.getByRole("link", { name: /EPS कोरिया शाखा, नेपाल/ });
  await expect(eps).toHaveAttribute("href", "https://www.epsnepal.gov.np/");
  await expect(eps).toHaveAttribute("target", "_blank");
  await expect(eps).toHaveAttribute("rel", /noopener/);
  await expect(page.getByRole("note").filter({ hasText: "सम्बद्ध छैन" })).toBeVisible();
});
