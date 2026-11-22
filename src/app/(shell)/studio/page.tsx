import type { Metadata } from "next";
import { ComingSoon } from "@/components/shell/coming-soon";
import { ne } from "@/i18n";

const copy = ne.sections.studio;

export const metadata: Metadata = { title: copy.title };

export default function StudioPage() {
  return (
    <ComingSoon
      title={copy.title}
      description={copy.description}
      features={copy.features}
      action={copy.action}
      reason={copy.reason}
      phase={4}
    />
  );
}
