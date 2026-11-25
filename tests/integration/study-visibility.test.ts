import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { chapters, contentSourceRefs, dialogueLines, dialogues, lessons, mediaAssets, sourceDocuments, vocabularyEntries } from "@/server/db/schema";
import { saveItem, transitionItem } from "@/server/services/content-editor";
import { ensureBaseData, removeDemoContent } from "@/server/services/seed";
import { getDialogues, getLearningPath, getLesson, getVocabulary } from "@/server/views";
import { makeTestDb } from "../helpers/test-db";

/**
 * Phase 6 acceptance: learner screens show published content only; source-based items link to
 * their exact page; audio is exposed only when attached. All content is original test text.
 */
const clock = fixedClock(Date.UTC(2026, 10, 25, 6));
const ok = { naturalNepali: true, noUnsupportedFacts: true, answerUnambiguous: true };
let t: ReturnType<typeof makeTestDb>;
const DOC = "doc-study";
const LESSON = "src-doc-study-c1";

beforeEach(() => {
  t = makeTestDb();
  ensureBaseData(t.db, clock);
  removeDemoContent(t.db, clock); // learner views must reflect only what is created here
  const now = clock.now();
  t.db.insert(sourceDocuments).values({ id: DOC, title: "परीक्षण पुस्तक", originalFilename: "t.pdf", storageKey: "sources/t.pdf", sha256: "s", byteSize: 1, pageCount: 40, extractionStatus: "completed", permissionStatus: "permitted", importedAt: now }).run();
  t.db.insert(chapters).values({ id: "ch-study", documentId: DOC, part: "daily", titleKo: "본편", titleNe: "", pageFrom: 10, pageTo: 19, sortOrder: 1, origin: "source_extracted", createdAt: now, updatedAt: now }).run();
  t.db.insert(lessons).values({ id: LESSON, chapterId: "ch-study", number: 1, titleKo: "첫 단원", titleNe: "", pageFrom: 10, pageTo: 19, sortOrder: 1, status: "draft", origin: "source_extracted", createdAt: now, updatedAt: now }).run();
  t.db.insert(contentSourceRefs).values({ id: "lr", entityType: "lesson", entityId: LESSON, documentId: DOC, pageFrom: 10, pageTo: 19, lessonId: LESSON }).run();
  for (const [id, hangul] of [["v-draft", "기차"], ["v-pub", "사과"]] as const) {
    t.db.insert(vocabularyEntries).values({ id, lessonId: LESSON, hangul, hangulSearch: hangul, glossEn: "x", status: "draft", origin: "source_extracted", createdAt: now, updatedAt: now }).run();
    t.db.insert(contentSourceRefs).values({ id: `${id}-t`, entityType: "vocabulary", entityId: id, documentId: DOC, pageFrom: 12, pageTo: 12, lessonId: LESSON, note: "taught" }).run();
    t.db.insert(contentSourceRefs).values({ id: `${id}-i`, entityType: "vocabulary", entityId: id, documentId: DOC, pageFrom: 3, pageTo: 3, note: "vocab_index" }).run();
  }
});
afterEach(() => t.close());

const deps = () => ({ handle: t, clock });

function publish(type: "vocabulary" | "lesson" | "dialogue", id: string, fields: Record<string, unknown>) {
  saveItem(t, type, id, fields as never, clock, "परीक्षक");
  transitionItem(t, type, id, "submit", {}, clock);
  transitionItem(t, type, id, "approve", { checklist: ok }, clock);
}

