import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BookProfile } from "@/config/book-profiles";
import { fixedClock } from "@/server/clock";
import { contentRevisions, contentSourceRefs, dialogues, grammarPatterns, infoTopics, vocabularyEntries } from "@/server/db/schema";
import { runExtractionJob } from "@/server/jobs/runner";
import { registerStagedPdf, stagePdf } from "@/server/services/source-import";
import { DraftError, generateSectionDrafts, generateVocabularyDrafts } from "@/server/services/drafts";
import { applyStructure, buildProposal } from "@/server/services/structure";
import { makePdf } from "../helpers/make-pdf";
import { makeTestDb } from "../helpers/test-db";

/** Fixture words are generic dictionary vocabulary chosen for the test, not textbook text. */
const clock = fixedClock(Date.UTC(2026, 10, 23, 6));
let t: ReturnType<typeof makeTestDb>;
beforeEach(() => {
  t = makeTestDb();
});
afterEach(() => t.close());

const profile: BookProfile = {
  key: "fixture-index",
  labelNe: "परीक्षण",
  match: { pageCount: 4, identifier: "none", identifierPages: [1, 1] },
  preliminary: { range: [1, 2], unitStarts: [1, 2] },
  chapters: { count: 0, firstPage: 3, pagesPerChapter: 1, template: ["other"] },
  fixedRanges: [
    { from: 3, to: 3, kind: "vocab_index" },
    { from: 4, to: 4, kind: "front_matter" },
  ],
  headingLabels: {},
  trackPageKinds: [],
};

const words = [
  { ko: "사과", en: "apple", page: 1 },
  { ko: "기차", en: "train", page: 2 },
  { ko: "책상", en: "desk", page: 2 },
  { ko: "의자", en: "chair", page: 1 },
  { ko: "우산", en: "umbrella", page: 2 },
  { ko: "시계", en: "clock", page: 1 },
  { ko: "바다", en: "sea", page: 2 },
  { ko: "하늘", en: "sky", page: 4 }, // front matter: no lesson owns it
  { ko: "구름", en: "cloud", page: 9 }, // outside the document
  { ko: "나무", en: "tree", page: 1 },
];

async function importFixture(applyMapping = true) {
  async function* once(buf: Buffer) {
    yield new Uint8Array(buf);
  }
  const pdf = makePdf([
    { kind: "korean", title: "첫째 단원", lines: ["새로 쓴 시험용 문장입니다"] },
    { kind: "korean", title: "둘째 단원", lines: ["또 다른 시험용 문장입니다"] },
    { kind: "index", entries: words },
    { kind: "latin", lines: ["Front matter page written for the tests with enough ordinary words."] },
  ]);
  const staged = await stagePdf(once(pdf), t.dir);
  const reg = registerStagedPdf(t, t.dir, staged.token, { title: "fixture", edition: null, volumeLabel: null, publisher: null, permissionStatus: "permitted", licenceNote: null, attribution: null, originalFilename: "f.pdf" }, clock);
  if (reg.status !== "imported") throw new Error("dup");
  await runExtractionJob(reg.jobId, { handle: t, dataDir: t.dir, clock });
  if (applyMapping) applyStructure(t, reg.documentId, buildProposal(t, reg.documentId, profile), clock);
  return reg.documentId;
}

