import { expect, test, type Page } from "@playwright/test";
import { APP_ROUTES } from "./routes";

/**
 * Responsive audit: no page may scroll sideways (a common mobile bug with long Korean or Nepali
 * words, wide tables or fixed widths). Runs at each project's own viewport (desktop 1280 px,
 * Pixel 7) and, in the desktop project, at tablet width (768 px).
 */
async function overflow(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || getComputedStyle(el).position === "fixed") return false;
        // Inside a deliberate horizontal scroller (e.g. a wide table): fine.
        for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return false;
        return r.right > width + 1;
      })
      .slice(0, 5)
      .map((el) => `<${el.tagName.toLowerCase()} class="${el.className.toString().slice(0, 60)}">`);
    return { scroll: document.documentElement.scrollWidth - width, wide };
  });
}

for (const route of APP_ROUTES) {
  test(`no sideways scrolling on ${route}`, async ({ page }, testInfo) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    expect(await overflow(page)).toEqual({ scroll: 0, wide: [] });
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

    if (testInfo.project.name === "desktop") {
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.waitForTimeout(100);
      expect(await overflow(page), "at 768 px").toEqual({ scroll: 0, wide: [] });
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    }
  });
}
