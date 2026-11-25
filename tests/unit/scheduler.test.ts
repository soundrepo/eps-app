import { describe, expect, it } from "vitest";
import { CARD_STATE, intervalParts, isMastered, newCardState, previewRatings, rateCard, type CardState } from "@/domain/revision/scheduler";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 26, 3);

/** Review a card repeatedly, each time exactly when it falls due. */
function reviewOnTime(card: CardState, ratings: readonly (1 | 2 | 3 | 4)[]): CardState {
  return ratings.reduce((c, r) => rateCard(c, r, c.due), card);
}

describe("spaced-repetition scheduler", () => {
  it("starts new cards due now in the New state", () => {
    const c = newCardState(T0);
    expect(c).toMatchObject({ due: T0, reps: 0, lapses: 0, state: CARD_STATE.new, lastReview: null });
  });

  it("orders the next review: Again sooner than Hard, Hard than Good, Good than Easy", () => {
    const fresh = newCardState(T0);
    const p = previewRatings(fresh, T0);
    expect(p[1]).toBeLessThan(p[2]);
    expect(p[2]).toBeLessThan(p[3]);
    expect(p[3]).toBeLessThan(p[4]);
    // Same ordering for a mature card.
    const mature = reviewOnTime(fresh, [3, 3, 3, 3]);
    const q = previewRatings(mature, mature.due);
    expect(q[1]).toBeLessThan(q[2]);
    expect(q[2]).toBeLessThan(q[3]);
    expect(q[3]).toBeLessThan(q[4]);
  });

  it("matches preview and actual rating exactly (deterministic, no fuzz)", () => {
    const c = reviewOnTime(newCardState(T0), [3, 3]);
    const p = previewRatings(c, c.due);
    for (const r of [1, 2, 3, 4] as const) expect(rateCard(c, r, c.due).due).toBe(p[r]);
    expect(reviewOnTime(newCardState(T0), [3, 3, 4]).due).toBe(reviewOnTime(newCardState(T0), [3, 3, 4]).due);
  });

  it("grows intervals with successful reviews and records reps", () => {
    let c = reviewOnTime(newCardState(T0), [3, 3]);
    const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      const next = rateCard(c, 3, c.due);
      gaps.push(next.due - c.due);
      c = next;
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
    expect(c.reps).toBe(6);
    expect(c.state).toBe(CARD_STATE.review);
  });

  it("a forgotten review card lapses into relearning and comes back within a day", () => {
    const c = reviewOnTime(newCardState(T0), [3, 3, 3, 3]);
    const forgotten = rateCard(c, 1, c.due);
    expect(forgotten.lapses).toBe(c.lapses + 1);
    expect(forgotten.state).toBe(CARD_STATE.relearning);
    expect(forgotten.due - c.due).toBeLessThan(DAY);
    expect(forgotten.stability).toBeLessThan(c.stability);
  });

  it("survives a round trip through stored fields (persistence across restarts)", () => {
    const c = reviewOnTime(newCardState(T0), [3, 2, 3]);
    const stored: CardState = JSON.parse(JSON.stringify(c));
    expect(rateCard(stored, 3, stored.due)).toEqual(rateCard(c, 3, c.due));
  });

  it("calls a card mastered only after a long stable interval", () => {
    expect(isMastered(newCardState(T0))).toBe(false);
    let c = newCardState(T0);
    for (let i = 0; i < 8 && !isMastered(c); i++) c = rateCard(c, 3, c.due);
    expect(isMastered(c)).toBe(true);
  });

  it("labels intervals in sensible units", () => {
    expect(intervalParts(T0, T0 + 10 * 60_000)).toEqual({ unit: "minutes", n: 10 });
    expect(intervalParts(T0, T0 + 5 * 3_600_000)).toEqual({ unit: "hours", n: 5 });
    expect(intervalParts(T0, T0 + 3 * DAY)).toEqual({ unit: "days", n: 3 });
    expect(intervalParts(T0, T0 + 120 * DAY)).toEqual({ unit: "months", n: 4 });
  });
});
