import { disassemble } from "es-hangul";
import { seededRandom, shuffled } from "@/domain/random";

/**
 * Game rounds built from PUBLISHED content only (the caller passes published rows). Pure and
 * deterministic for a seed, so a daily challenge is the same all day and tests are stable.
 */

export interface GameWord {
  id: string;
  hangul: string;
  meaningNe: string;
  partOfSpeech: string;
  exampleKo: string | null;
  exampleNe: string | null;
}

export interface GameSentence {
  /** Entity the sentence belongs to (grammar pattern or dialogue). */
  id: string;
  korean: string;
  nepali: string;
}

/** A stable seed for a Kathmandu calendar day ("YYYY-MM-DD"). */
export function seedForDay(localDate: string): number {
  let h = 2166136261;
  for (const ch of localDate) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/* ─────────────────────────────── matching ─────────────────────────────── */

export interface MatchingRound {
  pairs: { wordId: string; hangul: string; meaningNe: string }[];
  /** Nepali meanings in a different order from the Korean column. */
  meanings: { wordId: string; meaningNe: string }[];
}

export function buildMatching(words: readonly GameWord[], seed: number, size = 6): MatchingRound | null {
  // Distinct meanings only, so every pair has exactly one right answer.
  const seen = new Set<string>();
  const usable = words.filter((w) => w.meaningNe.trim() && !seen.has(w.meaningNe.trim()) && seen.add(w.meaningNe.trim()));
  if (usable.length < 3) return null;
  const random = seededRandom(seed);
  const picked = shuffled(usable, random).slice(0, size);
  const pairs = picked.map((w) => ({ wordId: w.id, hangul: w.hangul, meaningNe: w.meaningNe }));
  let meanings = shuffled(pairs, random).map((p) => ({ wordId: p.wordId, meaningNe: p.meaningNe }));
  if (meanings.every((m, i) => m.wordId === pairs[i].wordId)) meanings = [...meanings.slice(1), meanings[0]];
  return { pairs, meanings };
}

/* ─────────────────────────────── fill in the blank ─────────────────────────────── */

export interface ChoiceItem {
  wordId: string;
  /** Korean prompt (sentence with a blank, or a word). */
  promptKo: string;
  /** Nepali help shown after answering (translation). */
  helpNe: string | null;
  options: string[];
  answer: string;
}

export const BLANK = "(      )";

/** Sentences that contain the exact headword get it blanked; options are other headwords. */
export function buildFillBlank(words: readonly GameWord[], seed: number, count = 8): ChoiceItem[] {
  const random = seededRandom(seed);
  const candidates = words.filter((w) => w.exampleKo && w.hangul.length >= 1 && w.exampleKo.includes(w.hangul));
  const out: ChoiceItem[] = [];
  for (const w of shuffled(candidates, random)) {
    const pool = words.filter((o) => o.id !== w.id && o.hangul !== w.hangul && !w.exampleKo!.includes(o.hangul));
    const samePos = pool.filter((o) => o.partOfSpeech === w.partOfSpeech);
    const distractors = shuffled(samePos.length >= 3 ? samePos : pool, random).slice(0, 3).map((o) => o.hangul);
    if (distractors.length < 3) continue;
    out.push({
      wordId: w.id,
      promptKo: w.exampleKo!.replace(w.hangul, BLANK),
      helpNe: w.exampleNe,
      options: shuffled([w.hangul, ...distractors], random),
      answer: w.hangul,
    });
    if (out.length >= count) break;
  }
  return out;
}

/** Korean word → choose its Nepali meaning. */
export function buildMeaningQuiz(words: readonly GameWord[], seed: number, count = 8): ChoiceItem[] {
  const random = seededRandom(seed);
  const usable = words.filter((w) => w.meaningNe.trim());
  const out: ChoiceItem[] = [];
  for (const w of shuffled(usable, random)) {
    const distractors = shuffled(usable.filter((o) => o.meaningNe !== w.meaningNe), random)
      .map((o) => o.meaningNe)
      .filter((m, i, all) => all.indexOf(m) === i)
      .slice(0, 3);
    if (distractors.length < 3) continue;
    out.push({ wordId: w.id, promptKo: w.hangul, helpNe: null, options: shuffled([w.meaningNe, ...distractors], random), answer: w.meaningNe });
    if (out.length >= count) break;
  }
  return out;
}

/* ─────────────────────────────── sentence ordering ─────────────────────────────── */

export interface OrderingItem {
  sentenceId: string;
  tokens: string[];
  /** Tokens in a shuffled order (never the original order). */
  shuffledTokens: string[];
  nepali: string;
}

export function buildOrdering(sentences: readonly GameSentence[], seed: number, count = 5): OrderingItem[] {
  const random = seededRandom(seed);
  const out: OrderingItem[] = [];
  for (const s of shuffled(sentences, random)) {
    const tokens = s.korean.normalize("NFC").trim().split(/\s+/);
    if (tokens.length < 3 || tokens.length > 8 || new Set(tokens).size !== tokens.length) continue;
    let mixed = shuffled(tokens, random);
    if (mixed.join(" ") === tokens.join(" ")) mixed = [...mixed.slice(1), mixed[0]];
    out.push({ sentenceId: s.id, tokens, shuffledTokens: mixed, nepali: s.nepali });
    if (out.length >= count) break;
  }
  return out;
}

/* ─────────────────────────────── typed Korean answers ─────────────────────────────── */

/** NFC, no spaces or punctuation — what counts when comparing a typed Korean answer. */
export function normalizeKoreanAnswer(s: string): string {
  return s.normalize("NFC").replace(/[\s.,!?·'"“”‘’~\-()]/g, "");
}

export interface KoreanCheck {
  correct: boolean;
  /** Jamo-level difference (0 = identical): helps say "almost right". */
  jamoDistance: number;
}

/**
 * Compare a typed answer with the expected Korean, independent of how the IME composed it
 * (NFD/NFC, a trailing half-composed syllable is compared jamo by jamo).
 */
export function compareKorean(input: string, expected: string): KoreanCheck {
  const a = normalizeKoreanAnswer(input);
  const b = normalizeKoreanAnswer(expected);
  if (a === b) return { correct: true, jamoDistance: 0 };
  return { correct: false, jamoDistance: editDistance([...disassemble(a)], [...disassemble(b)]) };
}

function editDistance(a: readonly string[], b: readonly string[]): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}
