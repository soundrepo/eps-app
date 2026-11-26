"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { MixedText } from "@/components/ui/lang";
import { SourceBadge } from "@/components/ui/source-badge";
import { ToggleChip } from "@/components/ui/toggle";
import type { GrammarPatternView } from "@/domain/views/content";
import { fill, ne } from "@/i18n";

function GrammarBody({ item, showTranslation }: { item: GrammarPatternView; showTranslation: boolean }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
        <section>
          <h3 className="mb-1 text-sm font-semibold text-accent">{ne.grammar.meaning}</h3>
          <p><MixedText text={item.meaningNe} /></p>
        </section>
        <section>
          <h3 className="mb-2 text-sm font-semibold text-accent">{ne.grammar.form}</h3>
          <ul className="flex flex-col gap-2">
            {item.formNe.map((f) => (
              <li key={f} className="rounded-[var(--radius-control)] bg-surface-sunken px-3 py-2 text-sm">
                <MixedText text={f} />
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="mb-1 text-sm font-semibold text-accent">{ne.grammar.explanation}</h3>
          <p className="leading-relaxed text-ink-muted"><MixedText text={item.explanationNe} /></p>
        </section>
      </div>
      <div className="flex flex-col gap-5">
        <section>
          <h3 className="mb-2 text-sm font-semibold text-accent">{ne.grammar.examples}</h3>
          <ul className="flex flex-col gap-2">
            {item.examples.map((ex) => (
              <li key={ex.ko} className="rounded-[var(--radius-control)] border border-line p-3">
                <p lang="ko" className="text-lg">
                  {ex.ko}
                </p>
                {showTranslation ? <p className="text-sm text-ink-muted">{ex.ne}</p> : null}
              </li>
            ))}
          </ul>
        </section>
        {item.mistakes.length ? (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-warm-soft-ink">{ne.grammar.mistakes}</h3>
            <ul className="flex flex-col gap-2">
              {item.mistakes.map((m) => (
                <li key={m.wrongKo} className="flex flex-col gap-1.5 rounded-[var(--radius-control)] bg-warm-soft p-3 text-sm">
                  <p className="flex items-center gap-2">
                    <X aria-hidden="true" className="size-4 text-danger" />
                    <span className="sr-only">{ne.grammar.wrong}:</span>
                    <span lang="ko" className="line-through decoration-danger/60">
                      {m.wrongKo}
                    </span>
                    <span aria-hidden="true">→</span>
                    <Check aria-hidden="true" className="size-4 text-success" />
                    <span className="sr-only">{ne.grammar.right}:</span>
                    <span lang="ko" className="font-semibold">
                      {m.rightKo}
                    </span>
                  </p>
                  <p className="text-ink-muted"><MixedText text={m.noteNe} /></p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <SourceBadge source={item.source} origin={item.origin} />
      </div>
    </div>
  );
}

/** Grammar library: expandable patterns with Nepali explanations and an example-translation toggle. */
export function GrammarExplorer({
  items,
  defaultOpen,
  initialTranslation = true,
}: {
  items: readonly GrammarPatternView[];
  defaultOpen?: string;
  initialTranslation?: boolean;
}) {
  const [showTranslation, setShowTranslation] = useState(initialTranslation);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-ink-muted">{fill(ne.grammar.count, { n: items.length })}</p>
        <ToggleChip pressed={showTranslation} onPressedChange={setShowTranslation}>
          {ne.common.translationToggle}
        </ToggleChip>
      </div>
      <Accordion type="multiple" defaultValue={defaultOpen ? [defaultOpen] : []} className="flex flex-col gap-3">
        {items.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span lang="ko" className="text-xl font-bold">
                  {item.pattern}
                </span>
                <Badge tone="neutral">{fill(ne.grammar.level, { n: item.level })}</Badge>
              </span>
              <span className="text-ink-muted"><MixedText text={item.titleNe} /></span>
            </AccordionTrigger>
            <AccordionContent>
              <GrammarBody item={item} showTranslation={showTranslation} />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
