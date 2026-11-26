import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { makeMp3 } from "../tests/helpers/make-audio";
import { standardFixture } from "../tests/helpers/make-pdf";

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

/* ───────────── PDF source library (Phase 4). The fixture PDF holds original test text only. ───────────── */

let sourceUrl = "";

/** axe (serious/critical) + the disabled-control rule, for pages that only exist once data does. */
async function auditPage(page: Page) {
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const serious = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  expect(serious).toEqual([]);
  const unexplained = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button:disabled, [aria-disabled="true"], input:disabled')]
      .filter((el) => el.checkVisibility())
      .filter((el) => {
        const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
        return !ids.some((id) => {
          const t = document.getElementById(id);
          return t && t.checkVisibility() && (t.textContent ?? "").trim().length > 5;
        });
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  );
  expect(unexplained).toEqual([]);
}

test("PDF import: upload, background extraction, quality flags and search", async ({ page }) => {
  await page.goto("/studio");
  await page.getByRole("link", { name: "PDF आयात गर्नुहोस्" }).click();
  await expect(page).toHaveURL(/\/studio\/sources\/new$/);
  await page.waitForLoadState("networkidle");

  await page.getByLabel("PDF फाइल").setInputFiles({ name: "parikshan.pdf", mimeType: "application/pdf", buffer: standardFixture() });
  await expect(page.getByLabel("शीर्षक")).toHaveValue("parikshan");
  await page.getByLabel("शीर्षक").fill("परीक्षण पुस्तक");
  await page.getByLabel("संस्करण").fill("परीक्षण संस्करण");
  await page.getByLabel("प्रयोग अनुमति").selectOption("permitted");
  await page.getByRole("button", { name: "आयात सुरु गर्नुहोस्" }).click();

  await expect(page).toHaveURL(/\/studio\/sources\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  sourceUrl = new URL(page.url()).pathname;
  await expect(page.getByTestId("extraction-progress")).toHaveAttribute("data-status", "completed", { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("परीक्षण पुस्तक");

  // Every failure mode is flagged with its reason; nothing is silently "ok".
  const flagged = page.getByTestId("flagged-pages");
  await expect(flagged.getByRole("link")).toHaveCount(5);
  await expect(flagged).toContainText("चित्र मात्र — स्क्यान गरिएको हुन सक्छ");
  await expect(flagged).toContainText("गलत एन्कोडिङ");
  await expect(flagged).toContainText("MEMO वा खाली नोट पृष्ठ");

  // Search inside the PDF (GET form, works before hydration).
  await page.getByRole("searchbox", { name: "खोज्ने शब्द" }).fill("공장");
  await page.getByRole("button", { name: "खोज्नुहोस्" }).click();
  await expect(page).toHaveURL(/q=/);
  await expect(page.getByTestId("search-results").getByRole("link")).toHaveText(["पृ. १"]);

  await auditPage(page);

  await page.goto("/studio");
  await expect(page.getByRole("heading", { name: "परीक्षण पुस्तक" })).toBeVisible();
  await expect(page.getByRole("link", { name: "पृष्ठहरू हेर्नुहोस्" })).toHaveAttribute("href", sourceUrl);
});

test("PDF page viewer: renders the page by byte ranges with its exact extracted text", async ({ page }) => {
  expect(sourceUrl).not.toBe("");
  await page.goto(`${sourceUrl}/pages/1`);
  await expect(page.getByTestId("pdf-viewer")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  await expect(page.getByTestId("page-text")).toContainText("저는 학생입니다");
  await expect(page.getByTestId("page-text")).toHaveAttribute("lang", "ko");
  await expect(page.getByTestId("page-tracks")).toContainText("२८");
  await expect(page.getByTestId("page-quality")).toHaveAttribute("data-quality", "low_text");

  // Pager: next is a real link; page 1 has no "previous".
  await expect(page.getByRole("link", { name: "अघिल्लो पृष्ठ" })).toHaveCount(0);
  await page.getByRole("link", { name: "अर्को पृष्ठ" }).click();
  await expect(page).toHaveURL(/\/pages\/2$/);
  // Next keeps the page just left mounted but hidden, so look at visible elements only.
  await expect(page.getByTestId("page-quality").filter({ visible: true })).toHaveAttribute("data-quality", "no_text");
  await expect(page.getByTestId("page-text").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByText("यो पृष्ठमा पाठ भेटिएन।")).toBeVisible();

  await auditPage(page);
});

test("PDF page review: needs-OCR and manual text are saved and kept apart from extracted text", async ({ page }) => {
  await page.goto(`${sourceUrl}/pages/2`);
  await page.waitForLoadState("networkidle");
  const review = page.getByTestId("page-review");
  await review.getByRole("button", { name: "OCR चाहिन्छ" }).click();
  await expect(page.getByText("समीक्षा सुरक्षित भयो।")).toBeVisible();
  await expect(page.getByTestId("page-review")).toHaveAttribute("data-status", "needs_ocr");

  await page.getByTestId("page-review").getByRole("button", { name: "हातैले पाठ लेख्नुहोस्" }).click();
  await page.getByRole("button", { name: "सुरक्षित गर्नुहोस्" }).click();
  await expect(page.getByText("हातैले लेखिएको पाठ खाली हुन सक्दैन।")).toBeVisible();
  await page.getByLabel("हातैले लेखिएको पाठ").fill("직접 입력한 시험 글");
  await page.getByRole("button", { name: "सुरक्षित गर्नुहोस्" }).click();
  await expect(page.getByTestId("page-review")).toHaveAttribute("data-status", "manual_text");
  await expect(page.getByTestId("page-text")).toHaveText("직접 입력한 시험 글");

  await page.reload();
  await expect(page.getByTestId("page-review")).toHaveAttribute("data-status", "manual_text");
  await page.goto(sourceUrl);
  await expect(page.getByTestId("flagged-pages")).toContainText("हातैले लेखिएको पाठ");
});

test("PDF import: duplicates and non-PDF files are refused with clear messages", async ({ page }) => {
  await page.goto("/studio/sources/new");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("PDF फाइल").setInputFiles({ name: "again.pdf", mimeType: "application/pdf", buffer: standardFixture() });
  await page.getByRole("button", { name: "आयात सुरु गर्नुहोस्" }).click();
  await expect(page.getByText("यो PDF पहिले नै आयात भइसकेको छ (उही फाइल)।")).toBeVisible();
  await expect(page.getByRole("link", { name: "आयात भएको PDF खोल्नुहोस्" })).toHaveAttribute("href", sourceUrl);

  await page.getByLabel("PDF फाइल").setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("just some notes") });
  await page.getByRole("button", { name: "आयात सुरु गर्नुहोस्" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "यो फाइल PDF होइन।" })).toBeVisible();
});

test("structure page explains when a PDF is not a known book", async ({ page }) => {
  await page.goto(`${sourceUrl}/structure`);
  await expect(page.getByText("यो PDF का लागि तयारी गरिएको ढाँचा छैन।", { exact: false })).toBeVisible();
  await auditPage(page);
});

test("source endpoints refuse cross-site requests and serve files by id only", async ({ request }) => {
  const evil = { origin: "https://evil.example", "sec-fetch-site": "cross-site" };
  const upload = await request.put("/api/sources/upload", { headers: { ...evil, "content-type": "application/pdf" }, data: standardFixture() });
  expect(upload.status()).toBe(403);
  expect((await request.post("/api/sources", { headers: evil, data: { token: "x", metadata: {} } })).status()).toBe(403);
  const id = sourceUrl.split("/").pop()!;
  expect((await request.post(`/api/sources/${id}/extract`, { headers: evil })).status()).toBe(403);

  const range = await request.get(`/api/sources/${id}/file`, { headers: { range: "bytes=0-4" } });
  expect(range.status()).toBe(206);
  expect((await range.body()).toString("latin1")).toBe("%PDF-");
  expect((await request.get(`/api/sources/${id}/file`, { headers: { range: "bytes=999999999-" } })).status()).toBe(416);
  expect((await request.get("/api/sources/..%2F..%2Fdb%2Fapp.sqlite/file")).status()).toBe(404);
  expect((await request.get("/api/sources/missing/status")).status()).toBe(404);
});

/* ───────────── Phase 5: content packages, editor workflow, audio. Synthetic data only. ───────────── */

const contentPackage = JSON.stringify({
  format: "eps-content-package",
  schemaVersion: 1,
  generator: "e2e",
  items: [
    { type: "vocabulary", externalKey: "e2e-v-train", hangul: "기차", meaningNe: "", partOfSpeech: "noun", status: "published" },
    { type: "vocabulary", externalKey: "e2e-v-bad", meaningNe: "x" },
  ],
});

test("content package: dry-run report, then import as drafts", async ({ page }) => {
  await page.goto("/studio/content");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("सामग्री प्याकेज (.json)").setInputFiles({ name: "package.json", mimeType: "application/json", buffer: Buffer.from(contentPackage) });
  await page.getByRole("button", { name: "फाइल जाँच गर्नुहोस्" }).click();
  await expect(page.getByTestId("package-report")).toContainText("नयाँ १");
  await expect(page.getByTestId("package-report")).toContainText("अमान्य १");
  await page.getByRole("button", { name: "१ वस्तु ड्राफ्टका रूपमा आयात गर्नुहोस्" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "आयात गर्नुहोस्" }).click();
  await expect(page.getByText("आयात भयो: नयाँ १, अद्यावधिक ० — सबै ड्राफ्टमा।")).toBeVisible();

  await page.goto("/studio/content?type=vocabulary&status=draft");
  const row = page.getByTestId("content-rows").getByRole("link").filter({ hasText: "기차" });
  await expect(row).toContainText("नेपाली बाँकी");
  await expect(row).toContainText("ड्राफ्ट"); // the file said "published": ignored
  await auditPage(page);
});

test("content editor: validation blocks review until Nepali is written, then draft → review → published", async ({ page }) => {
  await page.goto("/studio/content?type=vocabulary&q=기차");
  await page.getByTestId("content-rows").getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("기차");
  await page.waitForLoadState("networkidle");

  await expect(page.getByTestId("validation-issues")).toContainText("नेपाली पाठ खाली छ।");
  const submit = page.getByRole("button", { name: "समीक्षामा पठाउनुहोस्" });
  await expect(submit).toBeDisabled();
  await auditPage(page);

  await page.getByLabel("नेपाली अर्थ", { exact: true }).fill("रेल");
  await page.getByRole("button", { name: "सुरक्षित गर्नुहोस्" }).click();
  await expect(page.getByTestId("validation-ok")).toBeVisible();
  await expect(page.getByTestId("history")).toContainText("सम्पादन");

  await page.getByRole("button", { name: "समीक्षामा पठाउनुहोस्" }).click();
  await expect(page.getByTestId("content-status")).toHaveAttribute("data-status", "in_review");

  // Approving needs the human checklist.
  await page.getByRole("button", { name: "स्वीकृत गरी प्रकाशित गर्नुहोस्" }).click();
  await expect(page.getByTestId("workflow-message")).toHaveText("प्रकाशन अघि सबै बुँदा पुष्टि गर्नुहोस्।");
  await page.getByLabel("नेपाली स्वाभाविक र शुद्ध छ").check();
  await page.getByLabel("पाठ्यपुस्तक वा भरपर्दो स्रोतमा नभएको कुरा थपिएको छैन").check();
  await page.getByRole("button", { name: "स्वीकृत गरी प्रकाशित गर्नुहोस्" }).click();
  await expect(page.getByTestId("content-status")).toHaveAttribute("data-status", "published");
  await expect(page.getByRole("button", { name: "संशोधन सुरु गर्नुहोस्" })).toBeVisible();
  await expect(page.getByLabel("नेपाली अर्थ", { exact: true })).toHaveAttribute("readonly", "");
});

test("audio: upload, duration, propose and confirm the track mapping, explicit player", async ({ page }) => {
  await page.goto("/studio/media");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("आयात गर्ने अडियो फाइल").setInputFiles([
    { name: "Track 28.mp3", mimeType: "audio/mpeg", buffer: makeMp3(40, { seed: 1 }) },
    { name: "notes.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("not audio") },
  ]);
  await page.getByRole("button", { name: "२ फाइल आयात गर्नुहोस्" }).click();
  await expect(page.getByTestId("audio-upload-summary")).toHaveText("नयाँ १, पहिल्यै भएका ०, अस्वीकृत १।");
  await expect(page.getByText("अडियो नभएका वा पढ्न नसकिएका फाइल: notes.mp3")).toBeVisible();

  const table = page.getByTestId("media-table");
  await expect(table).toContainText("Track 28.mp3");
  await expect(table).toContainText("०:०१");
  const player = table.locator("audio");
  await expect(player).toHaveAttribute("controls", "");
  await expect(player).toHaveAttribute("preload", "none");
  expect(await player.evaluate((a: HTMLAudioElement) => a.paused && !a.autoplay)).toBe(true);

  await page.getByRole("button", { name: "पृष्ठसँग मिलाउने प्रस्ताव बनाउनुहोस्" }).click();
  await expect(page.getByTestId("audio-mapping-message")).toHaveText("१ फाइल पृष्ठसँग मिल्यो (प्रस्तावित)।");
  await page.getByRole("button", { name: "१ प्रस्ताव पुष्टि गर्नुहोस्" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "पुष्टि गर्नुहोस्" }).click();
  await expect(page.getByTestId("media-summary")).toHaveText("पुष्टि १ · प्रस्तावित ० · नमिलेका ०");
  await auditPage(page);
});

test("phase 5 endpoints refuse cross-site requests and serve media by id only", async ({ request }) => {
  const evil = { origin: "https://evil.example", "sec-fetch-site": "cross-site" };
  expect((await request.put("/api/media/upload?name=a.mp3", { headers: { ...evil, "content-type": "audio/mpeg" }, data: makeMp3(5) })).status()).toBe(403);
  expect((await request.post("/api/content/import/apply", { headers: evil, data: { token: "x" } })).status()).toBe(403);
  expect(
    (await request.post("/api/content/import/check", { headers: evil, multipart: { file: { name: "p.json", mimeType: "application/json", buffer: Buffer.from(contentPackage) } } })).status(),
  ).toBe(403);
  expect((await request.get("/api/media/..%2F..%2Fdb%2Fapp.sqlite")).status()).toBe(404);
  expect((await request.get("/api/authoring/lessons/missing")).status()).toBe(404);
});

/* ───────────── Phase 7: UBT exam simulator on the original demo bank (synthetic audio). ───────────── */

test("full mock: answers by keyboard, survives reload, keeps answers secret, then reading → listening → results", async ({ page }) => {
  // Collect every response the browser receives while the exam runs (the "network audit").
  const bodies: string[] = [];
  page.on("response", async (res) => {
    const type = res.headers()["content-type"] ?? "";
    if (/text\/(html|x-component)|json/.test(type)) bodies.push(await res.text().catch(() => ""));
  });

  await page.goto("/exam");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "सुरु गर्नुहोस्" }).first().click();
  await expect(page).toHaveURL(/\/exam\/attempt\/[0-9a-f-]{36}$/);
  const runner = page.getByTestId("exam-runner");
  await expect(runner).toHaveAttribute("data-section", "reading");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("countdown")).toContainText(/२[४५]:[०-९][०-९]/);

  await page.keyboard.press("2");
  await expect(page.getByRole("radio").nth(1)).toBeChecked();
  await expect(page.getByTestId("answered-count")).toHaveText("उत्तर दिइएका: २० मध्ये १");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("4");
  await expect(page.getByRole("radio").nth(3)).toBeChecked();
  await page.getByRole("button", { name: /पछि हेर्न चिन्ह/ }).click();
  await expect(page.getByTestId("palette").getByRole("button").nth(1)).toHaveAccessibleName(/चिन्ह लगाइएको/);
  await auditPage(page);

  // Reload: answers and the server deadline survive.
  await page.waitForTimeout(600); // let the last save land
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("answered-count")).toHaveText("उत्तर दिइएका: २० मध्ये २");
  await expect(page.getByRole("radio").nth(1)).toBeChecked();

  // Nothing secret reached the browser while the exam was running.
  for (const secret of ["correctOption", "explanationNe", "transcriptKo", "skillNoteNe"]) {
    expect(bodies.some((b) => b.includes(secret)), secret).toBe(false);
  }

  // Phone width: no sideways scrolling on the exam screen.
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 860 });

  // Finish reading → listening starts at once.
  await page.getByRole("complementary").getByRole("button", { name: "यो खण्ड सक्नुहोस्" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "खण्ड सक्नुहोस्" }).click();
  await expect(runner).toHaveAttribute("data-section", "listening");

  // Listening: two plays allowed, counted on the server; nothing plays before the button is pressed.
  const player = page.getByTestId("listening-player");
  await expect(player).toHaveAttribute("data-state", "idle");
  const play = player.getByRole("button", { name: "सुन्नुहोस्" });
  await play.click();
  await expect(player).toContainText("२ मध्ये १ पटक सुन्न बाँकी");
  await expect(player.getByRole("button", { name: "सुन्नुहोस्" })).toBeEnabled({ timeout: 10_000 });
  await player.getByRole("button", { name: "सुन्नुहोस्" }).click();
  await expect(player.getByRole("button", { name: "सुन्ने पटक सकियो" })).toBeDisabled({ timeout: 10_000 });
  await auditPage(page);

  // Submit → results with every question reviewable.
  await page.getByRole("complementary").getByRole("button", { name: "उत्तर बुझाउनुहोस्" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "बुझाउनुहोस्" }).click();
  await expect(page).toHaveURL(/\/exam\/results\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("result-score")).toContainText("/ १००");
  await expect(page.getByTestId("review-list").getByRole("listitem").filter({ has: page.getByText("व्याख्या:") })).toHaveCount(40);
  await page.getByRole("link", { name: "गलत र बाँकी मात्र" }).click();
  await expect(page).toHaveURL(/filter=wrong/);
  await auditPage(page);

  await page.goto("/exam");
  await expect(page.getByTestId("exam-history").getByRole("link")).toHaveCount(1);
  await expect(page.getByTestId("continue-attempt")).toHaveCount(0);
});

