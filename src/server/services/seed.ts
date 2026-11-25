import "server-only";
import { eq } from "drizzle-orm";
import { DEFAULT_EXAM_PRESET_KEY, EXAM_PRESETS } from "@/config/exam-presets";
import { OFFICIAL_LINKS } from "@/config/links";
import {
  DEMO_DIALOGUES,
  DEMO_EXPRESSIONS,
  DEMO_GRAMMAR,
  DEMO_INFO,
  DEMO_LEARNING_PATH,
  DEMO_LESSONS,
  DEMO_TOPICS,
  DEMO_VOCABULARY,
} from "@/demo/content";
import { DEMO_QUESTIONS } from "@/demo/questions";
import { demoToneKey, synthToneWav } from "@/domain/media/synth";
import type { Clock } from "../clock";
import type { AppDatabase } from "../db/client";
import {
  chapters,
  dialogueLines,
  dialogues,
  expressions,
  grammarExamples,
  grammarPatterns,
  importBatches,
  mediaAssets,
  infoTopics,
  lessons,
  questionOptions,
  questions,
  topics,
  vocabularyEntries,
} from "../db/schema";
import { logger } from "../logger";
import { countByOrigin, deleteByOrigin, type OriginCounts } from "../repositories/content";
import { syncExamTemplates, syncUsefulLinks } from "../repositories/exam-config";
import { META, deleteMeta, getMeta, setMeta } from "../repositories/meta";
import { getOrCreateActiveProfile } from "../repositories/profile";

/** Bump when the demo fixtures change in a way existing databases should pick up. */
export const DEMO_SEED_VERSION = "2";
const DEMO_BATCH_ID = "demo-seed";

const TOPIC_CATEGORY: Record<string, (typeof topics.$inferInsert)["category"]> = {
  greeting: "daily_life",
  work: "workplace",
  safety: "safety",
  daily: "daily_life",
  time: "daily_life",
};

export const demoTopicId = (fixtureId: string) => `demo-topic-${fixtureId}`;
const searchKey = (hangul: string) => hangul.normalize("NFC").replace(/\s+/g, "");

/**
 * Idempotent base data every installation needs: exam templates and official links from the
 * validated config, the local learner profile, and (unless the learner removed it) demo content.
 */
export function ensureBaseData(db: AppDatabase, clock: Clock): void {
  syncExamTemplates(db, EXAM_PRESETS, DEFAULT_EXAM_PRESET_KEY, clock);
  syncUsefulLinks(db, OFFICIAL_LINKS);
  getOrCreateActiveProfile(db, clock);
  if (!getMeta(db, META.demoRemoved) && getMeta(db, META.demoSeedVersion) !== DEMO_SEED_VERSION) {
    const counts = seedDemoContent(db, clock);
    logger.info("demo content seeded", { counts });
  }
}

/**
 * (Re)create all demo content. Existing demo rows are removed first, so this doubles as
 * "restore demo content". Everything is origin = "demo", published, with no source references.
 */
