import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ProgressRingProps {
  /** 0–100 */
  value: number;
  label: string;
  valueText?: string;
  size?: number;
  strokeWidth?: number;
  tone?: "accent" | "warm" | "success";
  /** Content in the centre (e.g. a number). Decorative to assistive tech; use valueText for meaning. */
  children?: ReactNode;
  className?: string;
}

const toneStroke = { accent: "stroke-accent", warm: "stroke-warm", success: "stroke-success" } as const;

/** Circular progress indicator (SVG). Exposed as a progressbar with a name and value. */
export function ProgressRing({
  value,
  label,
  valueText,
  size = 72,
  strokeWidth = 7,
  tone = "accent",
  children,
  className,
}: ProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-valuetext={valueText}
      className={cn("relative inline-grid place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={strokeWidth} className="stroke-surface-sunken" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          className={cn("transition-[stroke-dashoffset] duration-700 ease-out", toneStroke[tone])}
        />
      </svg>
      {children ? (
        <div aria-hidden="true" className="absolute inset-0 grid place-items-center text-sm font-semibold">
          {children}
        </div>
      ) : null}
    </div>
  );
}