test("practice: immediate Nepali feedback after each answer, and the answer then stays fixed", async ({ page }) => {
  await page.goto("/exam");
  await page.waitForLoadState("networkidle");
  const random = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "मिश्रित अभ्यास" }) });
  await random.getByRole("button", { name: "सुरु गर्नुहोस्" }).click();
  await expect(page.getByTestId("exam-runner")).toHaveAttribute("data-mode", "practice");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("1");
  const feedback = page.getByTestId("practice-feedback");
  await expect(feedback).toBeVisible();
  await expect(feedback).toContainText(/सही उत्तर!|गलत। सही उत्तर/);
  await expect(page.getByRole("radio").first()).toBeDisabled();
  await auditPage(page);
});

/* ───────────── Phase 8: spaced-repetition review, bookmarks, word lists (demo content). ───────────── */

test("review: a real session reveals and rates by keyboard, saves every rating, and updates the hub", async ({ page }) => {
  await page.goto("/revision/flashcards");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("review-start").getByRole("button", { name: "दोहोर्‍याइ सुरु गर्नुहोस्" }).click();
  const card = page.getByTestId("review-card");
  await expect(card).toBeVisible();
  await expect(page.getByRole("button", { name: "उत्तर हेर्नुहोस्" })).toBeFocused();
  await auditPage(page);

  await page.keyboard.press("Space");
  await expect(page.getByTestId("review-answer")).toBeVisible();
  // Every rating button says when the card will come back.
  await expect(page.getByRole("button", { name: /फेरि/ }).first()).toContainText(/मिनेटपछि|घण्टापछि|दिनपछि/);
  await page.keyboard.press("3");
  await expect(page.getByText(/कार्ड २ \//)).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("1"); // "again" → comes back later in this session

  await page.goto("/revision");
  const reviewedToday = page.getByTestId("srs-stats").locator("div").filter({ hasText: "आज दोहोर्‍याइएका" });
  await expect(reviewedToday.locator("dd")).toHaveText("२");
});

test("review offline: a rating made without a connection waits in the outbox and is saved once when back", async ({ page, context }) => {
  const reviewedToday = () => page.getByTestId("srs-stats").locator("div").filter({ hasText: "आज दोहोर्‍याइएका" }).locator("dd");
  await page.goto("/revision");
  const before = await reviewedToday().innerText();

  await page.goto("/revision/flashcards");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("review-start").getByRole("button", { name: "दोहोर्‍याइ सुरु गर्नुहोस्" }).click();
  await expect(page.getByTestId("review-card")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("review-answer")).toBeVisible();

  await context.setOffline(true);
  try {
    await page.keyboard.press("3");
    await expect(page.getByTestId("queue-status")).toContainText("१ वटा नतिजा पठाउन बाँकी");
    await expect(page.getByText("मूल्याङ्कन सुरक्षित भएन")).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
  await expect(page.getByTestId("queue-status")).toContainText("बाँकी नतिजाहरू सुरक्षित भए");

  // Saved exactly once, even though the browser may have tried more than once.
  await page.goto("/revision");
  const toNumber = (s: string) => Number(s.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))));
  await expect.poll(async () => toNumber(await reviewedToday().innerText())).toBe(toNumber(before) + 1);
  expect(await page.evaluate(() => localStorage.getItem("eps-write-queue-v1"))).toBeNull();
});

