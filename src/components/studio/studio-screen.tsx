import {
  ArrowRight,
  AudioLines,
  BookCheck,
  FileSearch,
  FileText,
  FileUp,
  ListChecks,
  Network,
  PencilRuler,
  ScanText,
  ShieldCheck,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoBadge, DemoBanner } from "@/components/ui/demo-banner";
import { DisabledAction } from "@/components/ui/disabled-action";
import { PreviewSwitch } from "@/components/ui/preview-switch";
import { EmptyState } from "@/components/ui/states";
import { INTEGRITY_KINDS, integrityIssueTotal, type IntegrityReport } from "@/domain/content/integrity";
import type { SourceDocumentView, StudioView } from "@/domain/views/studio";
import { CURRENT_PHASE } from "@/config/roadmap";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatDualDateNe } from "@/lib/dates";
import { langOf } from "@/lib/lang";
import { formatNumberNe } from "@/lib/numbers";
import { ReviewQueue } from "./review-queue";

const steps = [
  { icon: FileUp, title: ne.studio.stepImport, desc: ne.studio.stepImportDesc, phase: 4 },
  { icon: ScanText, title: ne.studio.stepExtract, desc: ne.studio.stepExtractDesc, phase: 4 },
  { icon: FileSearch, title: ne.studio.stepCheck, desc: ne.studio.stepCheckDesc, phase: 4 },
  { icon: Network, title: ne.studio.stepMap, desc: ne.studio.stepMapDesc, phase: 4 },
  { icon: PencilRuler, title: ne.studio.stepDraft, desc: ne.studio.stepDraftDesc, phase: 5 },
  { icon: BookCheck, title: ne.studio.stepReview, desc: ne.studio.stepReviewDesc, phase: 5 },
];

