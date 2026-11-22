import { ne } from "@/i18n";

/** The table-view twin every chart ships with (values never gated behind hover). */
export function ChartTable({
  caption,
  headings,
  rows,
}: {
  caption: string;
  headings: readonly string[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <details className="group text-sm">
      <summary className="inline-flex min-h-9 cursor-pointer items-center rounded-lg px-2 font-medium text-accent hover:bg-surface-sunken">
        {ne.common.showTable}
      </summary>
      <div tabIndex={0} role="region" aria-label={caption} className="mt-2 overflow-x-auto rounded-[var(--radius-control)] border border-line">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-sunken text-ink-muted">
            <tr>
              {headings.map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-t border-line">
                {row.map((cell, j) =>
                  j === 0 ? (
                    <th key={j} scope="row" className="px-3 py-2 font-normal">
                      {cell}
                    </th>
                  ) : (
                    <td key={j} className="px-3 py-2 tabular-nums">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
