import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BookProfile } from "@/config/book-profiles";
import { fixedClock } from "@/server/clock";
import { contentSourceRefs, lessons, sourcePages } from "@/server/db/schema";
import { runExtractionJob } from "@/server/jobs/runner";
import * as sources from "@/server/repositories/sources";
import { ImportError, queueExtraction, registerStagedPdf, stagePdf, readStagedPdf } from "@/server/services/source-import";
import { applyStructure, buildProposal, findProfileFor } from "@/server/services/structure";
import { getSourceDocument, getSourcePage, getStructure } from "@/server/views/sources";
import { makePdf, standardFixture } from "../helpers/make-pdf";
import { makeTestDb } from "../helpers/test-db";

const clock = fixedClock(Date.UTC(2026, 10, 23, 6));
let t: ReturnType<typeof makeTestDb>;

beforeEach(() => {
  t = makeTestDb();
});
afterEach(() => t.close());

async function* chunked(buf: Buffer, size = 97) {
  for (let i = 0; i < buf.length; i += size) yield new Uint8Array(buf.subarray(i, i + size));
}

const meta = { title: "परीक्षण PDF", edition: null, volumeLabel: null, publisher: null, permissionStatus: "permitted" as const, licenceNote: "test", attribution: null, originalFilename: "fixture.pdf" };

async function importPdf(buf: Buffer) {
  const staged = await stagePdf(chunked(buf), t.dir);
  const result = registerStagedPdf(t, t.dir, staged.token, meta, clock);
  if (result.status !== "imported") throw new Error("expected a new import");
  return result;
}

async function importAndExtract(buf = standardFixture()) {
  const { documentId, jobId } = await importPdf(buf);
  const job = await runExtractionJob(jobId, { handle: t, dataDir: t.dir, clock });
  return { documentId, job };
}

describe("PDF staging and registration", () => {
  it("streams a PDF to staging, hashing server-side, then stores it by id", async () => {
    const buf = standardFixture();
    const staged = await stagePdf(chunked(buf), t.dir);
    expect(staged.byteSize).toBe(buf.length);
    expect(readStagedPdf(t.dir, staged.token)).toEqual(staged);
    expect(readStagedPdf(t.dir, "../../etc/passwd")).toBeNull();

    const result = registerStagedPdf(t, t.dir, staged.token, meta, clock);
    expect(result.status).toBe("imported");
    const doc = sources.getDocument(t.db, result.documentId)!;
    expect(doc.storageKey).toBe(`sources/${doc.id}.pdf`);
    expect(fs.readFileSync(path.join(t.dir, doc.storageKey)).equals(buf)).toBe(true);
    expect(doc).toMatchObject({ title: meta.title, permissionStatus: "permitted", licenceNote: "test", extractionStatus: "pending" });
    // Staging files are gone; the token can't be reused.
    expect(readStagedPdf(t.dir, staged.token)).toBeNull();
    expect(() => registerStagedPdf(t, t.dir, staged.token, meta, clock)).toThrow(ImportError);
  });

  it("detects duplicates by content hash and discards the second upload", async () => {
    const first = await importPdf(standardFixture());
    const again = await stagePdf(chunked(standardFixture()), t.dir);
    expect(registerStagedPdf(t, t.dir, again.token, { ...meta, title: "अर्को नाम" }, clock)).toEqual({
      status: "duplicate",
      documentId: first.documentId,
    });
    expect(sources.listDocuments(t.db)).toHaveLength(1);
    expect(fs.readdirSync(path.join(t.dir, "tmp"))).toEqual([]);
  });

  it("rejects non-PDF, empty and oversized uploads without leaving files behind", async () => {
    await expect(stagePdf(chunked(Buffer.from("hello, not a pdf")), t.dir)).rejects.toMatchObject({ code: "not_pdf" });
    await expect(stagePdf(chunked(Buffer.alloc(0)), t.dir)).rejects.toMatchObject({ code: "empty" });
    await expect(stagePdf(chunked(standardFixture()), t.dir, 100)).rejects.toMatchObject({ code: "too_large" });
    expect(fs.readdirSync(path.join(t.dir, "tmp"))).toEqual([]);
  });
});

