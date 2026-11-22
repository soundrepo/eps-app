import { cn } from "@/lib/cn";

/**
 * Decorative Hangul watermark, drawn as SVG so assistive tech and contrast checks don't treat it
 * as readable text. Purely ornamental.
 */
export function HangulWatermark({ text, className }: { text: string; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 400 160"
      className={cn("pointer-events-none select-none fill-accent opacity-10", className)}
    >
      <text x="400" y="140" textAnchor="end" lang="ko" style={{ fontFamily: "var(--font-ko)", fontWeight: 700, fontSize: 150 }}>
        {text}
      </text>
    </svg>
  );
}
