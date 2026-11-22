import { describe, expect, it } from "vitest";
import { filterVocabulary, matchesQuery, normalizeQuery } from "@/domain/content/vocab-search";
import {
  MAX_REQUEUES_PER_CARD,
  currentCardId,
  isFinished,
  sessionReducer,
  startSession,
  summarize,
  type Rating,
  type SessionState,
} from "@/domain/revision/flashcard-session";
import type { VocabItemView } from "@/domain/views/content";

const item = (id: string, hangul: string, meaningNe: string, extra: Partial<VocabItemView> = {}): VocabItemView => ({
  id,
  hangul,
  meaningNe,
  partOfSpeech: "noun",
  topicId: "work",
  source: null,
  origin: "demo",
  ...extra,
});

const ITEMS = [
  item("a", "학생", "विद्यार्थी", { topicId: "greeting" }),
  item("b", "안전모", "सुरक्षा हेलमेट", { topicId: "safety" }),
  item("c", "일하다", "काम गर्नु", { partOfSpeech: "verb" }),
];

describe("vocabulary search", () => {
  it("normalises Hangul to NFC and ignores case and spaces", () => {
    const decomposed = "학생".normalize("NFD");
    expect(normalizeQuery(` ${decomposed} `)).toBe("학생");
    expect(normalizeQuery("Ab C")).toBe("abc");
  });

  it("matches Hangul substrings, including decomposed input", () => {
    expect(matchesQuery(ITEMS[0], "학")).toBe(true);
    expect(matchesQuery(ITEMS[0], "학생".normalize("NFD"))).toBe(true);
    expect(matchesQuery(ITEMS[0], "생학")).toBe(false);
  });

  it("matches Nepali meanings", () => {
    expect(matchesQuery(ITEMS[1], "हेलमेट")).toBe(true);
    expect(matchesQuery(ITEMS[1], "विद्यार्थी")).toBe(false);
  });

  it("matches initial consonants (초성) when the query is only consonants", () => {
    expect(matchesQuery(ITEMS[0], "ㅎㅅ")).toBe(true);
    expect(matchesQuery(ITEMS[1], "ㅇㅈㅁ")).toBe(true);
    expect(matchesQuery(ITEMS[1], "ㅎㅅ")).toBe(false);
  });

  it("treats an empty query as match-all", () => {
    expect(matchesQuery(ITEMS[2], "   ")).toBe(true);
  });

  it("combines query, topic and part-of-speech filters", () => {
    expect(filterVocabulary(ITEMS, { query: "", topicId: "safety", partOfSpeech: "all" }).map((i) => i.id)).toEqual(["b"]);
    expect(filterVocabulary(ITEMS, { query: "", topicId: "all", partOfSpeech: "verb" }).map((i) => i.id)).toEqual(["c"]);
    expect(filterVocabulary(ITEMS, { query: "ㅎㅅ", topicId: "safety", partOfSpeech: "all" })).toEqual([]);
  });
});

describe("flashcard session", () => {
  const rateCurrent = (s: SessionState, rating: Rating) =>
    sessionReducer(sessionReducer(s, { type: "reveal" }), { type: "rate", rating });

  it("starts at the first card, unrevealed", () => {
    const s = startSession(["a", "b"]);
    expect(currentCardId(s)).toBe("a");
    expect(s.revealed).toBe(false);
    expect(isFinished(s)).toBe(false);
  });

  it("does not accept a rating before the answer is revealed", () => {
    const s = startSession(["a"]);
    expect(sessionReducer(s, { type: "rate", rating: "good" })).toBe(s);
  });

  it("advances on good/hard/easy and finishes after the last card", () => {
    let s = startSession(["a", "b"]);
    s = rateCurrent(s, "good");
    expect(currentCardId(s)).toBe("b");
    s = rateCurrent(s, "easy");
    expect(isFinished(s)).toBe(true);
    expect(summarize(s)).toEqual({ total: 2, neededAgain: 0, known: 2 });
  });

  it("brings an 'again' card back at the end of the session", () => {
    let s = startSession(["a", "b"]);
    s = rateCurrent(s, "again");
    expect(s.queue).toEqual(["a", "b", "a"]);
    s = rateCurrent(s, "good"); // b
    expect(currentCardId(s)).toBe("a");
    s = rateCurrent(s, "good"); // a again, now known
    expect(isFinished(s)).toBe(true);
    expect(summarize(s)).toEqual({ total: 2, neededAgain: 1, known: 2 });
  });

  it(`requeues a card at most ${MAX_REQUEUES_PER_CARD} extra times`, () => {
    let s = startSession(["a"]);
    for (let i = 0; i < 10 && !isFinished(s); i++) s = rateCurrent(s, "again");
    expect(s.queue).toHaveLength(1 + MAX_REQUEUES_PER_CARD);
    expect(isFinished(s)).toBe(true);
    expect(summarize(s)).toEqual({ total: 1, neededAgain: 1, known: 0 });
  });

  it("restart resets everything", () => {
    let s = rateCurrent(startSession(["a"]), "good");
    s = sessionReducer(s, { type: "restart", cardIds: ["x", "y"] });
    expect(s).toEqual(startSession(["x", "y"]));
  });

  it("ignores reveal after the session is finished", () => {
    const done = rateCurrent(startSession(["a"]), "good");
    expect(sessionReducer(done, { type: "reveal" })).toBe(done);
  });
});
