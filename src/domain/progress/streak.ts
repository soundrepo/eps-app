/**
 * Study streak: consecutive Kathmandu calendar days with any study activity, ending today — or
 * ending yesterday if today has no activity yet (the streak isn't broken until the day is over).
 * Days are "YYYY-MM-DD" strings; duplicates and order don't matter.
 */
export function streakDays(activeDays: Iterable<string>, today: string): number {
  const days = new Set(activeDays);
  const step = (d: string, delta: number) => {
    const t = Date.parse(`${d}T00:00:00Z`) + delta * 86_400_000;
    return new Date(t).toISOString().slice(0, 10);
  };
  let cursor = days.has(today) ? today : step(today, -1);
  let count = 0;
  while (days.has(cursor)) {
    count += 1;
    cursor = step(cursor, -1);
  }
  return count;
}
