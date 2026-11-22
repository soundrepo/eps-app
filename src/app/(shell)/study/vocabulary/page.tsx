import { Star } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { ContentEmpty } from "@/components/study/content-empty";
import { StudyNav } from "@/components/study/study-nav";
import { VocabExplorer } from "@/components/study/vocab-explorer";
import { DemoBanner } from "@/components/ui/demo-banner";
import { DisabledAction } from "@/components/ui/disabled-action";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { fill, ne } from "@/i18n";
import { getStudyPreferences, getVocabulary } from "@/server/views";

export const metadata: Metadata = { title: ne.vocab.title };

async function Vocabulary() {
  await connection();
  const vocab = getVocabulary();
  if (!vocab.items.length) return <ContentEmpty title={ne.vocab.emptyTitle} />;
  return (
    <div className="flex flex-col gap-6">
      {vocab.origin === "demo" ? <DemoBanner kind="content" /> : null}
      <VocabExplorer items={vocab.items} topics={vocab.topics} initialRomanization={getStudyPreferences().romanization} />
    </div>
  );
}

export default function VocabularyPage() {
  return (
    <>
      <PageHeader
        title={ne.vocab.title}
        description={ne.vocab.description}
        actions={
          <DisabledAction
            variant="outline"
            icon={<Star aria-hidden="true" />}
            badge={fill(ne.common.comingInPhase, { n: 8 })}
            reason={ne.vocab.favouritesReason}
            className="sm:max-w-72"
          >
            {ne.vocab.favourites}
          </DisabledAction>
        }
      />
      <StudyNav />
      <Suspense fallback={<PageSkeleton />}>
        <Vocabulary />
      </Suspense>
    </>
  );
}
