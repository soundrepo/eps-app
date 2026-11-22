import { Circle, CircleCheck, CircleDot } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROADMAP, type PhaseStatus } from "@/config/roadmap";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";

const statusIcon: Record<PhaseStatus, typeof Circle> = { done: CircleCheck, current: CircleDot, upcoming: Circle };
const statusText: Record<PhaseStatus, string> = {
  done: ne.roadmap.statusDone,
  current: ne.roadmap.statusCurrent,
  upcoming: ne.roadmap.statusUpcoming,
};

/** The 12-phase build roadmap with the status of each phase. */
export function RoadmapCard() {
  return (
    <Card aria-labelledby="roadmap-title">
      <CardHeader>
        <CardTitle id="roadmap-title">{ne.roadmap.title}</CardTitle>
        <CardDescription>{ne.roadmap.body}</CardDescription>
      </CardHeader>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ROADMAP.map(({ phase, title, status }) => {
          const Icon = statusIcon[status];
          return (
            <li
              key={phase}
              className={cn(
                "flex items-center gap-3 rounded-[var(--radius-control)] border p-3",
                status === "current" ? "border-accent bg-accent-soft" : "border-line bg-surface",
              )}
            >
              <Icon aria-hidden="true" className={cn("size-5 shrink-0", status === "upcoming" ? "text-ink-subtle" : "text-accent")} />
              <span className="flex min-w-0 flex-col">
                <span className="text-xs font-semibold text-ink-muted">{fill(ne.roadmap.phase, { n: phase })}</span>
                <span className="font-medium leading-snug">{title}</span>
              </span>
              <Badge tone={status === "done" ? "success" : status === "current" ? "accent" : "neutral"} className="ml-auto">
                {statusText[status]}
              </Badge>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
