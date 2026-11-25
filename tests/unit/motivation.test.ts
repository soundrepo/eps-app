import { describe, expect, it } from "vitest";
import { earnedBadges, levelFor, longestStreak, recommend, totalXp, xpForLevel, XP_RULES, type Activity } from "@/domain/progress/motivation";
import { streakDays } from "@/domain/progress/streak";
import { kathmanduLocalDate } from "@/lib/dates";

/** Fixed datasets — analytics must give exactly these numbers. */
const day = (d: string, kind: Activity["kind"], n = 1): Activity[] => Array.from({ length: n }, () => ({ kind, localDate: d }));

describe("XP", () => {
  it("adds points per learning act and caps each kind per day", () => {
    const acts = [...day("2026-11-24", "review", 10), ...day("2026-11-24", "game", 5), ...day("2026-11-25", "full_mock", 1), ...day("2026-11-25", "review", 80)];
    // 10 reviews = 20; games capped at 30; mock 50; 80 reviews capped at 100.
    expect(totalXp(acts)).toBe(20 + 30 + 50 + 100);
    expect(totalXp([])).toBe(0);
    expect(XP_RULES.review.dailyCap / XP_RULES.review.points).toBe(50);
  });

  it("caps are per day, not overall", () => {
    expect(totalXp([...day("2026-11-24", "game", 9), ...day("2026-11-25", "game", 9)])).toBe(60);
  });

  it("levels follow 0, 100, 300, 600, 1000 … with progress inside a level", () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 100, 300, 600, 1000]);
    expect(levelFor(0)).toEqual({ level: 1, current: 0, next: 100, percent: 0 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toEqual({ level: 2, current: 100, next: 300, percent: 0 });
    expect(levelFor(450)).toEqual({ level: 3, current: 300, next: 600, percent: 50 });
  });
});

describe("streaks across the Kathmandu midnight boundary", () => {
  it("23:59 and 00:01 Nepal time are different study days", () => {
    // Asia/Kathmandu is UTC+05:45, so local midnight is 18:15 UTC.
    const before = Date.UTC(2026, 10, 24, 18, 14); // 23:59 on 24 Nov in Kathmandu
    const after = Date.UTC(2026, 10, 24, 18, 16); // 00:01 on 25 Nov in Kathmandu
    expect(kathmanduLocalDate(before)).toBe("2026-11-24");
    expect(kathmanduLocalDate(after)).toBe("2026-11-25");
    const days = [kathmanduLocalDate(before), kathmanduLocalDate(after)];
    expect(streakDays(days, "2026-11-25")).toBe(2);
    // Studying twice the same UTC day but on two sides of Nepal midnight still counts as two days.
    expect(new Set(days).size).toBe(2);
  });

  it("today without activity yet doesn't break the streak; a missed day does", () => {
    expect(streakDays(["2026-11-23", "2026-11-24"], "2026-11-25")).toBe(2);
    expect(streakDays(["2026-11-22", "2026-11-24"], "2026-11-25")).toBe(1);
    expect(streakDays(["2026-11-22"], "2026-11-25")).toBe(0);
  });

  it("longest streak finds the best run anywhere in the history", () => {
    expect(longestStreak(["2026-01-01", "2026-01-02", "2026-01-03", "2026-02-10", "2026-02-11", "2026-01-02"])).toBe(3);
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(["2026-02-28", "2026-03-01"])).toBe(2); // month boundary
  });
});

describe("badges", () => {
  const none = { reviewsDone: 0, fullMocks: 0, longestStreak: 0, wordsMastered: 0, mockScores: [] };
  it("are earned only by real progress", () => {
    expect(earnedBadges(none)).toEqual([]);
    expect(earnedBadges({ ...none, reviewsDone: 1, fullMocks: 1, longestStreak: 7, wordsMastered: 25 })).toEqual(["first_review", "first_mock", "streak_7", "words_25"]);
    expect(earnedBadges({ ...none, reviewsDone: 500, wordsMastered: 100 })).toEqual(["first_review", "words_25", "words_100", "reviews_500"]);
  });

  it("'improved' needs a later full mock at least 10 marks above the first", () => {
    expect(earnedBadges({ ...none, fullMocks: 2, mockScores: [5000, 5900] })).not.toContain("mock_improved");
    expect(earnedBadges({ ...none, fullMocks: 3, mockScores: [5000, 4500, 6000] })).toContain("mock_improved");
  });
});

describe("recommendations", () => {
  const base = { reviewsDue: 0, openMistakes: 0, fullMocks: 1, minutesToday: 30, dailyGoalMinutes: 20, hasPublishedQuestions: true, weakFamilies: [], continueLessonId: null };

  it("suggests nothing when everything is done", () => {
    expect(recommend(base)).toEqual([]);
  });

  it("orders reviews, a weak area, mistakes, first mock and the daily goal, at most three", () => {
    const r = recommend({
      ...base,
      reviewsDue: 12,
      openMistakes: 3,
      fullMocks: 0,
      minutesToday: 0,
      weakFamilies: [{ family: "conversation", section: "listening", accuracy: 0.4, total: 10 }],
    });
    expect(r.map((x) => x.key)).toEqual(["reviews_due", "weak_family", "mistakes"]);
    expect(r[1]).toMatchObject({ family: "conversation", section: "listening" });
  });

  it("ignores weak areas with too few answers or decent accuracy", () => {
    expect(recommend({ ...base, weakFamilies: [{ family: "a", section: "reading", accuracy: 0.2, total: 3 }, { family: "b", section: "reading", accuracy: 0.7, total: 20 }] })).toEqual([]);
  });

  it("points to the lesson in progress when the daily goal is not met", () => {
    expect(recommend({ ...base, minutesToday: 5, continueLessonId: "l1" })).toEqual([{ key: "start_lesson", href: "/study/lessons/l1" }]);
  });
});
