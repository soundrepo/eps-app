import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isDashboardEmpty } from "@/domain/views/learner";
import { fixedClock } from "@/server/clock";
import { profileAchievements, reviewCards, studySessions } from "@/server/db/schema";
import { getOrCreateActiveProfile } from "@/server/repositories/profile";
import { getAttemptView, saveAnswer, startAttempt, submitAttempt } from "@/server/services/exam-engine";
import { rateReview, startReviewSession } from "@/server/services/review";
import { ensureBaseData } from "@/server/services/seed";
import { getDashboardView } from "@/server/views";
import { makeTestDb } from "../helpers/test-db";

/** Fixed timestamps around Nepal midnight (18:15 UTC). Uses the original demo content. */
let t: ReturnType<typeof makeTestDb>;
let clock: ReturnType<typeof fixedClock>;
let profileId: string;
const live = () => getDashboardView("live", { handle: t, clock });

beforeEach(() => {
  t = makeTestDb();
  clock = fixedClock(Date.UTC(2026, 10, 24, 18, 0)); // 23:45 on 24 Nov in Kathmandu
  ensureBaseData(t.db, clock);
  profileId = getOrCreateActiveProfile(t.db, clock).id;
});
afterEach(() => t.close());

describe("live dashboard metrics", () => {
  it("is empty for a brand-new learner", () => {
    const v = live();
    expect(isDashboardEmpty(v)).toBe(true);
    expect(v.motivation).toMatchObject({ xp: 0, level: 1, badges: [] });
  });

  it("counts reviews on both sides of Nepal midnight as two study days, with review time as minutes", () => {
    const q = startReviewSession(t, profileId, clock);
    rateReview(t, profileId, q.cards[0].cardId, 3, 30_000, clock); // 23:45 on the 24th
    clock.set(Date.UTC(2026, 10, 24, 18, 20)); // 00:05 on the 25th
    rateReview(t, profileId, q.cards[1].cardId, 3, 90_000, clock); // capped at 60 s

    const sessions = t.db.select().from(studySessions).where(eq(studySessions.activity, "review")).all();
    expect(sessions.map((s) => [s.localDate, s.activeMs]).sort()).toEqual([
      ["2026-11-24", 30_000],
      ["2026-11-25", 60_000],
    ]);
    const v = live();
    expect(v.streakDays).toBe(2);
    expect(v.motivation.longestStreak).toBe(2);
    expect(v.weeklyActivity.at(-1)).toEqual({ localDate: "2026-11-25", minutes: 1 });
    // Today's plan shows reviews done against due + done.
    const reviews = v.plan.find((p) => p.key === "reviews")!;
    expect(reviews.done).toBe(1);
    expect(reviews.target).toBeGreaterThanOrEqual(1);
  });

  it("an exam counts as study time and earns XP and the first-mock badge, kept once earned", () => {
    const id = startAttempt(t, { kind: "full_mock", profileId }, clock);
    const item = getAttemptView(t, id, profileId, clock).items[0];
    saveAnswer(t, id, profileId, { itemId: item.id, selectedOption: 1, seq: 1 }, clock);
    clock.advance(12 * 60_000);
    submitAttempt(t, id, profileId, "user", clock);

    const exam = t.db.select().from(studySessions).where(eq(studySessions.activity, "exam")).get()!;
    expect(exam.activeMs).toBe(12 * 60_000);
    const v = live();
    expect(v.motivation.xp).toBe(50);
    expect(v.motivation.badges.map((b) => b.key)).toContain("first_mock");
    expect(v.recommendations.some((r) => r.key === "first_mock")).toBe(false);

    // Badges survive even if the facts behind them change later.
    t.db.delete(reviewCards).run();
    expect(live().motivation.badges.map((b) => b.key)).toContain("first_mock");
    expect(t.db.select().from(profileAchievements).all()).toHaveLength(live().motivation.badges.length);
  });

  it("recommends reviews when cards are due", () => {
    startReviewSession(t, profileId, clock);
    expect(live().recommendations[0]).toMatchObject({ key: "reviews_due", href: "/revision/flashcards" });
  });
});
