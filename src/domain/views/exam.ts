import type { ExamPreset, SectionKey } from "@/config/exam-presets";

/** View model for the Exam Centre and the readiness rules that gate each test type. */

export interface QuestionBankCounts {
  /** Published questions per section. */
  reading: number;
  listening: number;
  /** Questions currently in the learner's mistakes notebook. */
  mistakes: number;
}

export interface ExamCentreView {
  bank: QuestionBankCounts;
  history: readonly { attemptId: string; takenAt: number; scorePoints: number; maxPoints: number }[];
}

export interface SectionShortfall {
  section: SectionKey;
  have: number;
  need: number;
}

/**
 * Which sections of a preset lack enough published questions. Empty array = ready to start.
 * A full mock needs every section's questionCount available.
 */
export function presetShortfalls(preset: ExamPreset, bank: QuestionBankCounts): SectionShortfall[] {
  return preset.sections
    .map((s) => ({ section: s.section, have: bank[s.section], need: s.questionCount }))
    .filter((s) => s.have < s.need);
}
