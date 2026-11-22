"use client";

import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";
import { useEffect } from "react";
import { ne } from "@/i18n";
import { PREFERENCES_BOOT_SCRIPT } from "@/lib/preferences";

/** Last-resort error UI when the root layout itself fails. Renders its own document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ne" suppressHydrationWarning>
      <head>
        <title>{ne.errors.errorTitle}</title>
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_BOOT_SCRIPT }} />
      </head>
      <body className="grid min-h-dvh place-items-center px-4">
        <main className="flex max-w-md flex-col items-center gap-4 text-center">
          <h1 className="text-2xl font-bold">{ne.errors.errorTitle}</h1>
          <p className="text-ink-muted">{ne.errors.globalErrorBody}</p>
          <button
            type="button"
            onClick={() => retry()}
            className="min-h-11 rounded-xl bg-accent px-5 font-medium text-accent-ink"
          >
            {ne.common.retry}
          </button>
        </main>
      </body>
    </html>
  );
}
