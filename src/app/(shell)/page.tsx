import { CalendarDays, Circle, CircleCheck, CircleDot, Settings2 } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExamFormatCard } from "@/components/exam/exam-format-card";
import { HealthStatus } from "@/components/settings/health-status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DisabledAction } from "@/components/ui/disabled-action";
import { Ko } from "@/components/ui/lang";
import { Skeleton } from "@/components/ui/states";
import { DEFAULT_EXAM_PRESET_KEY, getExamPreset } from "@/config/exam-presets";
import { ROADMAP, type PhaseStatus } from "@/config/roadmap";
import { fill, ne } from "@/i18n";
import { formatAdNe, formatBsNe } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { systemClock } from "@/server/clock";
import { getSystemHealth } from "@/server/services/health";

async function TodayDate() {
  await connection(); // "today" is per-request, not a build-time value
  const now = systemClock.now();
  const bs = formatBsNe(now);
  return (
    <div className="flex flex-col gap-0.5">
      {bs ? <p className="text-2xl font-bold tracking-tight">{bs}</p> : null}
      <p className={cn(bs ? "text-ink-muted" : "text-2xl font-bold")}>{formatAdNe(now)}</p>
    </div>
  );
}

async function SystemHealth() {
  await connection();
  return <HealthStatus report={getSystemHealth()} />;
}

const statusIcon: Record<PhaseStatus, typeof Circle> = { done: CircleCheck, current: CircleDot, upcoming: Circle };
const statusText: Record<PhaseStatus, string> = {
  done: ne.home.statusDone,
  current: ne.home.statusCurrent,
  upcoming: ne.home.statusUpcoming,
};

export default function HomePage() {
  const preset = getExamPreset(DEFAULT_EXAM_PRESET_KEY);

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden rounded-[calc(var(--radius-card)+0.25rem)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-accent-soft opacity-80 blur-2xl"
        />
        {/* Decorative Hangul watermark, drawn as SVG so it is not treated as readable text. */}
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 400 160"
          className="pointer-events-none absolute -bottom-8 right-2 h-40 w-auto select-none fill-accent opacity-10 sm:h-56"
        >
          <text x="400" y="140" textAnchor="end" lang="ko" style={{ fontFamily: "var(--font-ko)", fontWeight: 700, fontSize: 150 }}>
            한글
          </text>
        </svg>
        <div className="relative flex max-w-2xl flex-col gap-4">
          <p className="text-lg font-semibold text-accent">
            {ne.home.greetingNe} <Ko>안녕하세요!</Ko>
          </p>
          <h1 id="hero-title" className="text-3xl font-bold tracking-tight sm:text-5xl">
            {ne.home.heroTitle}
          </h1>
          <p className="text-lg text-ink-muted">{ne.home.heroBody}</p>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start">
            <DisabledAction size="lg" reason={ne.home.startLearningReason}>
              {ne.home.startLearning}
            </DisabledAction>
            <Button asChild variant="outline" size="lg" className="shrink-0 whitespace-nowrap">
              <Link href="/settings">
                <Settings2 aria-hidden="true" />
                {ne.home.settingsLink}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays aria-hidden="true" className="size-5 text-accent" />
              {ne.home.todayTitle}
            </CardTitle>
            <CardDescription>{ne.home.todayNote}</CardDescription>
          </CardHeader>
          <Suspense fallback={<Skeleton className="h-16 w-48" />}>
            <TodayDate />
          </Suspense>
        </Card>
        <ExamFormatCard preset={preset} />
      </div>

      <Card aria-labelledby="roadmap-title">
        <CardHeader>
          <CardTitle id="roadmap-title">{ne.home.roadmapTitle}</CardTitle>
          <CardDescription>{ne.home.roadmapBody}</CardDescription>
        </CardHeader>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ROADMAP.map(({ phase, title, status }) => {
            const Icon = statusIcon[status];
            return (
              <li
                key={phase}
                className={cn(
                  "flex items-center gap-3 rounded-[var(--radius-control)] border p-3",
                  status === "current" ? "border-accent bg-accent-soft" : "border-line bg-surface",
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn("size-5 shrink-0", status === "upcoming" ? "text-ink-subtle" : "text-accent")}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs font-semibold text-ink-muted">{fill(ne.home.roadmapPhase, { n: phase })}</span>
                  <span className="font-medium leading-snug">{title}</span>
                </span>
                <Badge tone={status === "done" ? "success" : status === "current" ? "accent" : "neutral"} className="ml-auto">
                  {statusText[status]}
                </Badge>
              </li>
            );
          })}
        </ol>
      </Card>

      <Card aria-labelledby="health-title">
        <CardHeader>
          <CardTitle id="health-title">{ne.health.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <SystemHealth />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
