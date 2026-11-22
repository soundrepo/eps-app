/**
 * Server-authoritative section timing. The server stores `deadlineAt`; clients only display a
 * countdown computed from that deadline and the server/client clock offset (never by
 * decrementing a counter, which drifts in throttled background tabs and after sleep).
 */

export function sectionDeadline(startedAt: number, durationSec: number): number {
  return startedAt + durationSec * 1000;
}

/** Milliseconds left, never negative. `now` must be on the server's clock. */
export function remainingMs(deadlineAt: number, now: number): number {
  return Math.max(0, deadlineAt - now);
}

/**
 * Whether an answer arriving at `receivedAt` (server time) may still be saved. A short grace
 * window absorbs network latency for answers clicked just before the deadline.
 */
export function canAcceptAnswer(deadlineAt: number, receivedAt: number, graceSec: number): boolean {
  return receivedAt <= deadlineAt + graceSec * 1000;
}

/** Offset to add to the client's Date.now() to approximate server time. */
export function clockOffset(serverNow: number, clientNowAtReceipt: number): number {
  return serverNow - clientNowAtReceipt;
}

/** Countdown value shown to the learner, from client time + offset. */
export function displayRemainingMs(deadlineAt: number, clientNow: number, offset: number): number {
  return remainingMs(deadlineAt, clientNow + offset);
}

/** "mm:ss" (ASCII digits; the UI converts to Devanagari). Rounds up so 0:00 means truly done. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
