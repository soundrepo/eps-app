import Link from "next/link";
import type { Route } from "next";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";

/**
 * Two-way switch between the learner's real ("live") data and the demo preview of a screen.
 * Implemented as links (?preview=demo) so it works without JavaScript and is shareable.
 */
export function PreviewSwitch({ basePath, mode }: { basePath: Route; mode: "live" | "demo" }) {
  const options = [
    { key: "live", label: ne.demo.switchLive, href: basePath },
    { key: "demo", label: ne.demo.switchDemo, href: `${basePath}?preview=demo` },
  ] as const;

  return (
    <nav aria-label={ne.demo.switchLabel} className="inline-flex rounded-[var(--radius-control)] bg-surface-sunken p-1">
      {options.map((o) => {
        const active = o.key === mode;
        return (
          <Link
            key={o.key}
            href={o.href as Route}
            aria-current={active ? "page" : undefined}
            scroll={false}
            className={cn(
              "inline-flex min-h-10 items-center rounded-[calc(var(--radius-control)-0.25rem)] px-3.5 text-sm font-medium transition-colors",
              active ? "bg-surface text-ink shadow-[var(--shadow-card)]" : "text-ink-muted hover:text-ink",
            )}
          >
            {o.label}
          </Link>
        );
      })}
    </nav>
  );
}
