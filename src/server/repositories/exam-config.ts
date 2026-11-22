import "server-only";
import { and, count, eq } from "drizzle-orm";
import type { ExamPreset } from "@/config/exam-presets";
import type { OfficialLink } from "@/config/links";
import type { Section } from "@/domain/model/enums";
import type { Clock } from "../clock";
import type { AppDatabase } from "../db/client";
import { examTemplateSections, examTemplates, questions, usefulLinks } from "../db/schema";

/**
 * Keep the DB copies of exam presets and official links in step with the validated config.
 * Idempotent upserts keyed by preset key / link id. (From Phase 7 the templates become editable
 * in Settings; then the config only seeds missing presets.)
 */
export function syncExamTemplates(db: AppDatabase, presets: readonly ExamPreset[], defaultKey: string, clock: Clock): void {
  const now = clock.now();
  db.transaction((tx) => {
    for (const p of presets) {
      const id = `tpl-${p.key}`;
      tx.insert(examTemplates)
        .values({
          id,
          key: p.key,
          nameNe: p.nameNe,
          presentation: p.presentation,
          isDefault: p.key === defaultKey,
          optionsPerQuestion: p.optionsPerQuestion,
          rules: p.rules,
          verification: p.verification,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: examTemplates.key,
          set: { nameNe: p.nameNe, presentation: p.presentation, isDefault: p.key === defaultKey, rules: p.rules, verification: p.verification, updatedAt: now },
        })
        .run();
      p.sections.forEach((s, i) => {
        tx.insert(examTemplateSections)
          .values({
            id: `${id}-${s.section}`,
            templateId: id,
            section: s.section,
            sortOrder: i,
            questionCount: s.questionCount,
            durationSec: s.durationSec,
            pointsPerQuestion: s.pointsPerQuestion,
            familyQuotas: s.familyQuotas ?? null,
          })
          .onConflictDoUpdate({
            target: [examTemplateSections.templateId, examTemplateSections.section],
            set: { sortOrder: i, questionCount: s.questionCount, durationSec: s.durationSec, pointsPerQuestion: s.pointsPerQuestion, familyQuotas: s.familyQuotas ?? null },
          })
          .run();
      });
    }
  });
}

export function syncUsefulLinks(db: AppDatabase, links: readonly OfficialLink[]): void {
  db.transaction((tx) => {
    links.forEach((l, i) => {
      tx.insert(usefulLinks)
        .values({ id: l.id, owner: l.owner, labelNe: l.labelNe, descriptionNe: l.descriptionNe, url: l.url, lastCheckedOn: l.lastCheckedOn, sortOrder: i })
        .onConflictDoUpdate({
          target: usefulLinks.id,
          set: { owner: l.owner, labelNe: l.labelNe, descriptionNe: l.descriptionNe, url: l.url, lastCheckedOn: l.lastCheckedOn, sortOrder: i },
        })
        .run();
    });
  });
}

export function countTemplates(db: AppDatabase): number {
  return db.select({ n: count() }).from(examTemplates).get()?.n ?? 0;
}

/** Published questions per section — what the exam centre's readiness checks use. */
export function countPublishedQuestions(db: AppDatabase): Record<Section, number> {
  const rows = db
    .select({ section: questions.section, n: count() })
    .from(questions)
    .where(and(eq(questions.status, "published")))
    .groupBy(questions.section)
    .all();
  const out: Record<Section, number> = { reading: 0, listening: 0 };
  for (const r of rows) out[r.section] = r.n;
  return out;
}
