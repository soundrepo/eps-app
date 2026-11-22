import { FlaskConical } from "lucide-react";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { Badge } from "./badge";

/**
 * Shown on every screen that displays demo content or demo data, so sample material is never
 * mistaken for the learner's textbook content or real progress.
 */
export function DemoBanner({ kind, className }: { kind: "content" | "data"; className?: string }) {
  const title = kind === "content" ? ne.demo.contentTitle : ne.demo.dataTitle;
  const body = kind === "content" ? ne.demo.contentBody : ne.demo.dataBody;
  return (
    <div
      role="note"
      data-demo-banner={kind}
      className={cn(
        "flex items-start gap-3 rounded-[var(--radius-control)] border border-warm/30 bg-warm-soft p-4 text-sm text-ink",
        className,
      )}
    >
      <FlaskConical aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warm-soft-ink" />
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-warm-soft-ink">
          <Badge tone="warm">{ne.demo.badge}</Badge>
          {title}
        </p>
        <p className="leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

/** Small inline marker for an individual demo item. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <Badge tone="warm" className={className}>
      {ne.demo.badge}
    </Badge>
  );
}
