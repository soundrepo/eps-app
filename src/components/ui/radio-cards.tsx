"use client";

import { Check } from "lucide-react";
import { RadioGroup } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface RadioCardOption<V extends string> {
  value: V;
  label: string;
  hint?: string;
  icon?: ReactNode;
}

export interface RadioCardsProps<V extends string> {
  /** Accessible group name. */
  label: string;
  value: V;
  onValueChange: (value: V) => void;
  options: readonly RadioCardOption<V>[];
  className?: string;
}

/** Large, tappable single-choice cards (arrow keys move between options). */
export function RadioCards<V extends string>({ label, value, onValueChange, options, className }: RadioCardsProps<V>) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(v) => onValueChange(v as V)}
      className={cn("grid gap-3 sm:grid-cols-3", className)}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className={cn(
            "group relative flex min-h-16 items-center gap-3 rounded-[var(--radius-control)] border border-line-strong bg-surface p-3.5 text-left",
            "transition-colors hover:bg-surface-sunken",
            "data-[state=checked]:border-accent data-[state=checked]:bg-accent-soft data-[state=checked]:text-accent-soft-ink",
          )}
        >
          {option.icon ? <span aria-hidden="true" className="shrink-0 [&_svg]:size-5">{option.icon}</span> : null}
          <span className="flex flex-col">
            <span className="font-medium">{option.label}</span>
            {option.hint ? <span className="text-xs text-ink-muted group-data-[state=checked]:text-accent-soft-ink">{option.hint}</span> : null}
          </span>
          <RadioGroup.Indicator className="ml-auto">
            <Check aria-hidden="true" className="size-5" />
          </RadioGroup.Indicator>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
