"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { useState, useTransition } from "react";
import { toggleBookmarkAction } from "@/app/(shell)/revision/actions";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";

/** Bookmark toggle for a word or question (optimistic; rolls back if saving fails). */
export function BookmarkButton({ type, id, initial, label }: { type: "vocabulary" | "question"; id: string; initial: boolean; label: string }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? ne.lists.unbookmark : ne.lists.bookmark}: ${label}`}
      title={on ? ne.lists.unbookmark : ne.lists.bookmark}
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() =>
        start(async () => {
          setOn(!on);
          const res = await toggleBookmarkAction({ type, id });
          if (!res.ok) setOn(on);
          else setOn(res.bookmarked);
        })
      }
      className={cn("grid size-10 shrink-0 place-items-center rounded-lg hover:bg-surface-sunken", on ? "text-warm" : "text-ink-muted")}
      data-testid="bookmark-toggle"
    >
      {on ? <BookmarkCheck aria-hidden="true" className="size-5" /> : <Bookmark aria-hidden="true" className="size-5" />}
    </button>
  );
}
