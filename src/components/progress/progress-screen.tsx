import { BarChart3, CalendarDays, ClipboardCheck, Layers, Timer } from "lucide-react";
import Link from "next/link";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { MeterList } from "@/components/charts/meter-list";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { PageHeader } from "@/components/shell/page-header";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoBanner } from "@/components/ui/demo-banner";
import { PreviewSwitch } from "@/components/ui/preview-switch";
import { StatTile } from "@/components/ui/stat-tile";
import { EmptyState } from "@/components/ui/states";
import { isProgressEmpty, type ProgressView } from "@/domain/views/learner";
import { fill, ne } from "@/i18n";
import { formatDayMonthShortNe, formatDualDateNe, localDateToInstant } from "@/lib/dates";
import { formatHundredthsNe, formatNumberNe } from "@/lib/numbers";

const definitions = [
  ne.progress.defMinutes,
  ne.progress.defScore,
  ne.progress.defAccuracy,
  ne.progress.defMastered,
  ne.progress.defStreak,
  ne.progress.defXp,
  ne.progress.defLevel,
  ne.progress.defBadges,
  ne.progress.defRecommendations,
];

function Definitions() {
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="definitions">
        <AccordionTrigger>
          <span className="font-semibold">{ne.progress.definitionsTitle}</span>
        </AccordionTrigger>
        <AccordionContent>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-ink-muted">
            {definitions.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function Populated({ view }: { view: ProgressView }) {
  const sortedFamilies = [...view.familyAccuracy].sort((a, b) => a.correct / a.total - b.correct / b.total);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile icon={<Timer />} label={ne.progress.totalMinutes} value={fill(ne.common.minutes, { n: view.totals.minutes })} />
        <StatTile icon={<CalendarDays />} label={ne.progress.activeDays} value={fill(ne.common.days, { n: view.totals.activeDays })} />
        <StatTile icon={<Layers />} label={ne.progress.reviewsDone} value={formatNumberNe(view.totals.reviewsDone)} />
        <StatTile icon={<ClipboardCheck />} label={ne.progress.mocksTaken} value={formatNumberNe(view.totals.mocksTaken)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card aria-labelledby="weekly-progress-title">
          <CardHeader>
            <CardTitle id="weekly-progress-title">{ne.progress.weeklyTitle}</CardTitle>
            <CardDescription>{ne.progress.weeklyDesc}</CardDescription>
          </CardHeader>
          <ColumnChart
            title={ne.progress.weeklyTitle}
            labelHeading={ne.progress.weeklyTitle}
            valueHeading={ne.dashboard.planMinutes}
            data={view.weeklyMinutes.map((w) => {
              const start = localDateToInstant(w.weekStart);
              return {
                key: w.weekStart,
                label: formatDayMonthShortNe(w.weekStart),
                fullLabel: fill(ne.progress.weekOf, { date: formatDualDateNe(start) }),
                value: w.minutes,
                valueText: fill(ne.common.minutes, { n: w.minutes }),
              };
            })}
          />
        </Card>
        <Card aria-labelledby="score-history-title">
          <CardHeader>
            <CardTitle id="score-history-title">{ne.progress.scoreTitle}</CardTitle>
            <CardDescription>{ne.progress.scoreDesc}</CardDescription>
          </CardHeader>
          <LineChart
            title={ne.progress.scoreTitle}
            labelHeading={ne.progress.scoreTitle}
            valueHeading={ne.dashboard.lastScore}
            yMax={100}
            yTicks={[0, 25, 50, 75, 100]}
            data={view.scoreHistory.map((s, i) => ({
              key: s.attemptId,
              label: fill(ne.progress.attempt, { n: i + 1 }),
              fullLabel: `${fill(ne.progress.attempt, { n: i + 1 })} · ${formatDualDateNe(s.takenAt)}`,
              value: s.scorePoints / 100,
              valueText: fill(ne.dashboard.scoreOutOf, {
                score: formatHundredthsNe(s.scorePoints),
                max: formatHundredthsNe(s.maxPoints),
              }),
            }))}
          />
          <p className="mt-3 text-xs text-ink-subtle">{ne.exam.scoreNote}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col gap-6">
          <Card aria-labelledby="section-accuracy-title">
            <CardHeader>
              <CardTitle id="section-accuracy-title">{ne.progress.sectionTitle}</CardTitle>
            </CardHeader>
            <MeterList
              title={ne.progress.sectionTitle}
              rows={view.sectionAccuracy.map((s) => ({
                key: s.key,
                label: s.key === "reading" ? ne.exam.sectionReading : ne.exam.sectionListening,
                value: s.correct,
                total: s.total,
              }))}
            />
          </Card>
          <Card aria-labelledby="vocab-state-title">
            <CardHeader>
              <CardTitle id="vocab-state-title">{ne.progress.vocabTitle}</CardTitle>
            </CardHeader>
            <SegmentedBar
              title={ne.progress.vocabTitle}
              segments={[
                { key: "mastered", label: ne.progress.vocabMastered, value: view.vocabulary.mastered, className: "bg-viz-1" },
                { key: "learning", label: ne.progress.vocabLearning, value: view.vocabulary.learning, className: "bg-viz-1/55" },
                { key: "new", label: ne.progress.vocabNew, value: view.vocabulary.new, className: "bg-viz-track" },
              ]}
            />
          </Card>
        </div>
        <Card aria-labelledby="family-accuracy-title">
          <CardHeader>
            <CardTitle id="family-accuracy-title">{ne.progress.familyTitle}</CardTitle>
            <CardDescription>{ne.progress.familyDesc}</CardDescription>
          </CardHeader>
          <MeterList
            title={ne.progress.familyTitle}
            rows={sortedFamilies.map((f) => ({
              key: f.key,
              label: ne.families[f.key],
              sublabel: f.section === "reading" ? ne.exam.sectionReading : ne.exam.sectionListening,
              value: f.correct,
              total: f.total,
            }))}
          />
        </Card>
      </div>
      <Definitions />
    </div>
  );
}

export function ProgressScreen({ view }: { view: ProgressView }) {
  const empty = view.origin === "live" && isProgressEmpty(view);
  return (
    <>
      <PageHeader
        title={ne.progress.title}
        description={ne.progress.description}
        actions={<PreviewSwitch basePath="/progress" mode={view.origin === "demo" ? "demo" : "live"} />}
      />
      {view.origin === "demo" ? <DemoBanner kind="data" className="mb-6" /> : null}
      {empty ? (
        <div className="flex flex-col gap-6">
          <EmptyState
            icon={<BarChart3 />}
            title={ne.progress.emptyTitle}
            action={
              <Button asChild variant="secondary">
                <Link href="/progress?preview=demo" scroll={false}>
                  {ne.dashboard.previewAction}
                </Link>
              </Button>
            }
          >
            {ne.progress.emptyBody}
          </EmptyState>
          <Definitions />
        </div>
      ) : (
        <Populated view={view} />
      )}
    </>
  );
}
