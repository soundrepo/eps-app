import { AlertTriangle, ArrowLeft, CheckCircle2, FileText, History, XCircle } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ContentEditorForm } from "@/components/studio/content-editor-form";
import { CONTENT_STATUS_TONE } from "@/components/studio/content-status";
import { WorkflowPanel } from "@/components/studio/workflow-panel";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/states";
import type { ValidationIssue } from "@/domain/content/validation";
import { CONTENT_EDIT_TYPES, type ContentEditType } from "@/domain/schemas/content";
import { fill, ne } from "@/i18n";
import { formatDualDateNe } from "@/lib/dates";
import { getContentEditor, type ContentEditorView } from "@/server/views/content-studio";
import { reviseContentAction, saveContentAction, transitionContentAction } from "../../../actions";

type Props = PageProps<"/studio/content/[type]/[id]">;

export const metadata: Metadata = { title: ne.editor.listTitle };

const backLinkClass = "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";

export default function ContentEditorPage({ params }: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem] w-full" />}>
      <Editor params={params} />
    </Suspense>
  );
}

const issueText = (i: ValidationIssue) => (ne.validation as Record<string, string>)[i.code] ?? fill(ne.validation.unknown, { code: i.code });

async function Editor({ params }: Pick<Props, "params">) {
  const { type, id } = await params;
  await connection();
  if (!(CONTENT_EDIT_TYPES as readonly string[]).includes(type)) notFound();
  const view = getContentEditor(type as ContentEditType, id);
  if (!view) notFound();
  return <EditorBody view={view} />;
}

function titleOf(view: ContentEditorView): string {
  const f = view.fields as Record<string, unknown>;
  return String(f.hangul ?? f.pattern ?? f.titleKo ?? f.titleNe ?? "—");
}

function EditorBody({ view }: { view: ContentEditorView }) {
  const { type, common } = view;
  const key = `${type}-${common.id}`; // unique ids: Next keeps the previous editor mounted (hidden)
  const errors = view.issues.filter((i) => i.severity === "error");
  const warnings = view.issues.filter((i) => i.severity === "warning");

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/studio/content?type=${type}` as Route} className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.editor.backToList}
      </Link>
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-accent">{ne.editor.types[type]}</p>
        <h1 lang="ko" className="text-3xl font-bold tracking-tight">{titleOf(view)}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={CONTENT_STATUS_TONE[common.status]} data-testid="content-status" data-status={common.status}>{ne.studio.status[common.status]}</Badge>
          <Badge tone="neutral">{fill(ne.editor.version, { n: common.version })}</Badge>
          {common.revisionOfId ? <Badge tone="accent">{ne.editor.revisionOf}</Badge> : null}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card aria-labelledby={`${key}-fields`}>
          <CardHeader>
            <CardTitle id={`${key}-fields`}>{ne.editor.fieldsTitle}</CardTitle>
          </CardHeader>
          <ContentEditorForm
            key={`${key}-${common.version}`}
            type={type}
            id={common.id}
            initial={view.fields as unknown as Record<string, unknown>}
            editable={common.status === "draft"}
            onSave={saveContentAction}
            audioChoices={view.audioChoices}
          />
        </Card>

        <div className="flex flex-col gap-6">
          <Card aria-labelledby={`${key}-validation`}>
            <CardHeader>
              <CardTitle id={`${key}-validation`}>{ne.editor.validationTitle}</CardTitle>
            </CardHeader>
            {view.issues.length === 0 ? (
              <p className="flex items-center gap-2 text-success" data-testid="validation-ok">
                <CheckCircle2 aria-hidden="true" className="size-5" />
                {ne.editor.validationOk}
              </p>
            ) : (
              <div className="flex flex-col gap-3" data-testid="validation-issues">
                <p className="text-sm text-ink-muted">
                  {fill(ne.editor.errors, { n: errors.length })} · {fill(ne.editor.warnings, { n: warnings.length })}
                </p>
                <ul className="flex flex-col gap-2 text-sm">
                  {[...errors, ...warnings].map((i, n) => (
                    <li key={`${i.code}-${i.field}-${n}`} className="flex items-start gap-2" data-severity={i.severity}>
                      {i.severity === "error" ? <XCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" /> : <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />}
                      <span>
                        <span className="sr-only">{i.severity === "error" ? ne.editor.errors.replace("{n}", "") : ne.editor.warnings.replace("{n}", "")}: </span>
                        {issueText(i)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card aria-labelledby={`${key}-workflow`}>
            <CardHeader>
              <CardTitle id={`${key}-workflow`}>{ne.editor.workflowTitle}</CardTitle>
            </CardHeader>
            <WorkflowPanel
              key={`${key}-${common.status}`}
              type={type}
              id={common.id}
              actions={view.actions}
              canRevise={view.canRevise}
              hasErrors={errors.length > 0}
              hasWarnings={warnings.length > 0}
              isQuestion={type === "question"}
              onTransition={transitionContentAction}
              onRevise={reviseContentAction}
            />
          </Card>

          <Card aria-labelledby={`${key}-sources`}>
            <CardHeader>
              <CardTitle id={`${key}-sources`} className="flex items-center gap-2">
                <FileText aria-hidden="true" className="size-5 text-accent" />
                {ne.editor.sourcesTitle}
              </CardTitle>
            </CardHeader>
            {view.sourceRefs.length ? (
              <ul className="flex flex-col gap-2 text-sm" data-testid="source-refs">
                {view.sourceRefs.map((r) => (
                  <li key={`${r.documentId}-${r.pageFrom}-${r.note}`} className="flex flex-wrap items-center gap-2">
                    <Link href={`/studio/sources/${r.documentId}/pages/${r.pageFrom}` as Route} className="font-medium text-accent underline underline-offset-4">
                      {fill(ne.studio.pageRef, { n: r.pageFrom })}
                    </Link>
                    <span className="text-ink-muted">{r.note === "vocab_index" ? ne.editor.sourceIndex : r.note === "taught" ? ne.editor.sourceTaught : r.note}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-muted">{ne.editor.sourceNone}</p>
            )}
          </Card>

          <Card aria-labelledby={`${key}-history`}>
            <CardHeader>
              <CardTitle id={`${key}-history`} className="flex items-center gap-2">
                <History aria-hidden="true" className="size-5 text-accent" />
                {ne.editor.historyTitle}
              </CardTitle>
            </CardHeader>
            {view.revisions.length ? (
              <ol className="flex flex-col gap-2 text-sm" data-testid="history">
                {view.revisions.slice(0, 20).map((r, i) => (
                  <li key={`${r.createdAt}-${i}`} className="flex flex-col">
                    <span className="font-medium">
                      {(ne.editor.revisionActions as Record<string, string>)[r.action] ?? r.action} · {fill(ne.editor.version, { n: r.version })}
                    </span>
                    <span className="text-ink-muted">
                      {formatDualDateNe(r.createdAt)}
                      {r.actorName ? ` · ${r.actorName}` : ""}
                      {r.note ? ` · ${r.note}` : ""}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-ink-muted">{ne.editor.historyEmpty}</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
