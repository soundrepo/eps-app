import type { Section } from "@/domain/model/enums";

/**
 * Exam scoring. Marks are integer hundredths (2.5 marks = 250), so totals never drift.
 * Unanswered questions score 0 and are counted separately (no negative marking on EPS-TOPIK).
 */

export interface ScorableItem {
  section: Section;
  correctOption: number;
  selectedOption: number | null;
  /** integer hundredths */
  pointsPerQuestion: number;
}

export interface SectionScore {
  section: Section;
  correct: number;
  incorrect: number;
  unanswered: number;
  scorePoints: number;
  maxPoints: number;
}

export interface AttemptScore {
  sections: SectionScore[];
  correct: number;
  incorrect: number;
  unanswered: number;
  scorePoints: number;
  maxPoints: number;
}

export function isCorrect(item: Pick<ScorableItem, "correctOption" | "selectedOption">): boolean {
  return item.selectedOption !== null && item.selectedOption === item.correctOption;
}

export function scoreAttempt(items: readonly ScorableItem[]): AttemptScore {
  const bySection = new Map<Section, SectionScore>();
  for (const item of items) {
    if (!Number.isInteger(item.pointsPerQuestion) || item.pointsPerQuestion <= 0) {
      throw new Error("pointsPerQuestion must be a positive integer (hundredths)");
    }
    const s =
      bySection.get(item.section) ??
      ({ section: item.section, correct: 0, incorrect: 0, unanswered: 0, scorePoints: 0, maxPoints: 0 } satisfies SectionScore);
    s.maxPoints += item.pointsPerQuestion;
    if (item.selectedOption === null) s.unanswered += 1;
    else if (isCorrect(item)) {
      s.correct += 1;
      s.scorePoints += item.pointsPerQuestion;
    } else s.incorrect += 1;
    bySection.set(item.section, s);
  }
  const sections = [...bySection.values()];
  const sum = (k: keyof Omit<SectionScore, "section">) => sections.reduce((a, s) => a + s[k], 0);
  return {
    sections,
    correct: sum("correct"),
    incorrect: sum("incorrect"),
    unanswered: sum("unanswered"),
    scorePoints: sum("scorePoints"),
    maxPoints: sum("maxPoints"),
  };
}
