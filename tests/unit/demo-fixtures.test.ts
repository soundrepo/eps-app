import { describe, expect, it } from "vitest";
import {
  DEMO_DIALOGUES,
  DEMO_EXPRESSIONS,
  DEMO_GRAMMAR,
  DEMO_LEARNING_PATH,
  DEMO_LESSONS,
  DEMO_TOPICS,
  DEMO_VOCABULARY,
} from "@/demo/content";
import { buildDemoStudio } from "@/demo/studio";
import { PARTS_OF_SPEECH } from "@/domain/views/content";

const HANGUL = /[가-힣ㄱ-ㆎ]/;
const DEVANAGARI = /[ऀ-ॿ]/;

/**
 * Demo content must stay honest and well-formed: never claim a textbook source, keep Korean in
 * Korean fields and Nepali in Nepali fields, and reference only items that exist.
 */
describe("demo content integrity", () => {
  it("never claims a textbook source", () => {
    for (const x of [...DEMO_VOCABULARY, ...DEMO_GRAMMAR, ...DEMO_DIALOGUES, ...DEMO_LESSONS]) {
      expect(x.source, x.id).toBeNull();
    }
  });

  it("uses unique ids", () => {
    const ids = [...DEMO_VOCABULARY, ...DEMO_GRAMMAR, ...DEMO_DIALOGUES, ...DEMO_EXPRESSIONS].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("vocabulary has Hangul headwords, Nepali meanings, valid topics and parts of speech", () => {
    const topicIds = new Set(DEMO_TOPICS.map((t) => t.id));
    for (const v of DEMO_VOCABULARY) {
      expect(v.hangul, v.id).toMatch(HANGUL);
      expect(v.meaningNe, v.id).toMatch(DEVANAGARI);
      expect(topicIds.has(v.topicId), v.id).toBe(true);
      expect(PARTS_OF_SPEECH).toContain(v.partOfSpeech);
      if (v.exampleKo) {
        expect(v.exampleKo, v.id).toMatch(HANGUL);
        expect(v.exampleNe ?? "", v.id).toMatch(DEVANAGARI);
      }
    }
  });

  it("grammar patterns explain in Nepali with Korean examples and corrections", () => {
    for (const g of DEMO_GRAMMAR) {
      expect(g.pattern).toMatch(HANGUL);
      expect(g.explanationNe).toMatch(DEVANAGARI);
      expect(g.examples.length).toBeGreaterThanOrEqual(2);
      for (const ex of g.examples) {
        expect(ex.ko).toMatch(HANGUL);
        expect(ex.ne).toMatch(DEVANAGARI);
      }
      for (const m of g.mistakes) expect(m.wrongKo).not.toBe(m.rightKo);
    }
  });

  it("dialogues have Korean lines with Nepali translations and no audio yet", () => {
    for (const d of DEMO_DIALOGUES) {
      expect(d.audioId).toBeNull();
      for (const line of d.lines) {
        expect(line.ko).toMatch(HANGUL);
        expect(line.ne).toMatch(DEVANAGARI);
      }
    }
  });

  it("the learning path lists only available lessons that exist in full", () => {
    const fullIds = new Set(DEMO_LESSONS.map((l) => l.id));
    const listed = DEMO_LEARNING_PATH.flatMap((p) => p.lessons);
    for (const l of listed.filter((x) => x.available)) expect(fullIds.has(l.id)).toBe(true);
    expect(DEMO_LEARNING_PATH.find((p) => p.key === "workplace")?.lessons).toEqual([]);
  });

  it("the demo studio document is clearly not the learner's textbook", () => {
    const doc = buildDemoStudio(Date.now()).documents[0];
    expect(doc.title).toContain("डेमो");
    expect(doc.pageCount).not.toBe(388);
  });
});
