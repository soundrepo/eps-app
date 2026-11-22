"use client";

import { Save } from "lucide-react";
import { useActionState, useState } from "react";
import { saveProfileAction, type FormState } from "@/app/(shell)/settings/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, describedBy } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { isValidIsoDay } from "@/domain/schemas/profile";
import { fill, ne } from "@/i18n";
import { formatBsNe, localDateToInstant } from "@/lib/dates";

export interface ProfileFormInitial {
  displayName: string;
  dailyGoalMinutes: number;
  examDate: string;
  targetSector: string;
}

/** Learner profile: name, daily goal, exam date (with BS shown alongside), employment sector. */
export function ProfileForm({ initial }: { initial: ProfileFormInitial }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfileAction, { status: "idle" });
  const [examDate, setExamDate] = useState(initial.examDate);
  const errors = state.status === "invalid" ? state.errors : {};
  const err = (field: keyof typeof errors) => (errors[field] ? ne.settings[errors[field]!] : undefined);
  const bs = examDate && isValidIsoDay(examDate) ? formatBsNe(localDateToInstant(examDate)) : null;

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="profile-name" label={ne.settings.profileName} hint={ne.settings.profileNameHint} error={err("displayName")}>
          <Input
            id="profile-name"
            name="displayName"
            defaultValue={initial.displayName}
            maxLength={60}
            autoComplete="given-name"
            aria-invalid={errors.displayName ? true : undefined}
            aria-describedby={describedBy("profile-name", { hint: true, error: errors.displayName })}
          />
        </Field>
        <Field id="profile-goal" label={ne.settings.profileGoal} hint={ne.settings.profileGoalHint} error={err("dailyGoalMinutes")}>
          <Input
            id="profile-goal"
            name="dailyGoalMinutes"
            type="number"
            inputMode="numeric"
            min={5}
            max={600}
            step={5}
            defaultValue={initial.dailyGoalMinutes}
            aria-invalid={errors.dailyGoalMinutes ? true : undefined}
            aria-describedby={describedBy("profile-goal", { hint: true, error: errors.dailyGoalMinutes })}
          />
        </Field>
        <Field
          id="profile-exam-date"
          label={ne.settings.profileExamDate}
          hint={
            <>
              {ne.settings.profileExamDateHint}
              {bs ? (
                <span className="mt-1 block font-medium text-ink" data-testid="exam-date-bs">
                  {fill(ne.settings.profileExamDateBs, { date: bs })}
                </span>
              ) : null}
            </>
          }
          error={err("examDate")}
        >
          <Input
            id="profile-exam-date"
            name="examDate"
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            aria-invalid={errors.examDate ? true : undefined}
            aria-describedby={describedBy("profile-exam-date", { hint: true, error: errors.examDate })}
          />
        </Field>
        <Field id="profile-sector" label={ne.settings.profileSector} error={err("targetSector")}>
          <Select
            id="profile-sector"
            name="targetSector"
            defaultValue={initial.targetSector}
            aria-invalid={errors.targetSector ? true : undefined}
            aria-describedby={describedBy("profile-sector", { error: errors.targetSector })}
          >
            <option value="">{ne.settings.sectorOther}</option>
            <option value="manufacturing">{ne.settings.sectorManufacturing}</option>
            <option value="agriculture">{ne.settings.sectorAgriculture}</option>
            <option value="construction">{ne.settings.sectorConstruction}</option>
          </Select>
        </Field>
      </div>
      <div className="flex flex-col items-start gap-3">
        <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
          <Save aria-hidden="true" />
          {pending ? ne.settings.profileSaving : ne.settings.profileSave}
        </Button>
        <div aria-live="polite" className="w-full">
          {state.status === "saved" ? (
            <Notice tone="success" role="status">
              {ne.settings.profileSaved}
            </Notice>
          ) : state.status === "failed" ? (
            <Notice tone="danger" role="alert">
              {ne.settings.errSaveFailed}
            </Notice>
          ) : null}
        </div>
      </div>
    </form>
  );
}