function Pipeline() {
  return (
    <Card aria-labelledby="pipeline-title">
      <CardHeader>
        <CardTitle id="pipeline-title">{ne.studio.pipelineTitle}</CardTitle>
      </CardHeader>
      <ol aria-label={ne.studio.pipelineLabel} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {steps.map((s, i) => (
          <li key={s.title} className="relative flex flex-col gap-2 rounded-[var(--radius-control)] border border-line bg-canvas/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span aria-hidden="true" className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-soft-ink">
                <s.icon className="size-5" />
              </span>
              <span aria-hidden="true" className="text-2xl font-bold text-line-strong">
                {i + 1}
              </span>
            </div>
            <p className="font-semibold">{s.title}</p>
            <p className="text-sm text-ink-muted">{s.desc}</p>
            {s.phase < CURRENT_PHASE ? (
              <Badge tone="success" className="self-start">
                {ne.studio.stepAvailable}
              </Badge>
            ) : (
              <Badge tone="warm" className="self-start">
                {fill(ne.roadmap.phase, { n: s.phase })}
              </Badge>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}

const permissionTone = { permitted: "success", personal_use: "accent", unknown: "warning", restricted: "danger" } as const;
const statusTone = { pending: "neutral", running: "accent", completed: "success", partial: "warning", failed: "danger" } as const;

function DocumentCard({ doc, demo }: { doc: SourceDocumentView; demo: boolean }) {
  const q = doc.quality;
  return (
    <article className="flex flex-col gap-4 rounded-[var(--radius-control)] border border-line p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-ink">
            <FileText className="size-6" />
          </span>
          <div>
            <h3 className="font-semibold" lang={langOf(doc.title)}>
              {doc.title}
            </h3>
            <p className="text-sm text-ink-muted">
              {doc.edition} · {fill(ne.studio.pages, { n: doc.pageCount })} · {fill(ne.studio.importedOn, { date: formatDualDateNe(doc.importedAt) })}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {demo ? <DemoBadge /> : null}
          <Badge tone={permissionTone[doc.permission]}>
            <ShieldCheck aria-hidden="true" />
            {ne.sources.permission[doc.permission]}
          </Badge>
          {doc.extractionStatus !== "completed" ? <Badge tone={statusTone[doc.extractionStatus]}>{ne.sources.status[doc.extractionStatus]}</Badge> : null}
          {doc.mappedChapters ? <Badge tone="accent">{fill(ne.studio.mappedChapters, { n: doc.mappedChapters })}</Badge> : null}
        </div>
      </header>
      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold text-ink-muted">{ne.studio.qualityTitle}</h4>
        <SegmentedBar
          title={ne.studio.qualityTitle}
          segments={[
            { key: "ok", label: ne.studio.quality.ok, value: q.ok, className: "bg-viz-1" },
            { key: "blank", label: ne.studio.quality.blank, value: q.blank, className: "bg-viz-muted" },
            { key: "low_text", label: ne.studio.quality.low_text, value: q.low_text, className: "bg-warning" },
            { key: "no_text", label: ne.studio.quality.no_text, value: q.no_text, className: "bg-warm" },
            { key: "garbled", label: ne.studio.quality.garbled, value: q.garbled, className: "bg-danger" },
            { key: "error", label: ne.studio.quality.error, value: q.error, className: "bg-ink" },
          ]}
        />
      </div>
      {demo ? (
        <DisabledAction variant="outline" size="sm" reason={ne.studio.openDocumentReason}>
          {ne.studio.openDocument}
        </DisabledAction>
      ) : (
        <Link href={`/studio/sources/${doc.id}` as Route} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "self-start")}>
          {ne.studio.openDocument}
          <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </article>
  );
}

function ImportLink({ variant = "primary" }: { variant?: "primary" | "outline" }) {
  return (
    <Link href="/studio/sources/new" className={cn(buttonVariants({ variant }), "self-start")}>
      <FileUp aria-hidden="true" />
      {ne.studio.importAction}
    </Link>
  );
}

/** Problems in published content (missing page references, broken questions), with editor links. */
function IntegrityCard({ report }: { report: IntegrityReport }) {
  const issues = integrityIssueTotal(report);
  return (
    <Card aria-labelledby="integrity-title" data-testid="integrity">
      <CardHeader>
        <CardTitle id="integrity-title" className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-5 text-accent" />
          {ne.integrity.title}
        </CardTitle>
        <CardDescription>{ne.integrity.description}</CardDescription>
      </CardHeader>
      <div className="flex flex-col gap-4">
        <p className={cn("text-sm font-medium", issues ? "text-ink" : "text-ink-muted")}>
          {issues ? fill(ne.integrity.found, { n: report.checked, issues }) : fill(ne.integrity.ok, { n: report.checked })}
        </p>
        {issues ? (
          <>
            <ul className="flex flex-wrap gap-2">
              {INTEGRITY_KINDS.filter((k) => report.counts[k] > 0).map((k) => (
                <li key={k}>
                  <Badge tone="warning">
                    {ne.integrity.kinds[k]}: {formatNumberNe(report.counts[k])}
                  </Badge>
                </li>
              ))}
            </ul>
            <ul className="flex flex-col divide-y divide-line">
              {report.findings.map((f) => (
                <li key={`${f.kind}-${f.type}-${f.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="flex min-w-0 flex-col">
                    <span lang={langOf(f.titleKo)} className="truncate font-medium">
                      {f.titleKo}
                    </span>
                    <span className="text-xs text-ink-muted">{ne.integrity.kinds[f.kind]}</span>
                  </span>
                  <Link
                    href={`/studio/content/${f.type}/${f.id}` as Route}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                    aria-label={`${ne.integrity.open}: ${f.titleKo}`}
                  >
                    {ne.integrity.open}
                  </Link>
                </li>
              ))}
            </ul>
            {report.findings.length < issues ? <p className="text-xs text-ink-muted">{fill(ne.integrity.more, { n: report.findings.length })}</p> : null}
          </>
        ) : null}
      </div>
    </Card>
  );
}

export function StudioScreen({ view }: { view: StudioView }) {
  const demo = view.origin === "demo";
  return (
    <>
      <PageHeader
        title={ne.studio.title}
        description={ne.studio.description}
        actions={<PreviewSwitch basePath="/studio" mode={demo ? "demo" : "live"} />}
      />
      <div className="flex flex-col gap-6">
        {demo ? <DemoBanner kind="data" /> : null}
        <Pipeline />

        <Card aria-labelledby="library-title">
          <CardHeader>
            <CardTitle id="library-title">{ne.studio.libraryTitle}</CardTitle>
          </CardHeader>
          {view.documents.length ? (
            <div className="flex flex-col gap-4">
              {view.documents.map((doc) => (
                <DocumentCard key={doc.id} doc={doc} demo={demo} />
              ))}
              {demo ? null : (
                <div className="flex flex-wrap gap-2">
                  <ImportLink variant="outline" />
                  <Link href="/studio/content" className={buttonVariants({ variant: "outline" })}>
                    <ListChecks aria-hidden="true" />
                    {ne.editor.listTitle}
                  </Link>
                  <Link href="/studio/media" className={buttonVariants({ variant: "outline" })}>
                    <AudioLines aria-hidden="true" />
                    {ne.media.openMedia}
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-ink-muted">{ne.studio.libraryEmpty}</p>
              <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-dashed border-line-strong p-4">
                <p className="text-sm font-semibold text-ink-muted">{ne.studio.pendingTitle}</p>
                <p lang="ko" className="font-semibold">
                  고용허가제 한국어능력시험(EPS-TOPIK) NEW 한국어 표준교재 1
                </p>
                <p className="text-sm text-ink-muted">{ne.studio.pendingBook}</p>
              </div>
              <ImportLink />
            </div>
          )}
        </Card>

        <Card aria-labelledby="queue-title">
          <CardHeader>
            <CardTitle id="queue-title" className="flex items-center gap-2">
              <ListChecks aria-hidden="true" className="size-5 text-accent" />
              {ne.studio.queueTitle}
            </CardTitle>
            {view.reviewQueue.length ? (
              <CardDescription>{fill(ne.studio.queueCount, { n: view.reviewQueue.length })}</CardDescription>
            ) : null}
          </CardHeader>
          {view.reviewQueue.length ? (
            <div className="flex flex-col gap-4">
              <ReviewQueue items={view.reviewQueue} />
              {demo ? (
                <DisabledAction variant="outline" size="sm" reason={ne.studio.editReason}>
                  {ne.studio.editAction}
                </DisabledAction>
              ) : (
                <Link href="/studio/content" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "self-start")}>
                  {ne.studio.editAction}
                  <ArrowRight aria-hidden="true" />
                </Link>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <EmptyState icon={<ListChecks />} title={ne.studio.queueEmpty}>
                {ne.studio.queueEmptyBody}
              </EmptyState>
              {demo ? null : (
                <Link href="/studio/content" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "self-start")}>
                  {ne.editor.listTitle}
                  <ArrowRight aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </Card>

        {view.integrity ? <IntegrityCard report={view.integrity} /> : null}
      </div>
    </>
  );
}
