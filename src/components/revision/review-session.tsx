"use client";

import { BookMarked, PartyPopper, Play, RotateCcw } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useEffect, useReducer, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MixedText } from "@/components/ui/lang";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress";
import { RATINGS, currentCardId, isFinished, sessionReducer, startSession, summarize, type Rating } from "@/domain/revision/flashcard-session";
import { intervalParts } from "@/domain/revision/scheduler";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { toDevanagariDigits } from "@/lib/numbers";
import { newEventId, sendOrQueue } from "@/lib/write-queue";

type Grade = 1 | 2 | 3 | 4;
interface CardView {
  cardId: string;
  itemType: "vocabulary" | "question";
  direction: "ko_ne" | "ne_ko" | "none";
  isNew: boolean;
  fromMistake: boolean;
  next: Record<Grade, number>;
  vocabulary: { hangul: string; meaningNe: string; exampleKo: string | null; exampleNe: string | null; source: { documentId: string; pageFrom: number } | null } | null;
  question: {
    section: "reading" | "listening";
    stemKo: string;
    passageKo: string | null;
    transcriptKo: string | null;
    stemNe: string | null;
    options: { position: number; textKo: string | null; textNe: string | null }[];
    correctOption: number;
    explanationNe: string;
  } | null;
}
interface Queue {
  cards: CardView[];
  dueTotal: number;
  introducedNow: number;
  serverNow: number;
}

export interface ReviewActions {
  start: (input: { includeNew?: boolean }) => Promise<Queue | null>;
  rate: (input: { cardId: string; rating: Grade; responseMs: number | null; eventId: string }) => Promise<{ ok: true; due: number; next: Record<Grade, number> } | { ok: false; retry?: true }>;
}

const GRADE_OF: Record<Rating, Grade> = { again: 1, hard: 2, good: 3, easy: 4 };
const ratingStyle: Record<Rating, string> = {
  again: "border-danger/40 hover:bg-danger-soft",
  hard: "border-warning/40 hover:bg-warning-soft",
  good: "border-accent/40 hover:bg-accent-soft",
  easy: "border-success/40 hover:bg-success-soft",
};
const OPTION_MARKS = ["①", "②", "③", "④"];

function intervalLabel(from: number, due: number): string {
  const { unit, n } = intervalParts(from, due);
  return fill(ne.review.interval[unit], { n });
}

