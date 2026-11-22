"use client";

import { ChevronDown } from "lucide-react";
import { Accordion as AccordionPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export const Accordion = AccordionPrimitive.Root;

export function AccordionItem({ className, ...props }: ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      className={cn("rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)]", className)}
      {...props}
    />
  );
}

export function AccordionTrigger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <AccordionPrimitive.Header asChild>
      <h2>
        <AccordionPrimitive.Trigger
          className={cn(
            "group flex w-full items-center gap-4 rounded-[var(--radius-card)] p-5 text-left transition-colors hover:bg-surface-sunken/60 sm:p-6",
            className,
          )}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">{children}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-5 shrink-0 text-ink-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
          />
        </AccordionPrimitive.Trigger>
      </h2>
    </AccordionPrimitive.Header>
  );
}

export function AccordionContent({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <AccordionPrimitive.Content className={cn("overflow-hidden", className)}>
      <div className="border-t border-line px-5 pb-6 pt-5 sm:px-6">{children}</div>
    </AccordionPrimitive.Content>
  );
}
