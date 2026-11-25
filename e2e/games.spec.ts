import { expect, test } from "@playwright/test";

/** Read-only checks for games, Hangul and pronunciation (nothing here records results). */

test("games hub opens games the published content supports and explains the rest", async ({ page }) => {
  await page.goto("/revision/games");
  const hub = page.getByTestId("games-hub");
  await expect(hub.getByRole("link", { name: "खेल्नुहोस्" })).toHaveCount(6);
  await expect(page.getByText("प्रकाशित शब्दमा चित्र जोडिएपछि यो खेल खुल्छ।")).toBeVisible();
  await expect(page.getByText("प्रकाशित शब्दमा अडियो जोडिएपछि", { exact: false })).toBeVisible();
});

test("Hangul: the builder composes syllables and the on-screen keyboard assembles jamo", async ({ page }) => {
  await page.goto("/study/hangul");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("built-syllable")).toHaveText("한");
  await page.getByLabel("बीचको स्वर").selectOption("ㅗ");
  await expect(page.getByTestId("built-syllable")).toHaveText("혼");
  await page.getByLabel("받침 (अन्तिम व्यञ्जन)", { exact: true }).selectOption("");
  await expect(page.getByTestId("built-syllable")).toHaveText("호");

  const kb = page.getByTestId("jamo-keyboard");
  await kb.getByRole("button", { name: "ㄱ", exact: true }).click();
  await kb.getByRole("button", { name: "ㅏ", exact: true }).click();
  await kb.getByRole("button", { name: "ㄴ", exact: true }).click();
  await expect(page.getByTestId("hangul-typed")).toHaveValue("간");
  await kb.getByRole("button", { name: "पछिल्लो अक्षर मेटाउनुहोस्" }).click();
  await expect(page.getByTestId("hangul-typed")).toHaveValue("가");
  // Shift gives the double consonant once.
  await kb.getByRole("button", { name: "दोहोरो व्यञ्जन (Shift)" }).click();
  await kb.getByRole("button", { name: "ㄲ", exact: true }).click();
  // Like a real Korean keyboard: ㄲ first sits as a final consonant, then moves on when a vowel follows.
  await expect(page.getByTestId("hangul-typed")).toHaveValue("갂");
  await kb.getByRole("button", { name: "ㅏ", exact: true }).click();
  await expect(page.getByTestId("hangul-typed")).toHaveValue("가까");
});

test("Hangul sound hints are off by default and can be shown", async ({ page }) => {
  await page.goto("/study/hangul");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("सुरुमा मौन, अन्त्यमा ङ")).toHaveCount(0);
  await page.getByRole("button", { name: "नजिकको नेपाली आवाज देखाउनुहोस्" }).click();
  await expect(page.getByText("सुरुमा मौन, अन्त्यमा ङ")).toBeVisible();
});

test("pronunciation: six rules with examples and a working quiz", async ({ page }) => {
  await page.goto("/study/pronunciation");
  await expect(page.getByTestId("pron-rules").getByRole("listitem")).toHaveCount(6);
  await expect(page.getByText("[궁물]")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "अभ्यास सुरु गर्नुहोस्" }).click();
  const quiz = page.getByTestId("pron-quiz");
  await quiz.getByRole("group").getByRole("button").first().click();
  await expect(quiz.getByText(/सही!|सही उत्तर:/)).toBeVisible();
});

test("dashboard demo preview shows level, badges and suggestions; progress explains XP", async ({ page }) => {
  await page.goto("/?preview=demo");
  await expect(page.getByRole("heading", { name: "स्तर ५" })).toBeVisible();
  await expect(page.getByTestId("badges").getByRole("listitem")).toHaveCount(6);
  await expect(page.getByTestId("recommendations").getByRole("link")).toHaveCount(3);
  await page.goto("/progress?preview=demo");
  await page.getByRole("button", { name: "यी अङ्क कसरी निकालिन्छन्?" }).click();
  await expect(page.getByText(/^XP: दोहोर्‍याइ २/)).toBeVisible();
});
