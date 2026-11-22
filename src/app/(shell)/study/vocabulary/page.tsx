import { Star } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { StudyNav } from "@/components/study/study-nav";
import { VocabExplorer } from "@/components/study/vocab-explorer";
import { DemoBanner } from "@/components/ui/demo-banner";
import { DisabledAction } from "@/components/ui/disabled-action";
import { fill, ne } from "@/i18n";
import { getVocabulary } from "@/server/views";

export const metadata: Metadata = { title: ne.vocab.title };

export default function VocabularyPage() {
  const vocab = getVocabulary();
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
      <div className="flex flex-col gap-6">
        {vocab.origin === "demo" ? <DemoBanner kind="content" /> : null}
        <VocabExplorer items={vocab.items} topics={vocab.topics} />
      </div>
    </>
  );
}
