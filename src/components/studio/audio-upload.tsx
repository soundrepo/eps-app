"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/form";
import { ProgressBar } from "@/components/ui/progress";
import { fill, ne } from "@/i18n";

type Summary = { imported: number; duplicates: number; rejected: string[] };

/** Upload several audio files (one request each) for a document; the server sniffs every file. */
export function AudioUpload({ documentId, defaultPermission }: { documentId: string | null; defaultPermission: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [origin, setOrigin] = useState("official_textbook");
  const [done, setDone] = useState<number | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const busy = done !== null && done < files.length;

  async function upload() {
    if (!files.length) return;
    const result: Summary = { imported: 0, duplicates: 0, rejected: [] };
    setSummary(null);
    for (let i = 0; i < files.length; i++) {
      setDone(i);
      const f = files[i];
      const q = new URLSearchParams({ name: f.name, origin, permission: defaultPermission });
      if (documentId) q.set("document", documentId);
      try {
        const res = await fetch(`/api/media/upload?${q.toString()}`, { method: "PUT", body: f, headers: { "Content-Type": f.type || "application/octet-stream" } });
        const body = await res.json().catch(() => ({}));
        if (res.ok && body.status === "imported") result.imported++;
        else if (res.ok && body.status === "duplicate") result.duplicates++;
        else result.rejected.push(f.name);
      } catch {
        result.rejected.push(f.name);
      }
    }
    setDone(files.length);
    setSummary(result);
    router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void upload();
      }}
    >
      <Field id="audio-files" label={ne.media.filesLabel} hint={ne.media.filesHint}>
        <input
          id="audio-files"
          type="file"
          multiple
          accept="audio/mpeg,audio/mp4,audio/ogg,audio/wav,.mp3,.m4a,.ogg,.wav"
          aria-describedby="audio-files-hint"
          onChange={(e) => {
            setFiles([...(e.target.files ?? [])]);
            setDone(null);
            setSummary(null);
          }}
          className="max-w-full text-sm file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line-strong file:bg-surface file:px-3 file:font-medium file:text-ink hover:file:bg-surface-sunken"
        />
      </Field>
      <Field id="audio-origin" label={ne.media.originLabel}>
        <Select id="audio-origin" value={origin} onChange={(e) => setOrigin(e.target.value)}>
          <option value="official_textbook">{ne.media.origins.official_textbook}</option>
          <option value="user_recorded">{ne.media.origins.user_recorded}</option>
        </Select>
      </Field>
      <Button type="submit" disabled={busy || files.length === 0} aria-describedby={files.length === 0 ? "audio-files-hint" : undefined} className="self-start">
        <Upload aria-hidden="true" />
        {fill(ne.media.uploadAction, { n: files.length })}
      </Button>
      <div aria-live="polite" className="flex flex-col gap-2">
        {busy ? <ProgressBar value={((done ?? 0) / files.length) * 100} label={ne.media.uploading} valueText={fill(ne.media.progress, { n: done ?? 0, total: files.length })} /> : null}
        {summary ? (
          <p className="text-sm" data-testid="audio-upload-summary">
            {fill(ne.media.uploadDone, { imported: summary.imported, duplicates: summary.duplicates, rejected: summary.rejected.length })}
          </p>
        ) : null}
        {summary?.rejected.length ? <p role="alert" className="text-sm text-danger">{fill(ne.media.rejectedFiles, { files: summary.rejected.join(", ") })}</p> : null}
      </div>
    </form>
  );
}
