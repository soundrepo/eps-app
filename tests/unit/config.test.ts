import { describe, expect, it } from "vitest";
import { OFFICIAL_LINKS } from "@/config/links";
import { NAV_ITEMS, isActiveHref } from "@/config/navigation";
import { CURRENT_PHASE, ROADMAP } from "@/config/roadmap";

describe("official links", () => {
  it("are https, uniquely identified and point at official domains", () => {
    const ids = OFFICIAL_LINKS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const link of OFFICIAL_LINKS) {
      const host = new URL(link.url).hostname;
      expect(link.url.startsWith("https://")).toBe(true);
      expect(host === "www.epsnepal.gov.np" || host === "epstopik.hrdkorea.or.kr").toBe(true);
    }
  });

  it("include the Nepal EPS Korea Section and HRDK", () => {
    expect(OFFICIAL_LINKS.some((l) => l.owner === "nepal_eps")).toBe(true);
    expect(OFFICIAL_LINKS.some((l) => l.owner === "hrdk")).toBe(true);
  });
});

describe("navigation", () => {
  it("has five primary destinations for the mobile bottom bar", () => {
    expect(NAV_ITEMS.filter((i) => i.group === "primary")).toHaveLength(5);
  });

  it("has unique hrefs", () => {
    const hrefs = NAV_ITEMS.map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("matches the home route exactly and sections by prefix", () => {
    expect(isActiveHref("/", "/")).toBe(true);
    expect(isActiveHref("/", "/study")).toBe(false);
    expect(isActiveHref("/study", "/study")).toBe(true);
    expect(isActiveHref("/study", "/study/lessons/1")).toBe(true);
    expect(isActiveHref("/study", "/studio")).toBe(false);
  });
});

describe("roadmap", () => {
  it("lists twelve phases with exactly one current", () => {
    expect(ROADMAP).toHaveLength(12);
    expect(ROADMAP.filter((p) => p.status === "current")).toEqual([
      expect.objectContaining({ phase: CURRENT_PHASE }),
    ]);
  });
});
