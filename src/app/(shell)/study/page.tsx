import { ArrowRight, Briefcase, CheckCircle2, CircleDashed, Lock, PencilLine } from "lucide-react";
import type { Metadata, Route } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { ContentEmpty } from "@/components/study/content-empty";
import { StudyNav } from "@/components/study/study-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DemoBanner } from "@/components/ui/demo-banner";
import { buttonVariants } from "@/components/ui/button";
import { DisabledAction } from "@/components/ui/disabled-action";
import { ProgressBar } from "@/components/ui/progress";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { EmptyState } from "@/components/ui/states";
import { HangulWatermark } from "@/components/ui/watermark";
import type { LearningPartKey, LessonSummaryView } from "@/domain/views/content";
import { MixedText } from "@/components/ui/lang";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { getLearningPath } from "@/server/views";

export const metadata: Metadata = { title: ne.study.title };

const partCopy: Record<LearningPartKey, { title: string; desc: string }> = {
  basics: { title: ne.study.partBasics, desc: ne.study.partBasicsDesc },
  daily: { title: ne.study.partDaily, desc: ne.study.partDailyDesc },
  workplace: { title: ne.study.partWorkplace, desc: ne.study.partWorkplaceDesc },
};

const statusText = {
  not_started: ne.study.statusNotStarted,
  in_progress: ne.study.statusInProgress,
  done: ne.study.statusDone,
} as const;

function LessonRow({ lesson }: { lesson: LessonSummaryView }) {
  const StatusIcon = !lesson.available ? Lock : lesson.status === "done" ? CheckCircle2 : lesson.status === "in_progress" ? PencilLine : CircleDashed;
  return (
    <li
      className={cn(
        "flex flex-col gap-4 rounded-[var(--radius-card)] border p-5 sm:flex-row sm:items-center",
        lesson.available ? "border-line bg-surface shadow-[var(--shadow-card)]" : "border-dashed border-line-strong bg-surface/50",
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-2xl text-lg font-bold",
            lesson.available ? "bg-accent text-accent-ink" : "bg-surface-sunken text-ink-subtle",
          )}
        >
          {lesson.number}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-semibold text-ink-muted">{fill(ne.study.lessonNumber, { n: lesson.number })}</p>
          <h3 lang="ko" className="text-xl font-bold">
            {lesson.titleKo}
          </h3>
          <p className="text-ink-muted">{lesson.titleNe}</p>
          {lesson.available ? (
            <div className="mt-2 flex items-center gap-3">
              <Badge tone={lesson.status === "done" ? "success" : lesson.status === "in_progress" ? "accent" : "neutral"}>
                <StatusIcon aria-hidden="true" />
                {statusText[lesson.status]}
              </Badge>
              {lesson.status === "in_progress" ? (
                <ProgressBar
                  value={lesson.progressPercent}
                  label={lesson.titleNe}
                  valueText={fill(ne.dashboard.continueProgress, { n: lesson.progressPercent })}
                  className="max-w-40"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className="sm:w-64 sm:shrink-0">
        {lesson.available ? (
          <Button asChild className="w-full sm:w-auto">
            <Link href={`/study/lessons/${lesson.id}` as Route}>
              {ne.study.lessonOpen}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <DisabledAction variant="outline" size="sm" icon={<Lock aria-hidden="true" />} reason={ne.study.lessonLockedReason}>
            {ne.study.lessonLocked}
          </DisabledAction>
        )}
      </div>
    </li>
  );
}

async function LearningPath() {
  await connection();
  const path = getLearningPath();
  const total = path.items.reduce((n, p) => n + p.lessons.length, 0);
  if (total === 0) return <ContentEmpty title={ne.study.emptyTitle} />;
  return (
    <div className="flex flex-col gap-8">
      {path.origin === "demo" ? <DemoBanner kind="content" /> : null}
      {path.items
        .filter((part) => part.lessons.length > 0 || part.key === "workplace")
        .map((part) => (
          <section key={part.key} aria-labelledby={`part-${part.key}`} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 id={`part-${part.key}`} className="flex items-center gap-3 text-xl font-bold">
                {partCopy[part.key].title}
                {part.lessons.length ? <Badge>{fill(ne.study.lessonsCount, { n: part.lessons.length })}</Badge> : null}
              </h2>
              <p className="text-ink-muted">{partCopy[part.key].desc}</p>
            </div>
            {part.lessons.length ? (
              <ol className="flex flex-col gap-3">
                {part.lessons.map((lesson) => (
                  <LessonRow key={lesson.id} lesson={lesson} />
                ))}
              </ol>
            ) : (
              <EmptyState icon={<Briefcase />} title={partCopy[part.key].title}>
                {ne.study.workplaceEmpty}
              </EmptyState>
            )}
          </section>
        ))}
    </div>
  );
}

export default function StudyPage() {
  return (
    <>
      <PageHeader title={ne.study.title} description={ne.study.description} />
      <StudyNav />
      <div className="flex flex-col gap-8">
        <section
          aria-labelledby="hangul-title"
          className="relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]"
        >
          <HangulWatermark text="가나다" className="absolute -right-4 -top-2 h-28 w-auto sm:h-36" />
          <div className="relative flex flex-col gap-3 sm:max-w-xl">
            <h2 id="hangul-title" className="text-xl font-bold">
              {ne.study.hangulTitle}
            </h2>
            <p className="text-ink-muted"><MixedText text={ne.study.hangulBody} /></p>
            <Link href={"/study/hangul" as Route} className={buttonVariants({ variant: "secondary", className: "self-start" })}>
              {ne.study.hangulAction}
            </Link>
          </div>
        </section>
        <Suspense fallback={<PageSkeleton />}>
          <LearningPath />
        </Suspense>
      </div>
    </>
  );
}
