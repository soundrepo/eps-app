"use client";

import { ArrowLeftRight, Eye, PartyPopper, RotateCcw } from "lucide-react";
import { useEffect, useReducer, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { RadioCards } from "@/components/ui/radio-cards";
import {
  RATINGS,
  currentCardId,
  isFinished,
  sessionReducer,
  startSession,
  summarize,
  type Rating,
} from "@/domain/revision/flashcard-session";
import type { VocabItemView } from "@/domain/views/content";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";

type Direction = "ko_ne" | "ne_ko";

const ratingCopy: Record<Rating, { label: string; className: string }> = {
  again: { label: ne.flashcards.again, className: "border-danger/40 hover:bg-danger-soft" },
  hard: { label: ne.flashcards.hard, className: "border-warning/40 hover:bg-warning-soft" },
  good: { label: ne.flashcards.good, className: "border-accent/40 hover:bg-accent-soft" },
  easy: { label: ne.flashcards.easy, className: "border-success/40 hover:bg-success-soft" },
};

/**
 * A flashcard session over the given cards. Keyboard: Space/Enter reveals, 1–4 rates.
 * Ratings stay in this page (demo); Phase 8 feeds them to the FSRS scheduler.
 */
export function FlashcardSession({ cards }: { cards: readonly VocabItemView[] }) {
  const [direction, setDirection] = useState<Direction>("ko_ne");
  const [started, setStarted] = useState(false);
  const [state, dispatch] = useReducer(sessionReducer, cards.map((c) => c.id), startSession);
  const revealRef = useRef<HTMLButtonElement>(null);
  const firstRatingRef = useRef<HTMLButtonElement>(null);
  const restartRef = useRef<HTMLButtonElement>(null);

  const id = currentCardId(state);
  const card = id ? cards.find((c) => c.id === id) ?? null : null;
  const finished = isFinished(state);
  const distinctSeen = Object.keys(state.ratings).length;

  // Move focus to the next meaningful control so keyboard users never lose their place.
  useEffect(() => {
    if (!started) return;
    if (finished) restartRef.current?.focus();
    else if (state.revealed) firstRatingRef.current?.focus();
    else revealRef.current?.focus();
  }, [started, finished, state.revealed, state.position]);

  useEffect(() => {
    if (!started || finished) return;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!state.revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        dispatch({ type: "reveal" });
      } else if (state.revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        dispatch({ type: "rate", rating: RATINGS[Number(e.key) - 1] });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, finished, state.revealed]);

  if (!started) {
    return (
      <div className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 font-medium">{ne.flashcards.directionLabel}</legend>
          <RadioCards
            label={ne.flashcards.directionLabel}
            value={direction}
            onValueChange={setDirection}
            options={[
              { value: "ko_ne", label: ne.flashcards.dirKoNe },
              { value: "ne_ko", label: ne.flashcards.dirNeKo },
            ]}
            className="sm:grid-cols-2"
          />
        </fieldset>
        <p className="text-sm text-ink-muted">{fill(ne.flashcards.cardsInSession, { n: cards.length })}</p>
        <Button size="lg" className="self-start" onClick={() => setStarted(true)}>
          {ne.flashcards.start}
        </Button>
      </div>
    );
  }

  if (finished || !card) {
    const summary = summarize(state);
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
        <PartyPopper aria-hidden="true" className="size-10 text-warm" />
        <h2 className="text-2xl font-bold">{ne.flashcards.doneTitle}</h2>
        <p className="text-ink-muted">{fill(ne.flashcards.doneBody, { total: summary.total })}</p>
        <ul className="flex flex-wrap gap-3 text-sm">
          <li className="rounded-full bg-success-soft px-3 py-1 font-medium text-success">
            {fill(ne.flashcards.summaryKnown, { n: summary.known })}
          </li>
          <li className="rounded-full bg-warning-soft px-3 py-1 font-medium text-warning">
            {fill(ne.flashcards.summaryAgain, { n: summary.neededAgain })}
          </li>
        </ul>
        <div className="flex flex-wrap gap-3">
          <Button ref={restartRef} onClick={() => dispatch({ type: "restart", cardIds: cards.map((c) => c.id) })}>
            <RotateCcw aria-hidden="true" />
            {ne.flashcards.restart}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              dispatch({ type: "restart", cardIds: cards.map((c) => c.id) });
              setStarted(false);
            }}
          >
            <ArrowLeftRight aria-hidden="true" />
            {ne.flashcards.changeDirection}
          </Button>
        </div>
      </div>
    );
  }

  const front = direction === "ko_ne" ? { text: card.hangul, lang: "ko" } : { text: card.meaningNe, lang: "ne" };
  const back = direction === "ko_ne" ? { text: card.meaningNe, lang: "ne" } : { text: card.hangul, lang: "ko" };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-sm text-ink-muted">
          <span>{fill(ne.flashcards.progress, { n: state.position + 1, total: state.queue.length })}</span>
          <span className="hidden sm:inline">{ne.flashcards.keyboardHint}</span>
        </div>
        <ProgressBar
          value={(distinctSeen / cards.length) * 100}
          label={ne.flashcards.title}
          valueText={fill(ne.flashcards.progress, { n: state.position + 1, total: state.queue.length })}
        />
      </div>

      <section
        aria-live="polite"
        aria-label={ne.flashcards.title}
        className="flex min-h-72 flex-col items-center justify-center gap-4 rounded-[calc(var(--radius-card)+0.25rem)] border border-line bg-surface p-8 text-center shadow-[var(--shadow-card)]"
      >
        <p className="text-sm font-medium text-ink-muted">
          {direction === "ko_ne" ? ne.flashcards.prompt : ne.flashcards.promptReverse}
        </p>
        <p lang={front.lang} className={cn("font-bold tracking-tight", front.lang === "ko" ? "text-5xl leading-tight" : "text-3xl leading-snug")}>
          {front.text}
        </p>
        {state.revealed ? (
          <div className="flex animate-rise-in flex-col items-center gap-3 border-t border-line pt-4">
            <p lang={back.lang} className={cn("font-semibold text-accent", back.lang === "ko" ? "text-4xl leading-tight" : "text-2xl leading-snug")}>
              {back.text}
            </p>
            {card.exampleKo ? (
              <p className="max-w-md text-sm text-ink-muted">
                <span lang="ko" className="text-base text-ink">
                  {card.exampleKo}
                </span>
                <br />
                {card.exampleNe}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {state.revealed ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">{ne.flashcards.rateLabel}</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {RATINGS.map((rating, i) => (
              <button
                key={rating}
                ref={i === 0 ? firstRatingRef : undefined}
                type="button"
                onClick={() => dispatch({ type: "rate", rating })}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center rounded-[var(--radius-control)] border-2 bg-surface px-3 py-2 font-semibold transition-colors",
                  ratingCopy[rating].className,
                )}
              >
                <span>
                  <kbd className="mr-1.5 rounded border border-line px-1.5 text-xs text-ink-muted">{i + 1}</kbd>
                  {ratingCopy[rating].label}
                </span>
                {rating === "again" ? <span className="text-xs font-normal text-ink-muted">{ne.flashcards.againHint}</span> : null}
              </button>
            ))}
          </div>
        </fieldset>
      ) : (
        <Button ref={revealRef} size="lg" className="w-full sm:w-auto sm:self-center" onClick={() => dispatch({ type: "reveal" })}>
          <Eye aria-hidden="true" />
          {ne.flashcards.reveal}
        </Button>
      )}
    </div>
  );
}
