import { describe, expect, it } from "vitest";
import { latinLetterRatio, longestSharedRun, normalizeOption } from "@/domain/content/text-checks";
import {
  validateDialogue,
  validateGrammar,
  validateQuestion,
  validateVocabulary,
  type QuestionInput,
} from "@/domain/content/validation";
import { allowedActions, applyTransition, isLearnerVisible } from "@/domain/content/workflow";
import { SECRET_QUESTION_FIELDS, toPublicQuestion, type QuestionSnapshot } from "@/domain/schemas/question";

const codes = (issues: { code: string }[]) => issues.map((i) => i.code);

const goodQuestion = (): QuestionInput => ({
  section: "reading",
  family: "vocab_grammar",
  stemKo: "다음 빈칸에 알맞은 것을 고르십시오. 저는 공장에서 ( ).",
  options: [
    { position: 1, textKo: "일해요" },
    { position: 2, textKo: "먹어요" },
    { position: 3, textKo: "자요" },
    { position: 4, textKo: "가요" },
  ],
  correctOption: 1,
  explanationNe: "‘공장에서’ ले काम गर्ने ठाउँ देखाउँछ, त्यसैले ‘일해요’ (काम गर्छु) मिल्छ।",
  origin: "manual_original",
  sourceRefs: [],
});

describe("question validation", () => {
  it("accepts a well-formed original question", () => {
    expect(validateQuestion(goodQuestion())).toEqual([]);
  });

  it("requires exactly four options at positions 1–4", () => {
    const q = goodQuestion();
    expect(codes(validateQuestion({ ...q, options: q.options.slice(0, 3) }))).toContain("options_not_four");
    const dup = { ...q, options: q.options.map((o) => (o.position === 4 ? { ...o, position: 3 } : o)) };
    expect(codes(validateQuestion(dup))).toContain("options_not_four");
  });

  it("rejects duplicate options after normalisation", () => {
    const q = goodQuestion();
    const options = q.options.map((o) => (o.position === 2 ? { ...o, textKo: " 일해요. " } : o));
    expect(codes(validateQuestion({ ...q, options }))).toContain("options_duplicate");
  });

  it("requires a valid single correct answer", () => {
    expect(codes(validateQuestion({ ...goodQuestion(), correctOption: 5 }))).toContain("correct_option_invalid");
    expect(codes(validateQuestion({ ...goodQuestion(), correctOption: 0 }))).toContain("correct_option_invalid");
  });

  it("requires Korean in Korean fields and a Nepali (Devanagari) explanation", () => {
    expect(codes(validateQuestion({ ...goodQuestion(), stemKo: "Choose the answer" }))).toContain("korean_not_hangul");
    expect(codes(validateQuestion({ ...goodQuestion(), explanationNe: "" }))).toContain("nepali_missing");
    expect(codes(validateQuestion({ ...goodQuestion(), explanationNe: "Because it is a place." }))).toContain("nepali_not_devanagari");
    expect(codes(validateQuestion({ ...goodQuestion(), explanationNe: "यो TODO हो" }))).toContain("placeholder_left");
  });

  it("listening questions need audio; a missing transcript is a warning", () => {
    const issues = validateQuestion({ ...goodQuestion(), section: "listening", family: "conversation" });
    expect(issues).toContainEqual({ code: "listening_audio_missing", severity: "error", field: "audioAssetId" });
    expect(issues).toContainEqual({ code: "listening_transcript_missing", severity: "warning", field: "transcriptKo" });
  });

  it("checks media references exist and have the right kind", () => {
    const ctx = { mediaKinds: new Map<string, "audio" | "image">([["img1", "image"], ["aud1", "audio"]]) };
    const q = { ...goodQuestion(), section: "listening" as const, family: "conversation" as const, audioAssetId: "img1", transcriptKo: "가: 안녕하세요" };
    expect(codes(validateQuestion(q, ctx))).toContain("media_wrong_kind");
    expect(codes(validateQuestion({ ...q, audioAssetId: "missing" }, ctx))).toContain("media_missing");
    expect(validateQuestion({ ...q, audioAssetId: "aud1" }, ctx)).toEqual([]);
  });

  it("source-based content must cite pages that exist", () => {
    const ctx = { documentPageCounts: new Map<string, number | null>([["doc", 388]]) };
    const q = { ...goodQuestion(), origin: "source_authored" as const };
    expect(codes(validateQuestion(q, ctx))).toContain("source_ref_missing");
    expect(codes(validateQuestion({ ...q, sourceRefs: [{ documentId: "doc", pageFrom: 400 }] }, ctx))).toContain("source_page_out_of_range");
    expect(codes(validateQuestion({ ...q, sourceRefs: [{ documentId: "nope", pageFrom: 5 }] }, ctx))).toContain("source_document_unknown");
    expect(validateQuestion({ ...q, sourceRefs: [{ documentId: "doc", pageFrom: 51, pageTo: 52 }] }, ctx)).toEqual([]);
  });

  it("warns when a question copies a long run of source text verbatim", () => {
    const source = "가 나 다 라 마 바 사 아 자 차 카 타 파 하 끝";
    const q = { ...goodQuestion(), passageKo: "가 나 다 라 마 바 사 아 자 차 카 타 파" };
    expect(validateQuestion(q, { sourceTexts: [source] })).toContainEqual({ code: "verbatim_copy", severity: "warning", field: "stemKo" });
  });
});

