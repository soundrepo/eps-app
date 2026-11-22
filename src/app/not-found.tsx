import { Compass } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ne } from "@/i18n";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4 py-16">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <div aria-hidden="true" className="grid size-16 place-items-center rounded-2xl bg-accent-soft text-accent-soft-ink">
          <Compass className="size-8" />
        </div>
        <p aria-hidden="true" className="text-5xl font-bold text-accent/30">
          404
        </p>
        <h1 className="text-2xl font-bold">{ne.errors.notFoundTitle}</h1>
        <p className="text-ink-muted">{ne.errors.notFoundBody}</p>
        <Button asChild size="lg">
          <Link href="/">{ne.common.backHome}</Link>
        </Button>
      </div>
    </main>
  );
}
