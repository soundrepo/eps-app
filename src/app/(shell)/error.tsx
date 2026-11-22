"use client";

import { RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/states";
import { fill, ne } from "@/i18n";

export default function SectionError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorState
      title={ne.errors.errorTitle}
      code={digest ? fill(ne.errors.errorCode, { code: digest }) : undefined}
      action={
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => retry()}>
            <RotateCcw aria-hidden="true" />
            {ne.common.retry}
          </Button>
          <Button asChild variant="outline">
            <Link href="/">{ne.common.backHome}</Link>
          </Button>
        </div>
      }
    >
      {ne.errors.errorBody}
    </ErrorState>
  );
}
