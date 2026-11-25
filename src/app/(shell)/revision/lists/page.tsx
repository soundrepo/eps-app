import type { Metadata, Route } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BookmarkButton } from "@/components/revision/bookmark-button";
import { RevisionNav } from "@/components/revision/revision-nav";
import { WordLists } from "@/components/revision/word-lists";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { ne } from "@/i18n";
import { getCollectionsView } from "@/server/views/revision";

export const metadata: Metadata = { title: ne.lists.title };

async function Lists() {
  await connection();
  const view = getCollectionsView();
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card aria-labelledby="bm-words-title">
          <CardHeader>
            <CardTitle id="bm-words-title">{ne.lists.wordsTitle}</CardTitle>
          </CardHeader>
          {view.words.length ? (
            <ul className="flex flex-col divide-y divide-line" data-testid="bookmarked-words">
              {view.words.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <span lang="ko" className="text-lg font-semibold">{w.hangul}</span> <span className="text-ink-muted">{w.meaningNe}</span>
                  </span>
                  <BookmarkButton type="vocabulary" id={w.id} initial label={w.hangul} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-muted">{ne.lists.noWords}</p>
          )}
        </Card>
        <Card aria-labelledby="bm-questions-title">
          <CardHeader>
            <CardTitle id="bm-questions-title">{ne.lists.questionsTitle}</CardTitle>
          </CardHeader>
          {view.questions.length ? (
            <ul className="flex flex-col divide-y divide-line" data-testid="bookmarked-questions">
              {view.questions.map((q) => (
                <li key={q.id} className="flex items-start justify-between gap-3 py-2">
                  <span className="flex flex-col">
                    <span lang="ko" className="font-medium">{q.stemKo}</span>
                    {q.passageKo ? <span lang="ko" className="line-clamp-2 text-sm text-ink-muted">{q.passageKo}</span> : null}
                  </span>
                  <BookmarkButton type="question" id={q.id} initial label={q.stemKo.slice(0, 40)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-muted">{ne.lists.noQuestions}</p>
          )}
        </Card>
      </div>
      <Card aria-labelledby="lists-title">
        <CardHeader>
          <CardTitle id="lists-title">{ne.lists.listsTitle}</CardTitle>
        </CardHeader>
        <WordLists lists={view.lists} />
      </Card>
      <p className="text-sm text-ink-muted">
        <Link href={"/exam" as Route} className="text-accent underline underline-offset-4">{ne.review.mistakesAction}</Link>
      </p>
    </div>
  );
}

export default function ListsPage() {
  return (
    <>
      <PageHeader title={ne.lists.title} description={ne.lists.description} />
      <RevisionNav />
      <Suspense fallback={<PageSkeleton />}>
        <Lists />
      </Suspense>
    </>
  );
}
