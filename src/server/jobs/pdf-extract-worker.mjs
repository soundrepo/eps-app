// PDF text-extraction worker (worker_threads). Plain JavaScript on purpose: it runs outside the
// Next.js bundle, is started by src/server/jobs/runner.ts, and only parses — classification and
// database writes happen on the main thread.
//
// workerData: { pdfPath, pdfjsRoot, startPage }
// messages:   { type: "info", pageCount, meta }
//             { type: "page", page, width, height, items, imageOps }   (one per page)
//             { type: "page_error", page, message }
//             { type: "done" } | { type: "fatal", message }
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parentPort, workerData } from "node:worker_threads";

const { pdfPath, pdfjsRoot, startPage = 1 } = workerData;

// PDF.js wants forward slashes AND a trailing slash for asset folders, even on Windows.
const assetUrl = (sub) => path.join(pdfjsRoot, sub).replaceAll("\\", "/") + "/";

async function main() {
  const pdfjs = await import(pathToFileURL(path.join(pdfjsRoot, "legacy", "build", "pdf.mjs")).href);
  const imageOps = new Set(
    [pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject, pdfjs.OPS.paintImageXObjectRepeat].filter(
      (x) => x !== undefined,
    ),
  );

  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const task = pdfjs.getDocument({
    data,
    cMapUrl: assetUrl("cmaps"),
    cMapPacked: true,
    standardFontDataUrl: assetUrl("standard_fonts"),
    useSystemFonts: false,
    isEvalSupported: false,
    verbosity: 0,
  });
  const doc = await task.promise;

  const meta = await doc.getMetadata().catch(() => null);
  parentPort.postMessage({ type: "info", pageCount: doc.numPages, meta: meta?.info ?? {} });

  for (let n = Math.max(1, startPage); n <= doc.numPages; n++) {
    try {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items = [];
      for (const it of content.items) {
        if (!("str" in it) || it.str === "") continue;
        const [a, b, , , e, f] = it.transform;
        items.push({
          s: it.str,
          x: Math.round(e * 10) / 10,
          y: Math.round(f * 10) / 10,
          w: Math.round((it.width ?? 0) * 10) / 10,
          h: Math.round((it.height ?? 0) * 10) / 10,
          size: Math.round(Math.hypot(a, b) * 10) / 10,
        });
      }
      let images = 0;
      try {
        const ops = await page.getOperatorList();
        for (const fn of ops.fnArray) if (imageOps.has(fn)) images++;
      } catch {
        images = 0;
      }
      parentPort.postMessage({ type: "page", page: n, width: viewport.width, height: viewport.height, items, imageOps: images });
      page.cleanup();
    } catch (err) {
      parentPort.postMessage({ type: "page_error", page: n, message: String(err?.message ?? err).slice(0, 500) });
    }
  }
  // In PDF.js 6 the loading task (not the document proxy) owns cleanup.
  await task.destroy();
  parentPort.postMessage({ type: "done" });
}

main().catch((err) => parentPort.postMessage({ type: "fatal", message: String(err?.message ?? err).slice(0, 500) }));
