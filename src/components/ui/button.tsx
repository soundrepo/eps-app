import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium",
    "transition-[background-color,color,box-shadow,transform] duration-150 ease-out select-none",
    "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
    "aria-disabled:cursor-not-allowed aria-disabled:opacity-55 aria-disabled:active:scale-100",
    "[&_svg]:size-[1.15em] [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-ink shadow-[var(--shadow-card)] hover:bg-accent-hover aria-disabled:hover:bg-accent",
        secondary: "bg-accent-soft text-accent-soft-ink hover:brightness-95 aria-disabled:hover:brightness-100",
        outline: "border border-line-strong bg-surface text-ink hover:bg-surface-sunken aria-disabled:hover:bg-surface",
        ghost: "text-ink hover:bg-surface-sunken aria-disabled:hover:bg-transparent",
        danger: "bg-danger text-white hover:brightness-110 aria-disabled:hover:brightness-100",
      },
      size: {
        sm: "min-h-9 px-3 text-sm",
        md: "min-h-11 px-4 text-[0.95rem]",
        lg: "min-h-13 px-6 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child element (e.g. a Link) with button styles instead of a <button>. */
    asChild?: boolean;
  };

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      {...(asChild ? {} : { type: type ?? "button" })}
      {...props}
    />
  );
}