describe("page extraction", () => {
  it("extracts Korean text per page via CMaps and flags each failure mode", { timeout: 60_000 }, async () => {
    const { documentId, job } = await importAndExtract();
    expect(job).toMatchObject({ status: "completed", processed: 6, total: 6, lastPage: 6 });
    const doc = sources.getDocument(t.db, documentId)!;
    expect(doc.pageCount).toBe(6);
    expect(doc.extractionStatus).toBe("completed");

    const page = (n: number) => sources.getPage(t.db, documentId, n)!;
    // Page 1: composed Hangul, in reading order, with its track marker and exact page reference.
    expect(page(1).normalizedText).toContain("저는 학생입니다");
    expect(page(1).normalizedText!.normalize("NFC")).toBe(page(1).normalizedText);
    expect(page(1).normalizedText!.indexOf("안녕하세요")).toBeLessThan(page(1).normalizedText!.indexOf("공장에서"));
    expect(page(1).audioTracks).toEqual([28]);
    expect(page(1).quality).toBe("low_text");
    expect(page(2)).toMatchObject({ quality: "no_text", qualityReasons: ["image_only"], normalizedText: "" });
    expect(page(3).quality).toBe("garbled");
    expect(page(3).qualityReasons).toContain("mojibake");
    expect(page(4)).toMatchObject({ quality: "blank", qualityReasons: ["empty"] });
    expect(page(5)).toMatchObject({ quality: "blank", qualityReasons: ["filler_memo"] });
    expect(page(6).quality).toBe("ok");
    expect(sources.qualityCounts(t.db, documentId)).toEqual({ low_text: 1, no_text: 1, garbled: 1, blank: 2, ok: 1 });
  });

  it("marks a broken PDF as failed with an error, never inventing pages", { timeout: 60_000 }, async () => {
    const broken = Buffer.from("%PDF-1.7\nthis is not really a PDF body\n%%EOF\n", "latin1");
    const { documentId, jobId } = await importPdf(broken);
    const job = await runExtractionJob(jobId, { handle: t, dataDir: t.dir, clock });
    expect(job.status).toBe("failed");
    expect(job.error).toBeTruthy();
    expect(sources.getDocument(t.db, documentId)!.extractionStatus).toBe("failed");
    expect(t.db.select().from(sourcePages).where(eq(sourcePages.documentId, documentId)).all()).toHaveLength(0);
  });

  it("resumes an interrupted job after the last saved page", { timeout: 60_000 }, async () => {
    const { documentId } = await importAndExtract();
    // Pretend a previous run saved pages 1–3, then the app stopped.
    t.db.update(sourcePages).set({ normalizedText: "SENTINEL" }).where(eq(sourcePages.documentId, documentId)).run();
    const jobId = queueExtraction(t, documentId, clock);
    sources.updateJob(t.db, jobId, { status: "interrupted", lastPage: 3, processed: 3, total: 6 });

    const job = await runExtractionJob(jobId, { handle: t, dataDir: t.dir, clock });
    expect(job).toMatchObject({ status: "completed", lastPage: 6 });
    expect(sources.getPage(t.db, documentId, 3)!.normalizedText).toBe("SENTINEL"); // not re-read
    expect(sources.getPage(t.db, documentId, 6)!.normalizedText).not.toBe("SENTINEL"); // re-read
  });

  it("keeps human review decisions when a document is extracted again", { timeout: 60_000 }, async () => {
    const { documentId } = await importAndExtract();
    sources.setPageReview(t.db, documentId, 2, { status: "manual_text", manualText: "हातैले लेखिएको" }, clock.now());
    sources.setPageReview(t.db, documentId, 3, { status: "needs_ocr", manualText: null }, clock.now());
    const jobId = queueExtraction(t, documentId, clock);
    await runExtractionJob(jobId, { handle: t, dataDir: t.dir, clock });
    expect(sources.getPage(t.db, documentId, 2)).toMatchObject({ reviewStatus: "manual_text", manualText: "हातैले लेखिएको", quality: "no_text" });
    expect(sources.getPage(t.db, documentId, 3)!.reviewStatus).toBe("needs_ocr");
  });
});

