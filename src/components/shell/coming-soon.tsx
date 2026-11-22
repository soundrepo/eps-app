import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DisabledAction } from "@/components/ui/disabled-action";
import { fill, ne } from "@/i18n";
import { PageHeader } from "./page-header";

export interface ComingSoonProps {
  title: string;
  description: string;
  features: readonly string[];
  action: string;
  reason: string;
  phase: number;
  /** Real, already-available information to show for this section (e.g. exam format). */
  children?: ReactNode;
}

/**
 * Honest placeholder for a section that a later phase builds. It explains what will be here and
 * shows the main action as a DisabledAction with its reason — never a fake button.
 */
export function ComingSoon({ title, description, features, action, reason, phase, children }: ComingSoonProps) {
  const phaseLabel = fill(ne.common.comingInPhase, { n: phase });
  return (
    <>
      <PageHeader eyebrow={<Badge tone="warm">{phaseLabel}</Badge>} title={title} description={description} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>{ne.common.plannedFeatures}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {features.map((feature) => (
                <li key={feature} className="flex items-start gap-3">
                  <CheckCircle2 aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <DisabledAction reason={reason} className="mt-4">
              {action}
            </DisabledAction>
          </CardContent>
        </Card>
        {children}
      </div>
    </>
  );
}
