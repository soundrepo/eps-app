import type { ClientEventKind } from "@/domain/model/enums";

/**
 * A small, safe outbox for learner results that couldn't reach the app (offline, or the reply was
 * lost): review ratings and game results. Entries live in this browser's localStorage and are sent
 * again, in order, when the connection returns.
 *
 * Safety:
 *   • every entry carries a once-only `eventId`, and the server ignores a key it has seen, so a
 *     write that did arrive the first time is never applied twice;
 *   • only these two result kinds are queued — never exam answers (the exam engine owns its own
 *     saves and time), content edits, imports or backups;
 *   • entries older than QUEUE_MAX_AGE_MS are dropped, and a result the server refuses as invalid
 *     is dropped rather than retried forever;
 *   • storage errors (private mode, quota) never throw — the caller just reports "not saved".
 */

export const QUEUE_KEY = "eps-write-queue-v1";
export const QUEUE_MAX_AGE_MS = 7 * 24 * 3_600_000;
export const QUEUE_MAX_ITEMS = 500;
const CHANGE_EVENT = "eps-write-queue-change";

export interface QueuedWrite {
  id: string;
  kind: ClientEventKind;
  payload: { eventId: string } & Record<string, unknown>;
  createdAt: number;
  attempts: number;
}

/** What a send returns: `retry` marks a temporary server problem (try again later). */
export type SendResult = { ok: boolean; retry?: boolean };
export type Sender = (payload: QueuedWrite["payload"]) => Promise<SendResult>;

/** RFC 4122 version-4 id. Works on plain-http LAN addresses too (crypto.randomUUID needs HTTPS). */
export function newEventId(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function isEntry(v: unknown): v is QueuedWrite {
  if (!v || typeof v !== "object") return false;
  const e = v as Partial<QueuedWrite>;
  return (
    typeof e.id === "string" &&
    (e.kind === "review_rating" || e.kind === "game_result") &&
    !!e.payload &&
    typeof e.payload === "object" &&
    typeof e.payload.eventId === "string" &&
    typeof e.createdAt === "number" &&
    typeof e.attempts === "number"
  );
}

export function readQueue(): QueuedWrite[] {
  try {
    const raw = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.filter(isEntry) : [];
  } catch {
    return [];
  }
}

function writeQueue(entries: QueuedWrite[]): boolean {
  try {
    if (entries.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(entries));
    else localStorage.removeItem(QUEUE_KEY);
    notify();
    return true;
  } catch {
    return false;
  }
}

/**
 * Results this page is sending right now. They are already stored (so a page closed mid-send
 * loses nothing) but are not "waiting": the flusher leaves them alone and the status ignores them.
 * Module state, so it survives client-side navigation and resets on a full page load.
 */
const inFlight = new Set<string>();

function notify() {
  try {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    /* no window (tests without DOM) */
  }
}

/** Number of results waiting to be sent (cheap; for useSyncExternalStore). */
export function pendingCount(): number {
  return readQueue().filter((e) => !inFlight.has(e.id)).length;
}

export function subscribeQueue(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === QUEUE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage); // other tabs
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Add a result to the outbox. false = this browser can't store it. */
export function enqueue(kind: ClientEventKind, payload: QueuedWrite["payload"], now = Date.now()): boolean {
  const entries = readQueue();
  if (entries.some((e) => e.payload.eventId === payload.eventId)) return true;
  if (entries.length >= QUEUE_MAX_ITEMS) return false;
  return writeQueue([...entries, { id: payload.eventId, kind, payload, createdAt: now, attempts: 0 }]);
}

function removeEntry(id: string) {
  const entries = readQueue();
  if (entries.some((e) => e.id === id)) writeQueue(entries.filter((e) => e.id !== id));
}

export type SendOutcome<R> = { status: "sent"; result: R } | { status: "queued" } | { status: "failed" };

/**
 * Store the result in the outbox first, then send it, and remove it once the app has answered.
 * If the connection is down, the server has a temporary problem, or the page is closed or left
 * mid-send, the stored copy is sent later. The payload carries its `eventId`, so a copy that
 * did arrive the first time is ignored when it comes again.
 */
export async function sendOrQueue<R extends SendResult>(kind: ClientEventKind, payload: QueuedWrite["payload"], send: (p: QueuedWrite["payload"]) => Promise<R>): Promise<SendOutcome<R>> {
  const id = payload.eventId;
  const stored = enqueue(kind, payload);
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (offline) return stored ? { status: "queued" } : { status: "failed" };

  if (stored) {
    inFlight.add(id);
    notify();
  }
  try {
    const result = await send(payload);
    if (!result.ok && result.retry) return stored ? { status: "queued" } : { status: "failed" };
    if (stored) removeEntry(id); // answered: saved, or refused for good
    return { status: "sent", result };
  } catch {
    // Network failure: it may or may not have arrived — the eventId settles it on the resend.
    return stored ? { status: "queued" } : { status: "failed" };
  } finally {
    if (inFlight.delete(id)) notify();
  }
}

let flushing: Promise<FlushReport> | null = null;

export interface FlushReport {
  sent: number;
  dropped: number;
  left: number;
}

/** Send waiting results in order; stops at the first network failure. One flush at a time per tab. */
export function flushQueue(senders: Record<ClientEventKind, Sender>, now = Date.now()): Promise<FlushReport> {
  // `.finally` runs after this assignment, even when there is nothing to send.
  flushing ??= runFlush(senders, now).finally(() => {
    flushing = null;
  });
  return flushing;
}

async function runFlush(senders: Record<ClientEventKind, Sender>, now: number): Promise<FlushReport> {
  let sent = 0;
  let dropped = 0;
  for (const entry of readQueue()) {
    if (inFlight.has(entry.id)) continue; // this page is sending it right now
    if (now - entry.createdAt > QUEUE_MAX_AGE_MS) {
      removeEntry(entry.id);
      dropped++;
      continue;
    }
    let res: SendResult;
    inFlight.add(entry.id);
    try {
      res = await senders[entry.kind](entry.payload);
    } catch {
      writeQueue(readQueue().map((e) => (e.id === entry.id ? { ...e, attempts: e.attempts + 1 } : e)));
      break; // still offline — try again on the next "online" event
    } finally {
      inFlight.delete(entry.id);
    }
    if (res.ok) {
      removeEntry(entry.id);
      sent++;
    } else if (res.retry) {
      break;
    } else {
      removeEntry(entry.id); // the app refused it (e.g. the card no longer exists): retrying can't help
      dropped++;
    }
  }
  notify();
  return { sent, dropped, left: pendingCount() };
}
