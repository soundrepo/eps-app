import { expect, test } from "@playwright/test";

test.describe("dashboard", () => {
  test("a new learner sees an honest first-run state, not invented numbers", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "स्वागत छ! सुरु गरौँ।" })).toBeVisible();
    await expect(page.locator("[data-demo-banner]")).toHaveCount(0);
    await expect(page.getByText("लगातार अध्ययन")).toHaveCount(0);
  });

  test("the demo preview is labelled and shows the populated design", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "देखाउने डाटा" }).getByRole("link", { name: "डेमो पूर्वावलोकन" }).click();
    await expect(page).toHaveURL("/?preview=demo");
    await expect(page.locator("[data-demo-banner='data']")).toBeVisible();
    await expect(page.getByText("लगातार अध्ययन", { exact: true })).toBeVisible();

    // Column chart: 7 focusable bars, tooltip on keyboard focus, table view with 7 rows.
    const bars = page.locator("svg g[role='img']");
    await expect(bars).toHaveCount(7);
    await bars.last().focus();
    await expect(page.getByRole("status").filter({ hasText: "मिनेट" })).toBeVisible();
    await page.getByText("तालिकामा हेर्नुहोस्").first().click();
    await expect(page.locator("details[open] tbody tr")).toHaveCount(7);

    await page.getByRole("link", { name: "पाठ जारी राख्नुहोस्", exact: true }).click();
    await expect(page).toHaveURL("/study/lessons/demo-first-day");
  });
});

test.describe("progress", () => {
  test("empty by default, with charts in the demo preview", async ({ page }) => {
    await page.goto("/progress");
    await expect(page.getByText("अझै कुनै प्रगति रेकर्ड छैन")).toBeVisible();

    await page.goto("/progress?preview=demo");
    await expect(page.locator("[data-demo-banner='data']")).toBeVisible();
    await expect(page.getByRole("meter")).toHaveCount(2 + 8);

    // Line chart: focus it and move with the arrow keys; the tooltip follows.
    const line = page.locator("svg[tabindex='0']");
    await line.focus();
    await expect(page.getByRole("status").filter({ hasText: "७७.५ / १००" })).toBeVisible();
    await page.keyboard.press("Home");
    await expect(page.getByRole("status").filter({ hasText: "५५ / १००" })).toBeVisible();
  });
});

test.describe("studio", () => {
  test("shows the pending textbook import and an empty review queue", async ({ page }) => {
    await page.goto("/studio");
    await expect(page.getByText(/३८८ पृष्ठ/)).toBeVisible();
    await expect(page.getByText("समीक्षा गर्नुपर्ने ड्राफ्ट छैनन्।")).toBeVisible();
    await expect(page.getByRole("link", { name: "PDF आयात गर्नुहोस्" })).toHaveAttribute("href", "/studio/sources/new");
    // The published demo content passes the integrity audit.
    await expect(page.getByTestId("integrity")).toContainText("कुनै समस्या भेटिएन");
  });

  test("demo preview filters the review queue by status", async ({ page }) => {
    await page.goto("/studio?preview=demo");
    const rows = page.locator("table tbody tr");
    await expect(rows).toHaveCount(8);
    await page.getByText(/^प्रकाशित \(/).click();
    await expect(rows).toHaveCount(2);
    await page.getByText(/^अस्वीकृत \(/).click();
    await expect(rows).toHaveCount(1);
  });
});

test("exam centre opens tests the bank can fill and explains the rest", async ({ page }) => {
  await page.goto("/exam");
  await expect(page.getByText("प्रकाशित पढाइ प्रश्न: २०/२०").first()).toBeVisible();
  await expect(page.getByText("प्रकाशित सुनाइ प्रश्न: २०/२०").first()).toBeVisible();
  const starts = page.getByRole("button", { name: "सुरु गर्नुहोस्" });
  await expect(starts).toHaveCount(6);
  // Full mock, reading, listening, lesson practice and mixed practice can start; "mistakes" waits
  // for a first attempt and says so.
  await expect(page.locator('button[aria-disabled="true"]', { hasText: "सुरु गर्नुहोस्" })).toHaveCount(1);
  await expect(page.getByText("गल्ती संग्रहमा अहिले कुनै प्रश्न छैन।", { exact: false })).toBeVisible();
});
