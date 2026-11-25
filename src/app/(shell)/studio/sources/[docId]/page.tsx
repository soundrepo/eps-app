import { AlertTriangle, ArrowLeft, ArrowRight, AudioLines, FileText, Network, Search } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { PageHeader } from "@/components/shell/page-header";
import { ExtractionProgress } from "@/components/studio/extraction-progress";
import { GenerateDraftsButton } from "@/components/studio/generate-drafts-button";
import { GenerateSectionDraftsButton } from "@/components/studio/generate-section-drafts-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/states";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatDualDateNe } from "@/lib/dates";
import { langOf } from "@/lib/lang";
import { formatNumberNe } from "@/lib/numbers";
import { getSourceDocument, type SourceDocumentDetail } from "@/server/views/sources";
import { generateSectionDraftsAction, generateVocabularyDraftsAction } from "../../actions";

type Props = PageProps<"/studio/sources/[docId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { docId } = await params;
  await connection();
  return { title: getSourceDocument(docId)?.title ?? ne.errors.notFoundTitle };
}

/** params/searchParams are awaited inside <Suspense> (Partial Prefetching keeps navigation instant). */
export default function SourceDocumentPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<DocumentSkeleton />}>
      <SourceDocument params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function DocumentSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

const backLinkClass =
  "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";

const mb = (bytes: number) => `${formatNumberNe(Math.round((bytes / (1024 * 1024)) * 10) / 10)} MB`;

async function SourceDocument({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ docId }, query] = await Promise.all([params, searchParams]);
  await connection();
  const q = typeof query.q === "string" ? query.q.slice(0, 100) : undefined;
  const doc = getSourceDocument(docId, q);
  if (!doc) notFound();
  const extracted = doc.extractionStatus === "completed" || doc.extractionStatus === "partial";
  const pageHref = (n: number) => `/studio/sources/${doc.id}/pages/${n}` as Route;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/studio" className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.sources.backToStudio}
      </Link>
      <PageHeader
        eyebrow={ne.studio.libraryTitle}
        title={<span lang={langOf(doc.title)}>{doc.title}</span>}
        description={[doc.edition, doc.pageCount ? fill(ne.studio.pages, { n: doc.pageCount }) : null].filter(Boolean).join(" · ")}
        className="mb-0"
        actions={
          extracted && doc.pageCount ? (
            <>
              <Link href={pageHref(1)} className={buttonVariants({ variant: "outline" })}>
                <FileText aria-hidden="true" />
                {ne.sources.browsePages}
              </Link>
              <Link href={`/studio/media?document=${doc.id}` as Route} className={buttonVariants({ variant: "outline" })}>
                <AudioLines aria-hidden="true" />
                {ne.media.openMedia}
              </Link>
            </>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="flex flex-col gap-6">
          <Card aria-labelledby={`extract-title-${doc.id}`}>
            <CardHeader>
              <CardTitle id={`extract-title-${doc.id}`}>{ne.sources.extractTitle}</CardTitle>
            </CardHeader>
            <ExtractionProgress documentId={doc.id} initial={{ extractionStatus: doc.extractionStatus, job: doc.job }} />
          </Card>
          {extracted ? <QualityCard doc={doc} pageHref={pageHref} /> : null}
        </div>
        <div className="flex flex-col gap-6">
          <MetadataCard doc={doc} />
          {extracted ? <StructureCard doc={doc} /> : null}
          {extracted ? <SearchCard doc={doc} pageHref={pageHref} /> : null}
        </div>
      </div>
    </div>
  );
}

