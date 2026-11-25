import { BookOpenText, ClipboardCheck, Headphones, History, Shuffle, Target, XCircle, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExamFormatCard } from "@/components/exam/exam-format-card";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { DisabledAction } from "@/components/ui/disabled-action";
import { Notice } from "@/components/ui/notice";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { EmptyState } from "@/components/ui/states";
import { DEFAULT_EXAM_PRESET_KEY, getExamPreset, presetTotals, type ExamPreset } from "@/config/exam-presets";
import { presetShortfalls, type QuestionBankCounts } from "@/domain/views/exam";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { LessonPracticeStart, StartTestButton } from "@/components/exam/start-test";
import { buttonVariants } from "@/components/ui/button";
import { formatDualDateNe } from "@/lib/dates";
import { formatHundredthsNe } from "@/lib/numbers";
import { getExamCentreView } from "@/server/views";
import { getExamStartView } from "@/server/views/exam";
import type { Route } from "next";
import Link from "next/link";
import { startAttemptAction } from "./actions";

export const metadata: Metadata = { title: ne.exam.title };

const sectionName = { reading: ne.exam.sectionReading, listening: ne.exam.sectionListening } as const;

interface TestCard {
  key: string;
  /** Attempt kind passed to the start action. */
  kind?: "full_mock" | "reading" | "listening" | "random" | "mistakes";
  count?: number;
  lessons?: { id: string; titleKo: string; titleNe: string; questions: number }[];
  icon: LucideIcon;
  title: string;
  description: string;
  /** For preset-based tests: composition + readiness come from the preset and the bank. */
  preset?: ExamPreset;
  /** Practice modes that need a non-preset condition. */
  blockedReason?: string;
  featured?: boolean;
}

function TestCardView({ card, bank }: { card: TestCard; bank: QuestionBankCounts }) {
  const shortfalls = card.preset ? presetShortfalls(card.preset, bank) : [];
  const totals = card.preset ? presetTotals(card.preset) : null;
  const ready = card.preset ? shortfalls.length === 0 : !card.blockedReason;
  const reason = card.preset ? ne.exam.reasonBank : (card.blockedReason ?? "");

  return (
    <li
      className={cn(
        "flex flex-col gap-4 rounded-[var(--radius-card)] border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6",
        card.featured ? "border-accent/40 md:col-span-2" : "border-line",
      )}
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-2xl",
            card.featured ? "bg-accent text-accent-ink" : "bg-accent-soft text-accent-soft-ink",
          )}
        >
          <card.icon className="size-6" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-lg font-semibold">{card.title}</h3>
          <p className="text-ink-muted">{card.description}</p>
          {totals ? (
            <p className="text-sm font-medium">
              {fill(ne.exam.totals, { questions: totals.questions, marks: totals.points / 100, minutes: totals.durationSec / 60 })}
            </p>
          ) : null}
        </div>
      </div>
      {card.preset ? (
        <ul className="flex flex-wrap gap-2">
          {card.preset.sections.map((s) => {
            const have = bank[s.section];
            return (
              <li key={s.section}>
                <Badge tone={have >= s.questionCount ? "success" : "neutral"}>
                  {fill(ne.exam.bankCount, { section: sectionName[s.section], have, need: s.questionCount })}
                </Badge>
              </li>
            );
          })}
        </ul>
      ) : null}
      {!ready ? (
        <DisabledAction variant={card.featured ? "primary" : "outline"} reason={reason} className="mt-auto">
          {ne.exam.start}
        </DisabledAction>
      ) : card.lessons ? (
        <LessonPracticeStart lessons={card.lessons} onStart={startAttemptAction} />
      ) : card.kind ? (
        <StartTestButton input={{ kind: card.kind, count: card.count }} onStart={startAttemptAction} variant={card.featured ? "primary" : "outline"} />
      ) : null}
    </li>
  );
}

