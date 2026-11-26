import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PronunciationQuiz } from "@/components/hangul/pronunciation-quiz";
import { PageHeader } from "@/components/shell/page-header";
import { StudyNav } from "@/components/study/study-nav";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MixedText } from "@/components/ui/lang";
import { Notice } from "@/components/ui/notice";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { PRONUNCIATION_RULES } from "@/domain/hangul/pronunciation";
import { ne } from "@/i18n";
import { getPronunciationQuiz } from "@/server/views/games";

export const metadata: Metadata = { title: ne.pronunciation.title };

async function Quiz() {
  await connection();
  return <PronunciationQuiz items={getPronunciationQuiz()} />;
}

export default function PronunciationPage() {
  return (
    <>
      <PageHeader title={ne.pronunciation.title} description={<MixedText text={ne.pronunciation.description} />} />
      <StudyNav />
      <div className="flex flex-col gap-6">
        <Notice tone="info"><MixedText text={ne.pronunciation.note} /></Notice>
        <ul className="grid gap-4 md:grid-cols-2" data-testid="pron-rules">
          {PRONUNCIATION_RULES.map((rule) => (
            <li key={rule.key}>
              <Card aria-labelledby={`rule-${rule.key}`} className="h-full">
                <CardHeader>
                  <CardTitle id={`rule-${rule.key}`} className="text-lg"><MixedText text={ne.pronunciation.rules[rule.key].title} /></CardTitle>
                  <CardDescription><MixedText text={ne.pronunciation.rules[rule.key].body} /></CardDescription>
                </CardHeader>
                <table className="w-full text-left">
                  <caption className="sr-only"><MixedText text={ne.pronunciation.rules[rule.key].title} /></caption>
                  <thead className="text-xs text-ink-muted">
                    <tr>
                      <th scope="col" className="pb-1 font-medium">{ne.pronunciation.written}</th>
                      <th scope="col" className="pb-1 font-medium">{ne.pronunciation.said}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rule.examples.map((e) => (
                      <tr key={e.word}>
                        <td lang="ko" className="py-1.5 text-lg">{e.word}</td>
                        <td lang="ko" className="py-1.5 text-lg font-semibold">[{e.said}]</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </li>
          ))}
        </ul>
        <Card aria-labelledby="pron-quiz-title" className="flex flex-col gap-4">
          <CardHeader>
            <CardTitle id="pron-quiz-title">{ne.pronunciation.quizTitle}</CardTitle>
          </CardHeader>
          <Suspense fallback={<PageSkeleton />}>
            <Quiz />
          </Suspense>
        </Card>
      </div>
    </>
  );
}
