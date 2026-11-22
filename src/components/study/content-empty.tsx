import { BookDashed } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { ne } from "@/i18n";

/** Shown when a study screen has no published content (e.g. after demo content is removed). */
export function ContentEmpty({ title }: { title: string }) {
  return (
    <EmptyState
      icon={<BookDashed />}
      title={title}
      action={
        <Button asChild variant="secondary">
          <Link href="/settings">{ne.common.goToSettings}</Link>
        </Button>
      }
    >
      {ne.common.emptyContentBody}
    </EmptyState>
  );
}
