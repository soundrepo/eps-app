"use client";

import { FileCheck2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { fill, ne } from "@/i18n";

interface Report {
  items: number;
  created: number;
  updated: number;
  conflicts: { index: number; externalKey: string; reason: string }[];
  invalid: { index: number; message: string }[];
}

const errorText = (code: string | undefined) =>
  code === "invalid_package" || code === "invalid_json" ? ne.packages.errNotPackage : code === "too_large" ? ne.packages.errTooLarge : code === "invalid_token" ? ne.packages.errExpired : ne.sources.errFailed;

/** Check (dry run) → review the report → import. Imported items are always drafts. */
export function PackageImport() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [checked, setChecked] = useState<{ token: string; report: Report } | null>(null);
  const [applied, setApplied] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function check() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setChecked(null);
    setApplied(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/content/import/check", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setError(errorText(body.error));
      else setChecked({ token: body.token, report: body.report });
    } catch {
      setError(ne.sources.errFailed);
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!checked) return;
    const res = await fetch("/api/content/import/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: checked.token }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(errorText(body.error));
      return;
    }
    setApplied(body.report);
    setChecked(null);
    router.refresh();
  }

  const r = checked?.report;
  return (
    <div className="flex flex-col gap-4">
      <Field id="package-file" label={ne.packages.fileLabel} hint={ne.packages.fileHint}>
        <input
          id="package-file"
          type="file"
          accept="application/json,.json"
          aria-describedby="package-file-hint"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setChecked(null);
            setApplied(null);
            setError(null);
          }}
          className="max-w-full text-sm file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:font-medium file:text-ink hover:file:bg-surface-sunken"
        />
      </Field>
      <Button type="button" variant="outline" className="self-start" disabled={!file || busy} aria-describedby={!file ? "package-file-hint" : undefined} onClick={check}>
        <FileCheck2 aria-hidden="true" />
        {ne.packages.checkAction}
      </Button>
      <div aria-live="polite" className="flex flex-col gap-3">
        {error ? (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        ) : null}
        {r ? (
          <div className="flex flex-col gap-3" data-testid="package-report">
            <p className="text-sm">{fill(ne.packages.report, { items: r.items, created: r.created, updated: r.updated, conflicts: r.conflicts.length, invalid: r.invalid.length })}</p>
            {r.conflicts.length || r.invalid.length ? (
              <ul className="max-h-48 overflow-auto rounded-[var(--radius-control)] bg-surface-sunken p-3 text-sm" tabIndex={0} aria-label={ne.packages.problemsLabel}>
                {r.conflicts.map((c) => (
                  <li key={`c${c.index}`}>{fill(ne.packages.conflict, { n: c.index + 1, key: c.externalKey, reason: c.reason === "reviewed" ? ne.packages.reasonReviewed : ne.packages.reasonType })}</li>
                ))}
                {r.invalid.map((i) => (
                  <li key={`i${i.index}`}>{fill(ne.packages.invalidItem, { n: i.index + 1, message: i.message })}</li>
                ))}
              </ul>
            ) : null}
            {r.created + r.updated > 0 ? (
              <ConfirmDialog
                trigger={<Button className="self-start">{fill(ne.packages.applyAction, { n: r.created + r.updated })}</Button>}
                title={ne.packages.applyTitle}
                description={ne.packages.applyBody}
                confirmLabel={ne.packages.applyConfirm}
                onConfirm={apply}
              />
            ) : (
              <p className="text-sm text-ink-muted">{ne.packages.nothingToImport}</p>
            )}
          </div>
        ) : null}
        {applied ? (
          <Notice tone="success" role="status">
            {fill(ne.packages.applied, { created: applied.created, updated: applied.updated })}
          </Notice>
        ) : null}
      </div>
    </div>
  );
}
