import { ExternalLink, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { RoadmapCard } from "@/components/about/roadmap-card";
import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Ko } from "@/components/ui/lang";
import { Notice } from "@/components/ui/notice";
import { OFFICIAL_LINKS } from "@/config/links";
import { fill, ne } from "@/i18n";
import { formatDualDateNe } from "@/lib/dates";

export const metadata: Metadata = { title: ne.about.title };

/** Interpret a config "YYYY-MM-DD" as midday Nepal time so it never shifts a day. */
function nepalDay(isoDay: string): Date {
  return new Date(`${isoDay}T12:00:00+05:45`);
}

export default function AboutPage() {
  return (
    <>
      <PageHeader title={ne.about.title} />
      <div className="flex flex-col gap-6">
        <Notice tone="info" title={ne.about.independenceTitle}>
          <p>{ne.about.independenceBody}</p>
          <p className="mt-1 text-xs">
            {ne.about.hrdkFullName} <Ko>한국산업인력공단</Ko>
          </p>
        </Notice>

        <Card aria-labelledby="links-title">
          <CardHeader>
            <CardTitle id="links-title">{ne.about.linksTitle}</CardTitle>
            <CardDescription>{ne.about.linksBody}</CardDescription>
          </CardHeader>
          <ul className="flex flex-col divide-y divide-line">
            {OFFICIAL_LINKS.map((link) => (
              <li key={link.id} className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-accent underline-offset-4 hover:underline"
                  >
                    {link.labelNe}
                    <ExternalLink aria-hidden="true" className="size-4" />
                    <span className="sr-only">{ne.common.opensInNewTab}</span>
                  </a>
                  <Badge tone={link.owner === "nepal_eps" ? "warm" : "accent"}>
                    {link.owner === "nepal_eps" ? ne.about.ownerNepal : ne.about.ownerHrdk}
                  </Badge>
                </div>
                <p className="text-sm text-ink-muted">{link.descriptionNe}</p>
                <p className="text-xs text-ink-subtle">
                  {link.lastCheckedOn
                    ? fill(ne.common.lastChecked, { date: formatDualDateNe(nepalDay(link.lastCheckedOn)) })
                    : ne.common.notChecked}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card aria-labelledby="textbook-title">
            <CardHeader>
              <CardTitle id="textbook-title">{ne.about.textbookTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <p lang="ko" className="font-medium">
                고용허가제 한국어능력시험(EPS-TOPIK) NEW 한국어 표준교재 1
              </p>
              <p className="text-ink-muted">{ne.about.textbookBody}</p>
            </CardContent>
          </Card>
          <Card aria-labelledby="privacy-title">
            <CardHeader>
              <CardTitle id="privacy-title" className="flex items-center gap-2">
                <ShieldCheck aria-hidden="true" className="size-5 text-success" />
                {ne.about.privacyTitle}
              </CardTitle>
            </CardHeader>
            <p className="text-ink-muted">{ne.about.privacyBody}</p>
          </Card>
        </div>
        <RoadmapCard />
      </div>
    </>
  );
}
