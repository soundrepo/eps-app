"use client";

import { useState } from "react";
import { ne } from "@/i18n";

/**
 * Plain audio element with the browser's own controls: nothing plays until the person presses play
 * (preload="none", no autoplay), and a load/decode failure is shown as text, not silently ignored.
 */
export function AudioPlayer({ src, label }: { src: string; label: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <audio controls preload="none" src={src} aria-label={label} className="h-9 w-full max-w-xs" onError={() => setFailed(true)} onCanPlay={() => setFailed(false)} />
      {failed ? (
        <p role="alert" className="text-xs text-danger">
          {ne.media.playError}
        </p>
      ) : null}
    </div>
  );
}
