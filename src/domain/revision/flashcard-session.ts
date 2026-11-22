/**
 * Pure state machine for a flashcard session (no scheduling, no persistence).
 * The real spaced-repetition scheduler (FSRS) arrives in Phase 8; this reducer drives the
 * session UI and is reused then — ratings are what FSRS consumes.
 */

export type Rating = "again" | "hard" | "good" | "easy";
export const RATINGS: readonly Rating[] = ["again", "hard", "good", "easy"];

/** A card rated "again" comes back later in the same session, at most this many extra times. */
export const MAX_REQUEUES_PER_CARD = 2;

export interface SessionState {
  /** Card ids in the order they will be shown (requeued cards are appended). */
  queue: readonly string[];
  position: number;
  revealed: boolean;
  /** Every rating given, per card, in order. */
  ratings: Readonly<Record<string, readonly Rating[]>>;
}

export type SessionAction = { type: "reveal" } | { type: "rate"; rating: Rating } | { type: "restart"; cardIds: readonly string[] };

export function startSession(cardIds: readonly string[]): SessionState {
  return { queue: [...cardIds], position: 0, revealed: false, ratings: {} };
}

export function currentCardId(state: SessionState): string | null {
  return state.position < state.queue.length ? state.queue[state.position] : null;
}

export function isFinished(state: SessionState): boolean {
  return state.position >= state.queue.length;
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case "restart":
      return startSession(action.cardIds);
    case "reveal":
      return isFinished(state) ? state : { ...state, revealed: true };
    case "rate": {
      const id = currentCardId(state);
      if (id === null || !state.revealed) return state; // must see the answer before rating
      const previous = state.ratings[id] ?? [];
      const ratings = { ...state.ratings, [id]: [...previous, action.rating] };
      const requeues = previous.filter((r) => r === "again").length;
      const queue =
        action.rating === "again" && requeues < MAX_REQUEUES_PER_CARD ? [...state.queue, id] : state.queue;
      return { queue, position: state.position + 1, revealed: false, ratings };
    }
  }
}

export interface SessionSummary {
  /** Distinct cards practised. */
  total: number;
  /** Cards rated "again" at least once. */
  neededAgain: number;
  /** Cards whose last rating was not "again". */
  known: number;
}

export function summarize(state: SessionState): SessionSummary {
  const entries = Object.entries(state.ratings);
  return {
    total: entries.length,
    neededAgain: entries.filter(([, r]) => r.includes("again")).length,
    known: entries.filter(([, r]) => r.at(-1) !== "again").length,
  };
}
