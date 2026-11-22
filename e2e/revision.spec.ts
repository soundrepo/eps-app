import { expect, test } from "@playwright/test";

test.describe("demo flashcard session", () => {
  test("keyboard-only session: reveal, rate, requeue, finish, restart", async ({ page }) => {
    await page.goto("/revision/flashcards");
    await expect(page.getByText(/प्रगति सुरक्षित हुँदैन|सुरक्षित हुँदैनन्/).first()).toBeVisible();
    await page.getByRole("button", { name: "सत्र सुरु गर्नुहोस्" }).click();

    await expect(page.getByText("कार्ड १ / ८")).toBeVisible();
    await expect(page.getByRole("button", { name: "उत्तर हेर्नुहोस्" })).toBeFocused();

    // First card: reveal with Space, rate "again" (1) → it comes back, so the queue grows to 9.
    await page.keyboard.press("Space");
    await expect(page.getByText("कति सजिलो लाग्यो?")).toBeVisible();
    await page.keyboard.press("1");
    await expect(page.getByText("कार्ड २ / ९")).toBeVisible();

    // Remaining cards: reveal + "good" (3).
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Space");
      await page.keyboard.press("3");
    }
    await expect(page.getByRole("heading", { name: "सत्र सकियो!" })).toBeVisible();
    await expect(page.getByText("फेरि हेर्नुपरेका: १")).toBeVisible();
    await expect(page.getByText("सम्झिएका: ८")).toBeVisible();

    await page.getByRole("button", { name: "फेरि सुरु गर्नुहोस्" }).click();
    await expect(page.getByText("कार्ड १ / ८")).toBeVisible();
  });

  test("Nepali → Korean direction shows the Nepali meaning first", async ({ page }) => {
    await page.goto("/revision/flashcards");
    await page.getByRole("radio", { name: "नेपाली → कोरियाली" }).click();
    await page.getByRole("button", { name: "सत्र सुरु गर्नुहोस्" }).click();
    await expect(page.getByText("कोरियालीमा कसरी भनिन्छ?")).toBeVisible();
    await page.getByRole("button", { name: "उत्तर हेर्नुहोस्" }).click();
    await expect(page.locator("section [lang='ko']").first()).toBeVisible();
  });
});

test("revision hub shows honest empty states and links to the demo session", async ({ page }) => {
  await page.goto("/revision");
  await expect(page.getByText("आज दोहोर्‍याउनुपर्ने शब्द छैनन्।")).toBeVisible();
  await page.getByRole("link", { name: "डेमो फ्ल्यासकार्ड खोल्नुहोस्" }).click();
  await expect(page).toHaveURL("/revision/flashcards");
});
