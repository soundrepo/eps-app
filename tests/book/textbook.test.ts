import fs from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { runExtractionJob } from "@/server/jobs/runner";
import * as sources from "@/server/repositories/sources";
import { registerStagedPdf, stagePdfFromPath } from "@/server/services/source-import";
import { generateSectionDrafts, generateVocabularyDrafts } from "@/server/services/drafts";
import { applyStructure, buildProposal, findProfileFor } from "@/server/services/structure";
import { makeTestDb } from "../helpers/test-db";

/**
 * Opt-in check against the user's own textbook PDF (never committed):
 *   $env:BOOK_PDF = "D:\path\book.pdf"; npm run test:book
 * It asserts measured structure only — page counts, quality counts, unit and track counts — and
 * never prints or compares the book's text.
 */
const BOOK = process.env.BOOK_PDF;

describe.skipIf(!BOOK || !fs.existsSync(BOOK))("supplied textbook (BOOK_PDF)", () => {
  const clock = fixedClock(Date.UTC(2026, 10, 23, 6));
  let t: ReturnType<typeof makeTestDb>;
  let documentId = "";

  beforeAll(async () => {
    t = makeTestDb();
    const staged = await stagePdfFromPath(BOOK!, t.dir);
    const result = registerStagedPdf(
      t,
      t.dir,
      staged.token,
      { title: "book", edition: null, volumeLabel: null, publisher: null, permissionStatus: "permitted", licenceNote: null, attribution: null, originalFilename: "book.pdf" },
      clock,
    );
    if (result.status !== "imported") throw new Error("unexpected duplicate");
    documentId = result.documentId;
    await runExtractionJob(result.jobId, { handle: t, dataDir: t.dir, clock });
  }, 300_000);
  afterAll(() => t?.close());

  it("extracts every page with no garbled or failed pages", () => {
    const doc = sources.getDocument(t.db, documentId)!;
    expect(doc.pageCount).toBe(388);
    expect(doc.extractionStatus).toBe("completed");
    const q = sources.qualityCounts(t.db, documentId);
    expect(q.garbled ?? 0).toBe(0);
    expect(q.error ?? 0).toBe(0);
    expect(q.no_text ?? 0).toBe(0);
    expect(q.blank).toBe(3);
    expect(Object.values(q).reduce((a, b) => a + (b ?? 0), 0)).toBe(388);
  });

  it("matches the book profile and proposes 4 preliminary units + 30 chapters with titles and tracks", () => {
    const profile = findProfileFor(t, documentId);
    expect(profile?.key).toBe("eps-topik-new-1-2024");
    const proposal = buildProposal(t, documentId, profile!);
    expect(proposal.units.filter((u) => u.kind === "preliminary")).toHaveLength(4);
    expect(proposal.units.filter((u) => u.kind === "chapter")).toHaveLength(30);
    for (const u of proposal.units) {
      expect(u.titleKo, `unit ${u.kind} ${u.number} Korean title`).toBeTruthy();
    }
    for (const u of proposal.units.filter((x) => x.kind === "chapter")) {
      const trackPages = proposal.tracks.filter((tr) => tr.pageNumber >= u.pageFrom && tr.pageNumber <= u.pageTo);
      expect(trackPages.length, `chapter ${u.number} track pages`).toBe(3);
    }
    expect(proposal.headingMismatches).toEqual([]);
  });

  it("drafts the vocabulary index and the grammar/dialogue/culture sections after applying the structure", () => {
    const profile = findProfileFor(t, documentId)!;
    applyStructure(t, documentId, buildProposal(t, documentId, profile), clock);
    const vocab = generateVocabularyDrafts(t, documentId, clock);
    expect(vocab.indexPages).toHaveLength(14);
    expect(vocab.entries).toBeGreaterThan(1100);
    expect(vocab.unparsedRows).toBeLessThanOrEqual(5);
    expect(vocab.invalidPages).toBe(0);
    expect(vocab.withoutLesson).toBe(0);
    const sections = generateSectionDrafts(t, documentId, clock);
    expect(sections.grammar.created).toBeGreaterThanOrEqual(60);
    expect(sections.dialogues.created).toBe(60);
    expect(sections.culture.created).toBe(30);
    expect(sections.pagesWithoutHeading).toEqual([]);
  });
});
