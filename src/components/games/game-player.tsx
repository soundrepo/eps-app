"use client";

import { CheckCircle2, Keyboard, PartyPopper, RotateCcw, XCircle } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { JamoKeyboard } from "@/components/hangul/jamo-keyboard";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { compareKorean } from "@/domain/games/rounds";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { newEventId, sendOrQueue } from "@/lib/write-queue";

type Result = { wordId: string | null; correct: boolean };
type Choice = { wordId: string; promptKo: string; helpNe: string | null; options: string[]; answer: string };
export type PlayableRound =
  | { kind: "matching"; round: { pairs: { wordId: string; hangul: string; meaningNe: string }[]; meanings: { wordId: string; meaningNe: string }[] } }
  | { kind: "fill_blank" | "meaning" | "daily"; items: Choice[] }
  | { kind: "ordering"; items: { sentenceId: string; tokens: string[]; shuffledTokens: string[]; nepali: string }[] }
  | { kind: "typing"; items: { wordId: string; promptNe: string; answer: string }[] };

type Record = (input: { kind: string; activeMs: number; results: Result[]; eventId: string }) => Promise<{ ok: true; logged: number; cardsAdded: number } | { ok: false; retry?: true }>;

/** Plays one round of any game and reports the results (which feed revision) at the end. */
export function GamePlayer({ round, onRecord }: { round: PlayableRound; onRecord: Record }) {
  const router = useRouter();
  const startedAt = useRef(0);
  const [finished, setFinished] = useState<Result[] | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    startedAt.current = performance.now();
  }, []);

  async function finish(results: Result[]) {
    setFinished(results);
    const payload = { kind: round.kind, activeMs: Math.round(performance.now() - startedAt.current), results, eventId: newEventId() };
    // Offline (or a lost reply): the result waits in this browser's outbox and is sent once.
    const out = await sendOrQueue("game_result", payload, () => onRecord(payload));
    if (out.status === "queued") return setSaved(ne.games.savedLater);
    const res = out.status === "sent" ? out.result : null;
    setSaved(res?.ok ? (res.logged + res.cardsAdded > 0 ? ne.games.savedReview : ne.games.saved) : ne.games.saveFailed);
  }

  if (finished) {
    const right = finished.filter((r) => r.correct).length;
    return (
      <div role="status" className="flex flex-col items-start gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]" data-testid="game-done">
        <PartyPopper aria-hidden="true" className="size-10 text-warm" />
        <h2 className="text-2xl font-bold">{fill(ne.games.score, { n: right, total: finished.length })}</h2>
        {saved ? <p className="text-sm text-ink-muted">{saved}</p> : null}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => router.refresh()} disabled={round.kind === "daily"} aria-describedby={round.kind === "daily" ? "daily-once" : undefined}>
            <RotateCcw aria-hidden="true" />
            {ne.games.again}
          </Button>
          <Link href={"/revision/games" as Route} className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-4 font-medium text-accent hover:bg-surface-sunken">
            {ne.games.backToHub}
          </Link>
        </div>
        {round.kind === "daily" ? <p id="daily-once" className="text-sm text-ink-muted">{ne.games.dailyOnce}</p> : null}
      </div>
    );
  }

  switch (round.kind) {
    case "matching":
      return <Matching round={round.round} onFinish={finish} />;
    case "ordering":
      return <Ordering items={round.items} onFinish={finish} />;
    case "typing":
      return <Typing items={round.items} onFinish={finish} />;
    default:
      return <ChoiceGame items={round.items} kind={round.kind} onFinish={finish} />;
  }
}

/* ─────────────────────────────── matching ─────────────────────────────── */

