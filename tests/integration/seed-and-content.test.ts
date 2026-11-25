import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { validateDialogue, validateGrammar, validateQuestion, validateVocabulary } from "@/domain/content/validation";
import { fixedClock } from "@/server/clock";
import { examTemplateSections, learnerProfiles, questionOptions, questions, usefulLinks, vocabularyEntries } from "@/server/db/schema";
import {
  countByOrigin,
  listPublishedDialogues,
  listPublishedGrammar,
  listPublishedLessons,
  listPublishedVocabulary,
} from "@/server/repositories/content";
import { countPublishedQuestions, countTemplates } from "@/server/repositories/exam-config";
import { META, getMeta } from "@/server/repositories/meta";
import { getOrCreateActiveProfile, updateProfile } from "@/server/repositories/profile";
import { ensureBaseData, removeDemoContent, seedDemoContent } from "@/server/services/seed";
import { makeTestDb } from "../helpers/test-db";

const clock = fixedClock(Date.UTC(2026, 10, 22, 6));
let t: ReturnType<typeof makeTestDb>;

beforeEach(() => {
  t = makeTestDb();
});
afterEach(() => t.close());

describe("base data", () => {
  it("creates exam templates, official links, one learner profile and demo content", () => {
    ensureBaseData(t.db, clock);
    expect(countTemplates(t.db)).toBe(3);
    expect(t.db.select().from(usefulLinks).all()).toHaveLength(5);
    expect(t.db.select().from(learnerProfiles).all()).toHaveLength(1);
    expect(countByOrigin(t.db, "demo")).toEqual({
      questions: 40,
      vocabulary: 22,
      grammar: 5,
      dialogues: 2,
      expressions: 4,
      pronunciation: 0,
      info: 2,
      lessons: 5,
      chapters: 2,
      topics: 5,
    });
  });

  it("is idempotent across restarts", () => {
    ensureBaseData(t.db, clock);
    const profile = getOrCreateActiveProfile(t.db, clock);
    ensureBaseData(t.db, clock);
    ensureBaseData(t.db, clock);
    expect(countTemplates(t.db)).toBe(3);
    expect(countByOrigin(t.db, "demo").vocabulary).toBe(22);
    expect(getOrCreateActiveProfile(t.db, clock).id).toBe(profile.id);
  });

  it("stores the UBT preset as 20 + 20 questions of 25 minutes at 2.5 marks", () => {
    ensureBaseData(t.db, clock);
    const sections = t.db.select().from(examTemplateSections).all().filter((s) => s.templateId === "tpl-eps_ubt_nepal");
    expect(sections.map((s) => [s.section, s.questionCount, s.durationSec, s.pointsPerQuestion])).toEqual([
      ["reading", 20, 1500, 250],
      ["listening", 20, 1500, 250],
    ]);
  });
});

describe("demo content is valid content", () => {
  beforeEach(() => ensureBaseData(t.db, clock));

  it("every demo question has exactly four options and passes validation", () => {
    for (const q of t.db.select().from(questions).all()) {
      const options = t.db.select().from(questionOptions).all().filter((o) => o.questionId === q.id);
      expect(options).toHaveLength(4);
      const issues = validateQuestion({
        section: q.section,
        family: q.family,
        stemKo: q.stemKo,
        passageKo: q.passageKo,
        stemNe: q.stemNe,
        options: options.map((o) => ({ position: o.position, textKo: o.textKo })),
        correctOption: q.correctOption,
        explanationNe: q.explanationNe,
        audioAssetId: q.audioAssetId,
        transcriptKo: q.transcriptKo,
        origin: q.origin,
        sourceRefs: [],
      });
      expect(issues, q.id).toEqual([]);
      if (q.section === "listening") expect(q.audioAssetId, q.id).toBeTruthy();
    }
  });

  it("vocabulary, grammar and dialogues pass validation", () => {
    for (const v of listPublishedVocabulary(t.db)) {
      expect(validateVocabulary({ ...v, sourceRefs: [] }), v.id).toEqual([]);
    }
    for (const g of listPublishedGrammar(t.db)) {
      expect(validateGrammar({ ...g, sourceRefs: [] }), g.id).toEqual([]);
    }
    for (const d of listPublishedDialogues(t.db)) {
      expect(validateDialogue({ ...d, lines: d.lines, sourceRefs: [] }), d.id).toEqual([]);
    }
  });

  it("marks only the lesson that has content as available", () => {
    const lessons = listPublishedLessons(t.db);
    expect(lessons).toHaveLength(5);
    expect(lessons.filter((l) => l.hasContent).map((l) => l.id)).toEqual(["demo-first-day"]);
  });

  it("counts published questions per section for exam readiness", () => {
    expect(countPublishedQuestions(t.db)).toEqual({ reading: 20, listening: 20 });
  });

  it("indexes vocabulary for Korean full-text search", () => {
    const hits = t.sqlite.prepare("select rowid from vocabulary_fts where vocabulary_fts match ?").all('"안전모"');
    expect(hits).toHaveLength(1);
  });
});

describe("published-only learner queries", () => {
  it("never return drafts", () => {
    ensureBaseData(t.db, clock);
    t.db.insert(vocabularyEntries)
      .values({ id: "draft-1", hangul: "초안", hangulSearch: "초안", meaningNe: "मस्यौदा", origin: "manual_original", status: "draft" })
      .run();
    expect(listPublishedVocabulary(t.db).map((v) => v.id)).not.toContain("draft-1");
  });
});

describe("removing and restoring demo content", () => {
  it("removes every demo row, stays removed across restarts, and can be restored", () => {
    ensureBaseData(t.db, clock);
    const removed = removeDemoContent(t.db, clock);
    expect(removed.vocabulary).toBe(22);
    expect(Object.values(countByOrigin(t.db, "demo")).every((n) => n === 0)).toBe(true);
    expect(t.db.select().from(questionOptions).all()).toHaveLength(0); // cascaded

    ensureBaseData(t.db, clock); // a restart must not bring it back
    expect(countByOrigin(t.db, "demo").vocabulary).toBe(0);
    expect(getMeta(t.db, META.demoRemoved)).toBe("1");

    seedDemoContent(t.db, clock);
    expect(countByOrigin(t.db, "demo").vocabulary).toBe(22);
    expect(getMeta(t.db, META.demoRemoved)).toBeNull();
  });

  it("re-seeding replaces demo rows instead of duplicating them", () => {
    ensureBaseData(t.db, clock);
    seedDemoContent(t.db, clock);
    seedDemoContent(t.db, clock);
    expect(countByOrigin(t.db, "demo").questions).toBe(40);
  });
});

describe("learner profile", () => {
  it("keeps one stable local profile and enforces sane values", () => {
    const p = getOrCreateActiveProfile(t.db, clock);
    const updated = updateProfile(t.db, p.id, { displayName: "बिना", examDate: "2027-01-03", dailyGoalMinutes: 30 }, clock);
    expect(updated).toMatchObject({ displayName: "बिना", examDate: "2027-01-03", dailyGoalMinutes: 30 });
    expect(() => updateProfile(t.db, p.id, { dailyGoalMinutes: 1000 }, clock)).toThrow(/CHECK/);
    expect(() => updateProfile(t.db, p.id, { examDate: "next week" }, clock)).toThrow(/CHECK/);
  });
});
