import type { Route } from "next";
import { ne } from "@/i18n";

/**
 * App navigation. `primary` items appear in the mobile bottom bar and at the top of the desktop
 * sidebar; `secondary` items live in the "More" menu on mobile and lower in the sidebar.
 * Icons are referenced by key so this config stays free of React imports.
 */
export type NavIconKey = "home" | "study" | "revision" | "exam" | "progress" | "studio" | "settings" | "about";

export interface NavItem {
  key: NavIconKey;
  href: Route;
  label: string;
  group: "primary" | "secondary";
}

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "home", href: "/", label: ne.nav.home, group: "primary" },
  { key: "study", href: "/study", label: ne.nav.study, group: "primary" },
  { key: "revision", href: "/revision", label: ne.nav.revision, group: "primary" },
  { key: "exam", href: "/exam", label: ne.nav.exam, group: "primary" },
  { key: "progress", href: "/progress", label: ne.nav.progress, group: "primary" },
  { key: "studio", href: "/studio", label: ne.nav.studio, group: "secondary" },
  { key: "settings", href: "/settings", label: ne.nav.settings, group: "secondary" },
  { key: "about", href: "/about", label: ne.nav.about, group: "secondary" },
];

/** Whether `href` is the active section for `pathname` ("/" only matches exactly). */
export function isActiveHref(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
