"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { ProgressBar } from "@/components/ui/progress";
import { fill, ne } from "@/i18n";

type Status = "pending" | "running" | "completed" | "partial" | "failed";

interface Snapshot {
  extractionStatus: Status;
  job: { status: string; processed: number; total: number; error: string | null } | null;
}

const ACTIVE_JOB = new Set(["queued", "running", "interrupted"]);

/**
 * Live extraction status. Polls once a second while a job is queued or running and refreshes the
 * page when it finishes, so the quality report appears without a manual reload.
 */
export function ExtractionProgress({ documentId, initial }: { documentId: string; initial: Snapshot }) {
  const router = useRouter();
  const [snap, setSnap] = useState<Snapshot>(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const active = !!snap.job && ACTIVE_JOB.has(snap.job.status);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/sources/${documentId}/status`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const next = (await res.json()) as Snapshot;
        setSnap(next);
        if (!next.job || !ACTIVE_JOB.has(next.job.status)) router.refresh();
      } catch {
        /* transient: keep polling */
      }
    }, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [active, documentId, router]);

  async function extractAgain() {
    const res = await fetch(`/api/sources/${documentId}/extract`, { method: "POST" });
    if (res.ok) {
      setNotice(ne.sources.extractQueued);
      setSnap((s) => ({ ...s, extractionStatus: "running", job: { status: "queued", processed: 0, total: s.job?.total ?? 0, error: null } }));
    }
  }

  const total = snap.job?.total ?? 0;
  const processed = snap.job?.processed ?? 0;
  const tone = snap.extractionStatus === "completed" ? "success" : snap.extractionStatus === "failed" ? "danger" : snap.extractionStatus === "partial" ? "warning" : "accent";

  return (
    <div className="flex flex-col gap-3" data-testid="extraction-progress" data-status={snap.extractionStatus}>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={tone}>{ne.sources.status[snap.extractionStatus]}</Badge>
        {total > 0 ? <span className="text-sm text-ink-muted">{fill(ne.sources.progress, { n: processed, total })}</span> : null}
      </div>
      {active ? (
        <ProgressBar
          value={total ? (processed / total) * 100 : 0}
          label={ne.sources.status.running}
          valueText={fill(ne.sources.progress, { n: processed, total })}
        />
      ) : null}
      {snap.job?.error ? (
        <Notice tone="danger" role="alert">
          {snap.job.error}
        </Notice>
      ) : null}
      {!active ? (
        <div className="flex flex-col items-start gap-1">
          <Button variant="outline" size="sm" onClick={extractAgain} aria-describedby={`${documentId}-reextract-hint`}>
            <RefreshCw aria-hidden="true" />
            {ne.sources.extractAgain}
          </Button>
          <p id={`${documentId}-reextract-hint`} className="text-xs text-ink-muted">
            {ne.sources.extractAgainHint}
          </p>
        </div>
      ) : null}
      <div aria-live="polite">{notice ? <p className="text-sm text-success">{notice}</p> : null}</div>
    </div>
  );
}
