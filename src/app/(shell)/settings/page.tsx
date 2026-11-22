import { SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExamFormatCard } from "@/components/exam/exam-format-card";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { BackupPanel } from "@/components/settings/backup-panel";
import { DemoContentPanel } from "@/components/settings/demo-content-panel";
import { HealthStatus } from "@/components/settings/health-status";
import { ProfileForm } from "@/components/settings/profile-form";
import { StudyPreferencesForm } from "@/components/settings/study-preferences-form";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DisabledAction } from "@/components/ui/disabled-action";
import { Skeleton } from "@/components/ui/states";
import { DEFAULT_EXAM_PRESET_KEY, getExamPreset } from "@/config/exam-presets";
import { fill, ne } from "@/i18n";
import { getSystemHealth } from "@/server/services/health";
import { getSettingsView } from "@/server/views";

export const metadata: Metadata = { title: ne.settings.title };

async function SystemHealth() {
  await connection();
  return <HealthStatus report={getSystemHealth()} />;
}

/** The database-backed settings cards: profile, study defaults, demo content, backup. */
async function LearnerSettings() {
  await connection();
  const view = getSettingsView();
  return (
    <>
      <Card aria-labelledby="profile-title">
        <CardHeader>
          <CardTitle id="profile-title">{ne.settings.profileTitle}</CardTitle>
          <CardDescription>{ne.settings.profileBody}</CardDescription>
        </CardHeader>
        <ProfileForm initial={view.profile} />
      </Card>

      <Card aria-labelledby="study-settings-title">
        <CardHeader>
          <CardTitle id="study-settings-title">{ne.settings.studyTitle}</CardTitle>
          <CardDescription>{ne.settings.studyBody}</CardDescription>
        </CardHeader>
        <StudyPreferencesForm initial={view.studyPreferences} />
      </Card>

      <Card aria-labelledby="demo-title">
        <CardHeader>
          <CardTitle id="demo-title">{ne.settings.demoTitle}</CardTitle>
          <CardDescription>{ne.settings.demoBody}</CardDescription>
        </CardHeader>
        <DemoContentPanel counts={view.demoCounts} />
      </Card>

      <Card aria-labelledby="backup-title">
        <CardHeader>
          <CardTitle id="backup-title">{ne.settings.backupTitle}</CardTitle>
          <CardDescription>{ne.settings.backupBody}</CardDescription>
        </CardHeader>
        <BackupPanel lastBackupAt={view.lastBackupAt} />
      </Card>
    </>
  );
}

function ExamRules() {
  const preset = getExamPreset(DEFAULT_EXAM_PRESET_KEY);
  const r = preset.rules;
  const yesNo = (v: boolean) => (v ? ne.settings.yes : ne.settings.no);
  const rows: [string, string][] = [
    [ne.settings.ruleBackNav, yesNo(r.allowBackNav)],
    [ne.settings.ruleSectionReturn, yesNo(r.allowSectionReturn)],
    [ne.settings.rulePalette, yesNo(r.showPalette)],
    [
      ne.settings.rulePlayLimit,
      r.listeningPlayLimit === 0 ? ne.settings.ruleUnlimited : fill(ne.settings.rulePlayLimitValue, { n: r.listeningPlayLimit }),
    ],
    [ne.settings.ruleAutoSubmit, yesNo(r.autoSubmitOnExpiry)],
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ExamFormatCard preset={preset} />
      <div className="flex flex-col gap-4">
        <dl className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
          {rows.map(([term, value]) => (
            <div key={term} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
              <dt className="text-ink-muted">{term}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <DisabledAction variant="outline" size="sm" icon={<SlidersHorizontal aria-hidden="true" />} reason={ne.settings.examEditReason}>
          {ne.settings.examEditAction}
        </DisabledAction>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title={ne.settings.title} description={ne.settings.description} />
      <div className="flex flex-col gap-6">
        <Card aria-labelledby="appearance-title">
          <CardHeader>
            <CardTitle id="appearance-title">{ne.settings.appearanceTitle}</CardTitle>
            <CardDescription>{ne.settings.appearanceBody}</CardDescription>
          </CardHeader>
          <AppearanceSettings />
        </Card>

        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <LearnerSettings />
        </Suspense>

        <Card aria-labelledby="exam-settings-title">
          <CardHeader>
            <CardTitle id="exam-settings-title">{ne.settings.examTitle}</CardTitle>
            <CardDescription>{ne.settings.examBody}</CardDescription>
          </CardHeader>
          <ExamRules />
        </Card>

        <Card aria-labelledby="health-title">
          <CardHeader>
            <CardTitle id="health-title">{ne.health.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-40 w-full" />}>
              <SystemHealth />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