describe("search and views", () => {
  it("finds pages by Korean (FTS for ≥3 characters, LIKE fallback below) and English", { timeout: 60_000 }, async () => {
    const { documentId } = await importAndExtract();
    expect(sources.searchPages(t.db, documentId, "한국어를")).toEqual([{ pageNumber: 1 }]);
    expect(sources.searchPages(t.db, documentId, "학생")).toEqual([{ pageNumber: 1 }]);
    expect(sources.searchPages(t.db, documentId, "practice")).toEqual([{ pageNumber: 6 }]);
    expect(sources.searchPages(t.db, documentId, "없는단어")).toEqual([]);
  });

  it("builds the document, page and structure view models", { timeout: 60_000 }, async () => {
    const { documentId } = await importAndExtract();
    const doc = getSourceDocument(documentId, "공장", t)!;
    expect(doc.extractionStatus).toBe("completed");
    expect(doc.job).toMatchObject({ status: "completed", processed: 6, total: 6 });
    expect(doc.flagged.map((f) => f.pageNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(doc.search).toEqual({ query: "공장", pages: [1] });
    expect(doc.profile).toBeNull();

    const page = getSourcePage(documentId, 1, t)!;
    expect(page).toMatchObject({ pageNumber: 1, pageCount: 6, quality: "low_text", audioTracks: [28], reviewStatus: "unreviewed" });
    expect(page.byteSize).toBeGreaterThan(0);
    expect(getSourcePage(documentId, 7, t)).toBeNull();
    expect(getSourcePage("missing", 1, t)).toBeNull();

    expect(getStructure(documentId, t)).toMatchObject({ ready: true, profile: null, units: [] });
  });
});

describe("structure application", () => {
  const fixtureProfile: BookProfile = {
    key: "fixture-6",
    labelNe: "परीक्षण",
    match: { pageCount: 6, identifier: "안녕하세요", identifierPages: [1, 1] },
    preliminary: { range: [1, 2], unitStarts: [1] },
    chapters: { count: 1, firstPage: 3, pagesPerChapter: 4, template: ["chapter_opener", "vocabulary", "grammar", "conversation"] },
    fixedRanges: [],
    headingLabels: {},
    trackPageKinds: ["hangul"],
  };

  it("creates draft lessons with source references and page kinds, idempotently", { timeout: 60_000 }, async () => {
    const { documentId } = await importAndExtract();
    expect(findProfileFor(t, documentId)).toBeNull(); // the fixture is not a known book
    const proposal = buildProposal(t, documentId, fixtureProfile);
    expect(proposal.tracks).toEqual([{ pageNumber: 1, tracks: [28] }]);
    expect(proposal.units[0].titleKo).toBe("안녕하세요");

    for (let i = 0; i < 2; i++) expect(applyStructure(t, documentId, proposal, clock)).toEqual({ lessons: 2, pageKinds: 6 });

    const rows = t.db.select().from(lessons).all().filter((l) => l.id.startsWith(`src-${documentId}`));
    expect(rows).toHaveLength(2);
    for (const l of rows) expect(l).toMatchObject({ status: "draft", origin: "source_extracted", titleNe: "" });
    const refs = t.db.select().from(contentSourceRefs).where(eq(contentSourceRefs.documentId, documentId)).all();
    expect(refs.map((r) => [r.pageFrom, r.pageTo]).sort()).toEqual([
      [1, 2],
      [3, 6],
    ]);
    expect(sources.getPage(t.db, documentId, 1)!.pageKind).toBe("hangul");
    expect(sources.getPage(t.db, documentId, 4)!.pageKind).toBe("blank"); // detected blank wins
    expect(sources.getDocument(t.db, documentId)!.bookProfileKey).toBe("fixture-6");
  });
});

describe("a fixture with many pages", () => {
  it("reports progress for every page", { timeout: 60_000 }, async () => {
    const pages = Array.from({ length: 12 }, (_, i) => ({ kind: "latin" as const, lines: [`Original practice page number ${i + 1} with plenty of ordinary words.`] }));
    const { jobId } = await importPdf(makePdf(pages));
    const seen: number[] = [];
    await runExtractionJob(jobId, { handle: t, dataDir: t.dir, clock, onProgress: (n) => seen.push(n) });
    expect(seen).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
  });
});