function Matching({ round, onFinish }: { round: Extract<PlayableRound, { kind: "matching" }>["round"]; onFinish: (r: Result[]) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<string | null>(null);

  function pickMeaning(wordId: string) {
    if (!selected || matched.has(wordId)) return;
    if (wordId === selected) {
      const next = new Set(matched).add(wordId);
      setMatched(next);
      setSelected(null);
      setFlash(ne.games.matchRight);
      if (next.size === round.pairs.length) onFinish(round.pairs.map((p) => ({ wordId: p.wordId, correct: !missed.has(p.wordId) })));
    } else {
      setMissed((m) => new Set(m).add(selected));
      setFlash(ne.games.matchWrong);
    }
  }

  return (
    <div className="flex flex-col gap-4" data-testid="game-matching">
      <p className="text-ink-muted">{ne.games.matchingHelp}</p>
      <div className="grid grid-cols-2 gap-3">
        <ul className="flex flex-col gap-2" aria-label={ne.games.koreanColumn}>
          {round.pairs.map((p) => (
            <li key={p.wordId}>
              <button
                type="button"
                lang="ko"
                aria-pressed={selected === p.wordId}
                disabled={matched.has(p.wordId)}
                aria-describedby={matched.has(p.wordId) ? "match-done" : undefined}
                onClick={() => setSelected(p.wordId)}
                className={cn("min-h-12 w-full rounded-[var(--radius-control)] border-2 px-3 text-lg font-semibold", selected === p.wordId ? "border-accent bg-accent-soft" : "border-line", matched.has(p.wordId) && "border-success/40 bg-success-soft opacity-70")}
              >
                {p.hangul}
              </button>
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-2" aria-label={ne.games.nepaliColumn}>
          {round.meanings.map((m) => (
            <li key={m.wordId}>
              <button
                type="button"
                disabled={matched.has(m.wordId)}
                aria-describedby={matched.has(m.wordId) ? "match-done" : undefined}
                onClick={() => pickMeaning(m.wordId)}
                className={cn("min-h-12 w-full rounded-[var(--radius-control)] border-2 px-3", matched.has(m.wordId) ? "border-success/40 bg-success-soft opacity-70" : "border-line hover:border-line-strong")}
              >
                {m.meaningNe}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p id="match-done" className="text-sm text-ink-muted">{fill(ne.games.matched, { n: matched.size, total: round.pairs.length })}</p>
      <p aria-live="polite" className="text-sm font-medium">{flash}</p>
    </div>
  );
}

/* ─────────────────────────────── multiple choice ─────────────────────────────── */

function ChoiceGame({ items, kind, onFinish }: { items: Choice[]; kind: string; onFinish: (r: Result[]) => void }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const item = items[index];
  const answered = picked !== null;

  function choose(option: string) {
    if (answered) return;
    setPicked(option);
    setResults((r) => [...r, { wordId: item.wordId, correct: option === item.answer }]);
  }
  function next() {
    if (index + 1 >= items.length) return onFinish(results);
    setIndex(index + 1);
    setPicked(null);
  }

  return (
    <div className="flex flex-col gap-4" data-testid={`game-${kind}`}>
      <ProgressBar value={(index / items.length) * 100} label={ne.games.progressLabel} valueText={fill(ne.games.progress, { n: index + 1, total: items.length })} />
      <p className="text-sm text-ink-muted">{fill(ne.games.progress, { n: index + 1, total: items.length })}</p>
      <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
        <p className="text-sm text-ink-muted">{kind === "meaning" || (kind === "daily" && !item.promptKo.includes("(")) ? ne.games.meaningPrompt : ne.games.blankPrompt}</p>
        <p lang="ko" className="text-2xl font-semibold">{item.promptKo}</p>
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={ne.games.optionsLabel}>
          {item.options.map((o) => {
            const isAnswer = o === item.answer;
            return (
              <button
                key={o}
                type="button"
                lang={/[가-힣]/.test(o) ? "ko" : undefined}
                onClick={() => choose(o)}
                aria-pressed={picked === o}
                className={cn(
                  "min-h-12 rounded-[var(--radius-control)] border-2 px-3 text-lg",
                  !answered && "border-line hover:border-line-strong",
                  answered && isAnswer && "border-success bg-success-soft",
                  answered && picked === o && !isAnswer && "border-danger bg-danger-soft",
                  answered && picked !== o && !isAnswer && "border-line opacity-60",
                )}
              >
                {o}
              </button>
            );
          })}
        </div>
        <div aria-live="polite">
          {answered ? (
            <p className={cn("flex items-center gap-2 font-medium", picked === item.answer ? "text-success" : "text-danger")}>
              {picked === item.answer ? <CheckCircle2 aria-hidden="true" className="size-5" /> : <XCircle aria-hidden="true" className="size-5" />}
              {picked === item.answer ? ne.games.right : fill(ne.games.wrong, { answer: item.answer })}
            </p>
          ) : null}
          {answered && item.helpNe ? <p className="text-sm text-ink-muted">{item.helpNe}</p> : null}
        </div>
      </div>
      {answered ? (
        <Button className="self-start" onClick={next} autoFocus>
          {index + 1 >= items.length ? ne.games.finish : ne.games.next}
        </Button>
      ) : null}
    </div>
  );
}

/* ─────────────────────────────── sentence ordering ─────────────────────────────── */

function Ordering({ items, onFinish }: { items: Extract<PlayableRound, { kind: "ordering" }>["items"]; onFinish: (r: Result[]) => void }) {
  const [index, setIndex] = useState(0);
  const [built, setBuilt] = useState<number[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const item = items[index];
  const available = useMemo(() => item.shuffledTokens.map((t, i) => ({ t, i })).filter(({ i }) => !built.includes(i)), [item, built]);

  function check() {
    const ok = built.map((i) => item.shuffledTokens[i]).join(" ") === item.tokens.join(" ");
    setChecked(ok);
    setResults((r) => [...r, { wordId: null, correct: ok }]);
  }
  function next() {
    if (index + 1 >= items.length) return onFinish(results);
    setIndex(index + 1);
    setBuilt([]);
    setChecked(null);
  }

  return (
    <div className="flex flex-col gap-4" data-testid="game-ordering">
      <p className="text-sm text-ink-muted">{fill(ne.games.progress, { n: index + 1, total: items.length })}</p>
      <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
        <p className="text-sm text-ink-muted">{ne.games.orderingHelp}</p>
        <p className="font-medium">{item.nepali}</p>
        <div lang="ko" className="flex min-h-14 flex-wrap items-center gap-2 rounded-[var(--radius-control)] border-2 border-dashed border-line-strong p-3 text-lg" aria-label={ne.games.yourSentence} data-testid="ordering-built">
          {built.map((i) => (
            <button key={i} type="button" disabled={checked !== null} aria-describedby={checked !== null ? "ordering-checked" : undefined} onClick={() => setBuilt((b) => b.filter((x) => x !== i))} className="rounded-lg bg-accent-soft px-3 py-1.5">
              {item.shuffledTokens[i]}
            </button>
          ))}
        </div>
        <div lang="ko" className="flex flex-wrap gap-2 text-lg" role="group" aria-label={ne.games.wordsToUse}>
          {available.map(({ t, i }) => (
            <button key={i} type="button" disabled={checked !== null} aria-describedby={checked !== null ? "ordering-checked" : undefined} onClick={() => setBuilt((b) => [...b, i])} className="rounded-lg border-2 border-line px-3 py-1.5 hover:border-line-strong">
              {t}
            </button>
          ))}
        </div>
        <div aria-live="polite" id="ordering-checked">
          {checked !== null ? (
            <p className={cn("font-medium", checked ? "text-success" : "text-danger")}>
              {checked ? ne.games.right : fill(ne.games.wrong, { answer: item.tokens.join(" ") })}
            </p>
          ) : null}
        </div>
      </div>
      {checked === null ? (
        <Button className="self-start" onClick={check} disabled={available.length > 0} aria-describedby={available.length > 0 ? "ordering-hint" : undefined}>
          {ne.games.check}
        </Button>
      ) : (
        <Button className="self-start" onClick={next} autoFocus>
          {index + 1 >= items.length ? ne.games.finish : ne.games.next}
        </Button>
      )}
      {checked === null && available.length > 0 ? <p id="ordering-hint" className="text-sm text-ink-muted">{ne.games.useAllWords}</p> : null}
    </div>
  );
}

/* ─────────────────────────────── typing (IME-safe) ─────────────────────────────── */

function Typing({ items, onFinish }: { items: Extract<PlayableRound, { kind: "typing" }>["items"]; onFinish: (r: Result[]) => void }) {
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [keyboard, setKeyboard] = useState(false);
  const [checked, setChecked] = useState<{ correct: boolean; close: boolean } | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const composing = useRef(false);
  const item = items[index];

  function check() {
    if (composing.current || checked) return;
    const res = compareKorean(value, item.answer);
    setChecked({ correct: res.correct, close: !res.correct && res.jamoDistance <= 2 });
    setResults((r) => [...r, { wordId: item.wordId, correct: res.correct }]);
  }
  function next() {
    if (index + 1 >= items.length) return onFinish(results);
    setIndex(index + 1);
    setValue("");
    setChecked(null);
  }

  return (
    <div className="flex flex-col gap-4" data-testid="game-typing">
      <p className="text-sm text-ink-muted">{fill(ne.games.progress, { n: index + 1, total: items.length })}</p>
      <form
        className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]"
        onSubmit={(e) => {
          e.preventDefault();
          if (checked) next();
          else check();
        }}
      >
        <p className="text-sm text-ink-muted">{ne.games.typingHelp}</p>
        <p className="text-2xl font-semibold">{item.promptNe}</p>
        <label htmlFor="typing-answer" className="text-sm font-medium">{ne.games.typeKorean}</label>
        <input
          id="typing-answer"
          lang="ko"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          readOnly={!!checked}
          onChange={(e) => setValue(e.target.value)}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={(e) => {
            composing.current = false;
            setValue(e.currentTarget.value);
          }}
          onKeyDown={(e) => {
            // Enter while the IME is still composing a syllable must not submit a half-typed answer.
            if (e.key === "Enter" && (e.nativeEvent.isComposing || composing.current)) e.preventDefault();
          }}
          className="min-h-12 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-2xl"
        />
        <div aria-live="polite">
          {checked ? (
            <p className={cn("font-medium", checked.correct ? "text-success" : "text-danger")}>
              {checked.correct ? ne.games.right : fill(checked.close ? ne.games.almost : ne.games.wrong, { answer: item.answer })}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{checked ? (index + 1 >= items.length ? ne.games.finish : ne.games.next) : ne.games.check}</Button>
          <Button type="button" variant="outline" aria-pressed={keyboard} onClick={() => setKeyboard((k) => !k)}>
            <Keyboard aria-hidden="true" />
            {ne.hangul.keyboardToggle}
          </Button>
        </div>
      </form>
      {keyboard && !checked ? <JamoKeyboard value={value} onChange={setValue} /> : null}
    </div>
  );
}
