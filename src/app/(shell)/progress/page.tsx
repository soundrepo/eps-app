import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProgressScreen } from "@/components/progress/progress-screen";
import { Skeleton } from "@/components/ui/states";
import { ne } from "@/i18n";
import { getProgressView, viewModeFrom } from "@/server/views";

export const metadata: Metadata = { title: ne.progress.title };

async function Progress({ searchParams }: { searchParams: PageProps<"/progress">["searchParams"] }) {
  const { preview } = await searchParams;
  await connection(); // demo dates are relative to now
  return <ProgressScreen view={getProgressView(viewModeFrom(preview))} />;
}

export default function ProgressPage({ searchParams }: PageProps<"/progress">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Progress searchParams={searchParams} />
    </Suspense>
  );
}
