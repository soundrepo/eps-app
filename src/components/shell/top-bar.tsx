"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS, isActiveHref } from "@/config/navigation";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { Brand } from "./brand";
import { NavIcon } from "./nav-icon";
import { ThemeToggle } from "./theme-toggle";

/** Mobile/tablet header (below lg): brand, theme toggle, and the "More" menu for secondary pages. */
function TopBarView({ className, pathname }: { className?: string; pathname: string | null }) {
  const isActive = (href: string) => pathname !== null && isActiveHref(href, pathname);
  const secondary = NAV_ITEMS.filter((i) => i.group === "secondary");
  const secondaryActive = secondary.some((i) => isActive(i.href));

  return (
    <header
      className={cn(
        "sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line bg-canvas/90 px-4 py-2.5 backdrop-blur sm:px-6",
        className,
      )}
    >
      <Brand />
      <div className="flex items-center gap-1">
        <ThemeToggle />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              variant={secondaryActive ? "secondary" : "ghost"}
              size="icon"
              aria-label={ne.nav.moreLabel}
              title={ne.nav.moreLabel}
            >
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 min-w-56 rounded-[var(--radius-control)] border border-line bg-surface-raised p-1.5 shadow-[var(--shadow-pop)] data-[state=open]:animate-fade-in"
            >
              <DropdownMenu.Label className="px-3 py-1.5 text-xs font-semibold text-ink-subtle">
                {ne.nav.more}
              </DropdownMenu.Label>
              {secondary.map((item) => {
                const active = isActive(item.href);
                return (
                  <DropdownMenu.Item key={item.key} asChild>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 font-medium outline-none",
                        "data-[highlighted]:bg-surface-sunken",
                        active ? "text-accent" : "text-ink",
                      )}
                    >
                      <NavIcon name={item.key} className="size-5" />
                      {item.label}
                    </Link>
                  </DropdownMenu.Item>
                );
              })}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}

function TopBarWithPath(props: { className?: string }) {
  return <TopBarView {...props} pathname={usePathname()} />;
}

/** Suspense keeps the prerendered shell static; the fallback shows no active item. */
export function TopBar(props: { className?: string }) {
  return (
    <Suspense fallback={<TopBarView {...props} pathname={null} />}>
      <TopBarWithPath {...props} />
    </Suspense>
  );
}
