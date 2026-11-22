import { expect, test } from "@playwright/test";

test.describe("appearance settings", () => {
  test("theme choice applies immediately and survives a reload", async ({ page }) => {
    await page.goto("/settings");
    const html = page.locator("html");

    await page.getByRole("radio", { name: /अँध्यारो/ }).click();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("radio", { name: /अँध्यारो/ })).toHaveAttribute("aria-checked", "true");

    await page.getByRole("radio", { name: /उज्यालो/ }).click();
    await expect(html).toHaveAttribute("data-theme", "light");

    await page.getByRole("radio", { name: /उपकरण अनुसार/ }).click();
    await expect(html).not.toHaveAttribute("data-theme", /.+/);
  });

  test("dark theme actually changes the page colours", async ({ page }) => {
    await page.goto("/settings");
    const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.getByRole("radio", { name: /उज्यालो/ }).click();
    const light = await bg();
    await page.getByRole("radio", { name: /अँध्यारो/ }).click();
    const dark = await bg();
    expect(light).not.toBe(dark);
  });

  test("follows the OS colour scheme when set to system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/settings");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe("rgb(20, 18, 15)");
  });

  test("reduce-motion switch persists", async ({ page }) => {
    await page.goto("/settings");
    const toggle = page.getByRole("switch", { name: "एनिमेसन घटाउनुहोस्" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
  });

  test("text size enlarges the whole UI and survives a reload", async ({ page }) => {
    await page.goto("/settings");
    const rootSize = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    const normal = await rootSize();
    await page.getByRole("radio", { name: /^ठूलो/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
    expect(await rootSize()).toBeGreaterThan(normal);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
    await page.getByRole("radio", { name: /^सामान्य/ }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-text-size", /.+/);
  });

  test("reset asks for confirmation, can be cancelled, and then resets", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("radio", { name: /अँध्यारो/ }).click();

    await page.getByRole("button", { name: "पूर्वनिर्धारित सेटिङमा फर्काउनुहोस्" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.getByRole("button", { name: "पूर्वनिर्धारित सेटिङमा फर्काउनुहोस्" }).click();
    await page.getByRole("button", { name: "रिसेट गर्नुहोस्" }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.+/);
    await expect(page.getByRole("status")).toContainText("पूर्वनिर्धारित अवस्थामा फर्कियो");
  });

  test("header theme toggle switches between light and dark", async ({ page, isMobile }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const scope = isMobile ? page.locator("header") : page.locator("aside");
    await scope.getByRole("button", { name: "अँध्यारो रङ ढाँचा लगाउनुहोस्" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await scope.getByRole("button", { name: "उज्यालो रङ ढाँचा लगाउनुहोस्" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});
