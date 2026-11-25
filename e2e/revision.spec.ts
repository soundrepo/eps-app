import { expect, test } from "@playwright/test";

/**
 * Read-only revision checks (these run in parallel; nothing here starts a session, which would
 * create review cards). The full spaced-repetition flow lives in data.spec.ts.
 */

test("revision hub links to a real review session and shows honest figures", async ({ page }) => {
  await page.goto("/revision");
  // 22 published demo words, introduced at most 10 a day.
  await expect(page.getByText("आजका नयाँ शब्द: १०")).toBeVisible();
  await expect(page.getByTestId("srs-stats")).toContainText("पक्का भएका");
  await page.getByRole("link", { name: "दोहोर्‍याइ सुरु गर्नुहोस्" }).click();
  await expect(page).toHaveURL("/revision/flashcards");
});

test("review start screen shows what is waiting before anything is created", async ({ page }) => {
  await page.goto("/revision/flashcards");
  const start = page.getByTestId("review-start");
  await expect(start).toContainText("आजका नयाँ शब्द: १०");
  await expect(start.getByRole("button", { name: "दोहोर्‍याइ सुरु गर्नुहोस्" })).toBeEnabled();
});

test("revision has a tab for bookmarks and word lists", async ({ page }) => {
  await page.goto("/revision");
  await page.getByRole("link", { name: "बुकमार्क र सूची" }).click();
  await expect(page).toHaveURL("/revision/lists");
  await expect(page.getByText("अहिलेसम्म कुनै शब्दसूची छैन।")).toBeVisible();
});
