import { expect, test, type Page } from "@playwright/test";

/**
 * Tests that change stored data. They run in the "data" project, after the read-only suites, one
 * at a time, and leave the database as they found it (demo content present, profile cleared).
 */
test.describe.configure({ mode: "serial" });

/** A Kathmandu calendar day `days` from now as YYYY-MM-DD. */
function kathmanduDay(days: number): string {
  const ms = Date.now() + days * 86_400_000;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date(ms));
}

/**
 * Open Settings and wait until the streamed forms are hydrated. Typing into a field before React
 * hydrates it would be reset to its default value, so tests must not race hydration.
 */
async function openSettings(page: Page) {
  await page.goto("/settings");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "प्रोफाइल सुरक्षित गर्नुहोस्" })).toBeEnabled();
}

async function saveProfile(page: Page, values: { name?: string; goal?: string; examDate?: string }) {
  await openSettings(page);
  if (values.name !== undefined) await page.getByLabel("नाम", { exact: true }).fill(values.name);
  if (values.goal !== undefined) await page.getByLabel("दैनिक अध्ययन लक्ष्य (मिनेट)").fill(values.goal);
  if (values.examDate !== undefined) await page.getByLabel("परीक्षा मिति").fill(values.examDate);
  await page.getByRole("button", { name: "प्रोफाइल सुरक्षित गर्नुहोस्" }).click();
}

test("profile: saves, persists, and personalises the dashboard", async ({ page }) => {
  await saveProfile(page, { name: "बिना", goal: "30", examDate: kathmanduDay(40) });
  await expect(page.getByRole("status").filter({ hasText: "प्रोफाइल सुरक्षित भयो।" })).toBeVisible();
  await expect(page.getByTestId("exam-date-bs")).toContainText(/वि\.सं\.: २०८[०-९]/);

  await page.reload();
  await expect(page.getByLabel("नाम", { exact: true })).toHaveValue("बिना");
  await expect(page.getByLabel("दैनिक अध्ययन लक्ष्य (मिनेट)")).toHaveValue("30");

  await page.goto("/");
  await expect(page.getByText("नमस्ते, बिना!")).toBeVisible();
  await expect(page.getByText("४० दिन बाँकी")).toBeVisible();
});

test("profile: rejects invalid values with Nepali messages and keeps saved data", async ({ page }) => {
  await saveProfile(page, { goal: "1000" });
  const goal = page.getByLabel("दैनिक अध्ययन लक्ष्य (मिनेट)");
  await expect(page.getByText("दैनिक लक्ष्य ५ देखि ६०० मिनेटबीच हुनुपर्छ।")).toBeVisible();
  await expect(goal).toHaveAttribute("aria-invalid", "true");

  await saveProfile(page, { goal: "30", examDate: kathmanduDay(-3) });
  await expect(page.getByText("परीक्षा मिति आजभन्दा अघिको हुन सक्दैन।")).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("नाम", { exact: true })).toHaveValue("बिना");
});

test("study preferences change the defaults on study screens", async ({ page }) => {
  await openSettings(page);
  await page.getByLabel("रोमन उच्चारण देखाउने (सिफारिस: बन्द)").check();
  await page.getByRole("button", { name: "अध्ययन सेटिङ सुरक्षित गर्नुहोस्" }).click();
  await expect(page.getByRole("status").filter({ hasText: "अध्ययन सेटिङ सुरक्षित भयो।" })).toBeVisible();

  await page.goto("/study/vocabulary");
  await expect(page.getByText("anjeonmo")).toBeVisible();

  await openSettings(page);
  await page.getByLabel("रोमन उच्चारण देखाउने (सिफारिस: बन्द)").uncheck();
  await page.getByRole("button", { name: "अध्ययन सेटिङ सुरक्षित गर्नुहोस्" }).click();
  await expect(page.getByRole("status").filter({ hasText: "अध्ययन सेटिङ सुरक्षित भयो।" })).toBeVisible();
  await page.goto("/study/vocabulary");
  await expect(page.getByText("anjeonmo")).toHaveCount(0);
});

