import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { ContentEmpty } from "@/components/study/content-empty";
import { GrammarExplorer } from "@/components/study/grammar-explorer";
import { StudyNav } from "@/components/study/study-nav";
import { DemoBanner } from "@/components/ui/demo-banner";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { ne } from "@/i18n";
import { getGrammar, getStudyPreferences } from "@/server/views";

export const metadata: Metadata = { title: ne.grammar.title };

async function Grammar() {
  await connection();
  const grammar = getGrammar();
  if (!grammar.items.length) return <ContentEmpty title={ne.grammar.emptyTitle} />;
  return (
    <div className="flex flex-col gap-6">
      {grammar.origin === "demo" ? <DemoBanner kind="content" /> : null}
      <GrammarExplorer
        items={grammar.items}
        defaultOpen={grammar.items[0]?.id}
        initialTranslation={getStudyPreferences().translationDefault}
      />
    </div>
  );
}

export default function GrammarPage() {
  return (
    <>
      <PageHeader title={ne.grammar.title} description={ne.grammar.description} />
      <StudyNav />
      <Suspense fallback={<PageSkeleton />}>
        <Grammar />
      </Suspense>
    </>
  );
}
