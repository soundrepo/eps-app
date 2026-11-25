import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  Flame,
  Layers,
  Library,
  Sparkles,
  Timer,
  Trophy,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { ColumnChart } from "@/components/charts/column-chart";
import { MeterList } from "@/components/charts/meter-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoBanner } from "@/components/ui/demo-banner";
import { Ko } from "@/components/ui/lang";
import { PreviewSwitch } from "@/components/ui/preview-switch";
import { ProgressBar } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { LevelCard, RecommendationsCard } from "./motivation-cards";
import { isDashboardEmpty, type DashboardView, type PlanItem } from "@/domain/views/learner";
import { fill, ne } from "@/i18n";
import {
  daysBetweenLocalDates,
  formatDualDateNe,
  formatLocalDateLongNe,
  formatWeekdayShortNe,
  kathmanduLocalDate,
  localDateToInstant,
} from "@/lib/dates";
import { formatHundredthsNe } from "@/lib/numbers";
import { percent } from "@/lib/chart";

const planLabel: Record<PlanItem["key"], string> = {
  reviews: ne.dashboard.planReviews,
  lesson: ne.dashboard.planLesson,
  minutes: ne.dashboard.planMinutes,
};

function Header({ view, now }: { view: DashboardView; now: number }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        <p className="text-lg font-semibold text-accent">
          {view.learnerName ? fill(ne.dashboard.greetingNamed, { name: view.learnerName }) : ne.dashboard.greeting}{" "}
          <Ko>안녕하세요!</Ko>
        </p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{ne.dashboard.title}</h1>
        <p className="text-ink-muted">{fill(ne.dashboard.todayIs, { date: formatDualDateNe(now) })}</p>
      </div>
      <PreviewSwitch basePath="/" mode={view.origin === "demo" ? "demo" : "live"} />
    </header>
  );
}

