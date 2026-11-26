"use client";

import { CloudOff, Download, RotateCw, Trash2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ne } from "@/i18n";

/** Cache written ONLY by the learner's explicit "save for offline" (read by /sw.js when offline). */
export const SAVED_CACHE = "eps-saved-v1";
const TITLES_KEY = "eps-saved-titles-v1";

/* ─────────────────────────────── service worker registration ─────────────────────────────── */

/**
 * Registers /sw.js in production builds on secure origins (localhost or HTTPS). In development any
 * earlier registration is removed, so a stale worker never hides code changes.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !window.isSecureContext) return;
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => void r.unregister()));
      return;
    }
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* offline support is optional; the app works without it */
    });
  }, []);
  return null;
}

/* ─────────────────────────────── online state ─────────────────────────────── */

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/** A clear banner while offline: saved copies are shown, nothing new is saved until reconnecting. */
export function OfflineIndicator() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-warning-soft px-4 py-2 text-center text-sm font-medium text-ink" data-testid="offline-banner">
      <CloudOff aria-hidden="true" className="size-4 shrink-0" />
      {ne.offline.banner}
    </div>
  );
}

/* ─────────────────────────────── saved lessons ─────────────────────────────── */

function readTitles(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TITLES_KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

function writeTitles(titles: Record<string, string>) {
  try {
    localStorage.setItem(TITLES_KEY, JSON.stringify(titles));
  } catch {
    /* titles are a convenience only */
  }
}

const cachesAvailable = () => typeof window !== "undefined" && "caches" in window && window.isSecureContext;

/** Save this lesson (its page and the audio it uses) for reading without a connection. */
export function SaveLessonOffline({ lessonId, title, audioUrls }: { lessonId: string; title: string; audioUrls: string[] }) {
  const url = `/study/lessons/${lessonId}`;
  const [state, setState] = useState<"unknown" | "saved" | "not_saved" | "saving" | "error" | "unsupported">("unknown");

  useEffect(() => {
    if (!cachesAvailable()) {
      queueMicrotask(() => setState("unsupported"));
      return;
    }
    // caches.match (not caches.open) so merely viewing a lesson never creates the saved cache.
    void caches.match(url, { cacheName: SAVED_CACHE }).then((hit) => setState(hit ? "saved" : "not_saved"));
  }, [url]);

  async function save() {
    setState("saving");
    try {
      const cache = await caches.open(SAVED_CACHE);
      await cache.addAll([url, ...audioUrls]);
      writeTitles({ ...readTitles(), [url]: title });
      setState("saved");
    } catch {
      setState("error");
    }
  }

  async function remove() {
    const cache = await caches.open(SAVED_CACHE);
    await Promise.all([url, ...audioUrls].map((u) => cache.delete(u)));
    const titles = readTitles();
    delete titles[url];
    writeTitles(titles);
    setState("not_saved");
  }

  if (state === "unknown") return null;
  if (state === "unsupported") {
    return (
      <div className="flex flex-col items-start gap-1">
        <Button variant="outline" size="sm" disabled aria-describedby={`${lessonId}-offline-why`}>
          <Download aria-hidden="true" />
          {ne.offline.save}
        </Button>
        <p id={`${lessonId}-offline-why`} className="text-xs text-ink-muted">{ne.offline.unsupported}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1" data-testid="save-offline" data-state={state}>
      {state === "saved" ? (
        <Button variant="outline" size="sm" onClick={remove}>
          <Trash2 aria-hidden="true" />
          {ne.offline.remove}
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={save} disabled={state === "saving"} aria-busy={state === "saving" || undefined}>
          <Download aria-hidden="true" />
          {ne.offline.save}
        </Button>
      )}
      <p className="text-xs text-ink-muted" aria-live="polite">
        {state === "saved" ? ne.offline.saved : state === "error" ? ne.offline.saveError : ne.offline.saveHint}
      </p>
    </div>
  );
}

/** The learner's saved lessons (for the offline page). */
export function SavedLessonsList() {
  const [items, setItems] = useState<{ url: string; title: string }[] | null>(null);
  useEffect(() => {
    if (!cachesAvailable()) {
      queueMicrotask(() => setItems([]));
      return;
    }
    void caches
      .has(SAVED_CACHE)
      .then(async (exists) => (exists ? (await caches.open(SAVED_CACHE)).keys() : []))
      .then((keys) => {
        const titles = readTitles();
        setItems(
          keys
            .map((k) => new URL(k.url).pathname)
            .filter((p) => p.startsWith("/study/lessons/"))
            .map((p) => ({ url: p, title: titles[p] ?? p })),
        );
      });
  }, []);
  if (items === null) return null;
  if (!items.length) return <p className="text-ink-muted">{ne.offline.noneSaved}</p>;
  return (
    <ul className="flex flex-col gap-2" data-testid="saved-lessons">
      {items.map((i) => (
        <li key={i.url}>
          {/* A full page load (not client navigation), so the service worker can answer it offline. */}
          <a href={i.url} className="font-medium text-accent underline underline-offset-4">
            {i.title}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Reload the current address (the network is tried again). */
export function RetryButton() {
  return (
    <Button variant="primary" onClick={() => window.location.reload()}>
      <RotateCw aria-hidden="true" />
      {ne.offline.retry}
    </Button>
  );
}
