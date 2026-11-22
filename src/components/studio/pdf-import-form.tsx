"use client";

import { FileUp } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, describedBy } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress";
import { PERMISSION_STATUSES, type PermissionStatus } from "@/domain/model/enums";
import { fill, ne } from "@/i18n";
import { formatNumberNe } from "@/lib/numbers";

type Phase =
  | { step: "idle" }
  | { step: "uploading"; percent: number }
  | { step: "registering" }
  | { step: "duplicate"; documentId: string }
  | { step: "error"; message: string };

const uploadError = (code: string | undefined) =>
  code === "not_pdf" ? ne.sources.errNotPdf : code === "too_large" ? ne.sources.errTooLarge : ne.sources.errFailed;

/** PUT the raw file with upload progress (fetch has no upload progress events). */
function uploadFile(file: File, onProgress: (percent: number) => void): Promise<{ status: number; body: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", "/api/sources/upload");
    xhr.setRequestHeader("Content-Type", "application/pdf");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        resolve({ status: xhr.status, body: JSON.parse(xhr.responseText) });
      } catch {
        resolve({ status: xhr.status, body: {} });
      }
    };
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(file);
  });
}

/** Import a PDF: file + metadata (title, edition, permission, licence note) → upload → extraction. */
export function PdfImportForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [phase, setPhase] = useState<Phase>({ step: "idle" });
  const [errors, setErrors] = useState<{ file?: string; title?: string }>({});
  const busy = phase.step === "uploading" || phase.step === "registering";

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    const nextErrors = { file: file ? undefined : ne.sources.errFile, title: title.trim() ? undefined : ne.sources.errTitle };
    setErrors(nextErrors);
    if (!file || nextErrors.title) return;

    setPhase({ step: "uploading", percent: 0 });
    try {
      const upload = await uploadFile(file, (percent) => setPhase({ step: "uploading", percent }));
      if (upload.status !== 200) return setPhase({ step: "error", message: uploadError(upload.body.error as string) });
      if (upload.body.duplicateOf) return setPhase({ step: "duplicate", documentId: String(upload.body.duplicateOf) });

      setPhase({ step: "registering" });
      const res = await fetch("/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: upload.body.token,
          metadata: {
            title: title.trim(),
            edition: String(data.get("edition") ?? ""),
            publisher: String(data.get("publisher") ?? ""),
            permissionStatus: String(data.get("permissionStatus") ?? "unknown"),
            licenceNote: String(data.get("licenceNote") ?? ""),
            originalFilename: file.name,
          },
        }),
      });
      const body = await res.json();
      if (!res.ok) return setPhase({ step: "error", message: ne.sources.errFailed });
      if (body.status === "duplicate") return setPhase({ step: "duplicate", documentId: body.documentId });
      router.push(`/studio/sources/${body.documentId}` as Route);
    } catch {
      setPhase({ step: "error", message: ne.sources.errFailed });
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(e.currentTarget);
      }}
    >
      <Field id="pdf-file" label={ne.sources.fileLabel} hint={ne.sources.fileHint} error={errors.file} required>
        <input
          id="pdf-file"
          type="file"
          accept="application/pdf,.pdf"
          aria-invalid={errors.file ? true : undefined}
          aria-describedby={describedBy("pdf-file", { hint: true, error: errors.file })}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            if (f && !title) setTitle(f.name.replace(/\.pdf$/i, ""));
          }}
          className="max-w-full text-sm file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:font-medium file:text-ink hover:file:bg-surface-sunken"
        />
      </Field>
      {file ? (
        <p className="text-sm text-ink-muted" data-testid="pdf-file-size">
          {file.name} · {formatNumberNe(Math.round((file.size / (1024 * 1024)) * 10) / 10)} MB
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="pdf-title" label={ne.sources.titleLabel} error={errors.title} required className="md:col-span-2">
          <Input
            id="pdf-title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={describedBy("pdf-title", { error: errors.title })}
          />
        </Field>
        <Field id="pdf-edition" label={ne.sources.editionLabel}>
          <Input id="pdf-edition" name="edition" maxLength={100} />
        </Field>
        <Field id="pdf-publisher" label={ne.sources.publisherLabel}>
          <Input id="pdf-publisher" name="publisher" maxLength={200} />
        </Field>
        <Field id="pdf-permission" label={ne.sources.permissionLabel} className="md:col-span-2">
          <Select id="pdf-permission" name="permissionStatus" defaultValue="unknown">
            {PERMISSION_STATUSES.map((p: PermissionStatus) => (
              <option key={p} value={p}>
                {ne.sources.permission[p]}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="pdf-licence" label={ne.sources.licenceLabel} hint={ne.sources.licenceHint} className="md:col-span-2">
          <Textarea id="pdf-licence" name="licenceNote" maxLength={2000} aria-describedby="pdf-licence-hint" />
        </Field>
      </div>

      <div className="flex flex-col items-start gap-3">
        <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
          <FileUp aria-hidden="true" />
          {ne.sources.uploadAction}
        </Button>
        <div aria-live="polite" className="w-full">
          {phase.step === "uploading" ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm">{fill(ne.sources.uploading, { percent: `${formatNumberNe(phase.percent)}%` })}</p>
              <ProgressBar value={phase.percent} label={ne.sources.importTitle} valueText={`${formatNumberNe(phase.percent)}%`} />
            </div>
          ) : phase.step === "registering" ? (
            <p className="text-sm">{ne.sources.registering}</p>
          ) : phase.step === "duplicate" ? (
            <Notice tone="info" role="status">
              <span className="flex flex-col items-start gap-2">
                {ne.sources.duplicate}
                <Link className="font-semibold underline underline-offset-4" href={`/studio/sources/${phase.documentId}` as Route}>
                  {ne.sources.openExisting}
                </Link>
              </span>
            </Notice>
          ) : phase.step === "error" ? (
            <Notice tone="danger" role="alert">
              {phase.message}
            </Notice>
          ) : null}
        </div>
      </div>
    </form>
  );
}
