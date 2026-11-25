"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { AudioPlayer } from "@/components/ui/audio-player";
import { DisabledAction } from "@/components/ui/disabled-action";
import { SourceBadge } from "@/components/ui/source-badge";
import { ToggleChip } from "@/components/ui/toggle";
import type { DialogueView } from "@/domain/views/content";
import { fill, ne } from "@/i18n";
import { cn } from "@/lib/cn";

/**
 * Dialogue study: speaker-labelled Korean lines with a Nepali translation that can be hidden for
 * self-testing. Audio plays only on an explicit tap; until official audio is imported the play
 * control is shown as unavailable with its reason.
 */
export function DialogueStudy({
  dialogue,
  headingLevel = 2,
  initialTranslation = true,
}: {
  dialogue: DialogueView;
  headingLevel?: 2 | 3;
  initialTranslation?: boolean;
}) {
  const [showTranslation, setShowTranslation] = useState(initialTranslation);
  const speakers = [...new Set(dialogue.lines.map((l) => l.speaker))];
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <article className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <Heading lang="ko" className="text-2xl font-bold tracking-tight">
            {dialogue.titleKo}
          </Heading>
          <p className="text-ink-muted">{dialogue.titleNe}</p>
          <p className="text-sm">
            <span className="font-medium">{ne.listening.context}:</span> {dialogue.contextNe}
          </p>
        </div>
        <ToggleChip pressed={showTranslation} onPressedChange={setShowTranslation} className="self-start">
          {ne.common.translationToggle}
        </ToggleChip>
      </header>

      {dialogue.audioId === null ? (
        <DisabledAction variant="secondary" icon={<Play aria-hidden="true" />} reason={ne.common.audioReason}>
          {ne.common.audioPlay}
        </DisabledAction>
      ) : (
        <AudioPlayer src={`/api/media/${dialogue.audioId}`} label={`${ne.common.audioPlay}: ${dialogue.titleNe || dialogue.titleKo}`} />
      )}

      <ol className="flex flex-col gap-3" aria-label={fill(ne.listening.lines, { n: dialogue.lines.length })}>
        {dialogue.lines.map((line) => {
          const index = speakers.indexOf(line.speaker);
          return (
            <li key={line.id} className={cn("flex gap-3", index % 2 === 1 && "sm:flex-row-reverse sm:text-right")}>
              <span
                aria-hidden="true"
                lang="ko"
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold",
                  index % 2 === 0 ? "bg-accent-soft text-accent-soft-ink" : "bg-warm-soft text-warm-soft-ink",
                )}
              >
                {line.speaker.slice(0, 1)}
              </span>
              <div
                className={cn(
                  "flex max-w-[36rem] flex-col gap-1 rounded-2xl px-4 py-3",
                  index % 2 === 0 ? "rounded-tl-sm bg-surface-sunken" : "rounded-tr-sm bg-accent-soft/60",
                )}
              >
                <p lang="ko" className="text-xs font-semibold text-ink-muted">
                  {line.speaker}
                </p>
                <p lang="ko" className="text-lg leading-relaxed">
                  {line.ko}
                </p>
                {showTranslation ? <p className="text-sm text-ink-muted">{line.ne}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
      <SourceBadge source={dialogue.source} origin={dialogue.origin} />
    </article>
  );
}