/** A real spaced-repetition session: every rating is saved and reschedules the card. */
export function ReviewSession({ stats, actions }: { stats: { due: number; newRemaining: number; waiting: number }; actions: ReviewActions }) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [cards, setCards] = useState<Map<string, CardView>>(new Map());
  const [state, dispatch] = useReducer(sessionReducer, [] as string[], startSession);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const shownAt = useRef(0);
  const revealRef = useRef<HTMLButtonElement>(null);
  const firstRatingRef = useRef<HTMLButtonElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  const id = currentCardId(state);
  const card = id ? (cards.get(id) ?? null) : null;
  const finished = queue !== null && isFinished(state);

  useEffect(() => {
    if (!queue) return;
    if (finished) doneRef.current?.focus();
    else if (state.revealed) firstRatingRef.current?.focus();
    else revealRef.current?.focus();
  }, [queue, finished, state.revealed, state.position]);

  async function begin() {
    setLoading(true);
    setError(null);
    const q = await actions.start({ includeNew: true });
    setLoading(false);
    if (!q) return setError(ne.review.error);
    setQueue(q);
    setCards(new Map(q.cards.map((c) => [c.cardId, c])));
    dispatch({ type: "restart", cardIds: q.cards.map((c) => c.cardId) });
    shownAt.current = 0;
  }

  async function rate(rating: Rating) {
    if (!card || !state.revealed) return;
    const responseMs = shownAt.current ? Math.max(0, performance.now() - shownAt.current) : null;
    dispatch({ type: "rate", rating });
    const payload = { cardId: card.cardId, rating: GRADE_OF[rating], responseMs: responseMs === null ? null : Math.round(responseMs), eventId: newEventId() };
    // Offline (or a lost reply): the rating waits in this browser's outbox and is sent once.
    const out = await sendOrQueue("review_rating", payload, () => actions.rate(payload));
    if (out.status === "queued") return setCards((m) => new Map(m).set(card.cardId, { ...card, isNew: false }));
    if (out.status === "failed" || !out.result.ok) return setError(ne.review.saveError);
    const { next } = out.result;
    // A requeued card ("again") shows fresh intervals the next time it comes up.
    setCards((m) => new Map(m).set(card.cardId, { ...card, isNew: false, next }));
  }

  useEffect(() => {
    if (!queue || finished) return;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!state.revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        dispatch({ type: "reveal" });
      } else if (state.revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        void rate(RATINGS[Number(e.key) - 1]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (card && !state.revealed) shownAt.current = performance.now();
  }, [card, state.revealed]);

  if (!queue) {
    const nothing = stats.due === 0 && (stats.newRemaining === 0 || stats.waiting === 0);
    return (
      <div className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]" data-testid="review-start">
        <ul className="flex flex-wrap gap-2">
          <li><Badge tone="accent">{fill(ne.review.dueCount, { n: stats.due })}</Badge></li>
          <li><Badge tone="neutral">{fill(ne.review.newCount, { n: Math.min(stats.newRemaining, stats.waiting) })}</Badge></li>
        </ul>
        <p className="text-ink-muted">{nothing ? ne.review.nothingToday : ne.review.startBody}</p>
        <Button size="lg" className="self-start" onClick={begin} disabled={loading || nothing} aria-describedby={nothing ? "review-nothing" : undefined} aria-busy={loading || undefined}>
          <Play aria-hidden="true" />
          {ne.review.start}
        </Button>
        {nothing ? <p id="review-nothing" className="text-sm text-ink-muted">{ne.review.nothingReason}</p> : null}
        {error ? <Notice tone="danger" role="alert">{error}</Notice> : null}
      </div>
    );
  }

  if (finished || !card) {
    const summary = summarize(state);
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8" data-testid="review-done">
        <PartyPopper aria-hidden="true" className="size-10 text-warm" />
        <h2 ref={doneRef} tabIndex={-1} className="text-2xl font-bold">
          {queue.cards.length ? ne.flashcards.doneTitle : ne.review.emptySession}
        </h2>
        {queue.cards.length ? (
          <>
            <p className="text-ink-muted">{fill(ne.flashcards.doneBody, { total: summary.total })}</p>
            <ul className="flex flex-wrap gap-3 text-sm">
              <li className="rounded-full bg-success-soft px-3 py-1 font-medium text-success">{fill(ne.flashcards.summaryKnown, { n: summary.known })}</li>
              <li className="rounded-full bg-warning-soft px-3 py-1 font-medium text-warning">{fill(ne.flashcards.summaryAgain, { n: summary.neededAgain })}</li>
            </ul>
            <p className="text-sm text-ink-muted">{ne.review.savedNote}</p>
          </>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Button onClick={begin}>
            <RotateCcw aria-hidden="true" />
            {ne.review.checkAgain}
          </Button>
          <Link href="/revision" className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-4 font-medium text-accent hover:bg-surface-sunken">
            {ne.review.backToHub}
          </Link>
        </div>
      </div>
    );
  }

  const v = card.vocabulary;
  const q = card.question;
  const reverse = card.direction === "ne_ko";
  return (
    <div className="flex flex-col gap-5" data-testid="review-card" data-item={card.itemType} data-direction={card.direction}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-sm text-ink-muted">
          <span>{fill(ne.flashcards.progress, { n: state.position + 1, total: state.queue.length })}</span>
          <span className="hidden sm:inline">{ne.flashcards.keyboardHint}</span>
        </div>
        <ProgressBar value={(state.position / state.queue.length) * 100} label={ne.review.progressLabel} valueText={fill(ne.flashcards.progress, { n: state.position + 1, total: state.queue.length })} />
      </div>

      <article className="flex min-h-64 flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8" aria-live="polite">
        <div className="flex flex-wrap gap-2">
          {card.isNew ? <Badge tone="accent">{ne.review.newBadge}</Badge> : null}
          {card.fromMistake ? <Badge tone="danger">{ne.review.mistakeBadge}</Badge> : null}
          {v ? <Badge tone="neutral">{reverse ? ne.flashcards.dirNeKo : ne.flashcards.dirKoNe}</Badge> : null}
        </div>

        {v ? (
          <>
            <p className="text-sm text-ink-muted">{reverse ? ne.flashcards.promptReverse : ne.flashcards.prompt}</p>
            {reverse ? <p className="text-3xl font-semibold">{v.meaningNe}</p> : <p lang="ko" className="text-5xl font-bold tracking-tight">{v.hangul}</p>}
          </>
        ) : q ? (
          <>
            <p lang="ko" className="text-lg font-semibold">{q.stemKo}</p>
            {q.passageKo ? <p lang="ko" className="whitespace-pre-line rounded-lg bg-surface-sunken p-3 text-lg">{q.passageKo}</p> : null}
            {q.section === "listening" && q.transcriptKo ? <p className="text-sm text-ink-muted">{ne.review.listeningNote}</p> : null}
            <ol className="grid gap-2">
              {q.options.map((o) => (
                <li key={o.position} className={cn("flex items-start gap-2 rounded-lg border px-3 py-2", state.revealed && o.position === q.correctOption ? "border-success bg-success-soft" : "border-line")}>
                  <span aria-hidden="true" className="font-bold text-ink-muted">{OPTION_MARKS[o.position - 1]}</span>
                  <span className="flex flex-col">
                    <span lang="ko">{o.textKo}</span>
                    {state.revealed && o.textNe ? <span className="text-sm text-ink-muted">{o.textNe}</span> : null}
                    {state.revealed && o.position === q.correctOption ? <span className="text-xs font-semibold text-success">{ne.results.rightAnswer}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        {state.revealed ? (
          <div className="flex flex-col gap-3 border-t border-line pt-5" data-testid="review-answer">
            {v ? (
              <>
                {reverse ? <p lang="ko" className="text-4xl font-bold">{v.hangul}</p> : <p className="text-2xl font-semibold">{v.meaningNe}</p>}
                {v.exampleKo ? (
                  <p className="flex flex-col">
                    <span lang="ko" className="text-lg">{v.exampleKo}</span>
                    {v.exampleNe ? <span className="text-ink-muted">{v.exampleNe}</span> : null}
                  </p>
                ) : null}
                {v.source ? (
                  <Link href={`/studio/sources/${v.source.documentId}/pages/${v.source.pageFrom}` as Route} className="inline-flex items-center gap-1.5 text-xs text-ink-muted underline underline-offset-2">
                    <BookMarked aria-hidden="true" className="size-3.5" />
                    {fill(ne.studio.pageRef, { n: v.source.pageFrom })}
                  </Link>
                ) : null}
              </>
            ) : q ? (
              <>
                {q.stemNe ? <p className="text-sm">{q.stemNe}</p> : null}
                <p><MixedText text={q.explanationNe} /></p>
                {q.transcriptKo ? (
                  <p className="text-sm">
                    <span className="font-medium">{ne.runner.transcript}: </span>
                    <span lang="ko" className="whitespace-pre-line">{q.transcriptKo}</span>
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}
      </article>

      {!state.revealed ? (
        <Button ref={revealRef} size="lg" onClick={() => dispatch({ type: "reveal" })} className="self-center">
          {ne.flashcards.reveal}
        </Button>
      ) : (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-center font-medium">{ne.flashcards.rateLabel}</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {RATINGS.map((r, i) => (
              <button
                key={r}
                ref={i === 0 ? firstRatingRef : undefined}
                type="button"
                onClick={() => void rate(r)}
                className={cn("flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] border-2 bg-surface px-3 py-2 font-semibold transition-colors", ratingStyle[r])}
              >
                <span>{`${toDevanagariDigits(i + 1)} · ${ne.flashcards[r]}`}</span>
                <span className="text-xs font-normal text-ink-muted">{intervalLabel(queue.serverNow, card.next[GRADE_OF[r]])}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