async function ExamCentre() {
  await connection();
  const view = getExamCentreView();
  const start = getExamStartView();
  const full = getExamPreset(DEFAULT_EXAM_PRESET_KEY);
  const bankTotal = view.bank.reading + view.bank.listening;
  const cards: TestCard[] = [
    { key: "full", kind: "full_mock", icon: ClipboardCheck, title: ne.exam.fullTitle, description: ne.exam.fullDesc, preset: full, featured: true },
    { key: "reading", kind: "reading", icon: BookOpenText, title: ne.exam.readingTitle, description: ne.exam.readingDesc, preset: getExamPreset("reading_only") },
    { key: "listening", kind: "listening", icon: Headphones, title: ne.exam.listeningTitle, description: ne.exam.listeningDesc, preset: getExamPreset("listening_only") },
    {
      key: "topic",
      icon: Target,
      title: ne.exam.topicTitle,
      description: ne.exam.topicDesc,
      lessons: start.lessonsWithQuestions,
      blockedReason: start.lessonsWithQuestions.length ? undefined : ne.exam.reasonLessons,
    },
    { key: "random", kind: "random", count: 10, icon: Shuffle, title: ne.exam.randomTitle, description: ne.exam.randomDesc, blockedReason: bankTotal ? undefined : ne.exam.reasonBank },
    {
      key: "mistakes",
      kind: "mistakes",
      count: 20,
      icon: XCircle,
      title: ne.exam.mistakesTitle,
      description: ne.exam.mistakesDesc,
      blockedReason: view.bank.mistakes === 0 ? ne.exam.reasonMistakes : undefined,
    },
  ];

  return (
    <>
      <div className="flex flex-col gap-8">
        {start.active.length ? (
          <Notice tone="info" title={ne.exam.activeTitle}>
            <span className="flex flex-col items-start gap-2">
              {start.active.map((a) => (
                <Link key={a.id} href={`/exam/attempt/${a.id}` as Route} className={buttonVariants({ size: "sm" })} data-testid="continue-attempt">
                  {fill(ne.exam.continueAttempt, { date: formatDualDateNe(a.startedAt) })}
                </Link>
              ))}
            </span>
          </Notice>
        ) : null}
        <section aria-labelledby="tests-title" className="flex flex-col gap-4">
          <h2 id="tests-title" className="text-xl font-bold">
            {ne.exam.testsTitle}
          </h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {cards.map((card) => (
              <TestCardView key={card.key} card={card} bank={view.bank} />
            ))}
          </ul>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <ExamFormatCard preset={full} />
          <div className="flex flex-col gap-4">
            <section aria-labelledby="history-title">
              <h2 id="history-title" className="sr-only">
                {ne.exam.historyTitle}
              </h2>
              {view.history.length ? (
                <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5">
                  <h3 className="font-semibold">{ne.exam.historyTitle}</h3>
                  <ol className="flex flex-col divide-y divide-line" data-testid="exam-history">
                    {view.history.map((h) => (
                      <li key={h.attemptId}>
                        <Link href={`/exam/results/${h.attemptId}` as Route} className="flex items-center justify-between gap-3 py-2.5 hover:text-accent">
                          <span className="text-sm">{formatDualDateNe(h.takenAt)}</span>
                          <span className="font-semibold tabular-nums">{`${formatHundredthsNe(h.scorePoints)} / ${formatHundredthsNe(h.maxPoints)}`}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <EmptyState icon={<History />} title={ne.exam.historyEmpty}>
                  {ne.exam.historyEmptyBody}
                </EmptyState>
              )}
            </section>
            <Notice tone="warning">{ne.exam.scoreNote}</Notice>
          </div>
        </div>
      </div>
    </>
  );
}

export default function ExamPage() {
  return (
    <>
      <PageHeader title={ne.exam.title} description={ne.exam.description} />
      <div className="flex flex-col gap-8">
        <Notice tone="info">{ne.exam.modeNote}</Notice>
        <Suspense fallback={<PageSkeleton />}>
          <ExamCentre />
        </Suspense>
      </div>
    </>
  );
}
