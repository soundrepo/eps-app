/**
 * Revision settings (editable here, not scattered through the code).
 * The scheduler's own parameters live in `src/domain/revision/scheduler.ts`.
 */
export const REVISION = {
  /** New vocabulary cards introduced per Kathmandu day (Korean→Nepali first). */
  newCardsPerDay: 10,
  /** Cards loaded into one review session. */
  sessionSize: 30,
} as const;