describe("other content validation", () => {
  it("vocabulary needs Hangul and a Nepali meaning", () => {
    const base = { hangul: "안전모", meaningNe: "सुरक्षा हेलमेट", origin: "manual_original" as const, sourceRefs: [] };
    expect(validateVocabulary(base)).toEqual([]);
    expect(codes(validateVocabulary({ ...base, meaningNe: "" }))).toContain("nepali_missing");
    expect(codes(validateVocabulary({ ...base, meaningNe: "safety helmet" }))).toContain("nepali_not_devanagari");
    expect(codes(validateVocabulary({ ...base, exampleKo: "안전모를 쓰세요." }))).toContain("example_translation_missing");
  });

  it("grammar needs examples with Korean and Nepali", () => {
    const base = {
      pattern: "-(으)세요",
      titleNe: "विनम्र अनुरोध",
      meaningNe: "गर्नुहोस्",
      explanationNe: "विनम्र रूपमा केही गर्न भन्दा।",
      examples: [{ korean: "앉으세요.", nepali: "बस्नुहोस्।" }],
      origin: "manual_original" as const,
      sourceRefs: [],
    };
    expect(validateGrammar(base)).toEqual([]);
    expect(codes(validateGrammar({ ...base, examples: [] }))).toContain("examples_missing");
  });

  it("dialogues need at least two translated lines with speakers", () => {
    const base = {
      titleKo: "첫 출근",
      titleNe: "कामको पहिलो दिन",
      origin: "manual_original" as const,
      sourceRefs: [],
      lines: [
        { speakerLabel: "가", textKo: "안녕하세요.", textNe: "नमस्ते।" },
        { speakerLabel: "나", textKo: "반가워요.", textNe: "भेटेर खुसी लाग्यो।" },
      ],
    };
    expect(validateDialogue(base)).toEqual([]);
    expect(codes(validateDialogue({ ...base, lines: base.lines.slice(0, 1) }))).toContain("dialogue_too_short");
    expect(codes(validateDialogue({ ...base, lines: [base.lines[0], { ...base.lines[1], textNe: "" }] }))).toContain("nepali_missing");
  });
});

