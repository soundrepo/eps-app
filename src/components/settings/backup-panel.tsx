"use client";

import { Archive, Download, FileCheck2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { fill, ne } from "@/i18n";
import { formatDualDateNe, formatTimeNe } from "@/lib/dates";
import { formatNumberNe } from "@/lib/numbers";

type CheckState =
  | { step: "idle" }
  | { step: "checking" }
  | { step: "ready"; token: string; createdAt: number; totalRows: number }
  | { step: "restoring" }
  | { step: "done"; rows: number }
  | { step: "error"; message: string };

const errorText = (code: string | undefined) =>
  code === "too_new"
    ? ne.settings.restoreErrTooNew
    : code === "too_large"
      ? ne.settings.restoreErrTooLarge
      : code === "expired"
        ? ne.settings.restoreErrExpired
        : code === "invalid"
          ? ne.settings.restoreErrInvalid
          : ne.settings.restoreErrFailed;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${formatNumberNe(Math.max(1, Math.round(bytes / 1024)))} KB`;
  return `${formatNumberNe(Math.round((bytes / (1024 * 1024)) * 10) / 10)} MB`;
}

/** Backup download (JSON / full ZIP) and JSON restore with a check-then-confirm flow. */
export function BackupPanel({ lastBackupAt }: { lastBackupAt: number | null }) {
  const router = useRouter();
  const fileId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<CheckState>({ step: "idle" });
  const [zip, setZip] = useState<{ state: "idle" | "working" | "failed" } | { state: "ready"; fileName: string; byteSize: number }>({
    state: "idle",
  });

  async function runCheck() {
    if (!file) return;
    setCheck({ step: "checking" });
    const body = new FormData();
    body.set("file", file);
    try {
      const res = await fetch("/api/backup/restore/check", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) return setCheck({ step: "error", message: errorText(data.error) });
      setCheck({ step: "ready", token: data.token, createdAt: data.summary.createdAt, totalRows: data.summary.totalRows });
    } catch {
      setCheck({ step: "error", message: ne.settings.restoreErrFailed });
    }
  }

  async function applyRestore() {
    if (check.step !== "ready") return;
    const token = check.token;
    setCheck({ step: "restoring" });
    try {
      const res = await fetch("/api/backup/restore/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) return setCheck({ step: "error", message: errorText(data.error) });
      setCheck({ step: "done", rows: data.restoredRows });
      setFile(null);
      router.refresh();
    } catch {
      setCheck({ step: "error", message: ne.settings.restoreErrFailed });
    }
  }

  async function createZip() {
    setZip({ state: "working" });
    try {
      const res = await fetch("/api/backup/full", { method: "POST" });
      if (!res.ok) return setZip({ state: "failed" });
      const data = await res.json();
      setZip({ state: "ready", fileName: data.fileName, byteSize: data.byteSize });
      router.refresh();
    } catch {
      setZip({ state: "failed" });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-ink-muted" data-testid="last-backup">
        {lastBackupAt
          ? fill(ne.settings.lastBackup, { date: `${formatDualDateNe(lastBackupAt)}, ${formatTimeNe(lastBackupAt)}` })
          : ne.settings.noBackup}
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-line p-4">
          <Button asChild variant="secondary" className="self-start">
            <a href="/api/backup/export" download>
              <Download aria-hidden="true" />
              {ne.settings.backupJson}
            </a>
          </Button>
          <p className="text-sm text-ink-muted">{ne.settings.backupJsonHint}</p>
        </div>
        <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-line p-4">
          <Button variant="outline" className="self-start" onClick={createZip} disabled={zip.state === "working"} aria-busy={zip.state === "working" || undefined}>
            <Archive aria-hidden="true" />
            {zip.state === "working" ? ne.settings.backupZipWorking : ne.settings.backupZip}
          </Button>
          <p className="text-sm text-ink-muted">{ne.settings.backupZipHint}</p>
          <div aria-live="polite">
            {zip.state === "ready" ? (
              <Notice tone="success" role="status">
                <span className="flex flex-col items-start gap-2">
                  {fill(ne.settings.backupZipReady, { size: formatBytes(zip.byteSize) })}
                  <a className="font-semibold underline underline-offset-4" href={`/api/backup/files/${zip.fileName}`} download>
                    {ne.settings.backupZipDownload}
                  </a>
                </span>
              </Notice>
            ) : zip.state === "failed" ? (
              <Notice tone="danger" role="alert">
                {ne.settings.backupZipFailed}
              </Notice>
            ) : null}
          </div>
        </div>
      </div>

      <section aria-labelledby="restore-title" className="flex flex-col gap-3 border-t border-line pt-5">
        <h3 id="restore-title" className="font-semibold">
          {ne.settings.restoreTitle}
        </h3>
        <p id={`${fileId}-help`} className="text-sm text-ink-muted">
          {ne.settings.restoreBody}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={fileId} className="text-sm font-medium">
              {ne.settings.restoreFileLabel}
            </label>
            <input
              id={fileId}
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setCheck({ step: "idle" });
              }}
              className="max-w-full text-sm file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:font-medium file:text-ink hover:file:bg-surface-sunken"
            />
          </div>
          <Button
            variant="outline"
            onClick={runCheck}
            disabled={!file || check.step === "checking"}
            aria-busy={check.step === "checking" || undefined}
            aria-describedby={`${fileId}-help`}
          >
            <FileCheck2 aria-hidden="true" />
            {check.step === "checking" ? ne.settings.restoreChecking : ne.settings.restoreCheck}
          </Button>
        </div>

        <div aria-live="polite" className="flex flex-col gap-3">
          {check.step === "ready" ? (
            <>
              <Notice tone="success" title={ne.settings.restoreSummaryTitle} role="status">
                <span className="flex flex-col">
                  <span>{fill(ne.settings.restoreCreated, { date: formatDualDateNe(check.createdAt) })}</span>
                  <span>{fill(ne.settings.restoreRows, { n: check.totalRows })}</span>
                </span>
              </Notice>
              <Notice tone="warning">{ne.settings.restoreWarning}</Notice>
              <ConfirmDialog
                trigger={
                  <Button variant="danger" className="self-start">
                    <Upload aria-hidden="true" />
                    {ne.settings.restoreApply}
                  </Button>
                }
                title={ne.settings.restoreConfirmTitle}
                description={ne.settings.restoreConfirmBody}
                confirmLabel={ne.settings.restoreApply}
                tone="danger"
                onConfirm={applyRestore}
              />
            </>
          ) : check.step === "done" ? (
            <Notice tone="success" role="status">
              {fill(ne.settings.restoreDone, { n: check.rows })}
            </Notice>
          ) : check.step === "error" ? (
            <Notice tone="danger" role="alert">
              {check.message}
            </Notice>
          ) : null}
        </div>
        <p className="text-xs text-ink-muted">{ne.settings.restoreZipNote}</p>
      </section>
    </div>
  );
}
