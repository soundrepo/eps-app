import { ArrowLeft, CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { MixedText } from "@/components/ui/lang";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/states";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatDualDateNe } from "@/lib/dates";
import { formatHundredthsNe, toDevanagariDigits } from "@/lib/numbers";
import type { AttemptResult } from "@/server/services/exam-engine";
import { getResultScreen } from "@/server/views/exam";
import { getBookmarkedIds } from "@/server/views/revision";
import { BookmarkButton } from "@/components/revision/bookmark-button";

export const metadata: Metadata = { title: ne.results.title };
type Props = PageProps<"/exam/results/[id]">;

const backLinkClass = "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";
const OPTION_MARKS = ["①", "②", "③", "④"];
const sectionName = { reading: ne.exam.sectionReading, listening: ne.exam.sectionListening } as const;

export default function ResultsPage({ params, searchParams }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/exam" className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.results.backToExam}
      </Link>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Results params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Results({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await connection();
  const result = getResultScreen(id);
  if (!result) notFound();
  return <ResultBody result={result} onlyWrong={sp.filter === "wrong"} marks={getBookmarkedIds("question")} />;
}

const minutes = (ms: number) => {
  const total = Math.round(ms / 1000);
  return toDevanagariDigits(`${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`);
};

function ResultBody({ result: r, onlyWrong, marks }: { result: AttemptResult; onlyWrong: boolean; marks: Set<string> }) {
  const percent = r.maxPoints ? Math.round((r.scorePoints / r.maxPoints) * 100) : 0;
  const items = onlyWrong ? r.items.filter((i) => !i.isCorrect) : r.items;
  const base = `/exam/results/${r.id}`;
  return (
    <>
      <PageHeader eyebrow={r.nameNe} title={ne.results.title} description={formatDualDateNe(r.submittedAt)} className="mb-0" />

      <Card aria-labelledby={`score-${r.id}`} className="flex flex-col gap-4">
        <h2 id={`score-${r.id}`} className="text-sm font-semibold text-ink-muted">
          {ne.results.scoreLabel}
        </h2>
        <p className="text-4xl font-bold tracking-tight" data-testid="result-score">
          {fill(ne.results.score, { score: formatHundredthsNe(r.scorePoints), max: formatHundredthsNe(r.maxPoints) })}
        </p>
        <ProgressBar value={percent} label={ne.results.scoreLabel} valueText={fill(ne.common.percent, { n: percent })} />
        <ul className="flex flex-wrap gap-2 text-sm">
          <li><Badge tone="success">{fill(ne.results.correctCount, { n: r.correct })}</Badge></li>
          <li><Badge tone="danger">{fill(ne.results.incorrectCount, { n: r.incorrect })}</Badge></li>
          <li><Badge tone="neutral">{fill(ne.results.unansweredCount, { n: r.unanswered })}</Badge></li>
          <li><Badge tone="neutral">{fill(ne.results.timeUsed, { time: minutes(r.timeUsedMs) })}</Badge></li>
        </ul>
        {r.submitReason === "timeout" ? <p className="text-sm text-ink-muted">{ne.results.submittedTimeout}</p> : null}
        <Notice tone="warning">{ne.exam.scoreNote}</Notice>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card aria-labelledby={`sections-${r.id}`}>
          <CardHeader>
            <CardTitle id={`sections-${r.id}`}>{ne.results.sectionsTitle}</CardTitle>
          </CardHeader>
          <table className="w-full text-left text-sm" data-testid="result-sections">
            <caption className="sr-only">{ne.results.sectionsTitle}</caption>
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">{ne.results.colSection}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{ne.results.colScore}</th>
                <th scope="col" className="py-2 font-medium">{ne.results.colCorrect}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {r.sections.map((s) => (
                <tr key={s.section}>
                  <th scope="row" className="py-2.5 pr-3 font-medium">{sectionName[s.section]}</th>
                  <td className="py-2.5 pr-3 tabular-nums">{`${formatHundredthsNe(s.scorePoints)} / ${formatHundredthsNe(s.maxPoints)}`}</td>
                  <td className="py-2.5 tabular-nums">{fill(ne.common.ofTotal, { n: s.correct, total: s.total })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card aria-labelledby={`families-${r.id}`}>
          <CardHeader>
            <CardTitle id={`families-${r.id}`}>{ne.results.familiesTitle}</CardTitle>
          </CardHeader>
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{ne.results.familiesTitle}</caption>
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">{ne.results.colFamily}</th>
                <th scope="col" className="py-2 font-medium">{ne.results.colAccuracy}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {r.families.map((f) => (
                <tr key={f.family}>
                  <th scope="row" className="py-2.5 pr-3 font-medium">{ne.results.families[f.family]}</th>
                  <td className="py-2.5 tabular-nums">{fill(ne.common.ofTotal, { n: f.correct, total: f.total })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <section aria-labelledby={`review-${r.id}`} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={`review-${r.id}`} className="text-xl font-bold">{ne.results.reviewTitle}</h2>
          <nav aria-label={ne.results.reviewTitle} className="flex gap-2">
            <Link href={base as Route} aria-current={!onlyWrong ? "page" : undefined} className={buttonVariants({ variant: onlyWrong ? "outline" : "secondary", size: "sm" })}>
              {ne.results.filterAll}
            </Link>
            <Link href={`${base}?filter=wrong` as Route} aria-current={onlyWrong ? "page" : undefined} className={buttonVariants({ variant: onlyWrong ? "secondary" : "outline", size: "sm" })}>
              {ne.results.filterWrong}
            </Link>
          </nav>
        </div>
        {r.incorrect > 0 ? <p className="text-sm text-ink-muted">{ne.results.mistakesNote}</p> : null}
        <ol className="flex flex-col gap-4" data-testid="review-list">
          {items.map((it) => {
            const q = it.snapshot;
            const state = it.selectedOption === null ? "empty" : it.isCorrect ? "correct" : "wrong";
            return (
              <li key={it.position} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5" data-state={state}>
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {state === "correct" ? <CheckCircle2 aria-hidden="true" className="size-5 text-success" /> : state === "wrong" ? <XCircle aria-hidden="true" className="size-5 text-danger" /> : <MinusCircle aria-hidden="true" className="size-5 text-ink-muted" />}
                  {fill(ne.runner.questionNumber, { n: it.position })}
                  <Badge tone="neutral">{sectionName[it.section]}</Badge>
                  <Badge tone="neutral">{ne.results.families[it.family]}</Badge>
                  {it.questionId ? (
                    <span className="ml-auto">
                      <BookmarkButton type="question" id={it.questionId} initial={marks.has(it.questionId)} label={fill(ne.runner.questionNumber, { n: it.position })} />
                    </span>
                  ) : null}
                </p>
                <p lang="ko" className="font-medium">{q.stemKo}</p>
                {q.passageKo ? <p lang="ko" className="whitespace-pre-line rounded-lg bg-surface-sunken p-3">{q.passageKo}</p> : null}
                {q.transcriptKo ? (
                  <p className="text-sm">
                    <span className="font-medium">{ne.runner.transcript}: </span>
                    <span lang="ko" className="whitespace-pre-line">{q.transcriptKo}</span>
                  </p>
                ) : null}
                <ul className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o) => {
                    const chosen = it.selectedOption === o.position;
                    const right = q.correctOption === o.position;
                    return (
                      <li key={o.position} className={cn("flex items-start gap-2 rounded-lg border px-3 py-2", right ? "border-success bg-success-soft" : chosen ? "border-danger bg-danger-soft" : "border-line")}>
                        <span aria-hidden="true" className="font-bold text-ink-muted">{OPTION_MARKS[o.position - 1]}</span>
                        <span className="flex flex-col">
                          <span lang="ko">{o.textKo}</span>
                          {o.textNe ? <span className="text-sm text-ink-muted">{o.textNe}</span> : null}
                          {right ? <span className="text-xs font-semibold text-success">{ne.results.rightAnswer}</span> : null}
                          {chosen && !right ? <span className="text-xs font-semibold text-danger">{ne.results.yourAnswer}</span> : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {it.selectedOption === null ? <p className="text-sm text-ink-muted">{ne.results.noAnswer}</p> : null}
                {q.stemNe ? (
                  <p className="text-sm">
                    <span className="font-medium">{ne.results.translation}: </span>
                    <MixedText text={q.stemNe} />
                  </p>
                ) : null}
                <p>
                  <span className="font-medium">{ne.results.explanation}: </span>
                  <MixedText text={q.explanationNe} />
                </p>
                {q.sourceRefs.length ? (
                  <p className="text-xs text-ink-muted">
                    {ne.results.source}: {q.sourceRefs.map((s) => fill(ne.common.sourcePage, { title: s.documentTitle, page: s.pageFrom })).join(" · ")}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
        <p className="text-sm text-ink-muted">{fill(ne.common.ofTotal, { n: items.length, total: r.items.length })}</p>
      </section>
    </>
  );
}
