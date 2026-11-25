"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PronunciationItem } from "@/domain/hangul/pronunciation";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";

/** "How is this word said?" — the standard pronunciation is shown in brackets, as in dictionaries. */
export function PronunciationQuiz({ items }: { items: PronunciationItem[] }) {
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  if (!started) {
    return <Button onClick={() => setStarted(true)}>{ne.pronunciation.quizStart}</Button>;
  }
  if (index >= items.length) {
    return (
      <p role="status" className="text-lg font-semibold" data-testid="pron-done">
        {fill(ne.games.score, { n: score, total: items.length })}
      </p>
    );
  }
  const item = items[index];
  return (
    <div className="flex flex-col gap-4" data-testid="pron-quiz">
      <p className="text-sm text-ink-muted">{fill(ne.games.progress, { n: index + 1, total: items.length })}</p>
      <p lang="ko" className="text-4xl font-bold">{item.word}</p>
      <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={ne.games.optionsLabel}>
        {item.options.map((o) => (
          <button
            key={o}
            type="button"
            lang="ko"
            aria-pressed={picked === o}
            onClick={() => {
              if (picked) return;
              setPicked(o);
              if (o === item.answer) setScore((s) => s + 1);
            }}
            className={cn(
              "min-h-12 rounded-[var(--radius-control)] border-2 px-3 text-xl",
              !picked && "border-line hover:border-line-strong",
              picked && o === item.answer && "border-success bg-success-soft",
              picked === o && o !== item.answer && "border-danger bg-danger-soft",
            )}
          >
            [{o}]
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {picked ? (
          <p className={cn("flex items-center gap-2 font-medium", picked === item.answer ? "text-success" : "text-danger")}>
            {picked === item.answer ? <CheckCircle2 aria-hidden="true" className="size-5" /> : <XCircle aria-hidden="true" className="size-5" />}
            {picked === item.answer ? ne.games.right : fill(ne.games.wrong, { answer: `[${item.answer}]` })} · {ne.pronunciation.rules[item.rule].title}
          </p>
        ) : null}
      </div>
      {picked ? (
        <Button
          className="self-start"
          autoFocus
          onClick={() => {
            setIndex(index + 1);
            setPicked(null);
          }}
        >
          {index + 1 >= items.length ? ne.games.finish : ne.games.next}
        </Button>
      ) : null}
    </div>
  );
}
