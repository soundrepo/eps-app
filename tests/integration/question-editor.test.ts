import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fixedClock } from "@/server/clock";
import { mediaAssets, questionOptions, questions } from "@/server/db/schema";
import { countPublishedQuestions } from "@/server/repositories/exam-config";
import { createQuestionDraft, loadItem, saveItem, transitionItem } from "@/server/services/content-editor";
import { importContentPackage } from "@/server/services/content-package";
import { ensureBaseData, removeDemoContent } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

/** Original test questions only. */
const clock = fixedClock(Date.UTC(2026, 10, 25, 6));
let t: ReturnType<typeof makeTestDb>;
beforeEach(() => {
  t = makeTestDb();
  ensureBaseData(t.db, clock);
  removeDemoContent(t.db, clock);
});
afterEach(() => t.close());

const reading = {
  section: "reading" as const,
  family: "vocab_grammar" as const,
  stemKo: "다음 빈칸에 들어갈 가장 알맞은 것을 고르십시오.",
  passageKo: "저는 매일 아침 커피를 (      ).",
  transcriptKo: null,
  stemNe: "खाली ठाउँमा मिल्ने उत्तर छान्नुहोस्।",
  options: [
    { textKo: "마셔요", textNe: "पिउँछु" },
    { textKo: "먹어요", textNe: "खान्छु" },
    { textKo: "읽어요", textNe: "पढ्छु" },
    { textKo: "들어요", textNe: "सुन्छु" },
  ],
  correctOption: 1,
  explanationNe: "कफीसँग ‘마시다’ (पिउनु) प्रयोग हुन्छ।",
  skillNoteNe: "क्रिया छनोट",
  difficulty: 1,
  audioAssetId: null,
  lessonId: null,
};

describe("question editor", () => {
  it("creates an empty original draft that cannot be submitted until complete", () => {
    const id = createQuestionDraft(t, "reading", clock, "लेखक");
    const draft = loadItem(t, "question", id)!;
    expect(draft.common).toMatchObject({ status: "draft", origin: "manual_original", version: 1 });
    expect(draft.issues.map((i) => i.code)).toEqual(expect.arrayContaining(["korean_missing", "nepali_missing", "option_empty", "options_duplicate"]));
    expect(() => transitionItem(t, "question", id, "submit", {}, clock)).toThrow(expect.objectContaining({ reason: "validation_errors" }));
  });

  it("saves options in place, and approving needs the 'one unambiguous answer' check", () => {
    const id = createQuestionDraft(t, "reading", clock, null);
    const saved = saveItem(t, "question", id, reading, clock, null);
    expect(saved.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(t.db.select().from(questionOptions).where(eq(questionOptions.questionId, id)).all().map((o) => [o.position, o.textKo])).toEqual([
      [1, "마셔요"],
      [2, "먹어요"],
      [3, "읽어요"],
      [4, "들어요"],
    ]);
    transitionItem(t, "question", id, "submit", {}, clock);
    expect(() => transitionItem(t, "question", id, "approve", { checklist: { naturalNepali: true, noUnsupportedFacts: true, answerUnambiguous: false } }, clock)).toThrow(
      expect.objectContaining({ reason: "checklist_incomplete" }),
    );
    transitionItem(t, "question", id, "approve", { checklist: { naturalNepali: true, noUnsupportedFacts: true, answerUnambiguous: true } }, clock);
    expect(countPublishedQuestions(t.db)).toEqual({ reading: 1, listening: 0 });
  });

  it("a listening question needs an audio file of the right kind", () => {
    const id = createQuestionDraft(t, "listening", clock, null);
    const listening = { ...reading, section: "listening" as const, family: "conversation" as const, passageKo: null, transcriptKo: "가: 커피 마실래요?\n나: 네, 좋아요." };
    expect(saveItem(t, "question", id, listening, clock, null).issues.map((i) => i.code)).toContain("listening_audio_missing");
    t.db.insert(mediaAssets).values({ id: "00000000-0000-7000-8000-00000000aaaa", kind: "image", storageKey: "media/x.png", mime: "image/png", byteSize: 1, sha256: "img", origin: "user_recorded", createdAt: clock.now() }).run();
    expect(saveItem(t, "question", id, { ...listening, audioAssetId: "00000000-0000-7000-8000-00000000aaaa" }, clock, null).issues.map((i) => i.code)).toContain("media_wrong_kind");
  });
});

describe("questions in content packages", () => {
  const pkg = (items: unknown[]) => JSON.stringify({ format: "eps-content-package", schemaVersion: 1, items });

  it("imports original questions as drafts and refuses unknown audio", () => {
    const report = importContentPackage(
      t,
      pkg([
        { type: "question", externalKey: "pkg-q-1", ...reading, lessonId: undefined },
        { type: "question", externalKey: "pkg-q-2", ...reading, section: "listening", family: "conversation", audioAssetId: "missing-audio" },
        { type: "question", externalKey: "pkg-q-3", ...reading, options: reading.options.slice(0, 3) },
      ]),
      { dryRun: false, clock },
    );
    expect(report).toMatchObject({ created: 1, updated: 0 });
    expect(report.invalid.map((i) => i.index)).toEqual([1, 2]);
    const q = t.db.select().from(questions).where(eq(questions.externalKey, "pkg-q-1")).get()!;
    expect(q).toMatchObject({ status: "draft", origin: "manual_original", correctOption: 1 });
    expect(t.db.select().from(questionOptions).where(eq(questionOptions.questionId, q.id)).all()).toHaveLength(4);
    expect(loadItem(t, "question", q.id)!.issues.filter((i) => i.severity === "error")).toEqual([]);
  });
});
