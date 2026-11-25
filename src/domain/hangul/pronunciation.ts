import { seededRandom, shuffled } from "@/domain/random";

/**
 * Pronunciation drills: six standard Korean sound-change rules, each with common example words
 * and their standard pronunciation. The examples are a fixed, checked set (a unit test confirms
 * every one against es-hangul's standardizePronunciation) — pronunciations are never generated
 * on the fly for arbitrary words, because automatic rules can be wrong for some words.
 * Explanations are original Nepali text written for this app.
 */

export type RuleKey = "liaison" | "nasalization" | "tensing" | "aspiration" | "palatalization" | "liquidization";

export interface PronunciationRule {
  key: RuleKey;
  examples: readonly { word: string; said: string }[];
}

export const PRONUNCIATION_RULES: readonly PronunciationRule[] = [
  { key: "liaison", examples: [{ word: "발음", said: "바름" }, { word: "직업", said: "지겁" }, { word: "음악", said: "으막" }, { word: "옷이", said: "오시" }] },
  { key: "nasalization", examples: [{ word: "국물", said: "궁물" }, { word: "입니다", said: "임니다" }, { word: "작년", said: "장년" }, { word: "앞문", said: "암문" }, { word: "거짓말", said: "거진말" }] },
  { key: "tensing", examples: [{ word: "학교", said: "학꾜" }, { word: "식당", said: "식땅" }, { word: "잡지", said: "잡찌" }, { word: "숙제", said: "숙쩨" }, { word: "책상", said: "책쌍" }] },
  { key: "aspiration", examples: [{ word: "좋다", said: "조타" }, { word: "축하", said: "추카" }, { word: "입학", said: "이팍" }, { word: "많다", said: "만타" }, { word: "놓고", said: "노코" }] },
  { key: "palatalization", examples: [{ word: "같이", said: "가치" }, { word: "굳이", said: "구지" }, { word: "해돋이", said: "해도지" }, { word: "밭이", said: "바치" }] },
  { key: "liquidization", examples: [{ word: "신라", said: "실라" }, { word: "설날", said: "설랄" }, { word: "연락", said: "열락" }, { word: "진리", said: "질리" }, { word: "난로", said: "날로" }] },
];

export interface PronunciationItem {
  rule: RuleKey;
  word: string;
  options: string[];
  answer: string;
}

/**
 * Quiz: "how is this word said?" Options are the standard pronunciation, the word as spelled
 * (the common mistake), and pronunciations of other examples of similar length — never invented.
 */
export function buildPronunciationQuiz(seed: number, count = 8, rule?: RuleKey): PronunciationItem[] {
  const random = seededRandom(seed);
  const all = PRONUNCIATION_RULES.flatMap((r) => r.examples.map((e) => ({ rule: r.key, ...e })));
  const pool = rule ? all.filter((e) => e.rule === rule) : all;
  return shuffled(pool, random)
    .slice(0, count)
    .map((e) => {
      const others = shuffled(
        all.filter((o) => o.said !== e.said && o.said !== e.word && o.said.length === e.said.length),
        random,
      ).map((o) => o.said);
      const options = [e.said, e.word, ...others].filter((v, i, list) => list.indexOf(v) === i).slice(0, 4);
      return { rule: e.rule, word: e.word, options: shuffled(options, random), answer: e.said };
    });
}
