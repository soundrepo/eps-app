import type { QuestionFamily, Section } from "@/domain/model/enums";
import { seededRandom, shuffled } from "@/domain/random";

/**
 * Choose the questions for one exam section from the published pool.
 *
 * Rules:
 *  1. Fill each family quota first (app defaults; see exam presets).
 *  2. Prefer questions the learner has not seen recently; recently seen ones are used only if the
 *     pool would otherwise run short.
 *  3. If a family cannot fill its quota and `strictQuotas` is false, top up from other families
 *     in the same section.
 *  4. Deterministic for a given seed. Order within the section follows the family order of the
 *     preset (as on the real test, related question types sit together), shuffled inside a family.
 */

export interface PoolQuestion {
  id: string;
  section: Section;
  family: QuestionFamily;
}

export interface SectionSpec {
  section: Section;
  questionCount: number;
  familyQuotas?: Partial<Record<QuestionFamily, number>>;
}

export interface CompositionOptions {
  seed: number;
  recentlySeen?: ReadonlySet<string>;
  strictQuotas?: boolean;
}

export type CompositionResult =
  | { ok: true; questionIds: string[] }
  | { ok: false; reason: "not_enough_questions"; have: number; need: number; familyShortfalls: Partial<Record<QuestionFamily, number>> };

export function composeSection(pool: readonly PoolQuestion[], spec: SectionSpec, options: CompositionOptions): CompositionResult {
  const random = seededRandom(options.seed);
  const recent = options.recentlySeen ?? new Set<string>();
  const sectionPool = pool.filter((q) => q.section === spec.section);

  // Fresh questions first, then recently seen ones, each group shuffled deterministically.
  const ordered = (qs: readonly PoolQuestion[]) => [
    ...shuffled(qs.filter((q) => !recent.has(q.id)), random),
    ...shuffled(qs.filter((q) => recent.has(q.id)), random),
  ];

  if (sectionPool.length < spec.questionCount) {
    return { ok: false, reason: "not_enough_questions", have: sectionPool.length, need: spec.questionCount, familyShortfalls: {} };
  }

  const chosen: PoolQuestion[] = [];
  const used = new Set<string>();
  const familyShortfalls: Partial<Record<QuestionFamily, number>> = {};
  const quotas = Object.entries(spec.familyQuotas ?? {}) as [QuestionFamily, number][];

  for (const [family, quota] of quotas) {
    const candidates = ordered(sectionPool.filter((q) => q.family === family)).slice(0, quota);
    for (const q of candidates) {
      chosen.push(q);
      used.add(q.id);
    }
    if (candidates.length < quota) familyShortfalls[family] = quota - candidates.length;
  }

  if (Object.keys(familyShortfalls).length > 0 && options.strictQuotas) {
    return { ok: false, reason: "not_enough_questions", have: chosen.length, need: spec.questionCount, familyShortfalls };
  }

  // Top up (no quotas, or shortfalls allowed) from the rest of the section.
  if (chosen.length < spec.questionCount) {
    for (const q of ordered(sectionPool.filter((x) => !used.has(x.id)))) {
      if (chosen.length >= spec.questionCount) break;
      chosen.push(q);
      used.add(q.id);
    }
  }

  // Keep related families together, following the quota order; unlisted families last.
  const familyOrder = new Map(quotas.map(([f], i) => [f, i]));
  const rank = (q: PoolQuestion) => familyOrder.get(q.family) ?? quotas.length;
  const questionIds = chosen
    .map((q, i) => ({ q, i }))
    .sort((a, b) => rank(a.q) - rank(b.q) || a.i - b.i)
    .map(({ q }) => q.id);

  return { ok: true, questionIds };
}
