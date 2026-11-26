// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QUEUE_KEY, QUEUE_MAX_AGE_MS, enqueue, flushQueue, newEventId, pendingCount, readQueue, sendOrQueue, type Sender } from "@/lib/write-queue";

const NOW = Date.UTC(2026, 10, 26, 6, 0);
const payload = (n = 1) => ({ eventId: newEventId(), cardId: `c${n}`, rating: 3 });
const okSender: Sender = async () => ({ ok: true });

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
});

describe("event ids", () => {
  it("are RFC 4122 version-4 ids and unique", () => {
    const ids = Array.from({ length: 200 }, newEventId);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("sendOrQueue", () => {
  it("sends straight away when online", async () => {
    const send = vi.fn(async () => ({ ok: true as const, due: 1 }));
    const out = await sendOrQueue("review_rating", payload(), send);
    expect(out).toEqual({ status: "sent", result: { ok: true, due: 1 } });
    expect(pendingCount()).toBe(0);
  });

  it("queues without trying when the browser is offline", async () => {
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    const send = vi.fn(okSender);
    expect(await sendOrQueue("review_rating", payload(), send)).toEqual({ status: "queued" });
    expect(send).not.toHaveBeenCalled();
    expect(pendingCount()).toBe(1);
  });

  it("queues on a network failure and on a temporary server problem, not on a refusal", async () => {
    expect(await sendOrQueue("game_result", payload(1), async () => Promise.reject(new TypeError("Failed to fetch")))).toEqual({ status: "queued" });
    expect(await sendOrQueue("game_result", payload(2), async () => ({ ok: false, retry: true }))).toEqual({ status: "queued" });
    expect(await sendOrQueue("game_result", payload(3), async () => ({ ok: false }))).toEqual({ status: "sent", result: { ok: false } });
    expect(readQueue().map((e) => e.payload.cardId)).toEqual(["c1", "c2"]);
  });

  it("reports 'failed' when this browser can't store anything", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(await sendOrQueue("review_rating", payload(), async () => Promise.reject(new TypeError("offline")))).toEqual({ status: "failed" });
  });

  it("keeps the result stored while it is being sent, without counting it as waiting", async () => {
    let answer: (r: { ok: boolean }) => void = () => {};
    const pending = sendOrQueue("review_rating", payload(), () => new Promise<{ ok: boolean }>((r) => (answer = r)));
    expect(readQueue()).toHaveLength(1); // a page closed now loses nothing: the next page sends it
    expect(pendingCount()).toBe(0);
    // A flush meanwhile leaves it alone (this page is sending it).
    const send = vi.fn(okSender);
    expect(await flushQueue({ review_rating: send, game_result: okSender }, NOW)).toEqual({ sent: 0, dropped: 0, left: 0 });
    expect(send).not.toHaveBeenCalled();
    answer({ ok: true });
    expect(await pending).toEqual({ status: "sent", result: { ok: true } });
    expect(readQueue()).toEqual([]);
  });

  it("still sends (without a safety net) when nothing can be stored", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(await sendOrQueue("review_rating", payload(), async () => ({ ok: true }))).toEqual({ status: "sent", result: { ok: true } });
  });

  it("never stores the same event twice", () => {
    const p = payload();
    enqueue("review_rating", p, NOW);
    enqueue("review_rating", p, NOW);
    expect(pendingCount()).toBe(1);
  });
});

describe("flushQueue", () => {
  it("sends in order and empties the outbox", async () => {
    const a = payload(1);
    const b = payload(2);
    enqueue("review_rating", a, NOW);
    enqueue("game_result", b, NOW + 1);
    const seen: string[] = [];
    const report = await flushQueue(
      {
        review_rating: async (p) => (seen.push(`r:${p.cardId}`), { ok: true }),
        game_result: async (p) => (seen.push(`g:${p.cardId}`), { ok: true }),
      },
      NOW + 10,
    );
    expect(seen).toEqual(["r:c1", "g:c2"]);
    expect(report).toEqual({ sent: 2, dropped: 0, left: 0 });
    expect(localStorage.getItem(QUEUE_KEY)).toBeNull();
  });

  it("stops at the first network failure and keeps the rest, counting the attempt", async () => {
    enqueue("review_rating", payload(1), NOW);
    enqueue("review_rating", payload(2), NOW);
    const send = vi.fn<Sender>(async () => Promise.reject(new TypeError("Failed to fetch")));
    const report = await flushQueue({ review_rating: send, game_result: okSender }, NOW);
    expect(send).toHaveBeenCalledTimes(1);
    expect(report).toEqual({ sent: 0, dropped: 0, left: 2 });
    expect(readQueue()[0].attempts).toBe(1);
  });

  it("drops what the app refuses and what is too old; keeps a temporary failure", async () => {
    enqueue("review_rating", payload(1), NOW - QUEUE_MAX_AGE_MS - 1); // too old
    enqueue("review_rating", payload(2), NOW); // refused
    enqueue("review_rating", payload(3), NOW); // temporary failure
    const send: Sender = async (p) => (p.cardId === "c2" ? { ok: false } : { ok: false, retry: true });
    const report = await flushQueue({ review_rating: send, game_result: okSender }, NOW);
    expect(report).toEqual({ sent: 0, dropped: 2, left: 1 });
    expect(readQueue().map((e) => e.payload.cardId)).toEqual(["c3"]);
  });

  it("runs one flush at a time, and a later flush runs again", async () => {
    enqueue("review_rating", payload(1), NOW);
    let calls = 0;
    const slow: Sender = async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 5));
      return { ok: true };
    };
    const senders = { review_rating: slow, game_result: okSender };
    const [x, y] = await Promise.all([flushQueue(senders, NOW), flushQueue(senders, NOW)]);
    expect(x).toBe(y);
    expect(calls).toBe(1);
    // An empty flush finishes and is not left "stuck": the next one sends new entries.
    await flushQueue(senders, NOW);
    enqueue("review_rating", payload(2), NOW);
    expect((await flushQueue(senders, NOW)).sent).toBe(1);
  });

  it("ignores malformed storage", () => {
    localStorage.setItem(QUEUE_KEY, "{not json");
    expect(readQueue()).toEqual([]);
    localStorage.setItem(QUEUE_KEY, JSON.stringify([{ id: 1 }, { id: "x", kind: "exam_answer", payload: { eventId: "e" }, createdAt: 1, attempts: 0 }]));
    expect(readQueue()).toEqual([]);
  });
});
