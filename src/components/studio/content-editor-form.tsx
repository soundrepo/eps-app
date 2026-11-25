"use client";

import { ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { INFO_CATEGORIES, PARTS_OF_SPEECH } from "@/domain/model/enums";
import type { ContentEditType } from "@/domain/schemas/content";
import { ne } from "@/i18n";

type Row = Record<string, string>;
type Fields = Record<string, unknown>;
export type SaveOutcome = { ok: true } | { ok: false; error: "invalid" | "not_found" | "not_editable" | "failed"; field?: string };

const F = ne.editor.fields;

/** Korean fields get lang="ko" so the right font, IME hints and screen-reader voice apply. */
function TextField({ id, label, value, onChange, ko, long, readOnly, maxLength }: { id: string; label: string; value: string; onChange: (v: string) => void; ko?: boolean; long?: boolean; readOnly?: boolean; maxLength: number }) {
  return (
    <Field id={id} label={label}>
      {long ? (
        <Textarea id={id} lang={ko ? "ko" : undefined} value={value} readOnly={readOnly} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <Input id={id} lang={ko ? "ko" : undefined} value={value} readOnly={readOnly} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  );
}

/** Editable list of rows (grammar examples, dialogue lines). */
function RowList({ idPrefix, title, rows, columns, onChange, addLabel, readOnly, max }: { idPrefix: string; title: string; rows: Row[]; columns: { key: string; label: string; ko?: boolean; narrow?: boolean }[]; onChange: (rows: Row[]) => void; addLabel: string; readOnly: boolean; max: number }) {
  const blank = Object.fromEntries(columns.map((c) => [c.key, ""]));
  return (
    <fieldset className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-line p-4">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      {rows.map((row, i) => (
        <div key={i} className="grid gap-2 border-b border-line pb-3 last:border-0 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))_auto]">
          {columns.map((c) => (
            <div key={c.key} className="flex flex-col gap-1">
              <label htmlFor={`${idPrefix}-${i}-${c.key}`} className="text-xs font-medium text-ink-muted">{`${c.label} ${i + 1}`}</label>
              <Input id={`${idPrefix}-${i}-${c.key}`} lang={c.ko ? "ko" : undefined} value={row[c.key] ?? ""} readOnly={readOnly} maxLength={500} onChange={(e) => onChange(rows.map((r, j) => (j === i ? { ...r, [c.key]: e.target.value } : r)))} />
            </div>
          ))}
          {readOnly ? null : (
            <div className="flex items-end gap-1">
              {i > 0 ? (
                <Button type="button" variant="ghost" size="icon" aria-label={`${F.moveUp} ${i + 1}`} title={F.moveUp} onClick={() => onChange(rows.map((r, j) => (j === i - 1 ? rows[i] : j === i ? rows[i - 1] : r)))}>
                  <ArrowUp aria-hidden="true" />
                </Button>
              ) : null}
              <Button type="button" variant="ghost" size="icon" aria-label={`${F.remove} ${i + 1}`} title={F.remove} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      ))}
      {readOnly || rows.length >= max ? null : (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => onChange([...rows, blank])}>
          <Plus aria-hidden="true" />
          {addLabel}
        </Button>
      )}
    </fieldset>
  );
}

export function ContentEditorForm({ type, id, initial, editable, onSave }: { type: ContentEditType; id: string; initial: Fields; editable: boolean; onSave: (type: ContentEditType, id: string, fields: Fields) => Promise<SaveOutcome> }) {
  const [fields, setFields] = useState<Fields>(initial);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const str = (k: string) => (fields[k] as string | null | undefined) ?? "";
  const set = (k: string) => (v: unknown) => setFields((f) => ({ ...f, [k]: v }));
  const ro = !editable;
  const fid = (k: string) => `${type}-${id}-${k}`;

  function save() {
    setMessage(null);
    startTransition(async () => {
      const res = await onSave(type, id, fields);
      setMessage(res.ok ? { ok: true, text: ne.editor.saved } : { ok: false, text: res.error === "not_editable" ? ne.editor.notEditable : ne.editor.saveFailed });
    });
  }

  return (
    <form
      className="flex flex-col gap-4"
      data-testid="content-editor-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (editable) save();
      }}
    >
      {ro ? <p className="rounded-[var(--radius-control)] bg-surface-sunken p-3 text-sm text-ink-muted">{ne.editor.readOnlyNote}</p> : null}

      {type === "vocabulary" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id={fid("hangul")} label={F.hangul} value={str("hangul")} onChange={set("hangul")} ko readOnly={ro} maxLength={100} />
            <Field id={fid("pos")} label={F.partOfSpeech}>
              <Select id={fid("pos")} value={str("partOfSpeech")} disabled={ro} aria-describedby={ro ? `${type}-${id}-ro` : undefined} onChange={(e) => set("partOfSpeech")(e.target.value)}>
                {PARTS_OF_SPEECH.map((p) => <option key={p} value={p}>{ne.editor.partsOfSpeech[p]}</option>)}
              </Select>
            </Field>
          </div>
          <TextField id={fid("meaningNe")} label={F.meaningNe} value={str("meaningNe")} onChange={set("meaningNe")} readOnly={ro} maxLength={300} />
          <TextField id={fid("glossEn")} label={F.glossEn} value={str("glossEn")} onChange={set("glossEn")} readOnly={ro} maxLength={300} />
          <TextField id={fid("exampleKo")} label={F.exampleKo} value={str("exampleKo")} onChange={set("exampleKo")} ko readOnly={ro} maxLength={500} />
          <TextField id={fid("exampleNe")} label={F.exampleNe} value={str("exampleNe")} onChange={set("exampleNe")} readOnly={ro} maxLength={500} />
          <TextField id={fid("notesNe")} label={F.notesNe} value={str("notesNe")} onChange={set("notesNe")} long readOnly={ro} maxLength={2000} />
        </>
      ) : type === "grammar" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
            <TextField id={fid("pattern")} label={F.pattern} value={str("pattern")} onChange={set("pattern")} ko readOnly={ro} maxLength={120} />
            <Field id={fid("level")} label={F.level}>
              <Select id={fid("level")} value={String(fields.level ?? 1)} disabled={ro} aria-describedby={ro ? `${type}-${id}-ro` : undefined} onChange={(e) => set("level")(Number(e.target.value))}>
                {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
          </div>
          <TextField id={fid("titleNe")} label={F.titleNe} value={str("titleNe")} onChange={set("titleNe")} readOnly={ro} maxLength={200} />
          <TextField id={fid("meaningNe")} label={F.meaningNe} value={str("meaningNe")} onChange={set("meaningNe")} readOnly={ro} maxLength={500} />
          <TextField id={fid("explanationNe")} label={F.explanationNe} value={str("explanationNe")} onChange={set("explanationNe")} long readOnly={ro} maxLength={5000} />
          <RowList idPrefix={fid("ex")} title={F.examples} rows={(fields.examples as Row[]) ?? []} columns={[{ key: "korean", label: F.korean, ko: true }, { key: "nepali", label: F.nepali }]} onChange={set("examples")} addLabel={F.addExample} readOnly={ro} max={12} />
        </>
      ) : type === "dialogue" ? (
        <>
          <TextField id={fid("titleKo")} label={F.titleKo} value={str("titleKo")} onChange={set("titleKo")} ko readOnly={ro} maxLength={200} />
          <TextField id={fid("titleNe")} label={F.titleNe} value={str("titleNe")} onChange={set("titleNe")} readOnly={ro} maxLength={200} />
          <TextField id={fid("contextNe")} label={F.contextNe} value={str("contextNe")} onChange={set("contextNe")} long readOnly={ro} maxLength={1000} />
          <RowList idPrefix={fid("ln")} title={F.lines} rows={(fields.lines as Row[]) ?? []} columns={[{ key: "speakerLabel", label: F.speakerLabel, ko: true }, { key: "textKo", label: F.textKo, ko: true }, { key: "textNe", label: F.textNe }]} onChange={set("lines")} addLabel={F.addLine} readOnly={ro} max={40} />
        </>
      ) : type === "lesson" ? (
        <>
          <TextField id={fid("titleKo")} label={F.titleKo} value={str("titleKo")} onChange={set("titleKo")} ko readOnly={ro} maxLength={200} />
          <TextField id={fid("titleNe")} label={F.titleNe} value={str("titleNe")} onChange={set("titleNe")} readOnly={ro} maxLength={200} />
          <TextField id={fid("summaryNe")} label={F.summaryNe} value={str("summaryNe")} onChange={set("summaryNe")} long readOnly={ro} maxLength={1000} />
          <TextField
            id={fid("objectivesNe")}
            label={F.objectivesNe}
            value={((fields.objectivesNe as string[] | undefined) ?? []).join("\n")}
            onChange={(v) => set("objectivesNe")(v.split("\n").slice(0, 8))}
            long
            readOnly={ro}
            maxLength={2500}
          />
        </>
      ) : (
        <>
          <TextField id={fid("titleKo")} label={F.titleKo} value={str("titleKo")} onChange={set("titleKo")} ko readOnly={ro} maxLength={200} />
          <TextField id={fid("titleNe")} label={F.titleNe} value={str("titleNe")} onChange={set("titleNe")} readOnly={ro} maxLength={200} />
          <Field id={fid("category")} label={F.category}>
            <Select id={fid("category")} value={str("category")} disabled={ro} aria-describedby={ro ? `${type}-${id}-ro` : undefined} onChange={(e) => set("category")(e.target.value)}>
              {INFO_CATEGORIES.map((c) => <option key={c} value={c}>{ne.editor.infoCategories[c]}</option>)}
            </Select>
          </Field>
          <TextField id={fid("bodyNe")} label={F.bodyNe} value={str("bodyNe")} onChange={set("bodyNe")} long readOnly={ro} maxLength={8000} />
        </>
      )}

      {ro ? (
        <p id={`${type}-${id}-ro`} className="text-sm text-ink-muted">{ne.editor.notEditable}</p>
      ) : (
        <Button type="submit" disabled={pending} aria-busy={pending || undefined} className="self-start">
          <Save aria-hidden="true" />
          {ne.editor.save}
        </Button>
      )}
      <div aria-live="polite">{message ? <p className={message.ok ? "text-sm font-medium text-success" : "text-sm font-medium text-danger"} role={message.ok ? undefined : "alert"}>{message.text}</p> : null}</div>
    </form>
  );
}
