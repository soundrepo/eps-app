import { ArrowLeft, AudioLines } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PagePager } from "@/components/studio/page-pager";
import { PageReviewPanel } from "@/components/studio/page-review-panel";
import { PdfPageViewer } from "@/components/studio/pdf-page-viewer";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/states";
import { needsAttention } from "@/domain/pdf/quality";
import { fill, ne } from "@/i18n";
import { langOf } from "@/lib/lang";
import { formatNumberNe } from "@/lib/numbers";
import { getSourcePage } from "@/server/views/sources";
import { reviewPageAction } from "../../../../actions";

type Props = PageProps<"/studio/sources/[docId]/pages/[n]">;

const parsePage = (n: string) => (/^[1-9][0-9]{0,4}$/.test(n) ? Number(n) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { n } = await params;
  const page = parsePage(n);
  return { title: page ? fill(ne.sources.pageTitle, { n: page }) : ne.errors.notFoundTitle };
}

export default function SourcePagePage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SourcePage params={params} />
    </Suspense>
  );
}

function PageSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[32rem] w-full" />
        <Skeleton className="h-[32rem] w-full" />
      </div>
    </div>
  );
}

const backLinkClass =
  "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";

const qualityTone = { pending: "neutral", ok: "success", blank: "neutral", low_text: "warning", no_text: "warning", garbled: "danger", error: "danger" } as const;

async function SourcePage({ params }: Pick<Props, "params">) {
  const { docId, n } = await params;
  await connection();
  const pageNumber = parsePage(n);
  const page = pageNumber ? getSourcePage(docId, pageNumber) : null;
  if (!page) notFound();
  // Unique per page: Next keeps the previously viewed page mounted (hidden) after navigation.
  const pageKey = `${page.documentId}-${page.pageNumber}`;
  const shownText = page.reviewStatus === "manual_text" && page.manualText ? page.manualText : page.text;

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/studio/sources/${page.documentId}` as Route} className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.sources.backToDoc}
      </Link>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-accent" lang={langOf(page.documentTitle)}>
            {page.documentTitle}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">{fill(ne.sources.pageTitle, { n: page.pageNumber })}</h1>
          <p className="text-ink-muted">
            {fill(ne.sources.pageOf, { n: page.pageNumber, total: page.pageCount })}
            {page.printedLabel ? ` · ${fill(ne.sources.printedLabel, { label: page.printedLabel })}` : null}
          </p>
        </div>
        <PagePager documentId={page.documentId} pageNumber={page.pageNumber} pageCount={page.pageCount} />
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-3 sm:p-4">
          <PdfPageViewer documentId={page.documentId} byteSize={page.byteSize} pageNumber={page.pageNumber} />
        </Card>

        <div className="flex flex-col gap-6">
          <Card aria-labelledby={`page-state-title-${pageKey}`}>
            <CardHeader>
              <CardTitle id={`page-state-title-${pageKey}`}>{ne.sources.pageStateTitle}</CardTitle>
            </CardHeader>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 text-sm">
              <dt className="text-ink-muted">{ne.sources.qualityLabel}</dt>
              <dd className="flex flex-wrap gap-2">
                <Badge tone={qualityTone[page.quality]} data-testid="page-quality" data-quality={page.quality}>
                  {ne.studio.quality[page.quality]}
                </Badge>
                {page.reasons.map((r) => (
                  <Badge key={r} tone="neutral">
                    {ne.sources.reasons[r]}
                  </Badge>
                ))}
              </dd>
              <dt className="text-ink-muted">{ne.sources.kindLabel}</dt>
              <dd>{page.pageKind ? ne.pageKinds[page.pageKind] : ne.sources.kindUnset}</dd>
              {page.audioTracks.length ? (
                <>
                  <dt className="text-ink-muted">
                    <AudioLines aria-hidden="true" className="inline size-4" /> {ne.sources.tracksTitle}
                  </dt>
                  <dd data-testid="page-tracks">{fill(ne.sources.tracksLabel, { tracks: page.audioTracks.map(formatNumberNe).join(", ") })}</dd>
                </>
              ) : null}
            </dl>
            {page.extractionError ? (
              <Notice tone="danger" className="mt-4">
                {page.extractionError}
              </Notice>
            ) : needsAttention(page.quality) ? (
              <Notice tone="warning" className="mt-4">
                {ne.sources.attentionBody}
              </Notice>
            ) : null}
            <div className="mt-5 border-t border-line pt-5">
              <PageReviewPanel
                key={pageKey}
                documentId={page.documentId}
                pageNumber={page.pageNumber}
                status={page.reviewStatus}
                manualText={page.manualText}
                onReview={reviewPageAction}
              />
            </div>
          </Card>

          <Card aria-labelledby={`page-text-title-${pageKey}`}>
            <CardHeader>
              <CardTitle id={`page-text-title-${pageKey}`}>
                {page.reviewStatus === "manual_text" && page.manualText ? ne.sources.manualLabel : ne.sources.textTitle}
              </CardTitle>
              <CardDescription>{page.reviewStatus === "manual_text" && page.manualText ? ne.sources.manualNote : ne.sources.textNote}</CardDescription>
            </CardHeader>
            {shownText ? (
              <pre
                lang="ko"
                data-testid="page-text"
                tabIndex={0}
                aria-labelledby={`page-text-title-${pageKey}`}
                className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-control)] bg-surface-sunken p-4 font-[inherit] text-[0.95rem] leading-relaxed"
              >
                {shownText}
              </pre>
            ) : (
              <p className="text-ink-muted">{ne.sources.textEmpty}</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