function QualityCard({ doc, pageHref }: { doc: SourceDocumentDetail; pageHref: (n: number) => Route }) {
  const q = doc.quality;
  return (
    <Card aria-labelledby={`quality-title-${doc.id}`}>
      <CardHeader>
        <CardTitle id={`quality-title-${doc.id}`}>{ne.sources.qualityTitle}</CardTitle>
      </CardHeader>
      <SegmentedBar
        title={ne.sources.qualityTitle}
        segments={[
          { key: "ok", label: ne.studio.quality.ok, value: q.ok ?? 0, className: "bg-viz-1" },
          { key: "blank", label: ne.studio.quality.blank, value: q.blank ?? 0, className: "bg-viz-muted" },
          { key: "low_text", label: ne.studio.quality.low_text, value: q.low_text ?? 0, className: "bg-warning" },
          { key: "no_text", label: ne.studio.quality.no_text, value: q.no_text ?? 0, className: "bg-warm" },
          { key: "garbled", label: ne.studio.quality.garbled, value: q.garbled ?? 0, className: "bg-danger" },
          { key: "error", label: ne.studio.quality.error, value: q.error ?? 0, className: "bg-ink" },
        ]}
      />
      <div className="mt-6 flex flex-col gap-3">
        <h3 className="flex items-center gap-2 font-semibold">
          <AlertTriangle aria-hidden="true" className="size-5 text-warning" />
          {ne.sources.flaggedTitle}
          {doc.flagged.length ? <Badge tone="warning">{formatNumberNe(doc.flagged.length)}</Badge> : null}
        </h3>
        {doc.flagged.length ? (
          <ul className="flex flex-col divide-y divide-line rounded-[var(--radius-control)] border border-line" data-testid="flagged-pages">
            {doc.flagged.map((p) => (
              <li key={p.pageNumber}>
                <Link
                  href={pageHref(p.pageNumber)}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-surface-sunken"
                >
                  <span className="flex flex-col gap-0.5">
                    <span className="font-medium">{fill(ne.sources.pageTitle, { n: p.pageNumber })}</span>
                    <span className="text-sm text-ink-muted">
                      {p.reasons.length ? p.reasons.map((r) => ne.sources.reasons[r]).join(" · ") : ne.studio.quality[p.quality]}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone={p.reviewStatus === "unreviewed" ? "warning" : "success"}>{ne.sources.reviewStatus[p.reviewStatus]}</Badge>
                    <ArrowRight aria-hidden="true" className="size-4 text-ink-subtle" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">{ne.sources.flaggedNone}</p>
        )}
      </div>
    </Card>
  );
}

function MetadataCard({ doc }: { doc: SourceDocumentDetail }) {
  const rows: [string, string][] = [
    [ne.sources.metaEdition, doc.edition ?? "—"],
    [ne.sources.metaPages, doc.pageCount ? formatNumberNe(doc.pageCount) : "—"],
    [ne.sources.metaSize, mb(doc.byteSize)],
    [ne.sources.metaPermission, ne.sources.permission[doc.permissionStatus]],
    [ne.sources.metaLicence, doc.licenceNote || "—"],
    [ne.sources.metaFile, doc.originalFilename],
    [ne.sources.metaImported, formatDualDateNe(doc.importedAt)],
  ];
  return (
    <Card aria-labelledby={`meta-title-${doc.id}`}>
      <CardHeader>
        <CardTitle id={`meta-title-${doc.id}`}>{ne.sources.metaTitle}</CardTitle>
      </CardHeader>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-muted">{k}</dt>
            <dd className="break-words" lang={langOf(v)}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      {doc.permissionStatus === "unknown" || doc.permissionStatus === "restricted" ? (
        <Notice tone="warning" className="mt-4">
          {ne.sources.permissionWarning}
        </Notice>
      ) : null}
    </Card>
  );
}

function StructureCard({ doc }: { doc: SourceDocumentDetail }) {
  return (
    <Card aria-labelledby={`structure-title-${doc.id}`}>
      <CardHeader>
        <CardTitle id={`structure-title-${doc.id}`} className="flex items-center gap-2">
          <Network aria-hidden="true" className="size-5 text-accent" />
          {ne.sources.structureTitle}
        </CardTitle>
        <CardDescription>
          {doc.profile ? fill(ne.sources.structureMatched, { book: doc.profile.labelNe }) : ne.sources.structureNoProfile}
        </CardDescription>
      </CardHeader>
      <div className="flex flex-col items-start gap-3">
        {doc.structureApplied ? <Badge tone="success">{ne.sources.structureApplied}</Badge> : null}
        {doc.vocabularyDrafts ? <p className="text-sm text-ink-muted">{fill(ne.drafts.existing, { n: doc.vocabularyDrafts })}</p> : null}
        {doc.vocabIndexPages ? (
          <GenerateDraftsButton documentId={doc.id} indexPages={doc.vocabIndexPages} onGenerate={generateVocabularyDraftsAction} />
        ) : doc.profile ? (
          <p className="text-sm text-ink-muted">{ne.drafts.noIndexNote}</p>
        ) : null}
        {doc.structureApplied ? <GenerateSectionDraftsButton documentId={doc.id} onGenerate={generateSectionDraftsAction} /> : null}
        {doc.profile ? (
          <Link href={`/studio/sources/${doc.id}/structure` as Route} className={buttonVariants({ variant: "outline", size: "sm" })}>
            {ne.sources.structureOpen}
            <ArrowRight aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </Card>
  );
}

function SearchCard({ doc, pageHref }: { doc: SourceDocumentDetail; pageHref: (n: number) => Route }) {
  return (
    <Card aria-labelledby={`search-title-${doc.id}`}>
      <CardHeader>
        <CardTitle id={`search-title-${doc.id}`} className="flex items-center gap-2">
          <Search aria-hidden="true" className="size-5 text-accent" />
          {ne.sources.searchLabel}
        </CardTitle>
      </CardHeader>
      {/* A plain GET form: works before hydration and keeps the query in the URL. */}
      <form method="get" role="search" className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor={`source-search-${doc.id}`} className="text-sm font-medium">
            {ne.sources.searchTermLabel}
          </label>
          <input
            id={`source-search-${doc.id}`}
            name="q"
            type="search"
            defaultValue={doc.search?.query ?? ""}
            placeholder={ne.sources.searchPlaceholder}
            maxLength={100}
            autoComplete="off"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-ink placeholder:text-ink-subtle"
          />
        </div>
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }))}>
          {ne.sources.searchAction}
        </button>
      </form>
      {doc.search ? (
        <div className="mt-4 flex flex-col gap-2" aria-live="polite">
          {doc.search.pages.length ? (
            <>
              <p className="text-sm text-ink-muted">{fill(ne.sources.searchResults, { n: doc.search.pages.length })}</p>
              <ul className="flex flex-wrap gap-2" data-testid="search-results">
                {doc.search.pages.map((n) => (
                  <li key={n}>
                    <Link href={pageHref(n)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                      {fill(ne.studio.pageRef, { n })}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-ink-muted">{ne.sources.searchNone}</p>
          )}
        </div>
      ) : null}
    </Card>
  );
}