test("bookmarks and word lists: bookmark a word, build a list by search, send it to review", async ({ page }) => {
  await page.goto("/study/vocabulary");
  await page.waitForLoadState("networkidle");
  const toggle = page.getByTestId("bookmark-toggle").first();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");

  await page.goto("/revision/lists");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("bookmarked-words").getByRole("listitem")).toHaveCount(1);

  await page.getByLabel("नयाँ सूचीको नाम").fill("कारखानाका शब्द");
  await page.getByRole("button", { name: "सूची बनाउनुहोस्" }).click();
  const list = page.getByTestId("word-lists").getByRole("listitem").filter({ hasText: "कारखानाका शब्द" });
  await expect(list).toBeVisible();
  await list.getByLabel("सूचीमा शब्द थप्न खोज्नुहोस्").fill("안전모");
  await list.getByRole("button", { name: "खोज्नुहोस्" }).click();
  await list.getByRole("button", { name: "안전모 यो सूचीमा थप्नुहोस्" }).click();
  await expect(list).toContainText("१ शब्द");
  await list.getByRole("button", { name: "सबै शब्द दोहोर्‍याइमा थप्नुहोस्" }).click();
  await expect(list).toContainText("दोहोर्‍याइमा थपियो");
  await auditPage(page);

  // Unbookmarking from the list page removes it there too.
  await page.getByTestId("bookmarked-words").getByTestId("bookmark-toggle").click();
  await page.reload();
  await expect(page.getByText("अहिलेसम्म कुनै शब्द बुकमार्क गरिएको छैन", { exact: false })).toBeVisible();
});

