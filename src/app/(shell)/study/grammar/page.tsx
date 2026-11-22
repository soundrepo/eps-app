import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { GrammarExplorer } from "@/components/study/grammar-explorer";
import { StudyNav } from "@/components/study/study-nav";
import { DemoBanner } from "@/components/ui/demo-banner";
import { ne } from "@/i18n";
import { getGrammar } from "@/server/views";

export const metadata: Metadata = { title: ne.grammar.title };

export default function GrammarPage() {
  const grammar = getGrammar();
  return (
    <>
      <PageHeader title={ne.grammar.title} description={ne.grammar.description} />
      <StudyNav />
      <div className="flex flex-col gap-6">
        {grammar.origin === "demo" ? <DemoBanner kind="content" /> : null}
        <GrammarExplorer items={grammar.items} defaultOpen={grammar.items[0]?.id} />
      </div>
    </>
  );
}
