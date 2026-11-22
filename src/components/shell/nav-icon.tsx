import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  House,
  Info,
  Library,
  Repeat2,
  Settings,
  type LucideProps,
} from "lucide-react";
import type { NavIconKey } from "@/config/navigation";

const ICONS = {
  home: House,
  study: BookOpen,
  revision: Repeat2,
  exam: ClipboardCheck,
  progress: BarChart3,
  studio: Library,
  settings: Settings,
  about: Info,
} as const satisfies Record<NavIconKey, unknown>;

export function NavIcon({ name, ...props }: { name: NavIconKey } & LucideProps) {
  const Icon = ICONS[name];
  return <Icon aria-hidden="true" {...props} />;
}
