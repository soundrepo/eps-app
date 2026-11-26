"use client";

import { Bookmark, BookmarkCheck, CheckCircle2, ChevronLeft, ChevronRight, Clock, XCircle } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MixedText } from "@/components/ui/lang";
import { ConfirmDialog } from "@/components/ui/dialog";
import { formatCountdown, remainingMs } from "@/domain/exam/timer";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { toDevanagariDigits } from "@/lib/numbers";
import { ListeningPlayer } from "./listening-player";

/* View-model types mirrored from the server (kept structural so this file stays client-only). */
interface Feedback {
  correctOption: number;
  isCorrect: boolean;
  explanationNe: string;
  stemNe: string | null;
  transcriptKo: string | null;
}
interface ItemView {
  id: string;
  position: number;
  sectionId: string;
  question: {
    id: string;
    section: "reading" | "listening";
    stemKo: string;
    passageKo: string | null;
    imageAssetId: string | null;
    audioAssetId: string | null;
    audioStartMs: number | null;
    audioEndMs: number | null;
    options: { position: number; textKo: string | null; imageAssetId: string | null }[];
  };
  selectedOption: number | null;
  marked: boolean;
  audioPlays: number;
  feedback: Feedback | null;
}
export interface RunnerView {
  id: string;
  mode: "exam" | "practice";
  status: "in_progress" | "submitted" | "abandoned";
  nameNe: string;
  rules: { allowBackNav: boolean; allowSectionReturn: boolean; showPalette: boolean; listeningPlayLimit: number };
  sections: { id: string; section: "reading" | "listening"; status: string; deadlineAt: number | null; durationSec: number }[];
  activeSectionId: string | null;
  items: ItemView[];
  serverNow: number;
}

type SaveOutcome = { accepted: true; feedback: Feedback | null } | { accepted: false; reason: string };

export interface RunnerActions {
  state: (attemptId: string) => Promise<RunnerView | null>;
  save: (input: unknown) => Promise<SaveOutcome>;
  audio: (input: unknown) => Promise<{ allowed: boolean; plays: number; limit: number }>;
  finishSection: (attemptId: string, sectionId: string) => Promise<RunnerView | null>;
}

const OPTION_MARKS = ["①", "②", "③", "④"];
const sectionLabel = (s: "reading" | "listening") => (s === "reading" ? ne.exam.sectionReading : ne.exam.sectionListening);

