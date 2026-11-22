"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { fill, ne } from "@/i18n";

/**
 * Previous / next page links plus a "go to page" box. The arrows are real links (they work before
 * hydration); at the first or last page the arrow is simply absent rather than a dead control.
 */
export function PagePager({ documentId, pageNumber, pageCount }: { documentId: string; pageNumber: number; pageCount: number }) {
  const router = useRouter();
  const [value, setValue] = useState(String(pageNumber));
  const [error, setError] = useState(false);
  const href = (n: number) => `/studio/sources/${documentId}/pages/${n}` as Route;
  const prev = pageNumber > 1 ? pageNumber - 1 : null;
  const next = pageNumber < pageCount ? pageNumber + 1 : null;
  const inputId = useId();

  return (
    <nav aria-label={fill(ne.sources.pageOf, { n: pageNumber, total: pageCount })} className="flex flex-col gap-1">
      <div className="flex flex-wrap items-end gap-2">
        {prev ? (
          <Link href={href(prev)} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label={ne.sources.prev} title={ne.sources.prev}>
            <ChevronLeft aria-hidden="true" />
          </Link>
        ) : null}
        {next ? (
          <Link href={href(next)} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label={ne.sources.next} title={ne.sources.next}>
            <ChevronRight aria-hidden="true" />
          </Link>
        ) : null}
        <form
          className="flex items-end gap-2"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const target = Number.parseInt(value, 10);
            if (Number.isInteger(target) && target >= 1 && target <= pageCount) {
              setError(false);
              router.push(href(target));
            } else {
              setError(true);
            }
          }}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor={inputId} className="text-xs font-medium text-ink-muted">
              {ne.sources.goToLabel}
            </label>
            <input
              id={inputId}
              type="number"
              inputMode="numeric"
              min={1}
              max={pageCount}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={error || undefined}
              aria-describedby={error ? `${inputId}-error` : undefined}
              className="min-h-11 w-24 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-base text-ink aria-invalid:border-danger"
            />
          </div>
          <Button type="submit" variant="outline">
            {ne.sources.goTo}
          </Button>
        </form>
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-danger">
          {fill(ne.sources.pageRange, { total: pageCount })}
        </p>
      ) : null}
    </nav>
  );
}