function FirstSteps() {
  const steps = [
    { icon: Library, title: ne.dashboard.step1Title, body: ne.dashboard.step1Body, href: "/studio/sources/new" },
    { icon: BookOpen, title: ne.dashboard.step2Title, body: ne.dashboard.step2Body, href: "/study" },
    { icon: ClipboardCheck, title: ne.dashboard.step3Title, body: ne.dashboard.step3Body, href: "/exam" },
  ];
  return (
    <section
      aria-labelledby="welcome-title"
      className="relative overflow-hidden rounded-[calc(var(--radius-card)+0.25rem)] border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-accent-soft opacity-80 blur-2xl" />
      <div className="relative flex flex-col gap-6">
        <div className="flex max-w-2xl flex-col gap-2">
          <h2 id="welcome-title" className="text-2xl font-bold tracking-tight sm:text-3xl">
            {ne.dashboard.emptyTitle}
          </h2>
          <p className="text-ink-muted">{ne.dashboard.emptyBody}</p>
        </div>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-line bg-canvas/60 p-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-ink">
                  <s.icon className="size-5" />
                </span>
                <span className="text-sm font-semibold text-ink-muted">{fill(ne.motivation.stepNumber, { n: i + 1 })}</span>
              </div>
              <h3 className="font-semibold">{s.title}</h3>
              <p className="text-sm text-ink-muted">{s.body}</p>
              <Button asChild size="sm" variant="outline" className="mt-auto self-start">
                <Link href={s.href as Route}>
                  {s.title}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function TryDemo() {
  return (
    <Card aria-labelledby="try-demo-title">
      <CardHeader>
        <CardTitle id="try-demo-title" className="flex items-center gap-2">
          <Sparkles aria-hidden="true" className="size-5 text-warm" />
          {ne.dashboard.tryDemoTitle}
        </CardTitle>
        <CardDescription>{ne.dashboard.tryDemoBody}</CardDescription>
      </CardHeader>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="secondary">
          <Link href="/study/vocabulary">{ne.dashboard.tryVocabulary}</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/revision/flashcards">{ne.dashboard.tryFlashcards}</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/?preview=demo" scroll={false}>
            {ne.dashboard.previewAction}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}

function Countdown({ examDate, today }: { examDate: string | null; today: string }) {
  return (
    <Card aria-labelledby="countdown-title">
      <CardHeader>
        <CardTitle id="countdown-title" className="flex items-center gap-2">
          <CalendarClock aria-hidden="true" className="size-5 text-accent" />
          {ne.dashboard.countdownTitle}
        </CardTitle>
      </CardHeader>
      {examDate ? (
        <div className="flex flex-col gap-1">
          <p className="text-4xl font-bold tracking-tight">
            {fill(ne.dashboard.countdownDays, { n: Math.max(0, daysBetweenLocalDates(today, examDate)) })}
          </p>
          <p className="text-sm text-ink-muted">
            {fill(ne.dashboard.countdownDate, { date: formatDualDateNe(localDateToInstant(examDate)) })}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-ink-muted">{ne.dashboard.countdownMissing}</p>
          <Button asChild size="sm" variant="outline" className="self-start">
            <Link href="/settings">{ne.dashboard.countdownAction}</Link>
          </Button>
        </div>
      )}
    </Card>
  );
}

function Populated({ view, today }: { view: DashboardView; today: string }) {
  const weekMinutes = view.weeklyActivity.reduce((a, d) => a + d.minutes, 0);
  const scores = view.recentScores;
  const last = scores.at(-1);
  const previous = scores.at(-2);
  const delta = last && previous ? last.scorePoints - previous.scorePoints : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {view.continueLesson ? (
          <section
            aria-labelledby="continue-title"
            className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-[var(--shadow-card)]"
          >
            <p id="continue-title" className="text-sm font-semibold text-accent">
              {ne.dashboard.continueTitle}
            </p>
            <div className="flex flex-col gap-1">
              <p lang="ko" className="text-3xl font-bold tracking-tight">
                {view.continueLesson.titleKo}
              </p>
              <p className="text-lg text-ink-muted">{view.continueLesson.titleNe}</p>
            </div>
            <ProgressBar
              value={view.continueLesson.progressPercent}
              label={ne.dashboard.continueTitle}
              valueText={fill(ne.dashboard.continueProgress, { n: view.continueLesson.progressPercent })}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-muted">{fill(ne.dashboard.continueProgress, { n: view.continueLesson.progressPercent })}</p>
              <Button asChild>
                <Link href={`/study/lessons/${view.continueLesson.lessonId}` as Route}>
                  {ne.dashboard.continueAction}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </section>
        ) : null}
        <Card aria-labelledby="plan-title">
          <CardHeader>
            <CardTitle id="plan-title">{ne.dashboard.planTitle}</CardTitle>
          </CardHeader>
          <ul className="flex flex-col gap-4">
            {view.plan.map((item) => (
              <li key={item.key} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium">{planLabel[item.key]}</span>
                  <span className="tabular-nums text-ink-muted">{fill(ne.dashboard.planCount, { done: item.done, target: item.target })}</span>
                </div>
                <ProgressBar
                  value={percent(item.done, item.target)}
                  label={planLabel[item.key]}
                  valueText={fill(ne.dashboard.planCount, { done: item.done, target: item.target })}
                  tone={item.done >= item.target ? "success" : "accent"}
                />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RecommendationsCard items={view.recommendations} />
        <LevelCard m={view.motivation} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon={<Flame />} label={ne.dashboard.statStreak} value={fill(ne.dashboard.unitDays, { n: view.streakDays })} />
        <StatTile icon={<Layers />} label={ne.dashboard.statDue} value={fill(ne.dashboard.unitWords, { n: view.reviewsDue })} />
        <StatTile icon={<Trophy />} label={ne.dashboard.statMastered} value={fill(ne.dashboard.unitWords, { n: view.wordsMastered })} />
        <StatTile icon={<Timer />} label={ne.dashboard.statWeekMinutes} value={fill(ne.dashboard.unitMinutes, { n: weekMinutes })} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card aria-labelledby="weekly-title">
          <CardHeader>
            <CardTitle id="weekly-title">{ne.dashboard.weeklyTitle}</CardTitle>
            <CardDescription>{ne.dashboard.weeklyDesc}</CardDescription>
          </CardHeader>
          <ColumnChart
            title={ne.dashboard.weeklyDesc}
            labelHeading={ne.dashboard.weeklyTitle}
            valueHeading={ne.dashboard.planMinutes}
            data={view.weeklyActivity.map((d) => ({
              key: d.localDate,
              label: formatWeekdayShortNe(d.localDate),
              fullLabel: formatLocalDateLongNe(d.localDate),
              value: d.minutes,
              valueText: fill(ne.common.minutes, { n: d.minutes }),
            }))}
          />
        </Card>
        <Card aria-labelledby="scores-title">
          <CardHeader>
            <CardTitle id="scores-title">{ne.dashboard.scoresTitle}</CardTitle>
          </CardHeader>
          {last ? (
            <CardContent>
              <div>
                <p className="text-sm text-ink-muted">{ne.dashboard.lastScore}</p>
                <p className="text-5xl font-bold tracking-tight">
                  {formatHundredthsNe(last.scorePoints)}
                  <span className="text-xl font-medium text-ink-muted"> / {formatHundredthsNe(last.maxPoints)}</span>
                </p>
                {delta !== null ? (
                  <Badge tone={delta > 0 ? "success" : delta < 0 ? "warning" : "neutral"} className="mt-2">
                    {delta > 0
                      ? fill(ne.dashboard.scoreDeltaUp, { delta: formatHundredthsNe(delta) })
                      : delta < 0
                        ? fill(ne.dashboard.scoreDeltaDown, { delta: formatHundredthsNe(-delta) })
                        : ne.dashboard.scoreDeltaSame}
                  </Badge>
                ) : null}
              </div>
              <ul className="flex flex-col divide-y divide-line text-sm">
                {[...scores].reverse().map((s) => (
                  <li key={s.attemptId} className="flex items-center justify-between py-2">
                    <span className="text-ink-muted">{formatDualDateNe(s.takenAt)}</span>
                    <span className="font-semibold tabular-nums">
                      {fill(ne.dashboard.scoreOutOf, { score: formatHundredthsNe(s.scorePoints), max: formatHundredthsNe(s.maxPoints) })}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-ink-subtle">{ne.exam.scoreNote}</p>
            </CardContent>
          ) : (
            <p className="text-ink-muted">{ne.dashboard.scoresEmpty}</p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card aria-labelledby="weak-title">
          <CardHeader>
            <CardTitle id="weak-title">{ne.dashboard.weakTitle}</CardTitle>
            <CardDescription>{ne.dashboard.weakDesc}</CardDescription>
          </CardHeader>
          <MeterList
            title={ne.dashboard.weakTitle}
            rows={view.weakAreas.map((w) => ({
              key: w.key,
              label: ne.families[w.key],
              sublabel: w.section === "reading" ? ne.exam.sectionReading : ne.exam.sectionListening,
              value: w.correct,
              total: w.total,
            }))}
          />
        </Card>
        <Countdown examDate={view.examDate} today={today} />
      </div>
    </div>
  );
}

/** Home dashboard: honest first-run state for a new learner, populated layout for demo/real data. */
export function DashboardScreen({ view, now }: { view: DashboardView; now: number }) {
  const today = kathmanduLocalDate(now);
  const empty = view.origin === "live" && isDashboardEmpty(view);

  return (
    <>
      <Header view={view} now={now} />
      {view.origin === "demo" ? <DemoBanner kind="data" className="mb-6" /> : null}
      {empty ? (
        <div className="flex flex-col gap-6">
          <FirstSteps />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <TryDemo />
            <Countdown examDate={view.examDate} today={today} />
          </div>
        </div>
      ) : (
        <Populated view={view} today={today} />
      )}
    </>
  );
}
