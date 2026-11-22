import type { Metadata } from "next";
import { FlashcardSession } from "@/components/revision/flashcard-session";
import { RevisionNav } from "@/components/revision/revision-nav";
import { PageHeader } from "@/components/shell/page-header";
import { DemoBanner } from "@/components/ui/demo-banner";
import { Notice } from "@/components/ui/notice";
import { ne } from "@/i18n";
import { getVocabulary } from "@/server/views";

export const metadata: Metadata = { title: ne.flashcards.title };

/** Demo flashcard session over the sample vocabulary (8 cards). Nothing is saved. */
export default function FlashcardsPage() {
  const vocab = getVocabulary();
  const cards = vocab.items.filter((v) => v.partOfSpeech !== "particle").slice(0, 8);
  return (
    <>
      <PageHeader title={ne.flashcards.title} description={ne.flashcards.description} />
      <RevisionNav />
      <div className="flex flex-col gap-6">
        {vocab.origin === "demo" ? <DemoBanner kind="content" /> : null}
        <Notice tone="warning">{ne.flashcards.demoNote}</Notice>
        <FlashcardSession cards={cards} />
      </div>
    </>
  );
}
