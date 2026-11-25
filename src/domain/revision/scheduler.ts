import { createEmptyCard, fsrs, generatorParameters, Rating as FsrsRating, State, type Card, type Grade } from "ts-fsrs";

/**
 * Spaced-repetition scheduling (FSRS via ts-fsrs). A thin, pure wrapper: it converts between the
 * database row shape (epoch milliseconds, camelCase) and the library's card, so services never
 * touch the library directly and the parameters live in one place.
 *
 * Ratings: 1 Again · 2 Hard · 3 Good · 4 Easy. Fuzz is off so the same history always gives the
 * same due date (tests, and predictable reviews for learners).
 */

export type ReviewRating = 1 | 2 | 3 | 4;
export const REVIEW_RATINGS: readonly ReviewRating[] = [1, 2, 3, 4];

/** The scheduling fields stored on `review_cards`. */
export interface CardState {
  due: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  /** 0 New · 1 Learning · 2 Review · 3 Relearning */
  state: number;
  lastReview: number | null;
}

export const SCHEDULER_PARAMS = generatorParameters({
  request_retention: 0.9,
  maximum_interval: 365 * 3,
  enable_fuzz: false,
  enable_short_term: true,
});

const scheduler = fsrs(SCHEDULER_PARAMS);

const GRADE: Record<ReviewRating, Grade> = {
  1: FsrsRating.Again,
  2: FsrsRating.Hard,
  3: FsrsRating.Good,
  4: FsrsRating.Easy,
};

function toCard(s: CardState): Card {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    elapsed_days: s.elapsedDays,
    scheduled_days: s.scheduledDays,
    learning_steps: s.learningSteps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as State,
    last_review: s.lastReview === null ? undefined : new Date(s.lastReview),
  };
}

function fromCard(c: Card): CardState {
  return {
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsedDays: c.elapsed_days,
    scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    lastReview: c.last_review ? c.last_review.getTime() : null,
  };
}

/** A brand-new card, due immediately. */
export function newCardState(now: number): CardState {
  return fromCard(createEmptyCard(new Date(now)));
}

/** The card after a review at `now` with the given rating. */
export function rateCard(card: CardState, rating: ReviewRating, now: number): CardState {
  return fromCard(scheduler.next(toCard(card), new Date(now), GRADE[rating]).card);
}

/** When the card would next be due for each possible rating (for the rating buttons). */
export function previewRatings(card: CardState, now: number): Record<ReviewRating, number> {
  const preview = scheduler.repeat(toCard(card), new Date(now));
  return {
    1: preview[FsrsRating.Again].card.due.getTime(),
    2: preview[FsrsRating.Hard].card.due.getTime(),
    3: preview[FsrsRating.Good].card.due.getTime(),
    4: preview[FsrsRating.Easy].card.due.getTime(),
  };
}

/** Card states as named in the UI. */
export const CARD_STATE = { new: State.New, learning: State.Learning, review: State.Review, relearning: State.Relearning } as const;

/** "Mastered" for motivation and stats: in review with a stability of three weeks or more. */
export const MASTERED_STABILITY_DAYS = 21;
export const isMastered = (c: Pick<CardState, "state" | "stability">) => c.state === State.Review && c.stability >= MASTERED_STABILITY_DAYS;

/** A short, human interval label key for a due time ("10 मिनेट", "३ दिन"). */
export function intervalParts(fromMs: number, dueMs: number): { unit: "minutes" | "hours" | "days" | "months"; n: number } {
  const minutes = Math.max(1, Math.round((dueMs - fromMs) / 60_000));
  if (minutes < 60) return { unit: "minutes", n: minutes };
  const hours = Math.round(minutes / 60);
  if (hours < 24) return { unit: "hours", n: hours };
  const days = Math.round(hours / 24);
  if (days < 60) return { unit: "days", n: days };
  return { unit: "months", n: Math.round(days / 30) };
}
