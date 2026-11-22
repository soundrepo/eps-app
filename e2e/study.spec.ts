import { expect, test } from "@playwright/test";

test.describe("dictionary", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/study/vocabulary");
  });

  test("is labelled as demo content", async ({ page }) => {
    await expect(page.locator("[data-demo-banner='content']")).toBeVisible();
  });

  test("searches by initial consonants, Nepali meaning and Hangul", async ({ page }) => {
    const search = page.getByRole("searchbox", { name: "शब्द खोज्नुहोस्" });
    const results = page.locator("main ul").last().locator(":scope > li");

    await search.fill("ㅇㅈㅁ");
    await expect(results).toHaveCount(1);
    await expect(results.first().getByRole("heading")).toHaveText("안전모");

    await search.fill("पानी");
    await expect(results.first().getByRole("heading")).toHaveText("물");

    await search.fill("공장");
    await expect(results.first().getByRole("heading")).toHaveText("공장");

    await search.fill("zzz");
    await expect(page.getByText("यो खोजसँग मिल्ने शब्द भेटिएन।")).toBeVisible();

    await page.getByRole("button", { name: "खोज मेटाउनुहोस्" }).click();
    await expect(search).toHaveValue("");
    await expect(page.getByText(/२२ मध्ये २२ शब्द/)).toBeVisible();
  });

  test("filters by topic", async ({ page }) => {
    await page.locator("fieldset label").filter({ hasText: /^सुरक्षा$/ }).click();
    await expect(page.getByText(/२२ मध्ये ४ शब्द/)).toBeVisible();
  });

  test("romanization is off by default and can be shown", async ({ page }) => {
    await expect(page.getByText("anjeonmo")).toHaveCount(0);
    await page.getByRole("button", { name: "रोमन उच्चारण देखाउनुहोस्" }).click();
    await expect(page.getByText("anjeonmo")).toBeVisible();
  });

  test("self-test hides meanings until revealed", async ({ page }) => {
    await page.getByRole("searchbox").fill("안전모");
    await expect(page.getByText("सुरक्षा हेलमेट", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "अर्थ लुकाएर आफैँ जाँच्नुहोस्" }).click();
    await expect(page.getByText("सुरक्षा हेलमेट", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "अर्थ हेर्नुहोस्: 안전모" }).click();
    await expect(page.getByText("सुरक्षा हेलमेट", { exact: true })).toBeVisible();
  });
});

test("grammar: first pattern open, translations can be hidden, others expand", async ({ page }) => {
  await page.goto("/study/grammar");
  await expect(page.getByText("म कारखानामा काम गर्छु।").first()).toBeVisible();
  await page.getByRole("button", { name: "नेपाली अनुवाद देखाउनुहोस्" }).click();
  await expect(page.getByText("म कारखानामा काम गर्छु।")).toHaveCount(0);

  const trigger = page.getByRole("button", { name: /-지 마세요/ });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("기계를 만지지 마세요.")).toBeVisible();
});

test("listening: translation toggles per dialogue and audio is honestly unavailable", async ({ page }) => {
  await page.goto("/study/listening");
  const first = page.locator("article").first();
  await expect(first.getByText("नमस्ते। म बिना हुँ। आजदेखि यहाँ काम गर्छु।")).toBeVisible();
  await first.getByRole("button", { name: "नेपाली अनुवाद देखाउनुहोस्" }).click();
  await expect(first.getByText("नमस्ते। म बिना हुँ। आजदेखि यहाँ काम गर्छु।")).toHaveCount(0);
  await expect(first.getByRole("button", { name: "अडियो बजाउनुहोस्" })).toHaveAttribute("aria-disabled", "true");
});

test("learning path opens the demo lesson and its tabs work", async ({ page }) => {
  await page.goto("/study");
  await expect(page.getByText("सामग्री अझै छैन").first()).toBeVisible();
  await page.getByRole("link", { name: "पाठ खोल्नुहोस्" }).click();
  await expect(page).toHaveURL("/study/lessons/demo-first-day");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("첫 만남");

  await page.getByRole("tab", { name: "संवाद" }).click();
  await expect(page.getByText("첫 출근")).toBeVisible();

  await page.getByRole("tab", { name: "अभ्यास" }).click();
  await expect(page.getByRole("button", { name: "अभ्यास सुरु गर्नुहोस्" })).toHaveAttribute("aria-disabled", "true");

  await page.getByRole("tab", { name: "स्रोत" }).click();
  await expect(page.getByText(/डेमो पाठ हो/)).toBeVisible();

  // Keyboard: arrow keys move between tabs.
  await page.getByRole("tab", { name: "स्रोत" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "अभ्यास" })).toHaveAttribute("aria-selected", "true");
});

test("unknown lesson ids show the Nepali not-found page", async ({ page }) => {
  // With Cache Components + Partial Prefetching the app shell streams first (HTTP 200), then
  // notFound() renders the not-found UI.
  await page.goto("/study/lessons/yo-paath-chaina");
  await expect(page.getByRole("heading", { name: "पृष्ठ भेटिएन" })).toBeVisible();
});
