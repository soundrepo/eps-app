import type { ReactNode } from "react";
import { OfflineIndicator } from "@/components/pwa/offline";
import { QueueFlusher } from "@/components/pwa/write-queue";
import { ne } from "@/i18n";
import { BottomNav } from "./bottom-nav";
import { SideNav } from "./side-nav";
import { TopBar } from "./top-bar";

/**
 * Main application frame. Desktop (lg+): sticky sidebar + content. Mobile: top bar, content,
 * bottom tab bar. Focus layouts (exam attempt, review sessions) will not use this shell.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-[60] rounded-lg bg-accent px-4 py-2 font-medium text-accent-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {ne.app.skipToContent}
      </a>
      <SideNav className="hidden lg:flex" />
      <div className="flex min-h-dvh min-w-0 flex-col">
        <TopBar className="lg:hidden" />
        <OfflineIndicator />
        <QueueFlusher />
        <main id="main" tabIndex={-1} className="flex-1 px-4 pb-28 pt-6 outline-none sm:px-6 lg:px-10 lg:pb-14 lg:pt-10">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
        <footer className="px-4 pb-24 text-center text-xs text-ink-subtle sm:px-6 lg:hidden">
          {ne.app.footerDisclaimer}
        </footer>
      </div>
      <BottomNav className="lg:hidden" />
    </div>
  );
}
