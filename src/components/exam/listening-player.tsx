"use client";

import { Headphones, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { fill, ne } from "@/i18n";

type AudioEvent = (event: "play" | "error") => Promise<{ allowed: boolean; plays: number; limit: number }>;

/**
 * UBT-style listening control: one Play button, no seek bar. Each play is granted by the server
 * (which enforces the preset's play limit); a play that fails to load is refunded and can be
 * retried. Nothing starts until the learner presses Play.
 */
export function ListeningPlayer({
  src,
  startMs,
  endMs,
  initialPlays,
  limit,
  disabled,
  onEvent,
}: {
  src: string;
  startMs: number | null;
  endMs: number | null;
  initialPlays: number;
  limit: number;
  disabled?: boolean;
  onEvent: AudioEvent;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [plays, setPlays] = useState(initialPlays);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const remaining = limit > 0 ? Math.max(0, limit - plays) : null;
  const exhausted = remaining === 0;

  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);

  async function play() {
    const audio = audioRef.current;
    if (!audio || state === "playing" || state === "loading" || exhausted) return;
    setState("loading");
    const grant = await onEvent("play");
    setPlays(grant.plays);
    if (!grant.allowed) {
      setState("idle");
      return;
    }
    try {
      audio.currentTime = (startMs ?? 0) / 1000;
      await audio.play();
      setState("playing");
    } catch {
      const refund = await onEvent("error");
      setPlays(refund.plays);
      setState("error");
    }
  }

  const label = state === "playing" ? ne.runner.audioPlaying : exhausted ? ne.runner.audioDone : state === "error" ? ne.runner.audioRetry : ne.runner.audioPlay;
  const statusId = `${src.replace(/\W/g, "")}-status`;
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-line bg-accent-soft/40 p-4" data-testid="listening-player" data-state={state}>
      {/* preload="none": the file is fetched only after Play is pressed. No controls: no seeking. */}
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (endMs !== null && a.currentTime * 1000 >= endMs) a.pause();
          const start = (startMs ?? 0) / 1000;
          const end = endMs !== null ? endMs / 1000 : a.duration || 0;
          setProgress(end > start ? Math.min(100, ((a.currentTime - start) / (end - start)) * 100) : 0);
        }}
        onPause={() => setState((s) => (s === "playing" ? "idle" : s))}
        onEnded={() => setState("idle")}
        onError={async () => {
          if (state !== "loading" && state !== "playing") return;
          const refund = await onEvent("error");
          setPlays(refund.plays);
          setState("error");
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={play} disabled={disabled || exhausted || state === "playing" || state === "loading"} aria-describedby={statusId} aria-busy={state === "loading" || undefined}>
          {state === "error" ? <RotateCcw aria-hidden="true" /> : <Headphones aria-hidden="true" />}
          {label}
        </Button>
        <p id={statusId} className="text-sm text-ink-muted" aria-live="polite">
          {state === "error" ? ne.runner.audioError : remaining === null ? ne.runner.audioUnlimited : fill(ne.runner.audioRemaining, { n: remaining, limit })}
        </p>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-sunken" aria-hidden="true">
        <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${state === "playing" ? progress : 0}%` }} />
      </div>
    </div>
  );
}
