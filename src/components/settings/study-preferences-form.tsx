"use client";

import { Save } from "lucide-react";
import { useActionState } from "react";
import { saveStudyPreferencesAction, type FormState } from "@/app/(shell)/settings/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/form";
import { Notice } from "@/components/ui/notice";
import { ne } from "@/i18n";

/** Study-mode defaults used by the dictionary, grammar, dialogues and lessons. */
export function StudyPreferencesForm({ initial }: { initial: { translationDefault: boolean; romanization: boolean } }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveStudyPreferencesAction, { status: "idle" });
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex min-h-11 items-center gap-3">
        <Checkbox name="translationDefault" defaultChecked={initial.translationDefault} />
        {ne.settings.studyTranslation}
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <Checkbox name="romanization" defaultChecked={initial.romanization} />
        {ne.settings.studyRomanization}
      </label>
      <div className="flex flex-col items-start gap-3">
        <Button type="submit" variant="outline" disabled={pending} aria-busy={pending || undefined}>
          <Save aria-hidden="true" />
          {ne.settings.studySave}
        </Button>
        <div aria-live="polite" className="w-full">
          {state.status === "saved" ? (
            <Notice tone="success" role="status">
              {ne.settings.studySaved}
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