test("demo content can be removed (honest empty states) and restored", async ({ page }) => {
  await openSettings(page);
  await expect(page.getByTestId("demo-counts")).toContainText("२२ शब्द");
  await page.getByRole("button", { name: "डेमो सामग्री हटाउनुहोस्" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "हटाउनुहोस्" }).click();
  await expect(page.getByRole("status").filter({ hasText: "डेमो सामग्री हटाइयो।" })).toBeVisible();
  await expect(page.getByTestId("demo-counts")).toHaveText(/डेमो सामग्री हटाइएको छ।/);

  await page.goto("/study/vocabulary");
  await expect(page.getByRole("heading", { name: "प्रकाशित शब्द अझै छैनन्" })).toBeVisible();
  await page.goto("/study");
  await expect(page.getByRole("heading", { name: "प्रकाशित पाठ अझै छैनन्" })).toBeVisible();
  await page.goto("/exam");
  await expect(page.getByText("प्रकाशित पढाइ प्रश्न: ०/२०").first()).toBeVisible();

  await openSettings(page);
  await page.getByRole("button", { name: "डेमो सामग्री फेरि थप्नुहोस्" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "थप्नुहोस्" }).click();
  await expect(page.getByRole("status").filter({ hasText: "डेमो सामग्री फेरि थपियो।" })).toBeVisible();
  await page.goto("/study/vocabulary");
  await expect(page.getByText(/२२ मध्ये २२ शब्द/)).toBeVisible();
});

test("JSON backup downloads and restores through the UI", async ({ page, request }) => {
  // Download a backup while the name is "बिना".
  const res = await request.get("/api/backup/export");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-disposition"]).toMatch(/attachment; filename="eps-backup-\d{4}-\d{2}-\d{2}\.json"/);
  const backup = await res.body();
  expect(JSON.parse(backup.toString("utf8"))).toMatchObject({ format: "eps-topik-nepali-backup", version: 1 });

  // Change the data, then restore the backup.
  await saveProfile(page, { name: "अरू नाम" });
  await expect(page.getByRole("status").filter({ hasText: "प्रोफाइल सुरक्षित भयो।" })).toBeVisible();

  await page.getByLabel("ब्याकअप फाइल (.json)").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: backup });
  await page.getByRole("button", { name: "फाइल जाँच गर्नुहोस्" }).click();
  await expect(page.getByText("यो ब्याकअप मान्य छ")).toBeVisible();
  await page.getByRole("button", { name: "पुनर्स्थापना गर्नुहोस्" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "पुनर्स्थापना गर्नुहोस्" }).click();
  await expect(page.getByText(/पुनर्स्थापना सफल भयो/)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("नाम", { exact: true })).toHaveValue("बिना");
  await expect(page.getByTestId("last-backup")).toContainText("पछिल्लो ब्याकअप");
});

test("a file that is not a backup is rejected and nothing changes", async ({ page }) => {
  await openSettings(page);
  await page.getByLabel("ब्याकअप फाइल (.json)").setInputFiles({
    name: "notes.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ hello: "world" })),
  });
  await page.getByRole("button", { name: "फाइल जाँच गर्नुहोस्" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "मान्य ब्याकअप होइन" })).toBeVisible();
  await expect(page.getByRole("button", { name: "पुनर्स्थापना गर्नुहोस्" })).toHaveCount(0);
});

test("full ZIP backup is created and downloadable", async ({ page, request }) => {
  await openSettings(page);
  await page.getByRole("button", { name: "पूर्ण ब्याकअप (ZIP) बनाउनुहोस्" }).click();
  const link = page.getByRole("link", { name: "ZIP डाउनलोड गर्नुहोस्" });
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/api\/backup\/files\/eps-backup-\d{8}-\d{6}\.zip$/);
  const zip = await request.get(href!);
  expect(zip.status()).toBe(200);
  expect(zip.headers()["content-type"]).toBe("application/zip");

  // Only generated backup names are servable.
  expect((await request.get("/api/backup/files/app.sqlite")).status()).toBe(404);
  expect((await request.get("/api/backup/files/..%2Fdb%2Fapp.sqlite")).status()).toBe(404);
});

test("mutating backup endpoints refuse cross-site requests", async ({ request }) => {
  const evil = { origin: "https://evil.example", "sec-fetch-site": "cross-site" };
  expect((await request.post("/api/backup/full", { headers: evil })).status()).toBe(403);
  expect((await request.post("/api/backup/restore/apply", { headers: evil, data: { token: "x" } })).status()).toBe(403);
  expect(
    (
      await request.post("/api/backup/restore/check", {
        headers: evil,
        multipart: { file: { name: "b.json", mimeType: "application/json", buffer: Buffer.from("{}") } },
      })
    ).status(),
  ).toBe(403);
});

test.afterAll(async ({ browser }) => {
  // Leave a clean profile for anyone running the app against data-e2e afterwards.
  const page = await browser.newPage();
  await saveProfile(page, { name: "", examDate: "" });
  await page.close();
});
