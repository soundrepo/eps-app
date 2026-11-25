import { standardizePronunciation } from "es-hangul";
import { describe, expect, it } from "vitest";
import { buildFillBlank, buildMatching, buildMeaningQuiz, buildOrdering, BLANK, compareKorean, seedForDay, type GameWord } from "@/domain/games/rounds";
import { BASIC_CONSONANTS, BASIC_VOWELS, COMPOUND_VOWELS, DOUBLE_CONSONANTS, FINALS, INITIALS, MEDIALS, composeSyllable } from "@/domain/hangul/chart";
import { PRONUNCIATION_RULES, buildPronunciationQuiz } from "@/domain/hangul/pronunciation";

/** Generic dictionary words written for the tests (not textbook text). */
const words: GameWord[] = [
  { id: "w1", hangul: "사과", meaningNe: "स्याउ", partOfSpeech: "noun", exampleKo: "사과를 먹어요.", exampleNe: "स्याउ खान्छु।" },
  { id: "w2", hangul: "우유", meaningNe: "दूध", partOfSpeech: "noun", exampleKo: "우유를 마셔요.", exampleNe: "दूध पिउँछु।" },
  { id: "w3", hangul: "학교", meaningNe: "विद्यालय", partOfSpeech: "noun", exampleKo: "학교에 가요.", exampleNe: "विद्यालय जान्छु।" },
  { id: "w4", hangul: "의자", meaningNe: "कुर्सी", partOfSpeech: "noun", exampleKo: null, exampleNe: null },
  { id: "w5", hangul: "책상", meaningNe: "टेबल", partOfSpeech: "noun", exampleKo: "책상 위에 있어요.", exampleNe: "टेबलमाथि छ।" },
  { id: "w6", hangul: "가다", meaningNe: "जानु", partOfSpeech: "verb", exampleKo: "집에 가요.", exampleNe: "घर जान्छु।" },
  { id: "w7", hangul: "시계", meaningNe: "घडी", partOfSpeech: "noun", exampleKo: null, exampleNe: null },
];

describe("game rounds", () => {
  it("matching pairs every word with its own meaning, shuffled, deterministic per seed", () => {
    const a = buildMatching(words, 42, 5)!;
    expect(a.pairs).toHaveLength(5);
    expect(new Set(a.meanings.map((m) => m.wordId))).toEqual(new Set(a.pairs.map((p) => p.wordId)));
    expect(a.meanings.map((m) => m.wordId)).not.toEqual(a.pairs.map((p) => p.wordId));
    expect(buildMatching(words, 42, 5)).toEqual(a);
    expect(buildMatching(words.slice(0, 2), 1)).toBeNull();
  });

  it("fill-in-the-blank only blanks an exact headword and offers three other words", () => {
    const items = buildFillBlank(words, 7, 10);
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) {
      const w = words.find((x) => x.id === it.wordId)!;
      expect(w.exampleKo!.includes(w.hangul)).toBe(true);
      expect(it.promptKo).toContain(BLANK);
      expect(it.promptKo).not.toContain(w.hangul);
      expect(it.options).toHaveLength(4);
      expect(new Set(it.options).size).toBe(4);
      expect(it.options).toContain(it.answer);
    }
    // "가다" never appears as-is in its example ("가요"), so it is not used.
    expect(items.some((i) => i.wordId === "w6")).toBe(false);
  });

  it("meaning quiz offers four distinct Nepali meanings", () => {
    for (const it of buildMeaningQuiz(words, 3, 5)) {
      expect(new Set(it.options).size).toBe(4);
      expect(it.options).toContain(it.answer);
    }
  });

  it("sentence ordering never starts in the correct order and skips unsuitable sentences", () => {
    const items = buildOrdering(
      [
        { id: "s1", korean: "저는 매일 아침 커피를 마셔요.", nepali: "म हरेक बिहान कफी पिउँछु।" },
        { id: "s2", korean: "안녕하세요", nepali: "नमस्ते" }, // too short
        { id: "s3", korean: "가 나 가 다", nepali: "x" }, // repeated token (ambiguous)
      ],
      9,
    );
    expect(items.map((i) => i.sentenceId)).toEqual(["s1"]);
    expect(items[0].shuffledTokens.join(" ")).not.toBe(items[0].tokens.join(" "));
    expect([...items[0].shuffledTokens].sort()).toEqual([...items[0].tokens].sort());
  });

  it("gives the same daily seed all day and a different one the next day", () => {
    expect(seedForDay("2026-11-26")).toBe(seedForDay("2026-11-26"));
    expect(seedForDay("2026-11-26")).not.toBe(seedForDay("2026-11-27"));
  });
});

describe("IME-safe Korean answers", () => {
  it("accepts composed or decomposed input, ignoring spaces and punctuation", () => {
    expect(compareKorean("학교", "학교").correct).toBe(true);
    expect(compareKorean("학교".normalize("NFD"), "학교").correct).toBe(true);
    expect(compareKorean(" 책상 위에 ", "책상 위에.").correct).toBe(true);
  });

  it("measures how close a wrong answer is, including a half-composed last syllable", () => {
    expect(compareKorean("학ㄱ", "학교")).toEqual({ correct: false, jamoDistance: 1 });
    expect(compareKorean("학고", "학교")).toEqual({ correct: false, jamoDistance: 1 });
    expect(compareKorean("", "학교").jamoDistance).toBe(5); // ㅎ ㅏ ㄱ ㄱ ㅛ
  });
});

describe("pronunciation drills", () => {
  it("every curated example matches es-hangul's standard pronunciation", () => {
    for (const rule of PRONUNCIATION_RULES) for (const e of rule.examples) expect(standardizePronunciation(e.word), `${rule.key}: ${e.word}`).toBe(e.said);
  });

  it("quiz items have the right answer, the spelled form as a trap, and no duplicates", () => {
    const items = buildPronunciationQuiz(5, 10);
    expect(items).toHaveLength(10);
    for (const it of items) {
      expect(it.options).toContain(it.answer);
      expect(it.options).toContain(it.word);
      expect(new Set(it.options).size).toBe(it.options.length);
      expect(it.options.length).toBeGreaterThanOrEqual(2);
    }
    expect(buildPronunciationQuiz(5, 3, "tensing").every((i) => i.rule === "tensing")).toBe(true);
  });
});

describe("Hangul chart and builder", () => {
  it("lists the full alphabet", () => {
    expect(BASIC_CONSONANTS).toHaveLength(14);
    expect(DOUBLE_CONSONANTS).toHaveLength(5);
    expect(BASIC_VOWELS).toHaveLength(10);
    expect(COMPOUND_VOWELS).toHaveLength(11);
    expect([INITIALS.length, MEDIALS.length, FINALS.length]).toEqual([19, 21, 28]);
  });

  it("composes syllables exactly", () => {
    expect(composeSyllable("ㄱ", "ㅏ")).toBe("가");
    expect(composeSyllable("ㅎ", "ㅏ", "ㄴ")).toBe("한");
    expect(composeSyllable("ㅇ", "ㅢ")).toBe("의");
    expect(composeSyllable("ㄷ", "ㅏ", "ㄺ")).toBe("닭");
    expect(() => composeSyllable("ㅏ", "ㄱ")).toThrow();
  });
});
