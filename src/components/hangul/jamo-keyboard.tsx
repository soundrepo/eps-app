"use client";

import { assemble, disassemble } from "es-hangul";
import { ArrowBigUp, Delete, Space } from "lucide-react";
import { useState } from "react";
import { ne } from "@/i18n";
import { cn } from "@/lib/cn";

/** Standard 2-beolsik layout (the usual Korean keyboard), with the shifted double consonants. */
const ROWS = [
  ["ㅂ", "ㅈ", "ㄷ", "ㄱ", "ㅅ", "ㅛ", "ㅕ", "ㅑ", "ㅐ", "ㅔ"],
  ["ㅁ", "ㄴ", "ㅇ", "ㄹ", "ㅎ", "ㅗ", "ㅓ", "ㅏ", "ㅣ"],
  ["ㅋ", "ㅌ", "ㅊ", "ㅍ", "ㅠ", "ㅜ", "ㅡ"],
];
const SHIFTED: Record<string, string> = { ㅂ: "ㅃ", ㅈ: "ㅉ", ㄷ: "ㄸ", ㄱ: "ㄲ", ㅅ: "ㅆ", ㅐ: "ㅒ", ㅔ: "ㅖ" };

/** Append a jamo to Korean text and re-assemble syllables (e.g. "하" + "ㄴ" → "한"). */
export function typeJamo(text: string, jamo: string): string {
  return assemble([...disassemble(text), jamo]);
}

/** Remove the last jamo ("한" → "하"), not the whole syllable. */
export function backspaceJamo(text: string): string {
  const parts = [...disassemble(text)];
  parts.pop();
  return assemble(parts);
}

/**
 * On-screen Hangul keyboard for learners without a Korean keyboard installed. It edits the given
 * value jamo by jamo; physical keyboards and phone IMEs keep working in the text field as usual.
 */
export function JamoKeyboard({ value, onChange, label = ne.hangul.keyboardLabel, className }: { value: string; onChange: (v: string) => void; label?: string; className?: string }) {
  const [shift, setShift] = useState(false);
  const key = "grid min-h-11 min-w-0 flex-1 place-items-center rounded-lg border border-line-strong bg-surface text-lg font-medium hover:bg-surface-sunken active:bg-accent-soft";
  return (
    <div role="group" aria-label={label} className={cn("flex flex-col gap-1 rounded-[var(--radius-card)] border border-line bg-canvas p-1.5 sm:gap-1.5 sm:p-2", className)} data-testid="jamo-keyboard">
      {ROWS.map((row, r) => (
        <div key={r} className="flex gap-1 sm:gap-1.5">
          {row.map((j) => {
            const out = shift ? (SHIFTED[j] ?? j) : j;
            return (
              <button key={j} type="button" lang="ko" className={key} aria-label={out} onClick={() => { onChange(typeJamo(value, out)); setShift(false); }}>
                {out}
              </button>
            );
          })}
        </div>
      ))}
      <div className="flex gap-1 sm:gap-1.5">
        <button type="button" className={cn(key, "flex-[1.4]", shift && "bg-accent-soft")} aria-pressed={shift} aria-label={ne.hangul.shift} onClick={() => setShift((s) => !s)}>
          <ArrowBigUp aria-hidden="true" className="size-5" />
        </button>
        <button type="button" className={cn(key, "flex-[4]")} aria-label={ne.hangul.space} onClick={() => onChange(`${value} `)}>
          <Space aria-hidden="true" className="size-5" />
        </button>
        <button type="button" className={cn(key, "flex-[1.4]")} aria-label={ne.hangul.backspace} onClick={() => onChange(backspaceJamo(value))}>
          <Delete aria-hidden="true" className="size-5" />
        </button>
      </div>
    </div>
  );
}
