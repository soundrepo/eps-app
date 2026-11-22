import { BookMarked, FlaskConical } from "lucide-react";
import type { SourceRefView } from "@/domain/views/content";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";

/**
 * Where a piece of content comes from. Real content shows book + page (Phase 6 links it to the
 * PDF viewer); demo content says plainly that it is not from the textbook.
 */
export function SourceBadge({ source, className }: { source: SourceRefView | null; className?: string }) {
  if (!source) {
    return (
      <p className={cn("inline-flex items-center gap-1.5 text-xs text-ink-muted", className)}>
        <FlaskConical aria-hidden="true" className="size-3.5" />
        {ne.common.sourceDemo}
      </p>
    );
  }
  const page = source.pageTo && source.pageTo !== source.pageFrom ? `${source.pageFrom}–${source.pageTo}` : source.pageFrom;
  return (
    <p className={cn("inline-flex items-center gap-1.5 text-xs text-ink-muted", className)}>
      <BookMarked aria-hidden="true" className="size-3.5" />
      <span className="font-medium">{ne.common.sourceLabel}:</span>
      {fill(ne.common.sourcePage, { title: source.documentTitle, page })}
    </p>
  );
}
