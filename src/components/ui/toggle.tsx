"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ToggleChipProps {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  children: ReactNode;
  className?: string;
  describedBy?: string;
}

/** On/off chip (aria-pressed) for view options like "show translation". */
export function ToggleChip({ pressed, onPressedChange, children, className, describedBy }: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-describedby={describedBy}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors",
        pressed
          ? "border-accent bg-accent-soft text-accent-soft-ink"
          : "border-line-strong bg-surface text-ink-muted hover:bg-surface-sunken hover:text-ink",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-4 place-items-center rounded-full border",
          pressed ? "border-accent bg-accent text-accent-ink" : "border-line-strong",
        )}
      >
        {pressed ? <Check className="size-3" strokeWidth={3} /> : null}
      </span>
      {children}
    </button>
  );
}

export interface ChoiceChipsProps<V extends string> {
  label: string;
  value: V;
  onValueChange: (value: V) => void;
  options: readonly { value: V; label: string }[];
  className?: string;
}

/** Single-choice filter chips (radio group semantics, arrow-key friendly via native radios). */
export function ChoiceChips<V extends string>({ label, value, onValueChange, options, className }: ChoiceChipsProps<V>) {
  return (
    <fieldset className={cn("flex flex-col gap-2", className)}>
      <legend className="mb-2 text-sm font-medium text-ink-muted">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "inline-flex min-h-10 cursor-pointer items-center rounded-full border px-3.5 text-sm font-medium transition-colors",
              "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus",
              o.value === value
                ? "border-accent bg-accent-soft text-accent-soft-ink"
                : "border-line-strong bg-surface text-ink-muted hover:bg-surface-sunken hover:text-ink",
            )}
          >
            <input
              type="radio"
              className="sr-only"
              name={label}
              value={o.value}
              checked={o.value === value}
              onChange={() => onValueChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
