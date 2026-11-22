/**
 * Per-browser appearance preferences (theme, motion). These are viewer conveniences, so they
 * live in localStorage; learner settings that must persist reliably go to the database later.
 * Every storage access is wrapped: private windows or blocked storage must never break the UI.
 */

export type ThemePreference = "system" | "light" | "dark";
export type MotionPreference = "system" | "reduce";
export type TextSizePreference = "normal" | "large" | "xlarge";

export const THEME_STORAGE_KEY = "eps.theme";
export const MOTION_STORAGE_KEY = "eps.motion";
export const TEXT_SIZE_STORAGE_KEY = "eps.textSize";
export const PREFERENCES_EVENT = "eps:preferences";

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the choice still applies to this page view.
  }
}

export function readThemePreference(): ThemePreference {
  const value = readStorage(THEME_STORAGE_KEY);
  return value === "light" || value === "dark" ? value : "system";
}

export function readMotionPreference(): MotionPreference {
  return readStorage(MOTION_STORAGE_KEY) === "reduce" ? "reduce" : "system";
}

export function readTextSizePreference(): TextSizePreference {
  const value = readStorage(TEXT_SIZE_STORAGE_KEY);
  return value === "large" || value === "xlarge" ? value : "normal";
}

/** The theme actually shown, resolving "system" via the OS preference. */
export function resolvedTheme(pref: ThemePreference = readThemePreference()): "light" | "dark" {
  if (pref !== "system") return pref;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function notify(): void {
  window.dispatchEvent(new Event(PREFERENCES_EVENT));
}

export function setThemePreference(pref: ThemePreference): void {
  writeStorage(THEME_STORAGE_KEY, pref === "system" ? null : pref);
  const root = document.documentElement;
  if (pref === "system") delete root.dataset.theme;
  else root.dataset.theme = pref;
  notify();
}

export function setMotionPreference(pref: MotionPreference): void {
  writeStorage(MOTION_STORAGE_KEY, pref === "system" ? null : pref);
  const root = document.documentElement;
  if (pref === "system") delete root.dataset.motion;
  else root.dataset.motion = pref;
  notify();
}

export function setTextSizePreference(pref: TextSizePreference): void {
  writeStorage(TEXT_SIZE_STORAGE_KEY, pref === "normal" ? null : pref);
  const root = document.documentElement;
  if (pref === "normal") delete root.dataset.textSize;
  else root.dataset.textSize = pref;
  notify();
}

/**
 * Inline script for <head>: applies saved preferences before first paint (no theme flash).
 * Kept dependency-free and tiny; keys must match the constants above.
 */
export const PREFERENCES_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,s=window.localStorage,t=s.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")d.dataset.theme=t;if(s.getItem("${MOTION_STORAGE_KEY}")==="reduce")d.dataset.motion="reduce";var z=s.getItem("${TEXT_SIZE_STORAGE_KEY}");if(z==="large"||z==="xlarge")d.dataset.textSize=z;}catch(e){}})();`;
