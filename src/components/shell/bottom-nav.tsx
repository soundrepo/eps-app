"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS, isActiveHref } from "@/config/navigation";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { NavIcon } from "./nav-icon";

/** Mobile bottom tab bar (below lg): the five primary destinations. */
function BottomNavView({ className, pathname }: { className?: string; pathname: string | null }) {
  const items = NAV_ITEMS.filter((i) => i.group === "primary");

  return (
    <nav
      aria-label={ne.nav.label}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur",
        className,
      )}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {items.map((item) => {
          const active = pathname !== null && isActiveHref(item.href, pathname);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[0.72rem] font-medium transition-colors",
                  active ? "text-accent" : "text-ink-muted hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 w-12 place-items-center rounded-full transition-colors",
                    active && "bg-accent-soft text-accent-soft-ink",
                  )}
                >
                  <NavIcon name={item.key} className="size-5" />
                </span>
                <span className="leading-none">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function BottomNavWithPath(props: { className?: string }) {
  return <BottomNavView {...props} pathname={usePathname()} />;
}

/** Suspense keeps the prerendered shell static; the fallback shows no active tab. */
export function BottomNav(props: { className?: string }) {
  return (
    <Suspense fallback={<BottomNavView {...props} pathname={null} />}>
      <BottomNavWithPath {...props} />
    </Suspense>
  );
}
