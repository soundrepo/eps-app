import { cn } from "@/lib/cn";
import { percent } from "@/lib/chart";
import { fill, ne } from "@/i18n";

export interface MeterRow {
  key: string;
  label: string;
  /** Optional muted qualifier under the label (e.g. section name). */
  sublabel?: string;
  value: number;
  total: number;
}

/**
 * Meter list: a name, a figure and a bar per row. The bar sits on its own line under the name,
 * so it never collapses in narrow cards. Every value is printed, so no tooltip is needed.
 * Fill = data hue, track = lighter step of the same ramp.
 */
export function MeterList({ rows, title, className }: { rows: readonly MeterRow[]; title: string; className?: string }) {
  return (
    <ul aria-label={title} className={cn("flex flex-col gap-4", className)}>
      {rows.map((r) => {
        const pct = percent(r.value, r.total);
        const text = `${fill(ne.common.percent, { n: pct })} · ${fill(ne.common.correctOf, { correct: r.value, total: r.total })}`;
        return (
          <li key={r.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-4">
              <p className="min-w-0 font-medium text-ink">
                {r.label}
                {r.sublabel ? <span className="ml-2 text-xs font-normal text-ink-muted">{r.sublabel}</span> : null}
              </p>
              <p className="shrink-0 text-sm tabular-nums text-ink-muted">
                <span className="font-semibold text-ink">{fill(ne.common.percent, { n: pct })}</span>{" "}
                ({fill(ne.common.ofTotal, { n: r.value, total: r.total })})
              </p>
            </div>
            <div
              role="meter"
              aria-label={r.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-valuetext={text}
              className="h-2.5 overflow-hidden rounded-full bg-viz-track"
            >
              <div className="h-full rounded-full bg-viz-1" style={{ width: `${pct}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
