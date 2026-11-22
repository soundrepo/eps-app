import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { APP_ROUTES } from "./routes";

/** Automated WCAG 2.2 AA checks (incl. colour contrast) on every page, in both themes. */
for (const scheme of ["light", "dark"] as const) {
  for (const route of APP_ROUTES) {
    test(`${route} has no serious accessibility violations (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(route);
      await page.waitForLoadState("networkidle");

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      const serious = results.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
      expect(serious).toEqual([]);
    });
  }
}

test("page language is Nepali and Korean text is tagged lang=ko", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ne");
  const untagged = await page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      // Framework payload scripts are not rendered text.
      if (node.parentElement?.closest("script, style, noscript, template")) continue;
      if (!/[가-힣]/.test(node.data)) continue;
      if (!node.parentElement?.closest("[lang='ko']")) out.push(node.data.trim());
    }
    return out;
  });
  expect(untagged).toEqual([]);
});

test("skip link moves focus to the main content", async ({ page }) => {
  await page.goto("/about");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "मुख्य सामग्रीमा जानुहोस्" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#main")).toBeFocused();
});
