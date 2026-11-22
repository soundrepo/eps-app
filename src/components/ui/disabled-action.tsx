import { useId, type ReactNode } from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/cn";
import { buttonVariants } from "./button";
import type { VariantProps } from "class-variance-authority";

export interface DisabledActionProps extends VariantProps<typeof buttonVariants> {
  /** What the control would do. */
  children: ReactNode;
  /** Visible explanation of why it is unavailable and when it will work. Required. */
  reason: string;
  /** Optional badge text, e.g. "चरण ४ मा आउँदैछ". */
  badge?: string;
  icon?: ReactNode;
  className?: string;
}

/**
 * An unavailable feature, shown honestly. The control stays focusable (aria-disabled, not
 * disabled) so keyboard and screen-reader users reach it and hear the reason, which is always
 * visible on screen and linked with aria-describedby. It never performs an action.
 * The e2e control audit enforces this pattern on every page.
 */
export function DisabledAction({ children, reason, badge, icon, variant, size, className }: DisabledActionProps) {
  const reasonId = useId();
  return (
    <div className={cn("flex flex-col items-start gap-2", className)} data-disabled-action="">
      <button
        type="button"
        aria-disabled="true"
        aria-describedby={reasonId}
        className={buttonVariants({ variant, size })}
      >
        {icon}
        {children}
      </button>
      <p id={reasonId} className="flex max-w-prose items-start gap-1.5 text-sm text-ink-muted">
        <Info aria-hidden="true" className="mt-[0.3em] size-4 shrink-0" />
        <span>
          {badge ? <span className="font-semibold text-warm-soft-ink">{badge} — </span> : null}
          {reason}
        </span>
      </p>
    </div>
  );
}
