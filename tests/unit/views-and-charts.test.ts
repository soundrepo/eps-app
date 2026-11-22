import { describe, expect, it } from "vitest";
import { getExamPreset } from "@/config/exam-presets";
import { presetShortfalls } from "@/domain/views/exam";
import { isDashboardEmpty, isProgressEmpty } from "@/domain/views/learner";
import { countByStatus } from "@/domain/views/studio";
import { buildDemoDashboard, buildDemoProgress } from "@/demo/learner";
import { buildDemoStudio } from "@/demo/studio";
import { columnPath, nearestIndex, niceTicks, percent, yScale } from "@/lib/chart";
import {
  daysBetweenLocalDates,
  formatDayMonthShortNe,
  formatLocalDateLongNe,
  formatWeekdayShortNe,
  kathmanduLocalDate,
  localDateToInstant,
} from "@/lib/dates";
import { fixedClock } from "@/server/clock";
import { getDashboardView, getProgressView, getStudioView, viewModeFrom } from "@/server/views";

const NOW = Date.UTC(2026, 10, 22, 6, 0, 0); // 22 Nov 2026, 11:45 in Kathmandu

describe("chart helpers", () => {
  it("produces round ticks that cover the maximum", () => {
    expect(niceTicks(40)).toEqual([0, 10, 20, 30, 40]);
    expect(niceTicks(37, 3)).toEqual([0, 20, 40]);
    expect(niceTicks(210, 4)).toEqual([0, 100, 200, 300]);
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
  });

  it("maps values onto an inverted SVG axis and clamps", () => {
    const y = yScale(100, 200);
    expect(y(0)).toBe(200);
    expect(y(100)).toBe(0);
    expect(y(50)).toBe(100);
    expect(y(150)).toBe(0);
    expect(y(-5)).toBe(200);
  });

  it("draws nothing for zero-height columns and a closed path otherwise", () => {
    expect(columnPath(0, 100, 24, 100)).toBe("");
    const d = columnPath(10, 40, 24, 100);
    expect(d.startsWith("M10,100")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
  });

  it("snaps to the nearest x position", () => {
    expect(nearestIndex([0, 100, 200], 140)).toBe(1);
    expect(nearestIndex([0, 100, 200], 160)).toBe(2);
  });

  it("computes whole percentages safely", () => {
    expect(percent(74, 100)).toBe(74);
    expect(percent(1, 3)).toBe(33);
    expect(percent(5, 0)).toBe(0);
  });
});

describe("Kathmandu day helpers", () => {
  it("never shifts a day when converting YYYY-MM-DD", () => {
    expect(kathmanduLocalDate(localDateToInstant("2026-11-22"))).toBe("2026-11-22");
  });

  it("counts days between calendar dates", () => {
    expect(daysBetweenLocalDates("2026-11-22", "2027-01-03")).toBe(42);
    expect(daysBetweenLocalDates("2026-11-22", "2026-11-21")).toBe(-1);
  });

  it("formats compact day + month for chart axes (February without ICU's doubled vowel sign)", () => {
    expect(formatDayMonthShortNe("2026-11-22")).toBe("२२ नोभे");
    expect(formatDayMonthShortNe("2027-02-03")).toBe("३ फेब");
  });

  it("formats Nepali weekdays and long dates", () => {
    expect(formatWeekdayShortNe("2026-11-22")).toBe("आइत");
    expect(formatLocalDateLongNe("2025-04-14")).toBe("सोमबार, २०८२ बैशाख १ (१४ अप्रिल २०२५)");
  });
});

describe("view loaders", () => {
  it("only switches to demo for ?preview=demo", () => {
    expect(viewModeFrom("demo")).toBe("demo");
    expect(viewModeFrom(undefined)).toBe("live");
    expect(viewModeFrom(["demo"])).toBe("live");
    expect(viewModeFrom("anything")).toBe("live");
  });

  it("live views are honestly empty: no invented metrics", () => {
    const dashboard = getDashboardView("live", fixedClock(NOW));
    expect(dashboard.origin).toBe("live");
    expect(isDashboardEmpty(dashboard)).toBe(true);
    expect(dashboard.weeklyActivity).toHaveLength(7);
    expect(dashboard.weeklyActivity.at(-1)?.localDate).toBe("2026-11-22");
    expect(isProgressEmpty(getProgressView("live"))).toBe(true);
    expect(getStudioView("live")).toEqual({ origin: "live", documents: [], reviewQueue: [] });
  });

  it("demo views are labelled demo and are not empty", () => {
    expect(getDashboardView("demo", fixedClock(NOW)).origin).toBe("demo");
    expect(isDashboardEmpty(buildDemoDashboard(NOW))).toBe(false);
    expect(isProgressEmpty(buildDemoProgress(NOW))).toBe(false);
    expect(buildDemoStudio(NOW).origin).toBe("demo");
  });

  it("demo progress is internally consistent (family totals add up to section totals)", () => {
    const p = buildDemoProgress(NOW);
    for (const section of p.sectionAccuracy) {
      const fams = p.familyAccuracy.filter((f) => f.section === section.key);
      expect(fams.reduce((a, f) => a + f.correct, 0)).toBe(section.correct);
      expect(fams.reduce((a, f) => a + f.total, 0)).toBe(section.total);
    }
    expect(p.weeklyMinutes.reduce((a, w) => a + w.minutes, 0)).toBe(p.totals.minutes);
  });

  it("demo dashboard dates end today in Nepal time", () => {
    const d = buildDemoDashboard(NOW);
    expect(d.weeklyActivity.at(-1)?.localDate).toBe("2026-11-22");
    expect(d.weeklyActivity[0].localDate).toBe("2026-11-16");
    expect(d.examDate).toBe("2027-01-03");
  });
});

describe("exam readiness", () => {
  const full = getExamPreset("eps_ubt_nepal");

  it("lists every section short of questions", () => {
    expect(presetShortfalls(full, { reading: 0, listening: 0, mistakes: 0 })).toEqual([
      { section: "reading", have: 0, need: 20 },
      { section: "listening", have: 0, need: 20 },
    ]);
    expect(presetShortfalls(full, { reading: 25, listening: 19, mistakes: 0 })).toEqual([
      { section: "listening", have: 19, need: 20 },
    ]);
  });

  it("is ready when every section has enough published questions", () => {
    expect(presetShortfalls(full, { reading: 20, listening: 20, mistakes: 0 })).toEqual([]);
    expect(presetShortfalls(getExamPreset("reading_only"), { reading: 20, listening: 0, mistakes: 0 })).toEqual([]);
  });
});

describe("studio helpers", () => {
  it("counts review items by status", () => {
    expect(countByStatus(buildDemoStudio(NOW).reviewQueue)).toEqual({ draft: 3, in_review: 2, published: 2, rejected: 1 });
  });
});
