import { BookMarked, FlaskConical, PenLine } from "lucide-react";
import type { ContentOrigin, SourceRefView } from "@/domain/views/content";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";

/**
 * Where a piece of content comes from: textbook + page when it has a source reference (Phase 6
 * links it to the PDF viewer); otherwise an honest note that it is demo or original material.
 */
export function SourceBadge({
  source,
  origin,
  className,
}: {
  source: SourceRefView | null;
  origin: ContentOrigin;
  className?: string;
}) {
  const base = cn("inline-flex items-center gap-1.5 text-xs text-ink-muted", className);
  if (source) {
    const page = source.pageTo && source.pageTo !== source.pageFrom ? `${source.pageFrom}–${source.pageTo}` : source.pageFrom;
    return (
      <p className={base}>
        <BookMarked aria-hidden="true" className="size-3.5" />
        <span className="font-medium">{ne.common.sourceLabel}:</span>
        {fill(ne.common.sourcePage, { title: source.documentTitle, page })}
      </p>
    );
  }
  if (origin === "demo") {
    return (
      <p className={base}>
        <FlaskConical aria-hidden="true" className="size-3.5" />
        {ne.common.sourceDemo}
      </p>
    );
  }
  if (origin === "manual_original") {
    return (
      <p className={base}>
        <PenLine aria-hidden="true" className="size-3.5" />
        {ne.common.sourceOriginal}
      </p>
    );
  }
  return null;
}
