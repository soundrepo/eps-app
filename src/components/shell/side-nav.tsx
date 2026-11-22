"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS, isActiveHref, type NavItem } from "@/config/navigation";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { Brand } from "./brand";
import { NavIcon } from "./nav-icon";
import { ThemeToggle } from "./theme-toggle";

function SideLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium transition-colors",
          active ? "bg-accent-soft text-accent-soft-ink" : "text-ink-muted hover:bg-surface-sunken hover:text-ink",
        )}
      >
        <NavIcon name={item.key} className="size-5" />
        {item.label}
      </Link>
    </li>
  );
}

/** Desktop sidebar (lg and up). `pathname` null = no active item (prerendered fallback). */
function SideNavView({ className, pathname }: { className?: string; pathname: string | null }) {
  const active = (href: string) => pathname !== null && isActiveHref(href, pathname);
  const primary = NAV_ITEMS.filter((i) => i.group === "primary");
  const secondary = NAV_ITEMS.filter((i) => i.group === "secondary");

  return (
    <aside
      className={cn(
        "sticky top-0 h-dvh flex-col gap-6 overflow-y-auto border-r border-line bg-surface/70 px-4 py-6 backdrop-blur",
        className,
      )}
    >
      <Brand className="px-2" />
      <nav aria-label={ne.nav.label} className="flex flex-1 flex-col gap-6">
        <ul className="flex flex-col gap-1">
          {primary.map((item) => (
            <SideLink key={item.key} item={item} active={active(item.href)} />
          ))}
        </ul>
        <ul className="flex flex-col gap-1 border-t border-line pt-4">
          {secondary.map((item) => (
            <SideLink key={item.key} item={item} active={active(item.href)} />
          ))}
        </ul>
      </nav>
      <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
        <p className="text-xs leading-snug text-ink-subtle">{ne.app.footerDisclaimer}</p>
        <ThemeToggle className="shrink-0" />
      </div>
    </aside>
  );
}

function SideNavWithPath(props: { className?: string }) {
  return <SideNavView {...props} pathname={usePathname()} />;
}

/**
 * Reading the URL makes the active state dynamic; the Suspense fallback renders the same
 * navigation without an active item, so the static shell can be prerendered (Cache Components).
 */
export function SideNav(props: { className?: string }) {
  return (
    <Suspense fallback={<SideNavView {...props} pathname={null} />}>
      <SideNavWithPath {...props} />
    </Suspense>
  );
}