export function ExamRunner({ initial, actions }: { initial: RunnerView; actions: RunnerActions }) {
  const router = useRouter();
  const [view, setView] = useState<RunnerView>(initial);
  /** Estimated server time, ticking twice a second. */
  const [nowTick, setNowTick] = useState(initial.serverNow);
  const offsetRef = useRef<number | null>(null);
  const pendingServerNow = useRef<number | null>(initial.serverNow);
  const [index, setIndex] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const seqs = useRef(new Map<string, number>());
  const shownAt = useRef(0);
  const refreshing = useRef(false);

  const resultsHref = `/exam/results/${view.id}` as Route;
  const section = view.sections.find((s) => s.id === view.activeSectionId) ?? null;
  const items = useMemo(() => view.items.filter((i) => i.sectionId === view.activeSectionId), [view]);
  const item = items[Math.min(index, Math.max(0, items.length - 1))];
  const answered = items.filter((i) => i.selectedOption !== null).length;
  const remaining = section?.deadlineAt ? remainingMs(section.deadlineAt, nowTick) : 0;
  const isLastSection = section ? !view.sections.some((s) => s.status === "pending") : true;

  useEffect(() => {
    if (view.status !== "in_progress") router.replace(resultsHref);
  }, [view.status, router, resultsHref]);

  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const next = await actions.state(view.id);
      if (next) {
        pendingServerNow.current = next.serverNow;
        setView(next);
        if (next.activeSectionId !== view.activeSectionId) setIndex(0);
      }
    } finally {
      refreshing.current = false;
    }
  }, [actions, view.id, view.activeSectionId]);

  // Countdown: the server's clock is measured once per fresh view (offset), then the display ticks
  // from the stored deadline — never by counting down, which drifts in background tabs and sleep.
  useEffect(() => {
    const tick = () => {
      if (pendingServerNow.current !== null) {
        offsetRef.current = pendingServerNow.current - Date.now();
        pendingServerNow.current = null;
      }
      if (shownAt.current === 0) shownAt.current = Date.now();
      setNowTick(Date.now() + (offsetRef.current ?? 0));
    };
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, []);
  // When time is up, wait out the save grace, then let the server close the section.
  useEffect(() => {
    if (view.status !== "in_progress" || !section?.deadlineAt || remaining > 0) return;
    const t = setTimeout(() => void refresh(), 6_000);
    return () => clearTimeout(t);
  }, [remaining, section?.deadlineAt, view.status, refresh]);

  const patchItem = (id: string, patch: Partial<ItemView>) => setView((v) => ({ ...v, items: v.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));

  const save = useCallback(
    async (target: ItemView, patch: { selectedOption?: number | null; marked?: boolean }) => {
      // Time-based and strictly increasing, so saves made after a reload still beat older ones
      // that arrive late (the server keeps the highest sequence it has seen per item).
      const seq = Math.max(Date.now(), (seqs.current.get(target.id) ?? 0) + 1);
      seqs.current.set(target.id, seq);
      const spentMs = Math.max(0, Date.now() - shownAt.current);
      shownAt.current = Date.now();
      patchItem(target.id, patch);
      const res = await actions.save({ attemptId: view.id, itemId: target.id, seq, spentMs, ...patch });
      if (res.accepted) {
        if (res.feedback) patchItem(target.id, { feedback: res.feedback });
        setNotice(null);
      } else if (res.reason === "closed" || res.reason === "locked") {
        setNotice(res.reason === "closed" ? ne.runner.closed : ne.runner.locked);
        void refresh();
      }
    },
    [actions, view.id, refresh],
  );

  const choose = useCallback(
    (option: number) => {
      if (!item || view.status !== "in_progress") return;
      if (view.mode === "practice" && item.feedback) return;
      void save(item, { selectedOption: option });
    },
    [item, view.status, view.mode, save],
  );

  const go = useCallback(
    (to: number) => {
      if (to < 0 || to >= items.length) return;
      if (to < index && !view.rules.allowBackNav) return;
      shownAt.current = Date.now();
      setIndex(to);
    },
    [items.length, index, view.rules.allowBackNav],
  );

  // Keyboard: 1–4 choose, ←/→ move, M marks. Ignored while typing in a field or a dialog is open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (e.altKey || e.ctrlKey || e.metaKey || target?.closest("input[type=text], textarea, [role=dialog], [role=alertdialog]")) return;
      if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        choose(Number(e.key));
      } else if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key.toLowerCase() === "m" && item) void save(item, { marked: !item.marked });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, go, index, item, save]);

  async function finish() {
    if (!section) return;
    const next = await actions.finishSection(view.id, section.id);
    if (!next || next.status !== "in_progress") {
      router.replace(resultsHref);
      return;
    }
    pendingServerNow.current = next.serverNow;
    setView(next);
    setIndex(0);
  }

  if (!section || !item) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center p-6" aria-live="polite">
        <p className="text-ink-muted">{ne.runner.finishing}</p>
      </div>
    );
  }

  const lowTime = remaining > 0 && remaining <= 5 * 60_000;
  const q = item.question;
  const unanswered = items.length - answered;

  return (
    <div className="flex min-h-dvh flex-col" data-testid="exam-runner" data-section={section.section} data-mode={view.mode}>
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-col">
            <p className="truncate text-sm text-ink-muted">{view.nameNe}</p>
            <p className="flex items-center gap-2 font-semibold">
              <Badge tone="accent">{sectionLabel(section.section)}</Badge>
              {fill(ne.runner.questionOf, { n: index + 1, total: items.length })}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm text-ink-muted" data-testid="answered-count">
              {fill(ne.runner.answered, { n: answered, total: items.length })}
            </p>
            <p
              role="timer"
              aria-label={ne.runner.timeLeft}
              className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-lg font-bold tabular-nums", lowTime ? "bg-danger-soft text-danger" : "bg-surface-sunken")}
              data-testid="countdown"
            >
              <Clock aria-hidden="true" className="size-4" />
              {toDevanagariDigits(formatCountdown(remaining))}
            </p>
          </div>
        </div>
        {remaining === 0 ? (
          <p role="status" className="bg-warning-soft px-4 py-2 text-center text-sm font-medium">
            {ne.runner.timeUp}
          </p>
        ) : null}
      </header>

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <main className="flex flex-col gap-5" aria-labelledby={`q-${item.id}`}>
          <h1 id={`q-${item.id}`} className="sr-only">
            {fill(ne.runner.questionNumber, { n: item.position })}
          </h1>
          <fieldset className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
            <legend className="sr-only">{fill(ne.runner.questionNumber, { n: item.position })}</legend>
            <p className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-ink" aria-hidden="true">
                {toDevanagariDigits(item.position)}
              </span>
              <span lang="ko" className="text-lg font-semibold leading-relaxed" data-testid="stem">
                {q.stemKo}
              </span>
            </p>
            {q.passageKo ? (
              <div lang="ko" className="whitespace-pre-line rounded-[var(--radius-control)] border border-line bg-canvas p-4 text-lg leading-loose">
                {q.passageKo}
              </div>
            ) : null}
            {q.imageAssetId ? (
              // eslint-disable-next-line @next/next/no-img-element -- local, id-served media
              <img src={`/api/media/${q.imageAssetId}`} alt={ne.runner.questionImage} className="max-h-80 w-auto self-center rounded-lg" />
            ) : null}
            {q.section === "listening" && q.audioAssetId ? (
              <ListeningPlayer
                key={item.id}
                src={`/api/media/${q.audioAssetId}`}
                startMs={q.audioStartMs}
                endMs={q.audioEndMs}
                initialPlays={item.audioPlays}
                limit={view.rules.listeningPlayLimit}
                onEvent={(event) => actions.audio({ attemptId: view.id, itemId: item.id, event })}
              />
            ) : null}
            <div className="grid gap-3" role="radiogroup" aria-label={ne.runner.options}>
              {q.options.map((o) => {
                const selected = item.selectedOption === o.position;
                const fb = item.feedback;
                const isAnswer = fb?.correctOption === o.position;
                return (
                  <label
                    key={o.position}
                    className={cn(
                      "flex min-h-14 cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border-2 px-4 py-3 transition-colors",
                      selected ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong",
                      fb && isAnswer && "border-success bg-success-soft",
                      fb && selected && !fb.isCorrect && "border-danger bg-danger-soft",
                    )}
                  >
                    <input
                      type="radio"
                      name={`answer-${item.id}`}
                      value={o.position}
                      checked={selected}
                      onChange={() => choose(o.position)}
                      disabled={view.mode === "practice" && !!fb}
                      aria-describedby={view.mode === "practice" && fb ? `fb-${item.id}` : undefined}
                      className="size-5 accent-[var(--accent)]"
                    />
                    <span aria-hidden="true" className="text-lg font-bold text-ink-muted">
                      {OPTION_MARKS[o.position - 1]}
                    </span>
                    {o.textKo ? (
                      <span lang="ko" className="text-lg">
                        {o.textKo}
                      </span>
                    ) : null}
                    {o.imageAssetId ? (
                      // eslint-disable-next-line @next/next/no-img-element -- local, id-served media
                      <img src={`/api/media/${o.imageAssetId}`} alt={fill(ne.runner.optionImage, { n: o.position })} className="max-h-24 w-auto rounded" />
                    ) : null}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {view.mode === "practice" && item.feedback ? (
            <section id={`fb-${item.id}`} aria-live="polite" className={cn("flex flex-col gap-2 rounded-[var(--radius-card)] border p-5", item.feedback.isCorrect ? "border-success/40 bg-success-soft" : "border-danger/40 bg-danger-soft")} data-testid="practice-feedback">
              <p className="flex items-center gap-2 font-semibold">
                {item.feedback.isCorrect ? <CheckCircle2 aria-hidden="true" className="size-5 text-success" /> : <XCircle aria-hidden="true" className="size-5 text-danger" />}
                {item.feedback.isCorrect ? ne.runner.correct : fill(ne.runner.incorrect, { n: item.feedback.correctOption })}
              </p>
              {item.feedback.stemNe ? <p className="text-sm">{item.feedback.stemNe}</p> : null}
              <p><MixedText text={item.feedback.explanationNe} /></p>
              {item.feedback.transcriptKo ? (
                <p className="text-sm">
                  <span className="font-medium">{ne.runner.transcript}: </span>
                  <span lang="ko" className="whitespace-pre-line">{item.feedback.transcriptKo}</span>
                </p>
              ) : null}
            </section>
          ) : null}

          {notice ? (
            <p role="alert" className="text-sm font-medium text-danger">
              {notice}
            </p>
          ) : null}

          <nav aria-label={ne.runner.navLabel} className="flex flex-wrap items-center justify-between gap-3">
            <Button type="button" variant="outline" onClick={() => go(index - 1)} disabled={index === 0 || !view.rules.allowBackNav} aria-describedby={`${item.id}-navhint`}>
              <ChevronLeft aria-hidden="true" />
              {ne.runner.prev}
            </Button>
            <Button type="button" variant={item.marked ? "secondary" : "ghost"} aria-pressed={item.marked} onClick={() => void save(item, { marked: !item.marked })}>
              {item.marked ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
              {item.marked ? ne.runner.marked : ne.runner.mark}
            </Button>
            {index < items.length - 1 ? (
              <Button type="button" onClick={() => go(index + 1)}>
                {ne.runner.next}
                <ChevronRight aria-hidden="true" />
              </Button>
            ) : (
              <FinishButton isLast={isLastSection} unanswered={unanswered} onConfirm={finish} />
            )}
          </nav>
          <p id={`${item.id}-navhint`} className="text-xs text-ink-muted">
            {index === 0 ? ne.runner.firstQuestion : view.rules.allowBackNav ? ne.runner.keysHint : ne.runner.noBack}
          </p>
        </main>

        <aside aria-labelledby="palette-title" className="flex flex-col gap-4">
          <details className="group rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:open:block" open>
            <summary id="palette-title" className="cursor-pointer font-semibold">
              {fill(ne.runner.palette, { section: sectionLabel(section.section) })}
            </summary>
            <ol className="mt-3 grid grid-cols-5 gap-2" data-testid="palette">
              {items.map((it, i) => (
                <li key={it.id}>
                  <button
                    type="button"
                    onClick={() => go(i)}
                    disabled={i < index && !view.rules.allowBackNav}
                    aria-describedby={i < index && !view.rules.allowBackNav ? `${item.id}-navhint` : undefined}
                    aria-current={i === index ? "step" : undefined}
                    aria-label={fill(ne.runner.paletteItem, {
                      n: it.position,
                      state: it.selectedOption !== null ? ne.runner.stateAnswered : ne.runner.stateEmpty,
                      mark: it.marked ? ne.runner.stateMarked : "",
                    })}
                    className={cn(
                      "relative grid h-10 w-full place-items-center rounded-lg border text-sm font-semibold tabular-nums",
                      it.selectedOption !== null ? "border-accent bg-accent text-accent-ink" : "border-line-strong bg-surface",
                      i === index && "ring-2 ring-offset-2 ring-[var(--accent)]",
                    )}
                  >
                    {toDevanagariDigits(it.position)}
                    {it.marked ? <span aria-hidden="true" className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-surface bg-warm" /> : null}
                  </button>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-xs text-ink-muted">{ne.runner.paletteLegend}</p>
          </details>
          <FinishButton isLast={isLastSection} unanswered={unanswered} onConfirm={finish} variant="outline" />
        </aside>
      </div>
    </div>
  );
}

function FinishButton({ isLast, unanswered, onConfirm, variant = "primary" }: { isLast: boolean; unanswered: number; onConfirm: () => Promise<void>; variant?: "primary" | "outline" }) {
  return (
    <ConfirmDialog
      trigger={<Button variant={variant}>{isLast ? ne.runner.submit : ne.runner.finishSection}</Button>}
      title={isLast ? ne.runner.submitTitle : ne.runner.finishTitle}
      description={
        <>
          {unanswered > 0 ? fill(ne.runner.unansweredWarning, { n: unanswered }) : ne.runner.allAnswered} {isLast ? ne.runner.submitBody : ne.runner.finishBody}
        </>
      }
      confirmLabel={isLast ? ne.runner.submitConfirm : ne.runner.finishConfirm}
      onConfirm={onConfirm}
    />
  );
}
