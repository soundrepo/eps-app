"use client";

import { Link2, ListChecks } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { fill, ne } from "@/i18n";

export type AudioMappingOutcome = { ok: true; mapped: number; confirmed: number; linked: number } | { ok: false; error: "not_found" | "failed" };

export function AudioMappingActions({
  documentId,
  proposed,
  onPropose,
  onConfirm,
}: {
  documentId: string;
  proposed: number;
  onPropose: (id: string) => Promise<AudioMappingOutcome>;
  onConfirm: (id: string) => Promise<AudioMappingOutcome>;
}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const show = (res: AudioMappingOutcome, ok: (r: Extract<AudioMappingOutcome, { ok: true }>) => string) =>
    setMessage(res.ok ? { ok: true, text: ok(res) } : { ok: false, text: ne.sources.errFailed });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => show(await onPropose(documentId), (r) => fill(ne.media.proposedDone, { n: r.mapped })))}>
          <ListChecks aria-hidden="true" />
          {ne.media.proposeAction}
        </Button>
        {proposed > 0 ? (
          <ConfirmDialog
            trigger={
              <Button size="sm" disabled={pending}>
                <Link2 aria-hidden="true" />
                {fill(ne.media.confirmAction, { n: proposed })}
              </Button>
            }
            title={ne.media.confirmTitle}
            description={fill(ne.media.confirmBody, { n: proposed })}
            confirmLabel={ne.media.confirmConfirm}
            onConfirm={async () => show(await onConfirm(documentId), (r) => fill(ne.media.confirmDone, { n: r.confirmed, linked: r.linked }))}
          />
        ) : null}
      </div>
      <div aria-live="polite">{message ? <p className={message.ok ? "text-sm font-medium text-success" : "text-sm font-medium text-danger"} data-testid="audio-mapping-message">{message.text}</p> : null}</div>
    </div>
  );
}
