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
              {view.dueToday === 0 ? (
                <>
                  <p className="text-lg font-semibold">{ne.revision.dueEmpty}</p>
                  <p className="text-ink-muted">{ne.revision.dueEmptyBody}</p>
                </>
              ) : (
                <p className="text-3xl font-bold">{fill(ne.dashboard.unitWords, { n: view.dueToday })}</p>
              )}
              <DisabledAction badge={fill(ne.common.comingInPhase, { n: 8 })} reason={ne.revision.startReviewReason}>
                {ne.revision.startReview}
              </DisabledAction>
            </div>
          </Card>
          <section
            aria-labelledby="demo-cards-title"
            className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-warm/30 bg-warm-soft p-6"
          >
            <Layers aria-hidden="true" className="size-8 text-warm-soft-ink" />
            <h2 id="demo-cards-title" className="text-lg font-semibold text-ink">
              {ne.revision.demoTitle}
            </h2>
            <p className="text-ink">{ne.revision.demoBody}</p>
            <Button asChild className="self-start">
              <Link href="/revision/flashcards">
                {ne.revision.demoAction}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </section>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <EmptyState icon={<XCircle />} title={ne.revision.mistakesTitle}>
            <p className="font-medium text-ink">{ne.revision.mistakesEmpty}</p>
            <p>{ne.revision.mistakesBody}</p>
          </EmptyState>
          <EmptyState icon={<Bookmark />} title={ne.revision.bookmarksTitle}>
            {ne.revision.bookmarksEmpty}
          </EmptyState>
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
