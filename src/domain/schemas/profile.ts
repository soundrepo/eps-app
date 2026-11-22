import { z } from "zod";
import { SECTORS, type Sector } from "@/domain/model/enums";

/**
 * Learner profile form validation (server-side; the form posts strings). Error messages are
 * keys of `ne.settings` so the UI shows natural Nepali text.
 */

export type ProfileErrorKey = "errNameLong" | "errGoal" | "errExamDate" | "errExamPast" | "errSector";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day in YYYY-MM-DD form (rejects 2026-02-30 and the like). */
export function isValidIsoDay(value: string): boolean {
  if (!ISO_DAY.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function profileFormSchema(today: string) {
  return z.object({
    displayName: z
      .string()
      .trim()
      .max(60, "errNameLong")
      .transform((v) => (v === "" ? null : v)),
    dailyGoalMinutes: z.coerce.number<string>().int("errGoal").min(5, "errGoal").max(600, "errGoal"),
    examDate: z
      .string()
      .trim()
      .refine((v) => v === "" || isValidIsoDay(v), "errExamDate")
      .refine((v) => v === "" || v >= today, "errExamPast")
      .transform((v) => (v === "" ? null : v)),
    targetSector: z
      .string()
      .refine((v) => v === "" || (SECTORS as readonly string[]).includes(v), "errSector")
      .transform((v) => (v === "" ? null : (v as Sector))),
  });
}

export type ProfileFormValues = z.output<ReturnType<typeof profileFormSchema>>;

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, ProfileErrorKey>>;

/** Parse form fields; returns values or the first error key per field. */
export function parseProfileForm(
  input: Record<string, FormDataEntryValue | null>,
  today: string,
): { ok: true; values: ProfileFormValues } | { ok: false; errors: ProfileFieldErrors } {
  const result = profileFormSchema(today).safeParse({
    displayName: String(input.displayName ?? ""),
    dailyGoalMinutes: String(input.dailyGoalMinutes ?? ""),
    examDate: String(input.examDate ?? ""),
    targetSector: String(input.targetSector ?? ""),
  });
  if (result.success) return { ok: true, values: result.data };
  const errors: ProfileFieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof ProfileFormValues;
    const key = (issue.message.startsWith("err") ? issue.message : "errGoal") as ProfileErrorKey;
    errors[field] ??= key;
  }
  return { ok: false, errors };
}

export function parseStudyPreferences(input: Record<string, FormDataEntryValue | null>) {
  return {
    translationDefault: input.translationDefault === "on",
    romanization: input.romanization === "on",
  };
}
