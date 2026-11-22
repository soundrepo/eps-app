import { useId } from "react";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { fill, ne } from "@/i18n";
import { Info } from "lucide-react";

/** Reason line shared by every control in a not-yet-available settings group. */
function PendingReason({ id, text, phase }: { id: string; text: string; phase: number }) {
  return (
    <p id={id} className="flex items-start gap-2 rounded-[var(--radius-control)] bg-surface-sunken p-3 text-sm text-ink-muted">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>
        <Badge tone="warm" className="mr-2">
          {fill(ne.common.comingInPhase, { n: phase })}
        </Badge>
        {text}
      </span>
    </p>
  );
}

/**
 * Profile form, shown so the design can be reviewed, but disabled until learner data is stored
 * in the database (Phase 3). Every control points at the visible reason.
 */
export function ProfileSettings() {
  const reasonId = useId();
  return (
    <div className="flex flex-col gap-5">
      <PendingReason id={reasonId} text={ne.settings.profileReason} phase={3} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field id="profile-name" label={ne.settings.profileName}>
          <Input id="profile-name" disabled aria-describedby={reasonId} />
        </Field>
        <Field id="profile-goal" label={ne.settings.profileGoal}>
          <Input id="profile-goal" type="number" inputMode="numeric" disabled aria-describedby={reasonId} defaultValue={20} />
        </Field>
        <Field id="profile-exam-date" label={ne.settings.profileExamDate}>
          <Input id="profile-exam-date" type="date" disabled aria-describedby={reasonId} />
        </Field>
        <Field id="profile-sector" label={ne.settings.profileSector}>
          <Select id="profile-sector" disabled aria-describedby={reasonId} defaultValue="other">
            <option value="manufacturing">{ne.settings.sectorManufacturing}</option>
            <option value="agriculture">{ne.settings.sectorAgriculture}</option>
            <option value="construction">{ne.settings.sectorConstruction}</option>
            <option value="other">{ne.settings.sectorOther}</option>
          </Select>
        </Field>
      </div>
    </div>
  );
}

/** Study defaults (translation, romanization) — disabled until stored per learner. */
export function StudySettings() {
  const reasonId = useId();
  return (
    <div className="flex flex-col gap-4">
      <PendingReason id={reasonId} text={ne.settings.studyReason} phase={3} />
      <label className="flex items-center gap-3 text-ink-muted">
        <Checkbox disabled defaultChecked aria-describedby={reasonId} />
        {ne.settings.studyTranslation}
      </label>
      <label className="flex items-center gap-3 text-ink-muted">
        <Checkbox disabled aria-describedby={reasonId} />
        {ne.settings.studyRomanization}
      </label>
    </div>
  );
}
