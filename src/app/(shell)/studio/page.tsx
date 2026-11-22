import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { StudioScreen } from "@/components/studio/studio-screen";
import { Skeleton } from "@/components/ui/states";
import { ne } from "@/i18n";
import { getStudioView, viewModeFrom } from "@/server/views";

export const metadata: Metadata = { title: ne.studio.title };

async function Studio({ searchParams }: { searchParams: PageProps<"/studio">["searchParams"] }) {
  const { preview } = await searchParams;
  await connection(); // demo dates are relative to now
  return <StudioScreen view={getStudioView(viewModeFrom(preview))} />;
}

export default function StudioPage({ searchParams }: PageProps<"/studio">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Studio searchParams={searchParams} />
    </Suspense>
  );
}
