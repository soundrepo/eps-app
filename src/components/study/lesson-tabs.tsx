"use client";

import { BookMarked, PenLine } from "lucide-react";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DisabledAction } from "@/components/ui/disabled-action";
import { SourceBadge } from "@/components/ui/source-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleChip } from "@/components/ui/toggle";
import type { LessonView } from "@/domain/views/content";
import { fill, ne } from "@/i18n";
import { DialogueStudy } from "./dialogue-study";
import { GrammarExplorer } from "./grammar-explorer";
import { VocabCard } from "./vocab-card";

/** The sections of a lesson, as tabs: vocabulary · grammar · dialogue · expressions · culture · practice · source. */
export function LessonTabs({
  lesson,
  preferences,
}: {
  lesson: LessonView;
  preferences: { translationDefault: boolean; romanization: boolean };
}) {
  const [romanization, setRomanization] = useState(preferences.romanization);

  return (
    <Tabs defaultValue="vocabulary">
      <TabsList aria-label={ne.lesson.sectionsLabel} className="w-full sm:w-auto">
        <TabsTrigger value="vocabulary">{ne.lesson.tabVocabulary}</TabsTrigger>
        <TabsTrigger value="grammar">{ne.lesson.tabGrammar}</TabsTrigger>
        <TabsTrigger value="dialogue">{ne.lesson.tabDialogue}</TabsTrigger>
        <TabsTrigger value="expressions">{ne.lesson.tabExpressions}</TabsTrigger>
        <TabsTrigger value="culture">{ne.lesson.tabCulture}</TabsTrigger>
        <TabsTrigger value="practice">{ne.lesson.tabPractice}</TabsTrigger>
        <TabsTrigger value="source">{ne.lesson.tabSource}</TabsTrigger>
      </TabsList>

      <TabsContent value="vocabulary" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">{fill(ne.vocab.resultCount, { total: lesson.vocabulary.length, shown: lesson.vocabulary.length })}</p>
          <ToggleChip pressed={romanization} onPressedChange={setRomanization}>
            {ne.common.romanizationToggle}
          </ToggleChip>
        </div>
        <ul className="grid gap-4 md:grid-cols-2">
          {lesson.vocabulary.map((item) => (
            <li key={item.id}>
              <VocabCard item={item} showRomanization={romanization} />
            </li>
          ))}
        </ul>
      </TabsContent>

      <TabsContent value="grammar">
        <GrammarExplorer items={lesson.grammar} defaultOpen={lesson.grammar[0]?.id} initialTranslation={preferences.translationDefault} />
      </TabsContent>

      <TabsContent value="dialogue" className="flex flex-col gap-4">
        {lesson.dialogues.map((d) => (
          <DialogueStudy key={d.id} dialogue={d} headingLevel={3} initialTranslation={preferences.translationDefault} />
        ))}
      </TabsContent>

      <TabsContent value="expressions">
        <ul className="grid gap-4 md:grid-cols-2">
          {lesson.expressions.map((e) => (
            <li key={e.id} className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
              <p lang="ko" className="text-xl font-bold">
                {e.ko}
              </p>
              <p className="font-medium">{e.ne}</p>
              <p className="text-sm text-ink-muted">
                <span className="font-medium text-ink">{ne.lesson.situation}:</span> {e.situationNe}
              </p>
            </li>
          ))}
        </ul>
      </TabsContent>

      <TabsContent value="culture">
        <div className="grid gap-4 md:grid-cols-2">
          {lesson.info.map((note) => (
            <Card key={note.titleNe}>
              <CardHeader>
                <CardTitle>{note.titleNe}</CardTitle>
              </CardHeader>
              <p className="leading-relaxed text-ink-muted">{note.bodyNe}</p>
            </Card>
          ))}
        </div>
      </TabsContent>

      <TabsContent value="practice">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PenLine aria-hidden="true" className="size-5 text-accent" />
              {ne.lesson.practiceTitle}
            </CardTitle>
            <CardDescription>{ne.lesson.practiceBody}</CardDescription>
          </CardHeader>
          <DisabledAction reason={ne.lesson.practiceReason}>{ne.lesson.practiceAction}</DisabledAction>
        </Card>
      </TabsContent>

      <TabsContent value="source">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookMarked aria-hidden="true" className="size-5 text-accent" />
              {ne.lesson.sourceTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SourceBadge source={lesson.source} origin={lesson.origin} />
            {lesson.source === null ? <p className="leading-relaxed text-ink-muted">{ne.lesson.sourceDemoBody}</p> : null}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