describe("learner views show published content only", () => {
  it("hides draft lessons and draft words; a published lesson appears once it has published content", () => {
    expect(getLearningPath(deps()).items.flatMap((p) => p.lessons)).toEqual([]);
    expect(getVocabulary(deps()).items).toEqual([]);

    const lessonValidation = () => transitionItem(t, "lesson", LESSON, "submit", {}, clock);
    expect(lessonValidation).toThrow(expect.objectContaining({ reason: "validation_errors" })); // Nepali title missing
    publish("lesson", LESSON, { titleKo: "첫 단원", titleNe: "पहिलो पाठ", summaryNe: null, objectivesNe: ["अभिवादन गर्न सिक्ने"] });
    const listed = getLearningPath(deps()).items.flatMap((p) => p.lessons);
    expect(listed).toEqual([expect.objectContaining({ id: LESSON, titleNe: "पहिलो पाठ", available: false })]);
    expect(getLesson(LESSON, deps())).toBeNull(); // listed, but nothing published inside yet

    publish("vocabulary", "v-pub", { hangul: "사과", meaningNe: "स्याउ", glossEn: "x", partOfSpeech: "noun", exampleKo: null, exampleNe: null, notesNe: null });
    expect(getLearningPath(deps()).items.flatMap((p) => p.lessons)[0].available).toBe(true);
    const lesson = getLesson(LESSON, deps())!;
    expect(lesson.vocabulary.map((v) => v.hangul)).toEqual(["사과"]); // the draft "기차" stays hidden
    expect(lesson.objectivesNe).toEqual(["अभिवादन गर्न सिक्ने"]);
    expect(getVocabulary(deps()).items.map((v) => v.hangul)).toEqual(["사과"]);
  });

  it("links source-based items to the page that teaches them (not the index page)", () => {
    publish("vocabulary", "v-pub", { hangul: "사과", meaningNe: "स्याउ", glossEn: "x", partOfSpeech: "noun", exampleKo: null, exampleNe: null, notesNe: null });
    expect(getVocabulary(deps()).items[0].source).toEqual({ documentId: DOC, documentTitle: "परीक्षण पुस्तक", pageFrom: 12, pageTo: 12 });
  });

  it("a revision in progress never replaces the published version for learners", () => {
    publish("vocabulary", "v-pub", { hangul: "사과", meaningNe: "स्याउ", glossEn: "x", partOfSpeech: "noun", exampleKo: null, exampleNe: null, notesNe: null });
    t.db.insert(vocabularyEntries).values({ id: "v-rev", lessonId: LESSON, hangul: "사과", hangulSearch: "사과", meaningNe: "नयाँ अर्थ", status: "draft", origin: "source_extracted", revisionOfId: "v-pub", createdAt: clock.now(), updatedAt: clock.now() }).run();
    expect(getVocabulary(deps()).items.map((v) => v.meaningNe)).toEqual(["स्याउ"]);
  });

  it("exposes dialogue audio only when attached, for tap-to-play", () => {
    const now = clock.now();
    t.db.insert(mediaAssets).values({ id: "00000000-0000-7000-8000-000000000001", kind: "audio", storageKey: "media/audio/a.mp3", mime: "audio/mpeg", byteSize: 1, sha256: "a", origin: "official_textbook", createdAt: now }).run();
    for (const [id, audio] of [["d-audio", "00000000-0000-7000-8000-000000000001"], ["d-silent", null]] as const) {
      t.db.insert(dialogues).values({ id, lessonId: LESSON, titleKo: "시장에서", status: "draft", origin: "manual_original", audioAssetId: audio, createdAt: now, updatedAt: now }).run();
      t.db.insert(dialogueLines).values({ id: `${id}-l0`, dialogueId: id, position: 1, speakerLabel: "가", textKo: "x", textNe: "x" }).run();
      publish("dialogue", id, { titleKo: "시장에서", titleNe: "बजारमा", contextNe: null, lines: [{ speakerLabel: "가", textKo: "이거 얼마예요?", textNe: "यो कति हो?" }, { speakerLabel: "나", textKo: "천 원이에요.", textNe: "एक हजार वन।" }] });
    }
    const byId = new Map(getDialogues(deps()).items.map((d) => [d.id, d.audioId]));
    expect(byId.get("d-audio")).toBe("00000000-0000-7000-8000-000000000001");
    expect(byId.get("d-silent")).toBeNull();
  });
});
