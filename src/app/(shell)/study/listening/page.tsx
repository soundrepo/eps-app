import { Headphones } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { DialogueStudy } from "@/components/study/dialogue-study";
import { StudyNav } from "@/components/study/study-nav";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoBanner } from "@/components/ui/demo-banner";
import { DisabledAction } from "@/components/ui/disabled-action";
import { ne } from "@/i18n";
import { getDialogues } from "@/server/views";

export const metadata: Metadata = { title: ne.listening.title };

export default function ListeningPage() {
  const dialogues = getDialogues();
  return (
    <>
      <PageHeader title={ne.listening.title} description={ne.listening.description} />
      <StudyNav />
      <div className="flex flex-col gap-6">
        {dialogues.origin === "demo" ? <DemoBanner kind="content" /> : null}
        <Card aria-labelledby="listening-practice-title">
          <CardHeader>
            <CardTitle id="listening-practice-title" className="flex items-center gap-2">
              <Headphones aria-hidden="true" className="size-5 text-accent" />
              {ne.listening.practiceTitle}
            </CardTitle>
            <CardDescription>{ne.listening.practiceBody}</CardDescription>
          </CardHeader>
          <DisabledAction variant="secondary" reason={ne.listening.practiceReason}>
            {ne.listening.practiceAction}
          </DisabledAction>
        </Card>
        <section aria-labelledby="dialogues-title" className="flex flex-col gap-4">
          <h2 id="dialogues-title" className="text-xl font-bold">
            {ne.listening.dialoguesTitle}
          </h2>
          {dialogues.items.map((d) => (
            <DialogueStudy key={d.id} dialogue={d} headingLevel={3} />
          ))}
        </section>
      </div>
    </>
  );
}
