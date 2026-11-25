import { romanize } from "es-hangul";
import type { ReactNode } from "react";
import { BookmarkButton } from "@/components/revision/bookmark-button";
import { Badge } from "@/components/ui/badge";
import { SourceBadge } from "@/components/ui/source-badge";
import type { VocabItemView } from "@/domain/views/content";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";

export interface VocabCardProps {
  item: VocabItemView;
  showRomanization?: boolean;
  /** Replaces the meaning (self-test mode), e.g. with a reveal button. */
  meaningSlot?: ReactNode;
  topicLabel?: string;
  className?: string;
  /** Hide the bookmark toggle (e.g. in previews). */
  noBookmark?: boolean;
}

/** One vocabulary entry: Hangul headword, optional romanization, Nepali meaning, example, source. */
export function VocabCard({ item, showRomanization = false, meaningSlot, topicLabel, className, noBookmark }: VocabCardProps) {
  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <h3 lang="ko" className="text-2xl font-bold tracking-tight">
            {item.hangul}
          </h3>
          {showRomanization ? (
            <p lang="ko-Latn" className="text-sm italic text-ink-muted">
              {romanize(item.hangul)}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-start gap-1">
          <div className="flex flex-col items-end gap-1">
            <Badge tone="accent">{ne.vocab.pos[item.partOfSpeech]}</Badge>
            {topicLabel ? <span className="text-xs text-ink-muted">{topicLabel}</span> : null}
          </div>
          {noBookmark ? null : <BookmarkButton type="vocabulary" id={item.id} initial={!!item.bookmarked} label={item.hangul} />}
        </div>
      </header>
      <div className="min-h-7 text-lg font-medium">{meaningSlot ?? item.meaningNe}</div>
      {item.exampleKo ? (
        <div className="rounded-[var(--radius-control)] bg-surface-sunken p-3 text-sm">
          <p className="mb-1 text-xs font-semibold text-ink-muted">{ne.vocab.example}</p>
          <p lang="ko" className="text-base">
            {item.exampleKo}
          </p>
          {item.exampleNe && !meaningSlot ? <p className="text-ink-muted">{item.exampleNe}</p> : null}
        </div>
      ) : null}
      <SourceBadge source={item.source} origin={item.origin} />
    </article>
  );
}
