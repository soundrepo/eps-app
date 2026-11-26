import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isDashboardEmpty, isProgressEmpty } from "@/domain/views/learner";
import { fixedClock } from "@/server/clock";
import { lessonProgress, studySessions, vocabularyEntries } from "@/server/db/schema";
import { getOrCreateActiveProfile, updateProfile } from "@/server/repositories/profile";
import { ensureBaseData, removeDemoContent } from "@/server/services/seed";
import {
  getDashboardView,
  getDialogues,
  getExamCentreView,
  getGrammar,
  getLearningPath,
  getLesson,
  getProgressView,
  getRevisionView,
  getStudioView,
  getVocabulary,
} from "@/server/views";
import { makeTestDb } from "../helpers/test-db";

const NOW = Date.UTC(2026, 10, 22, 6, 0, 0); // 22 Nov 2026, 11:45 Kathmandu
const clock = fixedClock(NOW);
let t: ReturnType<typeof makeTestDb>;
let deps: { handle: ReturnType<typeof makeTestDb>; clock: typeof clock };

beforeEach(() => {
  t = makeTestDb();
  ensureBaseData(t.db, clock);
  deps = { handle: t, clock };
});
afterEach(() => t.close());

describe("content views read published database content", () => {
  it("labels an all-demo collection as demo, with per-item origin", () => {
    const vocab = getVocabulary(deps);
    expect(vocab.origin).toBe("demo");
    expect(vocab.items).toHaveLength(22);
    expect(vocab.items.every((i) => i.origin === "demo" && i.source === null)).toBe(true);
    expect(vocab.topics.map((x) => x.labelNe)).toContain("सुरक्षा");
    expect(getGrammar(deps).items[0].examples.length).toBeGreaterThanOrEqual(2);
    expect(getDialogues(deps).items[0].lines).toHaveLength(6);
  });

  it("becomes 'live' as soon as non-demo content is published", () => {
    t.db.insert(vocabularyEntries)
      .values({ id: "real-1", hangul: "작업복", hangulSearch: "작업복", meaningNe: "कामको लुगा", origin: "manual_original", status: "published" })
      .run();
    expect(getVocabulary(deps).origin).toBe("live");
  });

  it("builds the learning path with availability and the learner's progress", () => {
    const profile = getOrCreateActiveProfile(t.db, clock);
    t.db.insert(lessonProgress).values({ profileId: profile.id, lessonId: "demo-first-day", status: "in_progress", percent: 40 }).run();
    const path = getLearningPath(deps);
    const basics = path.items.find((p) => p.key === "basics")!;
    expect(basics.lessons.map((l) => [l.id, l.available, l.progressPercent])).toEqual([
      ["demo-hangul", false, 0],
      ["demo-first-day", true, 40],
    ]);
    expect(path.items.find((p) => p.key === "workplace")!.lessons).toEqual([]);
  });

  it("returns a full lesson only when it has published content", () => {
    expect(getLesson("demo-first-day", deps)?.vocabulary).toHaveLength(10);
    expect(getLesson("demo-hangul", deps)).toBeNull();
    expect(getLesson("missing", deps)).toBeNull();
  });

  it("shows empty collections once demo content is removed", () => {
    removeDemoContent(t.db, clock);
    expect(getVocabulary(deps)).toMatchObject({ origin: "live", items: [] });
    expect(getLearningPath(deps).items.every((p) => p.lessons.length === 0)).toBe(true);
  });
});

describe("learner views are computed from recorded activity only", () => {
  it("a new learner has honestly empty dashboard and progress", () => {
    const dashboard = getDashboardView("live", deps);
    expect(isDashboardEmpty(dashboard)).toBe(true);
    expect(dashboard.weeklyActivity).toHaveLength(7);
    expect(dashboard.weeklyActivity.at(-1)?.localDate).toBe("2026-11-22");
    expect(isProgressEmpty(getProgressView("live", deps))).toBe(true);
    expect(getRevisionView(deps)).toEqual({ origin: "live", dueToday: 0, mistakes: 0, bookmarks: 0 });
  });

  it("uses the learner's name and exam date from the profile", () => {
    const profile = getOrCreateActiveProfile(t.db, clock);
    updateProfile(t.db, profile.id, { displayName: "बिना", examDate: "2027-01-03" }, clock);
    const dashboard = getDashboardView("live", deps);
    expect(dashboard.learnerName).toBe("बिना");
    expect(dashboard.examDate).toBe("2027-01-03");
  });

  it("counts study minutes per Kathmandu day and the streak", () => {
    const profile = getOrCreateActiveProfile(t.db, clock);
    const session = (localDate: string, minutes: number) =>
      t.db.insert(studySessions)
        .values({ id: `s-${localDate}`, profileId: profile.id, activity: "lesson", startedAt: NOW, activeMs: minutes * 60_000, localDate })
        .run();
    session("2026-11-20", 10);
    session("2026-11-21", 15);
    session("2026-11-22", 20);
    const dashboard = getDashboardView("live", deps);
    expect(dashboard.weeklyActivity.slice(-3).map((d) => d.minutes)).toEqual([10, 15, 20]);
    expect(dashboard.streakDays).toBe(3);
    expect(isDashboardEmpty(dashboard)).toBe(false);
    expect(getProgressView("live", deps).totals).toMatchObject({ minutes: 45, activeDays: 3 });
  });

  it("exam centre counts the published question bank", () => {
    expect(getExamCentreView(deps).bank).toEqual({ reading: 20, listening: 20, mistakes: 0 });
  });

  it("studio is empty until a PDF is imported or drafts exist", () => {
    expect(getStudioView("live", deps)).toMatchObject({ origin: "live", documents: [], reviewQueue: [] });
    // The published demo content passes the integrity audit.
    expect(getStudioView("live", deps).integrity).toMatchObject({ counts: { untraceable: 0, page_out_of_range: 0, options_invalid: 0, listening_no_audio: 0 }, findings: [] });
    t.db.insert(vocabularyEntries)
      .values({ id: "draft-1", hangul: "작업복", hangulSearch: "작업복", meaningNe: "", origin: "source_extracted", status: "draft" })
      .run();
    expect(getStudioView("live", deps).reviewQueue).toMatchObject([{ id: "draft-1", type: "vocabulary", status: "draft", titleNe: null }]);
  });

  it("demo previews stay available and labelled", () => {
    expect(getDashboardView("demo", deps).origin).toBe("demo");
    expect(getProgressView("demo", deps).origin).toBe("demo");
    expect(getStudioView("demo", deps).origin).toBe("demo");
  });
});
