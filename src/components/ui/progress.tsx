"use client";

import { Progress as ProgressPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";

export interface ProgressBarProps {
  /** 0–100 */
  value: number;
  /** Accessible name, e.g. "आजको लक्ष्य". Required: a bar without a name is meaningless. */
  label: string;
  /** Spoken/visible value text, e.g. "१२ मध्ये ८ शब्द". */
  valueText?: string;
  tone?: "accent" | "warm" | "success";
  className?: string;
}

const toneClass = { accent: "bg-accent", warm: "bg-warm", success: "bg-success" } as const;

export function ProgressBar({ value, label, valueText, tone = "accent", className }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <ProgressPrimitive.Root
      value={clamped}
      max={100}
      aria-label={label}
      aria-valuetext={valueText}
      getValueLabel={valueText ? () => valueText : undefined}
      className={cn("relative h-2.5 w-full overflow-hidden rounded-full bg-surface-sunken", className)}
    >
      <ProgressPrimitive.Indicator
        className={cn("h-full rounded-full transition-[width] duration-500 ease-out", toneClass[tone])}
        style={{ width: `${clamped}%` }}
      />
    </ProgressPrimitive.Root>
  );
}
