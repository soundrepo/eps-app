"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { nearestIndex, yScale } from "@/lib/chart";
import { formatNumberNe } from "@/lib/numbers";
import { ChartTable } from "./chart-table";

export interface LinePoint {
  key: string;
  label: string;
  fullLabel: string;
  value: number;
  valueText: string;
}

export interface LineChartProps {
  title: string;
  data: readonly LinePoint[];
  /** Fixed y-axis maximum (e.g. 100 marks) and ticks. */
  yMax: number;
  yTicks: readonly number[];
  labelHeading: string;
  valueHeading: string;
  height?: number;
}

const AXIS_W = 36;
const AXIS_H = 28;
const PAD_X = 24;
const STEP = 96;

/**
 * Single-series line chart: 2px line, ≥8px end-dot with a 2px surface ring, ~10% area wash.
 * A crosshair snaps to the nearest point on pointer move; ←/→ move it from the keyboard.
 * Only the last value is labelled on the plot; every value is in the tooltip and the table.
 */
export function LineChart({ title, data, yMax, yTicks, labelHeading, valueHeading, height = 170 }: LineChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const titleId = useId();
  const width = AXIS_W + PAD_X * 2 + Math.max(1, data.length - 1) * STEP;
  const y = yScale(yMax, height);
  const xs = data.map((_, i) => AXIS_W + PAD_X + i * STEP);
  const points = data.map((d, i) => `${xs[i]},${y(d.value)}`).join(" ");
  const area = data.length > 1 ? `M${xs[0]},${height} L${points.replaceAll(" ", " L")} L${xs[xs.length - 1]},${height} Z` : "";
  const last = data.length - 1;

  function onPointerMove(e: PointerEvent<SVGRectElement>) {
    const svg = svgRef.current;
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * width;
    setActive(nearestIndex(xs, x));
  }

  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    setActive((current) => {
      const i = current ?? last;
      if (e.key === "Home") return 0;
      if (e.key === "End") return last;
      return e.key === "ArrowRight" ? Math.min(last, i + 1) : Math.max(0, i - 1);
    });
  }

  const activePoint = active !== null ? data[active] : null;

  return (
    <figure className="flex flex-col gap-3">
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height + AXIS_H + 18}`}
          className="h-auto w-full overflow-visible rounded-lg focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus"
          role="group"
          aria-labelledby={titleId}
          aria-describedby={activePoint ? `${titleId}-live` : undefined}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onFocus={() => setActive((a) => a ?? last)}
          onBlur={() => setActive(null)}
        >
          <title id={titleId}>{title}</title>
          <g transform="translate(0,18)">
            {yTicks.map((t) => (
              <g key={t}>
                <line x1={AXIS_W} x2={width} y1={y(t)} y2={y(t)} className="stroke-viz-grid" strokeWidth={1} />
                <text x={AXIS_W - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-muted text-[11px] tabular-nums">
                  {formatNumberNe(t)}
                </text>
              </g>
            ))}
            {area ? <path d={area} className="fill-viz-1" opacity={0.1} /> : null}
            <polyline
              points={points}
              fill="none"
              className="stroke-viz-1"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {activePoint ? (
              <line x1={xs[active!]} x2={xs[active!]} y1={0} y2={height} className="stroke-line-strong" strokeWidth={1} />
            ) : null}
            {data.map((d, i) => (
              <circle
                key={d.key}
                cx={xs[i]}
                cy={y(d.value)}
                r={i === last || i === active ? 5 : 3.5}
                className="fill-viz-1 stroke-surface"
                strokeWidth={2}
              />
            ))}
            {last >= 0 ? (
              <text x={xs[last]} y={y(data[last].value) - 12} textAnchor="middle" className="fill-ink text-[12px] font-semibold">
                {formatNumberNe(data[last].value)}
              </text>
            ) : null}
            {data.map((d, i) => (
              <text
                key={`l-${d.key}`}
                x={xs[i]}
                y={height + 18}
                textAnchor="middle"
                className={i === active ? "fill-ink text-[11px] font-semibold" : "fill-ink-muted text-[11px]"}
              >
                {d.label}
              </text>
            ))}
            <rect
              x={AXIS_W}
              y={0}
              width={width - AXIS_W}
              height={height}
              className="fill-transparent"
              onPointerMove={onPointerMove}
              onPointerLeave={() => setActive(null)}
            />
          </g>
        </svg>
        {activePoint ? (
          <div
            id={`${titleId}-live`}
            role="status"
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface-raised px-3 py-2 text-sm shadow-[var(--shadow-pop)]"
            style={{ left: `${(xs[active!] / width) * 100}%` }}
          >
            <p className="font-semibold text-ink">{activePoint.valueText}</p>
            <p className="text-xs text-ink-muted">{activePoint.fullLabel}</p>
          </div>
        ) : null}
      </div>
      <ChartTable caption={title} headings={[labelHeading, valueHeading]} rows={data.map((d) => [d.fullLabel, d.valueText])} />
    </figure>
  );
}
