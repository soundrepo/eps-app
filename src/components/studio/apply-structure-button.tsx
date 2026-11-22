"use client";

import { Network } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { fill, ne } from "@/i18n";

export type ApplyOutcome = { ok: true; lessons: number; pages: number } | { ok: false; error: "not_found" | "no_profile" | "failed" };

/** Confirms, then creates draft chapters/lessons and saves page kinds (idempotent on the server). */
export function ApplyStructureButton({
  documentId,
  lessonCount,
  onApply,
}: {
  documentId: string;
  lessonCount: number;
  onApply: (documentId: string) => Promise<ApplyOutcome>;
}) {
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      <ConfirmDialog
        trigger={
          <Button>
            <Network aria-hidden="true" />
            {ne.sources.applyAction}
          </Button>
        }
        title={ne.sources.applyTitle}
        description={fill(ne.sources.applyBody, { n: lessonCount })}
        confirmLabel={ne.sources.applyConfirm}
        onConfirm={async () => {
          const res = await onApply(documentId);
          setResult(
            res.ok
              ? { tone: "ok", text: fill(ne.sources.applyDone, { lessons: res.lessons, pages: res.pages }) }
              : { tone: "error", text: ne.sources.errFailed },
          );
        }}
      />
      <div aria-live="polite">
        {result ? (
          <p className={result.tone === "ok" ? "text-sm font-medium text-success" : "text-sm font-medium text-danger"} data-testid="apply-result">
            {result.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}
