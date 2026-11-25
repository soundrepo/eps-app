import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { chapters, contentSourceRefs, grammarExamples, grammarPatterns, importBatches, lessons, sourceDocuments, sourcePages, vocabularyEntries } from "@/server/db/schema";
import { PackageError, buildAuthoringPackage, importContentPackage, readStagedPackage, stagePackage } from "@/server/services/content-package";
import { makeTestDb } from "../helpers/test-db";

/** Original test content only. */
const clock = fixedClock(Date.UTC(2026, 10, 23, 6));
let t: ReturnType<typeof makeTestDb>;
const DOC = "doc-pkg";
const LESSON = "lesson-pkg";

beforeEach(() => {
  t = makeTestDb();
  const now = clock.now();
  t.db.insert(sourceDocuments).values({ id: DOC, title: "परीक्षण", edition: "१", originalFilename: "t.pdf", storageKey: "sources/t.pdf", sha256: "x", byteSize: 1, pageCount: 20, extractionStatus: "completed", permissionStatus: "permitted", importedAt: now }).run();
  t.db.insert(chapters).values({ id: "ch-pkg", documentId: DOC, part: "daily", titleKo: "본편", titleNe: "", pageFrom: 10, pageTo: 12, sortOrder: 1, origin: "source_extracted", createdAt: now, updatedAt: now }).run();
  t.db.insert(lessons).values({ id: LESSON, chapterId: "ch-pkg", number: 1, titleKo: "첫 단원", titleNe: "", pageFrom: 10, pageTo: 12, sortOrder: 1, status: "draft", origin: "source_extracted", createdAt: now, updatedAt: now }).run();
  for (const n of [10, 11, 12]) {
    t.db.insert(sourcePages).values({ id: `p${n}`, documentId: DOC, pageNumber: n, normalizedText: `시험용 페이지 ${n}`, quality: "ok", qualityReasons: [], extractorVersion: "1" }).run();
  }
  t.db.insert(vocabularyEntries).values({ id: "v1", lessonId: LESSON, hangul: "사과", hangulSearch: "사과", glossEn: "apple", status: "draft", origin: "source_extracted", externalKey: "k-apple", createdAt: now, updatedAt: now }).run();
  t.db.insert(contentSourceRefs).values({ id: "r1", entityType: "vocabulary", entityId: "v1", documentId: DOC, pageFrom: 10, pageTo: 10, lessonId: LESSON, note: "taught" }).run();
});
afterEach(() => t.close());

const pkg = (items: unknown[]) => JSON.stringify({ format: "eps-content-package", schemaVersion: 1, generator: "test", items });

const vocabItem = { type: "vocabulary", id: "v1", externalKey: "k-apple", lessonId: LESSON, sourceRefs: [{ documentId: DOC, pageFrom: 10 }], hangul: "사과", meaningNe: "स्याउ", partOfSpeech: "noun" };
const grammarItem = {
  type: "grammar",
  externalKey: "g-new-1",
  lessonId: LESSON,
  sourceRefs: [{ documentId: DOC, pageFrom: 11 }],
  pattern: "-고 싶다",
  titleNe: "इच्छा जनाउने",
  meaningNe: "केही गर्न मन लाग्नु",
  explanationNe: "क्रियाको मूलसँग जोडेर इच्छा बताइन्छ।",
  level: 1,
  examples: [{ korean: "물을 마시고 싶어요.", nepali: "पानी पिउन मन छ।" }],
  status: "published", // ignored: imports are always drafts
};

