"use client";

import { Monitor, Moon, RotateCcw, Sun } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { RadioCards, type RadioCardOption } from "@/components/ui/radio-cards";
import { SwitchField } from "@/components/ui/switch";
import { ne } from "@/i18n";
import {
  PREFERENCES_EVENT,
  readMotionPreference,
  readThemePreference,
  setMotionPreference,
  setThemePreference,
  type ThemePreference,
} from "@/lib/preferences";

function subscribe(onChange: () => void) {
  window.addEventListener(PREFERENCES_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PREFERENCES_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const THEME_OPTIONS: readonly RadioCardOption<ThemePreference>[] = [
  { value: "system", label: ne.settings.themeSystem, hint: ne.settings.themeSystemHint, icon: <Monitor /> },
  { value: "light", label: ne.settings.themeLight, hint: ne.settings.themeLightHint, icon: <Sun /> },
  { value: "dark", label: ne.settings.themeDark, hint: ne.settings.themeDarkHint, icon: <Moon /> },
];

/** Theme + motion preferences, stored per browser and applied instantly. */
export function AppearanceSettings() {
  const theme = useSyncExternalStore(subscribe, readThemePreference, () => "system" as const);
  const motion = useSyncExternalStore(subscribe, readMotionPreference, () => "system" as const);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-medium">{ne.settings.themeLabel}</legend>
        <RadioCards
          label={ne.settings.themeLabel}
          value={theme}
          onValueChange={(v) => {
            setMessage(null);
            setThemePreference(v);
          }}
          options={THEME_OPTIONS}
        />
      </fieldset>

      <SwitchField
        label={ne.settings.reduceMotion}
        hint={ne.settings.reduceMotionHint}
        checked={motion === "reduce"}
        onCheckedChange={(checked) => {
          setMessage(null);
          setMotionPreference(checked ? "reduce" : "system");
        }}
      />

      <div className="flex flex-col items-start gap-3 border-t border-line pt-5">
        <ConfirmDialog
          trigger={
            <Button variant="outline">
              <RotateCcw aria-hidden="true" />
              {ne.settings.reset}
            </Button>
          }
          title={ne.settings.resetTitle}
          description={ne.settings.resetBody}
          confirmLabel={ne.settings.resetConfirm}
          onConfirm={() => {
            setThemePreference("system");
            setMotionPreference("system");
            setMessage(ne.settings.resetDone);
          }}
        />
        <div aria-live="polite" className="w-full">
          {message ? (
            <Notice tone="success" role="status">
              {message}
            </Notice>
          ) : null}
        </div>
      </div>
    </div>
  );
}
