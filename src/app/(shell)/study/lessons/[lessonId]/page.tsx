import { ArrowLeft, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SaveLessonOffline } from "@/components/pwa/offline";
import { LessonTabs } from "@/components/study/lesson-tabs";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoBadge, DemoBanner } from "@/components/ui/demo-banner";
import { MixedText } from "@/components/ui/lang";
import { ProgressBar } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/states";
import { fill, ne } from "@/i18n";
import { getLesson, getStudyPreferences } from "@/server/views";

// Lessons come from the local database, so they render on request (no build-time params:
// the build must never depend on a learner's data).
export async function generateMetadata({ params }: PageProps<"/study/lessons/[lessonId]">): Promise<Metadata> {
  const { lessonId } = await params;
  await connection();
  const lesson = getLesson(lessonId);
  return { title: lesson ? lesson.titleNe : ne.errors.notFoundTitle };
}

/** params are awaited inside <Suspense> so navigation stays instant (Partial Prefetching). */
export default function LessonPage({ params }: PageProps<"/study/lessons/[lessonId]">) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <Lesson params={params} />
    </Suspense>
  );
}

function LessonSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

async function Lesson({ params }: { params: PageProps<"/study/lessons/[lessonId]">["params"] }) {
  const { lessonId } = await params;
  await connection();
  const lesson = getLesson(lessonId);
  if (!lesson) notFound();
  const preferences = getStudyPreferences();

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/study"
        className="inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.lesson.backToPath}
      </Link>

      <header className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">{fill(ne.study.lessonNumber, { n: lesson.number })}</Badge>
          {lesson.origin === "demo" ? <DemoBadge /> : null}
        </div>
        <div className="flex flex-col gap-1">
          <h1 lang="ko" className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            {lesson.titleKo}
          </h1>
          <p className="text-xl text-ink-muted">{lesson.titleNe}</p>
        </div>
        <div className="flex max-w-md flex-col gap-1.5">
          <ProgressBar
            value={lesson.progressPercent}
            label={lesson.titleNe}
            valueText={fill(ne.dashboard.continueProgress, { n: lesson.progressPercent })}
          />
          <p className="text-sm text-ink-muted">{fill(ne.dashboard.continueProgress, { n: lesson.progressPercent })}</p>
        </div>
        <SaveLessonOffline
          lessonId={lesson.id}
          title={`${lesson.titleKo} — ${lesson.titleNe}`}
          audioUrls={lesson.dialogues.flatMap((d) => (d.audioId ? [`/api/media/${d.audioId}`] : []))}
        />
      </header>

      {lesson.origin === "demo" ? <DemoBanner kind="content" /> : null}

      <Card aria-labelledby={`objectives-title-${lesson.id}`}>
        <CardHeader>
          <CardTitle id={`objectives-title-${lesson.id}`} className="flex items-center gap-2">
            <Target aria-hidden="true" className="size-5 text-accent" />
            {ne.lesson.objectivesTitle}
          </CardTitle>
        </CardHeader>
        <ul className="grid gap-2 sm:grid-cols-3">
          {lesson.objectivesNe.map((o) => (
            <li key={o} className="rounded-[var(--radius-control)] bg-surface-sunken p-3 text-sm">
              <MixedText text={o} />
            </li>
          ))}
        </ul>
      </Card>

      <LessonTabs lesson={lesson} preferences={preferences} />
    </div>
  );
}
