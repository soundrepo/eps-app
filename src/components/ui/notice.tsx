import { cva, type VariantProps } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const noticeVariants = cva("flex gap-3 rounded-[var(--radius-control)] border p-4 text-sm", {
  variants: {
    tone: {
      info: "border-accent/25 bg-accent-soft text-accent-soft-ink",
      success: "border-success/25 bg-success-soft text-ink",
      warning: "border-warning/30 bg-warning-soft text-ink",
      danger: "border-danger/30 bg-danger-soft text-ink",
    },
  },
  defaultVariants: { tone: "info" },
});

const icons = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle } as const;

export interface NoticeProps extends VariantProps<typeof noticeVariants> {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Use "status" for messages that appear after an action so screen readers announce them. */
  role?: "status" | "alert" | "note";
}

/** Inline callout for information, warnings and errors. */
export function Notice({ tone, title, children, className, role = "note" }: NoticeProps) {
  const Icon = icons[tone ?? "info"];
  return (
    <div role={role} className={cn(noticeVariants({ tone }), className)}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="flex flex-col gap-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
