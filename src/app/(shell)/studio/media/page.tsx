import { ArrowLeft, Terminal } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { AudioMappingActions } from "@/components/studio/audio-mapping-actions";
import { AudioPlayer } from "@/components/studio/audio-player";
import { AudioUpload } from "@/components/studio/audio-upload";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/states";
import { formatDuration } from "@/domain/media/audio";
import { fill, ne } from "@/i18n";
import { langOf } from "@/lib/lang";
import { formatNumberNe, toDevanagariDigits } from "@/lib/numbers";
import { getMediaView, type MediaView } from "@/server/views/media";
import { confirmAudioAction, proposeAudioAction } from "../actions";

export const metadata: Metadata = { title: ne.media.title };
type Props = PageProps<"/studio/media">;

const backLinkClass = "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";
const statusTone = { none: "neutral", proposed: "warning", confirmed: "success" } as const;

export default function MediaPage({ searchParams }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/studio" className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.sources.backToStudio}
      </Link>
      <PageHeader title={ne.media.title} description={ne.media.description} className="mb-0" />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Media searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Media({ searchParams }: Pick<Props, "searchParams">) {
  const sp = await searchParams;
  await connection();
  const doc = typeof sp.document === "string" ? sp.document.slice(0, 64) : null;
  return <MediaBody view={getMediaView(doc)} />;
}

function MediaBody({ view }: { view: MediaView }) {
  const doc = view.document;
  const hasProblems = view.missingTracks.length > 0 || view.unmatchedFiles > 0 || view.unnumberedFiles > 0 || view.duplicateTracks.length > 0;
  return (
    <div className="flex flex-col gap-6">
      {view.documents.length > 1 ? (
        <form method="get" className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="media-doc" className="text-sm font-medium">
              {ne.media.documentLabel}
            </label>
            <select id="media-doc" name="document" defaultValue={doc?.id} className="min-h-11 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3">
              {view.documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className={buttonVariants({ variant: "outline" })}>
            {ne.media.documentAction}
          </button>
        </form>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card aria-labelledby="media-upload-title">
          <CardHeader>
            <CardTitle id="media-upload-title">{ne.media.uploadTitle}</CardTitle>
            <CardDescription>{doc ? <span lang={langOf(doc.title)}>{doc.title}</span> : ne.media.noDocument}</CardDescription>
          </CardHeader>
          <AudioUpload documentId={doc?.id ?? null} defaultPermission={doc?.permission ?? "unknown"} />
        </Card>
        <Card aria-labelledby="media-cli-title" className="self-start">
          <CardHeader>
            <CardTitle id="media-cli-title" className="flex items-center gap-2 text-lg">
              <Terminal aria-hidden="true" className="size-5 text-accent" />
              {ne.media.cliTitle}
            </CardTitle>
            <CardDescription>{ne.media.cliBody}</CardDescription>
          </CardHeader>
          <pre className="whitespace-pre-wrap break-all rounded-[var(--radius-control)] bg-surface-sunken p-3 text-sm">
            <code>{`npm run import:audio -- "D:\\path\\mp3-folder" --document ${doc?.id ?? "<id>"} --permission permitted`}</code>
          </pre>
        </Card>
      </div>

      <Card aria-labelledby="media-list-title">
        <CardHeader>
          <CardTitle id="media-list-title">{ne.media.listTitle}</CardTitle>
          <CardDescription data-testid="media-summary">
            {fill(ne.media.summary, { confirmed: view.counts.confirmed, proposed: view.counts.proposed, none: view.counts.none })}
          </CardDescription>
        </CardHeader>
        {doc && view.assets.length ? (
          <div className="mb-4 flex flex-col gap-3">
            <AudioMappingActions documentId={doc.id} proposed={view.counts.proposed} onPropose={proposeAudioAction} onConfirm={confirmAudioAction} />
            {hasProblems ? (
              <Notice tone="warning">
                <span className="flex flex-col gap-1">
                  {view.missingTracks.length ? (
                    <span>{fill(ne.media.missingTracks, { tracks: view.missingTracks.map((t) => toDevanagariDigits(t)).join(", ") })}</span>
                  ) : null}
                  {view.unmatchedFiles ? <span>{fill(ne.media.unmatched, { n: view.unmatchedFiles })}</span> : null}
                  {view.unnumberedFiles ? <span>{fill(ne.media.unnumbered, { n: view.unnumberedFiles })}</span> : null}
                  {view.duplicateTracks.length ? (
                    <span>{fill(ne.media.duplicates, { tracks: view.duplicateTracks.map((t) => toDevanagariDigits(t)).join(", ") })}</span>
                  ) : null}
                </span>
              </Notice>
            ) : null}
          </div>
        ) : null}
        {view.assets.length === 0 ? (
          <p className="text-ink-muted">{ne.media.empty}</p>
        ) : (
          <div tabIndex={0} role="region" aria-labelledby="media-list-title" className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm" data-testid="media-table">
              <caption className="sr-only">{ne.media.listTitle}</caption>
              <thead className="border-b border-line text-ink-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">{ne.media.colTrack}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{ne.media.colFile}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{ne.media.colDuration}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{ne.media.colPages}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{ne.media.colStatus}</th>
                  <th scope="col" className="py-2 font-medium">{ne.media.colPlay}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {view.assets.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-3 tabular-nums">
                      {a.track !== null ? formatNumberNe(a.track) : <span className="text-ink-muted">{ne.media.noTrack}</span>}
                    </td>
                    <td className="max-w-48 truncate py-2.5 pr-3" title={a.fileName}>
                      {a.fileName}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{a.durationMs !== null ? toDevanagariDigits(formatDuration(a.durationMs)) : "—"}</td>
                    <td className="py-2.5 pr-3">
                      {doc && a.mappedPages.length
                        ? a.mappedPages.map((p, i) => (
                            <span key={p}>
                              {i ? ", " : ""}
                              <Link href={`/studio/sources/${doc.id}/pages/${p}` as Route} className="text-accent underline underline-offset-4">
                                {formatNumberNe(p)}
                              </Link>
                            </span>
                          ))
                        : "—"}
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={statusTone[a.mappingStatus]}>{ne.media.status[a.mappingStatus]}</Badge>
                    </td>
                    <td className="py-2.5">
                      <AudioPlayer src={`/api/media/${a.id}`} label={`${ne.media.colPlay}: ${a.fileName}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
