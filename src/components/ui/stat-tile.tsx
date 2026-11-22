import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface StatTileProps {
  label: string;
  value: ReactNode;
  /** Optional secondary line (delta vs previous period, unit, target). */
  detail?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

/** A headline number: label · value · optional detail. The number is the chart. */
export function StatTile({ label, value, detail, icon, className }: StatTileProps) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5", className)}>
      <p className="flex items-center gap-2 text-sm font-medium text-ink-muted">
        {icon ? <span aria-hidden="true" className="text-accent [&_svg]:size-4">{icon}</span> : null}
        {label}
      </p>
      <p className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{value}</p>
      {detail ? <p className="text-sm text-ink-muted">{detail}</p> : null}
    </div>
  );
}