export function seedDemoContent(db: AppDatabase, clock: Clock): OriginCounts {
  const now = clock.now();
  const lesson = DEMO_LESSONS[0];
  const lessonVocab = new Set(lesson.vocabulary.map((v) => v.id));
  const lessonGrammar = new Set(lesson.grammar.map((g) => g.id));
  const lessonDialogues = new Set(lesson.dialogues.map((d) => d.id));
  const common = (key: string) => ({
    status: "published" as const,
    origin: "demo" as const,
    externalKey: `demo:${key}`,
    importBatchId: DEMO_BATCH_ID,
    createdAt: now,
    updatedAt: now,
    publishedAt: now,
  });

  db.transaction((tx) => {
    deleteByOrigin(tx as unknown as AppDatabase, "demo");
    tx.delete(mediaAssets).where(eq(mediaAssets.origin, "demo_synthetic")).run();
    tx.delete(importBatches).where(eq(importBatches.id, DEMO_BATCH_ID)).run();
    tx.insert(importBatches)
      .values({ id: DEMO_BATCH_ID, kind: "demo_seed", schemaVersion: Number(DEMO_SEED_VERSION), summary: { note: "original demo content" }, createdAt: now })
      .run();

    DEMO_TOPICS.forEach((t, i) =>
      tx.insert(topics).values({ id: demoTopicId(t.id), slug: `demo-${t.id}`, nameNe: t.labelNe, category: TOPIC_CATEGORY[t.id] ?? "daily_life", origin: "demo", sortOrder: i }).run(),
    );

    const chapterIds: Record<string, string> = {};
    const chapterTitles: Record<string, [string, string]> = { basics: ["기초", "आधार"], daily: ["일상생활", "दैनिक जीवन"], workplace: ["직장", "कार्यस्थल"] };
    DEMO_LEARNING_PATH.forEach((part, i) => {
      if (!part.lessons.length) return; // no demo workplace lessons: the path shows an honest empty state
      const id = `demo-ch-${part.key}`;
      chapterIds[part.key] = id;
      const [titleKo, titleNe] = chapterTitles[part.key];
      tx.insert(chapters).values({ id, part: part.key, titleKo, titleNe, sortOrder: i, origin: "demo", createdAt: now, updatedAt: now }).run();
      part.lessons.forEach((l, j) => {
        const full = DEMO_LESSONS.find((x) => x.id === l.id);
        tx.insert(lessons)
          .values({
            id: l.id,
            chapterId: id,
            number: l.number,
            titleKo: l.titleKo,
            titleNe: l.titleNe,
            objectivesNe: full ? [...full.objectivesNe] : [],
            sortOrder: i * 100 + j,
            ...common(l.id),
          })
          .run();
      });
    });

    DEMO_VOCABULARY.forEach((v, i) =>
      tx.insert(vocabularyEntries)
        .values({
          id: v.id,
          lessonId: lessonVocab.has(v.id) ? lesson.id : null,
          topicId: demoTopicId(v.topicId),
          hangul: v.hangul,
          hangulSearch: searchKey(v.hangul),
          meaningNe: v.meaningNe,
          partOfSpeech: v.partOfSpeech,
          exampleKo: v.exampleKo ?? null,
          exampleNe: v.exampleNe ?? null,
          sortOrder: i,
          ...common(v.id),
        })
        .run(),
    );

    DEMO_GRAMMAR.forEach((g, i) => {
      tx.insert(grammarPatterns)
        .values({
          id: g.id,
          lessonId: lessonGrammar.has(g.id) ? lesson.id : null,
          pattern: g.pattern,
          titleNe: g.titleNe,
          meaningNe: g.meaningNe,
          formNe: [...g.formNe],
          explanationNe: g.explanationNe,
          mistakes: g.mistakes.map((m) => ({ ...m })),
          level: g.level,
          sortOrder: i,
          ...common(g.id),
        })
        .run();
      g.examples.forEach((ex, j) =>
        tx.insert(grammarExamples).values({ id: `${g.id}-ex${j + 1}`, patternId: g.id, position: j + 1, korean: ex.ko, nepali: ex.ne }).run(),
      );
    });

    DEMO_DIALOGUES.forEach((d, i) => {
      tx.insert(dialogues)
        .values({ id: d.id, lessonId: lessonDialogues.has(d.id) ? lesson.id : null, titleKo: d.titleKo, titleNe: d.titleNe, contextNe: d.contextNe, sortOrder: i, ...common(d.id) })
        .run();
      d.lines.forEach((line, j) =>
        tx.insert(dialogueLines).values({ id: line.id, dialogueId: d.id, position: j + 1, speakerLabel: line.speaker, textKo: line.ko, textNe: line.ne }).run(),
      );
    });

    DEMO_EXPRESSIONS.forEach((e, i) =>
      tx.insert(expressions).values({ id: e.id, lessonId: lesson.id, korean: e.ko, nepali: e.ne, situationNe: e.situationNe, sortOrder: i, ...common(e.id) }).run(),
    );

    DEMO_INFO.forEach((n, i) =>
      tx.insert(infoTopics)
        .values({ id: `demo-info-${i + 1}`, lessonId: lesson.id, titleNe: n.titleNe, bodyNe: n.bodyNe, category: "culture", sortOrder: i, ...common(`info-${i + 1}`) })
        .run(),
    );

    let toneSeed = 0;
    for (const q of DEMO_QUESTIONS) {
      let audioAssetId: string | null = null;
      if (q.audio) {
        toneSeed++;
        audioAssetId = demoAudioId(toneSeed);
        // Generated on request by /api/media (no file on disk); clearly a placeholder, not speech.
        tx.insert(mediaAssets)
          .values({ id: audioAssetId, kind: "audio", storageKey: demoToneKey(toneSeed), mime: "audio/wav", byteSize: synthToneWav(toneSeed).byteLength, sha256: `demo-tone-${toneSeed}`, durationMs: 2400, originalFilename: `demo-tone-${toneSeed}.wav`, origin: "demo_synthetic", permissionStatus: "permitted", licenceNote: "Generated placeholder tone (not speech)", createdAt: now })
          .run();
      }
      tx.insert(questions)
        .values({
          id: q.id,
          lessonId: q.lessonId,
          section: q.section,
          family: q.family,
          stemKo: q.stemKo,
          passageKo: q.passageKo,
          stemNe: q.stemNe,
          transcriptKo: q.transcriptKo ?? null,
          audioAssetId,
          correctOption: q.correctOption,
          explanationNe: q.explanationNe,
          skillNoteNe: q.skillNoteNe,
          difficulty: q.difficulty,
          ...common(q.id),
        })
        .run();
      q.options.forEach((text, j) =>
        tx.insert(questionOptions).values({ id: `${q.id}-o${j + 1}`, questionId: q.id, position: j + 1, textKo: text }).run(),
      );
    }

    setMeta(tx as unknown as AppDatabase, META.demoSeedVersion, DEMO_SEED_VERSION, now);
    deleteMeta(tx as unknown as AppDatabase, META.demoRemoved);
  });

  return countByOrigin(db, "demo");
}

/** Stable UUID-shaped ids for the generated demo audio rows. */
export const demoAudioId = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, "0")}`;

/** Remove every demo row and remember the choice so it isn't re-seeded on the next start. */
export function removeDemoContent(db: AppDatabase, clock: Clock): OriginCounts {
  let removed!: OriginCounts;
  db.transaction((tx) => {
    removed = deleteByOrigin(tx as unknown as AppDatabase, "demo");
    tx.delete(mediaAssets).where(eq(mediaAssets.origin, "demo_synthetic")).run();
    tx.delete(importBatches).where(eq(importBatches.id, DEMO_BATCH_ID)).run();
    setMeta(tx as unknown as AppDatabase, META.demoRemoved, "1", clock.now());
    deleteMeta(tx as unknown as AppDatabase, META.demoSeedVersion);
  });
  return removed;
}

export function demoContentCounts(db: AppDatabase): OriginCounts {
  return countByOrigin(db, "demo");
}
