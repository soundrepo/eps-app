import { ArrowRight, Award, Lightbulb, Medal } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import type { Recommendation } from "@/domain/progress/motivation";
import type { MotivationView } from "@/domain/views/learner";
import { fill, ne } from "@/i18n";
import { formatDualDateNe } from "@/lib/dates";
import { formatNumberNe } from "@/lib/numbers";

function recommendationText(r: Recommendation): string {
  if (r.key === "weak_family" && r.family) {
    return fill(ne.motivation.rec.weak_family, { family: ne.families[r.family as keyof typeof ne.families] ?? r.family });
  }
  return ne.motivation.rec[r.key];
}

/** What to do next, from the learner's own data (never generic filler). */
export function RecommendationsCard({ items }: { items: readonly Recommendation[] }) {
  return (
    <Card aria-labelledby="recs-title">
      <CardHeader>
        <CardTitle id="recs-title" className="flex items-center gap-2">
          <Lightbulb aria-hidden="true" className="size-5 text-warm" />
          {ne.motivation.recTitle}
        </CardTitle>
      </CardHeader>
      {items.length ? (
        <ol className="flex flex-col gap-2" data-testid="recommendations">
          {items.map((r, i) => (
            <li key={`${r.key}-${i}`}>
              <Link href={r.href as Route} className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-line px-4 py-3 hover:bg-surface-sunken">
                <span>{recommendationText(r)}</span>
                <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-ink-subtle" />
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-ink-muted">{ne.motivation.recNone}</p>
      )}
    </Card>
  );
}

/** Level, XP towards the next level and earned milestone badges. */
export function LevelCard({ m }: { m: MotivationView }) {
  const inLevel = m.xp - m.levelStart;
  const span = m.levelNext - m.levelStart;
  return (
    <Card aria-labelledby="level-title">
      <CardHeader>
        <CardTitle id="level-title" className="flex items-center gap-2">
          <Award aria-hidden="true" className="size-5 text-accent" />
          {fill(ne.motivation.level, { n: m.level })}
        </CardTitle>
        <CardDescription>{fill(ne.motivation.xpTotal, { n: m.xp })}</CardDescription>
      </CardHeader>
      <div className="flex flex-col gap-2">
        <ProgressBar value={m.levelPercent} label={ne.motivation.toNextLevel} valueText={fill(ne.motivation.xpProgress, { done: inLevel, total: span })} />
        <p className="text-sm text-ink-muted" data-testid="xp-progress">
          {fill(ne.motivation.xpProgress, { done: inLevel, total: span })} · {fill(ne.motivation.longest, { n: m.longestStreak })}
        </p>
      </div>
      <div className="mt-5 flex flex-col gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Medal aria-hidden="true" className="size-4 text-warm" />
          {ne.motivation.badgesTitle}
        </h3>
        {m.badges.length ? (
          <ul className="flex flex-wrap gap-2" data-testid="badges">
            {m.badges.map((b) => (
              <li key={b.key} className="rounded-full border border-warm/40 bg-warm-soft px-3 py-1 text-sm text-warm-soft-ink" title={formatDualDateNe(b.earnedAt)}>
                {ne.motivation.badges[b.key]}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">{ne.motivation.badgesNone}</p>
        )}
        <p className="text-xs text-ink-subtle">{fill(ne.motivation.badgeCount, { n: formatNumberNe(m.badges.length) })}</p>
      </div>
    </Card>
  );
}
