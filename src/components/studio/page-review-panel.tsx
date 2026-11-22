"use client";

import { Check, EyeOff, PenLine, ScanLine } from "lucide-react";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea, describedBy } from "@/components/ui/form";
import type { PageReviewStatus } from "@/domain/model/enums";
import { ne } from "@/i18n";

export type ReviewInput = { documentId: string; pageNumber: number; status: PageReviewStatus; manualText?: string };
export type ReviewOutcome = { ok: true } | { ok: false; error: "invalid" | "manual_required" | "not_found" | "failed" };

const statusTone = { unreviewed: "neutral", confirmed: "success", needs_ocr: "warning", manual_text: "accent", ignored: "neutral" } as const;

/**
 * Human decision for one extracted page. Nothing here edits the extracted text itself: manual text
 * is stored separately and always labelled as typed by a person.
 */
export function PageReviewPanel({
  documentId,
  pageNumber,
  status,
  manualText,
  onReview,
}: {
  documentId: string;
  pageNumber: number;
  status: PageReviewStatus;
  manualText: string | null;
  onReview: (input: ReviewInput) => Promise<ReviewOutcome>;
}) {
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(status === "manual_text");
  const [text, setText] = useState(manualText ?? "");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  function send(next: PageReviewStatus, manual?: string) {
    setMessage(null);
    setFieldError(null);
    startTransition(async () => {
      const res = await onReview({ documentId, pageNumber, status: next, manualText: manual });
      if (res.ok) {
        setMessage({ tone: "ok", text: ne.sources.reviewSaved });
        if (next !== "manual_text") setEditing(false);
      } else if (res.error === "manual_required") {
        setFieldError(ne.sources.manualRequired);
      } else {
        setMessage({ tone: "error", text: ne.sources.errFailed });
      }
    });
  }

  const fieldId = `manual-${pageNumber}`;
  return (
    <div className="flex flex-col gap-4" data-testid="page-review" data-status={status}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-ink-muted">{ne.sources.reviewTitle}:</span>
        <Badge tone={statusTone[status]}>{ne.sources.reviewStatus[status]}</Badge>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant={status === "confirmed" ? "primary" : "outline"} size="sm" disabled={pending} aria-pressed={status === "confirmed"} onClick={() => send("confirmed")}>
          <Check aria-hidden="true" />
          {ne.sources.confirm}
        </Button>
        <Button variant={status === "needs_ocr" ? "primary" : "outline"} size="sm" disabled={pending} aria-pressed={status === "needs_ocr"} onClick={() => send("needs_ocr")}>
          <ScanLine aria-hidden="true" />
          {ne.sources.needsOcr}
        </Button>
        <Button variant={status === "ignored" ? "primary" : "outline"} size="sm" disabled={pending} aria-pressed={status === "ignored"} onClick={() => send("ignored")}>
          <EyeOff aria-hidden="true" />
          {ne.sources.ignore}
        </Button>
        <Button variant={editing ? "secondary" : "outline"} size="sm" disabled={pending} aria-expanded={editing} aria-controls={`${fieldId}-form`} onClick={() => setEditing((e) => !e)}>
          <PenLine aria-hidden="true" />
          {ne.sources.manual}
        </Button>
      </div>
      {editing ? (
        <form
          id={`${fieldId}-form`}
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            send("manual_text", text);
          }}
        >
          <Field id={fieldId} label={ne.sources.manualLabel} hint={ne.sources.manualHint} error={fieldError}>
            <Textarea
              id={fieldId}
              lang="ko"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={20_000}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={describedBy(fieldId, { hint: true, error: fieldError })}
            />
          </Field>
          <Button type="submit" size="sm" disabled={pending} className="self-start">
            {ne.sources.manualSave}
          </Button>
        </form>
      ) : null}
      <div aria-live="polite">
        {message ? <p className={message.tone === "ok" ? "text-sm text-success" : "text-sm text-danger"}>{message.text}</p> : null}
      </div>
    </div>
  );
}