describe("content package import", () => {
  it("a dry run reports everything and changes nothing", () => {
    const report = importContentPackage(t, pkg([vocabItem, grammarItem]), { dryRun: true, clock });
    expect(report).toMatchObject({ items: 2, created: 1, updated: 1, conflicts: [], invalid: [], batchId: null });
    expect(t.db.select().from(vocabularyEntries).where(eq(vocabularyEntries.id, "v1")).get()!.meaningNe).toBe("");
    expect(t.db.select().from(grammarPatterns).all()).toHaveLength(0);
    expect(t.db.select().from(importBatches).all()).toHaveLength(0);
  });

  it("imports as drafts with refs and examples, recorded in an import batch", () => {
    const report = importContentPackage(t, pkg([vocabItem, grammarItem]), { dryRun: false, clock });
    expect(report).toMatchObject({ created: 1, updated: 1 });
    expect(report.batchId).toBeTruthy();
    expect(t.db.select().from(vocabularyEntries).where(eq(vocabularyEntries.id, "v1")).get()).toMatchObject({ meaningNe: "स्याउ", status: "draft", version: 2, importBatchId: report.batchId });
    const g = t.db.select().from(grammarPatterns).get()!;
    expect(g).toMatchObject({ pattern: "-고 싶다", status: "draft", origin: "source_authored", externalKey: "g-new-1" });
    expect(t.db.select().from(grammarExamples).where(eq(grammarExamples.patternId, g.id)).all()).toHaveLength(1);
    expect(t.db.select().from(contentSourceRefs).where(eq(contentSourceRefs.entityId, g.id)).get()).toMatchObject({ pageFrom: 11, note: "authored" });
    expect(t.db.select().from(importBatches).get()!.summary).toEqual({ created: 1, updated: 1, conflicts: 0, invalid: 0 });

    // Re-import by externalKey updates the same draft instead of duplicating it.
    const again = importContentPackage(t, pkg([{ ...grammarItem, titleNe: "इच्छा" }]), { dryRun: false, clock });
    expect(again).toMatchObject({ created: 0, updated: 1 });
    expect(t.db.select().from(grammarPatterns).all()).toHaveLength(1);
  });

  it("never overwrites reviewed items and reports invalid ones", () => {
    t.db.update(vocabularyEntries).set({ status: "published" }).run();
    const report = importContentPackage(
      t,
      pkg([
        vocabItem,
        { ...grammarItem, externalKey: "bad key!" },
        { ...grammarItem, externalKey: "g-2", sourceRefs: [{ documentId: DOC, pageFrom: 99 }] },
        { ...grammarItem, externalKey: "g-3", lessonId: "nope" },
        { type: "question", externalKey: "q1" },
        { ...vocabItem, type: "grammar", id: "v1", externalKey: "x", pattern: "-요", titleNe: "", meaningNe: "", explanationNe: "" },
      ]),
      { dryRun: false, clock },
    );
    expect(report.conflicts).toEqual([
      { index: 0, externalKey: "k-apple", reason: "reviewed" },
      { index: 5, externalKey: "x", reason: "type_mismatch" },
    ]);
    expect(report.invalid.map((i) => i.index)).toEqual([1, 2, 3, 4]);
    expect(report.created).toBe(0);
  });

  it("rejects files that are not content packages", () => {
    expect(() => importContentPackage(t, "{not json", { dryRun: true, clock })).toThrow(PackageError);
    expect(() => importContentPackage(t, JSON.stringify({ format: "eps-topik-nepali-backup" }), { dryRun: true, clock })).toThrow(expect.objectContaining({ code: "invalid_package" }));
  });

  it("stages a package for check → apply with an expiring token", () => {
    const token = stagePackage(t.dir, pkg([vocabItem]));
    expect(readStagedPackage(t.dir, token, Date.now())).toContain("eps-content-package");
    expect(() => readStagedPackage(t.dir, "../x", Date.now())).toThrow(PackageError);
    expect(() => readStagedPackage(t.dir, token, Date.now() + 2 * 60 * 60 * 1000)).toThrow(PackageError);
  });
});

describe("authoring package export", () => {
  it("contains the lesson's pages, its drafts in package shape and the rules", () => {
    const p = buildAuthoringPackage(t, LESSON)!;
    expect(p).toMatchObject({ format: "eps-authoring-package", schemaVersion: 1, lesson: { id: LESSON, pageFrom: 10, pageTo: 12 }, document: { id: DOC } });
    expect(p.pages.map((x) => x.pageNumber)).toEqual([10, 11, 12]);
    expect(p.rules.length).toBeGreaterThan(5);
    expect(p.items).toEqual([expect.objectContaining({ type: "vocabulary", id: "v1", externalKey: "k-apple", sourceRefs: [{ documentId: DOC, pageFrom: 10, pageTo: 10 }] })]);
    expect(buildAuthoringPackage(t, "missing")).toBeNull();

    // The exported items can be filled in and imported straight back.
    const filled = p.items.map((i) => ({ ...i, meaningNe: "स्याउ" }));
    expect(importContentPackage(t, pkg(filled), { dryRun: true, clock })).toMatchObject({ updated: 1, invalid: [], conflicts: [] });
  });
});
