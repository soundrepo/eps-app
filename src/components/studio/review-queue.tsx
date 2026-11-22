"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ChoiceChips } from "@/components/ui/toggle";
import { CONTENT_STATUSES, type ContentStatus, type ReviewItemView } from "@/domain/views/studio";
import { fill, ne } from "@/i18n";
import { formatNumberNe } from "@/lib/numbers";

const statusTone: Record<ContentStatus, "neutral" | "warning" | "success" | "danger"> = {
  draft: "neutral",
  in_review: "warning",
  published: "success",
  rejected: "danger",
};

/** Review queue table with a client-side status filter. */
export function ReviewQueue({ items }: { items: readonly ReviewItemView[] }) {
  const [status, setStatus] = useState<ContentStatus | "all">("all");
  const visible = useMemo(() => (status === "all" ? items : items.filter((i) => i.status === status)), [items, status]);

  return (
    <div className="flex flex-col gap-4">
      <ChoiceChips
        label={ne.studio.filterLabel}
        value={status}
        onValueChange={setStatus}
        options={[
          { value: "all", label: `${ne.common.all} (${formatNumberNe(items.length)})` },
          ...CONTENT_STATUSES.map((s) => ({
            value: s,
            label: `${ne.studio.status[s]} (${formatNumberNe(items.filter((i) => i.status === s).length)})`,
          })),
        ]}
      />
      {visible.length === 0 ? (
        <p className="rounded-[var(--radius-control)] bg-surface-sunken p-4 text-ink-muted">{ne.studio.noMatches}</p>
      ) : (
        <div tabIndex={0} role="region" aria-label={ne.studio.queueTitle} className="overflow-x-auto rounded-[var(--radius-control)] border border-line">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <caption className="sr-only">{ne.studio.queueTitle}</caption>
            <thead className="bg-surface-sunken text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">{ne.studio.colType}</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{ne.studio.colItem}</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{ne.studio.colStatus}</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{ne.studio.colSource}</th>
                <th scope="col" className="px-4 py-2.5 font-medium">{ne.studio.colIssues}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.id} className="border-t border-line">
                  <td className="px-4 py-3 text-ink-muted">{ne.studio.types[item.type]}</td>
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span lang="ko" className="block font-semibold">
                      {item.titleKo}
                    </span>
                    {item.titleNe ? <span className="text-ink-muted">{item.titleNe}</span> : null}
                  </th>
                  <td className="px-4 py-3">
                    <Badge tone={statusTone[item.status]}>{ne.studio.status[item.status]}</Badge>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{item.sourcePage ? fill(ne.studio.pageRef, { n: item.sourcePage }) : "—"}</td>
                  <td className="px-4 py-3">
                    {item.issues > 0 ? (
                      <Badge tone="warning">{fill(ne.studio.issues, { n: item.issues })}</Badge>
                    ) : (
                      <span className="text-success">{ne.studio.noIssues}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
