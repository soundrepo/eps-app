import { ArrowLeft, Terminal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shell/page-header";
import { PdfImportForm } from "@/components/studio/pdf-import-form";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ne } from "@/i18n";

export const metadata: Metadata = { title: ne.sources.importTitle };

const backLinkClass =
  "inline-flex min-h-10 w-fit items-center gap-2 rounded-lg px-2 text-sm font-medium text-accent hover:bg-surface-sunken";

export default function ImportSourcePage() {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/studio" className={backLinkClass}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {ne.sources.backToStudio}
      </Link>
      <PageHeader title={ne.sources.importTitle} description={ne.sources.importDescription} className="mb-0" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card aria-label={ne.sources.importTitle}>
          <PdfImportForm />
        </Card>
        <Card aria-labelledby="cli-title" className="self-start">
          <CardHeader>
            <CardTitle id="cli-title" className="flex items-center gap-2 text-lg">
              <Terminal aria-hidden="true" className="size-5 text-accent" />
              {ne.sources.cliTitle}
            </CardTitle>
            <CardDescription>{ne.sources.cliBody}</CardDescription>
          </CardHeader>
          <pre className="whitespace-pre-wrap break-all rounded-[var(--radius-control)] bg-surface-sunken p-3 text-sm">
            <code>npm run import:pdf -- &quot;D:\path\book.pdf&quot; --title &quot;…&quot; --permission permitted</code>
          </pre>
        </Card>
      </div>
    </div>
  );
}
