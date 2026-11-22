"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";

export interface SubNavItem {
  href: Route;
  label: string;
  /** Match only this exact path (for the section's index page). */
  exact?: boolean;
}

/** Secondary navigation within a section (e.g. Study: path · dictionary · grammar · listening). */
interface SubNavProps {
  label: string;
  items: readonly SubNavItem[];
  className?: string;
}

function SubNavView({ label, items, className, pathname }: SubNavProps & { pathname: string | null }) {
  return (
    <nav aria-label={label} className={cn("-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0", className)}>
      <ul className="flex w-max gap-1 rounded-[var(--radius-control)] bg-surface-sunken p-1">
        {items.map((item) => {
          const active =
            pathname !== null &&
            (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center whitespace-nowrap rounded-[calc(var(--radius-control)-0.25rem)] px-3.5 text-sm font-medium transition-colors",
                  active ? "bg-surface text-ink shadow-[var(--shadow-card)]" : "text-ink-muted hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SubNavWithPath(props: SubNavProps) {
  return <SubNavView {...props} pathname={usePathname()} />;
}

/** Secondary navigation within a section (e.g. Study: path · dictionary · grammar · listening). */
export function SubNav(props: SubNavProps) {
  return (
    <Suspense fallback={<SubNavView {...props} pathname={null} />}>
      <SubNavWithPath {...props} />
    </Suspense>
  );
}
