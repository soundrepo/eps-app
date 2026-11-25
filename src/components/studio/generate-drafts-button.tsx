"use client";

import { BookPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { fill, ne } from "@/i18n";

export interface DraftReportView {
  entries: number;
  created: number;
  updated: number;
  kept: number;
  withoutLesson: number;
  invalidPages: number;
  unparsedRows: number;
}

export type DraftsOutcome = { ok: true; report: DraftReportView } | { ok: false; error: "not_found" | "not_extracted" | "no_index" | "failed" };

/** Make (or refresh) vocabulary drafts from the index pages, then show what happened. */
export function GenerateDraftsButton({
  documentId,
  indexPages,
  onGenerate,
}: {
  documentId: string;
  indexPages: number;
  onGenerate: (documentId: string) => Promise<DraftsOutcome>;
}) {
  const [result, setResult] = useState<DraftsOutcome | null>(null);
  return (
    <div className="flex flex-col items-start gap-3">
      <ConfirmDialog
        trigger={
          <Button variant="outline" size="sm">
            <BookPlus aria-hidden="true" />
            {ne.drafts.vocabAction}
          </Button>
        }
        title={ne.drafts.vocabTitle}
        description={fill(ne.drafts.vocabBody, { n: indexPages })}
        confirmLabel={ne.drafts.vocabConfirm}
        onConfirm={async () => setResult(await onGenerate(documentId))}
      />
      <div aria-live="polite" className="w-full">
        {result?.ok ? (
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-[var(--radius-control)] bg-success-soft p-3 text-sm" data-testid="draft-report">
            <dt>{ne.drafts.reportEntries}</dt>
            <dd className="text-right tabular-nums">{fill(ne.drafts.count, { n: result.report.entries })}</dd>
            <dt>{ne.drafts.reportCreated}</dt>
            <dd className="text-right tabular-nums">{fill(ne.drafts.count, { n: result.report.created })}</dd>
            <dt>{ne.drafts.reportUpdated}</dt>
            <dd className="text-right tabular-nums">{fill(ne.drafts.count, { n: result.report.updated })}</dd>
            <dt>{ne.drafts.reportKept}</dt>
            <dd className="text-right tabular-nums">{fill(ne.drafts.count, { n: result.report.kept })}</dd>
            <dt>{ne.drafts.reportWithoutLesson}</dt>
            <dd className="text-right tabular-nums">{fill(ne.drafts.count, { n: result.report.withoutLesson })}</dd>
            {result.report.unparsedRows + result.report.invalidPages > 0 ? (
              <>
                <dt>{ne.drafts.reportProblems}</dt>
                <dd className="text-right tabular-nums">{fill(ne.drafts.count, { n: result.report.unparsedRows + result.report.invalidPages })}</dd>
              </>
            ) : null}
          </dl>
        ) : result ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {result.error === "no_index" ? ne.drafts.errNoIndex : ne.sources.errFailed}
          </p>
        ) : null}
      </div>
    </div>
  );
}
