"use client";

import { Play } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { ne } from "@/i18n";

type StartInput = { kind: string; lessonId?: string; count?: number };
type StartOutcome = { ok: false; error: "not_ready" | "invalid" | "failed" } | undefined | void;

const errorText = (e: string) => (e === "not_ready" ? ne.exam.reasonBank : ne.sources.errFailed);

/** Starts (or resumes) a test via the Server Action, which redirects to the exam screen. */
export function StartTestButton({ input, onStart, variant = "primary", label = ne.exam.start }: { input: StartInput; onStart: (input: StartInput) => Promise<StartOutcome>; variant?: "primary" | "outline"; label?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-auto flex flex-col items-start gap-2">
      <Button
        type="button"
        variant={variant}
        disabled={pending}
        aria-busy={pending || undefined}
        onClick={() =>
          start(async () => {
            const res = await onStart(input);
            if (res && !res.ok) setError(errorText(res.error));
          })
        }
      >
        <Play aria-hidden="true" />
        {label}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Lesson practice: choose a lesson that has published questions, then start. */
export function LessonPracticeStart({ lessons, onStart }: { lessons: { id: string; titleKo: string; titleNe: string; questions: number }[]; onStart: (input: StartInput) => Promise<StartOutcome> }) {
  const [lessonId, setLessonId] = useState(lessons[0]?.id ?? "");
  return (
    <div className="mt-auto flex flex-col gap-3">
      <Field id="practice-lesson" label={ne.exam.lessonLabel}>
        <Select id="practice-lesson" value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
          {lessons.map((l) => (
            <option key={l.id} value={l.id}>
              {`${l.titleNe || l.titleKo} (${l.questions})`}
            </option>
          ))}
        </Select>
      </Field>
      <StartTestButton input={{ kind: "topic", lessonId, count: 20 }} onStart={onStart} variant="outline" />
    </div>
  );
}
