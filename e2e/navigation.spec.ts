import { expect, test } from "@playwright/test";

const primary = [
  { label: "अध्ययन", path: "/study", heading: "अध्ययन केन्द्र" },
  { label: "दोहोर्‍याइ", path: "/revision", heading: "दोहोर्‍याइ" },
  { label: "परीक्षा", path: "/exam", heading: "परीक्षा केन्द्र" },
  { label: "प्रगति", path: "/progress", heading: "प्रगति" },
  { label: "गृहपृष्ठ", path: "/", heading: "गृहपृष्ठ" },
];

const secondary = [
  { label: "सामग्री स्टुडियो", path: "/studio", heading: "सामग्री स्टुडियो" },
  { label: "सेटिङ", path: "/settings", heading: "सेटिङ" },
  { label: "बारेमा", path: "/about", heading: "यो एपबारे" },
];

test.describe("desktop sidebar", () => {
  test.skip(({ isMobile }) => isMobile, "desktop layout only");

  test("reaches every section and marks the current page", async ({ page }) => {
    await page.goto("/");
    const sidebar = page.locator("aside").getByRole("navigation", { name: "मुख्य मेनु" });
    for (const item of [...primary, ...secondary]) {
      await sidebar.getByRole("link", { name: item.label, exact: true }).click();
      await expect(page).toHaveURL(item.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.heading);
      await expect(sidebar.getByRole("link", { name: item.label, exact: true })).toHaveAttribute("aria-current", "page");
    }
  });

  test("bottom tab bar is hidden on desktop", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("aside")).toBeVisible();
    await expect(page.locator("nav.fixed")).toBeHidden();
  });
});

test.describe("mobile navigation", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile layout only");

  test("bottom tab bar reaches the five primary sections", async ({ page }) => {
    await page.goto("/");
    const tabs = page.locator("nav.fixed");
    await expect(tabs.getByRole("link")).toHaveCount(5);
    for (const item of primary) {
      await tabs.getByRole("link", { name: item.label, exact: true }).click();
      await expect(page).toHaveURL(item.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.heading);
    }
  });

  test("the More menu reaches Studio, Settings and About", async ({ page }) => {
    for (const item of secondary) {
      await page.goto("/");
      await page.getByRole("button", { name: "थप विकल्पहरू" }).click();
      await page.getByRole("menuitem", { name: item.label }).click();
      await expect(page).toHaveURL(item.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.heading);
    }
  });

  test("the More menu works with the keyboard and closes on Escape", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "थप विकल्पहरू" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("no horizontal scrolling on any page", async ({ page }) => {
    for (const path of [
      "/",
      "/?preview=demo",
      "/study",
      "/study/vocabulary",
      "/study/grammar",
      "/study/listening",
      "/study/lessons/demo-first-day",
      "/revision/flashcards",
      "/exam",
      "/progress?preview=demo",
      "/studio?preview=demo",
      "/settings",
      "/about",
    ]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});

test("unknown pages show a Nepali 404 with a way home", async ({ page }) => {
  const res = await page.goto("/yo-page-chaina");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("पृष्ठ भेटिएन");
  await page.getByRole("link", { name: "गृहपृष्ठमा फर्कनुहोस्" }).click();
  await expect(page).toHaveURL("/");
});

test("the development component gallery is not available in production", async ({ page }) => {
  const res = await page.goto("/dev/components");
  expect(res?.status()).toBe(404);
});
