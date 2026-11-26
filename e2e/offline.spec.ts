import { expect, test, type Page } from "@playwright/test";

/**
 * Offline support (production build, service worker on 127.0.0.1). These tests change only the
 * browser's own caches, never the app's data, so they run in the read-only projects.
 */
const LESSON = "/study/lessons/demo-first-day";

/** Load a page, wait until the service worker controls it, then reload so build files are cached. */
async function underServiceWorker(page: Page, url: string) {
  await page.goto(url);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.reload();
  await page.waitForLoadState("networkidle");
}

async function cacheContents(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(async () => {
    const out: Record<string, string[]> = {};
    for (const name of await caches.keys()) out[name] = (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname);
    return out;
  });
}

test("the app is installable: manifest, icon and an always-revalidated service worker", async ({ request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect(await manifest.json()).toMatchObject({ lang: "ne", start_url: "/", display: "standalone", icons: [expect.objectContaining({ src: "/icon.svg" })] });
  expect((await request.get("/icon.svg")).headers()["content-type"]).toContain("image/svg+xml");
  const sw = await request.get("/sw.js");
  expect(sw.headers()["cache-control"]).toContain("no-store");
  expect(await sw.text()).toContain("eps-saved-v1");
});

test("a lesson saved for offline opens without a connection, clearly marked offline", async ({ page, context }) => {
  await underServiceWorker(page, LESSON);
  const save = page.getByTestId("save-offline");
  await expect(save).toHaveAttribute("data-state", "not_saved");
  await save.getByRole("button", { name: "अफलाइनका लागि सुरक्षित गर्नुहोस्" }).click();
  await expect(save).toHaveAttribute("data-state", "saved");
  const title = await page.locator("h1[lang=ko]").innerText();

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.locator("h1[lang=ko]")).toHaveText(title);
    await expect(page.getByTestId("offline-banner")).toBeVisible();

    // A page that wasn't saved gets the offline page, which lists what was saved.
    await page.goto("/revision");
    await expect(page.getByRole("heading", { level: 1, name: "इन्टरनेट जडान छैन" })).toBeVisible();
    await expect(page.getByTestId("offline-banner")).toBeVisible();
    const saved = page.getByTestId("saved-lessons").getByRole("link");
    await expect(saved).toHaveCount(1);
    await expect(saved).toHaveAttribute("href", LESSON);
    await saved.click();
    await expect(page.locator("h1[lang=ko]")).toHaveText(title);
  } finally {
    await context.setOffline(false);
  }

  // Removing the saved copy empties the learner's cache.
  await page.reload();
  await page.getByTestId("save-offline").getByRole("button", { name: "अफलाइन प्रति हटाउनुहोस्" }).click();
  await expect(page.getByTestId("save-offline")).toHaveAttribute("data-state", "not_saved");
  expect((await cacheContents(page))["eps-saved-v1"] ?? []).toEqual([]);
});

test("without a saved copy, offline pages show the offline page with nothing saved", async ({ page, context }) => {
  await underServiceWorker(page, "/study");
  await context.setOffline(true);
  try {
    await page.goto("/progress");
    await expect(page.getByRole("heading", { level: 1, name: "इन्टरनेट जडान छैन" })).toBeVisible();
    await expect(page.getByText("अहिलेसम्म कुनै पाठ सुरक्षित गरिएको छैन", { exact: false })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("cache audit: only build files and the offline page are cached unless a lesson is saved", async ({ page, request }) => {
  await underServiceWorker(page, "/studio");
  for (const url of ["/studio/sources/new", "/studio/content", "/settings", LESSON, "/exam"]) {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
  }
  await request.get("/api/health");
  const contents = await cacheContents(page);
  expect(Object.keys(contents).sort()).toEqual(["eps-shell-v1", "eps-static-v1"]);
  expect(contents["eps-shell-v1"]).toEqual(["/offline"]);
  expect(contents["eps-static-v1"].length).toBeGreaterThan(0);
  expect(contents["eps-static-v1"].every((p) => p.startsWith("/_next/static/"))).toBe(true);
  const all = Object.values(contents).flat();
  expect(all.filter((p) => /^\/(studio|api|settings|exam)|\.pdf$/i.test(p))).toEqual([]);
});
