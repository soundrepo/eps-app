import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { RevisionNav } from "@/components/revision/revision-nav";
import { ReviewSession } from "@/components/revision/review-session";
import { PageHeader } from "@/components/shell/page-header";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { ne } from "@/i18n";
import { getReviewOverview } from "@/server/views/revision";
import { rateReviewAction, startReviewAction } from "../actions";

export const metadata: Metadata = { title: ne.review.title };

/** The spaced-repetition session. Cards are only created when the learner presses Start. */
async function Session() {
  await connection();
  const o = getReviewOverview();
  return <ReviewSession stats={{ due: o.stats.due, newRemaining: o.stats.remaining, waiting: o.stats.waiting }} actions={{ start: startReviewAction, rate: rateReviewAction }} />;
}

export default function FlashcardsPage() {
  return (
    <>
      <PageHeader title={ne.review.title} description={ne.review.description} />
      <RevisionNav />
      <Suspense fallback={<PageSkeleton />}>
        <Session />
      </Suspense>
    </>
  );
}
