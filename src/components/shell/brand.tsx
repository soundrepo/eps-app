import Link from "next/link";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";

/** App mark + name. The mark is decorative; the link's name is the app name. */
export function Brand({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group flex items-center gap-3 rounded-xl", className)}>
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-xl bg-accent text-accent-ink shadow-[var(--shadow-card)] transition-transform group-hover:-rotate-3"
      >
        <span lang="ko" className="text-lg font-bold leading-none">
          한
        </span>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="font-semibold text-ink">{ne.app.name}</span>
        <span className="text-xs text-ink-muted">{ne.app.medium}</span>
      </span>
    </Link>
  );
}
