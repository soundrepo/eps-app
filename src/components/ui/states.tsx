import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Loading placeholder block. Decorative; pair the region with aria-busy or a status message. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-[var(--radius-control)] bg-surface-sunken", className)} />;
}

export interface EmptyStateProps {
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Shown when there is nothing yet — always tells the learner what to do next. */
export function EmptyState({ icon, title, children, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface/60 p-6",
        className,
      )}
    >
      {icon ? (
        <div aria-hidden="true" className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-soft-ink [&_svg]:size-6">
          {icon}
        </div>
      ) : null}
      <h2 className="text-lg font-semibold">{title}</h2>
      {children ? <div className="max-w-prose text-ink-muted">{children}</div> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export interface ErrorStateProps {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  code?: string;
  className?: string;
}

export function ErrorState({ title, children, action, code, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-3 rounded-[var(--radius-card)] border border-danger/30 bg-danger-soft p-6", className)}>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {children ? <div className="max-w-prose text-ink">{children}</div> : null}
      {code ? <p className="font-mono text-xs text-ink-muted">{code}</p> : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
