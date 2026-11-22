"use client";

import { Search, X } from "lucide-react";
import { useId } from "react";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";

export interface SearchFieldProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  /** Korean input benefits from lang="ko" IME hints when the query is mostly Hangul. */
  lang?: string;
}

/** Labelled search box with a clear button. */
export function SearchField({ label, value, onValueChange, placeholder, className, lang }: SearchFieldProps) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-subtle" />
        <input
          id={id}
          type="search"
          lang={lang}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          className="min-h-12 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface pl-11 pr-12 text-ink placeholder:text-ink-subtle hover:border-ink-subtle [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onValueChange("")}
            aria-label={ne.common.clearSearch}
            className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