describe("vocabulary drafts from the index", () => {
  it("creates one draft per index entry with empty Nepali, page refs and lesson links", { timeout: 60_000 }, async () => {
    const docId = await importFixture();
    const report = generateVocabularyDrafts(t, docId, clock);
    expect(report).toMatchObject({ indexPages: [3], entries: 10, created: 10, updated: 0, kept: 0, withoutLesson: 2, invalidPages: 1, unparsedRows: 0 });

    const rows = t.db.select().from(vocabularyEntries).where(eq(vocabularyEntries.origin, "source_extracted")).all();
    expect(rows).toHaveLength(10);
    for (const r of rows) expect(r).toMatchObject({ status: "draft", meaningNe: "", version: 1 });
    const apple = rows.find((r) => r.hangul === "사과")!;
    expect(apple).toMatchObject({ glossEn: "apple", hangulSearch: "사과", lessonId: `src-${docId}-u1` });
    expect(rows.find((r) => r.hangul === "기차")!.lessonId).toBe(`src-${docId}-u2`);
    expect(rows.find((r) => r.hangul === "하늘")!.lessonId).toBeNull();

    const refs = t.db.select().from(contentSourceRefs).where(and(eq(contentSourceRefs.entityType, "vocabulary"), eq(contentSourceRefs.entityId, apple.id))).all();
    expect(refs.map((r) => [r.pageFrom, r.note]).sort()).toEqual([
      [1, "taught"],
      [3, "vocab_index"],
    ]);
    // The out-of-range page is not stored as a reference; the index page still is.
    const cloud = rows.find((r) => r.hangul === "구름")!;
    expect(t.db.select().from(contentSourceRefs).where(eq(contentSourceRefs.entityId, cloud.id)).all().map((r) => r.note)).toEqual(["vocab_index"]);
    expect(t.db.select().from(contentRevisions).where(eq(contentRevisions.entityId, apple.id)).all()).toHaveLength(1);
  });

  it("is idempotent and never overwrites items a reviewer has moved on", { timeout: 60_000 }, async () => {
    const docId = await importFixture();
    generateVocabularyDrafts(t, docId, clock);
    t.db.update(vocabularyEntries).set({ status: "in_review", meaningNe: "स्याउ" }).where(eq(vocabularyEntries.hangul, "사과")).run();
    const again = generateVocabularyDrafts(t, docId, clock);
    expect(again).toMatchObject({ created: 0, updated: 9, kept: 1 });
    expect(t.db.select().from(vocabularyEntries).where(eq(vocabularyEntries.origin, "source_extracted")).all()).toHaveLength(10);
    expect(t.db.select().from(vocabularyEntries).where(eq(vocabularyEntries.hangul, "사과")).get()).toMatchObject({ status: "in_review", meaningNe: "स्याउ" });
  });

  it("explains why drafts can't be made", { timeout: 60_000 }, async () => {
    expect(() => generateVocabularyDrafts(t, "missing", clock)).toThrow(DraftError);
    const docId = await importFixture(false); // no mapping and no known profile → no index pages
    expect(() => generateVocabularyDrafts(t, docId, clock)).toThrow(expect.objectContaining({ code: "no_index" }));
  });
});

describe("grammar, dialogue and culture drafts", () => {
  const sectionProfile: BookProfile = {
    key: "fixture-sections",
    labelNe: "परीक्षण",
    match: { pageCount: 3, identifier: "none", identifierPages: [1, 1] },
    preliminary: { range: [1, 0], unitStarts: [] },
    chapters: { count: 1, firstPage: 1, pagesPerChapter: 3, template: ["grammar", "conversation", "culture"] },
    fixedRanges: [],
    headingLabels: {},
    trackPageKinds: ["conversation"],
  };

  it("drafts one item per heading/page with page refs, tracks noted, and stays idempotent", { timeout: 60_000 }, async () => {
    async function* once(buf: Buffer) {
      yield new Uint8Array(buf);
    }
    const pdf = makePdf([
      { kind: "korean", title: "-아서/어서", lines: ["시험을 위해 새로 쓴 설명입니다"] },
      { kind: "korean", title: "시장에서", lines: ["가: 시험용 대화입니다", "나: 네, 알겠습니다"], track: 12 },
      { kind: "korean", title: "새해 인사", lines: ["시험을 위해 새로 쓴 문화 설명입니다"] },
    ]);
    const staged = await stagePdf(once(pdf), t.dir);
    const reg = registerStagedPdf(t, t.dir, staged.token, { title: "s", edition: null, volumeLabel: null, publisher: null, permissionStatus: "permitted", licenceNote: null, attribution: null, originalFilename: "s.pdf" }, clock);
    if (reg.status !== "imported") throw new Error("dup");
    await runExtractionJob(reg.jobId, { handle: t, dataDir: t.dir, clock });
    expect(() => generateSectionDrafts(t, reg.documentId, clock)).toThrow(expect.objectContaining({ code: "no_index" }));
    applyStructure(t, reg.documentId, buildProposal(t, reg.documentId, sectionProfile), clock);

    const report = generateSectionDrafts(t, reg.documentId, clock);
    expect(report).toEqual({ grammar: { created: 1, kept: 0 }, dialogues: { created: 1, kept: 0 }, culture: { created: 1, kept: 0 }, pagesWithoutHeading: [] });
    const lesson = `src-${reg.documentId}-c1`;
    expect(t.db.select().from(grammarPatterns).get()).toMatchObject({ pattern: "-아서/어서", status: "draft", lessonId: lesson, titleNe: "" });
    const dialogue = t.db.select().from(dialogues).get()!;
    expect(dialogue).toMatchObject({ titleKo: "시장에서", status: "draft", lessonId: lesson });
    expect(t.db.select().from(contentSourceRefs).where(eq(contentSourceRefs.entityId, dialogue.id)).get()).toMatchObject({ pageFrom: 2, note: "tracks:12" });
    expect(t.db.select().from(infoTopics).get()).toMatchObject({ titleKo: "새해 인사", category: "culture", status: "draft" });

    t.db.update(dialogues).set({ status: "published" }).run();
    expect(generateSectionDrafts(t, reg.documentId, clock)).toMatchObject({ grammar: { created: 0 }, dialogues: { created: 0, kept: 1 } });
    expect(t.db.select().from(grammarPatterns).all()).toHaveLength(1);
  });
});
