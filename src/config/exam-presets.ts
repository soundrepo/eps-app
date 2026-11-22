import { z } from "zod";

/**
 * EPS-TOPIK exam presets. This file is the seed/default; from Phase 7 the database copy is
 * editable in Settings → Exam. Every preset is validated at module load, so an invalid edit
 * fails fast in tests and at startup instead of producing a broken exam.
 *
 * Marks are integer hundredths (2.5 marks = 250) to avoid floating-point drift.
 */

export const SECTION_KEYS = ["reading", "listening"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

/** Question families per section (HRDK evaluation fields, named for the app). */
export const QUESTION_FAMILIES = {
  reading: ["picture_description", "vocab_grammar", "practical_info", "comprehension"],
  listening: ["sound_number", "visual_prompt", "conversation", "short_story"],
} as const satisfies Record<SectionKey, readonly string[]>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

const sectionSchema = z
  .object({
    section: z.enum(SECTION_KEYS),
    questionCount: z.int().positive(),
    durationSec: z.int().positive(),
    pointsPerQuestion: z.int().positive(),
    /** App defaults, not official per-field counts (HRDK publishes none). */
    familyQuotas: z.record(z.string(), z.int().nonnegative()).optional(),
  })
  .superRefine((s, ctx) => {
    if (!s.familyQuotas) return;
    const allowed: readonly string[] = QUESTION_FAMILIES[s.section];
    let total = 0;
    for (const [family, count] of Object.entries(s.familyQuotas)) {
      total += count;
      if (!allowed.includes(family)) {
        ctx.addIssue({ code: "custom", message: `family "${family}" does not belong to ${s.section}` });
      }
    }
    if (total > s.questionCount) {
      ctx.addIssue({ code: "custom", message: `family quotas (${total}) exceed questionCount (${s.questionCount})` });
    }
  });

const rulesSchema = z.object({
  allowBackNav: z.boolean(),
  allowSectionReturn: z.boolean(),
  showPalette: z.boolean(),
  /** 0 = unlimited plays. Playback always starts only when the learner presses Play. */
  listeningPlayLimit: z.int().min(0).max(10),
  autoSubmitOnExpiry: z.boolean(),
  /** Answers saved up to this many seconds after a section deadline are still accepted (network lag). */
  saveGraceSec: z.int().min(0).max(60),
  shuffleOptions: z.boolean(),
  strictQuotas: z.boolean(),
});

export const examPresetSchema = z
  .object({
    key: z.string().regex(/^[a-z0-9_]+$/),
    nameNe: z.string().min(1),
    presentation: z.enum(["ubt", "cbt"]),
    optionsPerQuestion: z.literal(4),
    sections: z.array(sectionSchema).min(1),
    rules: rulesSchema,
    verification: z.object({
      checkedOn: isoDate,
      note: z.string().min(1),
      sources: z.array(z.url()).min(1),
    }),
  })
  .superRefine((p, ctx) => {
    const seen = new Set<string>();
    for (const s of p.sections) {
      if (seen.has(s.section)) ctx.addIssue({ code: "custom", message: `duplicate section "${s.section}"` });
      seen.add(s.section);
    }
  });

export type ExamPreset = z.infer<typeof examPresetSchema>;
export type ExamSection = ExamPreset["sections"][number];

const HRDK_TEST_STRUCTURE_URL = "https://epstopik.hrdkorea.or.kr/epstopik/abot/exam/selectTopikDesc.do?lang=en";
const VERIFIED_ON = "2026-11-22";
const VERIFICATION_NOTE =
  "40 questions / 100 points / 50 minutes; Reading 20 / 50 points / 25 min; Listening 20 / 50 points / 25 min. " +
  "Confirmed on the HRDK test-structure page and on p. 387 of the 2024 NEW standard textbook 1. " +
  "Family quotas are app defaults (HRDK lists evaluation fields but no per-field counts).";

const READING: ExamSection = {
  section: "reading",
  questionCount: 20,
  durationSec: 25 * 60,
  pointsPerQuestion: 250,
  familyQuotas: { picture_description: 4, vocab_grammar: 6, practical_info: 4, comprehension: 6 },
};

const LISTENING: ExamSection = {
  section: "listening",
  questionCount: 20,
  durationSec: 25 * 60,
  pointsPerQuestion: 250,
  familyQuotas: { sound_number: 4, visual_prompt: 6, conversation: 6, short_story: 4 },
};

const UBT_RULES: ExamPreset["rules"] = {
  allowBackNav: true,
  allowSectionReturn: false,
  showPalette: true,
  listeningPlayLimit: 2,
  autoSubmitOnExpiry: true,
  saveGraceSec: 5,
  shuffleOptions: false,
  strictQuotas: false,
};

const verification: ExamPreset["verification"] = {
  checkedOn: VERIFIED_ON,
  note: VERIFICATION_NOTE,
  sources: [HRDK_TEST_STRUCTURE_URL],
};

const rawPresets = [
  {
    key: "eps_ubt_nepal",
    nameNe: "पूर्ण नमुना परीक्षा (UBT शैली)",
    presentation: "ubt",
    optionsPerQuestion: 4,
    sections: [READING, LISTENING],
    rules: UBT_RULES,
    verification,
  },
  {
    key: "reading_only",
    nameNe: "पढाइ मात्र",
    presentation: "ubt",
    optionsPerQuestion: 4,
    sections: [READING],
    rules: UBT_RULES,
    verification,
  },
  {
    key: "listening_only",
    nameNe: "सुनाइ मात्र",
    presentation: "ubt",
    optionsPerQuestion: 4,
    sections: [LISTENING],
    rules: UBT_RULES,
    verification,
  },
] satisfies ExamPreset[];

export const EXAM_PRESETS: readonly ExamPreset[] = rawPresets.map((p) => examPresetSchema.parse(p));

export const DEFAULT_EXAM_PRESET_KEY = "eps_ubt_nepal";

export function getExamPreset(key: string): ExamPreset {
  const preset = EXAM_PRESETS.find((p) => p.key === key);
  if (!preset) throw new Error(`Unknown exam preset "${key}"`);
  return preset;
}

export interface PresetTotals {
  questions: number;
  /** integer hundredths */
  points: number;
  durationSec: number;
}

export function presetTotals(preset: ExamPreset): PresetTotals {
  return preset.sections.reduce<PresetTotals>(
    (acc, s) => ({
      questions: acc.questions + s.questionCount,
      points: acc.points + s.questionCount * s.pointsPerQuestion,
      durationSec: acc.durationSec + s.durationSec,
    }),
    { questions: 0, points: 0, durationSec: 0 },
  );
}
