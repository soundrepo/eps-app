/** Small, pure helpers for the hand-built SVG charts. */

const NICE_STEPS = [1, 2, 2.5, 5, 10];

/**
 * Round axis ticks: returns ascending tick values starting at 0 whose last value is ≥ max,
 * using at most `maxTicks` intervals and "nice" steps (1, 2, 2.5, 5 × 10^n).
 * niceTicks(40) → [0, 10, 20, 30, 40]; niceTicks(0) → [0, 1].
 */
export function niceTicks(max: number, maxTicks = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];
  const rough = max / maxTicks;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = (NICE_STEPS.find((s) => s * magnitude >= rough) ?? 10) * magnitude;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}

/** Linear scale from [0, domainMax] to [rangeMax, 0] (SVG y grows downward). */
export function yScale(domainMax: number, rangeMax: number): (v: number) => number {
  const max = domainMax > 0 ? domainMax : 1;
  return (v) => rangeMax - (Math.max(0, Math.min(v, max)) / max) * rangeMax;
}

/**
 * SVG path for a column with a rounded top (data end) and a square baseline.
 * Height < radius is drawn without rounding so tiny values stay honest.
 */
export function columnPath(x: number, y: number, width: number, baseline: number, radius = 4): string {
  const height = baseline - y;
  if (height <= 0) return "";
  const r = Math.min(radius, width / 2, height);
  return [
    `M${x},${baseline}`,
    `V${y + r}`,
    `Q${x},${y} ${x + r},${y}`,
    `H${x + width - r}`,
    `Q${x + width},${y} ${x + width},${y + r}`,
    `V${baseline}`,
    "Z",
  ].join(" ");
}

/** Index of the data point nearest to a horizontal position (for crosshair snapping). */
export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i;
  return best;
}

/** Percentage 0–100 rounded to a whole number; 0 when total is 0. */
export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}
