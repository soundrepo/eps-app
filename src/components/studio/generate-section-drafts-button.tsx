"use client";

import { Layers } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { fill, ne } from "@/i18n";

type Count = { created: number; kept: number };
export type SectionDraftsOutcome =
  | { ok: true; report: { grammar: Count; dialogues: Count; culture: Count; pagesWithoutHeading: number[] } }
  | { ok: false; error: "not_found" | "not_extracted" | "no_index" | "failed" };

/** Grammar / dialogue / culture drafts from the mapped section pages. */
export function GenerateSectionDraftsButton({ documentId, onGenerate }: { documentId: string; onGenerate: (documentId: string) => Promise<SectionDraftsOutcome> }) {
  const [result, setResult] = useState<SectionDraftsOutcome | null>(null);
  return (
    <div className="flex flex-col items-start gap-3">
      <ConfirmDialog
        trigger={
          <Button variant="outline" size="sm">
            <Layers aria-hidden="true" />
            {ne.drafts.sectionAction}
          </Button>
        }
        title={ne.drafts.sectionTitle}
        description={ne.drafts.sectionBody}
        confirmLabel={ne.drafts.sectionConfirm}
        onConfirm={async () => setResult(await onGenerate(documentId))}
      />
      <div aria-live="polite">
        {result?.ok ? (
          <div className="flex flex-col gap-1 text-sm" data-testid="section-draft-report">
            <p className="font-medium text-success">
              {fill(ne.drafts.sectionDone, {
                grammar: result.report.grammar.created,
                dialogues: result.report.dialogues.created,
                culture: result.report.culture.created,
                kept: result.report.grammar.kept + result.report.dialogues.kept + result.report.culture.kept,
              })}
            </p>
            {result.report.pagesWithoutHeading.length ? (
              <p className="text-warning">{fill(ne.drafts.sectionMissing, { n: result.report.pagesWithoutHeading.length })}</p>
            ) : null}
          </div>
        ) : result ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {result.error === "no_index" ? ne.drafts.sectionNeedsStructure : ne.sources.errFailed}
          </p>
        ) : null}
      </div>
    </div>
  );
}
