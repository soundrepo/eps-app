/**
 * Calm motivation: XP for learning acts only, with daily caps (no grinding), levels on a gentle
 * curve, and milestone badges tied to real progress. Pure and deterministic — every number can
 * be recomputed from the activity history (see docs/METRICS.md).
 */

export type XpKind = "review" | "game" | "full_mock" | "practice" | "lesson";

/** One learning act on a Kathmandu calendar day. */
export interface Activity {
  kind: XpKind;
  /** "YYYY-MM-DD" (Asia/Kathmandu) */
  localDate: string;
}

export const XP_RULES: Record<XpKind, { points: number; dailyCap: number }> = {
  review: { points: 2, dailyCap: 100 }, // 50 reviews a day count
  game: { points: 10, dailyCap: 30 },
  full_mock: { points: 50, dailyCap: 100 },
  practice: { points: 15, dailyCap: 45 },
  lesson: { points: 25, dailyCap: 100 },
};

/** Total XP with each kind capped per day. */
export function totalXp(activities: readonly Activity[]): number {
  const perDay = new Map<string, number>();
  for (const a of activities) {
    const key = `${a.localDate}|${a.kind}`;
    const rule = XP_RULES[a.kind];
    perDay.set(key, Math.min(rule.dailyCap, (perDay.get(key) ?? 0) + rule.points));
  }
  let sum = 0;
  for (const v of perDay.values()) sum += v;
  return sum;
}

/** XP needed to reach `level` (level 1 starts at 0): 100, 300, 600, 1000… (50·n·(n−1)). */
export const xpForLevel = (level: number) => 50 * level * (level - 1);

export function levelFor(xp: number): { level: number; current: number; next: number; percent: number } {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const current = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, current, next, percent: Math.floor(((xp - current) / (next - current)) * 100) };
}

/** Longest run of consecutive days in a set of "YYYY-MM-DD" days. */
export function longestStreak(days: Iterable<string>): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of sorted) {
    const t = Date.parse(`${d}T00:00:00Z`);
    run = prev !== null && t - prev === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export const BADGES = ["first_review", "first_mock", "streak_7", "words_25", "words_100", "reviews_500", "mock_improved"] as const;
export type BadgeKey = (typeof BADGES)[number];

export interface BadgeFacts {
  reviewsDone: number;
  fullMocks: number;
  longestStreak: number;
  wordsMastered: number;
  /** Full-mock scores (hundredths) in the order taken. */
  mockScores: readonly number[];
}

/** Badges whose condition is met by the learner's real progress. */
export function earnedBadges(f: BadgeFacts): BadgeKey[] {
  const out: BadgeKey[] = [];
  if (f.reviewsDone >= 1) out.push("first_review");
  if (f.fullMocks >= 1) out.push("first_mock");
  if (f.longestStreak >= 7) out.push("streak_7");
  if (f.wordsMastered >= 25) out.push("words_25");
  if (f.wordsMastered >= 100) out.push("words_100");
  if (f.reviewsDone >= 500) out.push("reviews_500");
  if (f.mockScores.length >= 2 && Math.max(...f.mockScores.slice(1)) >= f.mockScores[0] + 1000) out.push("mock_improved"); // +10 marks
  return out;
}

/* ─────────────────────────────── recommendations ─────────────────────────────── */

export type RecommendationKey = "reviews_due" | "weak_family" | "first_mock" | "daily_goal" | "mistakes" | "start_lesson";

export interface Recommendation {
  key: RecommendationKey;
  /** Question family for "weak_family" (practice focus). */
  family?: string;
  section?: "reading" | "listening";
  href: string;
}

export interface RecommendationInput {
  reviewsDue: number;
  openMistakes: number;
  fullMocks: number;
  minutesToday: number;
  dailyGoalMinutes: number;
  hasPublishedQuestions: boolean;
  /** Families with enough answers, worst first: accuracy in 0..1. */
  weakFamilies: readonly { family: string; section: "reading" | "listening"; accuracy: number; total: number }[];
  continueLessonId: string | null;
}

/** Up to three concrete next steps, most useful first. */
export function recommend(input: RecommendationInput): Recommendation[] {
  const out: Recommendation[] = [];
  if (input.reviewsDue > 0) out.push({ key: "reviews_due", href: "/revision/flashcards" });
  const weak = input.weakFamilies.find((f) => f.total >= 5 && f.accuracy < 0.6);
  if (weak) out.push({ key: "weak_family", family: weak.family, section: weak.section, href: "/exam" });
  if (input.openMistakes > 0) out.push({ key: "mistakes", href: "/exam" });
  if (input.fullMocks === 0 && input.hasPublishedQuestions) out.push({ key: "first_mock", href: "/exam" });
  if (input.minutesToday < input.dailyGoalMinutes) {
    out.push(input.continueLessonId ? { key: "start_lesson", href: `/study/lessons/${input.continueLessonId}` } : { key: "daily_goal", href: "/study" });
  }
  return out.slice(0, 3);
}
