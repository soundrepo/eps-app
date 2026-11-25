import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExamRunner } from "@/components/exam/exam-runner";
import { Skeleton } from "@/components/ui/states";
import { ne } from "@/i18n";
import { getAttemptScreen } from "@/server/views/exam";
import { attemptStateAction, audioEventAction, finishSectionAction, saveAnswerAction } from "../../../../(shell)/exam/actions";

export const metadata: Metadata = { title: ne.exam.title };

type Props = PageProps<"/exam/attempt/[id]">;

export default function AttemptPage({ params }: Props) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-[70dvh]" />}>
      <Attempt params={params} />
    </Suspense>
  );
}

async function Attempt({ params }: Pick<Props, "params">) {
  const { id } = await params;
  await connection();
  const view = getAttemptScreen(id);
  if (!view) notFound();
  if (view.status !== "in_progress") {
    return (
      <div className="mx-auto flex max-w-lg flex-col gap-4 p-6">
        <p>{ne.runner.finishing}</p>
        <Link className="font-semibold text-accent underline" href={`/exam/results/${id}` as `/exam/results/${string}`}>
          {ne.results.title}
        </Link>
      </div>
    );
  }
  return (
    <ExamRunner
      initial={view}
      actions={{ state: attemptStateAction, save: saveAnswerAction, audio: audioEventAction, finishSection: finishSectionAction }}
    />
  );
}
