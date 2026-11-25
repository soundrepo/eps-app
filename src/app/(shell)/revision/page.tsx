import {
  ArrowRight,
  Bookmark,
  CalendarCheck,
  Ear,
  Images,
  Layers,
  ListOrdered,
  NotebookPen,
  PenLine,
  Puzzle,
  SquareDashed,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { RevisionNav } from "@/components/revision/revision-nav";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DisabledAction } from "@/components/ui/disabled-action";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { EmptyState } from "@/components/ui/states";
import { fill, ne } from "@/i18n";
import { getRevisionView } from "@/server/views";
import { getReviewOverview } from "@/server/views/revision";
import { formatNumberNe } from "@/lib/numbers";

export const metadata: Metadata = { title: ne.revision.title };

const games = [
  { key: "matching", icon: Puzzle },
  { key: "picture", icon: Images },
  { key: "fillBlank", icon: SquareDashed },
  { key: "ordering", icon: ListOrdered },
  { key: "listeningId", icon: Ear },
  { key: "dictation", icon: PenLine },
] as const;

async function RevisionContent() {
  await connection();
  const view = getRevisionView();
  const overview = getReviewOverview();
  const st = overview.stats;
  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card aria-labelledby="due-title">
            <CardHeader>
              <CardTitle id="due-title" className="flex items-center gap-2">
                <CalendarCheck aria-hidden="true" className="size-5 text-accent" />
                {ne.revision.dueTitle}
              </CardTitle>
            </CardHeader>
            <div className="flex flex-col gap-4">
              {view.dueToday === 0 && Math.min(st.remaining, st.waiting) === 0 ? (
                <>
                  <p className="text-lg font-semibold">{ne.revision.dueEmpty}</p>
                  <p className="text-ink-muted">{ne.revision.dueEmptyBody}</p>
                </>
              ) : (
                <p className="text-3xl font-bold" data-testid="due-today">
                  {fill(ne.dashboard.unitWords, { n: view.dueToday })}
                </p>
              )}
              <p className="text-sm text-ink-muted">{fill(ne.review.newCount, { n: Math.min(st.remaining, st.waiting) })}</p>
              <Button asChild className="self-start">
                <Link href="/revision/flashcards">
                  {ne.revision.startReview}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </Card>
          <Card aria-labelledby="srs-stats-title">
            <CardHeader>
              <CardTitle id="srs-stats-title" className="flex items-center gap-2">
                <Layers aria-hidden="true" className="size-5 text-accent" />
                {ne.review.title}
              </CardTitle>
            </CardHeader>
            <dl className="grid grid-cols-2 gap-3" data-testid="srs-stats">
              {[
                [ne.review.statsLearning, st.learning],
                [ne.review.statsMastered, st.mastered],
                [ne.review.statsReviewed, st.reviewedToday],
                [ne.review.statsNew, Math.min(st.remaining, st.waiting)],
              ].map(([label, n]) => (
                <div key={label as string} className="rounded-[var(--radius-control)] bg-surface-sunken p-3">
                  <dt className="text-xs text-ink-muted">{label}</dt>
                  <dd className="text-2xl font-bold tabular-nums">{formatNumberNe(n as number)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {overview.mistakes > 0 ? (
            <Card aria-labelledby="mistakes-title">
              <CardHeader>
                <CardTitle id="mistakes-title" className="flex items-center gap-2">
                  <XCircle aria-hidden="true" className="size-5 text-danger" />
                  {ne.revision.mistakesTitle}
                </CardTitle>
              </CardHeader>
              <p className="text-lg font-semibold">{fill(ne.review.mistakesOpen, { n: overview.mistakes })}</p>
              <p className="text-sm text-ink-muted">{ne.review.mistakesInReview}</p>
              <Button asChild variant="outline" className="mt-3 self-start">
                <Link href="/exam">{ne.review.mistakesAction}</Link>
              </Button>
            </Card>
          ) : (
            <EmptyState icon={<XCircle />} title={ne.revision.mistakesTitle}>
              <p className="font-medium text-ink">{ne.revision.mistakesEmpty}</p>
              <p>{ne.revision.mistakesBody}</p>
            </EmptyState>
          )}
          {view.bookmarks > 0 ? (
            <Card aria-labelledby="bookmarks-title">
              <CardHeader>
                <CardTitle id="bookmarks-title" className="flex items-center gap-2">
                  <Bookmark aria-hidden="true" className="size-5 text-warm" />
                  {ne.revision.bookmarksTitle}
                </CardTitle>
              </CardHeader>
              <p className="text-lg font-semibold">{formatNumberNe(view.bookmarks)}</p>
              <Button asChild variant="outline" className="mt-3 self-start">
                <Link href="/revision/lists">{ne.lists.title}</Link>
              </Button>
            </Card>
          ) : (
            <EmptyState icon={<Bookmark />} title={ne.revision.bookmarksTitle}>
              {ne.revision.bookmarksEmpty}
            </EmptyState>
          )}
        </div>

        <Card aria-labelledby="games-title">
          <CardHeader>
            <CardTitle id="games-title" className="flex items-center gap-2">
              <NotebookPen aria-hidden="true" className="size-5 text-accent" />
              {ne.revision.gamesTitle}
            </CardTitle>
            <CardDescription>{ne.revision.gamesBody}</CardDescription>
          </CardHeader>
          <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {games.map(({ key, icon: Icon }) => (
              <li key={key} className="flex items-center gap-3 rounded-[var(--radius-control)] border border-dashed border-line-strong p-3">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-sunken text-ink-muted">
                  <Icon className="size-5" />
                </span>
                <span className="font-medium">{ne.revision.games[key]}</span>
              </li>
            ))}
          </ul>
          <DisabledAction variant="outline" badge={fill(ne.common.comingInPhase, { n: 9 })} reason={ne.revision.gamesReason}>
            {ne.revision.gamesTitle}
          </DisabledAction>
        </Card>
      </div>
    </>
  );
}

export default function RevisionPage() {
  return (
    <>
      <PageHeader title={ne.revision.title} description={ne.revision.description} />
      <RevisionNav />
      <Suspense fallback={<PageSkeleton />}>
        <RevisionContent />
      </Suspense>
    </>
  );
}
