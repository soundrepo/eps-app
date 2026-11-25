import { CalendarCheck, CheckCircle2, Ear, Images, Keyboard, ListOrdered, Puzzle, SquareDashed, Spline, type LucideIcon } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RevisionNav } from "@/components/revision/revision-nav";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { DisabledAction } from "@/components/ui/disabled-action";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { ne } from "@/i18n";
import { getGamesHub } from "@/server/views/games";

export const metadata: Metadata = { title: ne.games.title };

const GAMES: { kind: "daily" | "matching" | "meaning" | "fill_blank" | "ordering" | "typing"; icon: LucideIcon }[] = [
  { kind: "daily", icon: CalendarCheck },
  { kind: "matching", icon: Puzzle },
  { kind: "meaning", icon: Spline },
  { kind: "fill_blank", icon: SquareDashed },
  { kind: "ordering", icon: ListOrdered },
  { kind: "typing", icon: Keyboard },
];

async function Hub() {
  await connection();
  const hub = getGamesHub();
  return (
    <ul className="grid gap-4 md:grid-cols-2" data-testid="games-hub">
      {GAMES.map(({ kind, icon: Icon }) => (
        <li key={kind} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-ink">
              <Icon className="size-5" />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-semibold">{ne.games.kinds[kind]}</h2>
              <p className="text-sm text-ink-muted">{ne.games.desc[kind]}</p>
            </div>
          </div>
          {kind === "daily" && hub.dailyDone ? (
            <Badge tone="success" className="self-start">
              <CheckCircle2 aria-hidden="true" />
              {ne.games.dailyDone}
            </Badge>
          ) : hub.available[kind] ? (
            <Link href={`/revision/games/${kind}` as Route} className={buttonVariants({ variant: kind === "daily" ? "primary" : "outline", className: "mt-auto self-start" })}>
              {ne.games.play}
            </Link>
          ) : (
            <DisabledAction variant="outline" reason={ne.games.notEnough} className="mt-auto">
              {ne.games.play}
            </DisabledAction>
          )}
        </li>
      ))}
      <li className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Images aria-hidden="true" className="size-5" />{ne.games.picture}</h2>
        <DisabledAction variant="outline" reason={ne.games.pictureReason}>{ne.games.play}</DisabledAction>
      </li>
      <li className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Ear aria-hidden="true" className="size-5" />{ne.games.listeningId}</h2>
        <DisabledAction variant="outline" reason={ne.games.listeningReason}>{ne.games.play}</DisabledAction>
      </li>
    </ul>
  );
}

export default function GamesPage() {
  return (
    <>
      <PageHeader title={ne.games.title} description={ne.games.description} />
      <RevisionNav />
      <Suspense fallback={<PageSkeleton />}>
        <Hub />
      </Suspense>
    </>
  );
}
