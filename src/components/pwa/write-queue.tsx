"use client";

import { CloudUpload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { rateReviewAction } from "@/app/(shell)/revision/actions";
import { recordGameAction } from "@/app/(shell)/revision/games/actions";
import { fill, ne } from "@/i18n";
import { flushQueue, pendingCount, subscribeQueue, type Sender } from "@/lib/write-queue";

const SENDERS: Record<"review_rating" | "game_result", Sender> = {
  review_rating: (p) => rateReviewAction(p),
  game_result: (p) => recordGameAction(p),
};

const RETRY_MS = 30_000;

/**
 * Sends results that are waiting in this browser's outbox (see lib/write-queue): on load, when the
 * browser comes back online, and every 30 s while some are waiting. Shows how many are waiting, and
 * refreshes the page's figures once they are saved.
 */
export function QueueFlusher() {
  const router = useRouter();
  const pending = useSyncExternalStore(subscribeQueue, pendingCount, () => 0);
  const [flushed, setFlushed] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (!navigator.onLine || pendingCount() === 0) return;
      const r = await flushQueue(SENDERS);
      if (r.sent > 0) router.refresh(); // show figures that include the results just saved
      if (r.sent > 0 && r.left === 0) {
        setFlushed(true);
        clearTimeout(timer);
        timer = setTimeout(() => setFlushed(false), 5_000);
      }
    };
    void run();
    const interval = setInterval(() => void run(), RETRY_MS);
    const onOnline = () => void run();
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(interval);
      clearTimeout(timer);
      window.removeEventListener("online", onOnline);
    };
  }, [router]);

  if (pending === 0 && !flushed) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-accent-soft px-4 py-2 text-center text-sm font-medium text-ink" data-testid="queue-status">
      <CloudUpload aria-hidden="true" className="size-4 shrink-0" />
      {pending > 0 ? fill(ne.offline.queued, { n: pending }) : ne.offline.queueFlushed}
    </div>
  );
}
