import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { contentSourceRefs, dialogueLines, dialogues, grammarExamples, grammarPatterns, sourceDocuments, vocabularyEntries } from "@/server/db/schema";
import { ContentError, listRevisions, loadItem, reviseItem, saveItem, transitionItem } from "@/server/services/content-editor";
import { makeTestDb } from "../helpers/test-db";

/** All content here is original test text. */
const clock = fixedClock(Date.UTC(2026, 10, 23, 6));
let t: ReturnType<typeof makeTestDb>;
const DOC = "doc-test";
const ok = { naturalNepali: true, noUnsupportedFacts: true, answerUnambiguous: true };

beforeEach(() => {
  t = makeTestDb();
  t.db.insert(sourceDocuments).values({ id: DOC, title: "परीक्षण", originalFilename: "t.pdf", storageKey: "sources/t.pdf", sha256: "x", byteSize: 1, pageCount: 10, extractionStatus: "completed", permissionStatus: "permitted", importedAt: clock.now() }).run();
});
afterEach(() => t.close());

function draftVocab(id = "v1") {
  t.db.insert(vocabularyEntries).values({ id, hangul: "사과", hangulSearch: "사과", glossEn: "apple", status: "draft", origin: "source_extracted", createdAt: clock.now(), updatedAt: clock.now() }).run();
  t.db.insert(contentSourceRefs).values({ id: `${id}-r`, entityType: "vocabulary", entityId: id, documentId: DOC, pageFrom: 3, pageTo: 3, note: "taught" }).run();
}

const vocabFields = { hangul: "사과", meaningNe: "स्याउ", glossEn: "apple", partOfSpeech: "noun" as const, exampleKo: null, exampleNe: null, notesNe: null };

describe("content editor", () => {
  it("explains what is missing before a draft can be submitted", () => {
    draftVocab();
    const item = loadItem(t, "vocabulary", "v1")!;
    expect(item.issues.map((i) => i.code)).toContain("nepali_missing");
    expect(item.sourceRefs).toEqual([{ documentId: DOC, documentTitle: "परीक्षण", pageFrom: 3, pageTo: 3, note: "taught" }]);
    expect(() => transitionItem(t, "vocabulary", "v1", "submit", {}, clock)).toThrow(expect.objectContaining({ reason: "validation_errors" }));
  });

  it("saves edits with a new version and a revision, then goes draft → review → published", () => {
    draftVocab();
    const saved = saveItem(t, "vocabulary", "v1", vocabFields, clock, "समीक्षक");
    expect(saved.common.version).toBe(2);
    expect(saved.issues.filter((i) => i.severity === "error")).toEqual([]);

    transitionItem(t, "vocabulary", "v1", "submit", { actorName: "समीक्षक" }, clock);
    expect(() => saveItem(t, "vocabulary", "v1", vocabFields, clock, null)).toThrow(ContentError); // not editable in review
    expect(() => transitionItem(t, "vocabulary", "v1", "approve", {}, clock)).toThrow(expect.objectContaining({ reason: "checklist_incomplete" }));
    const published = transitionItem(t, "vocabulary", "v1", "approve", { checklist: ok }, clock);
    expect(published.common.status).toBe("published");
    expect(t.db.select().from(vocabularyEntries).where(eq(vocabularyEntries.id, "v1")).get()!.publishedAt).toBe(clock.now());
    expect(listRevisions(t, "vocabulary", "v1").map((r) => r.action)).toEqual(["edited", "submitted", "published"]);
  });

  it("requires a reason to reject, and rework returns the item to draft", () => {
    draftVocab();
    saveItem(t, "vocabulary", "v1", vocabFields, clock, null);
    transitionItem(t, "vocabulary", "v1", "submit", {}, clock);
    expect(() => transitionItem(t, "vocabulary", "v1", "reject", {}, clock)).toThrow(expect.objectContaining({ reason: "reason_required" }));
    transitionItem(t, "vocabulary", "v1", "reject", { note: "अर्थ मिलेन" }, clock);
    expect(transitionItem(t, "vocabulary", "v1", "rework", {}, clock).common.status).toBe("draft");
    expect(listRevisions(t, "vocabulary", "v1").find((r) => r.action === "rejected")!.note).toBe("अर्थ मिलेन");
  });

  it("revises a published item as a new draft that replaces it only when approved", () => {
    draftVocab();
    saveItem(t, "vocabulary", "v1", vocabFields, clock, null);
    transitionItem(t, "vocabulary", "v1", "submit", {}, clock);
    transitionItem(t, "vocabulary", "v1", "approve", { checklist: ok }, clock);

    const copyId = reviseItem(t, "vocabulary", "v1", clock, null);
    expect(reviseItem(t, "vocabulary", "v1", clock, null)).toBe(copyId); // one open revision at a time
    const copy = loadItem(t, "vocabulary", copyId)!;
    expect(copy.common).toMatchObject({ status: "draft", revisionOfId: "v1", version: 3 });
    expect(copy.sourceRefs).toHaveLength(1);
    expect(loadItem(t, "vocabulary", "v1")!.common.status).toBe("published"); // still live

    saveItem(t, "vocabulary", copyId, { ...vocabFields, meaningNe: "स्याउ (फल)" }, clock, null);
    transitionItem(t, "vocabulary", copyId, "submit", {}, clock);
    transitionItem(t, "vocabulary", copyId, "approve", { checklist: ok }, clock);
    expect(loadItem(t, "vocabulary", "v1")!.common.status).toBe("archived");
    expect(loadItem(t, "vocabulary", copyId)!.common.status).toBe("published");
  });

  it("stores grammar examples and dialogue lines in order", () => {
    t.db.insert(grammarPatterns).values({ id: "g1", pattern: "-아요/어요", status: "draft", origin: "manual_original", createdAt: clock.now(), updatedAt: clock.now() }).run();
    const g = saveItem(
      t,
      "grammar",
      "g1",
      { pattern: "-아요/어요", titleNe: "सामान्य विनम्र अन्त्य", meaningNe: "दैनिक विनम्र बोली", explanationNe: "क्रियाको अन्त्यमा जोडिन्छ।", level: 1, examples: [{ korean: "학교에 가요.", nepali: "विद्यालय जान्छु।" }, { korean: "밥을 먹어요.", nepali: "भात खान्छु।" }] },
      clock,
      null,
    );
    expect(g.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(t.db.select().from(grammarExamples).all().map((e) => e.position)).toEqual([1, 2]);

    t.db.insert(dialogues).values({ id: "d1", titleKo: "시장에서", status: "draft", origin: "manual_original", createdAt: clock.now(), updatedAt: clock.now() }).run();
    const d = saveItem(t, "dialogue", "d1", { titleKo: "시장에서", titleNe: "बजारमा", contextNe: null, lines: [{ speakerLabel: "가", textKo: "이거 얼마예요?", textNe: "यो कति हो?" }, { speakerLabel: "나", textKo: "삼천 원이에요.", textNe: "तीन हजार वन हो।" }] }, clock, null);
    expect(d.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(t.db.select().from(dialogueLines).where(eq(dialogueLines.dialogueId, "d1")).all().map((l) => [l.position, l.speakerLabel])).toEqual([[1, "가"], [2, "나"]]);
    const err = () => saveItem(t, "dialogue", "missing", { titleKo: "가", titleNe: "", contextNe: null, lines: [] }, clock, null);
    expect(err).toThrow(expect.objectContaining({ code: "not_found" }));
  });
});
