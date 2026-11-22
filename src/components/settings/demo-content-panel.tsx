"use client";

import { FlaskConical, RotateCcw, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { removeDemoAction, restoreDemoAction } from "@/app/(shell)/settings/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { fill, ne } from "@/i18n";

export interface DemoCounts {
  vocabulary: number;
  grammar: number;
  dialogues: number;
  lessons: number;
  questions: number;
}

/** Shows how much demo content exists and lets the learner remove or restore it (with confirmation). */
export function DemoContentPanel({ counts }: { counts: DemoCounts }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const present = Object.values(counts).some((n) => n > 0);

  const run = (action: () => Promise<{ ok: boolean }>, success: string) =>
    new Promise<void>((resolve) => {
      startTransition(async () => {
        const result = await action();
        setMessage(result.ok ? { tone: "success", text: success } : { tone: "danger", text: ne.settings.errSaveFailed });
        resolve();
      });
    });

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-2 font-medium" data-testid="demo-counts">
        <FlaskConical aria-hidden="true" className="size-5 text-warm" />
        {present ? fill(ne.settings.demoCounts, { ...counts }) : ne.settings.demoNone}
      </p>
      {present ? (
        <ConfirmDialog
          trigger={
            <Button variant="outline" className="self-start" disabled={pending}>
              <Trash2 aria-hidden="true" />
              {ne.settings.demoRemove}
            </Button>
          }
          title={ne.settings.demoRemoveTitle}
          description={ne.settings.demoRemoveBody}
          confirmLabel={ne.settings.demoRemoveConfirm}
          tone="danger"
          onConfirm={() => run(removeDemoAction, ne.settings.demoRemoved)}
        />
      ) : (
        <ConfirmDialog
          trigger={
            <Button variant="outline" className="self-start" disabled={pending}>
              <RotateCcw aria-hidden="true" />
              {ne.settings.demoRestore}
            </Button>
          }
          title={ne.settings.demoRestoreTitle}
          description={ne.settings.demoRestoreBody}
          confirmLabel={ne.settings.demoRestoreConfirm}
          onConfirm={() => run(restoreDemoAction, ne.settings.demoRestored)}
        />
      )}
      <div aria-live="polite">
        {message ? (
          <Notice tone={message.tone} role={message.tone === "success" ? "status" : "alert"}>
            {message.text}
          </Notice>
        ) : null}
      </div>
    </div>
  );
}
