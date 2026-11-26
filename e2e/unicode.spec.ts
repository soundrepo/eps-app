import { expect, test } from "@playwright/test";
import { APP_ROUTES } from "./routes";

/**
 * Mixed-script audit: every piece of visible Korean text must sit inside an element marked
 * lang="ko", so it gets the Korean font, keep-all line breaking and the right pronunciation in
 * screen readers. Nepali is the page language (lang="ne" on <html>).
 */
for (const route of APP_ROUTES) {
  test(`Korean text is marked lang="ko" on ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const unmarked = await page.evaluate(() => {
      const hangul = /[ᄀ-ᇿ㄰-㆏가-힣]/;
      const out: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? "";
        if (!hangul.test(text)) continue;
        const el = node.parentElement;
        if (!el || el.closest("script, style, noscript, template")) continue;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden" || !el.getClientRects().length) continue;
        const lang = el.closest("[lang]")?.getAttribute("lang") ?? "";
        if (!lang.startsWith("ko")) out.push(`<${el.tagName.toLowerCase()}> ${text.trim().slice(0, 40)}`);
      }
      return out;
    });
    expect(unmarked).toEqual([]);
    // Text must be NFC so search, comparison and fonts behave the same everywhere.
    const notNfc = await page.evaluate(() => {
      const text = document.body.innerText;
      return text === text.normalize("NFC") ? null : text.length;
    });
    expect(notNfc).toBeNull();
  });
}
