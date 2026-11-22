import { expect, test } from "@playwright/test";
import { APP_ROUTES } from "./routes";

/**
 * "Every visible control must work or be clearly disabled with an explanation."
 * For each page:
 *  1. every disabled control (disabled or aria-disabled) is described by visible, non-empty text;
 *  2. every visible button and link has an accessible name;
 *  3. every internal link resolves (no 404s / 500s);
 *  4. activating an unavailable action does nothing (no navigation, no dialog).
 */
for (const route of APP_ROUTES) {
  test.describe(`controls on ${route}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
    });

    test("disabled controls explain why with visible text", async ({ page }) => {
      const problems = await page.evaluate(() => {
        const out: string[] = [];
        const controls = document.querySelectorAll<HTMLElement>(
          'button:disabled, [aria-disabled="true"], input:disabled, select:disabled, textarea:disabled',
        );
        for (const el of controls) {
          if (!el.checkVisibility()) continue;
          const label = el.textContent?.trim() || el.getAttribute("aria-label") || el.outerHTML.slice(0, 80);
          const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
          if (ids.length === 0) {
            out.push(`"${label}" has no aria-describedby`);
            continue;
          }
          const texts = ids.map((id) => document.getElementById(id));
          if (texts.some((t) => !t)) out.push(`"${label}" points at a missing element`);
          else if (!texts.some((t) => t!.checkVisibility() && (t!.textContent ?? "").trim().length > 5)) {
            out.push(`"${label}" reason text is hidden or empty`);
          }
        }
        return out;
      });
      expect(problems).toEqual([]);
    });

    test("buttons and links have accessible names", async ({ page }) => {
      const unnamed = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLElement>("a[href], button, [role='button'], [role='radio'], [role='switch']")) {
          if (!el.checkVisibility()) continue;
          const labelledBy = (el.getAttribute("aria-labelledby") ?? "")
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent ?? "")
            .join("");
          const labels = "labels" in el ? [...((el as HTMLButtonElement).labels ?? [])].map((l) => l.textContent ?? "").join("") : "";
          const name =
            (el.getAttribute("aria-label") ?? "") + labelledBy + labels + (el.textContent ?? "") + (el.getAttribute("title") ?? "");
          if (!name.trim()) out.push(el.outerHTML.slice(0, 120));
        }
        return out;
      });
      expect(unnamed).toEqual([]);
    });

    test("internal links resolve", async ({ page, request }) => {
      const hrefs = await page.$$eval("a[href^='/']", (links) =>
        [...new Set(links.map((a) => a.getAttribute("href")!.split("#")[0]).filter(Boolean))],
      );
      for (const href of hrefs) {
        const res = await request.get(href);
        expect(res.status(), `${href} from ${route}`).toBeLessThan(400);
      }
    });

    test("unavailable actions do nothing when activated", async ({ page }) => {
      const actions = page.locator('[data-disabled-action] > button[aria-disabled="true"]');
      const count = await actions.count();
      for (let i = 0; i < count; i++) {
        const action = actions.nth(i);
        if (!(await action.isVisible())) continue;
        const before = page.url();
        // Playwright won't click aria-disabled elements by default; force it to prove nothing happens.
        await action.click({ force: true });
        await action.focus();
        await page.keyboard.press("Enter");
        await page.keyboard.press("Space");
        await expect(page).toHaveURL(before);
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(page.getByRole("alertdialog")).toHaveCount(0);
      }
    });
  });
}
