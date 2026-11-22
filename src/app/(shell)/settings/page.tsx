import { DatabaseBackup } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { HealthStatus } from "@/components/settings/health-status";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DisabledAction } from "@/components/ui/disabled-action";
import { Skeleton } from "@/components/ui/states";
import { fill, ne } from "@/i18n";
import { getSystemHealth } from "@/server/services/health";

export const metadata: Metadata = { title: ne.settings.title };

async function SystemHealth() {
  await connection();
  return <HealthStatus report={getSystemHealth()} />;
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

        <Card aria-labelledby="backup-title">
          <CardHeader>
            <CardTitle id="backup-title">{ne.settings.backupTitle}</CardTitle>
            <CardDescription>{ne.settings.backupBody}</CardDescription>
          </CardHeader>
          <DisabledAction
            variant="outline"
            icon={<DatabaseBackup aria-hidden="true" />}
            badge={fill(ne.common.comingInPhase, { n: 3 })}
            reason={ne.settings.backupReason}
          >
            {ne.settings.backupAction}
          </DisabledAction>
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
