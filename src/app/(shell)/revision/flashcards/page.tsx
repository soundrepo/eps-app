import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { FlashcardSession } from "@/components/revision/flashcard-session";
import { RevisionNav } from "@/components/revision/revision-nav";
import { PageHeader } from "@/components/shell/page-header";
import { ContentEmpty } from "@/components/study/content-empty";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { DemoBanner } from "@/components/ui/demo-banner";
import { Notice } from "@/components/ui/notice";
import { ne } from "@/i18n";
import { getVocabulary } from "@/server/views";

export const metadata: Metadata = { title: ne.flashcards.title };

/** Flashcard session over published vocabulary (first 8 words). Ratings aren't saved until Phase 8. */
async function Session() {
  await connection();
  const vocab = getVocabulary();
  const cards = vocab.items.filter((v) => v.partOfSpeech !== "particle").slice(0, 8);
  if (!cards.length) return <ContentEmpty title={ne.flashcards.emptyTitle} />;
  return (
    <>
      <div className="flex flex-col gap-6">
        {vocab.origin === "demo" ? <DemoBanner kind="content" /> : null}
        <Notice tone="warning">{ne.flashcards.demoNote}</Notice>
        <FlashcardSession cards={cards} />
      </div>
    </>
  );
}

export default function FlashcardsPage() {
  return (
    <>
      <PageHeader title={ne.flashcards.title} description={ne.flashcards.description} />
      <RevisionNav />
      <Suspense fallback={<PageSkeleton />}>
        <Session />
      </Suspense>
    </>
  );
}
