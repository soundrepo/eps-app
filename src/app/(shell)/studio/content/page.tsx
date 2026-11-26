import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { CONTENT_STATUS_TONE } from "@/components/studio/content-status";
import { PackageImport } from "@/components/studio/package-import";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/states";
import { CONTENT_STATUSES, type ContentStatus } from "@/domain/model/enums";
import { CONTENT_EDIT_TYPES, type ContentEditType } from "@/domain/schemas/content";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatNumberNe } from "@/lib/numbers";
import { getContentList, type ContentListView } from "@/server/views/content-studio";
import { createQuestionAction } from "../actions";

export const metadata: Metadata = { title: ne.editor.listTitle };

type Props = PageProps<"/studio/content">;

const backLinkClass = "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";

export default function ContentListPage({ searchParams }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/studio" className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.sources.backToStudio}
      </Link>
      <PageHeader title={ne.editor.listTitle} description={ne.editor.listDescription} className="mb-0" />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ContentList searchParams={searchParams} />
      </Suspense>
      <Card aria-labelledby="package-import-title">
        <CardHeader>
          <CardTitle id="package-import-title">{ne.packages.importTitle}</CardTitle>
          <CardDescription>{ne.packages.importBody}</CardDescription>
        </CardHeader>
        <PackageImport />
      </Card>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function ContentList({ searchParams }: Pick<Props, "searchParams">) {
  const sp = await searchParams;
  await connection();
  const typeParam = one(sp.type);
  const statusParam = one(sp.status);
  const type: ContentEditType = (CONTENT_EDIT_TYPES as readonly string[]).includes(typeParam) ? (typeParam as ContentEditType) : "vocabulary";
  const status = (CONTENT_STATUSES as readonly string[]).includes(statusParam) ? (statusParam as ContentStatus) : null;
  const view = getContentList({ type, status, q: one(sp.q), page: Number(one(sp.page)) || 1 });
  return <ContentListBody view={view} />;
}

function hrefFor(view: ContentListView, patch: Partial<{ page: number }>) {
  const p = new URLSearchParams({ type: view.type });
  if (view.status) p.set("status", view.status);
  if (view.q) p.set("q", view.q);
  p.set("page", String(patch.page ?? view.page));
  return `/studio/content?${p.toString()}` as Route;
}

function ContentListBody({ view }: { view: ContentListView }) {
  const selectClass = "min-h-11 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-ink";
  return (
    <Card className="flex flex-col gap-5">
      {/* GET form: filters live in the URL, work before hydration, and survive reloads. */}
      <form method="get" role="search" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="content-type" className="text-sm font-medium">{ne.editor.typeLabel}</label>
          <select id="content-type" name="type" defaultValue={view.type} className={selectClass}>
            {CONTENT_EDIT_TYPES.map((t) => (
              <option key={t} value={t}>{ne.editor.types[t]}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="content-status" className="text-sm font-medium">{ne.editor.statusLabel}</label>
          <select id="content-status" name="status" defaultValue={view.status ?? ""} className={selectClass}>
            <option value="">{ne.editor.allStatuses}</option>
            {CONTENT_STATUSES.map((s) => (
              <option key={s} value={s}>{`${ne.studio.status[s]} (${formatNumberNe(view.counts[s])})`}</option>
            ))}
          </select>
        </div>
        {/* basis-48: wraps onto its own line on phones instead of shrinking to nothing. */}
        <div className="flex min-w-0 grow basis-48 flex-col gap-1.5">
          <label htmlFor="content-q" className="text-sm font-medium">{ne.editor.searchLabel}</label>
          <input id="content-q" name="q" type="search" defaultValue={view.q} placeholder={ne.editor.searchPlaceholder} maxLength={100} autoComplete="off" className={cn(selectClass, "w-full placeholder:text-ink-subtle")} />
        </div>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>{ne.editor.filterAction}</button>
      </form>

      {view.type === "question" ? (
        <div className="flex flex-col gap-2 rounded-[var(--radius-control)] bg-surface-sunken p-4">
          <p className="text-sm text-ink-muted">{ne.editor.question.newNote}</p>
          <div className="flex flex-wrap gap-2">
            <form action={createQuestionAction.bind(null, "reading")}>
              <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>{ne.editor.question.newReading}</button>
            </form>
            <form action={createQuestionAction.bind(null, "listening")}>
              <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>{ne.editor.question.newListening}</button>
            </form>
          </div>
        </div>
      ) : null}
      <p className="text-sm text-ink-muted" data-testid="content-count">{fill(ne.editor.count, { n: view.total })}</p>

      {view.rows.length === 0 ? (
        <p className="rounded-[var(--radius-control)] bg-surface-sunken p-4 text-ink-muted">{ne.editor.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-[var(--radius-control)] border border-line" data-testid="content-rows">
          {view.rows.map((r) => (
            <li key={r.id}>
              <Link href={`/studio/content/${view.type}/${r.id}` as Route} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-surface-sunken">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span lang="ko" className="font-semibold">{r.titleKo || "—"}</span>
                  <span className="text-sm text-ink-muted">
                    {r.nepaliPending ? <span className="text-warning">{ne.editor.nepaliPending}</span> : r.titleNe}
                    {r.glossEn ? <span lang="en"> · {r.glossEn}</span> : null}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {r.source ? <span className="text-xs text-ink-muted">{fill(ne.studio.pageRef, { n: r.source.page })}</span> : null}
                  <Badge tone={CONTENT_STATUS_TONE[r.status]}>{ne.studio.status[r.status]}</Badge>
                  <ArrowRight aria-hidden="true" className="size-4 text-ink-subtle" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {view.pageCount > 1 ? (
        <nav aria-label={fill(ne.editor.pageOf, { n: view.page, total: view.pageCount })} className="flex items-center justify-between gap-3">
          {view.page > 1 ? (
            <Link href={hrefFor(view, { page: view.page - 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <ChevronLeft aria-hidden="true" />
              {ne.editor.prevPage}
            </Link>
          ) : <span />}
          <span className="text-sm text-ink-muted">{fill(ne.editor.pageOf, { n: view.page, total: view.pageCount })}</span>
          {view.page < view.pageCount ? (
            <Link href={hrefFor(view, { page: view.page + 1 })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              {ne.editor.nextPage}
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : <span />}
        </nav>
      ) : null}
    </Card>
  );
}
