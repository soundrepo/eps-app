import { connection } from "next/server";
import { Suspense } from "react";
import { DashboardScreen } from "@/components/dashboard/dashboard-screen";
import { Skeleton } from "@/components/ui/states";
import { systemClock } from "@/server/clock";
import { getDashboardView, viewModeFrom } from "@/server/views";

async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { preview } = await searchParams; // runtime data: rendered per request
  const mode = viewModeFrom(preview);
  await connection(); // the dashboard reads the current time
  return <DashboardScreen view={getDashboardView(mode)} now={systemClock.now()} />;
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}
