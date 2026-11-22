import { BookOpenText, Headphones } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { presetTotals, type ExamPreset } from "@/config/exam-presets";
import { fill, ne } from "@/i18n";
import { formatDualDateNe } from "@/lib/dates";
import { formatHundredthsNe } from "@/lib/numbers";

const sectionMeta = {
  reading: { label: ne.exam.sectionReading, Icon: BookOpenText },
  listening: { label: ne.exam.sectionListening, Icon: Headphones },
} as const;

/** The configured exam composition, read from the preset (never hard-coded in the UI). */
export function ExamFormatCard({ preset, title = ne.home.examFormatTitle }: { preset: ExamPreset; title?: string }) {
  const totals = presetTotals(preset);
  const checkedOn = formatDualDateNe(new Date(`${preset.verification.checkedOn}T12:00:00+05:45`));
  const perQuestion = preset.sections[0]?.pointsPerQuestion ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>
          {fill(ne.exam.totals, {
            questions: totals.questions,
            marks: totals.points / 100,
            minutes: totals.durationSec / 60,
          })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2.5">
          {preset.sections.map((s) => {
            const { label, Icon } = sectionMeta[s.section];
            return (
              <li key={s.section} className="flex items-center gap-3 rounded-[var(--radius-control)] bg-surface-sunken p-3">
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-soft-ink">
                  <Icon className="size-5" />
                </span>
                <span className="flex flex-col">
                  <span className="font-semibold">{label}</span>
                  <span className="text-sm text-ink-muted">
                    {fill(ne.exam.totals, {
                      questions: s.questionCount,
                      marks: (s.questionCount * s.pointsPerQuestion) / 100,
                      minutes: s.durationSec / 60,
                    })}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
          <li>{fill(ne.exam.perQuestion, { marks: formatHundredthsNe(perQuestion) })}</li>
          <li>{fill(ne.exam.options, { n: preset.optionsPerQuestion })}</li>
          {preset.sections.length > 1 ? <li>{ne.exam.order}</li> : null}
          <li>{preset.presentation === "ubt" ? ne.exam.presentationUbt : ne.exam.presentationCbt}</li>
        </ul>
        <p className="text-xs text-ink-subtle">{fill(ne.exam.verified, { date: checkedOn })}</p>
      </CardContent>
    </Card>
  );
}
