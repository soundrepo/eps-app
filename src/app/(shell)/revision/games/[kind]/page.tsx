import { ArrowLeft } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { GamePlayer } from "@/components/games/game-player";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/states";
import { PageSkeleton } from "@/components/ui/page-skeleton";
import { ne } from "@/i18n";
import { GAME_KINDS, type GameKind } from "@/server/services/games";
import { getGameRound, getGamesHub } from "@/server/views/games";
import { recordGameAction } from "../actions";

export const metadata: Metadata = { title: ne.games.title };
type Props = PageProps<"/revision/games/[kind]">;

/** A key that changes with the round's content, so a new round remounts the player. */
function roundKey(round: NonNullable<ReturnType<typeof getGameRound>>): string {
  if (round.kind === "matching") return round.round.pairs.map((p) => p.wordId).join(".");
  if (round.kind === "ordering") return round.items.map((i) => i.sentenceId + i.shuffledTokens.join("")).join(".");
  return round.items.map((i) => ("wordId" in i ? i.wordId : "") + ("options" in i ? i.options.join("") : "")).join(".");
}

const backLinkClass = "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";

async function Game({ params }: Pick<Props, "params">) {
  const { kind } = await params;
  await connection();
  if (!(GAME_KINDS as readonly string[]).includes(kind)) notFound();
  const k = kind as GameKind;
  if (k === "daily" && getGamesHub().dailyDone) {
    return <EmptyState title={ne.games.dailyDone}>{ne.games.dailyOnce}</EmptyState>;
  }
  const round = getGameRound(k);
  if (!round) return <EmptyState title={ne.games.kinds[k]}>{ne.games.notEnough}</EmptyState>;
  return (
    <>
      <PageHeader title={ne.games.kinds[k]} description={ne.games.desc[k]} className="mb-0" />
      <GamePlayer key={roundKey(round)} round={round} onRecord={recordGameAction} />
    </>
  );
}

export default function GamePage({ params }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <Link href={"/revision/games" as Route} className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.games.backToHub}
      </Link>
      <Suspense fallback={<PageSkeleton />}>
        <Game params={params} />
      </Suspense>
    </div>
  );
}
