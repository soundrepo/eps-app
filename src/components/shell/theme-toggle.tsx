"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ne } from "@/i18n";
import { PREFERENCES_EVENT, resolvedTheme, setThemePreference } from "@/lib/preferences";

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(PREFERENCES_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(PREFERENCES_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
}

/** Quick light/dark switch. "System" is available in Settings → Appearance. */
export function ThemeToggle({ className }: { className?: string }) {
  // Server snapshot is null: the icon renders only once the real theme is known (no mismatch).
  const theme = useSyncExternalStore(subscribe, () => resolvedTheme(), () => null);
  const next = theme === "dark" ? "light" : "dark";
  const label = theme === "dark" ? ne.theme.toLight : ne.theme.toDark;

  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label={label}
      title={label}
      onClick={() => setThemePreference(next)}
    >
      {theme === "dark" ? <Sun aria-hidden="true" /> : theme === "light" ? <Moon aria-hidden="true" /> : null}
    </Button>
  );
}