/* ───────────── Phase 9: games record results; IME-safe typing. ───────────── */

test("matching game: pairing every word records the result and feeds review", async ({ page }) => {
  await page.goto("/revision/games/matching");
  await page.waitForLoadState("networkidle");
  const game = page.getByTestId("game-matching");
  const korean = game.getByRole("list", { name: "कोरियाली शब्दहरू" }).getByRole("button");
  const meanings = game.getByRole("list", { name: "नेपाली अर्थहरू" }).getByRole("button");
  const total = await korean.count();
  const done = page.getByTestId("game-done");
  // Try meanings until each word is matched; the board is replaced by the results screen after
  // the last pair, so stop as soon as that appears.
  outer: for (let i = 0; i < total; i++) {
    const word = korean.nth(i);
    if (await word.isDisabled()) continue;
    for (let j = 0; j < total; j++) {
      const meaning = meanings.nth(j);
      if (await meaning.isDisabled()) continue;
      await word.click();
      await meaning.click();
      if (await done.isVisible()) break outer;
      if (await word.isDisabled()) break;
    }
  }
  await expect(page.getByTestId("game-done")).toBeVisible();
  await expect(page.getByTestId("game-done")).toContainText(/नतिजा सुरक्षित भयो/);
  await auditPage(page);
});

