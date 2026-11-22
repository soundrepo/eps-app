import { percent } from "@/lib/chart";
import { formatNumberNe } from "@/lib/numbers";
import { fill, ne } from "@/i18n";

export interface Segment {
  key: string;
  label: string;
  value: number;
  /** Tailwind background class from the viz/status tokens. */
  className: string;
}

/**
 * Segmented bar: one whole split into ≤ 6 parts, read at a glance. Blocks carry no text (small
 * labels on saturated fills can't reach 4.5:1 contrast); the legend names every part with its
 * amount and share, and the bar's accessible name repeats them.
 */
export function SegmentedBar({ title, segments }: { title: string; segments: readonly Segment[] }) {
  const total = segments.reduce((a, s) => a + s.value, 0);
  const share = (v: number) => fill(ne.common.percent, { n: percent(v, total) });
  const summary = segments.map((s) => `${s.label}: ${formatNumberNe(s.value)} (${share(s.value)})`).join(", ");

  return (
    <figure className="flex flex-col gap-3">
      <div role="img" aria-label={`${title} — ${summary}`} className="flex h-4 w-full gap-0.5 overflow-hidden rounded-full">
        {segments.map((s) =>
          s.value > 0 ? (
            <div key={s.key} className={`h-full first:rounded-l-full last:rounded-r-full ${s.className}`} style={{ width: `${(s.value / total) * 100}%` }} />
          ) : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-3 rounded-sm ${s.className}`} />
            <span className="text-ink-muted">{s.label}</span>
            <span className="font-semibold text-ink">{formatNumberNe(s.value)}</span>
            <span className="text-ink-muted">({share(s.value)})</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
