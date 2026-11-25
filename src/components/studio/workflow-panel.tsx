"use client";

import { GitBranch } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Textarea } from "@/components/ui/form";
import type { WorkflowAction } from "@/domain/content/workflow";
import type { ContentEditType } from "@/domain/schemas/content";
import { fill, ne } from "@/i18n";

export type TransitionOutcome = { ok: true; status: string } | { ok: false; error: string };
export type ReviseOutcome = { ok: true; id: string } | { ok: false; error: string };

const refusal = (code: string) => (ne.editor.refused as Record<string, string>)[code] ?? ne.editor.refused.failed;

/**
 * Review actions for one item. The server re-validates every step; this panel only collects what
 * a person must decide (the approval checklist, a reason for rejecting).
 */
export function WorkflowPanel({
  type,
  id,
  actions,
  canRevise,
  hasErrors,
  hasWarnings,
  isQuestion = false,
  onTransition,
  onRevise,
}: {
  type: ContentEditType;
  id: string;
  actions: WorkflowAction[];
  canRevise: boolean;
  hasErrors: boolean;
  hasWarnings: boolean;
  isQuestion?: boolean;
  onTransition: (input: unknown) => Promise<TransitionOutcome>;
  onRevise: (type: ContentEditType, id: string) => Promise<ReviseOutcome>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [checks, setChecks] = useState({ naturalNepali: false, noUnsupportedFacts: false, unambiguous: false, warnings: false });
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const base = `wf-${type}-${id}`;

  function run(action: WorkflowAction) {
    setMessage(null);
    if (action === "reject" && !reason.trim()) return setMessage({ ok: false, text: ne.editor.reasonRequired });
    startTransition(async () => {
      const res = await onTransition({
        type,
        id,
        action,
        note: action === "reject" ? reason : null,
        checklist: action === "approve" ? { naturalNepali: checks.naturalNepali, noUnsupportedFacts: checks.noUnsupportedFacts, answerUnambiguous: checks.unambiguous } : undefined,
        warningsAcknowledged: action === "approve" ? checks.warnings : undefined,
      });
      setMessage(res.ok ? { ok: true, text: fill(ne.editor.done, { status: ne.studio.status[res.status as keyof typeof ne.studio.status] ?? res.status }) } : { ok: false, text: refusal(res.error) });
      if (res.ok) setReason("");
    });
  }

  function revise() {
    setMessage(null);
    startTransition(async () => {
      const res = await onRevise(type, id);
      if (res.ok) router.push(`/studio/content/${type}/${res.id}` as Route);
      else setMessage({ ok: false, text: refusal(res.error) });
    });
  }

  const blockedReason = hasErrors ? `${base}-errors` : undefined;
  return (
    <div className="flex flex-col gap-4" data-testid="workflow-panel">
      {actions.includes("approve") ? (
        <fieldset className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-line p-3">
          <legend className="px-1 text-sm font-semibold">{ne.editor.checklistTitle}</legend>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={checks.naturalNepali} onChange={(e) => setChecks((c) => ({ ...c, naturalNepali: e.target.checked }))} />
            {ne.editor.checkNepali}
          </label>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={checks.noUnsupportedFacts} onChange={(e) => setChecks((c) => ({ ...c, noUnsupportedFacts: e.target.checked }))} />
            {ne.editor.checkFacts}
          </label>
          {isQuestion ? (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={checks.unambiguous} onChange={(e) => setChecks((c) => ({ ...c, unambiguous: e.target.checked }))} />
              {ne.editor.checkUnambiguous}
            </label>
          ) : null}
          {hasWarnings ? (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={checks.warnings} onChange={(e) => setChecks((c) => ({ ...c, warnings: e.target.checked }))} />
              {ne.editor.checkWarnings}
            </label>
          ) : null}
        </fieldset>
      ) : null}
      {actions.includes("reject") ? (
        <Field id={`${base}-reason`} label={ne.editor.reasonLabel}>
          <Textarea id={`${base}-reason`} value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} className="min-h-20" />
        </Field>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          const needsValid = action === "submit" || action === "approve";
          const disabled = pending || (needsValid && hasErrors);
          return (
            <Button
              key={action}
              type="button"
              size="sm"
              variant={action === "approve" || action === "submit" ? "primary" : action === "reject" ? "danger" : "outline"}
              disabled={disabled}
              aria-describedby={needsValid && hasErrors ? blockedReason : undefined}
              onClick={() => run(action)}
            >
              {ne.editor.actions[action]}
            </Button>
          );
        })}
        {canRevise ? (
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={revise} aria-describedby={`${base}-revise`}>
            <GitBranch aria-hidden="true" />
            {ne.editor.revise}
          </Button>
        ) : null}
      </div>
      {hasErrors && (actions.includes("submit") || actions.includes("approve")) ? (
        <p id={`${base}-errors`} className="text-sm text-ink-muted">{ne.editor.refused.validation_errors}</p>
      ) : null}
      {canRevise ? <p id={`${base}-revise`} className="text-sm text-ink-muted">{ne.editor.reviseHint}</p> : null}
      <div aria-live="polite">
        {message ? <p className={message.ok ? "text-sm font-medium text-success" : "text-sm font-medium text-danger"} role={message.ok ? undefined : "alert"} data-testid="workflow-message">{message.text}</p> : null}
      </div>
    </div>
  );
}
