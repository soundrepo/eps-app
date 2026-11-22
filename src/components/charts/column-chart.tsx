"use client";

import { useId, useState } from "react";
import { columnPath, niceTicks, yScale } from "@/lib/chart";
import { formatNumberNe } from "@/lib/numbers";
import { ChartTable } from "./chart-table";

export interface ColumnDatum {
  key: string;
  /** Short axis label (e.g. weekday). */
  label: string;
  /** Full label for tooltip and table (e.g. full date). */
  fullLabel: string;
  value: number;
  /** Pre-formatted value for tooltip/table, e.g. "३५ मिनेट". */
  valueText: string;
}

export interface ColumnChartProps {
  /** Accessible name, e.g. "पछिल्ला ७ दिनको अध्ययन समय". */
  title: string;
  data: readonly ColumnDatum[];
  /** Column heading for the table view. */
  valueHeading: string;
  labelHeading: string;
  height?: number;
}

const BAND = 56;
const BAR = 24;
const AXIS_W = 36;
const AXIS_H = 28;

/**
 * Single-series column chart (one hue). Bars: ≤24px, rounded 4px data end, square baseline.
 * Each bar's whole band is the hover/focus target; a tooltip shows label + value.
 * Values are also reachable without hovering: the last bar and the maximum are labelled,
 * and a table view is always available.
 */
export function ColumnChart({ title, data, valueHeading, labelHeading, height = 160 }: ColumnChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const titleId = useId();
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(max, 3);
  const y = yScale(ticks[ticks.length - 1], height);
  const width = AXIS_W + data.length * BAND;
  const maxIndex = data.findIndex((d) => d.value === max && max > 0);
  const labelled = new Set([data.length - 1, maxIndex]);

  return (
    <figure className="flex flex-col gap-3">
      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height + AXIS_H + 18}`}
          className="h-auto w-full overflow-visible"
          role="group"
          aria-labelledby={titleId}
        >
          <title id={titleId}>{title}</title>
          <g transform="translate(0,18)">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={AXIS_W} x2={width} y1={y(t)} y2={y(t)} className="stroke-viz-grid" strokeWidth={1} />
                <text x={AXIS_W - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-muted text-[11px] tabular-nums">
                  {formatNumberNe(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = AXIS_W + i * BAND + (BAND - BAR) / 2;
              const top = y(d.value);
              const isActive = active === i;
              return (
                <g
                  key={d.key}
                  tabIndex={0}
                  role="img"
                  aria-label={`${d.fullLabel}: ${d.valueText}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                  onFocus={() => {
                    setActive(i);
                    setFocused(i);
                  }}
                  onBlur={() => {
                    setActive((a) => (a === i ? null : a));
                    setFocused((f) => (f === i ? null : f));
                  }}
                  className="cursor-default outline-none"
                >
                  <rect x={AXIS_W + i * BAND} y={0} width={BAND} height={height} className="fill-transparent" />
                  {isActive ? (
                    <rect x={AXIS_W + i * BAND + 4} y={0} width={BAND - 8} height={height} rx={6} className="fill-surface-sunken" />
                  ) : null}
                  <path d={columnPath(x, top, BAR, height)} className="fill-viz-1" />
                  {labelled.has(i) && d.value > 0 ? (
                    <text x={x + BAR / 2} y={top - 6} textAnchor="middle" className="fill-ink text-[11px] font-semibold">
                      {formatNumberNe(d.value)}
                    </text>
                  ) : null}
                  <text
                    x={x + BAR / 2}
                    y={height + 18}
                    textAnchor="middle"
                    className={isActive || i === data.length - 1 ? "fill-ink text-[11px] font-semibold" : "fill-ink-muted text-[11px]"}
                  >
                    {d.label}
                  </text>
                  {focused === i ? (
                    <rect
                      x={AXIS_W + i * BAND + 2}
                      y={-2}
                      width={BAND - 4}
                      height={height + AXIS_H}
                      rx={8}
                      className="fill-none stroke-focus"
                      strokeWidth={2}
                    />
                  ) : null}
                </g>
              );
            })}
            <line x1={AXIS_W} x2={width} y1={height} y2={height} className="stroke-line-strong" strokeWidth={1} />
          </g>
        </svg>
        {active !== null ? (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm shadow-[var(--shadow-pop)]"
            style={{ left: `${((AXIS_W + active * BAND + BAND / 2) / width) * 100}%` }}
          >
            <p className="font-semibold text-ink">{data[active].valueText}</p>
            <p className="text-xs text-ink-muted">{data[active].fullLabel}</p>
          </div>
        ) : null}
      </div>
      <ChartTable
        caption={title}
        headings={[labelHeading, valueHeading]}
        rows={data.map((d) => [d.fullLabel, d.valueText])}
      />
    </figure>
  );
}