test("daily challenge: play once, then it shows as done for the day", async ({ page }) => {
  await page.goto("/revision/games/daily");
  await page.waitForLoadState("networkidle");
  const game = page.getByTestId("game-daily");
  for (let i = 0; i < 10; i++) {
    if (!(await game.isVisible())) break;
    await game.getByRole("group", { name: "विकल्पहरू" }).getByRole("button").first().click();
    await page.getByRole("button", { name: /^(अर्को|सक्नुहोस्)$/ }).click();
  }
  await expect(page.getByTestId("game-done")).toBeVisible();
  await page.goto("/revision/games");
  await expect(page.getByText("आजको चुनौती पूरा भयो")).toBeVisible();
});

test("typing game: Enter while the Korean IME is composing does not submit a half-typed answer", async ({ page }) => {
  await page.goto("/revision/games/typing");
  await page.waitForLoadState("networkidle");
  const input = page.getByLabel("कोरियाली उत्तर");
  await input.click();
  // Simulate an IME mid-composition: compositionstart, a partial syllable, then Enter.
  await input.evaluate((el: HTMLInputElement) => el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true })));
  await input.pressSequentially("학ㄱ");
  await input.press("Enter");
  await expect(page.getByText(/^(सही!|सही उत्तर:|झन्डै!)/)).toHaveCount(0);
  await input.evaluate((el: HTMLInputElement) => el.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "" })));
  await page.getByRole("button", { name: "जाँच्नुहोस्" }).click();
  await expect(page.getByText(/सही!|सही उत्तर:|झन्डै!/)).toBeVisible();
  // The on-screen keyboard is available for learners without a Korean keyboard.
  await page.getByRole("button", { name: "अर्को" }).click();
  await page.getByRole("button", { name: "हङ्गुल किबोर्ड" }).click();
  await page.getByTestId("jamo-keyboard").getByRole("button", { name: "ㅇ", exact: true }).click();
  await page.getByTestId("jamo-keyboard").getByRole("button", { name: "ㅏ", exact: true }).click();
  await expect(input).toHaveValue("아");
});

/* ───────────── Phase 10: the live dashboard reflects real activity. ───────────── */

test("live dashboard shows badges and a level earned from the activity above", async ({ page }) => {
  await page.goto("/");
  const badges = page.getByTestId("badges");
  await expect(badges).toContainText("पहिलो दोहोर्‍याइ");
  await expect(badges).toContainText("पहिलो पूर्ण नमुना परीक्षा");
  await expect(page.getByTestId("xp-progress")).toContainText("XP");
  await expect(page.getByRole("heading", { name: /^स्तर [०-९]+$/ })).toBeVisible();
  await auditPage(page);
});

test.afterAll(async ({ browser }) => {
  // Leave a clean profile for anyone running the app against data-e2e afterwards.
  const page = await browser.newPage();
  await saveProfile(page, { name: "", examDate: "" });
  await page.close();
});
