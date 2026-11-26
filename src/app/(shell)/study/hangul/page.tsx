import { ArrowRight } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { HangulTools } from "@/components/hangul/hangul-tools";
import { PageHeader } from "@/components/shell/page-header";
import { StudyNav } from "@/components/study/study-nav";
import { buttonVariants } from "@/components/ui/button";
import { MixedText } from "@/components/ui/lang";
import { ne } from "@/i18n";

export const metadata: Metadata = { title: ne.hangul.title };

/** Static: the alphabet and tools need no learner data. */
export default function HangulPage() {
  return (
    <>
      <PageHeader
        title={ne.hangul.title}
        description={<MixedText text={ne.hangul.description} />}
        actions={
          <Link href={"/study/pronunciation" as Route} className={buttonVariants({ variant: "outline" })}>
            {ne.hangul.openPronunciation}
            <ArrowRight aria-hidden="true" />
          </Link>
        }
      />
      <StudyNav />
      <HangulTools />
    </>
  );
}
