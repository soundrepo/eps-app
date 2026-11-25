import { ArrowLeft, CheckCircle2 } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { ApplyStructureButton } from "@/components/studio/apply-structure-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/states";
import { PAGE_KINDS } from "@/domain/model/enums";
import type { ProposedUnit } from "@/domain/structure/propose";
import { fill, ne } from "@/i18n";
import { langOf } from "@/lib/lang";
import { formatNumberNe } from "@/lib/numbers";
import { getStructure, type StructureView } from "@/server/views/sources";
import { applyStructureAction } from "../../../actions";

type Props = PageProps<"/studio/sources/[docId]/structure">;

export const metadata: Metadata = { title: ne.sources.structureTitle };

export default function StructurePage({ params }: Props) {
  return (
    <Suspense fallback={<StructureSkeleton />}>
      <Structure params={params} />
    </Suspense>
  );
}

function StructureSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

const backLinkClass =
  "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";

async function Structure({ params }: Pick<Props, "params">) {
  const { docId } = await params;
  await connection();
  const view = getStructure(docId);
  if (!view) notFound();
  const preliminary = view.units.filter((u) => u.kind === "preliminary");
  const chapters = view.units.filter((u) => u.kind === "chapter");

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/studio/sources/${view.documentId}` as Route} className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.sources.backToDoc}
      </Link>
      <PageHeader eyebrow={<span lang={langOf(view.documentTitle)}>{view.documentTitle}</span>} title={ne.sources.structureTitle} description={ne.sources.structureDescription} className="mb-0" />

      {!view.ready ? (
        <Notice tone="info">{ne.sources.structureNotReady}</Notice>
      ) : !view.profile ? (
        <Notice tone="info">{ne.sources.structureNoProfile}</Notice>
      ) : (
        <>
          <Card aria-labelledby={`proposal-title-${view.documentId}`}>
            <CardHeader>
              <CardTitle id={`proposal-title-${view.documentId}`}>{fill(ne.sources.structureMatched, { book: view.profile.labelNe })}</CardTitle>
              <CardDescription>
                {fill(ne.sources.units, { n: view.units.length })} · {fill(ne.sources.pageKindsSet, { n: view.pageKindCount })}
              </CardDescription>
            </CardHeader>
            <div className="flex flex-col items-start gap-3">
              {view.applied ? (
                <Badge tone="success">
                  <CheckCircle2 aria-hidden="true" />
                  {ne.sources.structureApplied}
                </Badge>
              ) : null}
              <ApplyStructureButton documentId={view.documentId} lessonCount={view.units.length} onApply={applyStructureAction} />
            </div>
          </Card>

          <UnitTable id={`prelim-${view.documentId}`} title={ne.sources.preliminaryTitle} units={preliminary} view={view} />
          <UnitTable id={`chapters-${view.documentId}`} title={ne.sources.chaptersTitle} units={chapters} view={view} />

          <div className="grid gap-6 lg:grid-cols-2">
            <Card aria-labelledby={`kinds-title-${view.documentId}`}>
              <CardHeader>
                <CardTitle id={`kinds-title-${view.documentId}`}>{ne.sources.kindsTitle}</CardTitle>
              </CardHeader>
              <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
                {PAGE_KINDS.filter((k) => (view.kindCounts[k] ?? 0) > 0).map((k) => (
                  <div key={k} className="contents">
                    <dt>{ne.pageKinds[k]}</dt>
                    <dd className="text-right tabular-nums">{formatNumberNe(view.kindCounts[k] ?? 0)}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            <Card aria-labelledby={`mismatch-title-${view.documentId}`}>
              <CardHeader>
                <CardTitle id={`mismatch-title-${view.documentId}`}>{ne.sources.mismatchesTitle}</CardTitle>
                {view.headingMismatches.length ? <CardDescription>{ne.sources.mismatchesBody}</CardDescription> : null}
              </CardHeader>
              {view.headingMismatches.length ? (
                <ul className="flex flex-wrap gap-2" data-testid="heading-mismatches">
                  {view.headingMismatches.map((n) => (
                    <li key={n}>
                      <Link href={`/studio/sources/${view.documentId}/pages/${n}` as Route} className="rounded-lg px-2 py-1 font-medium text-accent underline underline-offset-4 hover:bg-surface-sunken">
                        {fill(ne.studio.pageRef, { n })}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-muted">{ne.sources.mismatchesNone}</p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function UnitTable({ id, title, units, view }: { id: string; title: string; units: ProposedUnit[]; view: StructureView }) {
  if (!units.length) return null;
  return (
    <Card aria-labelledby={`${id}-title`}>
      <CardHeader>
        <CardTitle id={`${id}-title`}>{title}</CardTitle>
      </CardHeader>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby={`${id}-title`}>
        <table className="w-full min-w-[36rem] text-left text-sm" data-testid={`${id}-table`}>
          <caption className="sr-only">{title}</caption>
          <thead className="border-b border-line text-ink-muted">
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">{ne.sources.colNumber}</th>
              <th scope="col" className="py-2 pr-3 font-medium">{ne.sources.colTitle}</th>
              <th scope="col" className="py-2 pr-3 font-medium">{ne.sources.colPages}</th>
              <th scope="col" className="py-2 pr-3 font-medium">{ne.sources.colTracks}</th>
              {view.applied ? <th scope="col" className="py-2 font-medium">{ne.packages.exportTitle}</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {units.map((u) => (
              <tr key={`${u.kind}-${u.number}`}>
                <td className="py-2.5 pr-3 tabular-nums">{formatNumberNe(u.number)}</td>
                <td className="py-2.5 pr-3">
                  {u.titleKo ? (
                    <span lang="ko" className="font-medium">
                      {u.titleKo}
                    </span>
                  ) : (
                    <span className="text-warning">{ne.sources.titleMissing}</span>
                  )}
                  {u.titleEn ? (
                    <span lang="en" className="block text-ink-muted">
                      {u.titleEn}
                    </span>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3 whitespace-nowrap">
                  <Link href={`/studio/sources/${view.documentId}/pages/${u.pageFrom}` as Route} className="font-medium text-accent underline underline-offset-4">
                    {formatNumberNe(u.pageFrom)}–{formatNumberNe(u.pageTo)}
                  </Link>
                </td>
                <td className="py-2.5 pr-3 tabular-nums">{formatNumberNe(view.trackPagesByUnit[`${u.kind}-${u.number}`] ?? 0)}</td>
                {view.applied ? (
                  <td className="py-2.5">
                    {/* A plain download link to the route handler (not client navigation). */}
                    <a
                      href={`/api/authoring/lessons/src-${view.documentId}-${u.kind === "preliminary" ? "u" : "c"}${u.number}`}
                      download
                      aria-label={fill(ne.packages.exportLabel, { n: u.number })}
                      className="font-medium text-accent underline underline-offset-4"
                    >
                      {ne.packages.exportAction}
                    </a>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