describe("text checks", () => {
  it("normalises options for duplicate detection", () => {
    expect(normalizeOption(" 일해요. ")).toBe(normalizeOption("일해요"));
    expect(normalizeOption("일해요".normalize("NFD"))).toBe("일해요");
  });

  it("measures Latin share of letters", () => {
    expect(latinLetterRatio("सुरक्षा हेलमेट")).toBe(0);
    expect(latinLetterRatio("helmet")).toBe(1);
  });

  it("finds the longest shared word run", () => {
    expect(longestSharedRun("a b c d", "x b c d y")).toBe(3);
    expect(longestSharedRun("", "a")).toBe(0);
  });
});

describe("review workflow", () => {
  const checklist = { naturalNepali: true, noUnsupportedFacts: true, answerUnambiguous: true };

  it("follows draft → in_review → published", () => {
    expect(applyTransition({ from: "draft", action: "submit" })).toEqual({ ok: true, to: "in_review" });
    expect(applyTransition({ from: "in_review", action: "approve", checklist, isQuestion: true })).toEqual({ ok: true, to: "published" });
  });

  it("never publishes straight from draft", () => {
    expect(applyTransition({ from: "draft", action: "approve", checklist })).toEqual({ ok: false, reason: "illegal_transition" });
  });

  it("blocks submit/approve while validation errors remain", () => {
    const issues = [{ code: "nepali_missing", severity: "error" as const, field: "x" }];
    expect(applyTransition({ from: "draft", action: "submit", issues })).toEqual({ ok: false, reason: "validation_errors" });
  });

  it("requires the human checklist and acknowledged warnings to approve", () => {
    expect(applyTransition({ from: "in_review", action: "approve" })).toEqual({ ok: false, reason: "checklist_incomplete" });
    expect(applyTransition({ from: "in_review", action: "approve", isQuestion: true, checklist: { ...checklist, answerUnambiguous: false } })).toEqual({
      ok: false,
      reason: "checklist_incomplete",
    });
    const issues = [{ code: "verbatim_copy", severity: "warning" as const, field: "x" }];
    expect(applyTransition({ from: "in_review", action: "approve", checklist, issues })).toEqual({ ok: false, reason: "warnings_unacknowledged" });
    expect(applyTransition({ from: "in_review", action: "approve", checklist, issues, warningsAcknowledged: true })).toEqual({ ok: true, to: "published" });
  });

  it("lists allowed actions and keeps non-published content from learners", () => {
    expect(allowedActions("in_review")).toEqual(["approve", "reject", "send_back"]);
    expect(isLearnerVisible("published")).toBe(true);
    expect(isLearnerVisible("in_review")).toBe(false);
  });
});

describe("public exam question shape", () => {
  const snapshot: QuestionSnapshot = {
    id: "q1",
    version: 1,
    section: "listening",
    family: "conversation",
    stemKo: "대화를 듣고 알맞은 것을 고르십시오.",
    passageKo: null,
    transcriptKo: "가: 안녕하세요?",
    stemNe: "संवाद सुनेर मिल्ने उत्तर छान्नुहोस्।",
    imageAssetId: null,
    audioAssetId: "a1",
    audioStartMs: null,
    audioEndMs: null,
    options: [1, 2, 3, 4].map((position) => ({ position, textKo: `선택 ${position}`, textNe: `विकल्प ${position}`, imageAssetId: null })),
    correctOption: 3,
    explanationNe: "किनभने…",
    skillNoteNe: "सुनाइ",
    sourceRefs: [{ documentTitle: "Book", pageFrom: 59, pageTo: null }],
  };

  it("contains no answer, explanation, transcript, translation or source while the exam runs", () => {
    const pub = toPublicQuestion(snapshot);
    const json = JSON.stringify(pub);
    for (const field of SECRET_QUESTION_FIELDS) expect(Object.keys(pub)).not.toContain(field);
    expect(json).not.toContain("textNe");
    expect(json).not.toContain("किनभने");
    expect(json).not.toContain("विकल्प");
    expect(pub.options).toHaveLength(4);
  });
});
