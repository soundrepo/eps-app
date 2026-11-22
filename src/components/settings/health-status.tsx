import { CheckCircle2, CircleAlert, Database, HardDrive } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Notice } from "@/components/ui/notice";
import { fill, ne } from "@/i18n";
import { formatDualDateNe, formatTimeNe } from "@/lib/dates";
import { cn } from "@/lib/cn";
import type { HealthReport } from "@/domain/system/health";

function Row({ ok, children }: { ok: boolean; children: ReactNode }) {
  const Icon = ok ? CheckCircle2 : CircleAlert;
  return (
    <li className="flex items-start gap-2">
      <Icon aria-hidden="true" className={cn("mt-1 size-4 shrink-0", ok ? "text-success" : "text-danger")} />
      <span>
        {children}
        <span className="sr-only"> — {ok ? ne.health.ok : ne.health.problem}</span>
      </span>
    </li>
  );
}

function Group({ icon, title, ok, children }: { icon: ReactNode; title: string; ok: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-control)] bg-surface-sunken p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold">
          <span aria-hidden="true" className="text-ink-muted [&_svg]:size-5">{icon}</span>
          {title}
        </h3>
        <Badge tone={ok ? "success" : "danger"}>{ok ? ne.health.ok : ne.health.problem}</Badge>
      </div>
      <ul className="flex flex-col gap-1.5 text-sm text-ink-muted">{children}</ul>
    </div>
  );
}

export function HealthStatus({ report }: { report: HealthReport }) {
  const { database: db, storage } = report;
  return (
    <div className="flex flex-col gap-4" data-testid="health-status" data-ok={report.ok ? "true" : "false"}>
      <div className="grid gap-4 md:grid-cols-2">
        <Group icon={<Database />} title={ne.health.database} ok={db.ok}>
          {db.sqliteVersion ? <Row ok>{fill(ne.health.sqlite, { version: db.sqliteVersion })}</Row> : null}
          <Row ok={db.walMode}>{ne.health.wal}</Row>
          <Row ok={db.foreignKeys}>{ne.health.foreignKeys}</Row>
          <Row ok={db.fts5}>{ne.health.fts}</Row>
          <Row ok={db.migrationsApplied > 0}>{fill(ne.health.migrations, { count: db.migrationsApplied })}</Row>
        </Group>
        <Group icon={<HardDrive />} title={ne.health.storage} ok={storage.ok}>
          <Row ok={storage.writable}>{storage.writable ? ne.health.writable : ne.health.notWritable}</Row>
        </Group>
      </div>
      {storage.inSyncedFolder ? <Notice tone="warning">{ne.health.syncedWarning}</Notice> : null}
      {db.error ? <Notice tone="danger">{ne.health.unavailable}</Notice> : null}
      <p className="text-xs text-ink-subtle">
        {fill(ne.health.checkedAt, {
          time: `${formatDualDateNe(report.checkedAt)}, ${formatTimeNe(report.checkedAt)}`,
        })}
      </p>
    </div>
  );
}
