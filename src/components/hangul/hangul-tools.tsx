"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/form";
import { MixedText } from "@/components/ui/lang";
import { ToggleChip } from "@/components/ui/toggle";
import { BASIC_CONSONANTS, BASIC_VOWELS, COMPOUND_VOWELS, DOUBLE_CONSONANTS, FINAL_SOUNDS, FINALS, INITIALS, MEDIALS, composeSyllable, type Jamo } from "@/domain/hangul/chart";
import { ne } from "@/i18n";
import { JamoKeyboard } from "./jamo-keyboard";

function JamoGrid({ id, title, items, hints }: { id: string; title: string; items: readonly Jamo[]; hints: boolean }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="font-semibold">{title}</h3>
      <ul className="grid grid-cols-5 gap-2 sm:grid-cols-7 lg:grid-cols-10">
        {items.map((j) => (
          <li key={j.char} className="flex flex-col items-center gap-1 rounded-[var(--radius-control)] border border-line bg-surface p-2">
            <span lang="ko" className="text-3xl font-semibold">{j.char}</span>
            {hints ? <span className="text-center text-xs text-ink-muted">{j.hintNe}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Hangul chart (optional sound hints), 받침 sounds, syllable builder and typing practice. */
export function HangulTools() {
  const [hints, setHints] = useState(false);
  const [initial, setInitial] = useState<string>("ㅎ");
  const [medial, setMedial] = useState<string>("ㅏ");
  const [final, setFinal] = useState<string>("ㄴ");
  const [typed, setTyped] = useState("");
  const syllable = composeSyllable(initial, medial, final);

  return (
    <div className="flex flex-col gap-6">
      <Card aria-labelledby="chart-title" className="flex flex-col gap-5">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle id="chart-title">{ne.hangul.title}</CardTitle>
          <ToggleChip pressed={hints} onPressedChange={setHints}>{ne.hangul.showHints}</ToggleChip>
        </CardHeader>
        {hints ? <p className="text-sm text-ink-muted">{ne.hangul.hintsNote}</p> : null}
        <JamoGrid id="consonants" title={ne.hangul.consonants} items={BASIC_CONSONANTS} hints={hints} />
        <JamoGrid id="doubles" title={ne.hangul.doubleConsonants} items={DOUBLE_CONSONANTS} hints={hints} />
        <JamoGrid id="vowels" title={ne.hangul.vowels} items={BASIC_VOWELS} hints={hints} />
        <JamoGrid id="compound" title={ne.hangul.compoundVowels} items={COMPOUND_VOWELS} hints={hints} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card aria-labelledby="builder-title">
          <CardHeader>
            <CardTitle id="builder-title">{ne.hangul.builderTitle}</CardTitle>
            <CardDescription><MixedText text={ne.hangul.builderBody} /></CardDescription>
          </CardHeader>
          <div className="grid grid-cols-3 gap-3">
            <Field id="b-initial" label={ne.hangul.initial}>
              <Select id="b-initial" lang="ko" value={initial} onChange={(e) => setInitial(e.target.value)}>
                {INITIALS.map((j) => <option key={j} value={j}>{j}</option>)}
              </Select>
            </Field>
            <Field id="b-medial" label={ne.hangul.medial}>
              <Select id="b-medial" lang="ko" value={medial} onChange={(e) => setMedial(e.target.value)}>
                {MEDIALS.map((j) => <option key={j} value={j}>{j}</option>)}
              </Select>
            </Field>
            <Field id="b-final" label={<MixedText text={ne.hangul.final} />}>
              <Select id="b-final" lang="ko" value={final} onChange={(e) => setFinal(e.target.value)}>
                {FINALS.map((j) => <option key={j || "none"} value={j}>{j || ne.hangul.noFinal}</option>)}
              </Select>
            </Field>
          </div>
          <p className="mt-5 flex items-center gap-4">
            <span className="text-sm text-ink-muted">{ne.hangul.result}</span>
            <output lang="ko" className="text-6xl font-bold" data-testid="built-syllable" aria-live="polite">{syllable}</output>
          </p>
        </Card>

        <Card aria-labelledby="finals-title">
          <CardHeader>
            <CardTitle id="finals-title"><MixedText text={ne.hangul.finalsTitle} /></CardTitle>
            <CardDescription>{ne.hangul.finalsBody}</CardDescription>
          </CardHeader>
          <table className="w-full text-left">
            <caption className="sr-only"><MixedText text={ne.hangul.finalsTitle} /></caption>
            <tbody className="divide-y divide-line">
              {FINAL_SOUNDS.map((f) => (
                <tr key={f.sound}>
                  <th scope="row" lang="ko" className="py-2 pr-4 text-2xl font-semibold">{f.sound}</th>
                  <td lang="ko" className="py-2 text-lg tracking-widest">{f.finals}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <Card aria-labelledby="typing-title" className="flex flex-col gap-4">
        <CardHeader>
          <CardTitle id="typing-title">{ne.hangul.keyboardTitle}</CardTitle>
          <CardDescription>{ne.hangul.keyboardBody}</CardDescription>
        </CardHeader>
        <label htmlFor="hangul-typed" className="text-sm font-medium">{ne.hangul.typed}</label>
        <input id="hangul-typed" lang="ko" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="min-h-12 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3.5 text-2xl" data-testid="hangul-typed" />
        <JamoKeyboard value={typed} onChange={setTyped} />
        <Button type="button" variant="ghost" className="self-start" onClick={() => setTyped("")}>{ne.hangul.clear}</Button>
      </Card>
    </div>
  );
}
