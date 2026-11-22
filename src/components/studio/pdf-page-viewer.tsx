"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/states";
import { fill, ne } from "@/i18n";
import { formatNumberNe } from "@/lib/numbers";

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.4;

type PdfJs = typeof import("pdfjs-dist");
type PdfDoc = Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>;

/**
 * Documents stay open across page navigation (module cache). PDF.js gets the bytes through an
 * explicit range transport: it asks for the ranges a page needs and we fetch them with HTTP Range
 * requests, so a 300 MB textbook is never downloaded whole to show one page. (Plain `url` loading
 * would need a Content-Length header, which streamed Route Handler responses don't carry.)
 */
interface LoadedDoc {
  doc: Promise<PdfDoc>;
  /** Rejects if a byte range can't be fetched — PDF.js would otherwise wait forever. */
  failed: Promise<never>;
}

const docs = new Map<string, LoadedDoc>();

async function fetchRange(url: string, begin: number, end: number): Promise<Uint8Array> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Range: `bytes=${begin}-${end - 1}` } });
      if (res.status !== 206) throw new Error(`range request failed: ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    } catch (err) {
      if (attempt >= 1) throw err;
    }
  }
}

function loadDocument(documentId: string, byteSize: number): LoadedDoc {
  const url = `/api/sources/${documentId}/file`;
  let entry = docs.get(url);
  if (!entry) {
    let fail: (err: unknown) => void = () => {};
    const failed = new Promise<never>((_, reject) => (fail = reject));
    failed.catch(() => {}); // observed by whoever races it
    const doc = (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
      const transport = new pdfjs.PDFDataRangeTransport(byteSize, null);
      transport.requestDataRange = (begin: number, end: number) => {
        fetchRange(url, begin, end).then(
          (chunk) => transport.onDataRange(begin, chunk),
          (err) => {
            docs.delete(url);
            fail(err);
          },
        );
      };
      return pdfjs.getDocument({
        range: transport,
        cMapUrl: "/pdfjs/cmaps/",
        cMapPacked: true,
        standardFontDataUrl: "/pdfjs/standard_fonts/",
        disableAutoFetch: true,
        rangeChunkSize: 256 * 1024,
      }).promise;
    })();
    doc.catch(() => docs.delete(url));
    entry = { doc, failed };
    docs.set(url, entry);
  }
  return entry;
}

export function PdfPageViewer({ documentId, byteSize, pageNumber }: { documentId: string; byteSize: number; pageNumber: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  // The outcome is keyed by what was rendered, so a new page or zoom reads as "loading" without
  // resetting state inside the effect.
  const renderKey = `${documentId}:${pageNumber}:${zoom}`;
  const [outcome, setOutcome] = useState<{ key: string; state: "ready" | "error" } | null>(null);
  const state = outcome?.key === renderKey ? outcome.state : "loading";
  const zoomId = useId();

  useEffect(() => {
    let cancelled = false;
    let task: { cancel(): void; promise: Promise<unknown> } | null = null;
    const key = `${documentId}:${pageNumber}:${zoom}`;
    (async () => {
      const loaded = loadDocument(documentId, byteSize);
      try {
        const doc = await Promise.race([loaded.doc, loaded.failed]);
        const page = await Promise.race([doc.getPage(pageNumber), loaded.failed]);
        if (cancelled || !canvasRef.current || !boxRef.current) return;
        const base = page.getViewport({ scale: 1 });
        const fit = (boxRef.current.clientWidth || base.width) / base.width;
        const ratio = window.devicePixelRatio || 1;
        const viewport = page.getViewport({ scale: fit * zoom * ratio });
        const canvas = canvasRef.current;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / ratio)}px`;
        canvas.style.height = `${Math.floor(viewport.height / ratio)}px`;
        task = page.render({ canvas, viewport });
        await Promise.race([task.promise, loaded.failed]);
        if (!cancelled) setOutcome({ key, state: "ready" });
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== "RenderingCancelledException") setOutcome({ key, state: "error" });
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [documentId, byteSize, pageNumber, zoom]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end gap-2">
        <span id={zoomId} className="text-sm text-ink-muted" aria-live="polite">
          {fill(ne.sources.zoomLevel, { percent: `${formatNumberNe(Math.round(zoom * 100))}%` })}
          {zoom <= MIN_ZOOM ? ` ${ne.sources.zoomMin}` : zoom >= MAX_ZOOM ? ` ${ne.sources.zoomMax}` : ""}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label={ne.sources.zoomOut}
          title={ne.sources.zoomOut}
          aria-describedby={zoomId}
          disabled={zoom <= MIN_ZOOM}
          onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Math.round((z - 0.2) * 10) / 10))}
        >
          <Minus aria-hidden="true" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label={ne.sources.zoomIn}
          title={ne.sources.zoomIn}
          aria-describedby={zoomId}
          disabled={zoom >= MAX_ZOOM}
          onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Math.round((z + 0.2) * 10) / 10))}
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>
      <div ref={boxRef} tabIndex={0} role="region" aria-label={fill(ne.sources.viewerLabel, { n: pageNumber })} className="relative overflow-auto rounded-[var(--radius-control)] border border-line bg-white" data-testid="pdf-viewer" data-state={state}>
        {state === "loading" ? (
          <div className="absolute inset-0 flex flex-col gap-3 p-6" aria-busy="true">
            <p className="text-sm text-ink-muted">{ne.sources.viewerLoading}</p>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-6 w-1/2" />
          </div>
        ) : null}
        {state === "error" ? <p role="alert" className="p-6 text-danger">{ne.sources.viewerError}</p> : null}
        <canvas ref={canvasRef} role="img" aria-label={fill(ne.sources.viewerLabel, { n: pageNumber })} className="mx-auto block" />
      </div>
    </div>
  );
}
